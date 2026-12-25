use serde::Serialize;
use std::collections::BTreeSet;
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use tauri::http::{header, Request, Response, StatusCode};
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AssetScanResult {
    pub webm_ids: Vec<String>,
    pub low_ram_ids: Vec<String>,
    pub sounds: Vec<String>,
    pub has_idle_png: bool,
    pub active_asset_dirs: Vec<String>,
    pub user_assets_dir: String,
}

/// Ordered candidate directories for asset discovery (highest priority first).
/// Supports:
/// 1. AppData user assets (`%APPDATA%/com.community.gemini-desktop-pet/assets`)
/// 2. Portable `./assets` next to executable (or workspace root in dev)
/// 3. Existing `antigravity-gemini-pet` or `antigravity-suite` installations in `~/.gemini`
/// 4. Bundled Tauri resource `assets` (contains `idle.png` and 7 `.wav` sounds)
pub fn candidate_asset_dirs(app: &AppHandle) -> Vec<PathBuf> {
    let mut dirs = Vec::new();

    if let Ok(app_data) = app.path().app_data_dir() {
        dirs.push(app_data.join("assets"));
    }

    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(exe_dir) = exe_path.parent() {
            dirs.push(exe_dir.join("assets"));
        }
    }

    if let Ok(cwd) = std::env::current_dir() {
        dirs.push(cwd.join("assets"));
        if let Some(parent) = cwd.parent() {
            dirs.push(parent.join("assets"));
        }
    }

    if let Ok(home) = app.path().home_dir() {
        dirs.push(home.join(".gemini").join("antigravity-gemini-pet").join("assets"));
        dirs.push(
            home.join(".gemini")
                .join("antigravity-suite")
                .join("antigravity-gemini-pet")
                .join("assets"),
        );
    }

    if let Ok(res_dir) = app.path().resource_dir() {
        dirs.push(res_dir.join("assets"));
    }

    // Deduplicate while preserving priority order
    let mut unique = Vec::new();
    for d in dirs {
        if !unique.contains(&d) {
            unique.push(d);
        }
    }
    unique
}

pub fn user_assets_dir(app: &AppHandle) -> PathBuf {
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("assets")
}

pub fn is_safe_asset_filename(name: &str) -> bool {
    if name.is_empty() || name.len() > 80 {
        return false;
    }
    let Some((stem, ext)) = name.rsplit_once('.') else {
        return false;
    };
    if stem.is_empty() || !matches!(ext, "webm" | "wav" | "png") {
        return false;
    }
    stem.bytes()
        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_' || b == b'-')
}

pub fn is_safe_category(cat: &str) -> bool {
    matches!(cat, "webm" | "webm_320p" | "sounds" | "sprites")
}

fn find_asset_file(app: &AppHandle, category: &str, filename: &str) -> Option<PathBuf> {
    if !is_safe_category(category) || !is_safe_asset_filename(filename) {
        return None;
    }

    for base in candidate_asset_dirs(app) {
        let candidate = base.join(category).join(filename);
        if candidate.is_file() {
            // Canonicalize check to prevent symlink escape outside the category folder
            if let (Ok(canon_base), Ok(canon_file)) =
                (base.join(category).canonicalize(), candidate.canonicalize())
            {
                if canon_file.starts_with(&canon_base) {
                    return Some(canon_file);
                }
            }
        }
    }

    // Fallback: if webm_320p was requested but not found, seamlessly fall back to full webm
    if category == "webm_320p" {
        return find_asset_file(app, "webm", filename);
    }

    None
}

fn content_type_for(filename: &str) -> &'static str {
    if filename.ends_with(".webm") {
        "video/webm"
    } else if filename.ends_with(".wav") {
        "audio/wav"
    } else if filename.ends_with(".png") {
        "image/png"
    } else {
        "application/octet-stream"
    }
}

fn parse_byte_range(range_header: &str, total_len: u64) -> Option<(u64, u64)> {
    let spec = range_header.strip_prefix("bytes=")?;
    let first = spec.split(',').next()?.trim();
    let (start_s, end_s) = first.split_once('-')?;

    if start_s.is_empty() {
        // Suffix byte range: bytes=-500
        let suffix: u64 = end_s.parse().ok()?;
        if suffix == 0 || total_len == 0 {
            return None;
        }
        let start = total_len.saturating_sub(suffix);
        Some((start, total_len - 1))
    } else {
        let start: u64 = start_s.parse().ok()?;
        if start >= total_len {
            return None;
        }
        let end = if end_s.is_empty() {
            total_len - 1
        } else {
            end_s.parse::<u64>().ok()?.min(total_len - 1)
        };
        if end < start {
            return None;
        }
        Some((start, end))
    }
}

/// Custom URI scheme handler (`petasset://localhost/<category>/<filename>`)
/// Supports HTTP 206 Partial Content Range requests so WebView2 `<video>` seeks and streams smoothly
/// with zero extra Node.js HTTP server process.
pub fn handle_petasset_request(app: &AppHandle, request: Request<Vec<u8>>) -> Response<Vec<u8>> {
    let raw_path = request.uri().path().trim_start_matches('/');
    let mut parts = raw_path.split('/');
    let category = parts.next().unwrap_or("");
    let filename = parts.next().unwrap_or("");

    // Reject extra path segments
    if parts.next().is_some() {
        return error_response(StatusCode::BAD_REQUEST, "Invalid asset path");
    }

    let Some(file_path) = find_asset_file(app, category, filename) else {
        return error_response(StatusCode::NOT_FOUND, "Asset not found");
    };

    let Ok(mut file) = File::open(&file_path) else {
        return error_response(StatusCode::INTERNAL_SERVER_ERROR, "Failed to open asset");
    };

    let Ok(meta) = file.metadata() else {
        return error_response(StatusCode::INTERNAL_SERVER_ERROR, "Failed to read metadata");
    };

    let total_len = meta.len();
    let mime = content_type_for(filename);

    // Check for HTTP Range header (used by Chromium/WebView2 media pipeline)
    if let Some(range_val) = request.headers().get(header::RANGE) {
        if let Ok(range_str) = range_val.to_str() {
            if let Some((start, end)) = parse_byte_range(range_str, total_len) {
                // Cap single chunk to 2 MiB to keep peak RAM tiny while streaming
                let capped_end = end.min(start.saturating_add(2 * 1024 * 1024 - 1));
                let chunk_len = (capped_end - start + 1) as usize;
                let mut buf = vec![0u8; chunk_len];

                if file.seek(SeekFrom::Start(start)).is_ok() && file.read_exact(&mut buf).is_ok() {
                    return Response::builder()
                        .status(StatusCode::PARTIAL_CONTENT)
                        .header(header::CONTENT_TYPE, mime)
                        .header(header::ACCEPT_RANGES, "bytes")
                        .header(
                            header::CONTENT_RANGE,
                            format!("bytes {start}-{capped_end}/{total_len}"),
                        )
                        .header(header::CONTENT_LENGTH, chunk_len.to_string())
                        .header(header::CACHE_CONTROL, "public, max-age=3600")
                        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
                        .body(buf)
                        .unwrap_or_else(|_| error_response(StatusCode::INTERNAL_SERVER_ERROR, ""));
                }
            } else {
                return Response::builder()
                    .status(StatusCode::RANGE_NOT_SATISFIABLE)
                    .header(header::CONTENT_RANGE, format!("bytes */{total_len}"))
                    .body(Vec::new())
                    .unwrap_or_else(|_| error_response(StatusCode::RANGE_NOT_SATISFIABLE, ""));
            }
        }
    }

    // Full response for small files or initial probe
    let mut buf = Vec::with_capacity(total_len as usize);
    if file.read_to_end(&mut buf).is_err() {
        return error_response(StatusCode::INTERNAL_SERVER_ERROR, "Failed to read asset");
    }

    Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, mime)
        .header(header::ACCEPT_RANGES, "bytes")
        .header(header::CONTENT_LENGTH, buf.len().to_string())
        .header(header::CACHE_CONTROL, "public, max-age=3600")
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .body(buf)
        .unwrap_or_else(|_| error_response(StatusCode::INTERNAL_SERVER_ERROR, ""))
}

fn error_response(status: StatusCode, msg: &str) -> Response<Vec<u8>> {
    Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, "text/plain; charset=utf-8")
        .body(msg.as_bytes().to_vec())
        .unwrap()
}

fn collect_stems(dir: &Path, expected_ext: &str, out: &mut BTreeSet<String>) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
            continue;
        };
        if is_safe_asset_filename(name) && name.ends_with(expected_ext) {
            if let Some(stem) = name.strip_suffix(expected_ext) {
                out.insert(stem.to_string());
            }
        }
    }
}

#[tauri::command]
pub fn scan_assets(app: AppHandle) -> AssetScanResult {
    let dirs = candidate_asset_dirs(&app);
    let mut webm_ids = BTreeSet::new();
    let mut low_ram_ids = BTreeSet::new();
    let mut sounds = BTreeSet::new();
    let mut has_idle_png = false;
    let mut active_asset_dirs = Vec::new();

    for dir in &dirs {
        if !dir.is_dir() {
            continue;
        }
        let before = (webm_ids.len(), low_ram_ids.len(), sounds.len(), has_idle_png);
        collect_stems(&dir.join("webm"), ".webm", &mut webm_ids);
        collect_stems(&dir.join("webm_320p"), ".webm", &mut low_ram_ids);
        collect_stems(&dir.join("sounds"), ".wav", &mut sounds);
        if dir.join("sprites").join("idle.png").is_file() {
            has_idle_png = true;
        }
        let after = (webm_ids.len(), low_ram_ids.len(), sounds.len(), has_idle_png);
        if after != before {
            active_asset_dirs.push(dir.to_string_lossy().to_string());
        }
    }

    // Union low_ram_ids into webm_ids so even 320p-only setups discover every action
    for id in &low_ram_ids {
        webm_ids.insert(id.clone());
    }

    let user_dir = user_assets_dir(&app);
    let _ = std::fs::create_dir_all(user_dir.join("webm"));

    AssetScanResult {
        webm_ids: webm_ids.into_iter().collect(),
        low_ram_ids: low_ram_ids.into_iter().collect(),
        sounds: sounds.into_iter().collect(),
        has_idle_png,
        active_asset_dirs,
        user_assets_dir: user_dir.to_string_lossy().to_string(),
    }
}

#[tauri::command]
pub fn get_asset_base_url() -> String {
    #[cfg(target_os = "windows")]
    {
        "http://petasset.localhost".to_string()
    }
    #[cfg(not(target_os = "windows"))]
    {
        "petasset://localhost".to_string()
    }
}

#[tauri::command]
pub fn open_assets_folder(app: AppHandle) -> Result<String, String> {
    let dir = user_assets_dir(&app).join("webm");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path_str = dir.to_string_lossy().to_string();
    tauri_plugin_opener::open_path(&path_str, None::<&str>).map_err(|e| e.to_string())?;
    Ok(path_str)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_safe_asset_filenames() {
        assert!(is_safe_asset_filename("idle.webm"));
        assert!(is_safe_asset_filename("work_think.webm"));
        assert!(is_safe_asset_filename("eat-hotpot.webm"));
        assert!(is_safe_asset_filename("nya.wav"));
        assert!(is_safe_asset_filename("idle.png"));

        assert!(!is_safe_asset_filename("../secret.webm"));
        assert!(!is_safe_asset_filename("Idle.webm"));
        assert!(!is_safe_asset_filename("evil.exe"));
        assert!(!is_safe_asset_filename("foo/bar.webm"));
        assert!(!is_safe_asset_filename(".webm"));
    }

    #[test]
    fn parses_http_byte_ranges() {
        assert_eq!(parse_byte_range("bytes=0-99", 1000), Some((0, 99)));
        assert_eq!(parse_byte_range("bytes=500-", 1000), Some((500, 999)));
        assert_eq!(parse_byte_range("bytes=-200", 1000), Some((800, 999)));
        assert_eq!(parse_byte_range("bytes=0-9999", 1000), Some((0, 999)));
        assert_eq!(parse_byte_range("bytes=1000-1200", 1000), None);
        assert_eq!(parse_byte_range("bytes=500-100", 1000), None);
    }
}

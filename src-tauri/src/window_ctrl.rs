use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{
    AppHandle, Emitter, LogicalPosition, Manager, PhysicalPosition, WebviewUrl,
    WebviewWindowBuilder,
};
use tauri_plugin_autostart::ManagerExt as AutostartExt;
use tauri_plugin_notification::NotificationExt;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct LogicalRect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

impl LogicalRect {
    pub fn contains(&self, px: f64, py: f64) -> bool {
        self.width > 0.0
            && self.height > 0.0
            && px >= self.x
            && px <= self.x + self.width
            && py >= self.y
            && py <= self.y + self.height
    }
}

#[derive(Debug, Default)]
pub struct HitboxState {
    pub rects: Vec<LogicalRect>,
    pub force_interactive: bool,
    pub last_ignored: Option<bool>,
}

#[derive(Clone, Default)]
pub struct SharedHitbox(pub Arc<Mutex<HitboxState>>);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkAreaInfo {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub scale_factor: f64,
    pub window_width: f64,
    pub window_height: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PositionInfo {
    pub x: f64,
    pub y: f64,
}

/// Returns the monitor work area in logical coordinates (automatically excludes Windows taskbar).
#[tauri::command]
pub fn get_work_area(app: AppHandle) -> Result<WorkAreaInfo, String> {
    let win = app
        .get_webview_window("pet")
        .ok_or_else(|| "pet window not found".to_string())?;
    let scale = win.scale_factor().unwrap_or(1.0);
    let win_size = win
        .outer_size()
        .map(|s| (s.width as f64 / scale, s.height as f64 / scale))
        .unwrap_or((280.0, 340.0));

    let monitor = win
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| win.primary_monitor().ok().flatten());

    if let Some(m) = monitor {
        let wa = m.work_area();
        Ok(WorkAreaInfo {
            x: wa.position.x as f64 / scale,
            y: wa.position.y as f64 / scale,
            width: wa.size.width as f64 / scale,
            height: wa.size.height as f64 / scale,
            scale_factor: scale,
            window_width: win_size.0,
            window_height: win_size.1,
        })
    } else {
        Ok(WorkAreaInfo {
            x: 0.0,
            y: 0.0,
            width: 1920.0,
            height: 1040.0,
            scale_factor: scale,
            window_width: win_size.0,
            window_height: win_size.1,
        })
    }
}

#[tauri::command]
pub fn get_pet_position(app: AppHandle) -> Result<PositionInfo, String> {
    let win = app
        .get_webview_window("pet")
        .ok_or_else(|| "pet window not found".to_string())?;
    let scale = win.scale_factor().unwrap_or(1.0);
    let pos = win.outer_position().map_err(|e| e.to_string())?;
    Ok(PositionInfo {
        x: pos.x as f64 / scale,
        y: pos.y as f64 / scale,
    })
}

#[tauri::command]
pub fn set_pet_position(app: AppHandle, x: f64, y: f64) -> Result<(), String> {
    let win = app
        .get_webview_window("pet")
        .ok_or_else(|| "pet window not found".to_string())?;
    win.set_position(LogicalPosition::new(x, y))
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_always_on_top(app: AppHandle, always_on_top: bool) -> Result<(), String> {
    let win = app
        .get_webview_window("pet")
        .ok_or_else(|| "pet window not found".to_string())?;
    win.set_always_on_top(always_on_top)
        .map_err(|e| e.to_string())
}

/// Frontend reports the exact interactive UI boxes (pet sprite, visible bubble, pomodoro pill,
/// quick menu). The Rust background watcher toggles Windows click-through seamlessly.
#[tauri::command]
pub fn update_hitboxes(
    state: tauri::State<'_, SharedHitbox>,
    rects: Vec<LogicalRect>,
    force_interactive: bool,
) {
    if let Ok(mut guard) = state.0.lock() {
        guard.rects = rects;
        guard.force_interactive = force_interactive;
    }
}

#[tauri::command]
pub fn get_global_cursor(app: AppHandle) -> Result<PositionInfo, String> {
    let win = app
        .get_webview_window("pet")
        .ok_or_else(|| "pet window not found".to_string())?;
    let scale = win.scale_factor().unwrap_or(1.0);
    let cursor = win.cursor_position().map_err(|e| e.to_string())?;
    Ok(PositionInfo {
        x: cursor.x / scale,
        y: cursor.y / scale,
    })
}

/// Polls global cursor at 25Hz (~0% CPU) to enable true pixel-box click-through on transparent margins.
pub fn spawn_clickthrough_watcher(app: AppHandle, hitbox: SharedHitbox) {
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_millis(40));

        let Some(win) = app.get_webview_window("pet") else {
            continue;
        };
        if !win.is_visible().unwrap_or(false) {
            continue;
        }

        let want_ignore = {
            let Ok(guard) = hitbox.0.lock() else {
                continue;
            };
            if guard.force_interactive {
                false
            } else if let (Ok(cursor), Ok(pos), Ok(scale)) = (
                win.cursor_position(),
                win.outer_position(),
                win.scale_factor(),
            ) {
                let lx = (cursor.x - pos.x as f64) / scale;
                let ly = (cursor.y - pos.y as f64) / scale;
                !guard.rects.iter().any(|r| r.contains(lx, ly))
            } else {
                false
            }
        };

        let should_apply = {
            let Ok(mut guard) = hitbox.0.lock() else {
                continue;
            };
            if guard.last_ignored != Some(want_ignore) {
                guard.last_ignored = Some(want_ignore);
                true
            } else {
                false
            }
        };

        if should_apply {
            let _ = win.set_ignore_cursor_events(want_ignore);
        }
    });
}

/// Opens the Settings & 106-Action Gallery panel window on demand.
/// Closing the panel completely destroys its WebView so idle RAM stays minimal.
#[tauri::command]
pub fn open_control_panel(app: AppHandle) -> Result<(), String> {
    if let Some(existing) = app.get_webview_window("panel") {
        let _ = existing.show();
        let _ = existing.unminimize();
        let _ = existing.set_focus();
        return Ok(());
    }

    WebviewWindowBuilder::new(&app, "panel", WebviewUrl::App("panel.html".into()))
        .title("Gemini 娘桌宠 · 控制中心与 106 动作图鉴")
        .inner_size(600.0, 660.0)
        .min_inner_size(480.0, 520.0)
        .resizable(true)
        .decorations(true)
        .center()
        .build()
        .map_err(|e| e.to_string())?;

    Ok(())
}

/// Relays commands from the Panel window (or Tray) to the Pet window.
#[tauri::command]
pub fn dispatch_pet_command(
    app: AppHandle,
    action: String,
    payload: Option<serde_json::Value>,
) -> Result<(), String> {
    app.emit_to(
        "pet",
        "pet-command",
        serde_json::json!({ "action": action, "payload": payload }),
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn send_native_notification(app: AppHandle, title: String, body: String) -> Result<(), String> {
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_autostart_enabled(app: AppHandle) -> bool {
    app.autolaunch().is_enabled().unwrap_or(false)
}

#[tauri::command]
pub fn set_autostart_enabled(app: AppHandle, enabled: bool) -> Result<bool, String> {
    let mgr = app.autolaunch();
    if enabled {
        mgr.enable().map_err(|e| e.to_string())?;
    } else {
        mgr.disable().map_err(|e| e.to_string())?;
    }
    Ok(mgr.is_enabled().unwrap_or(enabled))
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    app.exit(0);
}

/// Positions the pet neatly sitting on the bottom-right corner of the primary monitor work area.
pub fn position_on_taskbar_corner(app: &AppHandle) {
    let Some(win) = app.get_webview_window("pet") else {
        return;
    };
    let scale = win.scale_factor().unwrap_or(1.0);
    let win_size = win
        .outer_size()
        .unwrap_or(tauri::PhysicalSize::new((280.0 * scale) as u32, (340.0 * scale) as u32));

    if let Ok(Some(monitor)) = win.primary_monitor() {
        let wa = monitor.work_area();
        let x = wa.position.x + wa.size.width as i32 - win_size.width as i32 - (24.0 * scale) as i32;
        let y = wa.position.y + wa.size.height as i32 - win_size.height as i32;
        let _ = win.set_position(PhysicalPosition::new(x.max(wa.position.x), y.max(wa.position.y)));
    }
}

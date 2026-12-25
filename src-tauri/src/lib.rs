mod assets;
mod prefs;
mod window_ctrl;

use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager};
use tauri_plugin_autostart::MacosLauncher;
use tauri_plugin_autostart::ManagerExt as AutostartExt;

fn setup_tray(app: &tauri::App) -> tauri::Result<()> {
    let toggle_visible = MenuItem::with_id(app, "toggle_visible", "显示 / 隐藏桌宠", true, None::<&str>)?;
    let open_panel = MenuItem::with_id(app, "open_panel", "🎛️ 打开控制中心与 106 动作图鉴", true, None::<&str>)?;
    let sep1 = PredefinedMenuItem::separator(app)?;
    let toggle_patrol = MenuItem::with_id(app, "toggle_patrol", "🐾 开始 / 暂停任务栏巡逻", true, None::<&str>)?;
    let start_pomo = MenuItem::with_id(app, "start_pomo", "🍅 开始 / 暂停番茄钟", true, None::<&str>)?;
    let meal_decide = MenuItem::with_id(app, "meal_decide", "🍜 今天吃什么（随机美食动画）", true, None::<&str>)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let reset_pos = MenuItem::with_id(app, "reset_pos", "📌 回到任务栏右下角", true, None::<&str>)?;
    let rescan = MenuItem::with_id(app, "rescan", "🔄 重新扫描素材目录", true, None::<&str>)?;
    let open_dir = MenuItem::with_id(app, "open_dir", "📂 打开素材文件夹 (webm)", true, None::<&str>)?;
    let autostart_initial = app.autolaunch().is_enabled().unwrap_or(false);
    let autostart = CheckMenuItem::with_id(app, "autostart", "开机自动启动", true, autostart_initial, None::<&str>)?;
    let sep3 = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "退出 Gemini 娘桌宠", true, None::<&str>)?;

    let menu = Menu::with_items(
        app,
        &[
            &toggle_visible,
            &open_panel,
            &sep1,
            &toggle_patrol,
            &start_pomo,
            &meal_decide,
            &sep2,
            &reset_pos,
            &rescan,
            &open_dir,
            &autostart,
            &sep3,
            &quit,
        ],
    )?;

    let tray_icon = app
        .default_window_icon()
        .cloned()
        .expect("default window icon must be configured in tauri.conf.json");

    let autostart_item = autostart.clone();

    TrayIconBuilder::with_id("gemini-pet-tray")
        .icon(tray_icon)
        .tooltip("Gemini 娘桌宠 · 左键唤出 / 右键菜单")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                if let Some(win) = app.get_webview_window("pet") {
                    let _ = win.show();
                    let _ = app.emit_to("pet", "pet-command", serde_json::json!({ "action": "poke" }));
                }
            }
        })
        .on_menu_event(move |app, event| match event.id().as_ref() {
            "toggle_visible" => {
                if let Some(win) = app.get_webview_window("pet") {
                    if win.is_visible().unwrap_or(true) {
                        let _ = win.hide();
                    } else {
                        let _ = win.show();
                    }
                }
            }
            "open_panel" => {
                let _ = window_ctrl::open_control_panel(app.clone());
            }
            "toggle_patrol" => {
                let _ = app.emit_to(
                    "pet",
                    "pet-command",
                    serde_json::json!({ "action": "toggle_patrol" }),
                );
            }
            "start_pomo" => {
                let _ = app.emit_to(
                    "pet",
                    "pet-command",
                    serde_json::json!({ "action": "toggle_pomodoro" }),
                );
            }
            "meal_decide" => {
                let _ = app.emit_to(
                    "pet",
                    "pet-command",
                    serde_json::json!({ "action": "decide_meal" }),
                );
            }
            "reset_pos" => {
                window_ctrl::position_on_taskbar_corner(app);
                let _ = app.emit_to(
                    "pet",
                    "pet-command",
                    serde_json::json!({ "action": "reset_position" }),
                );
            }
            "rescan" => {
                let _ = app.emit_to(
                    "pet",
                    "pet-command",
                    serde_json::json!({ "action": "rescan_assets" }),
                );
            }
            "open_dir" => {
                let _ = assets::open_assets_folder(app.clone());
            }
            "autostart" => {
                let mgr = app.autolaunch();
                let currently = mgr.is_enabled().unwrap_or(false);
                let res = if currently {
                    mgr.disable()
                } else {
                    mgr.enable()
                };
                if res.is_ok() {
                    let _ = autostart_item.set_checked(!currently);
                }
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        })
        .build(app)?;

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let hitbox = window_ctrl::SharedHitbox::default();
    let hitbox_for_thread = hitbox.clone();

    tauri::Builder::default()
        .manage(hitbox)
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--autostart"]),
        ))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .register_uri_scheme_protocol("petasset", |ctx, request| {
            assets::handle_petasset_request(ctx.app_handle(), request)
        })
        .setup(move |app| {
            setup_tray(app)?;

            let saved = prefs::load_prefs(app.handle().clone());
            if let Some(win) = app.get_webview_window("pet") {
                let _ = win.set_always_on_top(saved.always_on_top);
                if let (Some(x), Some(y)) = (saved.pos_x, saved.pos_y) {
                    let _ = win.set_position(tauri::LogicalPosition::new(x, y));
                } else {
                    window_ctrl::position_on_taskbar_corner(app.handle());
                }
            }

            window_ctrl::spawn_clickthrough_watcher(app.handle().clone(), hitbox_for_thread);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            assets::scan_assets,
            assets::get_asset_base_url,
            assets::open_assets_folder,
            prefs::load_prefs,
            prefs::save_prefs,
            window_ctrl::get_work_area,
            window_ctrl::get_pet_position,
            window_ctrl::set_pet_position,
            window_ctrl::set_always_on_top,
            window_ctrl::update_hitboxes,
            window_ctrl::get_global_cursor,
            window_ctrl::open_control_panel,
            window_ctrl::dispatch_pet_command,
            window_ctrl::send_native_notification,
            window_ctrl::get_autostart_enabled,
            window_ctrl::set_autostart_enabled,
            window_ctrl::quit_app,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Gemini Desktop Pet");
}

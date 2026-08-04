// Hydra/GFX desktop shell. Deliberately thin (design doc §14): this process
// spawns the hydra-server sidecar, waits for it to report healthy, then
// opens a webview pointed at the sidecar's own HTTP server. Nothing of
// consequence lives here — the control panel, renderer, and playout engine
// are all served by hydra-server, identically whether or not Tauri is
// involved.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::Mutex;
use std::time::{Duration, Instant};

use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;

const DEFAULT_PORT: u16 = 9350;
const HEALTH_TIMEOUT: Duration = Duration::from_secs(5);
const HEALTH_POLL_INTERVAL: Duration = Duration::from_millis(150);

struct SidecarState(Mutex<Option<CommandChild>>);

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            // Second launch: focus the existing window instead of starting a second server.
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .manage(SidecarState(Mutex::new(None)))
        .setup(|app| {
            let handle = app.handle().clone();
            let data_dir = app
                .path()
                .app_data_dir()
                .expect("resolve app data dir");
            std::fs::create_dir_all(&data_dir).expect("create app data dir");

            let port = DEFAULT_PORT;
            let (mut events, child) = handle
                .shell()
                .sidecar("hydra-server")
                .expect("hydra-server sidecar binary not found — run `bun run build:sidecar` in apps/server first")
                .args([
                    "--port",
                    &port.to_string(),
                    "--data-dir",
                    data_dir.to_string_lossy().as_ref(),
                ])
                .spawn()
                .expect("failed to spawn hydra-server sidecar");

            *app.state::<SidecarState>().0.lock().unwrap() = Some(child);

            // Forward the sidecar's own logs into ours rather than swallowing them.
            tauri::async_runtime::spawn(async move {
                while let Some(event) = events.recv().await {
                    match event {
                        CommandEvent::Stdout(line) => {
                            print!("[hydra-server] {}", String::from_utf8_lossy(&line))
                        }
                        CommandEvent::Stderr(line) => {
                            eprint!("[hydra-server] {}", String::from_utf8_lossy(&line))
                        }
                        _ => {}
                    }
                }
            });

            spawn_health_check_and_open_window(handle.clone(), port);
            build_tray(&handle, port)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            // On exit: stop the sidecar so it can close WS connections, flush the
            // pending snapshot debounce, and checkpoint the SQLite WAL rather
            // than being killed alongside the parent with no warning.
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                if let Some(state) = window.try_state::<SidecarState>() {
                    if let Some(child) = state.0.lock().unwrap().take() {
                        let _ = child.kill();
                    }
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running hydra-desktop");
}

fn spawn_health_check_and_open_window(handle: AppHandle, port: u16) {
    std::thread::spawn(move || {
        let health_url = format!("http://127.0.0.1:{port}/api/system/health");
        let deadline = Instant::now() + HEALTH_TIMEOUT;
        let mut healthy = false;
        while Instant::now() < deadline {
            if ureq::get(&health_url).call().is_ok() {
                healthy = true;
                break;
            }
            std::thread::sleep(HEALTH_POLL_INTERVAL);
        }

        let window_handle = handle.clone();
        let _ = handle.run_on_main_thread(move || {
            let result = if healthy {
                let url = format!("http://127.0.0.1:{port}/");
                WebviewWindowBuilder::new(&window_handle, "main", WebviewUrl::External(url.parse().unwrap()))
                    .title("Hydra/GFX")
                    .inner_size(1400.0, 900.0)
                    .min_inner_size(900.0, 600.0)
                    .build()
            } else {
                WebviewWindowBuilder::new(&window_handle, "main", WebviewUrl::App("error.html".into()))
                    .title("Hydra/GFX — failed to start")
                    .inner_size(600.0, 320.0)
                    .build()
            };
            if let Err(err) = result {
                eprintln!("[hydra-desktop] failed to open window: {err}");
            }
        });
    });
}

fn build_tray(app: &AppHandle, port: u16) -> tauri::Result<()> {
    let open_panel = MenuItem::with_id(app, "open_panel", "Open panel", true, None::<&str>)?;
    let copy_url = MenuItem::with_id(app, "copy_renderer_url", "Copy renderer URL", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open_panel, &copy_url, &quit])?;

    let mut tray = TrayIconBuilder::new().menu(&menu).tooltip("Hydra/GFX");
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }

    tray
        .on_menu_event(move |app, event| match event.id.as_ref() {
            "open_panel" => {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
            "copy_renderer_url" => {
                use tauri_plugin_clipboard_manager::ClipboardExt;
                let url = format!("http://127.0.0.1:{port}/render/program");
                let _ = app.clipboard().write_text(url);
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .build(app)?;
    Ok(())
}

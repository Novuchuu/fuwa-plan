//! Fuwa Plan's native side. Most of it is the shared `fuwa-core` crate (next to this app: Documents\fuwa-core);
//! this file has the thin commands the page calls.

use tauri::Manager;

mod files;
mod open;
mod pc;
mod sync;

#[path = "syncd_app.rs"]
mod syncd_app;

/// The shape of the synced data (src/lib/plan.ts). See `syncd_app::SYNC_FORMAT`.
pub use syncd_app::SYNC_FORMAT;

/// The app's saved data, read once at start. None on a first start.
#[tauri::command(async)]
fn load_state(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fuwa_core::state::read(&dir)
}

/// Save the app's data (never half-written). Returns the space left on the device afterwards (bytes; None if unknown).
#[tauri::command(async)]
fn save_state(app: tauri::AppHandle, data: String) -> Result<Option<u64>, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fuwa_core::state::write(&dir, &data)?;
    Ok(fuwa_core::state::free_space(&dir))
}

/// The home-screen widgets cannot read the page's storage, so the page hands them a small summary here,
/// inside the app's private data folder.
#[tauri::command]
fn save_widget(app: tauri::AppHandle, data: String) -> Result<(), String> {
    if data.len() > 32 * 1024 {
        return Err("widget data too large".into());
    }
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    std::fs::write(dir.join("widget.json"), data).map_err(|e| e.to_string())
}

#[tauri::command]
fn hub_write_command(app: String, name: String, json: String) -> Result<(), String> {
    fuwa_core::hub::write_command(&app, &name, &json)
}

#[tauri::command]
fn hub_inbox_list(app: String) -> Result<Vec<fuwa_core::hub::InboxFile>, String> {
    fuwa_core::hub::inbox_list(&app)
}

#[tauri::command]
fn hub_inbox_delete(app: String, name: String) -> Result<(), String> {
    fuwa_core::hub::inbox_delete(&app, &name)
}

#[tauri::command]
fn hub_inbox_reject(app: String, name: String, body: String, err: String) -> Result<(), String> {
    fuwa_core::hub::inbox_reject(&app, &name, &body, &err)
}

#[tauri::command]
fn hub_read_today(app: String) -> Result<Option<String>, String> {
    fuwa_core::hub::read_today(&app)
}

#[tauri::command]
fn hub_write_today(app: String, json: String) -> Result<(), String> {
    fuwa_core::hub::write_today(&app, &json)
}

#[tauri::command]
fn hub_commands_enabled(app: tauri::AppHandle) -> bool {
    app.path()
        .app_data_dir()
        .ok()
        .map(|d| fuwa_core::hub::hub_commands_enabled(&d))
        .unwrap_or(true)
}

#[tauri::command]
fn hub_set_commands_enabled(app: tauri::AppHandle, on: bool) -> Result<(), String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fuwa_core::hub::set_hub_commands_enabled(&dir, on)
}

#[tauri::command]
fn hub_seen_ids(app: tauri::AppHandle) -> Vec<String> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|d| fuwa_core::hub::hub_seen_ids(&d))
        .unwrap_or_default()
}

#[tauri::command]
fn hub_seen_add(app: tauri::AppHandle, id: String) -> Result<(), String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fuwa_core::hub::hub_seen_remember(&dir, &id)
}

/// Whether this copy can update itself from the project folder on this PC, and whether there is anything new.
#[tauri::command]
fn update_info() -> fuwa_core::update::UpdateInfo {
    fuwa_core::update::info()
}

/// Open the updater window and close the app so it can be replaced.
#[tauri::command]
fn update_start(app: tauri::AppHandle) -> bool {
    let started = fuwa_core::update::start();
    if started {
        app.exit(0);
    }
    started
}

/// Today's automatic backup on the desktop: one file per day in the app's data folder.
#[tauri::command]
fn save_backup(app: tauri::AppHandle, day: String, data: String) -> Result<(), String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("backups");
    fuwa_core::backup::write(&dir, &day, &data)
}

/// Show the folder of automatic backups in File Explorer.
#[tauri::command]
fn open_backups(app: tauri::AppHandle) -> bool {
    let Ok(base) = app.path().app_data_dir() else { return false };
    let dir = base.join("backups");
    let _ = std::fs::create_dir_all(&dir);
    #[cfg(windows)]
    let opened = std::process::Command::new("explorer.exe").arg(&dir).spawn().is_ok();
    #[cfg(not(windows))]
    let opened = std::process::Command::new("xdg-open").arg(&dir).spawn().is_ok();
    opened
}

/// Save a file the person asked for (a backup) into their Downloads folder, and return where it went.
#[tauri::command]
fn save_file(app: tauri::AppHandle, name: String, data: String) -> Result<String, String> {
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    files::save(&dir, &name, &data).map(|p| p.to_string_lossy().into_owned())
}

/// Show the file save_file last wrote, selected in File Explorer.
#[tauri::command]
fn show_saved() -> bool {
    files::show_last()
}

/// Percent-encoding for one query value, the same set encodeURIComponent leaves alone.
fn encode_task(task: &str) -> String {
    const OK: &str = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.!~*'()";
    let mut out = String::new();
    for b in task.as_bytes() {
        if OK.as_bytes().contains(b) {
            out.push(*b as char);
        } else {
            out.push_str(&format!("%{b:02X}"));
        }
    }
    out
}

/// Whether this computer has an app registered for fuwa-focus://. Checked first so a missing app does not
/// raise the system "pick an app" dialog; the page says so itself.
fn focus_installed() -> bool {
    #[cfg(windows)]
    {
        ["HKCU\\Software\\Classes\\fuwa-focus", "HKLM\\Software\\Classes\\fuwa-focus"]
            .iter()
            .any(|key| std::process::Command::new("reg").args(["query", key]).output().map(|o| o.status.success()).unwrap_or(false))
    }
    #[cfg(not(windows))]
    {
        std::process::Command::new("xdg-mime")
            .args(["query", "default", "x-scheme-handler/fuwa-focus"])
            .output()
            .map(|o| o.status.success() && !String::from_utf8_lossy(&o.stdout).trim().is_empty())
            .unwrap_or(false)
    }
}

/// Open Fuwa Focus on this task (`fuwa-focus://start?task=`). False when it is not installed. Local only.
#[tauri::command]
fn open_focus(task: String) -> bool {
    let task: String = task.chars().take(120).collect();
    if task.is_empty() || !focus_installed() {
        return false;
    }
    let url = format!("fuwa-focus://start?task={}", encode_task(&task));
    #[cfg(windows)]
    {
        // rundll32, not cmd: cmd would treat %20 as an environment variable.
        std::process::Command::new("rundll32.exe").args(["url.dll,FileProtocolHandler", &url]).spawn().is_ok()
    }
    #[cfg(not(windows))]
    {
        std::process::Command::new("xdg-open").arg(&url).spawn().is_ok()
    }
}

/// Save an export the person asked for, through the system save dialog. Empty when they cancel.
#[tauri::command]
async fn save_export(app: tauri::AppHandle, name: String, data: String) -> Result<String, String> {
    use tauri_plugin_dialog::DialogExt;
    let name = files::safe_name(&name).ok_or("not a file name this app writes")?.to_string();
    let lower = name.to_ascii_lowercase();
    let (title, label, ext) = if lower.ends_with(".ics") {
        if data.is_empty() || data.len() > files::MAX_BYTES || !data.starts_with("BEGIN:VCALENDAR") {
            return Err("not a calendar".into());
        }
        ("Export calendar", "iCalendar", "ics")
    } else if lower.ends_with(".csv") {
        if data.is_empty() || data.len() > files::MAX_BYTES || !data.starts_with("Subject,") {
            return Err("not a spreadsheet".into());
        }
        ("Export spreadsheet", "CSV", "csv")
    } else if lower.ends_with(".json") {
        if data.is_empty() || data.len() > files::MAX_BYTES || serde_json::from_str::<serde_json::Value>(&data).ok().filter(|v| v.is_object()).is_none() {
            return Err("not json".into());
        }
        ("Export data", "JSON", "json")
    } else {
        return Err("not a file this app exports".into());
    };
    let picked = app.dialog().file().set_title(title).set_file_name(&name).add_filter(label, &[ext]).blocking_save_file();
    let Some(file) = picked else {
        return Ok(String::new());
    };
    let mut path = file.into_path().map_err(|_| "pick a file on this device".to_string())?;
    if path.extension().and_then(|e| e.to_str()).map(|e| e.eq_ignore_ascii_case(ext)) != Some(true) {
        path.set_extension(ext);
    }
    std::fs::write(&path, data.as_bytes()).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().into_owned())
}

/// The local MCP server. Off until Settings turns it on. Desktop only; the phone builds these too and they
/// report that the server is not running.
#[tauri::command]
fn mcp_status() -> fuwa_core::mcp::Status {
    fuwa_core::mcp::status()
}
#[tauri::command]
fn mcp_set(patch: fuwa_core::mcp::Patch) -> Result<fuwa_core::mcp::Status, String> {
    fuwa_core::mcp::apply(patch)
}
#[tauri::command]
fn mcp_disable() -> fuwa_core::mcp::Status {
    fuwa_core::mcp::disable()
}
#[tauri::command]
fn mcp_log() -> Vec<fuwa_core::mcp::LogEntry> {
    fuwa_core::mcp::log()
}

/// PC: copy a checked installer from a paired phone over the existing sync. It is not opened here.
#[tauri::command(async)]
fn update_fetch_release(app: tauri::AppHandle, version: String) -> Result<String, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("sync");
    let path = fuwa_core::release::fetch(&dir, fuwa_core::release::FetchMode::Install { version })?;
    Ok(path.to_string_lossy().into_owned())
}
/// Phone: keep this version's installer so a paired PC can take it later. Refuses until a release key exists.
#[tauri::command(async)]
fn update_cache_release(app: tauri::AppHandle) -> Result<(), String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("sync");
    fuwa_core::release::fetch(&dir, fuwa_core::release::FetchMode::CacheThisVersion)?;
    Ok(())
}
/// Open an installer this app already checked. Any other path is refused.
#[tauri::command]
fn update_launch(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?.join("sync");
    fuwa_core::release::launch(&dir, std::path::Path::new(&path))
}

/// One quiet sync for `--fuwa-background`, before any window exists.
pub fn run_background() -> i32 {
    syncd_app::run()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    fuwa_core::configure(syncd_app::INFO);
    // Before any install path. The matching secret is not in this repo.
    fuwa_core::release::set_pubkey(include_str!("../release.pub"))
        .expect("release.pub is the Fuwa release public key");
    // The project folder is only on the PC that has the source. A phone's copy was built on Windows, so the
    // baked-in path uses `\`, which is not a folder separator here. Expecting a parent used to abort before
    // the window opened. The reason is printed and updating from source stays off.
    if let Err(e) = fuwa_core::update::set_root_from_manifest(env!("CARGO_MANIFEST_DIR")) {
        eprintln!("Fuwa Plan: {e}");
    }
    let builder = tauri::Builder::default();
    // On the PC a second start brings the open window forward instead of opening a second copy.
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
        open::note_args(&args);
        if let Some(w) = app.get_webview_window("main") {
            let _ = w.unminimize();
            let _ = w.show();
            let _ = w.set_focus();
        }
    }));
    // The phone's own haptics: the small tick when a hold opens its menu, the buzz when something is done.
    #[cfg(mobile)]
    let builder = builder.plugin(tauri_plugin_haptics::init());
    builder
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Desktop only. The server binds to 127.0.0.1 and stays off until Settings turns it on.
            #[cfg(desktop)]
            fuwa_core::mcp::start();
            // Listen for paired devices (only once one is paired). Phones too, for phone-to-phone sync.
            sync::start(app.handle());
            open::note_args(&std::env::args().skip(1).collect::<Vec<_>>());
            #[cfg(windows)]
            {
                let _ = pc::tray(app);
                if std::env::args().any(|a| a == pc::HIDDEN_ARG) {
                    if let Some(w) = app.get_webview_window("main") {
                        let _ = w.hide();
                    }
                }
            }
            Ok(())
        })
        .on_window_event(|w, e| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = e {
                if pc::to_tray() {
                    api.prevent_close();
                    let _ = w.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            save_widget,
            sync::sync_reply,
            sync::sync_set_name,
            sync::sync_offer,
            sync::sync_offer_cancel,
            sync::sync_me,
            sync::sync_peers,
            sync::sync_forget,
            sync::sync_read_link,
            sync::sync_pair_link,
            sync::sync_pair_code,
            sync::sync_open,
            sync::sync_send,
            sync::sync_finish,
            sync::sync_cancel,
            sync::sync_get_update,
            sync::sync_revoke,
            sync::sync_background,
            sync::sync_set_background,
            sync::sync_remember_direct,
            sync::sync_tailnet_address,
            sync::sync_set_tailnet_address,
            sync::sync_pair_at,
            sync::sync_away,
            sync::sync_set_away,
            sync::sync_away_collect,
            sync::sync_away_publish,
            sync::sync_pick_away_folder,
            sync::sync_away_key_export,
            sync::sync_away_key_import,
            sync::sync_away_snapshots,
            sync::sync_away_foreign,
            sync::sync_get_pc_update,
            sync::sync_history,
            update_fetch_release,
            update_cache_release,
            update_launch,
            mcp_status,
            mcp_set,
            mcp_disable,
            mcp_log,
            pc::pc_close_to_tray,
            pc::pc_autostart,
            pc::pc_set_autostart,
            pc::pc_tray_status,
            hub_write_command,
            hub_inbox_list,
            hub_inbox_delete,
            hub_inbox_reject,
            hub_read_today,
            hub_write_today,
            hub_commands_enabled,
            hub_set_commands_enabled,
            hub_seen_ids,
            hub_seen_add,
            load_state,
            save_state,
            update_info,
            update_start,
            save_backup,
            open_backups,
            save_file,
            show_saved,
            open_focus,
            save_export,
            open::take_calendar_open,
            open::fetch_webcal
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod focus_url {
    use super::encode_task;

    #[test]
    fn encodes_a_task_the_way_a_link_does() {
        assert_eq!(encode_task("Lab 4"), "Lab%204");
        assert_eq!(encode_task("a/b"), "a%2Fb");
        assert_eq!(encode_task("Café"), "Caf%C3%A9");
    }
}

#[cfg(test)]
mod release_key {
    use super::syncd_app;

    #[test]
    fn the_helper_uses_this_apps_identity() {
        assert_eq!(syncd_app::INFO.scheme, "fuwaplan");
        assert_eq!(syncd_app::INFO.slug, "fuwa-plan");
        assert_eq!(syncd_app::INFO.format, 4);
        assert_eq!(syncd_app::SYNC_FORMAT, 4);
        assert_eq!(syncd_app::INFO.tcp_port, 47323);
        assert_eq!(syncd_app::INFO.discovery_port, 47324);
        assert_eq!(syncd_app::LISTS, ["cats", "items"]);
    }

    #[test]
    fn a_checksum_signed_by_a_different_key_is_refused() {
        fuwa_core::configure(syncd_app::INFO);
        fuwa_core::release::set_pubkey(include_str!("../release.pub")).expect("release.pub");
        let dir = std::env::temp_dir().join(format!("fuwa-plan-release-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        let tmp = dir.join("installer.part");
        std::fs::write(&tmp, b"not-the-installer").unwrap();
        let sums = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef  fuwa-plan-9.9.9-setup.exe\n";
        // Key id 0x11, not the key in release.pub. The checksum never gets as far as a hash compare.
        let sig = "\
untrusted comment: signature from minisign secret key
RUQREREREREREQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=
trusted comment: timestamp:1\tfile:SHA256SUMS.txt
AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==
";
        let err = fuwa_core::release::accept_installer(
            &dir,
            "9.9.9",
            sums,
            sig,
            &tmp,
            fuwa_core::release::VersionRule::NewerThanThisApp,
        )
        .expect_err("a checksum signed by a different key must be refused");
        assert!(err.contains("different key"), "{err}");
        let _ = std::fs::remove_dir_all(&dir);
    }
}

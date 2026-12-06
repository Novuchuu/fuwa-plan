// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // The same job as `fuwa-syncd`: leave a wake mark and exit. No window, no socket, no merge.
    if std::env::args().any(|a| a == "--fuwa-background") {
        if let Some(root) = fuwa_core::shared_folder() {
            let _ = fuwa_core::share::leave_wake(&root);
        }
        return;
    }
    fuwa_plan_lib::run()
}

// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // Same pass as `fuwa-syncd`, before any window, for when the helper file is not beside the app.
    if std::env::args().any(|arg| arg == "--fuwa-background") {
        std::process::exit(fuwa_plan_lib::run_background());
    }
    fuwa_plan_lib::run()
}

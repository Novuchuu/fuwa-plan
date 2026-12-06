//! Quiet background sync. No window. Exits when the pass finishes.
#![cfg_attr(windows, windows_subsystem = "windows")]

#[path = "../syncd_app.rs"]
mod syncd_app;

fn main() {
    std::process::exit(syncd_app::run());
}

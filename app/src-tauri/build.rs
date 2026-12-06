fn main() {
    // Tauri reads the sidecar while compiling and stops if the file is missing.
    // `npm run build:syncd` replaces this stand-in with the real helper before the installer is built.
    ensure_syncd_placeholder();
    tauri_build::build()
}

fn ensure_syncd_placeholder() {
    let Ok(triple) = std::env::var("TARGET") else {
        return;
    };
    let ext = if triple.contains("windows") { ".exe" } else { "" };
    let path = std::path::Path::new("binaries").join(format!("fuwa-syncd-{triple}{ext}"));
    if path.is_file() {
        return;
    }
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    let _ = std::fs::write(&path, []);
}

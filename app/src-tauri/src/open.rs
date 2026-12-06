//! A calendar the operating system handed over: an `.ics` file the person opened, or a `webcal:` link they
//! tapped. The file is read here. The link is not fetched until the page asks, once, because they confirmed.

use std::path::Path;

const MAX_BYTES: u64 = 2_000_000;

enum Opened {
    Path(String),
    Webcal(String),
}

static QUEUE: std::sync::Mutex<Vec<Opened>> = std::sync::Mutex::new(Vec::new());

/// Remember file paths and webcal links from the command line. Anything else (the program itself, flags) is ignored.
pub fn note_args(args: &[String]) {
    let mut queue = QUEUE.lock().unwrap_or_else(|e| e.into_inner());
    for arg in args {
        if let Some(opened) = classify(arg) {
            queue.push(opened);
        }
    }
    if queue.len() > 8 {
        let extra = queue.len() - 8;
        queue.drain(0..extra);
    }
}

fn classify(arg: &str) -> Option<Opened> {
    let t = arg.trim().trim_matches('"');
    if t.is_empty() || t.starts_with('-') {
        return None;
    }
    let low = t.to_ascii_lowercase();
    if low.starts_with("webcal:") || low.starts_with("webcals:") {
        return Some(Opened::Webcal(t.to_string()));
    }
    if low.ends_with(".ics") {
        return Some(Opened::Path(t.to_string()));
    }
    None
}

fn read_ics(path: &str) -> Result<String, String> {
    let path = Path::new(path);
    let name = path.file_name().and_then(|s| s.to_str()).unwrap_or("");
    if !name.to_ascii_lowercase().ends_with(".ics") {
        return Err("That isn't a calendar file.".into());
    }
    let meta = std::fs::metadata(path).map_err(|_| "Couldn't open that calendar.".to_string())?;
    if !meta.is_file() {
        return Err("Couldn't open that calendar.".into());
    }
    if meta.len() > MAX_BYTES {
        return Err("That calendar is too big.".into());
    }
    let bytes = std::fs::read(path).map_err(|_| "Couldn't open that calendar.".to_string())?;
    let text = String::from_utf8_lossy(&bytes).trim_start_matches('\u{feff}').to_string();
    if !text.to_ascii_uppercase().contains("BEGIN:VCALENDAR") {
        return Err("That isn't a calendar file.".into());
    }
    Ok(text)
}

/// `webcal:` becomes `http:`, and `webcals:` becomes `https:`. Anything else is refused.
pub fn webcal_http(raw: &str) -> Result<String, String> {
    let raw = raw.trim();
    if raw.is_empty() || raw.len() > 2000 || raw.chars().any(|c| c.is_control() || c.is_whitespace()) {
        return Err("That link isn't a calendar.".into());
    }
    let low = raw.to_ascii_lowercase();
    let (https, rest) = if low.starts_with("webcals://") {
        (true, &raw["webcals://".len()..])
    } else if low.starts_with("webcal://") {
        (false, &raw["webcal://".len()..])
    } else {
        return Err("That link isn't a calendar.".into());
    };
    if rest.is_empty() || rest.contains('@') || rest.contains('\\') {
        return Err("That link isn't a calendar.".into());
    }
    let host = rest.split(['/', '?', '#']).next().unwrap_or("");
    if host.is_empty() || host.starts_with('.') || host.ends_with('.') || host.contains("..") {
        return Err("That link isn't a calendar.".into());
    }
    Ok(format!("{}://{rest}", if https { "https" } else { "http" }))
}

fn json_open(kind: &str, key: &str, value: &str) -> String {
    serde_json::json!({ "kind": kind, key: value }).to_string()
}

/// The next calendar the system opened, as JSON. Empty when there is nothing waiting. A webcal link is not fetched.
#[tauri::command]
pub fn take_calendar_open() -> String {
    let next = {
        let mut queue = QUEUE.lock().unwrap_or_else(|e| e.into_inner());
        if queue.is_empty() { None } else { Some(queue.remove(0)) }
    };
    match next {
        Some(Opened::Webcal(url)) => json_open("webcal", "url", &url),
        Some(Opened::Path(path)) => match read_ics(&path) {
            Ok(text) => json_open("ics", "text", &text),
            Err(message) => json_open("error", "message", &message),
        },
        None => String::new(),
    }
}

/// Download a webcal link once. Called only after the person taps Download once. Nothing is stored and nothing is polled.
#[tauri::command]
pub async fn fetch_webcal(url: String) -> Result<String, String> {
    let target = webcal_http(&url)?;
    // ring builds without cmake. It has no post-quantum suite; a one-time calendar download does not need one.
    #[allow(deprecated)]
    let _ = rustls::crypto::ring::default_provider().install_default();
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::limited(5))
        .timeout(std::time::Duration::from_secs(20))
        .user_agent(concat!("FuwaPlan/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|_| "Couldn't download that calendar.".to_string())?;
    let resp = client.get(&target).send().await.map_err(|_| "Couldn't download that calendar.".to_string())?;
    if !resp.status().is_success() {
        return Err("Couldn't download that calendar.".into());
    }
    if resp.content_length().is_some_and(|n| n > MAX_BYTES) {
        return Err("That calendar is too big.".into());
    }
    let bytes = resp.bytes().await.map_err(|_| "Couldn't download that calendar.".to_string())?;
    if bytes.len() as u64 > MAX_BYTES {
        return Err("That calendar is too big.".into());
    }
    let text = String::from_utf8_lossy(&bytes).trim_start_matches('\u{feff}').to_string();
    if !text.to_ascii_uppercase().contains("BEGIN:VCALENDAR") {
        return Err("That link did not return a calendar.".into());
    }
    Ok(text)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn links() {
        assert_eq!(webcal_http("webcal://example.com/cal.ics").unwrap(), "http://example.com/cal.ics");
        assert_eq!(webcal_http("webcals://example.com/a").unwrap(), "https://example.com/a");
        assert!(webcal_http("https://example.com/a").is_err());
        assert!(webcal_http("webcal://user:pass@example.com/a").is_err());
        assert!(webcal_http("webcal://").is_err());
        assert!(webcal_http("javascript:alert(1)").is_err());
    }

    #[test]
    fn only_calendars_are_queued() {
        assert!(classify("C:\\Users\\me\\lab.ics").is_some());
        assert!(classify("webcal://example.com/x").is_some());
        assert!(classify("--hidden").is_none());
        assert!(classify("fuwa-plan.exe").is_none());
        assert!(classify("notes.json").is_none());
    }
}

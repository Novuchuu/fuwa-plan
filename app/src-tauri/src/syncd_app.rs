//! The quiet background pass. `fuwa-syncd` and `--fuwa-background` both call [`run`].
//! Scheme, slug, format and ports are the same ones `lib.rs` passes to `configure`.

/// The shape of the synced data (`src/lib/plan.ts`). Bump it when that shape changes.
/// 1: 0.1.0. 2: Start & end items can repeat a reminder while they run (`every`); an event can have no end (one
/// moment, "At 10:00 AM"), which an older app would have turned into 9–10 AM. 3: an event may carry an optional
/// `location` (plain text). Left off when empty, so an event with no location still loads and syncs.
/// 4: rows keep `_fuwa` (a version vector per field, and a tombstone that may have no day). A device that also
/// speaks `compat` still syncs when the numbers differ. A device on an older build does not send `compat`, so
/// it waits until it updates rather than dropping a tombstone and saving that.
pub const SYNC_FORMAT: u64 = 4;

pub const INFO: fuwa_core::AppInfo = fuwa_core::AppInfo {
    scheme: "fuwaplan",
    slug: "fuwa-plan",
    version: env!("CARGO_PKG_VERSION"),
    format: SYNC_FORMAT,
    tcp_port: 47323,
    discovery_port: 47324,
};

/// List keys the page merges (`plan.ts` `SYNC_SPEC`).
pub const LISTS: &[&str] = &["cats", "items"];

fn data_dir() -> Option<std::path::PathBuf> {
    fuwa_core::syncd::app_data_dir("com.novuchuu.fuwaplan")
}

/// One quiet pass, then the caller exits. No window and no notification.
pub fn run() -> i32 {
    fuwa_core::configure(INFO);
    fuwa_core::syncd::run(fuwa_core::syncd::SyncdConfig {
        app_id: INFO.slug,
        data_dir_resolver: data_dir,
        lists: LISTS,
    })
}

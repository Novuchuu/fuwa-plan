# Baseline times

One sample of each command on 1 Dec 2026. These are wall-clock measurements, not a pass/fail limit. A later run on another machine will not match them.

Host: this checkout, Node `v22.23.4`, `rustc 1.100.1`. `app/` and sibling `fuwa-core` already had `npm ci`. The daily data dir was absent before and after.

## Passing verify

`control-plan.mjs verify` exit 0.

| Command | Wall seconds | What that second count includes |
| --- | --- | --- |
| `npm run verify` in `app/` | 10.14 | `svelte-check` (0 errors), `vitest run` (2 files, 27 tests, reported duration 1.24s), `vite build` (client transform 458ms, server build 2.38s, adapter-static wrote `build/`) |
| `cargo +stable test` in sibling `fuwa-core/rust` | 3.17 | Warm. `Finished test profile in 0.03s`, then 21 tests in 3.05s. No crate download. |

## Cold cargo, same day

The first `cargo +stable test` ran against an empty `target/` and downloaded crates during the command.

| Piece | Seconds |
| --- | --- |
| Whole `cargo +stable test` invocation | 9.3 |
| `Finished test profile` compile line | 6.40 |
| 21 tests | 2.80 |

That cold run is the compile baseline. The 3.17s row above is only a warm re-run.

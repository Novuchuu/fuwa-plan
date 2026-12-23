<p align="center">
  <img src="docs/images/fuwa-plan-icon.png" width="96" height="96" alt="Fuwa Plan app icon — a soft calendar flower">
</p>

<h1 align="center">Fuwa Plan</h1>

<p align="center"><em>A soft planner for shifts, gigs, classes, and due dates.</em></p>

<p align="center">
  Part of the <strong>Fuwa</strong> family — Focus, Note, Plan, Dev · Android &amp; Windows · free · local-first
</p>

<p align="center">
  <img src="docs/images/promo-hero.jpg" width="720" alt="Fuwa Plan — soft flower calendar banner">
</p>

Fuwa Plan keeps your week gentle: what is due soon, what is running across days, and a calm day-by-day view — without accounts, ads, or a server holding your life. Your plan lives on **your** devices. The only network use is **Wi‑Fi sync between devices you paired yourself**.

---

## A peek inside

<table>
  <tr>
    <td align="center" width="33%">
      <strong>Coming up</strong><br>
      <sub>Due box · running spans · one card per day</sub><br><br>
      <img src="docs/images/coming-up.png" width="260" alt="Coming up screen with due items and day cards">
    </td>
    <td align="center" width="33%">
      <strong>Month</strong><br>
      <sub>One stripe per day — see the shape of the month</sub><br><br>
      <img src="docs/images/month.png" width="260" alt="Month calendar with per-day stripes">
    </td>
    <td align="center" width="33%">
      <strong>Categories</strong><br>
      <sub>Where your time goes, in two or four weeks</sub><br><br>
      <img src="docs/images/categories.png" width="260" alt="Categories breakdown screen">
    </td>
  </tr>
</table>

Tap anything to open it. Hold for quick actions. Add with **+** in the corner.

---

## What you get

- **Coming up** — what's due in the next two weeks, what's running, then one card per day with its day bar (scroll up for faded past days).
- **Month** — a month grid with a slim bar on each day so busy and quiet days read at a glance.
- **Categories** — events, due items, and start/end markers rolled up by category.
- **Reminders** — Android schedules ahead; desktop reminds you while the app is open.
- **Import** — pull in calendar files (`.ics` / `webcal:`) when *you* ask; Plan does not poll feeds in the background.
- **Backups** — automatic daily backups on device, plus export when you want a copy.

Built with **Rust + SvelteKit 5 + Tauri 2**. A web build is planned later; today the focus is phone and desktop.

---

## Local-first, with optional sync

<p align="center">
  <img src="docs/images/promo-sync.jpg" width="640" alt="Illustration: laptop and phone linked by Wi‑Fi, no cloud">
</p>

| | |
| --- | --- |
| **Your data** | Stays on your phone and PC — not on our servers, because there aren't any. |
| **Sync** | Between **your own** paired devices over the same Wi‑Fi/LAN. No account. |
| **Pairing** | Settings → sync: QR code, six-digit code, or `fuwaplan://pair`. Plan uses its own ports (**47323** TCP / **47324** UDP) so it never mixes with Fuwa Focus or Fuwa Note. |
| **Privacy** | No telemetry, no cloud APIs, no sign-in. |

---

## Install

### Windows

1. Open **[GitHub Releases](https://github.com/Novuchuu/fuwa-plan/releases)** for this repo.
2. Download **`fuwa-plan-<version>-setup.exe`** for the latest tag and run the installer.

**Already have the project folder?** Double-click **`Install Fuwa Plan.bat`** — it builds from `app/` and installs over the old copy while **keeping your data**. For a console log, use `tools\install-plain.bat`.

Desktop updates: **Settings → Updates** (or `Update desktop app.bat` on a dev tree).

### Android

1. From the same **[Releases](https://github.com/Novuchuu/fuwa-plan/releases)** page, download **`fuwa-plan-<version>.apk`**.
2. Install the APK (allow installs from your browser/files app if Android asks).

Fuwa Plan can open `.ics` calendar files you tap in another app.

### NixOS / Linux

The repo is a Nix flake: `nix run` on `x86_64-linux` runs the desktop app. System install, firewall ports for phone sync, and private flake inputs are in **[NIXOS.md](NIXOS.md)**.

---

## Try it in the browser (developers)

Good for a quick look — sync is not available in the dev page, and data is only in that browser profile.

```bash
# fuwa-core must sit next to this repo (see AGENTS.md)
cd app
npm install
npm run dev          # http://localhost:1430
# optional sample plan:
# http://localhost:1430/?sample
```

`npm run verify` runs typecheck, tests, and a production build (same as CI).

---

## Repository layout (short)

| Path | Role |
| --- | --- |
| `app/` | Svelte UI, Tauri shell, Android project under `app/src-tauri/gen/android` |
| `app/src/lib/plan.ts` | Plan model and import validation |
| `app/src/lib/days.ts` | View model for screens |
| `app/src/lib/store.svelte.ts` | Live plan, saves, backups, sync hooks |
| `app/src-tauri/src/lib.rs` | Thin Tauri commands over **fuwa-core** |

**fuwa-core** is shared Fuwa code and must be checked out beside this repo (`../fuwa-core`). `Install Fuwa Plan.bat` can fetch it on Windows if it's missing.

Contributor workflow, CI, and release steps: **[AGENTS.md](AGENTS.md)** · **[RELEASING.md](RELEASING.md)**

---

## License

See **[LICENSE](LICENSE)**.

<p align="center"><sub>Made with care for messy schedules and soft evenings.</sub></p>
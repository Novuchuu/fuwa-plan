<script lang="ts">
  import Sheet from '@fuwa/core/ui/Sheet.svelte';
  import SyncPage from '@fuwa/core/ui/SyncPage.svelte';
  import McpSettings from '@fuwa/core/ui/McpSettings.svelte';
  import HubCommandsSettings from '@fuwa/core/ui/HubCommandsSettings.svelte';
  import { onMount } from 'svelte';
  import { allowNotifications, onPhone, saveFile, onDesktopApp, openBackups, updateInfo, updateStart, type UpdateInfo } from '@fuwa/core/native';
  import { exactAlarmAllowed, openExactAlarmSettings } from '../exactAlarm';
  import { addDays, clock, isDay, today } from '@fuwa/core/dates';
  import { aliveCats, type Reminder } from '../plan';
  import { P, S, ui, setSettings, backupText, readBackup, restore, updateCat, save, saver, tonesOf } from '../store.svelte';
  import { calendarIcs, itemsInRange, parseIcs } from '../ics';
  import { calendarCsv, calendarJson } from '../export';
  import { shareCalendar } from '../share';
  import { offerImport } from '../inbox.svelte';
  import { reminderText } from '../fmt';
  import { toast } from '../nav.svelte';
  import { OTHER_APPS } from '../apps';
  import TimeChip from './TimeChip.svelte';
  import Icon from './Icon.svelte';

  /* Settings: sync, reminders, the day bar, your data, and about. Each row opens a small sheet. */
  type Open = '' | 'sync' | 'notify' | 'newRem' | 'quiet' | 'bar' | 'week' | 'restore' | 'archived' | 'apps' | 'update' | 'export';
  let open = $state<Open>('');
  const close = () => (open = '');

  const sync = $derived(S.sync);
  const peersText = $derived(sync.peers.length ? sync.peers.map((p) => (p.kind === 'phone' ? 'Phone' : p.kind === 'pc' ? 'PC' : p.name)).join(' · ') : 'None');
  const hour = (h: number) => (h === 0 || h === 24 ? '12 AM' : h === 12 ? '12 PM' : h < 12 ? `${h} AM` : `${h - 12} PM`);
  const archived = $derived(aliveCats(P.cats).filter((c) => c.archived));
  const lastBackup = $derived(P.device.lastBackup ? (new Date(P.device.lastBackup).toDateString() === new Date().toDateString() ? 'today' : new Date(P.device.lastBackup).toLocaleDateString([], { month: 'short', day: 'numeric' })) : 'never');

  async function toggleNotify(on: boolean) {
    if (on && !(await allowNotifications()) && onDesktopApp() === false) toast("Notifications are off for Fuwa Plan in the phone's settings");
    setSettings({ notify: on });
  }

  async function backupNow() {
    const where = await saveFile(`Fuwa Plan backup ${today()}.json`, backupText());
    if (where) {
      P.device.lastBackup = Date.now();
      save();
      toast(`Saved to ${where.length > 40 ? 'Downloads' : where}`);
    } else toast("Couldn't save the backup");
  }

  let restoreMsg = $state('');
  let pending = $state<ReturnType<typeof readBackup> | null>(null);
  async function pickFile(e: Event) {
    restoreMsg = '';
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      pending = readBackup(await f.text());
    } catch (err) {
      restoreMsg = (err as Error).message;
    }
  }

  /* Updates (like Fuwa Focus and Fuwa Note): only on the PC that has the project folder; hidden everywhere else. */
  let upd = $state<UpdateInfo | null>(null);
  let updMsg = $state('');
  const when = (secs: number) => new Date(secs * 1000).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  async function checkUpdates(say = true) {
    upd = await updateInfo();
    if (say && upd) updMsg = upd.newer ? '' : 'You have the latest version.';
  }
  async function runUpdate() {
    updMsg = 'Opening the updater.';
    /* The app closes itself for the update, so everything is saved first. */
    await saver.saveNow();
    if (!(await updateStart())) updMsg = "The updater couldn't start. Run \"Update desktop app\" in the project folder instead.";
  }
  let exactAlarm = $state<boolean | null>(null);
  let exactAlarmExplain = $state(false);
  function refreshExactAlarm() {
    if (!onPhone()) return;
    exactAlarm = exactAlarmAllowed();
  }

  onMount(() => {
    checkUpdates(false);
    refreshExactAlarm();
    const onVis = () => {
      if (!document.hidden) refreshExactAlarm();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  });

  const REMS: (Reminder | null)[] = [null, { n: 1, unit: 'hours' }, { n: 1, unit: 'days', at: '09:00' }, { n: 2, unit: 'days', at: '09:00' }, { n: 1, unit: 'weeks', at: '09:00' }];
  const same = (a: Reminder | null, b: Reminder | null) => JSON.stringify(a) === JSON.stringify(b);

  /* A local file of the days and kinds picked here. It never leaves this device except through the share sheet the person opens. */
  type ExpKind = 'ics' | 'csv' | 'json';
  let expKind = $state<ExpKind>('ics');
  let icsFrom = $state('');
  let icsTo = $state('');
  let icsEvents = $state(true);
  let icsDue = $state(true);
  let icsSpans = $state(true);
  let icsMsg = $state('');
  let importPick = $state<HTMLInputElement>();
  const expNote = $derived(
    expKind === 'csv'
      ? 'A spreadsheet for Google Calendar, Outlook or Excel. The columns are the ones those calendars import. It stays on this device.'
      : expKind === 'json'
        ? 'The items themselves, for another app or a tool. It stays on this device. It is not a full backup.'
        : 'An .ics file other calendars can open. It stays on this device. On a computer you choose where to save it. On a phone it opens the share sheet.'
  );
  function openExport() {
    icsFrom = ui.today;
    icsTo = addDays(ui.today, 365);
    icsEvents = true;
    icsDue = true;
    icsSpans = true;
    expKind = 'ics';
    icsMsg = '';
    open = 'export';
  }
  async function runExport() {
    icsMsg = '';
    if (!isDay(icsFrom) || !isDay(icsTo)) {
      icsMsg = 'Pick the days.';
      return;
    }
    if (!icsEvents && !icsDue && !icsSpans) {
      icsMsg = 'Pick at least one kind.';
      return;
    }
    const from = icsFrom <= icsTo ? icsFrom : icsTo;
    const to = icsFrom <= icsTo ? icsTo : icsFrom;
    const range = { from, to, events: icsEvents, dues: icsDue, spans: icsSpans };
    if (!itemsInRange(P.items, range).length) {
      icsMsg = 'Nothing in those days.';
      return;
    }
    const data = { cats: P.cats, items: P.items };
    const text = expKind === 'csv' ? calendarCsv(data, range) : expKind === 'json' ? calendarJson(data, range, __APP_VERSION__) : calendarIcs(data, range);
    const how = await shareCalendar(`Fuwa Plan ${from}.${expKind}`, text);
    if (how === 'cancelled') return;
    if (how === 'failed') {
      icsMsg = "Couldn't export the calendar.";
      return;
    }
    icsMsg = how === 'shared' ? 'The share sheet is open.' : 'Saved.';
    toast(icsMsg);
  }

  async function onImportFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    const text = await f.text();
    if (text.length > 2_000_000) {
      offerImport({ kind: 'error', message: 'That calendar is too big.' });
      return;
    }
    const batch = parseIcs(text);
    if (batch.problem && !batch.events.length) {
      offerImport({ kind: 'error', message: batch.problem });
      return;
    }
    offerImport({ kind: 'ics', text });
  }
</script>

{#snippet row(label: string, value: string, what: Open | (() => void))}
  <button type="button" class="row" onclick={() => (typeof what === 'function' ? what() : (open = what))}>
    <b>{label}</b><span>{value}</span><Icon name="right" size={14} color="var(--dash)" />
  </button>
{/snippet}

<div class="set">
  <h2>SYNC</h2>
  <div class="group">{@render row('Paired devices', peersText, 'sync')}{@render row('Pair a new device', '', 'sync')}</div>
  <h2>REMINDERS</h2>
  <div class="group">
    {@render row('Notifications', P.settings.notify ? 'On' : 'Off', 'notify')}
    {@render row('New items start with', P.settings.newRem ? reminderText(P.settings.newRem).replace(/ at .*/, '') : 'Nothing', 'newRem')}
    {@render row('Quiet hours', P.settings.quietFrom && P.settings.quietTo ? `${clock(P.settings.quietFrom, true)} – ${clock(P.settings.quietTo, true)}` : 'Off', 'quiet')}
  </div>
  <h2>THE DAY BAR</h2>
  <div class="group">
    {@render row('Bar shows', `${hour(P.settings.barFrom)} – ${hour(P.settings.barTo)}`, 'bar')}
    {@render row('Week starts on', P.settings.weekStart === 1 ? 'Monday' : 'Sunday', 'week')}
  </div>
  <h2>DATA</h2>
  <div class="group">
    {@render row('Back up now', `Last: ${lastBackup}`, backupNow)}
    {@render row('Export calendar', 'ics, csv, json', openExport)}
    {@render row('Import calendar', '.ics', () => importPick?.click())}
    {@render row('Restore from a file', '', 'restore')}
    <input bind:this={importPick} class="sr" type="file" accept=".ics,text/calendar" tabindex="-1" aria-hidden="true" onchange={onImportFile} />
    {@render row('Archived categories', String(archived.length), 'archived')}
  </div>
  <h2>ABOUT</h2>
  <div class="group">
    {@render row('Other Fuwa apps', '', 'apps')}
    {#if upd}{@render row('Updates', upd.newer ? 'Ready' : `Built ${when(upd.built)}`, 'update')}{/if}
    {@render row('Version', __APP_VERSION__, () => {})}
  </div>
  <HubCommandsSettings />
  <McpSettings />
</div>

<Sheet open={open === 'sync'} onclose={close} label="Sync">
  {#if open === 'sync'}<SyncPage s={S} appName="Fuwa Plan" what="Everything syncs: categories, what's planned, notes and settings." />{/if}
</Sheet>

<Sheet open={open === 'notify'} onclose={close} label="Notifications">
  <b class="st">Notifications</b>
  <label class="tg"><span>Remind me<small>Each item's reminders, on this device</small></span><input type="checkbox" checked={P.settings.notify} onchange={(e) => toggleNotify(e.currentTarget.checked)} /></label>
  {#if onDesktopApp()}<p class="note">On a computer, reminders come while Fuwa Plan is open (or in the tray).</p>{/if}
  {#if onPhone() && P.settings.notify && exactAlarm === false}
    {#if exactAlarmExplain}
      <p class="note">For reminders to land at the exact minute, Android needs permission for exact alarms. Your calendar and tasks still work if you skip this.</p>
      <div class="row">
        <button type="button" class="btn" onclick={openExactAlarmSettings}>Allow exact alarms</button>
        <button type="button" class="btn" onclick={() => (exactAlarmExplain = false)}>Not now</button>
      </div>
    {:else}
      <button type="button" class="btn" onclick={() => (exactAlarmExplain = true)}>Improve reminder timing</button>
    {/if}
  {/if}
</Sheet>

<Sheet open={open === 'newRem'} onclose={close} label="New items start with">
  <b class="st">New items start with</b>
  <div class="opts">
    {#each REMS as r, i (i)}
      <button type="button" class:on={same(r, P.settings.newRem)} onclick={() => { setSettings({ newRem: r }); close(); }}>{r ? reminderText(r) : 'No reminder'}</button>
    {/each}
  </div>
</Sheet>

<Sheet open={open === 'quiet'} onclose={close} label="Quiet hours">
  <b class="st">Quiet hours</b>
  <p class="note">Reminders that fall inside them wait until they end.</p>
  <label class="tg"><span>Quiet hours</span><input type="checkbox" checked={!!P.settings.quietFrom} onchange={(e) => setSettings(e.currentTarget.checked ? { quietFrom: '23:00', quietTo: '08:00' } : { quietFrom: '', quietTo: '' })} /></label>
  {#if P.settings.quietFrom}
    <div class="times">
      <span>From</span><TimeChip big bind:value={P.settings.quietFrom} label="Quiet from" onset={save} />
      <span>to</span><TimeChip big bind:value={P.settings.quietTo} label="Quiet until" onset={save} />
    </div>
  {/if}
</Sheet>

<Sheet open={open === 'bar'} onclose={close} label="Bar shows">
  <b class="st">The day bar shows</b>
  <p class="note">Free time counts within these hours.</p>
  <div class="label">FROM</div>
  <div class="opts row4">{#each [0, 5, 6, 7, 8, 9] as h (h)}<button type="button" class:on={P.settings.barFrom === h} onclick={() => setSettings({ barFrom: h })}>{hour(h)}</button>{/each}</div>
  <div class="label">TO</div>
  <div class="opts row4">{#each [20, 21, 22, 23, 24] as h (h)}<button type="button" class:on={P.settings.barTo === h} onclick={() => setSettings({ barTo: h })}>{hour(h)}</button>{/each}</div>
</Sheet>

<Sheet open={open === 'week'} onclose={close} label="Week starts on">
  <b class="st">Week starts on</b>
  <div class="opts">
    <button type="button" class:on={P.settings.weekStart === 0} onclick={() => { setSettings({ weekStart: 0 }); close(); }}>Sunday</button>
    <button type="button" class:on={P.settings.weekStart === 1} onclick={() => { setSettings({ weekStart: 1 }); close(); }}>Monday</button>
  </div>
</Sheet>

<Sheet open={open === 'export'} onclose={() => { close(); icsMsg = ''; }} label="Export calendar">
  <b class="st">Export calendar</b>
  <div class="exp-fmt" role="radiogroup" aria-label="File format">
    {#each [['ics', 'Calendar', '.ics'], ['csv', 'Spreadsheet', '.csv'], ['json', 'Data', '.json']] as [k, label, ext] (k)}
      <button type="button" role="radio" aria-checked={expKind === k} class:on={expKind === k} onclick={() => (expKind = k as ExpKind)}><span class="exp-name">{label}</span><span class="exp-ext">{ext}</span></button>
    {/each}
  </div>
  <p class="note">{expNote}</p>
  <label class="ics-when"><span>From</span><input type="date" bind:value={icsFrom} /></label>
  <label class="ics-when"><span>To</span><input type="date" bind:value={icsTo} /></label>
  <label class="tg"><span>Events<small>Shifts, classes, one moment</small></span><input type="checkbox" bind:checked={icsEvents} /></label>
  <label class="tg"><span>Due<small>All day, or at the time it's due</small></span><input type="checkbox" bind:checked={icsDue} /></label>
  <label class="tg"><span>Start & end<small>Including ones that run for days</small></span><input type="checkbox" bind:checked={icsSpans} /></label>
  <button type="button" class="btn dark" onclick={runExport}>Export</button>
  {#if icsMsg}<p class="note" role="status">{icsMsg}</p>{/if}
</Sheet>

<Sheet open={open === 'restore'} onclose={() => { close(); pending = null; restoreMsg = ''; }} label="Restore from a file">
  <b class="st">Restore from a file</b>
  {#if pending}
    <p class="note">This backup has {pending.items.length} things in {pending.cats.length} categories. Restoring replaces what's on this device{S.sync.peers.length ? ' (and your paired devices, at the next sync)' : ''}.</p>
    <div class="btns">
      <button type="button" class="btn" onclick={() => (pending = null)}>Cancel</button>
      <button type="button" class="btn dark" onclick={() => { if (pending) restore(pending); pending = null; close(); toast('Restored'); }}>Restore</button>
    </div>
  {:else}
    <p class="note">Pick a Fuwa Plan backup (a .json file from Back up now).</p>
    <label class="btn dark file">Choose a file<input type="file" accept=".json,application/json" onchange={pickFile} /></label>
    {#if onDesktopApp()}<button type="button" class="btn" onclick={() => openBackups()}>Open the daily backups folder</button>{/if}
    {#if restoreMsg}<p class="note err">{restoreMsg}</p>{/if}
  {/if}
</Sheet>

<Sheet open={open === 'archived'} onclose={close} label="Archived categories">
  <b class="st">Archived categories</b>
  {#each archived as c (c.id)}
    <div class="arch"><i style:background={tonesOf(c.id).color}></i><b>{c.name}</b><button type="button" class="btn sm" onclick={() => updateCat(c.id, { archived: false })}>Bring back</button></div>
  {:else}
    <p class="note">Nothing archived. Hold a category on the Categories screen to archive it.</p>
  {/each}
</Sheet>

<Sheet open={open === 'apps'} onclose={close} label="Other Fuwa apps">
  <b class="st">Other Fuwa apps</b>
  {#each OTHER_APPS as a (a.name)}
    <div class="arch"><i style:background={a.color}></i><span><b>{a.name}</b><small>{a.what}</small></span></div>
  {/each}
</Sheet>

<Sheet open={open === 'update'} onclose={() => { close(); updMsg = ''; }} label="Updates">
  <b class="st">Updates</b>
  {#if upd}
    <p class="note">{upd.newer ? `An update is ready (${when(upd.changed)}).` : `Built ${when(upd.built)}.`} Fuwa Plan closes, rebuilds (a few minutes) and opens again.</p>
    <div class="btns">
      <button type="button" class="btn" onclick={() => checkUpdates()}>Check</button>
      <button type="button" class="btn dark" onclick={runUpdate}>{upd.newer ? 'Update now' : 'Rebuild anyway'}</button>
    </div>
  {/if}
  {#if updMsg}<p class="note" role="status">{updMsg}</p>{/if}
</Sheet>

<style>
  .set { display: flex; flex-direction: column; gap: 8px; padding-bottom: 40px; }
  h2 { margin: 10px 4px 0; font-size: 11px; font-weight: 800; letter-spacing: 1px; color: var(--soft); }
  .group { background: var(--card); border-radius: 16px; overflow: hidden; }
  .row { width: 100%; display: flex; align-items: center; gap: 10px; height: 51px; padding: 0 16px; border: 0; border-top: 1px solid var(--rule); background: none; text-align: left; }
  .row:first-child { border-top: 0; }
  .row b { flex: 1; font-size: 15px; }
  .row span { font-size: 13px; color: var(--faint); }
  .st { display: block; font-size: 18px; font-weight: 800; margin-bottom: 10px; }
  .note { margin: 0 0 12px; font-size: 14px; color: var(--soft); }
  .note.err { color: var(--danger); margin-top: 10px; }
  .tg { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 14px; border-radius: 14px; background: var(--bg); font-size: 15px; font-weight: 700; margin-bottom: 10px; }
  .tg span { display: flex; flex-direction: column; }
  .tg small { font-size: 12px; font-weight: 500; color: var(--soft); }
  .tg input { width: 22px; height: 22px; accent-color: var(--ink); }
  .opts { display: flex; flex-direction: column; gap: 6px; }
  .opts.row4 { flex-direction: row; flex-wrap: wrap; margin-bottom: 12px; }
  .opts button { min-height: 46px; padding: 0 14px; border: 0; border-radius: 14px; background: var(--bg); font-size: 15px; font-weight: 700; text-align: left; }
  .opts button.on { background: var(--accent); color: var(--accent-ink); }
  .label { margin: 6px 0; }
  .times { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 14px; color: var(--soft); }
  .exp-fmt { display: flex; gap: 6px; margin-bottom: 12px; }
  .exp-fmt button { flex: 1; min-width: 0; min-height: 52px; padding: 6px 4px; border: 0; border-radius: 14px; background: var(--bg); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; }
  .exp-fmt button.on { background: var(--accent); }
  .exp-name { font-size: 13px; font-weight: 800; color: var(--ink); }
  .exp-ext { font-size: 11px; font-weight: 700; color: var(--soft); }
  .exp-fmt button.on .exp-name, .exp-fmt button.on .exp-ext { color: var(--accent-ink); }
  .ics-when { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
  .ics-when span { width: 42px; flex-shrink: 0; font-size: 14px; font-weight: 700; color: var(--soft); }
  .ics-when input { flex: 1; min-width: 0; height: 46px; border: 0; border-radius: 14px; background: var(--bg); padding: 0 12px; font-size: 15px; font-weight: 700; color: var(--ink); }
  .times :global(.chip.big) { background: var(--bg); }
  .btns { display: flex; gap: 8px; }
  .btn { flex: 1; height: 48px; border: 0; border-radius: 14px; background: var(--bg); font-size: 15px; font-weight: 700; display: grid; place-items: center; width: 100%; margin-bottom: 8px; }
  .btn.dark { background: var(--accent); color: var(--accent-ink); }
  .btn.sm { width: auto; height: 36px; padding: 0 12px; margin: 0; font-size: 13px; }
  .file { position: relative; overflow: hidden; cursor: pointer; }
  .file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
  .arch { display: flex; align-items: center; gap: 12px; min-height: 52px; border-top: 1px solid var(--rule); }
  .arch i { width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; }
  .arch b { flex: 1; }
  .arch span { display: flex; flex-direction: column; }
  .arch small { color: var(--soft); font-size: 13px; }
</style>

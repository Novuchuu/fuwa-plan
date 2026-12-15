/*
 * Reminder notifications. On a phone, Android is told about every reminder in the next few weeks, so they
 * arrive with the app closed; whenever the data changes they're all replaced. On the desktop (which can't
 * schedule) the open app posts each one when its time comes.
 */
import { cancelNotifications, notificationsAllowed, notifyNow, onPhone, inApp } from '@fuwa/core/native';
import { Schedule, sendNotification } from '@tauri-apps/plugin-notification';
import { upcomingFires } from './days';
import { exactAlarmAllowed } from './exactAlarm';
import { P, save } from './store.svelte';

async function scheduleReminder(id: number, at: number, title: string, body: string): Promise<boolean> {
  if (!inApp() || !onPhone() || at <= Date.now() + 1000) return false;
  try {
    if (!(await notificationsAllowed())) return false;
    sendNotification({ id, title, body, schedule: Schedule.at(new Date(at), false, exactAlarmAllowed()) });
    return true;
  } catch {
    return false;
  }
}

/** Android keeps a few hundred alarms per app; stay well under. */
const MAX = 120;

/** A stable number for a reminder's key (notification ids are numbers). */
function idOf(key: string): number {
  let h = 7;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  return 1000 + (Math.abs(h) % 2_000_000_000);
}

let timer: ReturnType<typeof setTimeout> | null = null;

/** Replace the scheduled reminders (soon, so a burst of changes is one replace). */
export function rescheduleSoon(): void {
  if (!inApp() || !onPhone()) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(reschedule, 1500);
}

async function reschedule(): Promise<void> {
  timer = null;
  const now = Date.now();
  await cancelNotifications(P.device.scheduled);
  const ids: number[] = [];
  if (P.settings.notify) {
    for (const f of upcomingFires(P.items, P.settings, now).slice(0, MAX)) {
      const id = idOf(f.key);
      if (await scheduleReminder(id, f.at, f.title, f.body)) ids.push(id);
    }
  }
  /* Save only when the list changed: saving tells every listener (this one, and the widget writer), so saving
     every time would reschedule again 1.5 s later, forever, while the app is open. A new day does not save:
     the clock only moves `ui.today`, and the widget's midnight redraw only rereads the file it already has. */
  if (ids.length !== P.device.scheduled.length || ids.some((x, i) => x !== P.device.scheduled[i])) {
    P.device.scheduled = ids;
    save();
  }
}

/** Desktop: post reminders whose time has come while the app is open. Returns a function that stops. */
export function startDesktopReminders(): () => void {
  if (!inApp() || onPhone()) return () => {};
  const check = () => {
    if (!P.settings.notify) return;
    const now = Date.now();
    /* Anything from the last ten minutes that hasn't gone off yet (the PC may have been asleep). */
    for (const f of upcomingFires(P.items, P.settings, now - 10 * 60_000, 1)) {
      if (f.at > now || P.device.fired.includes(f.key)) continue;
      P.device.fired = [...P.device.fired.slice(-400), f.key];
      notifyNow(f.title, f.body);
      save();
    }
  };
  const id = setInterval(check, 30_000);
  check();
  return () => clearInterval(id);
}

/* Words and labels the screens share. */
import { clock, dateOf, daysBetween, minutesOf, monthShort, dateNum, type Day } from '@fuwa/core/dates';
import type { Item, Reminder, Repeat } from './plan';
import { eventMinutes, isMoment } from './days';

const WD = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const WDs = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "TODAY · THU 26", "FRI 27", "SAT JAN 3" (another month), "MON 23". */
export function dayHead(day: Day, today: Day): string {
  const d = dateOf(day);
  const base = `${WD[d.getDay()]} ${monthShort(day) !== monthShort(today) ? monthShort(day).toUpperCase() + ' ' : ''}${d.getDate()}`;
  return day === today ? `TODAY · ${base}` : base;
}

/** "Fri, Nov 27". */
export const dateLong = (day: Day): string => `${WDs[dateOf(day).getDay()]}, ${monthShort(day)} ${dateNum(day)}`;
/** "Fri 27" (this month) or "Fri Dec 4". */
/** "Fri 27" when it's near `today` in the same month, otherwise "Fri Dec 4" ('' for today: always the month). */
export function dateShort(day: Day, today: Day | ''): string {
  return today && monthShort(day) === monthShort(today) && Math.abs(daysBetween(today, day)) < 20 ? `${WDs[dateOf(day).getDay()]} ${dateNum(day)}` : `${WDs[dateOf(day).getDay()]} ${monthShort(day)} ${dateNum(day)}`;
}

/** "1:00 – 10:00 PM", "9:00 AM – 1:00 PM". */
export function timeRange(a: string, b: string): string {
  const pa = minutesOf(a) < 720, pb = minutesOf(b) < 720;
  const ca = clock(a), cb = clock(b);
  return pa === pb ? `${ca.replace(/ (AM|PM)$/, '')} – ${cb}` : `${ca} – ${cb}`;
}

/** "until 10 PM". */
export const until = (it: Item): string => `until ${clock(it.end ?? '00:00', true)}`;

/** "9 h", "7.5 h". */
export function hoursLabel(min: number): string {
  const h = Math.round((min / 60) * 2) / 2;
  return `${Number.isInteger(h) ? h : h.toFixed(1)} h`;
}
export const eventHours = (it: Item) => (isMoment(it) ? '' : hoursLabel(eventMinutes(it)));

const SING: Record<string, string> = { minutes: 'minute', hours: 'hour', days: 'day', weeks: 'week', months: 'month' };
/** "1 day before at 9:00 AM", "30 minutes before". */
export function reminderText(r: Reminder): string {
  const unit = r.n === 1 ? SING[r.unit] : r.unit;
  const at = r.unit === 'minutes' || r.unit === 'hours' ? '' : ` at ${clock(r.at ?? '09:00')}`;
  return `${r.n} ${unit} before${at}`;
}

const WDS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Every Tue at 9:00 AM", "Every other Mon, Thu at 6:00 PM", "Every day at 8:00 AM". Days in week order. */
export function repeatText(r: Repeat, weekStart: 0 | 1 = 0): string {
  const order = (d: number) => (d - weekStart + 7) % 7;
  if (r.days.length === 7) return `Every day${r.weeks === 2 ? ', every other week,' : ''} at ${clock(r.at)}`;
  const days = [...r.days].sort((a, b) => order(a) - order(b)).map((d) => WDS[d]).join(', ');
  return `Every ${r.weeks === 2 ? 'other ' : ''}${days} at ${clock(r.at)}`;
}

/** What the details sheet says for when. */
export function whenText(it: Item): string {
  if (isMoment(it)) return `${dateLong(it.day)} · at ${clock(it.start ?? '09:00')}`;
  if (it.kind === 'event') return `${dateLong(it.day)} · ${timeRange(it.start ?? '09:00', it.end ?? '10:00')}`;
  if (it.kind === 'due') return `Due ${dateLong(it.day)} · ${clock(it.at ?? '23:59')}`;
  const end = it.endDay ?? it.day;
  if (!it.start && !it.end && end === it.day) return `${dateLong(it.day)} · all day`;
  return `${dateLong(it.day)}${it.start ? ' ' + clock(it.start) : ''} → ${dateLong(end)}${it.end ? ' ' + clock(it.end) : ''}`;
}

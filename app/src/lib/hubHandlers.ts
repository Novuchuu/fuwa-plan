import type { HubApplyResult, HubCommand, HubEntityHandler, HubHandlerMap } from '@fuwa/core/hub';
import { isDay, isHm } from '@fuwa/core/dates';
import {
  P,
  addItem,
  updateItem,
  deleteItems,
  restoreItems,
  setDone,
  itemOf,
  liveCats,
} from './store.svelte';
import { rowGone, type Item, type Reminder } from './plan';

function itemMod(id: string): number | null {
  const it = itemOf(id);
  return it ? (it.mod ?? null) : null;
}

function conflict(cmd: HubCommand): boolean {
  const want = cmd.base?.mod;
  if (want === undefined) return false;
  const got = cmd.eid ? itemMod(cmd.eid) : null;
  return got !== null && got !== want;
}

function strField(cmd: HubCommand, key: string): string {
  const v = cmd.fields?.[key];
  return typeof v === 'string' ? v : '';
}

function dayField(cmd: HubCommand, fallback: string): string {
  const d = cmd.fields?.day;
  return typeof d === 'string' && isDay(d) ? d : fallback;
}

function defaultCat(): string {
  return liveCats()[0]?.id ?? '';
}

function defaultRem(): Reminder[] {
  return P.settings.newRem ? [{ ...P.settings.newRem }] : [];
}

function draftFromCmd(cmd: HubCommand, entity: 'event' | 'due', today: string): Omit<Item, 'id' | 'mod'> {
  const day = dayField(cmd, today);
  const title = strField(cmd, 'title').trim() || 'Untitled';
  const cat = strField(cmd, 'cat') || defaultCat();
  const note = strField(cmd, 'note').trim();
  if (entity === 'event') {
    const start = strField(cmd, 'start');
    const end = strField(cmd, 'end');
    const d: Omit<Item, 'id' | 'mod'> = {
      kind: 'event',
      title,
      cat,
      note,
      day,
      start: start && isHm(start) ? start : '09:00',
      rem: defaultRem(),
    };
    if (end && isHm(end)) d.end = end;
    else if (!end && cmd.fields?.atOnce === true) {
      /* one moment */
    } else if (!end && !cmd.fields?.atOnce) d.end = '10:00';
    const loc = strField(cmd, 'location').trim();
    if (loc) d.location = loc;
    return d;
  }
  const at = strField(cmd, 'at');
  return {
    kind: 'due',
    title,
    cat,
    note,
    day,
    at: at && isHm(at) ? at : '23:59',
    rem: defaultRem(),
  };
}

function mergeEdit(existing: Item, cmd: HubCommand, entity: 'event' | 'due', today: string): Item {
  const fresh = draftFromCmd(cmd, entity, today);
  return {
    ...existing,
    title: strField(cmd, 'title').trim() ? fresh.title : existing.title,
    cat: strField(cmd, 'cat') ? fresh.cat : existing.cat,
    note: 'note' in (cmd.fields ?? {}) ? fresh.note : existing.note,
    day: typeof cmd.fields?.day === 'string' ? fresh.day : existing.day,
    ...(entity === 'event'
      ? {
          start: 'start' in (cmd.fields ?? {}) ? fresh.start : existing.start,
          end: 'end' in (cmd.fields ?? {}) ? fresh.end : existing.end,
          location: 'location' in (cmd.fields ?? {}) ? fresh.location : existing.location,
        }
      : { at: 'at' in (cmd.fields ?? {}) ? fresh.at : existing.at }),
    id: existing.id,
    mod: existing.mod,
  };
}

function entityHandlers(entity: 'event' | 'due', today: () => string): HubEntityHandler {
  return {
    add: (cmd: HubCommand): HubApplyResult => {
      if (conflict(cmd)) return { ok: false, conflict: true, err: 'conflict' };
      const eid = cmd.eid!;
      const live = itemOf(eid);
      if (live) return { ok: true, eid };
      const row = P.items.find((x) => x.id === eid);
      if (row && rowGone(row)) {
        const draft = draftFromCmd(cmd, entity, today());
        restoreItems([{ ...draft, id: eid, mod: 0 } as Item]);
        return { ok: true, eid };
      }
      addItem(draftFromCmd(cmd, entity, today()), [], eid);
      return { ok: true, eid };
    },
    edit: (cmd: HubCommand): HubApplyResult => {
      if (conflict(cmd)) return { ok: false, conflict: true, err: 'conflict' };
      const id = cmd.eid!;
      const old = itemOf(id);
      if (!old) return { ok: false, err: 'missing item' };
      updateItem(id, mergeEdit(old, cmd, entity, today()));
      return { ok: true, eid: id };
    },
    remove: (cmd: HubCommand): HubApplyResult => {
      if (conflict(cmd)) return { ok: false, conflict: true, err: 'conflict' };
      const id = cmd.eid!;
      if (!itemOf(id)) return { ok: true, eid: id };
      deleteItems([id]);
      return { ok: true, eid: id };
    },
    restore: (cmd: HubCommand): HubApplyResult => {
      const id = cmd.eid!;
      if (itemOf(id)) return { ok: true, eid: id };
      const row = P.items.find((x) => x.id === id);
      if (!row || !rowGone(row)) return { ok: false, err: 'missing item' };
      const draft = draftFromCmd(cmd, entity, today());
      restoreItems([{ ...draft, id, mod: 0 } as Item]);
      return { ok: true, eid: id };
    },
    ...(entity === 'due'
      ? {
          check: (cmd: HubCommand): HubApplyResult => {
            const id = cmd.eid!;
            const old = itemOf(id);
            if (!old || old.kind !== 'due') return { ok: false, err: 'missing due' };
            const on = cmd.fields?.done !== false;
            setDone(id, on);
            return { ok: true, eid: id };
          },
        }
      : {}),
  };
}

export function planHubHandlers(today: () => string): HubHandlerMap {
  return {
    event: entityHandlers('event', today),
    due: entityHandlers('due', today),
  };
}
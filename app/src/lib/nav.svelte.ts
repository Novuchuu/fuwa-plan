/*
 * Which screen and which sheet is open, and the quick actions a hold offers. Not saved.
 */
import type { HoldItem } from '@fuwa/core/hold.svelte';
import type { Day } from '@fuwa/core/dates';
import { buzz } from '@fuwa/core/native';
import type { Item, Kind } from './plan';
import { deleteItems, groupOf, restoreItems, setDone } from './store.svelte';

export type View = 'home' | 'month' | 'cats' | 'settings';

export interface EditorOpen {
  /** Editing this item ('' = new). */
  id: string;
  kind: Kind;
  day: Day;
  /** Open the copy calendar straight away. */
  copy?: boolean;
}

export const nav = $state({
  view: 'home' as View,
  detail: '' as string,
  editor: null as EditorOpen | null,
  daySheet: '' as Day | '',
  catSheet: '' as string,
  /** The due item whose circle was tapped: its row shows Mark done / Not yet. */
  ticking: '' as string,
  toast: null as null | { text: string; undo?: () => void; at: number },
  /** Ask before deleting an item that has copies. */
  askDelete: '' as string
});

export function toast(text: string, undo?: () => void): void {
  nav.toast = { text, undo, at: Date.now() };
}

export const openDetail = (it: Item) => {
  nav.ticking = '';
  nav.detail = it.id;
};
export const openEditor = (e: EditorOpen) => {
  nav.detail = '';
  nav.editor = e;
};

export function markDone(it: Item, done = true): void {
  setDone(it.id, done);
  nav.ticking = '';
  if (done) {
    buzz();
    toast(`${it.title} done`, () => setDone(it.id, false));
  }
}

/** Delete one item (with Undo), or ask first when it has copies. */
export function remove(it: Item): void {
  if (groupOf(it).length > 1) {
    nav.askDelete = it.id;
    return;
  }
  removeIds([it.id], it.title);
}

export function removeIds(ids: string[], title: string): void {
  nav.detail = '';
  nav.editor = null;
  const gone = deleteItems(ids);
  toast(ids.length > 1 ? `${ids.length} deleted` : `${title} deleted`, () => restoreItems(gone));
}

/** What holding an item offers. */
export function quickActions(it: Item): HoldItem[] {
  const list: HoldItem[] = [];
  if (it.kind === 'due') list.push(it.done ? { icon: '↺', label: 'Not done', run: () => markDone(it, false) } : { icon: '✓', label: 'Mark done', run: () => markDone(it) });
  list.push({ icon: '✎', label: 'Edit', run: () => openEditor({ id: it.id, kind: it.kind, day: it.day }) });
  if (it.kind !== 'span') list.push({ icon: '⧉', label: 'Copy to more days', run: () => openEditor({ id: it.id, kind: it.kind, day: it.day, copy: true }) });
  list.push({ icon: '🗑', label: 'Delete', danger: true, run: () => remove(it) });
  return list;
}

/*
 * Hands the home-screen widgets their summary (built in widgetDays.ts, drawn by Widgets.kt). The page writes it
 * when it opens and when it goes to the background; the widgets only read it. Colours are the categories' own.
 */
import { pushWidget } from '@fuwa/core/native';
import { aliveItems } from './plan';
import { P, ui, tonesOf } from './store.svelte';
import { widgetSummary } from './widgetDays';

export const pushWidgets = () => pushWidget(() => widgetSummary(aliveItems(P.items), P.settings, ui.today, Date.now(), tonesOf));

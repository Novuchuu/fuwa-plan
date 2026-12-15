import { startHubInbox, stopHubInbox } from '@fuwa/core/hub';
import { hubWriteToday, onDesktopApp } from '@fuwa/core/native';
import { ui, P, saver } from './store.svelte';
import { planHubHandlers } from './hubHandlers';
import { buildPlanToday, mergePrevToday } from './hubToday';

let todayTimer: ReturnType<typeof setTimeout> | null = null;

async function pushToday(): Promise<void> {
  if (!onDesktopApp()) return;
  const day = ui.today;
  const now = ui.now;
  const prev = await mergePrevToday(day);
  const body = JSON.stringify(buildPlanToday(day, now, P.settings, P.items, prev));
  await hubWriteToday('plan', body);
}

function scheduleToday(): void {
  if (todayTimer) clearTimeout(todayTimer);
  todayTimer = setTimeout(() => {
    todayTimer = null;
    void pushToday();
  }, 1500);
}

export function startPlanHub(): () => void {
  if (!onDesktopApp()) return () => {};
  const today = () => ui.today;
  startHubInbox({
    app: 'plan',
    handlers: planHubHandlers(today),
    buildToday: () => buildPlanToday(ui.today, ui.now, P.settings, P.items, null),
    onApplied: async () => {
      await saver.saveNow();
      await pushToday();
    },
  });
  const stopChange = saver.onChange(scheduleToday);
  void pushToday();
  return () => {
    stopHubInbox();
    stopChange();
    if (todayTimer) clearTimeout(todayTimer);
  };
}
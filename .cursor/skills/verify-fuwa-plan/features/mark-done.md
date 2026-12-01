# Mark done

Mark done ticks off one due item. The item leaves the due box, a line on its day says it is done, and Undo can put it back.

## Sub-features

- `done-open` opens the due item and marks it done.
- `done-leaves-box` removes it from Due in the next two weeks.
- `done-undo` restores it from the toast.

## How to get to it (user POV)

- On Coming up, choose the due item (not its circle) so its details open, then choose `Mark done`.
- Choose `Undo` on the toast to put it back.

## Driving it with control-plan

Preconditions:

- `control-plan.mjs doctor` is ok and the page is `http://localhost:1430/`.
- An open due item is titled `Verify due`, due today at `23:59`, and Coming up is showing.
- A fresh profile does not have that item. Create it with the due steps in `add-item.md` first. If it is missing, stop and report that precondition. Do not open `/?sample`.

- **Open the item.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser click --role button --name "Verify due, due 11:59 PM" --exact`. Details open.
- **Mark done.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser click --role button --name "Mark done" --exact`.
- **Toast.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --text "Verify due done" --exact` and `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "Undo" --exact`.
- **Left the due box.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --text "Nothing due. Nice." --exact`.
- **Done on the day.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "Verify due, done" --exact`.
- **Proof.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser screenshot --path .cursor/skills/verify-fuwa-plan/evidence/mark-done/done.png --role button --name "Verify due, done" --exact` and `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser snapshot --aria --path .cursor/skills/verify-fuwa-plan/evidence/mark-done/done.aria.txt`. The document title is `Fuwa Plan`.
- **Undo.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser click --role button --name "Undo" --exact`. Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "Verify due, due 11:59 PM" --exact`. The due box shows the item again.

## Gotchas

- A fresh data dir has no due item. That is an unmet precondition, not a reason to load the sample plan.
- The circle labeled `Mark Verify due finished` exists twice when the item is also on today's card (the due box and the day). Do not click that name. Open the row whose exact name is `Verify due, due 11:59 PM`, then `Mark done` in the details.
- The toast leaves after about five seconds. Wait for `Undo` immediately. If it is gone, the done line on the day is the remaining proof, and Undo can no longer be driven in that attempt.
- Only a due item can be marked done. A shift has no `Mark done` button.

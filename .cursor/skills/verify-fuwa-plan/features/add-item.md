# Add a shift or due item

Add saves a shift or a due item onto the plan. A shift is an event in a category that already has a usual time. After a reload, the item is still on Coming up and still in the saved plan.

## Sub-features

- `add-shift` saves a shift for today from Add, using Walmart's usual time.
- `add-due` saves a due item for today from Add.
- `add-persist` shows the saved item again after a reload.
- `add-stored` keeps the item in the isolated profile's saved plan.

## How to get to it (user POV)

- Choose the `Add` button at the top right. It opens New for today, starting as an event.

## Driving it with control-plan

Preconditions:

- `control-plan.mjs doctor` is ok and the page is `http://localhost:1430/`.
- The isolated data dir is the one doctor printed, not the daily data dir.
- Coming up is showing. No item is named `Verify shift` or `Verify due`.

- **Open New.** Choose `Add`. Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser click --role button --name "Add" --exact`. A dialog named `New` appears.
- **Shift is the default.** Walmart is the selected category and it has a usual time, so this event is a shift. Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --text "Walmart's usual time, filled in for you"`.
- **Name the shift.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser fill --role textbox --name "Name" --value "Verify shift"`. The `Save` button enables.
- **Save.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser click --role button --name "Save" --exact`. The dialog closes.
- **See it.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "Verify shift"`. Today's card has one button whose name contains `Verify shift`.
- **Capture the save.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser screenshot --path .cursor/skills/verify-fuwa-plan/evidence/add-item/before-reload.png --role button --name "Verify shift"` and `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser snapshot --aria --path .cursor/skills/verify-fuwa-plan/evidence/add-item/before-reload.aria.txt`.
- **Read the saved plan.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser storage --key fuwa-plan --contains "Verify shift" --path .cursor/skills/verify-fuwa-plan/evidence/add-item/storage-before.json`. The JSON has one item titled `Verify shift`, kind `event`, start `13:00`, end `22:00`. Do not reload before this succeeds.
- **Reload.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser reload`.
- **Still on the page.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "Verify shift"`.
- **Still stored.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser storage --key fuwa-plan --contains "Verify shift" --path .cursor/skills/verify-fuwa-plan/evidence/add-item/storage-after.json`. Kind, start, and end match the file from before the reload.
- **Proof.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser screenshot --path .cursor/skills/verify-fuwa-plan/evidence/add-item/after-reload.png --role button --name "Verify shift"` and `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser snapshot --aria --path .cursor/skills/verify-fuwa-plan/evidence/add-item/after-reload.aria.txt`. Both name the document `Fuwa Plan` and the button `Verify shift`. `control-plan.mjs doctor` still reports `dailyUntouched: true`.

Due item, from the same baseline (no `Verify due` yet):

- **Open New again.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser click --role button --name "Add" --exact`.
- **Choose Due.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser click --role radio --name "Due" --exact`.
- **Name it.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser fill --role textbox --name "Name" --value "Verify due"`.
- **Save.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser click --role button --name "Save" --exact`.
- **See it in the due box.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "Verify due, due 11:59 PM" --exact`.
- **Stored and reloaded.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser storage --key fuwa-plan --contains "Verify due" --path .cursor/skills/verify-fuwa-plan/evidence/add-item/due-before.json`, then `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser reload`, then `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "Verify due, due 11:59 PM" --exact`, then `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser storage --key fuwa-plan --contains "Verify due" --path .cursor/skills/verify-fuwa-plan/evidence/add-item/due-after.json`. The item's kind is `due` and its time is `23:59`.

## Gotchas

- `Add` is on screen before the plan has loaded. Wait until doctor passes, or until `Nothing due. Nice.` is visible on a fresh profile. Saving during the blank load has no category.
- The save is batched. `storage` waits for the title. A reload issued before that wait loses the item.
- `/?sample` fills a demo plan. It is not this journey.
- Walmart's usual time is 1:00 PM to 10:00 PM (`13:00`–`22:00`). A category without a usual time still saves an event, at 9:00–10:00 AM. Assert start and end, not only the title.
- The stored title is trimmed.
- The button name for the shift is `Verify shift, until 10 PM`. The command's name `Verify shift` matches that single button.
- The due row's exact name is `Verify due, due 11:59 PM`. The due box row is longer (it includes the weekday). Without `--exact`, one name matches both.

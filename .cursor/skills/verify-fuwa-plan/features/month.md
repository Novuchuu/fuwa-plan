# Month

Month shows the current month as one stripe per day. Choosing the month name comes back to this month. The arrow keys move to the next or previous month.

## Sub-features

- `month-open` shows this month.
- `month-next` moves one month forward and back.

## How to get to it (user POV)

- Choose the `Month` button in the top screen switch.
- Choose the month name to return to the current month.
- Press the right or left arrow to change month.

## Driving it with control-plan

Preconditions:

- `control-plan.mjs doctor` is ok and the page is `http://localhost:1430/`.
- No dialog is open (New, a day, or an item). Arrow keys are ignored while one is open.

- **Open Month.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser click --role button --name "Month" --exact`.
- **This month.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser name --role button --name "back to this month"`. The printed name contains `back to this month` and the current month.
- **Next month.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser press --key ArrowRight`, then `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser name --role button --name "back to this month"`. The month in the name changed.
- **Back.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser press --key ArrowLeft`, then `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser name --role button --name "back to this month"`. The name matches the first reading.
- **Proof.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser screenshot --path .cursor/skills/verify-fuwa-plan/evidence/month/month.png --role button --name "back to this month"` and `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser snapshot --aria --path .cursor/skills/verify-fuwa-plan/evidence/month/month.aria.txt`. The document title is `Fuwa Plan`.

## Gotchas

- A day cell's name includes the month and the day number, which change. Do not hardcode a date into the command. The stable control is the button whose name contains `back to this month`.
- Arrow keys do nothing while New, a day sheet, or item details are open.
- Swiping the month is the same change as the arrow keys. Drive the keys; a coordinate swipe is not the proof.

# Coming up

Coming up is the home screen. It shows what is due in the next two weeks, what is running now, then one card per day.

## Sub-features

- `coming-open` shows Coming up, including when another screen was open.
- `coming-due` shows the due box, including the empty line when nothing is due.
- `coming-today` shows today's day card.

## How to get to it (user POV)

- Choose the `Coming up` button in the top screen switch. It is the screen a new profile opens on.
- Choose `Coming up` again while it is already open to jump back to today.

## Driving it with control-plan

Preconditions:

- `control-plan.mjs doctor` is ok and the page is `http://localhost:1430/`.
- The profile is the fresh baseline: starter categories, no items.

- **Open Coming up.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser click --role button --name "Coming up" --exact`.
- **Due box.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role region --name "Due in the next two weeks"`. The empty line is visible. Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --text "Nothing due. Nice." --exact`.
- **Today.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role region --name "TODAY"`.
- **Proof.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser screenshot --path .cursor/skills/verify-fuwa-plan/evidence/coming-up/home.png --role region --name "Due in the next two weeks"` and `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser snapshot --aria --path .cursor/skills/verify-fuwa-plan/evidence/coming-up/home.aria.txt`. The snapshot's document title is `Fuwa Plan`, and the text includes `Nothing due. Nice.`

## Gotchas

- `Nothing due. Nice.` means nothing is due. A shift on today does not remove that sentence.
- Today's region name starts with `TODAY` and then the weekday and date. Match `TODAY`, not a hardcoded date.
- Choosing `Coming up` while it is already showing scrolls back to today. It does not open a second copy of the screen.

# Categories

Categories shows where the time goes over two weeks, then each category. A new profile lists the seven starter categories and no hours yet.

## Sub-features

- `cats-open` shows the category list.
- `cats-starters` lists the starter categories on an empty plan.
- `cats-range` switches the count between two weeks and four weeks.

## How to get to it (user POV)

- Choose the `Categories` button in the top screen switch.
- Choose `2 weeks` or `4 weeks` to change the range.
- Choose a category to open it. Hold is not required for this recipe.

## Driving it with control-plan

Preconditions:

- `control-plan.mjs doctor` is ok and the page is `http://localhost:1430/`.
- The profile is the fresh baseline, so no category has hours yet.

- **Open Categories.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser click --role button --name "Categories" --exact`.
- **Range.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "2 weeks" --exact` and `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser click --role button --name "4 weeks" --exact`, then `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser click --role button --name "2 weeks" --exact`.
- **Starters.** Run each of these, in order. `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "Walmart" --exact`. `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "Rhino gig" --exact`. `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "School" --exact`. `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "Games" --exact`. `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "Charity" --exact`. `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "Holidays" --exact`. `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser wait --role button --name "Fun" --exact`.
- **Proof.** Run `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser screenshot --path .cursor/skills/verify-fuwa-plan/evidence/categories/list.png --role button --name "Walmart" --exact` and `.cursor/skills/verify-fuwa-plan/bin/control-plan.mjs browser snapshot --aria --path .cursor/skills/verify-fuwa-plan/evidence/categories/list.aria.txt`. The document title is `Fuwa Plan` and the snapshot names `Walmart` and `School`.

## Gotchas

- After a shift is saved, Walmart's row shows hours, so its accessible name is no longer exactly `Walmart`. Run this recipe from the fresh baseline.
- `+ New` on the New item screen is a different control. It is not this list.
- Archive is on a hold menu and also not this recipe. The empty archive list lives under Settings, which is outside this map.

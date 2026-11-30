# Learnings log

Append-only. Add new entries at the bottom. Do not edit or delete old entries. Each entry has: date, attempt, what went wrong, fix, rule.

## 2026-11-29: Proceed click opened Edit World

- **Attempted:** Clicked "Proceed to main menu" on the "Warning while loading mods" popup at the stored coordinates, without a fresh screenshot.
- **Went wrong:** The click landed on the world list instead. It opened **Edit World** for the Reference world.
- **Fix:** Closed the dialog with Cancel, and did not save or change anything in it.
- **Rule:** Take a screenshot before every click, and confirm the target button's label is visible at that spot. If the screen shows anything other than the expected popup or menu, stop and re-read the screen.

## 2026-11-29 — Left the Game Menu open after loading the world
- Attempted: Play Selected World on Reference 20261128.
- Went wrong: the world loaded with the Esc Game Menu still open, so the next action would have hit menu buttons.
- Fix: click "Back to Game" (about x=1278, y=634 at the default window position), then screenshot to confirm the HUD (coordinates, hotbar) is visible.
- Rule: after loading a world, check the screenshot for the HUD before any action; if the Game Menu is up, press Back to Game first.

## 2026-11-29 — Creative search typed without its first characters
- Attempted: type "crafting table" into the creative search box after one click on the box.
- Went wrong: the box showed "afting table"; the first two characters were lost before focus settled.
- Fix: after clicking the search box, wait about 0.6 s, then type; verify the box text in a screenshot before reading results.

## 2026-11-29 — Clicked a JEI result and opened the recipe view
- Attempted: pick the first search result into hotbar slot 2.
- Went wrong: the click opened the JEI recipe view (Crafting 1/1 with the planks-to-table recipe) instead of moving the item.
- Fix: close the recipe view with Escape, then pick items from the creative grid, not from JEI panels. Verify the cursor holds the item before clicking a hotbar slot.

## 2026-11-29 — Working creative item flow (confirmed by screenshot)
- Open inventory with E. It opens on the Search Items tab, with a search box at about (1335, 603).
- Click the search box, press Ctrl+A and Backspace to clear it, then type the item name one character at a time.
- Focus stays in the search box after typing. Press Tab once to leave the box, then click the result. Each click on a result increments its count (saw 1 → 2 → 3).
- Click the empty bottom placeholder slot to draft the stack; it then appears in the hotbar.
- Press Escape to close the inventory, press a number key (1–9) to pick the hotbar slot, and right-click at the crosshair to place the block. The crafting table was placed this way.
- Warning: clicks that land on a JEI panel open the recipe view, not the item; close it with Escape.

## 2026-11-29 — Picked the wrong search result from its icon
- Attempted: pick the crafting table from three search results by icon.
- Went wrong: the first pick was a different item (the JEI recipe view opened), because icons look alike.
- Fix: hover each result, wait about 1 s for the tooltip, screenshot, read the name, and click only on an exact match. Move to the next result if it doesn't match.

## 2026-11-29 — Typed a command without the chat box open
- Attempted: `/give @s minecraft:oak_planks 4` straight after pressing T.
- Went wrong: the chat box never opened; the letters went to the game as keys. The player moved from 5,71,14 to 10,70,22, a barrel was picked up, and an Emotes wheel appeared.
- Fix: press T, take a screenshot to confirm the chat input line is showing, then type the command and press Enter. Verified afterwards: "Gave 4 [Oak Planks] to ReferencePlayer".

# Minecraft Create reference client: UI facts

Coordinates below were observed on a 2560x1440 primary screen with the Minecraft window at its default position. They are starting guesses only. Minecraft's window position can change (resizes, monitor changes, first launch), so recalculate every target from a fresh screenshot before clicking. Never reuse these numbers blindly.

## Startup popups, in order

1. **"Warning while loading mods"**: click **"Proceed to main menu"**. About x=1277 y=931.
2. **"These mods are out-of-date"**: click **"Don't show again"**. It may not appear on every launch.

## Singleplayer path

1. Main menu: **Singleplayer**.
2. World list: select the **Reference** world, then **"Play Selected World"**. About x=1120 y=875.

Danger: the world list has **Edit**, **Re-Create**, and **Delete** buttons next to **Play Selected World**. A click that lands one row or one button off opens Edit World or deletes a world. Check the target label in a screenshot before every click.

## Leaving the world

1. In-game, press **Esc** to open the Game Menu.
2. Click **"Save and Quit to Title"**.
3. Title screen: click **"Quit Game"** to exit, or **Singleplayer** to play again.

## Reference world mode

The README expects the reference world to be Survival with cheats off. The world list shows the mode (for example "Survival Mode" or "Creative Mode") under the world name. Check it there before playing. If it is Creative or cheats are on, stop and tell the user. Do not change the mode yourself.

## Live log (verification source)
- A terminal window sits behind the Minecraft window and streams the game's live log. The same output is in `<run>\game\logs\latest.log`.
- After each state change (world loaded, save, quit), check the log tail for the matching line before trusting the screenshot alone (for example `Stopping!` on quit).
- Known noise, not failures: PKIX / SSL certificate-path exceptions from mod update checks.

## Confirmed mechanics (update when a new one is verified by screenshot)
Coordinates assume the Minecraft window at its default position on the 2560x1440 screen. Recheck from a screenshot if the window moves.

- Startup: warning popup → Proceed to main menu (1277, 931); out-of-date popup → Don't show again.
- Main menu: Singleplayer (1277, 714). World list: row (1180, 600); Play Selected World (1120, 875); Edit (1040, 922) and Cancel (1515, 922) are the nearby buttons. Do not press Edit or Delete unless asked.
- In world: the HUD (hotbar, coordinates top-left) means no menu is open. If the Game Menu is open, press Back to Game (1278, 634) first.
- Inventory: E opens it on the creative Search Items tab. The search box is at about (1335, 603). Clear it with Ctrl+A, Backspace; type one character at a time; press Tab to leave the box before clicking results.
- Results: each click on a result increments its count (1 → 2 → 3). Draft into the empty bottom placeholder slot (about 1118, 823); it then shows in the hotbar.
- Hotbar: Escape closes the inventory; number keys 1–9 pick the slot; right-click at the crosshair (1280, 720) places the selected block.
- JEI: a click on a JEI panel opens a recipe view, not the item. Close with Escape.
- Exit: Escape → Save and Quit to Title → Quit Game.
- Identify before clicking: hover over each search result, wait about 1 s for the tooltip, take a screenshot, and read the item name. Click only when the name matches. If not, move to the next result and repeat. Do not pick from the icon alone.
- COMMANDS (preferred over inventory search, verified): with cheats on, press T to open chat, then type a command and press Enter. Verified: `/give @s minecraft:oak_planks 4` → chat reads "Gave 4 [Oak Planks] to ReferencePlayer" and the hotbar shows 4. Check the chat box is open in a screenshot before typing; stray letters without chat open move the player or open mod menus (for example an Emotes wheel).

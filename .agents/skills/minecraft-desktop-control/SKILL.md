---
name: minecraft-desktop-control
description: Drive the Create reference Minecraft client on this Windows 11 machine by screenshot and mouse/keyboard input. Prefer mcref for start/stop/scenario capture. Use this skill for first-time UI setup or visual checks that have no game API. Triggers include "control minecraft", "launch the reference game", "click in minecraft", "save and quit", "capture reference world", or navigating menus in the reference client.
---

# Minecraft desktop control (fallback)

Prefer `pnpm mcref prepare|run|stop|collect` for lifecycle and scenario captures. Use this skill only when the probe mod / GameTest path cannot reach a screen (first-time world template, unexpected dialog, visual spot-check).

Control the reference client by looking at the screen and then clicking or typing. Nothing here is automated by game APIs. Every action is a real mouse or keyboard event on the Windows desktop.

## Files

- `scripts/desktop.ps1`: helpers `Get-Screenshot`, `Invoke-Click`, `Send-Keys`, `Wait-Window`.
- `scripts/mc-instance.ps1`: start/stop (prefer `pnpm mcref stop` / `mcref run`).
- `scripts/mc-actions.ps1`: chat, focus, hotbar zoom. Prefer window-relative clicks after pinning size with `mcref prepare --width 1280 --height 720`.
- `scripts/ocr-label.ps1`: optional Windows.Media.Ocr helper to locate a button by label.
- `references/minecraft-create-ui.md`: known screens and approximate coordinates.
- `references/learnings.md`: append-only mistake log. Read it before a session.

## Load the helpers

```powershell
. "$PSScriptRoot/scripts/desktop.ps1"
. "$PSScriptRoot/scripts/mc-actions.ps1"
# Prefer:
pnpm mcref stop
pnpm mcref prepare --pack create --width 1280 --height 720 --json
```

When working from a synced copy under `.claude/skills` or `.cursor/skills`, resolve `$PSScriptRoot` to that copy's `scripts/` folder, or use the repo path `.agents/skills/minecraft-desktop-control/scripts/`.

## Procedure

Repeat this loop for every click. Do not skip steps, even when the coordinates look familiar.

1. **Screenshot.** `Get-Screenshot -Path "$env:TEMP\mc-step.png"` and note the path it returns.
2. **Read the image** with the Read tool. Identify the current screen and the exact label of the target button.
3. **Confirm the target is on screen.** If the label is not visible, stop. Do not click a guessed position.
4. **Locate the click point.** Prefer OCR (`ocr-label.ps1`) or window-relative coordinates from a fixed 1280×720 client. Absolute 2560×1440 guesses are last resort.
5. **Click.** `Invoke-Click -X <x> -Y <y>`. Use `-Double` only when the task calls for it.
6. **Screenshot again and verify.** Confirm the expected screen appeared.

## Safety rules

- **Never click Save, Delete, Re-Create, or Edit on a world unless the user asked.** Prefer Cancel or Esc when unsure.
- **Never change a world's mode, cheats, or settings** without a direct request.
- Use `Send-Keys` only for keys the procedure calls for.
- Before starting a reference client, `pnpm mcref stop` (or `Stop-McInstance`) so only one instance runs.

## Reference world check

The README expects the Reference world to be **Survival with cheats off**. If the world list shows Creative or cheats on, stop and tell the user.

## Self-improvement

When a step goes wrong, recover to a safe state, append `references/learnings.md`, and update coordinates/procedure so the next run avoids it.

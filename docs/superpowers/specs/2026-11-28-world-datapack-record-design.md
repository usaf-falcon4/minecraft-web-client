# Noise worlds keep their worldgen datapacks

Status: implemented. Agreed between Claude and Codex over three read-only consultation rounds on November 28, 2026; the user asked the two to settle it.

## Problem

The additional worldgen datapack was one device-wide setting, and `gendata-ext.zip` depended on the deployment. A saved noise world recorded neither, so changing, removing or losing a pack changed the terrain of its unexplored chunks.

## Approaches

| Approach | Trade-off | Outcome |
|---|---|---|
| Hide the datapack picker | Small, but removes a feature and does not cover `gendata-ext.zip` or an already stored pack | Rejected |
| Record layer hashes only, refuse on mismatch | No storage cost, but a world is blocked as soon as the player changes packs | Rejected |
| Store the layers inside each world | Several MB per noise world; the world carries its packs when copied or exported | Chosen |

## Design

- `<world>/mc-worldgen/manifest.json` is `{ schema: 1, layers: [{ role, sha256, bytes, variant? }] }`, lowest priority first. Roles are `vanilla` (required, with `variant` `full` or `slim`), `extension` and `extra`. A missing role means it was absent. Each layer is stored as `<sha256>.zip`. The manifest is written last, by rename, and read back.
- The layers are resolved on the first generation request of a server and are the same for every dimension of it. Each server's provider travels in its generation options and is put into the existing seam `__MC_WORLDGEN_DATAPACK_URL` only while one of its generators is asked for something, so a replaced server that is still running keeps its own layers. Pack URLs live as long as the page.
- Every stored file is read back before it counts as stored, because the folder access backend reports writes finished early. Reading and recording take turns per world across tabs through Web Locks, and recording rechecks for a record first. A manifest left broken by a failed write is removed; if it cannot be, generation stops.
- Web Locks exist only in secure contexts. On a plain-http address (a LAN address, not localhost) recorded worlds are honoured, but no new record is written and the player is told, because two tabs could otherwise replace each other's record.
- A world without a record (new, imported from Java, or older) takes the layers in effect then, which is the previous behaviour, and keeps them. An existing world is told once.
- Recorded layers are never replaced by current ones. A missing or altered layer, or an unreadable manifest, stops generation with a message and changes no file.
- The bundled vanilla pack is used when the running build ships the recorded variant, so its data stays matched to the generator code. A build with the other variant uses the stored copy.
- Read-only worlds and worlds without a folder honour a record and never write one.
- An existing world is not recorded while a layer cannot be checked (extension detection failed other than "not found", or stored packs could not be read). A new world is recorded with what it was generated with.
- If the record cannot be written, the world plays with the current layers and the player is told.
- Saving a copy of a world includes `mc-worldgen`. The copy itself had a separate defect in `PauseScreen.tsx`, assigned to the save work in progress.

## Not covered

- Terrain can still differ after an app upgrade changes the generator or the bundled data of the same variant.
- History before this change cannot be reconstructed: an existing world is fixed to the layers present when it is next generated.
- No shared storage or cleanup between worlds; deleting a world deletes its layers.
- Web Locks are per origin. An https address and a plain-http address for the same server are different origins, so they do not take turns on one shared world folder.

# Reflection: 20261128-forgemultipart-static

Written by the worker after the judge's verdict (accept).

## Judge findings by category
- [tooling-gap] (minor) voltz:microblock/model-obj/saw: The library card uses a generic model-obj placeholder and the interactive object page omitted the Render panel/geometry, contrary to the viewer guidance. The deterministic capture path rendered the complete normal-shaded geometry, so this limits interactive inspection but does not invalidate the package.

## What went wrong
- The finding is half right. I re-opened `voltz:microblock/model-obj/saw` in object mode after the verdict, and the "OBJ geometry" panel does render the full geometry. The real problems are:
  - **Placeholder thumbnail:** the library card for OBJ models shows a text placeholder.
  - **No load signal:** the object page renders the OBJ asynchronously and gives no "loading" state, so a page read too early looks empty. That is the likely cause of the judge's observation.
  - **Missing controls:** the OBJ panel lacks the "reset camera" and "save capture to job" controls that block views have.
  Root cause: the viewer treats OBJ as a second-class path, built after the block path and tested only through headless capture.
- Captures from the first pass were wrong in two ways that no check caught. Item textures were wrapped onto a cube, and the flat sprite showed its mirrored back face through the double-sided material. I found both by looking at the images, then fixed the viewer and added texel parity (`capture --verify`) before handing off. Root cause: there was no machine comparison between a capture and its source.

## Estimate vs actual
Planned about 15 textures and models from ForgeMultipart. The container holds only 6 visual assets (5 textures, 1 OBJ) plus 16 lang files, so the job took all 22 static entries. Most of the effort went into making the viewer and capture path trustworthy rather than into the port itself.

## Checks that were missing
- Nothing checks that every capturable object in the viewer actually produced a non-empty render. An OBJ that failed to load would still have passed every exact check.
- Nothing ties `saw.obj` to its texture. Without an MTL file the binding is in Java code, so the textured appearance of the model is unverified. This belongs in the unknown tier until a reference capture exists.
- Vacuous 0/0 passes are reported but not flagged by the tool. Both the worker and the judge had to notice them by hand.

## Proposed improvements
<!-- One bullet per proposal: `- [validator|cli|skill|agent|process] <change>` -->
- [cli] Make `modpipe capture` fail when a capture is fully transparent or the viewer reports zero triangles or meshes, so an empty render can't pass silently.
- [cli] Mark vacuous checks (denominator 0) as `vacuous` in the `validate` output and scorecard, so the handoff and review can't miss them.
- [validator] Add an unknown-tier check that lists OBJ models with no `mtllib` or no resolvable texture binding, so the missing texture link is visible in every report.
- [cli] Give OBJ models a rendered library thumbnail and the same reset-camera and save-capture controls as block views, and expose a loading state that `__modpackViewer` waits on.
- [skill] In `modpack-asset-viewer`, tell reviewers to wait for the viewer's ready state, or use `capture`, before concluding that a render is missing.

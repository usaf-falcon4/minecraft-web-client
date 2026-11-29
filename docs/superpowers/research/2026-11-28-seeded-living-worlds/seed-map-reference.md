# User seed-map reference

User-supplied case: [Chunkbase map](https://www.chunkbase.com/apps/seed-map#seed=1950660612351580634&platform=bedrock_26_50&dimension=overworld&x=0&z=0&zoom=0.25).

Preserve seed `1950660612351580634` as exact decimal text. Requested platform token is `bedrock_26_50`, dimension Overworld, center X/Z 0/0, zoom 0.25. These are URL parameters supplied by the user. The map's interactive selection/acceptance and actual predicted coordinates were not inspected; this case is not a captured game fixture.

Chunkbase is useful for choosing candidate locations and viewing world layout. Its documented predictions have limitations and some features lack exact coordinates. Treat it as secondary locator evidence, with matching edition/version, rather than the game oracle. [Seed Map documentation](https://www.chunkbase.com/apps/seed-map).

## Proposed use in the reference corpus

1. Preserve this link unchanged as the Bedrock-requested reference. It does not silently replace the proposed Java 1.21.4 baseline.
2. When authorized reference-capture work begins, verify the actual version selector and record the full displayed edition/version. An unrecognized URL token must not silently use the site's fallback selection.
3. Record candidate biome boundaries, height/topography features and structures as hypotheses. Store dimensions and X/Y/Z with observation status, not just a screenshot.
4. Confirm candidates in an authorized game instance of that same edition/version. Record full settings/add-ons, generated-chunk history, actual observations and discrepancies. A Bedrock case does not certify Java output for the same seed.
5. Independently evaluate this numeric seed under Java 1.21.4 if useful, with a separate case ID. Compare the observed outputs rather than assuming either equivalence or total difference.
6. Select terrain/cave and structure stress cases from those observations, freeze them before evaluating the browser candidate and retain missing/mismatched cases.

This workflow uses the map to reduce search effort. Entity reactions, animation, natural weather and loot execution retain their own source/trace requirements. The site is not a dependency or an approved source of distributable map/data bytes.

## Related open projects found through the credits

[Bedrockified](https://github.com/Earthcomputer/bedrockified) is a research mod whose README scopes its goals to biome generation and selected location mechanics; its setup refers to Minecraft 1.13.1. It is useful historical prior art, not evidence of Bedrock 26.50 compatibility. The repository declares MIT, without relicensing Mojang-derived code/content.

[Amidst](https://github.com/toolbox4minecraft/amidst) describes a seed/version overview and structure/biome locator, explicitly excluding individual mobs/blocks and changes made during play. It declares GPLv3 and requests a maintainer. Treat it as another locator architecture reference, not a drop-in browser or living-world engine.

No map screenshots/data exports, source installs or dependencies were created or modified for this reference.

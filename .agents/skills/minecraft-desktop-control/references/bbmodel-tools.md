# bbmodel headless tools (Blockbench MCP, stdio)

Server: `bbmodel`, registered in user config as `cmd /c npx -y github:jasonjgardner/blockbench-mcp-plugin --root C:/Users/parke/Documents/blockbench-models`.
Verified: loads in a new Claude Code session after restart; create and info work on a smoke model.
Not the Blockbench desktop plugin (its MCP tool list returns empty bodies in this build; do not use).

## Workflow
1. `bbmodel_create` (or `bbmodel_info` on an existing file). Every read returns a `revision`.
2. `bbmodel_edit` with batched operations; pass `expected_revision` so concurrent edits are refused.
3. `bbmodel_validate`, `bbmodel_validate_animations`, `bbmodel_list_animations`.
4. Review: `bbmodel_contact_sheet` (six views), `bbmodel_render` (one PNG, optional animation clip and time), `bbmodel_sample_pose`.
5. Hand off: `bbmodel_web_url` gives a link that opens the model in the Blockbench web app (nothing uploaded).

## Tools (headless)
- Create/edit: `bbmodel_create`, `bbmodel_edit` (add_group, add_cube, update_node, remove_node, add_texture, add_material, assign_texture, add_animation, set_keyframe, remove_keyframe, add_locator, set_particle_keyframe, add_mesh, add_mesh_primitive, edit_mesh, map_mesh_uv, set_model_properties).
- Read: `bbmodel_info`, `bbmodel_outline`, `bbmodel_find_elements`, `bbmodel_get_node`, `bbmodel_list_textures`, `bbmodel_list_animations`.
- Check: `bbmodel_validate` (outliner, degenerate, block limits, floating, interpenetration, mirror), `bbmodel_validate_animations`.
- View: `bbmodel_render`, `bbmodel_contact_sheet`, `bbmodel_sample_pose`.
- Export: `bbmodel_export_bedrock_geometry`, `bbmodel_export_bedrock_animation`, `bbmodel_export_java_block`, `bbmodel_export_modded_entity`, `bbmodel_convert_legacy`.
- Import: `bbmodel_import_java_block` (Java block/item JSON → bbmodel). There is no Bedrock .geo.json or GeckoLib importer, so animated entity models need a generator that maps geo bones/cubes and animation keyframes to bbmodel_edit operations.
- Particles: `bbmodel_particle_effect`, `bbmodel_particle_pack`.
- Launch: `blockbench_launch` (desktop app; separate from the broken plugin).

## Known limits
- The first render downloads about 130 MB of npm packages into a per-user cache.
- Files open in the Blockbench app do not reload automatically.
- Requires Node 23.6+ for the renderer (Node 24 present here).

## Gap to close next
Animated Create models are only inside mod JARs. Extract them through modpipe (inspect → job new → extract → validate → build) into the gitignored work folder, then convert to bbmodel. No local animation files exist yet (checked the CurseForge instance and `.modpack-work`).

Bridge: `node scripts/geckolib-capture/geo2bbmodel.mjs --geo <geo.json> [--anim <animation.json>]` prints `bbmodel_edit` operations for the headless MCP (no Bedrock/GeckoLib importer in bbmodel).

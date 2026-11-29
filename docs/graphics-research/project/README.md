# Switchable graphics project

This folder is the resumable project dossier for improving the Minecraft web client's graphics and building an object/animation comparison workbench. It preserves the research, confirmed requests, proposed architecture, implementation sequence, review feedback, and verification limits from the November 28, 2026 session.

## Start here

1. [Full design specification](spec.md): requirements, architecture, controls, catalog/animation scope, acceptance and open decisions.
2. [Implementation plan](implementation-plan.md): bounded tasks, interfaces, files, tests, dependencies and review gates.
3. [Session handoff and decision log](session-handoff.md): what happened, what exists, review findings, environment changes and exact resumption steps.
4. [Demo and verification](../demo.md): how to try the prototype, what each setting does, evidence and limits.

The production design and implementation plan are **prepared for review**. The user authorized the research, project dossier and isolated demonstration; this folder does not authorize an engine replacement, a dependency installation, or release of a production graphics system.

## Delivered versus future work

| Area | Current state |
|---|---|
| Framework and browser research | Saved, with primary sources and version-specific dependency constraints |
| Exact extension map | Saved for object viewer, whole-game renderer, settings, workers, geometry and effects |
| Primitive comparison demo | Implemented: raster versus real analytic ray tracing, same scene/camera, toggle and wipe |
| Demo quality controls | Implemented: thirteen staged settings, Apply, presets, explanations and validation; exposure, lighting, roughness and red opacity included |
| Short video | Recorded from actual demo modules; roughly ten seconds, software-WebGL evidence |
| All-object catalog | Required project subproject; not implemented by the primitive demo |
| Entity and animation workbench | Required project subproject; adapters, coverage and shared clock still need implementation |
| Arbitrary-object tracing | Requires textured geometry/acceleration representation; not supplied by fixed-box tracing |
| Whole-game enhanced graphics / WebGPU | Proposed staged work, not implemented |
| Physical mobile and hardware performance | Not measured; desktop viewport emulation is layout evidence only |

## Research library

- [Main research](../README.md)
- [Frameworks and capabilities](../frameworks-and-capabilities.md)
- [Exact extension blueprint](../extension-blueprint.md)
- [Catalog and animation research](../catalog-and-animation.md)
- [Existing options and lifecycle](../settings-and-lifecycle.md)
- [Renderer code evidence](../code-evidence.md)
- [Tooling and measurement prerequisites](../implementation-and-tooling.md)

This is a documentation project within the existing repository. No new Git repository, Codex chat, sidebar project, or external service was created. The material correction uses the native `graphics-controls` checkout on `codex/fix-graphics-materials`; the earlier project-local worktree policy was revoked by the user.

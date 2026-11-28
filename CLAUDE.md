@AGENTS.md

## Claude Code notes

- Project skills are in `.claude/skills/` and subagents in `.claude/agents/`. Both are generated from `.agents/` by `pnpm agents:sync`; edit the `.agents/` sources instead.
- Delegate judging to the `modpack-verifier` subagent rather than reviewing your own porting job in the same context. Give it only the job id, not your reasoning.

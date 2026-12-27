# Contributing

## Setup

Node 24 (`.nvmrc`) and pnpm; the version is in `package.json`, and `corepack enable` provides it.
Development uses pnpm only. *Users* can install the packages with any package manager.

```sh
pnpm run setup
pnpm example:frameworks   # hosts on 4200, 4210, 4220, 4230; add ?remote=vue and so on
pnpm example:ssr          # hosts on 4300, 4310, 4320, 4330, 4340
pnpm example:next         # host on 4100
```

Commands, layout and rules are in [AGENTS.md](AGENTS.md). They hold for people and for coding agents.

## Pull requests

1. Branch from `develop`.
2. Run `pnpm run verify`, or the parts of it that your change can affect.
3. Run `pnpm changeset` if a package changed.
4. Open the pull request into `develop`. CI repeats all checks.

Releases: [docs/releasing.md](docs/releasing.md).

## Coding agents

`AGENTS.md` is the only source of instructions. The other files point to it:

| Tool | File |
| --- | --- |
| Codex, Cursor, GitHub Copilot, Zed, Windsurf and others | `AGENTS.md` |
| Claude Code | `CLAUDE.md`, `.claude/settings.json` |
| Gemini CLI | `.gemini/settings.json` |
| Aider | `.aider.conf.yml` |
| Copilot coding agent, environment | `.github/workflows/copilot-setup-steps.yml` |

Skills live in `.agents/skills`. `.claude/skills` is a symbolic link to it.

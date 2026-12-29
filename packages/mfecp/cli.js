#!/usr/bin/env node
// Holds the name, so that `npx mfecp` without an installed CLI runs ours. The command itself is next to the CLI's entry.
await import(new URL('./cli.js', import.meta.resolve('@lordpluha/mfecp-cli')).href)

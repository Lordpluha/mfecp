#!/usr/bin/env node
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { parseArgs } from 'node:util'
import { check, pull } from './index.js'

const USAGE = `Usage:
  mfecp pull <manifest> --out <file.ts>   Write the typed contracts of a remote
  mfecp check <used> <offered>            Fail if a host written for <used> would break with <offered>

<manifest> is a URL or a path. <used> and <offered> are manifests or files written by "mfecp pull".`

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { out: { type: 'string', short: 'o' }, help: { type: 'boolean', short: 'h' } },
  })
  const [command, first, second] = positionals
  if (values.help) {
    console.log(USAGE)
    return 0
  }
  if (command === 'pull' && first && values.out) {
    const { source, untyped } = await pull(first)
    for (const name of untyped) console.warn(`${name} is published without types and was left out`)
    await mkdir(dirname(values.out), { recursive: true })
    await writeFile(values.out, source)
    console.log(`Wrote ${values.out}`)
    return 0
  }
  if (command === 'check' && first && second) {
    const problems = await check(first, second)
    for (const problem of problems) console.error(problem)
    console.log(problems.length ? `${problems.length} incompatible change(s)` : 'Compatible')
    return problems.length ? 1 : 0
  }
  console.error(USAGE)
  return 2
}

try {
  process.exitCode = await main()
} catch (error) {
  console.error(`mfecp: ${(error as Error).message}`)
  process.exitCode = 2
}

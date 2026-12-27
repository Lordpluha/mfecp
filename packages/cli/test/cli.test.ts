import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** Runs the program in this process, so that mutation tests can see it. */
async function mfecp(...args: string[]) {
  const lines = { log: '', warn: '', error: '' }
  for (const name of ['log', 'warn', 'error'] as const)
    vi.spyOn(console, name).mockImplementation((line: string) => void (lines[name] += `${line}\n`))
  const { argv, exitCode } = process
  process.argv = ['node', 'mfecp', ...args]
  vi.resetModules()
  try {
    await import('../src/cli.js')
    return { ...lines, code: process.exitCode }
  } finally {
    process.argv = argv
    process.exitCode = exitCode
    vi.restoreAllMocks()
  }
}

let work: string
let manifest: string
beforeEach(async () => {
  work = await mkdtemp(join(import.meta.dirname, '.tmp-'))
  manifest = join(work, 'manifest.json')
  const components = { Card: { entry: './a.js', css: [], types: './Card.d.ts' }, Old: { entry: './b.js', css: [] } }
  await writeFile(manifest, JSON.stringify({ protocol: '0.1', name: 'r', version: '1', components }))
  await writeFile(join(work, 'Card.d.ts'), 'export interface Contract { props: { text: string }; events: {} }')
})
afterEach(() => rm(work, { recursive: true }))

describe('command line', () => {
  it('explains itself', async () => {
    for (const flag of ['--help', '-h']) {
      const help = await mfecp(flag)
      expect(help.log).toMatch(/mfecp pull .*\n +mfecp check /)
      expect(help.code).toBe(0)
    }
  })

  it('prints the usage as an error if something is missing', async () => {
    for (const args of [[], ['pull', 'a'], ['pull', '--out', 'x.ts'], ['check', 'a'], ['other', 'a', 'b'], ['other', 'a', '--out', 'x.ts']]) {
      const result = await mfecp(...args)
      expect(result.error).toContain('Usage:')
      expect(result.code).toBe(2)
    }
    expect(await mfecp('--unknown')).toMatchObject({ code: 2, error: expect.stringMatching(/^mfecp: .*unknown/) })
  })

  it('writes contracts, into new folders too', async () => {
    for (const flag of ['--out', '-o']) {
      const file = join(work, flag, 'deep/contracts.ts')
      const result = await mfecp('pull', manifest, flag, file)
      expect(result).toMatchObject({ code: 0, log: `Wrote ${file}\n`, warn: 'Old is published without types and was left out\n' })
      expect(await readFile(file, 'utf8')).toContain('text: string')
    }
  })

  it('compares contracts', async () => {
    const file = join(work, 'contracts.ts')
    await mfecp('pull', manifest, '--out', file)
    expect(await mfecp('check', file, manifest)).toMatchObject({ code: 0, log: 'Compatible\n', error: '' })
    await writeFile(join(work, 'Card.d.ts'), 'export interface Contract { props: { text: number }; events: {} }')
    const result = await mfecp('check', file, manifest)
    expect(result).toMatchObject({ code: 1, log: '1 incompatible change(s)\n' })
    expect(result.error).toContain('text')
  })

  it('reports what it cannot read', async () => {
    const result = await mfecp('pull', join(work, 'none.json'), '--out', join(work, 'x.ts'))
    expect(result.code).toBe(2)
    expect(result.error).toMatch(/^mfecp: cannot read .*none\.json/)
  })
})

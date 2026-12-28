// Runs the real `mfecp check` for the changes that the first screen offers. The browser gets only the results.
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { check } from '@lordpluha/mfecp-cli'
import type { Plugin } from 'vite'

const LINES = ['props: {', '  product: string', '  note?: string', '}', 'events: {', '  rate: { stars: number }', '}']
/** `line` is replaced by `by`; without a line, `by` is added to the props. */
const CHANGES: { label: string; line?: string; by: string }[] = [
  { label: 'Rename a prop', line: '  product: string', by: '  title: string' },
  { label: 'Add an optional prop', by: '  badge?: string' },
  { label: 'Require the note', line: '  note?: string', by: '  note: string' },
  { label: 'Send stars as text', line: '  rate: { stars: number }', by: '  rate: { stars: string }' },
  { label: 'Allow null as a note', line: '  note?: string', by: '  note?: string | null' },
]

export interface Change {
  label: string
  /** Lines of the contract, with what the change takes away and brings. */
  lines: { text: string; kind?: 'removed' | 'added' }[]
  problems: string[]
}

async function build(directory: string, name: string, lines: string[]) {
  const folder = join(directory, name)
  await mkdir(folder)
  await writeFile(join(folder, 'ReviewCard.d.ts'), `export interface Contract {\n${lines.join('\n')}\n}`)
  const components = { ReviewCard: { entry: './a.js', css: [], types: './ReviewCard.d.ts' } }
  const manifest = join(folder, 'manifest.json')
  await writeFile(manifest, JSON.stringify({ protocol: '0.1', name: 'reviews', version: '1', components }))
  return manifest
}

async function results(): Promise<Change[]> {
  const directory = await mkdtemp(join(tmpdir(), 'mfecp-site-'))
  try {
    const live = await build(directory, 'live', LINES)
    return await Promise.all(
      CHANGES.map(async ({ label, line, by }, index) => {
        const at = line ? LINES.indexOf(line) : LINES.indexOf('}')
        const after = LINES.toSpliced(at, line ? 1 : 0, by)
        const problems = await check(live, await build(directory, String(index), after))
        const lines: Change['lines'] = after.map((text, i) => (i === at ? { text, kind: 'added' } : { text }))
        if (line) lines.splice(at, 0, { text: line, kind: 'removed' })
        return { label, lines, problems }
      }),
    )
  } finally {
    await rm(directory, { recursive: true })
  }
}

export function changes(): Plugin {
  const id = 'virtual:changes'
  return {
    name: 'site:changes',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load: async (source) => (source === `\0${id}` ? `export default ${JSON.stringify(await results())}` : undefined),
  }
}

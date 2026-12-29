import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { describeExposed } from '../src/index.js'

const remote = (props: string, imports = '') => `import type { RemoteComponent } from '@lordpluha/mfecp-core'
${imports}
declare const card: RemoteComponent<{ props: { ${props} }; events: {} }>
export default card
`

let work: string
beforeEach(async () => {
  work = await mkdtemp(join(import.meta.dirname, '.tmp-'))
})
afterEach(() => rm(work, { recursive: true }))

async function write(files: Record<string, unknown>) {
  for (const [name, content] of Object.entries(files)) {
    await mkdir(dirname(join(work, name)), { recursive: true })
    await writeFile(join(work, name), typeof content === 'string' ? content : JSON.stringify(content))
  }
}

describe('options of the project', () => {
  const paths = { paths: { '@/*': ['./src/*'] } }
  const sources = { 'src/card.ts': remote('user: User', "import type { User } from '@/user'"), 'src/user.ts': 'export interface User { id: number }' }

  it('come from its tsconfig, so `paths` work', async () => {
    await write({ ...sources, 'tsconfig.json': { compilerOptions: paths } })
    expect(describeExposed(join(work, 'src/card.ts'))).toContain('id: number')
  })

  it('come from the referenced project that has the file', async () => {
    await write({
      ...sources,
      'tsconfig.json': { files: [], references: [{ path: './tsconfig.node.json' }, { path: './tsconfig.app.json' }] },
      'tsconfig.node.json': { include: ['*.config.ts'] },
      'tsconfig.app.json': { compilerOptions: paths, include: ['src'] },
    })
    expect(describeExposed(join(work, 'src/card.ts'))).toContain('id: number')
  })

  it('have defaults for a file outside of any project', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'mfecp-cli-'))
    try {
      const file = join(outside, 'card.ts')
      await writeFile(file, remote('a?: string').replace(/^import .*/, 'interface RemoteComponent<C> { contract: C }'))
      expect(describeExposed(file)).toContain('a?: string')
    } finally {
      await rm(outside, { recursive: true })
    }
  })

  it('are always strict', async () => {
    await write({ 'card.ts': remote('a?: string; b: string | null'), 'tsconfig.json': { compilerOptions: { strict: false } } })
    const source = describeExposed(join(work, 'card.ts'))
    expect(source).toContain('a?: string')
    expect(source).toMatch(/b: (string \| null|null \| string)/)
  })
})

describe('describeExposed', () => {
  it('keeps booleans, tuples and maps readable', async () => {
    await write({ 'card.ts': remote('a: boolean; b: true; c: false | string; d: [string, number?]; e: Record<string, boolean>; f: (string | boolean)[]') })
    const source = describeExposed(join(work, 'card.ts'))
    expect(source).toMatch(/ a: boolean\n/)
    expect(source).toMatch(/ b: true\n/)
    expect(source).toMatch(/ c: (false \| string|string \| false)\n/)
    expect(source).toMatch(/ d: \[string, \(?number\)?\?\]\n/)
    expect(source).toMatch(/\[key: string\]: boolean\n/)
    expect(source).toMatch(/ f: \((string \| boolean|boolean \| string)\)\[\]\n/)
  })

  it('refuses a built-in object that the project has extended', async () => {
    await write({ 'card.ts': `${remote('at: Date')}declare global { interface Date { week: number } }` })
    expect(() => describeExposed(join(work, 'card.ts'))).toThrow('"Date" is an object with behaviour')
  })

  it('names the place of a type that cannot cross the boundary', async () => {
    await write({ 'card.ts': remote('items: [{ run: () => void }]') })
    expect(() => describeExposed(join(work, 'card.ts'))).toThrow(/items\[0\]\.run/)
    await write({ 'list.ts': remote('items: { run: () => void }[]') })
    expect(() => describeExposed(join(work, 'list.ts'))).toThrow(/items\[\]\.run/)
  })
})

import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { check, describeExposed, pull } from '../src/index.js'
import { toTypeName } from '../src/print.js'
import { createProgram } from '../src/program.js'

vi.mock('../src/program.js', async (load) => {
  const program = await load<typeof import('../src/program.js')>()
  return { ...program, createProgram: vi.fn(program.createProgram) }
})

const run = promisify(execFile)
const fixtures = join(import.meta.dirname, 'fixtures')
let work: string
beforeAll(async () => {
  // Below this package, so that the files can import it.
  work = await mkdtemp(join(import.meta.dirname, '.tmp-'))
})
afterAll(() => rm(work, { recursive: true }))

let id = 0
interface Item {
  types?: string
  contract?: number
}
/** Writes a build of a remote to disk and returns the path of its manifest. */
async function remote(components: Record<string, Item>) {
  const directory = join(work, String(++id))
  await mkdir(directory)
  const items = Object.entries(components).map(([name, { types, contract }], index) => [
    name,
    { entry: './a.js', css: [], contract, types: types && `./${index}.d.ts` },
  ])
  await Promise.all(
    Object.values(components).map(({ types }, index) => types && writeFile(join(directory, `${index}.d.ts`), types)),
  )
  const manifest = join(directory, 'manifest.json')
  await writeFile(
    manifest,
    JSON.stringify({ protocol: '0.1', name: 'r', version: '1', components: Object.fromEntries(items) }),
  )
  return manifest
}
const contract = (props: string, events = '') => `export interface Contract { props: {${props}}; events: {${events}} }`

describe('describeExposed', () => {
  it('writes the contract without imports', () => {
    expect(describeExposed(join(fixtures, 'card.ts'))).toMatchInlineSnapshot(`
      "export interface ContractComment {
        text: string
        replies: ContractComment[]
      }

      export interface ContractNode {
        children: readonly (ContractNode | null)[]
      }

      export interface Contract {
        props: {
          /** Shown as the title. */
          product: string
          note?: string
          size: "s" | "l"
          dense: boolean
          state?: "new" | "used" | null
          price: string | number
          "data-id": string
          tags: readonly string[]
          points: {
            x: number
            y?: number
          }[]
          range: [number, number?, ...string[]]
          labels: {
            [key: string]: "a" | "b"
          }
          comments: ContractComment[]
          tree: ContractNode | null
          extra: {
            a: 1
            b: 2n
          }
        }
        events: {
          /**
           * Sent on click.
           * Once.
           */
          rate: {
            stars: number
          }
          close: void
        }
      }
      "
    `)
  })

  it.each([
    ['a function', 'format: () => string', 'Contract.props.format: it is a function'],
    ['an object with behaviour', 'at: { date: Date }', 'Contract.props.at.date: "Date" is an object with behaviour'],
    ['a map', 'items: Map<string, string>', '"Map<string, string>" is an object with behaviour'],
    ['an element', 'icon: HTMLElement', '"HTMLElement" is an object with behaviour'],
    ['an opaque object', 'data: object', 'Contract.props.data: "object" is not a data type'],
    ['an endless type', 'a: Endless<string>', 'nested without end'],
  ])('refuses %s', async (_name, props, message) => {
    const file = join(work, `refused-${++id}.ts`)
    await writeFile(
      file,
      `import { expose } from '../fixtures/expose.js'
interface Endless<T> { next: Endless<T[]> }
export default expose<{ props: { ${props} }; events: {} }>()
export type { Endless }`,
    )
    expect(() => describeExposed(file)).toThrow(message)
  })

  it('tells recursive types of the same name apart', async () => {
    const file = join(work, `names-${++id}.ts`)
    await writeFile(
      file,
      `import { expose } from '../fixtures/expose.js'
namespace A { export interface Item { a: Item[] } }
namespace B { export interface Item { b: Item[] } }
export default expose<{ props: { a: A.Item; b: B.Item }; events: {} }>()`,
    )
    const source = describeExposed(file)
    expect(source).toContain('interface ContractItem {\n  a: ContractItem[]\n}')
    expect(source).toContain('interface ContractItem2 {\n  b: ContractItem2[]\n}')
  })

  it('refuses a module that exposes nothing', () => {
    expect(() => describeExposed(join(fixtures, 'expose.ts'))).toThrow('is not the result of an expose function')
  })

  it('refuses a default export that is a plain value', async () => {
    const file = join(work, `value-${++id}.ts`)
    await writeFile(file, 'export default 1')
    expect(() => describeExposed(file)).toThrow('is not the result of an expose function')
  })
})

describe('pull', () => {
  it('writes contracts and references that TypeScript accepts', async () => {
    const manifest = await remote({
      Card: { types: describeExposed(join(fixtures, 'card.ts')) },
      'review-list': { types: contract('ids: number[]'), contract: 3 },
      Plain: {},
    })
    const { source, untyped } = await pull(manifest)
    expect(untyped).toEqual(['Plain'])
    expect(source).toContain('export interface CardContractComment {')
    expect(source).toContain("contract: 3; types?: ReviewListContract } = {\n  manifest: \"file://")
    const file = join(work, 'pulled.ts')
    await writeFile(file, source)
    await run(join(fixtures, '../../node_modules/.bin/tsc'), ['--ignoreConfig', '--noEmit', '--strict', '--target', 'es2022', file])
    await expect(check(file, manifest)).resolves.toEqual([])
  })

  it('marks the file as generated', async () => {
    const { source } = await pull(await remote({ Plain: {}, Card: { types: contract('a: string') } }))
    expect(source).toMatch(/^\/\/ Generated by `mfecp pull`\. Do not edit\.\n\nexport interface CardContract \{/)
  })

  it('refuses types without a contract', async () => {
    await expect(pull(await remote({ Card: { types: 'export interface Other {}' } }))).rejects.toThrow('Card.d.ts does not export Contract')
  })

  it('takes nothing but types from a remote', async () => {
    const types = `${contract('/** a *\\/ b */ a: string')}\nexport const evil = globalThis.process.exit()`
    const { source } = await pull(await remote({ Card: { types } }))
    expect(source).not.toContain('evil')
    expect(source).toContain('a: string')
  })

  it('reads a deployed remote and stays on its origin', async () => {
    const body = (types: string) =>
      JSON.stringify({ protocol: '0.1', name: 'r', version: '1', components: { Card: { entry: './a.js', css: [], types } } })
    const files: Record<string, string> = {
      '/ok/manifest.json': body('./Card.d.ts'),
      '/ok/Card.d.ts': contract('a: string'),
      '/other/manifest.json': body('https://evil.example/Card.d.ts'),
      '/broken/manifest.json': body('./missing.d.ts'),
      '/page/manifest.json': '<html>',
    }
    const server = createServer((request, response) => {
      const text = files[request.url!]
      response.writeHead(text ? 200 : 404).end(text)
    })
    await new Promise<void>((resolve) => server.listen(0, resolve))
    const origin = `http://localhost:${(server.address() as AddressInfo).port}`
    try {
      expect((await pull(`${origin}/ok/manifest.json`)).source).toContain(`manifest: "${origin}/ok/manifest.json"`)
      await expect(pull(`${origin}/other/manifest.json`)).rejects.toMatchObject({ code: 'ORIGIN_REFUSED' })
      await expect(pull(`${origin}/broken/manifest.json`)).rejects.toThrow('missing.d.ts answered with HTTP 404')
      await expect(pull(`${origin}/page/manifest.json`)).rejects.toThrow(`cannot read ${origin}/page/manifest.json`)
    } finally {
      server.close()
    }
  })

  it('names the address and the reason if a server cannot be reached', async () => {
    const server = createServer()
    await new Promise<void>((resolve) => server.listen(0, resolve))
    const { port } = server.address() as AddressInfo
    await new Promise((resolve) => server.close(resolve))
    const url = `http://localhost:${port}/manifest.json`
    const error = await pull(url).catch((reason: Error) => reason)
    expect(error).toMatchObject({
      message: `cannot read ${url}: ECONNREFUSED at ${url}`,
      // The original error stays reachable for whoever has to find the reason.
      cause: { message: `ECONNREFUSED at ${url}`, cause: { cause: { code: 'ECONNREFUSED' } } },
    })
  })

  it('gives up on a server that does not answer', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort(new Error('too slow')))
    try {
      await expect(pull('http://localhost:1/manifest.json')).rejects.toThrow('too slow at http://localhost:1/manifest.json')
      expect(timeout).toHaveBeenCalledExactlyOnceWith(10_000)
    } finally {
      timeout.mockRestore()
    }
  })

  it('compiles nothing while a request is open, in `check` neither', async () => {
    const item = (types: string) => ({ entry: './a.js', css: [], types })
    const manifest = { protocol: '0.1', name: 'r', version: '1', components: { A: item('./fast.d.ts'), B: item('./slow.d.ts') } }
    let open = 0
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const { host, pathname } = new URL(String(input))
      open++
      await new Promise((resolve) => setTimeout(resolve, pathname === '/slow.d.ts' ? 50 : host === 'b.example' ? 20 : 0))
      open--
      return new Response(pathname.endsWith('.ts') ? contract('a: string') : JSON.stringify(manifest))
    })
    const busy: number[] = []
    const compile = vi.mocked(createProgram)
    const real = compile.getMockImplementation()!
    compile.mockImplementation((...args) => {
      busy.push(open)
      return real(...args)
    })
    try {
      await expect(check('https://a.example/m.json', 'https://b.example/m.json')).resolves.toEqual([])
      expect(busy).toEqual([0, 0, 0, 0, 0])
    } finally {
      fetch.mockRestore()
      compile.mockImplementation(real)
    }
  })

  it('takes a path for a path, whatever its folders are called', async () => {
    const directory = join(work, 'https:', 'build')
    await mkdir(directory, { recursive: true })
    const manifest = join(directory, 'manifest.json')
    await writeFile(manifest, JSON.stringify({ protocol: '0.1', name: 'r', version: '1', components: { Plain: { entry: './a.js', css: [] } } }))
    await expect(pull(manifest)).resolves.toMatchObject({ untyped: ['Plain'] })
  })
})

describe('check', () => {
  const base = contract('a: string; b?: number; c: { d: "x" | "y" }; list: { id: number }[]', 'rate: { stars: number }')
  it.each<[string, string, string[]]>([
    ['the same contract', base, []],
    ['a new optional prop', base.replace('a: string', 'a: string; z?: string'), []],
    ['a prop that accepts more', base.replace('a: string', 'a: string | number'), []],
    ['a prop that became optional', base.replace('a: string', 'a?: string'), []],
    ['a new event', base.replace('rate:', 'close: void; rate:'), []],
    ['an event that sends more', base.replace('stars: number', 'stars: number; by: string'), []],
    ['an event that sends less often null', base.replace('stars: number', 'stars: 1 | 2'), []],
    ['a new required prop', base.replace('a: string', 'a: string; z: string'), ['props.z is now required']],
    ['a prop that became required', base.replace('b?:', 'b:'), ['props.b is now required']],
    ['a prop that became required and changed', base.replace('b?: number', 'b: string'), ['props.b is now required', 'props.b changed from number to string']],
    ['a prop that accepts nothing but null', base.replace('a: string', 'a: null'), ['props.a changed from string to null']],
    ['a renamed optional prop', base.replace('b?:', 'bb?:'), ['props.b was removed']],
    ['a removed nested prop', base.replace('{ d: "x" | "y" }', '{}'), ['props.c.d was removed']],
    ['a removed prop of a nullable object', base.replace('b?: number', 'b?: number; n?: { q?: 1 } | null').replace('q?: 1', ''), []],
    ['an optional boolean', base.replace('b?: number', 'b?: boolean'), ['props.b changed from number to boolean']],
    ['a list that became one item', base.replace('{ id: number }[]', '{ id: number }'), ['props.list changed from { id: number; }[] to { id: number; }']],
    ['a changed type', base.replace('a: string', 'a: number'), ['props.a changed from string to number']],
    ['a prop that accepts less', base.replace('"x" | "y"', '"x"'), ['props.c.d changed from "x" | "y" to "x"']],
    ['a change in a list', base.replace('id: number', 'id: string'), ['props.list[].id changed from number to string']],
    ['a removed event', base.replace('rate:', 'rated:'), ['events.rate was removed']],
    ['a changed event', base.replace('stars: number', 'stars: string'), ['events.rate.stars changed from number to string']],
    ['a removed event field', base.replace('stars: number', ''), ['events.rate.stars is no longer always sent']],
    ['an event field that became optional', base.replace('stars:', 'stars?:'), ['events.rate.stars is no longer always sent']],
    ['an event with a new value', base.replace('stars: number', 'stars: number | null'), ['events.rate.stars changed from number to number | null']],
  ])('%s', async (_name, offered, expected) => {
    const problems = await check(await remote({ Card: { types: base } }), await remote({ Card: { types: offered } }))
    expect(problems).toEqual(expected.map((problem) => `Card: ${problem}`))
  })

  it('looks into nullable objects', async () => {
    const [a, b, c] = await Promise.all(
      ['n?: { q?: 1 } | null', 'n?: {} | null', 'n?: { q?: 1 }'].map((props) => remote({ N: { types: contract(props) } })),
    )
    await expect(check(a!, b!)).resolves.toEqual(['N: props.n.q was removed'])
    await expect(check(a!, c!)).resolves.toEqual(['N: props.n changed from { q?: 1 | undefined; } | null to { q?: 1 | undefined; }'])
    await expect(check(c!, a!)).resolves.toEqual([])
  })

  it('looks into an object that may now be null', async () => {
    const [a, b] = await Promise.all(['n: { q?: 1 }', 'n: {} | null'].map((props) => remote({ N: { types: contract(props) } })))
    await expect(check(a!, b!)).resolves.toEqual(['N: props.n.q was removed'])
  })

  it('treats a prop that may be undefined as one that may be missing', async () => {
    const [a, b] = await Promise.all(['a: string | undefined', 'a: string'].map((props) => remote({ N: { types: contract(props) } })))
    await expect(check(a!, b!)).resolves.toEqual(['N: props.a is now required'])
    await expect(check(b!, a!)).resolves.toEqual([])
  })

  it('ignores what else a pulled file exports', async () => {
    const manifest = await remote({ Card: { types: contract('a: string') } })
    const file = join(work, 'extended.ts')
    const { source } = await pull(manifest)
    await writeFile(file, `${source}
export const other = 1
export const EmptyReference = {}
export const NamedReference = { name: 'Named' as const, contract: 1 }
export const NamelessReference = CardReference as { name: string; contract: 1; types?: CardContract }
export const NumberlessReference = CardReference as { name: 'Numberless'; contract: number; types?: CardContract }
export const ContractlessReference = CardReference as { name: 'Contractless'; types?: CardContract }
export const TypelessReference = CardReference as { name: 'Typeless'; contract: 1 }
export const Copy = CardReference as { name: 'Copy'; contract: 1; types?: CardContract }`)
    await expect(check(file, manifest)).resolves.toEqual([])
  })

  it('follows recursive types', async () => {
    const tree = (value: string) =>
      `export interface Node { value: ${value}; children: Node[] }\n${contract('root: Node')}`
    const [a, b] = [await remote({ T: { types: tree('string') } }), await remote({ T: { types: tree('number') } })]
    await expect(check(a, a)).resolves.toEqual([])
    await expect(check(a, b)).resolves.toEqual(['T: props.root.value changed from string to number'])
  })

  it('reports components that are gone, untyped or replaced', async () => {
    const types = contract('')
    const used = await remote({ A: { types }, B: { types }, C: { types }, D: { types } })
    const offered = await remote({ B: {}, C: { types, contract: 2 }, D: { types, contract: 1 }, E: { types } })
    await expect(check(used, offered)).resolves.toEqual([
      'A: was removed',
      'B: is published without types',
      'C: contract 1 was replaced by contract 2',
    ])
  })

  it('does not call an empty comparison a success', async () => {
    const empty = await remote({ A: {} })
    await expect(check(empty, empty)).rejects.toThrow('contains no typed components')
  })
})

it('makes identifiers of component names', () => {
  expect(['Card', 'review-card', 'a/b', '3d', '-a--b-'].map(toTypeName)).toEqual(['Card', 'ReviewCard', 'AB', 'Remote3d', 'AB'])
})

describe('command line', () => {
  const cli = (...args: string[]) =>
    run(process.execPath, [join(import.meta.dirname, '../dist/cli.js'), ...args]).then(
      ({ stdout, stderr }) => ({ code: 0, stdout, stderr }),
      ({ code, stdout, stderr }) => ({ code, stdout, stderr }),
    )
  it('pulls, checks and reports through the exit code', async () => {
    const before = await remote({ Card: { types: contract('a: string') } })
    const after = await remote({ Card: { types: contract('b: string') } })
    const out = join(work, 'new/folder/reviews.ts')
    expect(await cli('pull', before, '--out', out)).toMatchObject({ code: 0, stdout: `Wrote ${out}\n` })
    expect(await readFile(out, 'utf8')).toContain('CardReference')
    expect(await cli('check', out, before)).toMatchObject({ code: 0, stdout: 'Compatible\n' })
    expect(await cli('check', out, after)).toMatchObject({ code: 1, stderr: 'Card: props.b is now required\nCard: props.a was removed\n' })
    expect(await cli('check', out, join(tmpdir(), 'missing.json'))).toMatchObject({ code: 2 })
    expect(await cli('pull', before)).toMatchObject({ code: 2 })
  })
})

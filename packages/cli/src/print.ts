import ts from 'typescript'
import type { Program } from './program.js'

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/

/** For use in front of `[]` or `?`. Parentheses that are not needed do no harm. */
const grouped = (type: string) => (/^readonly | \| /.test(type) ? `(${type})` : type)

/** `review-card` -> `ReviewCard`, for names in generated code. */
export function toTypeName(name: string): string {
  const words = name.split(/[^A-Za-z0-9]+/).filter(Boolean)
  const joined = words.map((word) => word[0]!.toUpperCase() + word.slice(1)).join('')
  return /^[A-Za-z]/.test(joined) ? joined : `Remote${joined}`
}

/**
 * Writes a type as declarations that need no imports. Only plain data can be written, because nothing
 * else may cross the boundary. The text consists of types alone, whatever the source contained.
 */
export function printInterface({ checker, isLibrary }: Program, root: ts.Type, name: string): string {
  const declarations: string[] = []
  const names = new Map<ts.Type, string>()
  const open = new Map<ts.Type, { recursive: boolean }>()

  const nameFor = (type: ts.Type) => {
    const known = names.get(type)
    if (known) return known
    const symbol = type.aliasSymbol ?? type.symbol
    // The remote has already prefixed its names with `Contract`. Printing them again must not add up.
    const base = `${name}${IDENTIFIER.test(symbol.name) && !symbol.name.startsWith('__') ? symbol.name.replace(/^Contract/, '') || 'Node' : 'Node'}`
    const taken = new Set(names.values())
    let unique = base
    for (let index = 2; taken.has(unique); index++) unique = `${base}${index}`
    names.set(type, unique)
    return unique
  }

  const comment = (symbol: ts.Symbol, indent: string) => {
    const text = ts.displayPartsToString(symbol.getDocumentationComment(checker)).trim().replaceAll('*/', '*\\/')
    if (!text) return ''
    const lines = text.split('\n')
    return lines.length === 1 ? `${indent}/** ${text} */\n` : `${indent}/**\n${lines.map((line) => `${indent} * ${line}\n`).join('')}${indent} */\n`
  }

  function members(type: ts.Type, path: string, indent: string): string {
    const inner = `${indent}  `
    const lines = checker.getIndexInfosOfType(type).map((info) => {
      const key = checker.typeToString(info.keyType)
      return `${inner}[key: ${key}]: ${print(info.type, `${path}[${key}]`, inner)}\n`
    })
    for (const symbol of checker.getPropertiesOfType(type)) {
      const optional = Boolean(symbol.flags & ts.SymbolFlags.Optional)
      const value = checker.getTypeOfSymbol(symbol)
      const key = IDENTIFIER.test(symbol.name) ? symbol.name : JSON.stringify(symbol.name)
      const printed = print(value, `${path}.${symbol.name}`, inner, optional)
      lines.push(`${comment(symbol, inner)}${inner}${key}${optional ? '?' : ''}: ${printed}\n`)
    }
    return lines.length ? `{\n${lines.join('')}${indent}}` : '{}'
  }

  function print(type: ts.Type, path: string, indent: string, optional = false): string {
    const refuse = (reason: string): never => {
      throw new Error(`${path}: ${reason}, and only plain data can cross the boundary`)
    }
    if (type.flags & ts.TypeFlags.EnumLiteral && !type.isUnion()) return JSON.stringify((type as ts.LiteralType).value)
    if (type.flags & ts.TypeFlags.Boolean) return 'boolean'
    if (type.isUnion()) {
      const nullable = (item: ts.Type) => Number(Boolean(item.flags & (ts.TypeFlags.Null | ts.TypeFlags.Undefined)))
      const items = optional ? valuesOf(type) : type.types
      const parts = items.toSorted((a, b) => nullable(a) - nullable(b)).map((item) => print(item, path, indent))
      const both = parts.includes('true') && parts.includes('false')
      const unique = new Set(both ? parts.map((part) => (part === 'true' || part === 'false' ? 'boolean' : part)) : parts)
      return [...unique].join(' | ')
    }
    // A branded primitive, such as `string & { __brand: 'id' }`. The brand has no meaning elsewhere.
    const primitive = type.isIntersection() && type.types.find((item) => !(item.flags & ts.TypeFlags.Object))
    if (primitive) return print(primitive, path, indent)
    if (type.flags & (ts.TypeFlags.ESSymbolLike | ts.TypeFlags.NonPrimitive | ts.TypeFlags.TypeParameter))
      return refuse(`"${checker.typeToString(type)}" is not a data type`)
    if (!(type.flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection))) return checker.typeToString(type)

    if (checker.isTupleType(type)) {
      const { elementFlags, readonly } = (type as ts.TupleTypeReference).target
      const items = checker.getTypeArguments(type as ts.TypeReference).map((item, index) => {
        const text = print(item, `${path}[${index}]`, indent, Boolean(elementFlags[index]! & ts.ElementFlags.Optional))
        const flags = elementFlags[index]!
        return flags & ts.ElementFlags.Rest ? `...${grouped(text)}[]` : flags & ts.ElementFlags.Optional ? `${grouped(text)}?` : text
      })
      return `${readonly ? 'readonly ' : ''}[${items.join(', ')}]`
    }
    if (checker.isArrayType(type)) {
      const text = print(checker.getTypeArguments(type as ts.TypeReference)[0]!, `${path}[]`, indent)
      return `${type.symbol.name === 'ReadonlyArray' ? 'readonly ' : ''}${grouped(text)}[]`
    }
    if (type.getCallSignatures().length || type.getConstructSignatures().length) return refuse('it is a function')
    if (type.isClassOrInterface() || (type as ts.TypeReference).target?.isClassOrInterface())
      if (isLibrary(type.symbol)) return refuse(`"${checker.typeToString(type)}" is an object with behaviour`)

    const known = names.get(type)
    const active = open.get(type)
    if (active) {
      active.recursive = true
      return nameFor(type)
    }
    if (known) return known
    if (open.size > 50) return refuse('the type is nested without end')
    const state = { recursive: false }
    open.set(type, state)
    // The body of a declaration starts at the left margin, that of an inline type does not.
    const inline = members(type, path, indent)
    if (state.recursive) declarations.push(`export interface ${nameFor(type)} ${members(type, path, '')}\n`)
    open.delete(type)
    return state.recursive ? nameFor(type) : inline
  }

  const body = members(root, name, '').replace(/^\{\n?/, '')
  return [...declarations, `export interface ${name} {\n${body}\n`].join('\n')
}

/** The members of a union, or the type itself, without `undefined`. */
export const valuesOf = (type: ts.Type): ts.Type[] =>
  (type.isUnion() ? type.types : [type]).filter((item) => !(item.flags & ts.TypeFlags.Undefined))

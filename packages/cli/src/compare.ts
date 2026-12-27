import ts from 'typescript'
import type { Program } from './program.js'
import { valuesOf } from './print.js'

/**
 * Lists the reasons why a host written for `used` breaks with `offered`. Props travel to the remote, so
 * the remote may ask for less than before. Events travel back, so it may send more.
 */
export function compareContracts({ checker }: Program, used: ts.Type, offered: ts.Type): string[] {
  const problems: string[] = []
  const seen = new Map<ts.Type, Set<ts.Type>>()
  const isNull = (type: ts.Type) => Boolean(type.flags & ts.TypeFlags.Null)
  const show = (type: ts.Type) => {
    const nullable = valuesOf(type).some(isNull)
    const text = checker.typeToString(checker.getNonNullableType(type), undefined, ts.TypeFormatFlags.NoTruncation)
    return type.flags & ts.TypeFlags.Null ? 'null' : nullable ? `${text} | null` : text
  }
  const member = (type: ts.Type, name: string) => checker.getTypeOfSymbol(type.getProperty(name)!)
  const mayBeMissing = (symbol: ts.Symbol) =>
    Boolean(symbol.flags & ts.SymbolFlags.Optional) ||
    [checker.getTypeOfSymbol(symbol)].some((type) => type.isUnion() && valuesOf(type).length < type.types.length)
  const isRecord = (type: ts.Type) =>
    Boolean(type.flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection)) &&
    !checker.isArrayType(type) &&
    !checker.isTupleType(type) &&
    !checker.getIndexInfosOfType(type).length

  /** Checks that a value of type `from` may arrive where `to` is expected. Ignores `undefined`. */
  function visit(from: ts.Type, to: ts.Type, path: string, isProp: boolean): void {
    if (seen.get(from)?.has(to)) return
    seen.set(from, (seen.get(from) ?? new Set()).add(to))
    if (checker.isArrayType(from) && checker.isArrayType(to)) {
      const [a, b] = [from, to].map((type) => checker.getTypeArguments(type as ts.TypeReference)[0]!)
      return visit(a!, b!, `${path}[]`, isProp)
    }
    const [sources, targets] = [valuesOf(from), valuesOf(to)]
    const [source, target] = [sources, targets].map((types) => types.filter((type) => !isNull(type)))
    // Look into an object that may be null, if null is allowed on the other side too.
    if (source!.length === 1 && target!.length === 1 && (from.isUnion() || to.isUnion()))
      if (!sources.some(isNull) || targets.some(isNull)) return visit(source![0]!, target![0]!, path, isProp)
    if (!isRecord(from) || !isRecord(to)) {
      if (sources.every((type) => checker.isTypeAssignableTo(type, to))) return
      const [before, after] = isProp ? [from, to] : [to, from]
      problems.push(`${path} changed from ${show(before)} to ${show(after)}`)
      return
    }
    for (const target of checker.getPropertiesOfType(to)) {
      const source = from.getProperty(target.name)
      const where = `${path}.${target.name}`
      if (!source || (mayBeMissing(source) && !mayBeMissing(target))) {
        if (!mayBeMissing(target)) problems.push(`${where} ${isProp ? 'is now required' : 'is no longer always sent'}`)
        if (!source) continue
      }
      visit(checker.getTypeOfSymbol(source), checker.getTypeOfSymbol(target), where, isProp)
    }
    // Types allow this, but the host would pass a value that nobody reads.
    if (isProp)
      for (const source of checker.getPropertiesOfType(from))
        if (!to.getProperty(source.name)) problems.push(`${path}.${source.name} was removed`)
  }

  visit(member(used, 'props'), member(offered, 'props'), 'props', true)
  const [usedEvents, offeredEvents] = [member(used, 'events'), member(offered, 'events')]
  for (const event of checker.getPropertiesOfType(usedEvents)) {
    const path = `events.${event.name}`
    if (offeredEvents.getProperty(event.name)) visit(member(offeredEvents, event.name), member(usedEvents, event.name), path, false)
    else problems.push(`${path} was removed`)
  }
  return problems
}

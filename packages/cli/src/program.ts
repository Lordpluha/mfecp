import { dirname, resolve } from 'node:path'
import ts from 'typescript'

const DEFAULTS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  jsx: ts.JsxEmit.Preserve,
  allowImportingTsExtensions: true,
}

/** Options of the project that a file belongs to, because its imports may use `paths`. */
function projectOptions(file: string): ts.CompilerOptions {
  const path = ts.findConfigFile(dirname(file), ts.sys.fileExists)
  if (!path) return DEFAULTS
  const parse = (config: string) =>
    ts.parseJsonConfigFileContent(ts.readConfigFile(config, ts.sys.readFile).config ?? {}, ts.sys, dirname(config))
  const main = parse(path)
  // Vite's templates have an empty tsconfig.json that only refers to the real ones.
  const projects = [main, ...(main.projectReferences ?? []).map((item) => parse(ts.resolveProjectReferencePath(item)))]
  return { ...DEFAULTS, ...(projects.find((item) => item.fileNames.includes(file)) ?? main).options }
}

export interface Program {
  checker: ts.TypeChecker
  /** Exports of one of the given files, by name. */
  exports(file: string): Map<string, ts.Symbol>
  isLibrary(symbol: ts.Symbol): boolean
}

/** Checks types without writing anything. `sources` are files that exist only in memory. */
export function createProgram(files: string[], sources: Record<string, string> = {}): Program {
  const virtual = new Map(Object.entries(sources).map(([name, text]) => [resolve(name), text]))
  const options: ts.CompilerOptions = {
    ...(virtual.size ? DEFAULTS : projectOptions(resolve(files[0]!))),
    // Without strict mode, optional and nullable values look like required ones.
    strict: true,
    noEmit: true,
    composite: false,
    incremental: false,
    skipLibCheck: true,
  }
  const host = ts.createCompilerHost(options)
  const { getSourceFile, fileExists, readFile } = host
  host.fileExists = (name) => virtual.has(resolve(name)) || fileExists(name)
  host.readFile = (name) => virtual.get(resolve(name)) ?? readFile(name)
  host.getSourceFile = (name, version, ...rest) => {
    const text = virtual.get(resolve(name))
    return text === undefined ? getSourceFile(name, version, ...rest) : ts.createSourceFile(name, text, version)
  }
  const program = ts.createProgram(
    [...files, ...virtual.keys()].map((file) => resolve(file)),
    options,
    host,
  )
  const checker = program.getTypeChecker()
  return {
    checker,
    exports(file) {
      const source = program.getSourceFile(resolve(file))
      const module = source && checker.getSymbolAtLocation(source)
      return new Map(module ? checker.getExportsOfModule(module).map((symbol) => [symbol.name, symbol]) : [])
    },
    isLibrary: (symbol) =>
      symbol.declarations?.some((node) => program.isSourceFileDefaultLibrary(node.getSourceFile())) ?? false,
  }
}

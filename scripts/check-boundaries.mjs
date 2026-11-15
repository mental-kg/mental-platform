import ts from 'typescript';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
const root = path.resolve('src');
const files = readdirSync(root, { recursive: true })
  .filter((name) => /\.tsx?$/.test(name) && !name.includes('.test.'))
  .map((name) => path.join(root, name));
const config = ts.readConfigFile('tsconfig.json', ts.sys.readFile);
const parsed = ts.parseJsonConfigFileContent(
  config.config,
  ts.sys,
  process.cwd(),
);
const ranks = { app: 0, pages: 1, features: 2, entities: 3, shared: 4 };
const graph = new Map();
const failures = [];
for (const file of files) {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const imports = [];
  function visit(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    )
      imports.push(node.moduleSpecifier.text);
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] &&
      ts.isStringLiteral(node.arguments[0])
    )
      imports.push(node.arguments[0].text);
    ts.forEachChild(node, visit);
  }
  visit(source);
  const dependencies = [];
  for (const specifier of imports) {
    if (specifier === 'msw' || specifier.startsWith('msw/'))
      failures.push(`Test mock imported by application: ${file}`);
    const target = ts.resolveModuleName(specifier, file, parsed.options, ts.sys)
      .resolvedModule?.resolvedFileName;
    if (target?.startsWith(path.resolve('tests') + path.sep))
      failures.push(
        `Test fixtures imported by application: ${file} -> ${target}`,
      );
    if (!target || !target.startsWith(root) || !existsSync(target)) continue;
    dependencies.push(target);
    const from = path.relative(root, file).split(path.sep);
    const to = path.relative(root, target).split(path.sep);
    const sameSlice =
      from[0] === to[0] &&
      (['app', 'shared'].includes(from[0]) || from[1] === to[1]);
    if (!sameSlice && ranks[from[0]] >= ranks[to[0]])
      failures.push(`Forbidden import: ${file} -> ${target}`);
    if (!sameSlice && to[0] !== 'app' && !target.endsWith('/index.ts'))
      failures.push(`Public API bypass: ${file} -> ${target}`);
  }
  graph.set(file, dependencies);
}
const visited = new Set();
const visiting = new Set();
function walk(file, trail) {
  if (visiting.has(file)) {
    failures.push(
      `Cycle: ${[...trail, file].map((item) => path.relative(root, item)).join(' -> ')}`,
    );
    return;
  }
  if (visited.has(file)) return;
  visiting.add(file);
  for (const target of graph.get(file) ?? []) walk(target, [...trail, file]);
  visiting.delete(file);
  visited.add(file);
}
for (const file of files) walk(file, []);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else
  console.log(
    `Import boundaries and cycles: ${files.length} source files checked.`,
  );

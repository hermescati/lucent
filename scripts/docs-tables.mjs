// Writes the component tables in README.md and docs/README.md from the block at the top of each page in docs/components
// (and docs/theming.md), between the `lucent:components` markers, and checks every export is documented:
//
//   npm run docs:tables   writes them
//   npm run docs:check    fails if they're out of date, or an export has no page (CI runs this)
//
// A page's block:
//
//   <!-- lucent:component
//   name: Sheet                          the table's name for it
//   family: navigation                   navigation, content or controls; theming is checked but not drawn
//   order: 3                             its place in the family
//   copies: expo-router's `formSheet`    the API it copies, which iOS renders
//   android: The floating glass card…    what Lucent draws on Android, in a line
//   api: `Stack` screens with …          optional: shown instead of the exports
//   exports: Stack, useHeaderScroll      the exports the page documents
//   -->
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as prettier from 'prettier';
import ts from 'typescript';

const root = join(import.meta.dirname, '..');
const check = process.argv.includes('--check');

const families = [
  { key: 'navigation', title: 'Navigation' },
  { key: 'content', title: 'Glass, alerts and content' },
  { key: 'controls', title: 'Controls' },
];
const entries = { 'src/index.ts': 'expo-lucent', 'src/navigation.ts': 'expo-lucent/navigation' };

const problems = [];

// Every runtime export of each entry point, by the entry it comes from. Types aren't components, so they're left out.
const exported = new Map();
{
  const config = ts.getParsedCommandLineOfConfigFile(
    join(root, 'tsconfig.json'),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: () => {},
    },
  );
  const files = Object.keys(entries).map((file) => join(root, file));
  const program = ts.createProgram(files, config.options);
  const checker = program.getTypeChecker();
  for (const [file, entry] of Object.entries(entries)) {
    const module = checker.getSymbolAtLocation(program.getSourceFile(join(root, file)));
    for (const symbol of checker.getExportsOfModule(module)) {
      const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
      if (target.flags & ts.SymbolFlags.Value) exported.set(symbol.name, entry);
    }
  }
}

// The pages' blocks.
const readPage = (file, link) => {
  const text = readFileSync(join(root, file), 'utf8');
  const match = /^<!-- lucent:component\n([\s\S]*?)\n-->/.exec(text);
  if (!match) return null;
  const page = { file, link };
  for (const line of match[1].split('\n')) {
    const colon = line.indexOf(':');
    page[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
  }
  page.exports = page.exports ? page.exports.split(',').map((name) => name.trim()) : [];
  page.order = Number(page.order ?? 0);
  return page;
};
const pages = [];
for (const name of readdirSync(join(root, 'docs/components'))
  .filter((name) => name.endsWith('.md'))
  .sort()) {
  const page = readPage(`docs/components/${name}`, `components/${name}`);
  if (page) pages.push(page);
  else problems.push(`docs/components/${name} has no lucent:component block at its top`);
}
const theming = readPage('docs/theming.md', 'theming.md');
if (theming) pages.push(theming);

// Each documented export exists, and each export is documented once.
const documented = new Map();
for (const page of pages) {
  if (page.family !== 'theming' && !families.some((family) => family.key === page.family)) {
    problems.push(`${page.file}: unknown family "${page.family}"`);
  }
  for (const name of page.exports) {
    if (!exported.has(name)) problems.push(`${page.file} lists ${name}, which expo-lucent doesn't export`);
    if (documented.has(name)) problems.push(`${name} is listed on both ${documented.get(name)} and ${page.file}`);
    documented.set(name, page.file);
  }
}
for (const [name, entry] of exported) {
  if (!documented.has(name)) problems.push(`${name} (from ${entry}) isn't listed on any page in docs/`);
}

const code = (names) => names.map((name) => `\`${name}\``).join(', ');
const row = (cells) => `| ${cells.join(' | ')} |`;
const exportsOf = (page) => page.api ?? code(page.exports);

// README.md: a table per family, with where its exports come from.
const readmeTables = families
  .map(({ key, title }) => {
    const members = pages.filter((page) => page.family === key).sort((a, b) => a.order - b.order);
    const from = new Set(members.flatMap((page) => page.exports.map((name) => exported.get(name)).filter(Boolean)));
    if (from.size !== 1) problems.push(`The ${title} family mixes exports from ${[...from].join(' and ')}`);
    return [
      `### ${title}`,
      '',
      `From \`${[...from][0]}\`.`,
      '',
      row(['Component', 'Exports', 'Copies', 'On Android']),
      row(['---', '---', '---', '---']),
      ...members.map((page) => row([`[${page.name}](docs/${page.link})`, exportsOf(page), page.copies, page.android])),
    ].join('\n');
  })
  .join('\n\n');

// docs/README.md: one table, every family in order.
const docsTable = [
  row(['Component', 'Exports', 'Copies']),
  row(['---', '---', '---']),
  ...families.flatMap(({ key }) =>
    pages
      .filter((page) => page.family === key)
      .sort((a, b) => a.order - b.order)
      .map((page) => row([`[${page.name}](${page.link})`, exportsOf(page), page.copies])),
  ),
].join('\n');

if (problems.length > 0) {
  for (const problem of problems) console.error(`✗ ${problem}`);
  process.exit(1);
}

const START = '<!-- lucent:components:start -->';
const END = '<!-- lucent:components:end -->';
let stale = false;
for (const [file, body] of [
  ['README.md', readmeTables],
  ['docs/README.md', docsTable],
]) {
  const path = join(root, file);
  const text = readFileSync(path, 'utf8');
  const start = text.indexOf(START);
  const end = text.indexOf(END);
  if (start < 0 || end < start) {
    console.error(`✗ ${file} has no ${START} … ${END} markers`);
    process.exit(1);
  }
  const options = { ...(await prettier.resolveConfig(path)), filepath: path };
  const next = await prettier.format(
    `${text.slice(0, start + START.length)}\n\n${body}\n\n${text.slice(end)}`,
    options,
  );
  if (next === text) continue;
  if (check) {
    console.error(`✗ ${file}'s component tables are out of date: run npm run docs:tables`);
    stale = true;
  } else {
    writeFileSync(path, next);
    console.log(`Wrote ${file}`);
  }
}
if (stale) process.exit(1);

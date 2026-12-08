#!/usr/bin/env node
/**
 * Site data checks: line-ending independent wiki parsing and builder output.
 *
 * Runs on Node's built-in TypeScript type stripping (Node 22.18+), so the
 * real parser and theme helpers are tested without a test framework or deps.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseWiki, assertParity } from '../src/lib/wiki.ts';
import { slug, deriveTheme, themeSnippet, fullFile } from '../src/lib/theme.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const failures = [];
const check = (ok, msg) => {
  if (!ok) failures.push(msg);
};

const enSrc = read('src/lib/content/wiki-src.html');
const deSrc = read('src/lib/content/wiki-src-de.html');
const en = parseWiki(enSrc);
const de = parseWiki(deSrc);

check(en.groups.length === 12, `expected 12 wiki groups, got ${en.groups.length}`);
check(en.flat.length >= 50, `expected at least 50 wiki pages, got ${en.flat.length}`);
check(
  en.flat.length === de.flat.length,
  `EN/DE page count differs: ${en.flat.length} vs ${de.flat.length}`
);
assertParity(en.flat, de.flat);

for (const page of en.flat) {
  check(page.body.trim().length > 0, `empty wiki page: ${page.slug}`);
  check(!/<h2\b/.test(page.body), `page ${page.slug} swallowed a later h2`);
}

// A CRLF checkout (Windows) must parse exactly like LF.
const crlf = enSrc.replace(/\r?\n/g, '\r\n');
const enCrlf = parseWiki(crlf);
check(
  enCrlf.flat.length === en.flat.length &&
    enCrlf.flat.every((page, i) => page.slug === en.flat[i].slug),
  'CRLF source parses differently from LF'
);

// Builder export: valid slug (enhance.js contract) and explicit color-scheme.
const d = deriveTheme({
  name: 'check',
  primary: '#2272ce',
  secondary: '#5d7295',
  accent: '#2272ce',
  bg: '#ffffff',
  contrastPct: 50,
  radius: 12,
  densityX: 1,
  densityY: 0.75,
  shape: 'rounded',
  curve: 1.3
});
const themeName = /^[a-z][a-z0-9-]{0,39}$/;
for (const name of ['check', '123', 'my_theme', 'My Theme!']) {
  const s = slug(name);
  check(themeName.test(s), `slug(${JSON.stringify(name)}) = ${JSON.stringify(s)} is not valid for enhance.js`);
}
check(
  themeSnippet('check', d).includes('color-scheme: light;'),
  'themeSnippet is missing color-scheme: light'
);
check(
  fullFile('check', d).includes('color-scheme: dark;'),
  'fullFile is missing color-scheme: dark'
);

if (failures.length) {
  for (const failure of failures) console.error(`check-site: ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    `check-site: ${en.flat.length} pages, ${en.groups.length} groups, CRLF parity and theme export ok`
  );
}

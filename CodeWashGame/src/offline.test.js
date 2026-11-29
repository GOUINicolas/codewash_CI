import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { describe, expect, it } from 'vitest';

/**
 * Guard for DEBT-017: the game must run offline and inside the desktop app,
 * so source files may not load anything from a third-party host at runtime
 * (fonts, textures, placeholder images...). Plain links shown to the user
 * belong in docs, not in src/.
 */
const SRC = join(process.cwd(), 'src');
const RUNTIME_URL = /(?:url\(|@import|src=|href=|fetch\()\s*['"]?https?:\/\//;

const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : [path];
});

describe('offline (DEBT-017)', () => {
  it('no source file loads a resource from a remote host', () => {
    const offenders = walk(SRC)
      .filter((f) => /\.(jsx?|css)$/.test(f) && !f.endsWith('.test.js'))
      .flatMap((f) => readFileSync(f, 'utf8').split('\n')
        .map((line, i) => ({ f, line: i + 1, text: line }))
        .filter(({ text }) => RUNTIME_URL.test(text) || /https?:\/\/[^\s'"]*(googleapis|gstatic|transparenttextures|placehold)/.test(text)));
    expect(offenders.map(({ f, line }) => `${f.replace(SRC, 'src')}:${line}`)).toEqual([]);
  });

  it('the pattern catches the old offenders', () => {
    expect(RUNTIME_URL.test("@import url('https://fonts.googleapis.com/css2?family=VT323');")).toBe(true);
    expect(RUNTIME_URL.test("bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]")).toBe(true);
  });
});

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

// Fronteiras entre camadas, garantidas sem biblioteca: lê os .ts e extrai os imports com regex.
// Ordem permitida: config <- shared <- modules <- raiz (app.ts, main.ts). Nunca para cima.
const srcDir = dirname(fileURLToPath(import.meta.url));
const layerRank = { config: 0, shared: 1, modules: 2, root: 3 } as const;
type Layer = keyof typeof layerRank;

// Casa `from '...'` (import/export), `import '...'` (efeito colateral) e `import('...')` (dinâmico).
const importPattern = /(?:\bfrom\s+|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g;

function listSourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
    .map((entry) => join(entry.parentPath, entry.name));
}

function layerOf(file: string): Layer {
  const [top] = relative(srcDir, file).split(/[\\/]/);
  if (top === 'config' || top === 'shared' || top === 'modules') return top;
  return 'root';
}

function moduleOf(file: string): string | undefined {
  const parts = relative(srcDir, file).split(/[\\/]/);
  return parts[0] === 'modules' ? parts[1] : undefined;
}

function relativeImports(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  const specifiers = [...source.matchAll(importPattern)].map((match) => match[1] ?? '');
  return specifiers
    .filter((specifier) => specifier.startsWith('.'))
    .map((specifier) => resolve(dirname(file), specifier));
}

const files = listSourceFiles(srcDir).filter((file) => !file.endsWith('.test.ts'));

describe('architecture', () => {
  it('finds enough source files (a broken scanner must not pass as zero violations)', () => {
    assert.ok(files.length >= 10, `found only ${files.length} files`);
  });

  it('only imports from the same or a lower layer', () => {
    const violations: string[] = [];

    for (const file of files) {
      for (const target of relativeImports(file)) {
        if (layerRank[layerOf(target)] > layerRank[layerOf(file)]) {
          violations.push(`${relative(srcDir, file)} -> ${relative(srcDir, target)}`);
        }
      }
    }

    assert.deepEqual(violations, []);
  });

  it('keeps modules independent from each other', () => {
    const violations: string[] = [];

    for (const file of files.filter((candidate) => moduleOf(candidate))) {
      for (const target of relativeImports(file)) {
        const targetModule = moduleOf(target);
        if (targetModule && targetModule !== moduleOf(file)) {
          violations.push(`${relative(srcDir, file)} -> ${relative(srcDir, target)}`);
        }
      }
    }

    assert.deepEqual(violations, []);
  });

  it('reads process.env only in config/env.ts', () => {
    const offenders = files
      .filter((file) => readFileSync(file, 'utf8').includes('process.env'))
      .map((file) => relative(srcDir, file).replaceAll('\\', '/'));

    assert.deepEqual(offenders, ['config/env.ts']);
  });

  it('extracts every import form from a fixture (the regex really matches)', () => {
    const sample = [
      "import { env } from '../config/env.ts';",
      'import type { A } from "./a.ts";',
      "export { x } from './y.ts';",
      "import './side-effect.ts';",
      "await import('./z.ts');",
      "import {\n  multi,\n  line,\n} from './multi.ts';",
    ].join('\n');

    const specifiers = [...sample.matchAll(importPattern)].map((match) => match[1]);

    assert.deepEqual(specifiers, ['../config/env.ts', './a.ts', './y.ts', './side-effect.ts', './z.ts', './multi.ts']);
  });
});

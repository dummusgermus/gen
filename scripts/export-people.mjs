/**
 * One-shot helper: converts src/data/people.ts into family-data/people.json.
 * Run: node scripts/export-people.mjs
 *
 * Requires a local people.ts (gitignored personal data).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const peopleTs = path.join(root, 'src', 'data', 'people.ts');
const outDir = path.join(root, 'family-data');
const outFile = path.join(outDir, 'people.json');

const ALIVE_IDS = new Set(['1', '2', '3', '5', '7']);

async function main() {
  // Use tsx if available to import the TypeScript module directly.
  const require = createRequire(import.meta.url);
  let tsxLoader;
  try {
    tsxLoader = require.resolve('tsx/esm/api');
  } catch {
    tsxLoader = null;
  }

  let People;
  if (tsxLoader) {
    const { register } = await import(pathToFileURL(tsxLoader).href);
    register();
    ({ People } = await import(pathToFileURL(peopleTs).href));
  } else {
    const result = spawnSync(
      process.execPath,
      [
        '--import',
        'tsx',
        '-e',
        `
          import { writeFileSync } from 'node:fs';
          import { People } from ${JSON.stringify(pathToFileURL(peopleTs).href)};
          const alive = new Set(['1','2','3','5','7']);
          const data = People.map((p) => alive.has(p.id) ? { ...p, isAlive: true } : p);
          writeFileSync(${JSON.stringify(outFile)}, JSON.stringify(data, null, 2));
          console.log('Wrote', ${JSON.stringify(outFile)}, 'with', data.length, 'people');
        `,
      ],
      { cwd: root, encoding: 'utf8' }
    );

    if (result.status !== 0) {
      console.error(result.stdout);
      console.error(result.stderr);
      console.error('\nInstall tsx once with: npm i -D tsx');
      process.exit(result.status ?? 1);
    }

    console.log(result.stdout);
    return;
  }

  const data = People.map((person) =>
    ALIVE_IDS.has(person.id) ? { ...person, isAlive: true } : person
  );

  await mkdir(outDir, { recursive: true });
  await writeFile(outFile, JSON.stringify(data, null, 2), 'utf8');
  console.log(`Wrote ${outFile} with ${data.length} people`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

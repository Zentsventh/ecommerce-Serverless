import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync('public/build/manifest.json', 'utf8'));
const tracked = new Set(
  execFileSync('git', ['ls-files', '-z', '--', 'public/build'])
    .toString()
    .split('\0')
    .filter(Boolean),
);
const required = new Set(
  Object.values(manifest)
    .flatMap((entry) => [entry.file, ...(entry.css || [])])
    .map((file) => `public/build/${file}`),
);
const missing = [...required].filter((file) => !tracked.has(file));

if (missing.length) {
  console.error('El manifiesto de Vite referencia archivos ausentes del commit o con mayúsculas distintas:');
  for (const file of missing) console.error(`  ${file}`);
  process.exitCode = 1;
} else {
  console.log(`Verificados ${required.size} archivos del manifiesto de Vite.`);
}

// Compara nombres de migraciones del dump con archivos locales, sin imprimir filas.
// El dump es sensible: nunca se escribe su contenido en un archivo temporal.
const fs = require('node:fs');
const path = require('node:path');
const dumpPath = process.argv[2] || 'D:/Descargas/bd_kimora.sql';
const migrationsPath = process.argv[3] || 'D:/Inversiones Kimura/ecommerce-Serverless-azure/database/migrations';
const sql = fs.readFileSync(dumpPath, 'utf8');
const blocks = [...sql.matchAll(/^INSERT INTO \x60migrations\x60[^\r\n]*\r?\n([\s\S]*?);/gim)];
const dumped = new Set();
for (const block of blocks) {
  for (const match of block[1].matchAll(/'((?:19|20)\d{2}_\d{2}_\d{2}_\d{6}_[A-Za-z0-9_]+)'/g)) dumped.add(match[1]);
}
const files = fs.readdirSync(migrationsPath).filter(f => f.endsWith('.php')).map(f => path.basename(f, '.php'));
const local = new Set(files);
console.log(JSON.stringify({
  dump_migration_insert_blocks: blocks.length,
  dump_migration_names: dumped.size,
  local_migration_files: files.length,
  local_not_in_dump_count: files.filter(f => !dumped.has(f)).length,
  dump_not_in_local_count: [...dumped].filter(f => !local.has(f)).length,
  limitation: 'Comparación por nombre; no verifica contenido, orden, esquema aplicado ni la base de producción actual.'
}, null, 2));

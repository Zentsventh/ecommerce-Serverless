// Lee el dump como datos no confiables y solo publica metadatos agregados.
// No imprime filas, literales, nombres de personas ni credenciales.
const fs = require('node:fs');
const crypto = require('node:crypto');
const file = process.argv[2] || 'D:/Descargas/bd_kimora.sql';
const bytes = fs.readFileSync(file);
const text = bytes.toString('utf8');
const tables = [];
const ddl = [];
let inCreate = false;
for (const line of text.split(/\r?\n/)) {
  const match = line.match(/^\s*CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?\x60([A-Za-z0-9_]+)\x60\s*\(/i);
  if (match) { tables.push(match[1]); inCreate = true; }
  if (inCreate || /^\s*ALTER\s+TABLE\s+\x60[A-Za-z0-9_]+\x60/i.test(line) || /^\s*(?:MODIFY|CHANGE)\s+(?:COLUMN\s+)?\x60[A-Za-z0-9_]+\x60/i.test(line) || /^\s*(?:ADD\s+)?(?:PRIMARY\s+KEY|UNIQUE\s+KEY|KEY\s+|CONSTRAINT\s+\x60)/i.test(line)) ddl.push(line);
  if (inCreate && /^\s*\)\s*(?:ENGINE|;)/i.test(line)) inCreate = false;
}
const structure = ddl.join('\n');
const count = pattern => (structure.match(pattern) || []).length;
const result = {
  file_bytes: bytes.length,
  sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
  table_count: tables.length,
  table_names: tables,
  ddl_indicators: {
    engines: count(/\bENGINE\s*=/gi),
    unsigned: count(/\bUNSIGNED\b/gi),
    auto_increment: count(/\bAUTO_INCREMENT\b/gi),
    enums: count(/\bENUM\s*\(/gi),
    json_valid: count(/\bjson_valid\s*\(/gi),
    foreign_keys: count(/\bFOREIGN\s+KEY\b/gi),
    alter_statements: count(/^\s*ALTER\s+TABLE\s+/gim),
  },
  insert_statements: (text.match(/^\s*INSERT\s+INTO\s+\x60[A-Za-z0-9_]+\x60/gim) || []).length,
  trigger_statements: (text.match(/^\s*CREATE\s+(?:DEFINER\s*=\s*[^\s]+\s+)?TRIGGER\b/gim) || []).length,
};
console.log(JSON.stringify(result, null, 2));

const fs = require('node:fs');
const path = require('node:path');
const samples = fs.readFileSync(path.join(__dirname, '../baseline/http-samples.jsonl'), 'utf8')
  .trim().split(/\r?\n/).map(JSON.parse);
const rows = samples.filter(x => x.http_status === 200 && ['inicio', 'catalogo'].includes(x.operation));
const max = 5;
const labels = { inicio: 'Inicio', catalogo: 'Catálogo' };
const colors = { cpanel: '#2563eb', azure: '#ea580c' };
let body = '';
rows.forEach((x, i) => {
  const y = 83 + i * 52;
  const width = Math.min(500, 500 * x.ttfb_s / max);
  body += `<text x="20" y="${y + 17}" font-size="15">${labels[x.operation]} · ${x.environment}</text>`;
  body += `<rect x="190" y="${y}" width="${width.toFixed(1)}" height="24" fill="${colors[x.environment]}" rx="3"/>`;
  body += `<text x="${200 + width}" y="${y + 17}" font-size="14">${x.ttfb_s.toFixed(3)} s</text>`;
});
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="780" height="340" viewBox="0 0 780 340"><rect width="100%" height="100%" fill="#fff"/><g font-family="Arial, sans-serif" fill="#18212f"><text x="20" y="30" font-size="20" font-weight="bold">TTFB de referencia: una muestra por escenario</text><text x="20" y="54" font-size="13">12/12/2026 · sin sesión · 1 solicitud, no percentiles ni conclusión causal</text>${body}<text x="20" y="319" font-size="12">Fuente: baseline/http-samples.jsonl. Búsqueda Azure respondió HTTP 500 y no se grafica como éxito.</text></g></svg>`;
fs.writeFileSync(path.join(__dirname, 'ttfb-comparacion.svg'), svg, 'utf8');

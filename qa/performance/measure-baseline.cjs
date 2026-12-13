// Public, low-rate, read-only HTTP measurements. No cookies or response bodies are saved.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const targets = [
  { env: 'cpanel', host: 'https://ferreteriakimora.me' },
  { env: 'azure', host: 'https://web-f2x63scvgkwrq.agreeableriver-89b4784c.eastus2.azurecontainerapps.io' },
];
const operations = [
  { name: 'inicio', path: '/' },
  { name: 'catalogo', path: '/catalogo' },
  { name: 'busqueda', path: '/catalogo?q=taladro' },
];
const phase = process.argv[2] || 'baseline';
if (!['baseline', 'optimized'].includes(phase)) throw new Error('Fase inválida');
const output = path.join(__dirname, phase, 'http-samples.jsonl');
fs.mkdirSync(path.dirname(output), { recursive: true });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

(async () => {
  for (let iteration = 1; iteration <= 5; iteration++) {
    for (const operation of operations) {
      for (const target of targets) {
        const result = spawnSync('curl.exe', [
          '--silent', '--show-error', '--location', '--compressed', '--max-time', '30',
          '--user-agent', 'KimoraPerformanceAudit/1.0', '--output', 'NUL',
          '--write-out', '%{http_code}\t%{time_namelookup}\t%{time_connect}\t%{time_appconnect}\t%{time_starttransfer}\t%{time_total}\t%{size_download}\t%{http_version}\t%header{content-encoding}\t%header{cache-control}',
          target.host + operation.path,
        ], { encoding: 'utf8', timeout: 35000 });
        const fields = (result.stdout || '').trim().split('\t');
        const row = {
          timestamp_utc: new Date().toISOString(), environment: target.env,
          operation: operation.name, iteration, exit_code: result.status,
          http_status: Number(fields[0] || 0), dns_s: Number(fields[1] || 0),
          tcp_s: Number(fields[2] || 0), tls_s: Number(fields[3] || 0),
          ttfb_s: Number(fields[4] || 0), total_s: Number(fields[5] || 0),
          bytes: Number(fields[6] || 0), http_version: fields[7] || '',
          content_encoding: fields[8] || '', cache_control: fields[9] || '',
          error: result.status ? (result.stderr || result.error?.message || 'curl failed').trim().slice(0, 300) : '',
        };
        fs.appendFileSync(output, JSON.stringify(row) + '\n', 'utf8');
        console.log(`${row.environment} ${row.operation} n=${iteration} HTTP=${row.http_status} TTFB=${row.ttfb_s}s total=${row.total_s}s`);
        if (row.http_status >= 500 || row.exit_code !== 0) {
          console.error('Stopped on error to protect the services.');
          process.exit(1);
        }
        await delay(700);
      }
    }
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });

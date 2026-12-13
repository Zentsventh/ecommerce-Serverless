// Capture only pages served by the running application. This script never renders
// React components with fixtures or example catalog, order, or payment data.
// Start the local app first. For protected panel routes, provide an isolated
// authorized session cookie JSON through MANUAL_CAPTURE_COOKIE_FILE, for example:
// {"name":"laravel_session","value":"<encrypted-cookie-value>"}
import puppeteer from 'puppeteer';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const output = resolve(root, 'resources/manuals/images');
const baseUrl = (process.env.MANUAL_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
const today = new Date().toISOString().slice(0, 10);
const requested = new Set((process.env.MANUAL_SCENES || '').split(',').map(value => value.trim()).filter(Boolean));
const definitions = [
  ['inicio-tienda-v2', '/', 'Home', 'live'],
  ['catalogo', '/catalogo', 'Catalogo', 'live'],
  ['producto', null, 'Producto', 'live'],
  ['carrito', '/carrito', 'Cart', 'live'],
  ['seguimiento', '/seguimiento', 'Seguimiento', 'live'],
  ['login-cliente', '/login', 'Auth/Login', 'live'],
  ['cuenta-cliente', '/perfil', 'Auth/Profile', 'live'],
  ['acceso', '/admin/login', 'Admin/Login', 'live'],
  ['dashboard', '/admin', 'Admin/Inicio', 'anonymized'],
  ['analiticas', '/admin/analiticas', 'Admin/Analiticas/Index', 'anonymized'],
  ['productos', '/admin/products', 'Admin/Products/Index', 'anonymized'],
  ['inventario', '/admin/inventario', 'Admin/Inventario/Dashboard', 'anonymized'],
  ['kardex', '/admin/inventario/movimientos', 'Admin/Inventario/Movimientos', 'anonymized'],
  ['pedidos', '/admin/pedidos', 'Admin/Pedidos/Index', 'anonymized'],
  ['pos', '/admin/pos', 'Admin/Pos/Index', 'anonymized'],
  ['clientes', '/admin/clientes', 'Admin/Clientes/Index', 'anonymized'],
  ['inbox', '/admin/inbox', 'Admin/Inbox/Index', 'anonymized'],
  ['roles', '/admin/roles', 'Admin/Roles/Index', 'anonymized'],
  ['permisos', `/admin/roles/${process.env.MANUAL_ROLE_ID || '2'}/edit`, 'Admin/Roles/Edit', 'anonymized'],
  ['trabajadores', '/admin/trabajadores', 'Admin/Trabajadores/Index', 'anonymized'],
  ['panel-rol-admin', '/admin', 'Admin/Inicio', 'anonymized'],
  ['panel-rol-administracion', '/admin', 'Admin/Inicio', 'anonymized'],
  ['panel-rol-cajero', '/admin/pos', 'Admin/Pos/Index', 'anonymized'],
  ['panel-rol-almacen', '/admin/inventario', 'Admin/Inventario/Dashboard', 'anonymized'],
  ['panel-rol-atencion', '/admin/inbox', 'Admin/Inbox/Index', 'anonymized'],
  ['pos-cajero', '/admin/pos', 'Admin/Pos/Index', 'anonymized'],
  ['inventario-almacen', '/admin/inventario', 'Admin/Inventario/Dashboard', 'anonymized'],
  ['kardex-almacen', '/admin/inventario/movimientos', 'Admin/Inventario/Movimientos', 'anonymized'],
  ['inbox-atencion', '/admin/inbox', 'Admin/Inbox/Index', 'anonymized'],
  ['pedidos-atencion', '/admin/pedidos', 'Admin/Pedidos/Index', 'anonymized'],
];
const removedExamples = new Set(['entrega', 'confirmacion']);
const unknown = [...requested].filter(id => !definitions.some(([sceneId]) => sceneId === id));
if (unknown.length) throw new Error(`Unknown screenshot id(s): ${unknown.join(', ')}`);

let adminCookie = null;
if (process.env.MANUAL_CAPTURE_COOKIE_FILE) {
  const cookieData = JSON.parse(await readFile(resolve(process.env.MANUAL_CAPTURE_COOKIE_FILE), 'utf8'));
  adminCookie = cookieData.admin || cookieData;
}
await mkdir(output, { recursive: true });
const browser = await puppeteer.launch({ headless: true });
const captured = [];
let productPath = process.env.MANUAL_PRODUCT_PATH || null;

async function createPage(authenticated = false) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1360, height: 900, deviceScaleFactor: 2 });
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  if (authenticated) {
    if (!adminCookie?.name || !adminCookie?.value) throw new Error('Protected panel screenshots require MANUAL_CAPTURE_COOKIE_FILE.');
    await page.setCookie({ name: adminCookie.name, value: adminCookie.value, url: baseUrl });
  }
  return page;
}

async function capture(page, [id, route, component, source]) {
  if (!route) return false;
  const errors = [];
  const onPageError = error => errors.push(error.message);
  page.on('pageerror', onPageError);
  const response = await page.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle0', timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  await new Promise(resolveDelay => setTimeout(resolveDelay, 500));
  if (!response || response.status() >= 400) {
    page.off('pageerror', onPageError);
    console.warn(`Skipped ${id}: HTTP ${response?.status() ?? 'no response'}`);
    return false;
  }
  if (route.startsWith('/admin') && route !== '/admin/login' && page.url().includes('/admin/login')) {
    page.off('pageerror', onPageError);
    console.warn(`Skipped ${id}: the supplied account cannot access ${route}`);
    return false;
  }
  if (errors.length) {
    page.off('pageerror', onPageError);
    throw new Error(`${id} rendered with a browser error: ${errors.join('; ')}`);
  }
  if (route.startsWith('/admin')) {
    await page.evaluate(() => {
      const name = document.querySelector('.panel-profile-text strong');
      if (name) name.textContent = 'Cuenta';
      const avatar = document.querySelector('.panel-avatar');
      if (avatar) avatar.textContent = 'KM';
    });
  }
  if (['pedidos', 'clientes', 'inbox', 'trabajadores', 'panel-rol-atencion', 'inbox-atencion', 'pedidos-atencion'].includes(id)) {
    await page.addStyleTag({ content: `
      input, textarea { color: transparent !important; text-shadow: 0 0 8px #17335d !important; }
      table tbody, [role="rowgroup"] { visibility: hidden !important; }
      .catalog-card, .mac-quicklook-grid, [class*="conversation"], [class*="contact"],
      [class*="customer"], [class*="employee"], [class*="worker"], [class*="message"] { filter: blur(10px) !important; }
    ` });
    source = 'anonymized';
  }
  await page.screenshot({ path: resolve(output, `${id}.png`) });
  await page.screenshot({ path: resolve(output, `${id}.jpg`), type: 'jpeg', quality: 94 });
  page.off('pageerror', onPageError);
  captured.push({ id, component, route, source, captured: today });
  console.log(`Captured actual route for ${id}: ${new URL(page.url()).pathname}`);
  if (id === 'catalogo' && !productPath) {
    productPath = await page.$$eval('a[href^="/producto/"]', links => links[0]?.getAttribute('href') || null);
  }
  return true;
}

try {
  for (const [id, route, component, source] of definitions.filter(item => !item[1]?.startsWith('/admin') && item[0] !== 'acceso')) {
    if (requested.size && !requested.has(id)) continue;
    const page = await createPage();
    try {
      const actualRoute = id === 'producto' ? productPath : route;
      if (!actualRoute) {
        console.warn(`Skipped ${id}: no current product link is available in the catalog.`);
        continue;
      }
      await capture(page, [id, actualRoute, component, source]);
    } finally { await page.close(); }
  }

  if (!requested.size || requested.has('acceso')) {
    const guestContext = await browser.createBrowserContext();
    const guestPage = await guestContext.newPage();
    await guestPage.setViewport({ width: 1360, height: 900, deviceScaleFactor: 2 });
    try { await capture(guestPage, definitions.find(item => item[0] === 'acceso')); }
    finally { await guestContext.close(); }
  }

  const protectedScenes = definitions.filter(item => item[1]?.startsWith('/admin') && item[0] !== 'acceso');
  const selectedProtected = protectedScenes.filter(item => !requested.size || requested.has(item[0]));
  if (selectedProtected.length && !adminCookie) {
    if (requested.size) throw new Error('Protected panel screenshots require MANUAL_CAPTURE_COOKIE_FILE.');
    console.warn('Panel screenshots skipped because MANUAL_CAPTURE_COOKIE_FILE was not provided.');
  } else if (selectedProtected.length) {
    const page = await createPage(true);
    try { for (const scene of selectedProtected) await capture(page, scene); }
    finally { await page.close(); }
  }

  const manifestPath = resolve(output, 'manifest.json');
  const old = JSON.parse(await readFile(manifestPath, 'utf8').catch(() => '{"screens":[]}'));
  const currentIds = new Set(definitions.map(([id]) => id));
  const freshIds = new Set(captured.map(item => item.id));
  const retained = old.screens.filter(item => !removedExamples.has(item.id)
    && (!currentIds.has(item.id) || !freshIds.has(item.id)));
  await writeFile(manifestPath, JSON.stringify({
    captured: today,
    note: 'Capturas directas del navegador en la aplicación local. Las pantallas con datos personales están anonimizadas; no se crean compras ni se ejecutan pagos.',
    screens: [...retained, ...captured],
  }, null, 2) + '\n', 'utf8');
} finally {
  await browser.close();
}

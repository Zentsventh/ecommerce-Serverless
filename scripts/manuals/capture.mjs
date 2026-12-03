// Render the actual React screens. Optionally use the read-only export of local data
// for inventory, Kardex and promotions: php scripts/manuals/export-real-data.php
// then MANUAL_REAL_DATA=1 node scripts/manuals/capture.mjs (after npm run build).
import { build } from "esbuild";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve, extname, sep } from "node:path";
import puppeteer from "puppeteer";

const root = process.cwd();
const work = resolve(root, "storage/app/manual-capture");
const output = resolve(root, "resources/manuals/images");
await mkdir(work, { recursive: true });
await mkdir(output, { recursive: true });
const paged = (data = []) => ({ data, total: data.length, current_page: 1, last_page: 1, per_page: 20, from: 1, to: data.length, links: [] });
const product = { id: 1, variante_id: 1, nombre: "Taladro percutor 650 W", slug: "taladro-demostracion", codigo: "DEMO-001", sku: "DEMO-001", precio: 189, precio_actual: 189, precio_anterior: 219, stock: 12, stock_total: 12, marca: "KIMORA", marca_nombre: "KIMORA", categoria_nombre: "Herramientas", imagen: "/images/preview-kimora/taladro.png", imagen_url: "/images/preview-kimora/taladro.png", activo: true, estado: "activo", descripcion: "Herramienta de demostración para explicar el proceso de compra.", variantes: [] };
const products = [product, { ...product, id: 2, variante_id: 2, nombre: "Kit de herramientas", precio: 89, precio_actual: 89, imagen: "/images/preview-kimora/herramientas.png", imagen_url: "/images/preview-kimora/herramientas.png" }, { ...product, id: 3, variante_id: 3, nombre: "Pintura para interiores", precio: 69, precio_actual: 69, imagen: "/images/preview-kimora/pintura.png", imagen_url: "/images/preview-kimora/pintura.png" }];
const roles = ["admin", "administracion", "cajero", "almacen", "atencion_digital"].map((nombre, index) => ({ id: index + 1, nombre, descripcion: "Perfil de demostración para capacitación", usuarios_count: 1 }));
const permissions = ["ver_dashboard", "ver_productos", "ver_pedidos", "editar_pedido", "pos.vender", "inventario.gestionar", "gestionar_ajustes"].map((nombre, i) => ({ id: i + 1, nombre, descripcion: nombre.replaceAll("_", " ") }));
const demoUser = { id: 1, nombres: "Persona", apellidos: "de ejemplo", email: "ejemplo@example.test", dni: "00000000", telefono: "900000000", estado: "activo", roles: [roles[0]], permisos: permissions.map(p => p.nombre) };
const cart = { items: [{ ...product, cantidad: 1 }], count: 1, total: 189 };
const order = { id: 1, codigo: "DEMO-0001", estado: "pagado", total: 189, subtotal: 189, created_at: "2026-12-02T10:00:00", usuario: demoUser, cliente: demoUser, items: [], pago: { estado: "completado" } };
const base = { auth: { user: demoUser }, logoUrl: "/images/logo-kimura-color.png", globalConfig: {}, featureFlags: {}, flash: {}, errors: {}, filtros: {}, filters: {}, cart, categorias: [], marcas: [], commercePolicy: { max_quantity: 5 } };
// Financial figures are illustrative, because screenshots can be read in role manuals
// by people whose accounts do not have access to business-wide analytics.
const exampleDashboard = {
  ventasTotal: 12500, costosTotal: 8200, gananciaNeta: 4300, totalPedidos: 28,
  pedidosPendientes: 4, pedidosEnviados: 5, pedidosCompletados: 19,
  pedidosRecientes: [], stockBajo: [], topProductosVendidos: [], ventasSemana: [],
  filters: {},
};
const realData = process.env.MANUAL_REAL_DATA === "1"
  ? JSON.parse(await readFile(resolve(work, "real-data.json"), "utf8"))
  : {};
if (realData.producto?.producto) {
  const actual = realData.producto.producto;
  const price = Number(actual.precio_actual || 0);
  base.cart = { items: [{ ...actual, precio: price, cantidad: 1 }], count: 1, total: price };
  order.total = price;
  order.subtotal = price;
  realData.entrega = { total: price };
  const comparison = (realData.catalogo?.productos?.data || []).slice(0, 2)
    .map(item => ({ ...item, precio: item.precio_actual, especificaciones: [] }));
  realData.comparador = { productos: comparison, especificacionesUnicas: [] };
}
const scenes = [
  { id: "inicio-tienda", page: "Home", url: "/", public: true, props: { categoriaProductos: [{ id:1,nombre:"Herramientas",slug:"herramientas",imagen:product.imagen,productos:products }], mejorSemana: products, banners: [{ id:1,titulo:"Promoción de demostración",imagen_url:"/images/banners/1.png",enlace_url:"/catalogo",posicion:"hero" }] } },
  { id: "cuenta-cliente", page: "Auth/Profile", url: "/perfil", public: true, props: { usuario:demoUser, pedidos:[], direcciones:[], listas:[] } },
  { id: "login-cliente", page: "Auth/Login", url: "/login", public: true },
  { id: "comparador", page: "Comparador", url: "/comparador", public: true, props: { productos:products.slice(0,2), especificacionesUnicas:[] } },
  { id: "dashboard", page: "Admin/Dashboard", url: "/admin", props: {} },
  { id: "analiticas", page: "Admin/Analiticas/Index", url: "/admin/analiticas", props: {} },
  { id: "categorias", page: "Admin/Categorias/Index", url: "/admin/categorias", props: { categorias:[{ id:1,nombre:"Herramientas",slug:"herramientas",categoria_padre_id:null }] } },
  { id: "marcas", page: "Admin/Marcas/Index", url: "/admin/marcas", props: { marcas:[{ id:1,nombre:"Marca de ejemplo",slug:"marca-ejemplo" }] } },
  { id: "resenas", page: "Admin/Reviews/Index", url: "/admin/reviews", props: { reviews:paged([]) } },
  { id: "operacion", page: "Admin/Tienda/Operations", url: "/admin/tienda/operaciones", props: { health:{checks:{}},readiness:{},tasks:paged([]),payments:paged([]),notifications:paged([]),missingDimensions:0,catalogIssues:paged([]) } },
  { id: "cupones", page: "Admin/Cupones/Index", url: "/admin/cupones", props: { cupones:[] } },
  { id: "paginas", page: "Admin/Pages/Index", url: "/admin/pages", props: { pages:[] } },
  { id: "informacion", page: "Admin/Tienda/Settings", url: "/admin/tienda/configuracion", props: { settings:{ pages:{},business_trade_name:"Kimora",business_legal_name:"Empresa de ejemplo",business_ruc:"20123456789",business_fiscal_address:"Dirección de ejemplo" },pickupWarehouse:null } },
  { id: "funcionalidades", page: "Admin/Ajustes/FeatureFlags", url: "/admin/feature-flags", props: { features:{ cms_pages:{ state:"HIDDEN",description:"Páginas informativas",dependencies:[] } },states:["ACTIVE","HIDDEN","INTERNAL","PENDING","INTEGRATION_PENDING"] } },
  { id: "catalogo", page: "Catalogo", url: "/catalogo", props: { productos: products, totalProductos: 3 }, public: true },
  { id: "producto", page: "Producto", url: "/producto/1", props: { producto: product, detalles: { todas_imagenes: [product.imagen] } }, public: true },
  { id: "carrito", page: "Cart", url: "/cart", public: true },
  { id: "entrega", page: "Checkout", url: "/checkout", public: true, props: { total: 189, savedAddress: { direccion: "Calle de ejemplo 123", distrito: "Miraflores" }, pickupLocations: [{ id: 1, nombre: "Tienda de demostración", direccion: "Dirección de ejemplo" }] } },
  { id: "confirmacion", page: "CheckoutSuccess", url: "/checkout/success", public: true, props: { pedido: order } },
  { id: "seguimiento", page: "Seguimiento", url: "/seguimiento", public: true, props: { codigo: "DEMO-0001" } },
  { id: "acceso", page: "Admin/Login", url: "/admin/login", props: {} },
  { id: "productos", page: "Admin/Products/Index", url: "/admin/products", props: { productos: paged(products) } },
  { id: "inventario", page: "Admin/Inventario/Dashboard", url: "/admin/inventario", props: { productos: paged([]), flowKpis: {}, stockAnalysis: {} } },
  { id: "kardex", page: "Admin/Inventario/Movimientos", url: "/admin/inventario/movimientos", props: { movimientos: paged([]) } },
  { id: "pedidos", page: "Admin/Pedidos/Index", url: "/admin/pedidos", props: { pedidos: paged([order]) } },
  { id: "pos", page: "Admin/Pos/Index", url: "/admin/pos", props: { productos: products, metodosPago: [{ id: 1, nombre: "Efectivo" }], ventasHoy: 0, ticketsHoy: 0 } },
  { id: "clientes", page: "Admin/Clientes/Index", url: "/admin/clientes", props: { clientes: paged([demoUser]), stats: {} } },
  { id: "inbox", page: "Admin/Inbox/Index", url: "/admin/inbox" },
  { id: "roles", page: "Admin/Roles/Index", url: "/admin/roles", props: { roles: paged(roles) } },
  { id: "permisos", page: "Admin/Roles/Edit", url: "/admin/roles/3/edit", props: { rol: { ...roles[2], permisos: permissions.slice(0, 3) }, permisos: permissions } },
  { id: "trabajadores", page: "Admin/Trabajadores/Index", url: "/admin/trabajadores", props: { trabajadores: paged([demoUser]) } },
  { id: "ajustes", page: "Admin/Ajustes/Index", url: "/admin/ajustes", props: { configuraciones: { nombre_sitio: "KIMORA", logo_url: "/images/logo-kimura-color.png" } } },
  { id: "zonas", page: "Admin/Zonas/Index", url: "/admin/zonas", props: { zonas: [] } },
  { id: "metodos", page: "Admin/MetodosPago/Index", url: "/admin/metodos-pago", props: { metodos: [{ id: 1, nombre: "Efectivo", activo: true }] } },
  { id: "campanas", page: "Admin/Promociones/Index", url: "/admin/promociones", props: { promociones: paged([]) } },
  { id: "banners", page: "Admin/Banners/Index", url: "/admin/banners", props: { banners: [] } },
  { id: "conocimiento", page: "Admin/AI/Knowledge", url: "/admin/chatbot/conocimiento" },
  { id: "auditoria", page: "Admin/AuditLogs/Index", url: "/admin/audit-logs", props: { audits: paged([]) } },
];
for (const [suffix, role] of Object.entries({ admin: 'admin', administracion: 'administracion', cajero: 'cajero', almacen: 'almacen', atencion: 'atencion_digital' })) {
  if (realData._roleUsers?.[role]) {
    const user = realData._roleUsers[role];
    const showAnalytics = role === 'admin' || user.permisos.includes('ver_analiticas');
    scenes.push({ id: `panel-rol-${suffix}`, page: showAnalytics ? 'Admin/Dashboard' : 'Admin/RestrictedDashboard', url: '/admin',
      props: { ...(showAnalytics ? exampleDashboard : {}), featureFlags: realData._featureFlags || {}, auth: { user } } });
  }
}
for (const [id, original, role, permission] of [
  ['pos-cajero', 'pos', 'cajero', 'pos.vender'],
  ['inventario-almacen', 'inventario', 'almacen', 'inventario.gestionar'],
  ['kardex-almacen', 'kardex', 'almacen', 'inventario.gestionar'],
  ['inbox-atencion', 'inbox', 'atencion_digital', 'gestionar_omnichannel'],
  ['pedidos-atencion', 'pedidos', 'atencion_digital', 'ver_pedidos'],
]) {
  const originalScene = scenes.find(item => item.id === original);
  const localUser = realData._roleUsers?.[role];
  const user = localUser?.permisos.includes(permission) ? localUser : {
    id: 0, nombres: 'Persona', roles: [{ nombre: role }], permisos: [permission],
  };
  scenes.push({ ...originalScene, id, dataKey: original, illustrativeRole: user !== localUser,
    props: { ...originalScene.props, featureFlags: realData._featureFlags || {}, auth: { user } } });
}
const inertiaStub = `import React from 'react';
export const Head=()=>null;
export const Link=({children,preserveScroll,preserveState,prefetch,as,method,...p})=>React.createElement('a',p,children);
export const router={on:()=>()=>{},visit:()=>{},get:()=>{},post:()=>{},put:()=>{},delete:()=>{}};
export const usePage=()=>window.__fixture;
export const useForm=(initial={})=>{const [data,set]=React.useState(initial);return {data,setData:(k,v)=>set(d=>typeof k==='object'?k:{...d,[k]:v}),errors:{},processing:false,post:()=>{},put:()=>{},delete:()=>{},reset:()=>set(initial),clearErrors:()=>{}};};`;
let scene;
const html = () => `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${["inventario", "cupones"].includes(scene.id) ? '<link rel="stylesheet" href="/global.css">' : ''}<link rel="stylesheet" href="/app.css"><style>body{margin:0;font-family:Arial,sans-serif}*{box-sizing:border-box}*,*::before,*::after{animation-duration:0s!important;transition-duration:0s!important}</style><div id="root"></div><script>window.__fixture=${JSON.stringify({url:scene.url,props:{...base,...scene.props}})};window.route=(name)=>'/'+name;</script><script src="/app.js"></script></html>`;
const server = createServer(async(req,res)=>{
  try {
    const pathname = new URL(req.url,"http://localhost").pathname;
    if (pathname === "/global.css") { const manifest = JSON.parse(await readFile(resolve(root,"public/build/manifest.json"),"utf8")); res.setHeader("Content-Type","text/css"); res.end(await readFile(resolve(root,"public/build",manifest["resources/css/app.css"].file))); return; }
    if (pathname === "/app.js" || pathname === "/app.css") { res.setHeader("Content-Type", pathname.endsWith(".js") ? "application/javascript" : "text/css"); res.end(await readFile(work+pathname)); return; }
    if (pathname.startsWith("/images/") || pathname.startsWith("/storage/")) { const path=resolve(root,"public","."+pathname); if(!path.startsWith(resolve(root,"public")+sep)) throw Error(); const ext=extname(path).toLowerCase(); res.setHeader("Content-Type", ext===".png"?"image/png":ext===".webp"?"image/webp":"image/jpeg");res.end(await readFile(path));return; }
    if (pathname.includes("/selectores/") || pathname.includes("/api/") || pathname.includes("notificaciones") || pathname.includes("buscar-productos")) {
      res.setHeader("Content-Type","application/json");
      const data = pathname.includes("validate-address") ? { is_valid:true } : pathname.includes("shipping/calculate") ? { costo:10,courier:"Envío de demostración",source:"local",estimated_days:2 } : pathname.includes("buscar-productos") ? products : { data:[],unread_count:0, config:{}, settings:{} };
      res.end(JSON.stringify(data)); return;
    }
    res.setHeader("Content-Type","text/html; charset=utf-8"); res.end(html());
  } catch { res.statusCode=404;res.end(); }
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
const browser=await puppeteer.launch({headless:true});
const manifest=[];
const requested = new Set((process.env.MANUAL_SCENES || "").split(",").map(value => value.trim()).filter(Boolean));
try {
  for (scene of scenes.filter(item => !requested.size || requested.has(item.id))) {
    if (realData[scene.dataKey || scene.id]) scene.props = { ...scene.props, ...realData[scene.dataKey || scene.id] };
    if (scene.id === 'dashboard') scene.props = { ...scene.props, ...exampleDashboard };
    const imports = scene.public ? "import './resources/css/home/base.css'; import './resources/css/home/purchase-flow.css'; import './resources/css/home/storefront.css';" : "";
    const pageMarkup = scene.id === "comparador" ? '<div className="storefront"><Page {...window.__fixture.props}/></div>' : '<Page {...window.__fixture.props}/>';
    await build({ stdin:{ contents:`import React from 'react';import{createRoot}from'react-dom/client';import Page from './resources/js/Pages/${scene.page}.jsx';import{ConfirmProvider}from'./resources/js/Contexts/ConfirmContext';import{DeviceProvider}from'./resources/js/Contexts/DeviceContext';${imports}createRoot(document.getElementById('root')).render(<DeviceProvider><ConfirmProvider>${pageMarkup}</ConfirmProvider></DeviceProvider>);`, resolveDir:root,loader:"jsx" },bundle:true,outfile:work+"/app.js",jsx:"automatic",alias:{"@":resolve(root,"resources/js")},loader:{".woff2":"dataurl",".png":"dataurl",".jpg":"dataurl",".svg":"dataurl"},plugins:[{name:"fixtures",setup(b){b.onResolve({filter:/^@inertiajs\/react$/},()=>({path:"inertia",namespace:"fixture"}));b.onLoad({filter:/.*/,namespace:"fixture"},()=>({contents:inertiaStub,loader:"js",resolveDir:root}));}}]});
    const page=await browser.newPage();
    const errors=[]; page.on("pageerror",e=>errors.push(e.message));
    await page.setViewport({width:1360,height:900,deviceScaleFactor:2});
    await page.setRequestInterception(true);
    page.on("request",req=>req.url().startsWith(origin)||req.url().startsWith("data:")?req.continue():req.abort());
    await page.goto(origin+scene.url,{waitUntil:"networkidle0"});
    if(errors.length) { console.error(scene.id,errors); await page.close();continue; }
    await page.evaluate(()=>document.fonts.ready);
    if (['trabajadores', 'roles'].includes(scene.id)) {
      // Keep the table actions visible alongside the navigation in the manual.
      await page.evaluate(() => { document.body.style.zoom = '0.8'; });
    }
    if ((scene.dataKey || scene.id) === 'pos' && realData.pos?.productos?.length) {
      const name = realData.pos.productos.find(item => item.stock > 0)?.nombre;
      if (name) await page.evaluate(productName => {
        const image = [...document.querySelectorAll('img')].find(item => item.alt === productName);
        image?.click();
      }, name);
      // The POS uses a tall ticket panel; a slightly smaller capture scale keeps
      // its payment action and product grid in the same frame.
      await page.evaluate(() => { document.body.style.zoom = '0.9'; });
    }
    await page.screenshot({path:output+"/"+scene.id+".png"});
    await page.screenshot({path:output+"/"+scene.id+".jpg",type:"jpeg",quality:94});
    const anonymized = ['dashboard', 'pedidos', 'clientes', 'trabajadores', 'auditoria', 'resenas'].includes(scene.id) || scene.id.startsWith('panel-rol-');
    const source = scene.illustrativeRole || ['entrega', 'dashboard', 'panel-rol-admin', 'panel-rol-administracion'].includes(scene.id) ? 'example' : (anonymized || scene.id.endsWith('-atencion')) && (realData[scene.dataKey || scene.id] || scene.id.startsWith('panel-rol-')) ? 'anonymized' : realData[scene.dataKey || scene.id] ? 'local' : 'example';
    manifest.push({id:scene.id,component:scene.page,route:scene.url,source,captured:new Date().toISOString().slice(0,10)});
    console.log("Captured "+scene.id);
    if(scene.id==="entrega") {
      await page.$eval("form.purchase-section",form=>form.requestSubmit());
      await page.waitForFunction(()=>document.querySelector("#purchase-current-step")?.textContent.includes("entrega") && !document.querySelector("#purchase-district"),{timeout:4000}).catch(()=>{});
      console.log("Checkout after submit:",await page.$eval("#purchase-current-step",e=>e.textContent));
      const continueButton=await page.$("button.purchase-primary");
      if(continueButton) { await continueButton.click(); await new Promise(r=>setTimeout(r,500)); }
      console.log("Checkout next:",await page.$eval("#purchase-current-step",e=>e.textContent));
      if(await page.$("#purchase-billing-email")) { await page.screenshot({path:output+"/pago.png"}); await page.screenshot({path:output+"/pago.jpg",type:"jpeg",quality:94});manifest.push({id:"pago",component:scene.page,route:scene.url,source:"example",captured:new Date().toISOString().slice(0,10)}); }
    }
    await page.close();
  }
  const old = await readFile(output+"/manifest.json", "utf8").then(JSON.parse).catch(() => ({ screens:[] }));
  const retained = old.screens.filter(item => !manifest.some(captured => captured.id === item.id))
    .map(item => ({ ...item, captured: item.captured || old.captured, source: item.source || (item.synthetic === false ? 'local' : 'example') }));
  await writeFile(output+"/manifest.json",JSON.stringify({captured:new Date().toISOString().slice(0,10),note:"Componentes reales; cada pantalla indica si usa datos de demostración o datos exportados de la base local.",screens:[...retained,...manifest]},null,2));
}finally{await browser.close();server.close();}
if(manifest.length<scenes.filter(item => !requested.size || requested.has(item.id)).length) process.exitCode=1;

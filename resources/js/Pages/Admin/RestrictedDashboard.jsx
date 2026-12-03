import React from "react";
import { Head, Link, usePage } from "@inertiajs/react";
import { ArrowRight, LayoutGrid, ShieldCheck } from "lucide-react";
import AdminLayout from "../../Layouts/AdminLayout";
import { visibleNavigation } from "../../Components/Admin/navigation";
import "../../../css/admin/dashboard.css";
import "../../../css/admin/role-dashboard.css";

const roleLabels = {
  administracion: "Administración",
  cajero: "Ventas y caja",
  almacen: "Almacén",
  atencion_digital: "Atención digital",
};

const rolePriorities = {
  administracion: ["/admin/pedidos", "/admin/tienda/operaciones", "/admin/clientes", "/admin/products"],
  cajero: ["/admin/pos", "/admin/pedidos", "/admin/clientes", "/admin/products"],
  almacen: ["/admin/inventario", "/admin/inventario/movimientos", "/admin/products", "/admin/pedidos"],
  atencion_digital: ["/admin/inbox", "/admin/clientes", "/admin/pedidos", "/admin/promociones"],
};

const descriptions = {
  "/admin/pos": "Registra ventas y atiende en el punto de venta.",
  "/admin/pedidos": "Consulta el estado y detalle de los pedidos web.",
  "/admin/tienda/operaciones": "Revisa las tareas de la tienda online.",
  "/admin/products": "Consulta el catálogo de productos.",
  "/admin/inventario": "Consulta y gestiona las existencias.",
  "/admin/inventario/movimientos": "Revisa los movimientos de inventario.",
  "/admin/clientes": "Consulta la información de tus clientes.",
  "/admin/inbox": "Atiende conversaciones en la bandeja omnicanal.",
  "/admin/promociones": "Consulta y gestiona promociones.",
  "/admin/cupones": "Consulta y gestiona cupones.",
  "/admin/manuales": "Encuentra guías para usar el sistema.",
};

function ModuleCard({ item, number }) {
  const Icon = item.icon;
  return (
    <Link className="overview-module" href={item.href}>
      <div className="overview-module-top">
        <span className="overview-module-icon"><Icon size={21} strokeWidth={1.8} aria-hidden="true" /></span>
        <span className="overview-module-number">{String(number).padStart(2, "0")}</span>
      </div>
      <div className="overview-module-copy">
        <h3>{item.label}</h3>
        <p>{descriptions[item.href] || "Abre esta sección de tu espacio de trabajo."}</p>
      </div>
      <ArrowRight className="overview-module-arrow" size={16} aria-hidden="true" />
    </Link>
  );
}

export default function RestrictedDashboard() {
  const { auth, featureFlags } = usePage().props;
  const user = auth?.user;
  const roles = (user?.roles || []).filter((role) => role.nombre !== "cliente");
  const groups = visibleNavigation(user, featureFlags)
    .map((group) => ({ ...group, items: group.items.filter((item) => item.href !== "/admin") }))
    .filter((group) => group.items.length);
  const items = groups.flatMap((group) => group.items);
  const itemsByPath = new Map(items.map((item) => [item.href, item]));
  const preferredPaths = [...new Set(roles.flatMap((role) => rolePriorities[role.nombre] || []))];
  const featured = preferredPaths.map((path) => itemsByPath.get(path)).filter(Boolean).slice(0, 4);
  if (!featured.length) featured.push(...items.filter((item) => item.href !== "/admin/manuales").slice(0, 4));
  const featuredPaths = new Set(featured.map((item) => item.href));
  const remainingGroups = groups
    .map((group) => ({ ...group, items: group.items.filter((item) => !featuredPaths.has(item.href)) }))
    .filter((group) => group.items.length);
  const displayRoles = roles.map((role) => roleLabels[role.nombre] || role.descripcion || role.nombre);

  return (
    <AdminLayout>
      <Head title="Centro de operaciones" />
      <div className="overview role-overview">
        <header className="overview-heading">
          <div>
            <span className="overview-eyebrow">INVERSIONES KIMORA · PANEL DE CONTROL</span>
            <h1>Centro de operaciones</h1>
            <p>Hola{user?.nombres ? `, ${user.nombres}` : ""}. Encuentra aquí las herramientas de tu trabajo.</p>
          </div>
          {featured[0] && (
            <div className="overview-heading-actions">
              <Link className="workspace-button is-primary" href={featured[0].href}>
                Ir a {featured[0].label} <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          )}
        </header>

        <div className="role-overview-context">
          <span className="role-overview-context-icon"><ShieldCheck size={19} aria-hidden="true" /></span>
          <div>
            <span className="role-overview-context-label">TU ESPACIO DE TRABAJO</span>
            <p>{displayRoles.length ? displayRoles.join(" · ") : "Equipo Kimora"}</p>
          </div>
          <span className="role-overview-context-count">{items.length} {items.length === 1 ? "acceso disponible" : "accesos disponibles"}</span>
        </div>

        {featured.length > 0 && (
          <section className="overview-modules" aria-labelledby="role-featured-title">
            <div className="overview-section-heading">
              <div>
                <span className="overview-section-kicker"><LayoutGrid size={14} aria-hidden="true" /> ÁREAS DE TRABAJO</span>
                <h2 id="role-featured-title">Funciones principales</h2>
                <p>Accede rápidamente a las herramientas de tu área.</p>
              </div>
            </div>
            <div className="overview-module-grid">
              {featured.map((item, index) => <ModuleCard key={item.href} item={item} number={index + 1} />)}
            </div>
          </section>
        )}

        {remainingGroups.map((group) => (
          <section className="overview-modules role-overview-group" key={group.label} aria-label={group.label}>
            <div className="overview-section-heading">
              <div>
                <h2>{group.label}</h2>
                <p>Más herramientas disponibles para tu trabajo.</p>
              </div>
              <span className="overview-module-count">{group.items.length} {group.items.length === 1 ? "acceso" : "accesos"}</span>
            </div>
            <div className="overview-module-grid">
              {group.items.map((item, index) => <ModuleCard key={item.href} item={item} number={index + 1} />)}
            </div>
          </section>
        ))}

        {!items.length && <div className="role-overview-empty">No tienes accesos disponibles en este momento. Contacta al responsable del sistema.</div>}
      </div>
    </AdminLayout>
  );
}

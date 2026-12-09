import { useCallback, useEffect, useRef, useState } from "react";
import { Link, router, usePage } from "@inertiajs/react";
import axios from "axios";
import {
  Bell,
  CheckCheck,
  ChevronRight,
  ExternalLink,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from "lucide-react";
import {
  activeItem,
  visibleNavigation,
} from "../Components/Admin/navigation";
import PanelCommandPalette from "../Components/Admin/PanelCommandPalette";
import useDialog from "../Components/Admin/useDialog";
import "../../css/admin/admin.css";
import "../../css/admin/workspace.css";
import "../../css/admin/macos-glass.css";
import "../../css/admin/panel-refined.css";

const readPreference = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

const writePreference = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

export default function AdminLayout({
  children,
  title,
  headerActions,
  section,
}) {
  const { url, props } = usePage();
  const user = props.auth?.user;
  const groups = visibleNavigation(user, props.featureFlags);
  const current = groups
    .flatMap((group) =>
      group.items.map((item) => ({ ...item, group: group.label })),
    )
    .filter((item) => activeItem(item, url))
    .sort((a, b) => b.href.length - a.href.length)[0];

  const [collapsed, setCollapsed] = useState(() =>
    readPreference("novape.panel.collapsed", false),
  );
  const [mobile, setMobile] = useState(false);
  const [palette, setPalette] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState("");
  const [reading, setReading] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const [dismissed, setDismissed] = useState(null);

  const mobileDialog = useRef(null);
  const notificationPanel = useRef(null);

  const closeMobile = useCallback(() => setMobile(false), []);
  const closePalette = useCallback(() => setPalette(false), []);
  useDialog(mobile, mobileDialog, closeMobile);

  const unread = notifications.filter((n) => !n.read).length;

  const refreshNotifications = useCallback(async () => {
    try {
      const { data } = await axios.get("/admin/notificaciones");
      setNotifications(Array.isArray(data) ? data : []);
      setNotificationError("");
    } catch {
      setNotificationError("No se pudieron cargar las notificaciones.");
    }
  }, []);

  useEffect(() => {
    refreshNotifications();
    const timer = setInterval(() => {
      if (!document.hidden) refreshNotifications();
    }, 60000);
    return () => clearInterval(timer);
  }, [refreshNotifications]);

  useEffect(() => {
    setMobile(false);
    setShowNotifications(false);
    setDismissed(null);
  }, [url, props.flash?.success, props.flash?.error]);

  useEffect(() => {
    writePreference("novape.panel.collapsed", collapsed);
  }, [collapsed]);

  useEffect(() => {
    // Panel solo en modo claro: limpia cualquier preferencia oscura previa.
    try {
      localStorage.removeItem("kimora.panel.theme");
    } catch {}
    document.documentElement.removeAttribute("data-theme");
  }, []);

  useEffect(() => {
    const start = router.on("start", () => setNavigating(true));
    const finish = router.on("finish", () => setNavigating(false));
    return () => {
      start();
      finish();
    };
  }, []);

  useEffect(() => {
    const keyboard = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette((p) => !p);
      }
      if (event.key === "Escape") setShowNotifications(false);
    };
    const outside = (event) => {
      if (
        notificationPanel.current &&
        !notificationPanel.current.contains(event.target)
      ) {
        setShowNotifications(false);
      }
    };
    document.addEventListener("keydown", keyboard);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", keyboard);
      document.removeEventListener("pointerdown", outside);
    };
  }, []);

  const read = async (notification = null) => {
    setReading(true);
    setNotificationError("");
    try {
      await axios.post(
        notification
          ? `/admin/notificaciones/${notification.id}/read`
          : "/admin/notificaciones/read-all",
      );
      setNotifications((items) =>
        items.map((item) =>
          !notification || item.id === notification.id
            ? { ...item, read: true }
            : item,
        ),
      );
      if (notification?.link?.startsWith("/admin")) {
        setShowNotifications(false);
        router.visit(notification.link);
      }
    } catch {
      setNotificationError("No se pudo marcar como leída. Intenta de nuevo.");
    } finally {
      setReading(false);
    }
  };

  const initials =
    `${user?.nombres?.charAt(0) || "K"}${user?.apellidos?.charAt(0) || ""}`.toUpperCase();
  const roleLabel =
    user?.roles?.map((role) => role.nombre).join(" · ") || "Equipo KIMORA";
  const flash = props.flash?.error || props.flash?.success;
  const homeHref = "/admin";

  return (
    <div
      className={`admin-layout panel-shell ${collapsed ? "is-collapsed" : ""} ${mobile ? "mobile-open" : ""} ${section === "workspace" ? "panel-crm" : ""}`}
    >
      <a href="#panel-content" className="panel-skip">
        Ir al contenido
      </a>

      {mobile && (
        <button
          className="panel-sidebar-backdrop"
          aria-label="Cerrar navegación"
          onClick={closeMobile}
        />
      )}

      {/* Executive #004797 Sidebar */}
      <aside
        className="admin-sidebar panel-sidebar"
        ref={mobileDialog}
        role={mobile ? "dialog" : undefined}
        aria-modal={mobile || undefined}
        aria-label="Navegación principal"
      >
        <div className="panel-brand">
          <Link
            href={homeHref}
            aria-label="Inicio del panel KIMORA"
            className="panel-brand-link"
          >
            {/* Full white wordmark when expanded (or on mobile drawer) */}
            <img
              src="/images/logo-kimora-blanco.svg"
              alt="KIMORA Ferretería"
              className="panel-brand-logo panel-brand-logo--full"
            />
            {/* Crisp compact monogram badge when sidebar is collapsed on desktop */}
            <span className="panel-brand-monogram" aria-hidden="true">
              <img src="/favicon.png?v=3" alt="" />
            </span>
          </Link>

          <button
            type="button"
            onClick={closeMobile}
            className="panel-mobile-close panel-icon-button"
            aria-label="Cerrar navegación"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="panel-navigation" aria-label="Módulos del panel">
          {groups.map((group) => (
            <section className="panel-nav-group" key={group.label}>
              <div className="panel-nav-section-label">{group.label}</div>
              <div className="panel-nav-list">
                {group.items.map((item) => {
                  const isActive = activeItem(item, url);
                  return (
                    <Link
                      href={item.href}
                      key={item.href}
                      title={collapsed ? item.label : undefined}
                      aria-current={isActive ? "page" : undefined}
                      className={`panel-nav-link ${isActive ? "active" : ""}`}
                    >
                      <item.icon size={17} strokeWidth={isActive ? 2 : 1.75} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </nav>

        <footer className="panel-sidebar-footer">
          <div className="panel-profile">
            <span className="panel-avatar">{initials}</span>
            <span className="panel-profile-text">
              <strong>{user?.nombres || "Mi cuenta"}</strong>
              <small>{roleLabel}</small>
            </span>
            <Link
              href="/admin/logout"
              method="post"
              as="button"
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="panel-icon-button panel-logout-btn"
            >
              <LogOut size={15.5} strokeWidth={1.85} />
            </Link>
          </div>
        </footer>
      </aside>

      {/* Main Workspace */}
      <main className="admin-main panel-main">
        <header className="admin-topbar panel-topbar">
          <div className="panel-topbar-left">
            <button
              type="button"
              className="panel-icon-button panel-desktop-menu"
              title={collapsed ? "Expandir barra lateral" : "Contraer barra lateral"}
              aria-label={
                collapsed ? "Expandir navegación" : "Contraer navegación"
              }
              onClick={() => setCollapsed((c) => !c)}
            >
              {collapsed ? (
                <PanelLeftOpen size={17.5} strokeWidth={1.8} />
              ) : (
                <PanelLeftClose size={17.5} strokeWidth={1.8} />
              )}
            </button>

            <button
              type="button"
              className="panel-icon-button panel-mobile-menu"
              aria-label="Abrir navegación"
              aria-expanded={mobile}
              onClick={() => setMobile(true)}
            >
              <Menu size={19} />
            </button>

            <nav className="panel-breadcrumb" aria-label="Ubicación">
              <span>{current?.group || "Panel KIMORA"}</span>
              <ChevronRight size={13} />
              <strong>{title || current?.label || "Panel de control"}</strong>
            </nav>
          </div>

          <div className="panel-topbar-actions">
            <button
              type="button"
              className="panel-search-trigger"
              onClick={() => setPalette(true)}
              aria-label="Buscar en el panel (Ctrl+K)"
            >
              <Search size={14} strokeWidth={1.85} />
              <span>Buscar en el panel…</span>
              <kbd>⌘K</kbd>
            </button>

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="mac-topbar-store-link"
              title="Abrir tienda pública en una pestaña nueva"
            >
              <span>Ver tienda</span>
              <ExternalLink size={13} strokeWidth={1.85} />
            </a>

            <div className="panel-notification-anchor" ref={notificationPanel}>
              <button
                type="button"
                className="panel-icon-button"
                onClick={() => {
                  setShowNotifications((show) => !show);
                  refreshNotifications();
                }}
                aria-label={`Notificaciones${unread ? `: ${unread} sin leer` : ""}`}
                aria-expanded={showNotifications}
              >
                <Bell size={17.5} strokeWidth={1.8} />
                {unread > 0 && <span className="panel-notification-dot" />}
              </button>

              {showNotifications && (
                <section
                  className="panel-notifications"
                  aria-label="Notificaciones"
                >
                  <header>
                    <div>
                      <strong>Notificaciones</strong>
                      <small>
                        {unread ? `${unread} sin leer` : "Estás al día"}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="panel-icon-button"
                      title="Marcar todas como leídas"
                      aria-label="Marcar todas como leídas"
                      disabled={!unread || reading}
                      onClick={() => read()}
                    >
                      <CheckCheck size={16.5} />
                    </button>
                    <button
                      type="button"
                      className="panel-icon-button"
                      aria-label="Cerrar notificaciones"
                      onClick={() => setShowNotifications(false)}
                    >
                      <X size={16} />
                    </button>
                  </header>

                  {notificationError && (
                    <div className="panel-inline-error" role="alert">
                      {notificationError}
                      <button type="button" onClick={refreshNotifications}>
                        Reintentar
                      </button>
                    </div>
                  )}

                  <div className="panel-notification-list">
                    {!notifications.length && !notificationError ? (
                      <div className="panel-empty">
                        <Bell size={22} />
                        <strong>Sin notificaciones</strong>
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          type="button"
                          key={n.id}
                          disabled={reading}
                          className={`panel-notification ${n.read ? "" : "is-unread"}`}
                          onClick={() => read(n)}
                        >
                          <span className="panel-notification-symbol">
                            <Bell size={15} />
                          </span>
                          <span>
                            <strong>{n.title}</strong>
                            {n.body && <span>{n.body}</span>}
                            <small>{n.time}</small>
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </section>
              )}
            </div>
          </div>
        </header>

        {navigating && (
          <div
            className="panel-route-progress"
            role="progressbar"
            aria-label="Cargando página"
          />
        )}

        <div
          className="admin-content panel-content"
          id="panel-content"
          tabIndex={-1}
        >
          {flash && dismissed !== flash && (
            <div
              className={`panel-flash ${props.flash?.error ? "is-error" : "is-success"}`}
              role={props.flash?.error ? "alert" : "status"}
            >
              <span>{flash}</span>
              <button
                type="button"
                className="panel-icon-button"
                aria-label="Cerrar aviso"
                onClick={() => setDismissed(flash)}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {headerActions && (
            <div className="panel-page-actions">{headerActions}</div>
          )}

          {children}
        </div>
      </main>

      <PanelCommandPalette
        open={palette}
        close={closePalette}
        user={user}
        featureFlags={props.featureFlags}
      />
    </div>
  );
}

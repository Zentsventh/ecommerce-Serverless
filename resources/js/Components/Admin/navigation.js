import {
  BarChart3,
  House,
  ShoppingBag,
  Monitor,
  Users,
  Inbox,
  Package,
  Boxes,
  Shield,
  BookOpen,
  UserCog,
  CreditCard,
} from "lucide-react";

export const navigation = [
  {
    label: "Panel",
    items: [{ href: "/admin", label: "Inicio", icon: House, exact: true }],
  },
  {
    label: "Ventas",
    items: [
      { href: "/admin/analiticas", label: "Analíticas", icon: BarChart3, permission: "ver_analiticas" },
      { href: "/admin/pos", label: "Punto de venta", icon: Monitor, permission: "pos.vender" },
      { href: "/admin/pedidos", label: "Pedidos web", icon: ShoppingBag, permission: "ver_pedidos" },
      { href: "/admin/pagos", label: "Pagos", icon: CreditCard, permission: "ver_analiticas" },
    ],
  },
  {
    label: "Catálogo",
    items: [
      { href: "/admin/products", label: "Productos", icon: Package, permission: "ver_productos" },
      { href: "/admin/inventario", label: "Inventario", icon: Boxes, permission: "inventario.gestionar" },
    ],
  },
  {
    label: "Clientes y atención",
    items: [
      { href: "/admin/clientes", label: "Clientes", icon: Users, permission: "ver_usuarios" },
      { href: "/admin/inbox", label: "Bandeja", icon: Inbox, permission: "gestionar_omnichannel" },
    ],
  },
  {
    label: "Administración",
    items: [
      { href: "/admin/trabajadores", label: "Trabajadores", icon: UserCog, permission: "trabajadores.ver" },
      { href: "/admin/roles", label: "Roles y permisos", icon: Shield, adminOnly: true },
      { href: "/admin/manuales", label: "Manuales", icon: BookOpen },
    ],
  },
];

export const canAccess = (user, permission) =>
  !permission || user?.roles?.some((role) => role.nombre === "admin") || user?.permisos?.includes(permission);

export const visibleNavigation = (user) =>
  navigation
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          canAccess(user, item.permission) &&
          (!item.adminOnly || user?.roles?.some((role) => role.nombre === "admin")),
      ),
    }))
    .filter((group) => group.items.length);

export const activeItem = (item, url) =>
  item.exact
    ? url.split("?")[0] === item.href
    : url.split("?")[0] === item.href || url.split("?")[0].startsWith(`${item.href}/`);

import {
  LayoutDashboard,
  BarChart3,
  ShoppingBag,
  Monitor,
  Users,
  Inbox,
  Package,
  Tags,
  Boxes,
  MapPin,
  Ticket,
  Image,
  MessagesSquare,
  ArrowLeftRight,
  BookOpen,
  UserCog,
  Shield,
  Settings2,
  CreditCard,
  History,
  FileText,
} from "lucide-react";

export const navigation = [
  {
    label: "Resumen",
    items: [
      {
        href: "/admin",
        label: "Centro de operaciones",
        icon: LayoutDashboard,
        permission: "ver_dashboard",
        exact: true,
      },
      {
        href: "/admin/analiticas",
        label: "Reportes y analíticas",
        icon: BarChart3,
        permission: "ver_analiticas",
      },
    ],
  },
  {
    label: "Catálogo",
    items: [
      {
        href: "/admin/products",
        label: "Productos",
        icon: Package,
        permission: "ver_productos",
      },
      {
        href: "/admin/categorias",
        label: "Categorías",
        icon: Tags,
        permission: "gestionar_categorias",
      },
      {
        href: "/admin/marcas",
        label: "Marcas",
        icon: Tags,
        permission: "gestionar_marcas",
      },
      {
        href: "/admin/reviews",
        label: "Reseñas",
        icon: MessagesSquare,
        permission: "ver_productos",
      },
    ],
  },
  {
    label: "Inventario",
    items: [
      {
        href: "/admin/inventario",
        label: "Inventario central",
        icon: Boxes,
        permission: "inventario.gestionar",
      },
      {
        href: "/admin/inventario/movimientos",
        label: "Kardex",
        icon: ArrowLeftRight,
        permission: "inventario.gestionar",
      },
    ],
  },
  {
    label: "Ventas y pedidos",
    items: [
      {
        href: "/admin/pos",
        label: "Punto de venta",
        icon: Monitor,
        permission: "pos.vender",
      },
      {
        href: "/admin/pedidos",
        label: "Pedidos web",
        icon: ShoppingBag,
        permission: "ver_pedidos",
      },
      {
        href: "/admin/tienda/operaciones",
        label: "Operación de tienda",
        icon: ShoppingBag,
        permission: "editar_pedido",
      },
      {
        href: "/admin/zonas",
        label: "Zonas de envío",
        icon: MapPin,
        permission: "gestionar_ajustes",
      },
      {
        href: "/admin/metodos-pago",
        label: "Métodos de pago",
        icon: CreditCard,
        permission: "gestionar_ajustes",
      },
    ],
  },
  {
    label: "Clientes y atención",
    items: [
      {
        href: "/admin/clientes",
        label: "Clientes",
        icon: Users,
        permission: "ver_usuarios",
      },
      {
        href: "/admin/inbox",
        label: "Bandeja omnicanal",
        icon: Inbox,
        permission: "gestionar_omnichannel",
      },
      {
        href: "/admin/chatbot/conocimiento",
        label: "Conocimiento del chatbot",
        icon: BookOpen,
        permission: "gestionar_ajustes",
      },
    ],
  },
  {
    label: "Promociones",
    items: [
      {
        href: "/admin/promociones",
        label: "Promociones",
        icon: Ticket,
        permission: "gestionar_cupones",
      },
      {
        href: "/admin/cupones",
        label: "Cupones",
        icon: Ticket,
        permission: "gestionar_cupones",
      },
      {
        href: "/admin/banners",
        label: "Banners de la tienda",
        icon: Image,
        permission: "gestionar_ajustes",
      },
    ],
  },
  {
    label: "Administración",
    items: [
      {
        href: "/admin/trabajadores",
        label: "Trabajadores",
        icon: UserCog,
        permission: "trabajadores.ver",
      },
      {
        href: "/admin/roles",
        label: "Roles y permisos",
        icon: Shield,
        adminOnly: true,
      },
      {
        href: "/admin/manuales",
        label: "Manuales",
        icon: BookOpen,
      },
      {
        href: "/admin/pages",
        label: "Páginas (CMS)",
        icon: FileText,
        permission: "gestionar_ajustes",
        feature: "cms_pages",
      },
      {
        href: "/admin/tienda/configuracion",
        label: "Información comercial",
        icon: Settings2,
        permission: "gestionar_ajustes",
      },
      {
        href: "/admin/ajustes",
        label: "Ajustes de la tienda",
        icon: Settings2,
        permission: "gestionar_ajustes",
      },
      {
        href: "/admin/audit-logs",
        label: "Registro de auditoría",
        icon: History,
        permission: "gestionar_ajustes",
      },
      {
        href: "/admin/feature-flags",
        label: "Funcionalidades",
        icon: Settings2,
        permission: "gestionar_ajustes",
        adminOnly: true,
      },
    ],
  },
];

export const canAccess = (user, permission) =>
  !permission ||
  user?.roles?.some((role) => role.nombre === "admin") ||
  user?.permisos?.includes(permission);

export const visibleNavigation = (user, featureFlags = {}) =>
  navigation
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          canAccess(user, item.permission) &&
          (!item.adminOnly ||
            user?.roles?.some((role) => role.nombre === "admin")) &&
          (!item.feature || featureFlags[item.feature] === true),
      ),
    }))
    .filter((group) => group.items.length);

export const activeItem = (item, url) =>
  item.exact
    ? url.split("?")[0] === item.href
    : url.split("?")[0] === item.href ||
      url.split("?")[0].startsWith(`${item.href}/`);

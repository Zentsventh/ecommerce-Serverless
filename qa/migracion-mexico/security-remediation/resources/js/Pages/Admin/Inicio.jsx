import React from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, Boxes, ChartNoAxesCombined, ClipboardList, Monitor, Package, PackageX, ShoppingBag, Truck, Users } from 'lucide-react';
import AdminLayout from '../../Layouts/AdminLayout';
import { canAccess } from '../../Components/Admin/navigation';
import '../../../css/admin/operational-home.css';

export default function Inicio({ summary = {} }) {
    const user = usePage().props.auth?.user;
    const cards = [
        { key: 'pendientes', title: 'Pendientes', caption: 'Pedidos web en estado pendiente', href: '/admin/pedidos?estado=pendiente', icon: ShoppingBag, tone: 'blue' },
        { key: 'pagados', title: 'Pagados', caption: 'Pedidos web por procesar', href: '/admin/pedidos?estado=pagado', icon: ClipboardList, tone: 'blue' },
        { key: 'preparacion', title: 'En preparación', caption: 'Pedidos web en proceso', href: '/admin/pedidos?estado=procesando', icon: Truck, tone: 'blue' },
        { key: 'stock_bajo', title: 'Stock bajo', caption: 'Disponible bajo el mínimo o stock de seguridad', href: '/admin/products?estado=stock_bajo', icon: Boxes, tone: 'warning' },
        { key: 'agotados', title: 'Agotados', caption: 'Productos sin stock disponible', href: '/admin/products?estado=agotados', icon: PackageX, tone: 'danger' },
    ].filter((card) => Object.prototype.hasOwnProperty.call(summary, card.key));
    const shortcuts = [
        { label: 'Nueva venta', description: 'Abrir punto de venta', href: '/admin/pos', permission: 'pos.vender', icon: Monitor },
        { label: 'Pedidos', description: 'Revisar y dar seguimiento', href: '/admin/pedidos', permission: 'ver_pedidos', icon: ShoppingBag },
        { label: 'Inventario', description: 'Consultar movimientos', href: '/admin/inventario', permission: 'inventario.gestionar', icon: Boxes },
        { label: 'Productos', description: 'Administrar catálogo', href: '/admin/products', permission: 'ver_productos', icon: Package },
        { label: 'Clientes', description: 'Consultar directorio', href: '/admin/clientes', permission: 'ver_usuarios', icon: Users },
        { label: 'Analíticas', description: 'Ver informes y tendencias', href: '/admin/analiticas', permission: 'ver_analiticas', icon: ChartNoAxesCombined },
    ].filter((item) => canAccess(user, item.permission));

    return (
        <AdminLayout title="Inicio">
            <Head title="Inicio" />
            <div className="operations-home">
                <header className="operations-heading">
                    <div><span className="operations-eyebrow">PANEL DE CONTROL</span><h1>Tu operación, de un vistazo</h1><p>Revisa lo pendiente y continúa con tu trabajo.</p></div>
                </header>
                {cards.length > 0 && <section aria-labelledby="operations-attention">
                    <div className="operations-section-head"><div><h2 id="operations-attention">Seguimiento</h2><p>Estado actual · todos los registros</p></div></div>
                    <div className="operations-metrics">
                        {cards.map(({ key, title, caption, href, icon: Icon, tone }) => <Link key={key} href={href} className={`operations-metric operations-metric--${tone}`}>
                            <span className="operations-metric-top"><span className="operations-icon"><Icon size={20} strokeWidth={1.8} /></span><ArrowRight size={16} className="operations-arrow" /></span>
                            <span className="operations-metric-label">{title}</span>
                            <strong>{Number(summary[key]).toLocaleString('es-PE')}</strong>
                            <span className="operations-caption">{caption}</span>
                        </Link>)}
                    </div>
                </section>}
                <section aria-labelledby="operations-shortcuts">
                    <div className="operations-section-head"><div><h2 id="operations-shortcuts">Accesos rápidos</h2><p>Continúa con una tarea</p></div></div>
                    {shortcuts.length > 0 ? <div className="operations-shortcuts">
                        {shortcuts.map(({ label, description, href, icon: Icon }) => <Link key={href} href={href} className="operations-shortcut">
                            <span className="operations-shortcut-icon"><Icon size={19} strokeWidth={1.8} /></span>
                            <span className="operations-shortcut-text"><strong>{label}</strong><small>{description}</small></span><ArrowRight size={16} className="operations-arrow" />
                        </Link>)}
                    </div> : <p className="operations-empty">Usa el menú para abrir tus módulos disponibles.</p>}
                </section>
            </div>
        </AdminLayout>
    );
}

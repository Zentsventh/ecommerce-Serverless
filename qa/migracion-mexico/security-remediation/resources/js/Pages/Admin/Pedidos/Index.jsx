import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Head, Link, usePage, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { canAccess } from '../../../Components/Admin/navigation';
import '../../../../css/admin/products-catalog.css';
import {
    ArrowUpRight,
    Calendar,
    Check,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CircleCheck,
    Clock,
    Copy,
    Download,
    Eye,
    Home,
    LayoutGrid,
    List,
    Maximize2,
    Monitor,
    MoreHorizontal,
    RotateCcw,
    Search,
    ShoppingBag,
    User,
    X,
    XCircle,
} from 'lucide-react';

const fmt = (value) =>
    Number(value || 0).toLocaleString('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

const getOrderState = (rawEstado) => {
    const key = String(rawEstado || '').toLowerCase();
    switch (key) {
        case 'completado':
            return { label: 'Completado', pill: 'is-active', emblem: 'is-green', badge: 'green', macTone: 'ok' };
        case 'pagado':
            return { label: 'Pagado', pill: 'is-active', emblem: 'is-green', badge: 'green', macTone: 'ok' };
        case 'enviado':
            return { label: 'Enviado', pill: 'is-blue', emblem: '', badge: 'blue', macTone: 'ok' };
        case 'procesando':
            return { label: 'En preparación', pill: 'is-amber', emblem: 'is-amber', badge: 'amber', macTone: 'warn' };
        case 'pendiente':
            return { label: 'Pendiente', pill: 'is-amber', emblem: 'is-amber', badge: 'amber', macTone: 'warn' };
        case 'cancelado':
            return { label: 'Cancelado', pill: 'is-red', emblem: 'is-red', badge: 'red', macTone: 'danger' };
        default:
            return { label: rawEstado || 'Sin estado', pill: '', emblem: '', badge: 'neutral', macTone: 'neutral' };
    }
};

const formatDateShort = (value) => {
    if (!value) return '—';
    return new Date(value).toLocaleDateString('es-PE', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

const formatDateTime = (value) => {
    if (!value) return '—';
    return new Date(value).toLocaleDateString('es-PE', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
};

function OrderQuickLookModal({ pedido, onClose }) {
    useEffect(() => {
        if (!pedido) return;
        const onKey = (e) => {
            if (e.key === 'Escape' || e.key === ' ') {
                e.preventDefault();
                onClose();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [pedido, onClose]);

    if (!pedido || typeof document === 'undefined') return null;

    const st = getOrderState(pedido.estado);
    const customerName = pedido.usuario
        ? `${pedido.usuario.nombres || ''} ${pedido.usuario.apellidos || ''}`.trim()
        : 'Compra como invitado';

    return createPortal(
        <div
            className="mac-modal-backdrop"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                className="mac-quicklook"
                style={{ maxWidth: 520 }}
                role="dialog"
                aria-modal="true"
                aria-label={`Resumen del pedido ${pedido.codigo}`}
            >
                <header className="mac-quicklook-bar">
                    <div className="mac-window-dots">
                        <button
                            type="button"
                            className="mac-window-dot mac-window-dot--close"
                            onClick={onClose}
                            aria-label="Cerrar"
                        />
                        <span className="mac-window-dot mac-window-dot--inert" aria-hidden="true" />
                        <span className="mac-window-dot mac-window-dot--inert" aria-hidden="true" />
                    </div>
                    <span className="mac-quicklook-title">{pedido.codigo}</span>
                    <button type="button" className="mac-icon-action" onClick={onClose} aria-label="Cerrar">
                        <X size={15} />
                    </button>
                </header>

                <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                        <div>
                            <span style={{ fontSize: 11.5, color: 'var(--mac-text-tertiary)', display: 'block', marginBottom: 3 }}>
                                Orden web #{pedido.id}
                            </span>
                            <h2 className="mac-quicklook-heading" style={{ fontFamily: 'var(--mac-mono)' }}>
                                {pedido.codigo}
                            </h2>
                        </div>
                        <span className={`catalog-product-state ${st.pill}`}>
                            <span aria-hidden="true" />
                            {st.label}
                        </span>
                    </div>

                    <div className="mac-quicklook-grid">
                        <div className="mac-kv">
                            <span className="mac-kv-label">Importe total</span>
                            <span className="mac-kv-value">S/ {fmt(pedido.total)}</span>
                        </div>
                        <div className="mac-kv">
                            <span className="mac-kv-label">Fecha de registro</span>
                            <span className="mac-kv-value">{formatDateTime(pedido.created_at)}</span>
                        </div>
                        <div className="mac-kv">
                            <span className="mac-kv-label">Cliente</span>
                            <span className="mac-kv-value">{customerName}</span>
                        </div>
                        <div className="mac-kv">
                            <span className="mac-kv-label">Correo</span>
                            <span className="mac-kv-value">{pedido.usuario?.email || 'Sin cuenta vinculada'}</span>
                        </div>
                    </div>
                </div>

                <footer className="mac-quicklook-footer">
                    <span style={{ fontSize: 11.5, color: 'var(--mac-text-tertiary)' }}>
                        ID #{pedido.id}
                    </span>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button type="button" className="mac-btn" onClick={onClose}>
                            Cerrar
                        </button>
                        <Link
                            href={`/admin/pedidos/${pedido.id}`}
                            className="mac-btn mac-btn--primary"
                            onClick={onClose}
                        >
                            <ArrowUpRight size={14} />
                            Gestionar pedido
                        </Link>
                    </div>
                </footer>
            </div>
        </div>,
        document.body
    );
}

export default function Index() {
    const { pedidos, filtros = {}, statusCounts = {}, auth } = usePage().props;
    const user = auth?.user;
    const canPos = canAccess(user, 'pos.vender');
    const rows = pedidos?.data || [];

    const [search, setSearch] = useState(filtros?.search || '');
    const [estado, setEstado] = useState(filtros?.estado || '');
    const [dateStart, setDateStart] = useState(filtros?.date_start || '');
    const [dateEnd, setDateEnd] = useState(filtros?.date_end || '');
    const [sort, setSort] = useState(filtros?.sort || 'desc');
    const [perPage, setPerPage] = useState(String(filtros?.per_page || pedidos?.per_page || 20));
    const [view, setView] = useState(() => {
        try {
            return localStorage.getItem('kimora.orders.view') || 'grid';
        } catch {
            return 'grid';
        }
    });

    const [selectedId, setSelectedId] = useState(null);
    const [copiedId, setCopiedId] = useState(null);
    const [quickLookOrder, setQuickLookOrder] = useState(null);
    const [contextMenu, setContextMenu] = useState(null);

    const searchInputRef = useRef(null);
    const menuRef = useRef(null);
    const skipFirst = useRef(true);

    useEffect(() => {
        try {
            localStorage.setItem('kimora.orders.view', view);
        } catch {}
    }, [view]);

    const pushQuery = useCallback((next, replace = false) => {
        const clean = Object.fromEntries(
            Object.entries(next).filter(([, v]) => v !== '' && v !== null && v !== undefined)
        );
        router.get('/admin/pedidos', clean, {
            preserveState: true,
            preserveScroll: true,
            replace,
        });
    }, []);

    useEffect(() => {
        if (skipFirst.current) {
            skipFirst.current = false;
            return;
        }
        if (search === (filtros?.search || '')) return;
        const timer = setTimeout(() => {
            pushQuery(
                { search, estado, date_start: dateStart, date_end: dateEnd, sort, per_page: perPage },
                true
            );
        }, 300);
        return () => clearTimeout(timer);
    }, [search, estado, dateStart, dateEnd, sort, perPage, filtros?.search, pushQuery]);

    const handleStatusChange = (nextEstado) => {
        setEstado(nextEstado);
        pushQuery({
            search,
            estado: nextEstado,
            date_start: dateStart,
            date_end: dateEnd,
            sort,
            per_page: perPage,
        });
    };

    const handleReset = () => {
        setSearch('');
        setEstado('');
        setDateStart('');
        setDateEnd('');
        setSort('desc');
        router.get('/admin/pedidos', { per_page: perPage !== '20' ? perPage : undefined }, { preserveState: true, preserveScroll: true });
    };

    const handleCopyCode = useCallback((pedido, e) => {
        if (e) e.stopPropagation();
        if (!pedido?.codigo || !navigator?.clipboard) return;
        navigator.clipboard.writeText(pedido.codigo);
        setCopiedId(pedido.id);
        setTimeout(() => {
            setCopiedId((cur) => (cur === pedido.id ? null : cur));
        }, 1400);
    }, []);

    const openContextMenu = useCallback((pedido, x, y) => {
        const clampedX = typeof window !== 'undefined' ? Math.min(x, window.innerWidth - 236) : x;
        const clampedY = typeof window !== 'undefined' ? Math.min(y, window.innerHeight - 200) : y;
        setSelectedId(pedido.id);
        setContextMenu({
            pedido,
            x: Math.max(12, clampedX),
            y: Math.max(12, clampedY),
        });
    }, []);

    useEffect(() => {
        if (!contextMenu) return;
        const close = () => setContextMenu(null);
        const onPointerDown = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) close();
        };
        const onKeyDown = (e) => {
            if (e.key === 'Escape') close();
        };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close);
        };
    }, [contextMenu]);

    useEffect(() => {
        const onKeyDown = (e) => {
            const tag = document.activeElement?.tagName;
            const isTyping =
                tag === 'INPUT' ||
                tag === 'TEXTAREA' ||
                tag === 'SELECT' ||
                document.activeElement?.isContentEditable;
            if (isTyping || quickLookOrder || contextMenu) return;

            if (e.key === '/' && !e.metaKey && !e.ctrlKey) {
                e.preventDefault();
                searchInputRef.current?.focus();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [quickLookOrder, contextMenu]);

    const hasActiveFilters = Boolean(search || estado || dateStart || dateEnd || sort !== 'desc');

    const exportParams = new URLSearchParams({ scope: hasActiveFilters ? 'resultados' : 'todo' });
    if (hasActiveFilters) {
        for (const [key, value] of Object.entries({
            search,
            estado,
            date_start: dateStart,
            date_end: dateEnd,
        })) {
            if (value) exportParams.set(key, value);
        }
    }

    const parsePageLabel = (raw) => {
        const str = String(raw || '');
        if (/previous|anterior|&laquo;/i.test(str)) return { type: 'prev' };
        if (/next|siguiente|&raquo;/i.test(str)) return { type: 'next' };
        return { type: 'text', text: str.replace(/&laquo;|&raquo;/g, '').trim() };
    };

    const metricCards = [
        {
            id: '',
            label: 'Total de pedidos',
            value: statusCounts.todos ?? pedidos?.total ?? rows.length,
            icon: ShoppingBag,
            tone: 'blue',
        },
        {
            id: 'pagado',
            label: 'Pedidos pagados',
            value: statusCounts.pagado ?? 0,
            icon: CircleCheck,
            tone: 'green',
        },
        {
            id: 'pendiente',
            label: 'Pendientes',
            value: statusCounts.pendiente ?? 0,
            icon: Clock,
            tone: 'amber',
        },
        {
            id: 'cancelado',
            label: 'Cancelados',
            value: statusCounts.cancelado ?? 0,
            icon: XCircle,
            tone: 'red',
        },
    ];

    return (
        <AdminLayout title="Pedidos web">
            <Head title="Pedidos web" />

            <div className="mac-products">
                <nav className="catalog-breadcrumbs" aria-label="Ruta de navegación">
                    <Link href="/admin" aria-label="Ventas">
                        <Home size={14} />
                        <span>Ventas</span>
                    </Link>
                    <ChevronRight size={13} aria-hidden="true" />
                    <span aria-current="page">Pedidos web</span>
                </nav>

                <header className="catalog-header">
                    <div className="catalog-heading">
                        <span className="catalog-heading-icon" aria-hidden="true">
                            <ShoppingBag size={25} />
                        </span>
                        <div>
                            <h1>Pedidos web</h1>
                            <p>Gestiona las órdenes en línea, confirmación de pagos y despachos.</p>
                        </div>
                    </div>

                    <div className="mac-toolbar-actions">
                        <a
                            href={`/admin/pedidos/exportar?${exportParams.toString()}`}
                            className="mac-btn"
                            title="Exportar pedidos en CSV"
                        >
                            <Download size={15} /> Exportar
                        </a>
                        {canPos && (
                            <Link href="/admin/pos" className="mac-btn mac-btn--primary">
                                <Monitor size={15} /> Punto de venta
                            </Link>
                        )}
                    </div>
                </header>

                <section className="catalog-metrics" aria-label="Resumen de pedidos">
                    {metricCards.map(({ id, label, value, icon: Icon, tone }) => {
                        const active = (estado || '') === id;
                        return (
                            <button
                                key={id || 'todos'}
                                type="button"
                                className={`catalog-metric catalog-metric--${tone} ${active ? 'is-active' : ''}`}
                                onClick={() => handleStatusChange(active && id !== '' ? '' : id)}
                                aria-pressed={active}
                            >
                                <span className="catalog-metric-icon">
                                    <Icon size={22} strokeWidth={1.9} />
                                </span>
                                <span className="catalog-metric-content">
                                    <span>{label}</span>
                                    <strong>{Number(value || 0).toLocaleString('es-PE')}</strong>
                                </span>
                            </button>
                        );
                    })}
                </section>

                <section className="mac-table-surface mac-catalog" aria-label="Listado de pedidos web">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            pushQuery({ search, estado, date_start: dateStart, date_end: dateEnd, sort, per_page: perPage });
                        }}
                        className="mac-catalog-toolbar"
                        role="search"
                    >
                        <div className="mac-search-field">
                            <span className="mac-search-icon">
                                <Search size={14.5} strokeWidth={1.85} />
                            </span>
                            <input
                                ref={searchInputRef}
                                type="text"
                                className="mac-search-input"
                                placeholder="Buscar por código, DNI/RUC, cliente o correo…"
                                aria-label="Buscar pedidos"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                            {search ? (
                                <button
                                    type="button"
                                    className="mac-search-clear"
                                    onClick={() => {
                                        setSearch('');
                                        pushQuery({ estado, date_start: dateStart, date_end: dateEnd, sort, per_page: perPage });
                                    }}
                                    aria-label="Limpiar búsqueda"
                                >
                                    <X size={13} />
                                </button>
                            ) : (
                                <kbd className="mac-search-shortcut" aria-hidden="true">/</kbd>
                            )}
                        </div>

                        <div className="mac-select-wrap">
                            <select
                                value={estado}
                                onChange={(e) => handleStatusChange(e.target.value)}
                                className="mac-select"
                                aria-label="Filtrar por estado"
                            >
                                <option value="">Todos los estados</option>
                                <option value="pendiente">Pendientes ({statusCounts.pendiente ?? 0})</option>
                                <option value="pagado">Pagados ({statusCounts.pagado ?? 0})</option>
                                <option value="procesando">En preparación ({statusCounts.procesando ?? 0})</option>
                                <option value="enviado">Enviados ({statusCounts.enviado ?? 0})</option>
                                <option value="completado">Completados ({statusCounts.completado ?? 0})</option>
                                <option value="cancelado">Cancelados ({statusCounts.cancelado ?? 0})</option>
                            </select>
                            <span className="mac-select-chevron">
                                <ChevronDown size={13.5} />
                            </span>
                        </div>

                        <input
                            type="date"
                            value={dateStart}
                            onChange={(e) => {
                                setDateStart(e.target.value);
                                pushQuery({ search, estado, date_start: e.target.value, date_end: dateEnd, sort, per_page: perPage });
                            }}
                            className="mac-input"
                            style={{ width: 142, height: 37, fontSize: 12 }}
                            aria-label="Desde fecha"
                            title="Desde fecha"
                        />

                        <input
                            type="date"
                            value={dateEnd}
                            onChange={(e) => {
                                setDateEnd(e.target.value);
                                pushQuery({ search, estado, date_start: dateStart, date_end: e.target.value, sort, per_page: perPage });
                            }}
                            className="mac-input"
                            style={{ width: 142, height: 37, fontSize: 12 }}
                            aria-label="Hasta fecha"
                            title="Hasta fecha"
                        />

                        <div className="mac-select-wrap" style={{ minWidth: 148 }}>
                            <select
                                value={sort}
                                onChange={(e) => {
                                    setSort(e.target.value);
                                    pushQuery({ search, estado, date_start: dateStart, date_end: dateEnd, sort: e.target.value, per_page: perPage });
                                }}
                                className="mac-select"
                                aria-label="Ordenar por fecha"
                            >
                                <option value="desc">Más recientes</option>
                                <option value="asc">Más antiguos</option>
                            </select>
                            <span className="mac-select-chevron">
                                <ChevronDown size={13.5} />
                            </span>
                        </div>

                        {hasActiveFilters && (
                            <button type="button" onClick={handleReset} className="mac-btn mac-btn--ghost">
                                <RotateCcw size={13.5} />
                                <span>Limpiar</span>
                            </button>
                        )}

                        <div className="catalog-view-toggle" role="group" aria-label="Diseño de pedidos">
                            <button
                                type="button"
                                className={view === 'grid' ? 'is-active' : ''}
                                onClick={() => setView('grid')}
                                aria-label="Vista de tarjetas"
                                aria-pressed={view === 'grid'}
                            >
                                <LayoutGrid size={17} />
                            </button>
                            <button
                                type="button"
                                className={view === 'list' ? 'is-active' : ''}
                                onClick={() => setView('list')}
                                aria-label="Vista de lista"
                                aria-pressed={view === 'list'}
                            >
                                <List size={17} />
                            </button>
                        </div>
                    </form>

                    {view === 'grid' &&
                        (rows.length > 0 ? (
                            <div className="catalog-grid catalog-grid--wide">
                                {rows.map((pedido) => {
                                    const st = getOrderState(pedido.estado);
                                    const isMenuOpen = contextMenu?.pedido?.id === pedido.id;
                                    const customerName = pedido.usuario
                                        ? `${pedido.usuario.nombres || ''} ${pedido.usuario.apellidos || ''}`.trim()
                                        : 'Compra como invitado';
                                    const initials = pedido.usuario
                                        ? `${pedido.usuario.nombres?.charAt(0) || ''}${pedido.usuario.apellidos?.charAt(0) || ''}`.toUpperCase() || 'CL'
                                        : 'IN';

                                    return (
                                        <article
                                            key={pedido.id}
                                            className={`catalog-card catalog-card--compact ${isMenuOpen ? 'is-menu-open' : ''}`}
                                            onContextMenu={(e) => {
                                                e.preventDefault();
                                                openContextMenu(pedido, e.clientX, e.clientY);
                                            }}
                                        >
                                            <div className="catalog-card-top">
                                                <button
                                                    type="button"
                                                    className={`catalog-card-emblem ${st.emblem}`}
                                                    style={{ border: 0, cursor: 'pointer' }}
                                                    onClick={() => setQuickLookOrder(pedido)}
                                                    title="Vista rápida"
                                                >
                                                    {initials}
                                                </button>
                                                <span className={`catalog-product-state ${st.pill}`}>
                                                    <span aria-hidden="true" />
                                                    {st.label}
                                                </span>
                                            </div>

                                            <div className="catalog-card-info">
                                                <Link
                                                    href={`/admin/pedidos/${pedido.id}`}
                                                    className="catalog-card-name"
                                                    style={{ fontFamily: 'var(--mac-mono)', fontSize: 13 }}
                                                    title={pedido.codigo}
                                                >
                                                    {pedido.codigo}
                                                </Link>
                                                <span className="catalog-card-sub" title={customerName}>
                                                    {customerName}
                                                </span>
                                                <span className="catalog-card-sku">
                                                    {pedido.usuario?.email || 'Sin cuenta vinculada'}
                                                </span>
                                                <div className="catalog-card-price-row">
                                                    <strong className="catalog-card-price">
                                                        S/ {fmt(pedido.total)}
                                                    </strong>
                                                </div>
                                            </div>

                                            <div className="catalog-card-footer">
                                                <span className={`catalog-stock-pill is-${st.badge}`}>
                                                    <Calendar size={12} /> {formatDateShort(pedido.created_at)}
                                                </span>
                                                <div className="catalog-card-actions">
                                                    <button
                                                        type="button"
                                                        className="mac-icon-action"
                                                        onClick={() => setQuickLookOrder(pedido)}
                                                        aria-label={`Vista rápida de ${pedido.codigo}`}
                                                        title="Vista rápida"
                                                    >
                                                        <Eye size={15} />
                                                    </button>
                                                    <Link
                                                        href={`/admin/pedidos/${pedido.id}`}
                                                        className="mac-icon-action"
                                                        aria-label={`Gestionar ${pedido.codigo}`}
                                                        title="Gestionar pedido"
                                                    >
                                                        <ArrowUpRight size={15} />
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        className={`mac-icon-action ${isMenuOpen ? 'is-active' : ''}`}
                                                        onClick={(e) => {
                                                            const rect = e.currentTarget.getBoundingClientRect();
                                                            openContextMenu(pedido, rect.right - 214, rect.bottom + 6);
                                                        }}
                                                        aria-label={`Más opciones de ${pedido.codigo}`}
                                                        aria-haspopup="menu"
                                                        aria-expanded={isMenuOpen}
                                                    >
                                                        <MoreHorizontal size={16} />
                                                    </button>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="mac-empty-state catalog-empty-state">
                                <span className="mac-empty-icon">
                                    <ShoppingBag size={20} />
                                </span>
                                <h2 className="mac-empty-title">Sin pedidos</h2>
                                <p className="mac-empty-desc">
                                    {hasActiveFilters
                                        ? 'No hay órdenes que coincidan con los filtros actuales.'
                                        : 'Aún no se registran pedidos web.'}
                                </p>
                                {hasActiveFilters && (
                                    <button type="button" onClick={handleReset} className="mac-btn">
                                        <RotateCcw size={14} /> Limpiar filtros
                                    </button>
                                )}
                            </div>
                        ))}

                    {view === 'list' && (
                        <div className="mac-table-scroll">
                            <table className="mac-table">
                                <thead>
                                    <tr>
                                        <th>Código</th>
                                        <th>Cliente</th>
                                        <th>Fecha y hora</th>
                                        <th style={{ textAlign: 'right' }}>Importe total</th>
                                        <th>Estado</th>
                                        <th style={{ textAlign: 'right', width: 108 }} />
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.length > 0 ? (
                                        rows.map((pedido) => {
                                            const st = getOrderState(pedido.estado);
                                            const isSelected = selectedId === pedido.id;
                                            const isMenuOpen = contextMenu?.pedido?.id === pedido.id;
                                            const isCopied = copiedId === pedido.id;

                                            return (
                                                <tr
                                                    key={pedido.id}
                                                    className={`${isSelected ? 'is-selected' : ''} ${
                                                        isMenuOpen ? 'is-menu-open' : ''
                                                    }`}
                                                    onClick={() => setSelectedId(pedido.id)}
                                                    onDoubleClick={() => setQuickLookOrder(pedido)}
                                                    onContextMenu={(e) => {
                                                        e.preventDefault();
                                                        openContextMenu(pedido, e.clientX, e.clientY);
                                                    }}
                                                >
                                                    <td>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                            <Link
                                                                href={`/admin/pedidos/${pedido.id}`}
                                                                className="mac-sku-btn"
                                                                style={{
                                                                    textDecoration: 'none',
                                                                    color: 'var(--mac-accent)',
                                                                    fontWeight: 600,
                                                                }}
                                                            >
                                                                {pedido.codigo}
                                                            </Link>
                                                            <button
                                                                type="button"
                                                                className="mac-icon-action"
                                                                style={{ width: 24, height: 24 }}
                                                                onClick={(e) => handleCopyCode(pedido, e)}
                                                                title="Copiar código"
                                                            >
                                                                {isCopied ? <Check size={12} /> : <Copy size={12} />}
                                                            </button>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        {pedido.usuario ? (
                                                            <div className="mac-product-meta">
                                                                <span style={{ fontWeight: 560, fontSize: 13 }}>
                                                                    {pedido.usuario.nombres} {pedido.usuario.apellidos}
                                                                </span>
                                                                <span className="mac-product-sub">
                                                                    {pedido.usuario.email}
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <div className="mac-product-meta">
                                                                <span style={{ fontWeight: 550, color: 'var(--mac-text-secondary)' }}>
                                                                    Compra como invitado
                                                                </span>
                                                                <span className="mac-product-sub">Sin cuenta vinculada</span>
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td style={{ color: 'var(--mac-text-secondary)', whiteSpace: 'nowrap' }}>
                                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                                            <Calendar size={13} style={{ color: 'var(--mac-text-tertiary)' }} />
                                                            {formatDateTime(pedido.created_at)}
                                                        </span>
                                                    </td>
                                                    <td className="mac-col-num">
                                                        <span className="mac-price-main">S/ {fmt(pedido.total)}</span>
                                                    </td>
                                                    <td>
                                                        <span className={`catalog-product-state ${st.pill}`}>
                                                            <span aria-hidden="true" />
                                                            {st.label}
                                                        </span>
                                                    </td>
                                                    <td style={{ textAlign: 'right' }}>
                                                        <div className="mac-row-actions">
                                                            <button
                                                                type="button"
                                                                className="mac-icon-action"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setQuickLookOrder(pedido);
                                                                }}
                                                                title="Vista rápida"
                                                            >
                                                                <Eye size={14.5} />
                                                            </button>
                                                            <Link
                                                                href={`/admin/pedidos/${pedido.id}`}
                                                                className="mac-icon-action"
                                                                title="Gestionar pedido"
                                                            >
                                                                <ArrowUpRight size={15} />
                                                            </Link>
                                                            <button
                                                                type="button"
                                                                className={`mac-icon-action ${isMenuOpen ? 'is-active' : ''}`}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    const rect = e.currentTarget.getBoundingClientRect();
                                                                    openContextMenu(pedido, rect.right - 214, rect.bottom + 6);
                                                                }}
                                                                title="Más opciones"
                                                            >
                                                                <MoreHorizontal size={15} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td colSpan={6}>
                                                <div className="mac-empty-state">
                                                    <div className="mac-empty-icon">
                                                        <ShoppingBag size={20} />
                                                    </div>
                                                    <h3 className="mac-empty-title">Sin pedidos</h3>
                                                    <p className="mac-empty-desc">
                                                        No se encontraron órdenes con los criterios seleccionados.
                                                    </p>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {(rows.length > 0 || (pedidos?.links && pedidos.links.length > 3)) && (
                        <footer className="mac-table-footer">
                            <span className="mac-pagination-summary">
                                {pedidos?.from && pedidos?.to
                                    ? `${pedidos.from}–${pedidos.to} de ${pedidos.total}`
                                    : `${rows.length} ${rows.length === 1 ? 'pedido' : 'pedidos'}`}
                            </span>

                            <label className="catalog-page-size">
                                <span>Mostrar</span>
                                <select
                                    value={perPage}
                                    onChange={(e) => {
                                        const nextPerPage = e.target.value;
                                        setPerPage(nextPerPage);
                                        pushQuery({
                                            search,
                                            estado,
                                            date_start: dateStart,
                                            date_end: dateEnd,
                                            sort,
                                            per_page: nextPerPage,
                                        });
                                    }}
                                    aria-label="Pedidos por página"
                                >
                                    <option value="10">10</option>
                                    <option value="20">20</option>
                                    <option value="50">50</option>
                                </select>
                                <span>por página</span>
                            </label>

                            {pedidos?.links && pedidos.links.length > 3 && (
                                <nav className="mac-pagination" aria-label="Paginación de pedidos">
                                    {pedidos.links.map((link, idx) => {
                                        const parsed = parsePageLabel(link.label);
                                        return (
                                            <Link
                                                key={idx}
                                                href={link.url || '#'}
                                                preserveScroll
                                                className={`mac-page-link ${link.active ? 'is-active' : ''} ${
                                                    !link.url ? 'is-disabled' : ''
                                                }`}
                                            >
                                                {parsed.type === 'prev' ? (
                                                    <ChevronLeft size={14} />
                                                ) : parsed.type === 'next' ? (
                                                    <ChevronRight size={14} />
                                                ) : (
                                                    parsed.text
                                                )}
                                            </Link>
                                        );
                                    })}
                                </nav>
                            )}
                        </footer>
                    )}
                </section>
            </div>

            {contextMenu &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        ref={menuRef}
                        className="mac-context-menu"
                        role="menu"
                        style={{ top: contextMenu.y, left: contextMenu.x }}
                    >
                        <div className="mac-context-header">{contextMenu.pedido.codigo}</div>

                        <button
                            type="button"
                            role="menuitem"
                            className="mac-context-item"
                            onClick={() => {
                                const target = contextMenu.pedido;
                                setContextMenu(null);
                                setQuickLookOrder(target);
                            }}
                        >
                            <Maximize2 size={14} />
                            <span>Vista rápida</span>
                        </button>

                        <Link
                            href={`/admin/pedidos/${contextMenu.pedido.id}`}
                            role="menuitem"
                            className="mac-context-item"
                            onClick={() => setContextMenu(null)}
                        >
                            <ArrowUpRight size={14} />
                            <span>Gestionar pedido</span>
                        </Link>

                        {contextMenu.pedido.usuario?.id && (
                            <Link
                                href={`/admin/clientes/${contextMenu.pedido.usuario.id}`}
                                role="menuitem"
                                className="mac-context-item"
                                onClick={() => setContextMenu(null)}
                            >
                                <User size={14} />
                                <span>Ver ficha del cliente</span>
                            </Link>
                        )}

                        <button
                            type="button"
                            role="menuitem"
                            className="mac-context-item"
                            onClick={(e) => {
                                handleCopyCode(contextMenu.pedido, e);
                                setContextMenu(null);
                            }}
                        >
                            <Copy size={14} />
                            <span>Copiar código</span>
                        </button>
                    </div>,
                    document.body
                )}

            <OrderQuickLookModal pedido={quickLookOrder} onClose={() => setQuickLookOrder(null)} />
        </AdminLayout>
    );
}

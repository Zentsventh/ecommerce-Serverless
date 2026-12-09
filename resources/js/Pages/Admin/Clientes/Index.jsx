import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Head, Link, usePage, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import RecordDrawer from '../../../Components/Admin/RecordDrawer';
import { useConfirm } from '@/Contexts/ConfirmContext';
import { canAccess } from '../../../Components/Admin/navigation';
import '../../../../css/admin/products-catalog.css';
import {
    ArrowRight,
    Award,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CircleCheck,
    Copy,
    CreditCard,
    Download,
    Eye,
    Home,
    LayoutGrid,
    List,
    Lock,
    Mail,
    Maximize2,
    MoreHorizontal,
    Pencil,
    Phone,
    Plus,
    RotateCcw,
    Search,
    ShoppingBag,
    Trash2,
    Unlock,
    Upload,
    Users,
    X,
} from 'lucide-react';

const fmt = (value) =>
    Number(value || 0).toLocaleString('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

const number = (value) => Number(value || 0).toLocaleString('es-PE');

const getSegmentMeta = (seg, ordersCount = 0) => {
    const nombre = seg?.nombre || 'Prospecto';
    if (nombre === 'VIP') {
        return { label: `VIP · ${ordersCount} ped.`, pillTone: 'amber', macTone: 'warn', emblem: 'is-amber' };
    }
    if (nombre === 'Activo') {
        return { label: `Activo · ${ordersCount} ped.`, pillTone: 'green', macTone: 'ok', emblem: 'is-green' };
    }
    return { label: 'Prospecto', pillTone: 'neutral', macTone: 'neutral', emblem: '' };
};

export default function Index() {
    const confirmDialog = useConfirm();
    const { clientes, stats = {}, filtros = {}, auth } = usePage().props;
    const user = auth?.user;
    const canEdit = canAccess(user, 'editar_usuario');
    const canImport = canAccess(user, 'usuarios.gestionar');

    const rows = clientes?.data || [];

    const [search, setSearch] = useState(filtros?.buscar || '');
    const [estado, setEstado] = useState(filtros?.estado || '');
    const [segmento, setSegmento] = useState(filtros?.segmento || '');
    const [perPage, setPerPage] = useState(String(filtros?.per_page || clientes?.per_page || 20));
    const [view, setView] = useState(() => {
        try {
            return localStorage.getItem('kimora.customers.view') || 'grid';
        } catch {
            return 'grid';
        }
    });

    const [selectedRows, setSelectedRows] = useState([]);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [contextMenu, setContextMenu] = useState(null);

    const searchInputRef = useRef(null);
    const menuRef = useRef(null);
    const isFirstRender = useRef(true);

    useEffect(() => {
        try {
            localStorage.setItem('kimora.customers.view', view);
        } catch {}
    }, [view]);

    const applyFilters = useCallback((nextSearch, nextEstado, nextSegmento, nextPerPage = perPage) => {
        const params = Object.fromEntries(
            Object.entries({
                buscar: nextSearch,
                estado: nextEstado,
                segmento: nextSegmento,
                per_page: nextPerPage !== '20' ? nextPerPage : undefined,
            }).filter(([, v]) => v !== '' && v !== null && v !== undefined)
        );
        router.get('/admin/clientes', params, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    }, [perPage]);

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }
        if (search === (filtros?.buscar || '')) return;
        const timeoutId = setTimeout(() => {
            applyFilters(search, estado, segmento, perPage);
        }, 300);
        return () => clearTimeout(timeoutId);
    }, [search, estado, segmento, perPage, filtros?.buscar, applyFilters]);

    const handleEstadoChange = (val) => {
        setEstado(val);
        applyFilters(search, val, segmento, perPage);
    };

    const handleSegmentoChange = (val) => {
        setSegmento(val);
        applyFilters(search, estado, val, perPage);
    };

    const clearFilters = () => {
        setSearch('');
        setEstado('');
        setSegmento('');
        router.get(
            '/admin/clientes',
            { per_page: perPage !== '20' ? perPage : undefined },
            { preserveState: true, preserveScroll: true }
        );
    };

    const toggleRowSelection = (id, e) => {
        e.stopPropagation();
        setSelectedRows((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const toggleSelectAll = () => {
        if (selectedRows.length === rows.length) {
            setSelectedRows([]);
        } else {
            setSelectedRows(rows.map((r) => r.id));
        }
    };

    const handleBulkDelete = async () => {
        if (!selectedRows.length) return;
        const isConfirmed = await confirmDialog(
            `¿Deseas enviar ${selectedRows.length} cliente(s) seleccionado(s) a la papelera?`,
            { title: 'Eliminar clientes', confirmText: 'Eliminar', tone: 'danger' }
        );
        if (isConfirmed) {
            router.post(
                '/admin/clientes/bulk-delete',
                { ids: selectedRows },
                { preserveScroll: true, onSuccess: () => setSelectedRows([]) }
            );
        }
    };

    const handleToggleBlock = (row, e) => {
        if (e) e.stopPropagation();
        router.post(`/admin/clientes/${row.id}/bloquear`, {}, { preserveScroll: true });
    };

    const openDrawer = (customer) => {
        setSelectedCustomer(customer);
        setDrawerOpen(true);
    };

    const openContextMenu = useCallback((customer, x, y) => {
        const clampedX = typeof window !== 'undefined' ? Math.min(x, window.innerWidth - 236) : x;
        const clampedY = typeof window !== 'undefined' ? Math.min(y, window.innerHeight - 230) : y;
        setContextMenu({
            customer,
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
            if (isTyping || drawerOpen || contextMenu) return;

            if (e.key === '/' && !e.metaKey && !e.ctrlKey) {
                e.preventDefault();
                searchInputRef.current?.focus();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [drawerOpen, contextMenu]);

    const hasFilters = Boolean(search || estado || segmento);
    const exportParams = new URLSearchParams({ scope: hasFilters ? 'resultados' : 'todo' });
    if (hasFilters) {
        for (const [key, value] of Object.entries({ buscar: search, estado, segmento })) {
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
            key: 'todos',
            label: 'Total de clientes',
            value: stats.total ?? clientes?.total ?? rows.length,
            icon: Users,
            tone: 'blue',
            active: !estado && !segmento,
            onClick: clearFilters,
        },
        {
            key: 'activos',
            label: 'Cuentas activas',
            value: stats.activos ?? 0,
            icon: CircleCheck,
            tone: 'green',
            active: estado === 'activo' && !segmento,
            onClick: () => {
                const next = estado === 'activo' ? '' : 'activo';
                setEstado(next);
                setSegmento('');
                applyFilters(search, next, '', perPage);
            },
        },
        {
            key: 'vip',
            label: 'Clientes VIP',
            value: stats.vip ?? 0,
            icon: Award,
            tone: 'amber',
            active: segmento === 'vip',
            onClick: () => {
                const next = segmento === 'vip' ? '' : 'vip';
                setSegmento(next);
                setEstado('');
                applyFilters(search, '', next, perPage);
            },
        },
        {
            key: 'bloqueados',
            label: 'Bloqueados',
            value: stats.bloqueados ?? 0,
            icon: Lock,
            tone: 'red',
            active: estado === 'bloqueado',
            onClick: () => {
                const next = estado === 'bloqueado' ? '' : 'bloqueado';
                setEstado(next);
                setSegmento('');
                applyFilters(search, next, '', perPage);
            },
        },
    ];

    return (
        <AdminLayout title="Clientes">
            <Head title="Clientes" />

            <div className="mac-products">
                <nav className="catalog-breadcrumbs" aria-label="Ruta de navegación">
                    <Link href="/admin" aria-label="Clientes y atención">
                        <Home size={14} />
                        <span>Clientes y atención</span>
                    </Link>
                    <ChevronRight size={13} aria-hidden="true" />
                    <span aria-current="page">Clientes</span>
                </nav>

                <header className="catalog-header">
                    <div className="catalog-heading">
                        <span className="catalog-heading-icon" aria-hidden="true">
                            <Users size={25} />
                        </span>
                        <div>
                            <h1>Clientes</h1>
                            <p>Gestiona el directorio de compradores, historial de pedidos y segmentación.</p>
                        </div>
                    </div>

                    <div className="mac-toolbar-actions">
                        <a
                            href={`/admin/clientes/exportar?${exportParams.toString()}`}
                            className="mac-btn"
                            title="Exportar clientes en CSV"
                        >
                            <Download size={15} /> Exportar
                        </a>
                        {canImport && (
                            <Link href="/admin/clientes/importar" className="mac-btn">
                                <Upload size={15} /> Importar
                            </Link>
                        )}
                        {canEdit && (
                            <Link href="/admin/clientes/create" className="mac-btn mac-btn--primary">
                                <Plus size={16} /> Nuevo cliente
                            </Link>
                        )}
                    </div>
                </header>

                <section className="catalog-metrics" aria-label="Resumen de clientes">
                    {metricCards.map(({ key, label, value, icon: Icon, tone, active, onClick }) => (
                        <button
                            key={key}
                            type="button"
                            className={`catalog-metric catalog-metric--${tone} ${active ? 'is-active' : ''}`}
                            onClick={onClick}
                            aria-pressed={active}
                        >
                            <span className="catalog-metric-icon">
                                <Icon size={22} strokeWidth={1.9} />
                            </span>
                            <span className="catalog-metric-content">
                                <span>{label}</span>
                                <strong>{number(value)}</strong>
                            </span>
                        </button>
                    ))}
                </section>

                <section className="mac-table-surface mac-catalog" aria-label="Directorio de clientes">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilters(search, estado, segmento, perPage);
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
                                placeholder="Buscar por nombre, correo, DNI/RUC o teléfono…"
                                aria-label="Buscar clientes"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                            {search ? (
                                <button
                                    type="button"
                                    className="mac-search-clear"
                                    onClick={() => {
                                        setSearch('');
                                        applyFilters('', estado, segmento, perPage);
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
                                aria-label="Filtrar por segmento"
                                value={segmento}
                                onChange={(e) => handleSegmentoChange(e.target.value)}
                                className="mac-select"
                            >
                                <option value="">Segmentos</option>
                                <option value="vip">VIP (5+ pedidos)</option>
                                <option value="activo">Activos (1–4 pedidos)</option>
                                <option value="prospecto">Prospectos (0 pedidos)</option>
                            </select>
                            <span className="mac-select-chevron">
                                <ChevronDown size={13.5} />
                            </span>
                        </div>

                        <div className="mac-select-wrap">
                            <select
                                aria-label="Filtrar por estado"
                                value={estado}
                                onChange={(e) => handleEstadoChange(e.target.value)}
                                className="mac-select"
                            >
                                <option value="">Todos los estados</option>
                                <option value="activo">Cuentas activas</option>
                                <option value="bloqueado">Cuentas bloqueadas</option>
                            </select>
                            <span className="mac-select-chevron">
                                <ChevronDown size={13.5} />
                            </span>
                        </div>

                        {hasFilters && (
                            <button type="button" onClick={clearFilters} className="mac-btn mac-btn--ghost">
                                <RotateCcw size={13.5} />
                                <span>Limpiar</span>
                            </button>
                        )}

                        {view === 'list' && canEdit && selectedRows.length > 0 && (
                            <button
                                type="button"
                                onClick={handleBulkDelete}
                                className="mac-btn mac-btn--danger"
                            >
                                <Trash2 size={14} />
                                <span>Eliminar ({selectedRows.length})</span>
                            </button>
                        )}

                        <div className="catalog-view-toggle" role="group" aria-label="Diseño del directorio">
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
                                {rows.map((row) => {
                                    const initials =
                                        `${row.nombres?.charAt(0) || ''}${row.apellidos?.charAt(0) || ''}`.toUpperCase() ||
                                        'CL';
                                    const active = row.estado === 'activo';
                                    const seg = getSegmentMeta(row.segmento, Number(row.pedidos_count || 0));
                                    const isMenuOpen = contextMenu?.customer?.id === row.id;

                                    return (
                                        <article
                                            key={row.id}
                                            className={`catalog-card catalog-card--compact ${isMenuOpen ? 'is-menu-open' : ''}`}
                                            onContextMenu={(e) => {
                                                e.preventDefault();
                                                openContextMenu(row, e.clientX, e.clientY);
                                            }}
                                        >
                                            <div className="catalog-card-top">
                                                <button
                                                    type="button"
                                                    className={`catalog-card-emblem ${!active ? 'is-red' : seg.emblem}`}
                                                    style={{ border: 0, cursor: 'pointer' }}
                                                    onClick={() => openDrawer(row)}
                                                    title="Resumen rápido"
                                                >
                                                    {initials}
                                                </button>
                                                <span className={`catalog-product-state ${active ? 'is-active' : 'is-red'}`}>
                                                    <span aria-hidden="true" />
                                                    {active ? 'Activo' : 'Bloqueado'}
                                                </span>
                                            </div>

                                            <div className="catalog-card-info">
                                                <Link
                                                    href={`/admin/clientes/${row.id}`}
                                                    className="catalog-card-name"
                                                    title={`${row.nombres} ${row.apellidos}`}
                                                >
                                                    {row.nombres} {row.apellidos}
                                                </Link>
                                                <span className="catalog-card-sub" title={row.email}>
                                                    {row.email}
                                                </span>
                                                <span className="catalog-card-sku">
                                                    {row.tipo_documento || 'DNI'}: {row.dni || '—'}
                                                </span>
                                                <div className="catalog-card-price-row">
                                                    <strong className="catalog-card-price">
                                                        S/ {fmt(row.total_gastado)}
                                                    </strong>
                                                </div>
                                            </div>

                                            <div className="catalog-card-footer">
                                                <span className={`catalog-stock-pill is-${seg.pillTone}`}>
                                                    <ShoppingBag size={12} /> {seg.label}
                                                </span>
                                                <div className="catalog-card-actions">
                                                    <button
                                                        type="button"
                                                        className="mac-icon-action"
                                                        onClick={() => openDrawer(row)}
                                                        aria-label={`Resumen de ${row.nombres}`}
                                                        title="Resumen rápido"
                                                    >
                                                        <Eye size={15} />
                                                    </button>
                                                    {canEdit && (
                                                        <Link
                                                            href={`/admin/clientes/${row.id}/edit`}
                                                            className="mac-icon-action"
                                                            aria-label={`Editar ${row.nombres}`}
                                                            title="Editar"
                                                        >
                                                            <Pencil size={15} />
                                                        </Link>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className={`mac-icon-action ${isMenuOpen ? 'is-active' : ''}`}
                                                        onClick={(e) => {
                                                            const rect = e.currentTarget.getBoundingClientRect();
                                                            openContextMenu(row, rect.right - 214, rect.bottom + 6);
                                                        }}
                                                        aria-label={`Más opciones de ${row.nombres}`}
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
                                    <Users size={20} />
                                </span>
                                <h2 className="mac-empty-title">Sin clientes</h2>
                                <p className="mac-empty-desc">
                                    {hasFilters
                                        ? 'No hay registros que coincidan con los filtros actuales.'
                                        : 'Aún no hay clientes registrados en el directorio.'}
                                </p>
                                {hasFilters && (
                                    <button type="button" onClick={clearFilters} className="mac-btn">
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
                                        {canEdit && (
                                            <th style={{ width: 42 }}>
                                                <input
                                                    type="checkbox"
                                                    checked={rows.length > 0 && selectedRows.length === rows.length}
                                                    onChange={toggleSelectAll}
                                                    aria-label="Seleccionar todos"
                                                    style={{ accentColor: 'var(--mac-accent)', cursor: 'pointer' }}
                                                />
                                            </th>
                                        )}
                                        <th>Cliente</th>
                                        <th>Documento y contacto</th>
                                        <th>Segmento</th>
                                        <th style={{ textAlign: 'right' }}>Consumo acumulado</th>
                                        <th>Estado</th>
                                        <th style={{ textAlign: 'right', width: 112 }} />
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.length > 0 ? (
                                        rows.map((row) => {
                                            const initials =
                                                `${row.nombres?.charAt(0) || ''}${row.apellidos?.charAt(0) || ''}`.toUpperCase() ||
                                                'CL';
                                            const active = row.estado === 'activo';
                                            const isChecked = selectedRows.includes(row.id);
                                            const seg = getSegmentMeta(row.segmento, Number(row.pedidos_count || 0));
                                            const isMenuOpen = contextMenu?.customer?.id === row.id;

                                            return (
                                                <tr
                                                    key={row.id}
                                                    className={`${isChecked ? 'is-selected' : ''} ${
                                                        isMenuOpen ? 'is-menu-open' : ''
                                                    }`}
                                                    onClick={() => openDrawer(row)}
                                                    onContextMenu={(e) => {
                                                        e.preventDefault();
                                                        openContextMenu(row, e.clientX, e.clientY);
                                                    }}
                                                    style={{ cursor: 'pointer' }}
                                                >
                                                    {canEdit && (
                                                        <td onClick={(e) => e.stopPropagation()}>
                                                            <input
                                                                type="checkbox"
                                                                checked={isChecked}
                                                                onChange={(e) => toggleRowSelection(row.id, e)}
                                                                aria-label={`Seleccionar ${row.nombres}`}
                                                                style={{ accentColor: 'var(--mac-accent)', cursor: 'pointer' }}
                                                            />
                                                        </td>
                                                    )}
                                                    <td>
                                                        <div className="mac-product-cell">
                                                            <span
                                                                className={`catalog-card-emblem ${!active ? 'is-red' : seg.emblem}`}
                                                                style={{ width: 34, height: 34, borderRadius: 9, fontSize: 11.5 }}
                                                            >
                                                                {initials}
                                                            </span>
                                                            <div className="mac-product-meta">
                                                                <Link
                                                                    href={`/admin/clientes/${row.id}`}
                                                                    className="mac-product-name"
                                                                    onClick={(e) => e.stopPropagation()}
                                                                >
                                                                    {row.nombres} {row.apellidos}
                                                                </Link>
                                                                <span className="mac-product-sub">{row.email}</span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <div className="mac-product-meta">
                                                            <span style={{ fontSize: 12.5, fontWeight: 550 }}>
                                                                {row.tipo_documento || 'DNI'}: {row.dni || 'Sin registrar'}
                                                            </span>
                                                            <span className="mac-product-sub">
                                                                {row.telefono || 'Sin teléfono'}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className={`catalog-stock-pill is-${seg.pillTone}`}>
                                                            {row.segmento?.nombre || 'Prospecto'}
                                                        </span>
                                                    </td>
                                                    <td className="mac-col-num">
                                                        <div className="mac-price-main">
                                                            S/ {fmt(row.total_gastado)}
                                                        </div>
                                                        <div style={{ fontSize: 11, color: 'var(--mac-text-tertiary)' }}>
                                                            {number(row.pedidos_count)}{' '}
                                                            {Number(row.pedidos_count) === 1 ? 'pedido' : 'pedidos'} ·{' '}
                                                            {number(row.loyalty_points || 0)} pts
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className={`catalog-product-state ${active ? 'is-active' : 'is-red'}`}>
                                                            <span aria-hidden="true" />
                                                            {active ? 'Activo' : 'Bloqueado'}
                                                        </span>
                                                    </td>
                                                    <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                                                        <div className="mac-row-actions">
                                                            <Link
                                                                href={`/admin/clientes/${row.id}`}
                                                                className="mac-icon-action"
                                                                title="Ver ficha completa"
                                                            >
                                                                <Eye size={14.5} />
                                                            </Link>
                                                            {canEdit && (
                                                                <Link
                                                                    href={`/admin/clientes/${row.id}/edit`}
                                                                    className="mac-icon-action"
                                                                    title="Editar"
                                                                >
                                                                    <Pencil size={14} />
                                                                </Link>
                                                            )}
                                                            <button
                                                                type="button"
                                                                className={`mac-icon-action ${isMenuOpen ? 'is-active' : ''}`}
                                                                onClick={(e) => {
                                                                    const rect = e.currentTarget.getBoundingClientRect();
                                                                    openContextMenu(row, rect.right - 214, rect.bottom + 6);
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
                                            <td colSpan={canEdit ? 7 : 6}>
                                                <div className="mac-empty-state">
                                                    <div className="mac-empty-icon">
                                                        <Users size={20} />
                                                    </div>
                                                    <h3 className="mac-empty-title">Sin clientes</h3>
                                                    <p className="mac-empty-desc">
                                                        No existen registros que coincidan con la búsqueda actual.
                                                    </p>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {(rows.length > 0 || (clientes?.links && clientes.links.length > 3)) && (
                        <footer className="mac-table-footer">
                            <span className="mac-pagination-summary">
                                {clientes?.from && clientes?.to
                                    ? `${clientes.from}–${clientes.to} de ${number(clientes.total)}`
                                    : `${rows.length} ${rows.length === 1 ? 'cliente' : 'clientes'}`}
                            </span>

                            <label className="catalog-page-size">
                                <span>Mostrar</span>
                                <select
                                    value={perPage}
                                    onChange={(e) => {
                                        const nextPerPage = e.target.value;
                                        setPerPage(nextPerPage);
                                        applyFilters(search, estado, segmento, nextPerPage);
                                    }}
                                    aria-label="Clientes por página"
                                >
                                    <option value="10">10</option>
                                    <option value="20">20</option>
                                    <option value="50">50</option>
                                </select>
                                <span>por página</span>
                            </label>

                            {clientes?.links && clientes.links.length > 3 && (
                                <nav className="mac-pagination" aria-label="Paginación de clientes">
                                    {clientes.links.map((link, idx) => {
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
                        <div className="mac-context-header">
                            {contextMenu.customer.nombres} {contextMenu.customer.apellidos}
                        </div>

                        <button
                            type="button"
                            role="menuitem"
                            className="mac-context-item"
                            onClick={() => {
                                const target = contextMenu.customer;
                                setContextMenu(null);
                                openDrawer(target);
                            }}
                        >
                            <Maximize2 size={14} />
                            <span>Resumen rápido</span>
                        </button>

                        <Link
                            href={`/admin/clientes/${contextMenu.customer.id}`}
                            role="menuitem"
                            className="mac-context-item"
                            onClick={() => setContextMenu(null)}
                        >
                            <Eye size={14} />
                            <span>Ver ficha completa</span>
                        </Link>

                        {canEdit && (
                            <Link
                                href={`/admin/clientes/${contextMenu.customer.id}/edit`}
                                role="menuitem"
                                className="mac-context-item"
                                onClick={() => setContextMenu(null)}
                            >
                                <Pencil size={14} />
                                <span>Editar cliente</span>
                            </Link>
                        )}

                        {contextMenu.customer.email && (
                            <button
                                type="button"
                                role="menuitem"
                                className="mac-context-item"
                                onClick={() => {
                                    navigator.clipboard?.writeText(contextMenu.customer.email);
                                    setContextMenu(null);
                                }}
                            >
                                <Copy size={14} />
                                <span>Copiar correo</span>
                            </button>
                        )}

                        {canEdit && (
                            <>
                                <div className="mac-context-sep" role="separator" />
                                <button
                                    type="button"
                                    role="menuitem"
                                    className={`mac-context-item ${
                                        contextMenu.customer.estado === 'activo' ? 'mac-context-item--danger' : ''
                                    }`}
                                    onClick={(e) => {
                                        const target = contextMenu.customer;
                                        setContextMenu(null);
                                        handleToggleBlock(target, e);
                                    }}
                                >
                                    {contextMenu.customer.estado === 'activo' ? (
                                        <>
                                            <Lock size={14} />
                                            <span>Bloquear cuenta</span>
                                        </>
                                    ) : (
                                        <>
                                            <Unlock size={14} />
                                            <span>Desbloquear cuenta</span>
                                        </>
                                    )}
                                </button>
                            </>
                        )}
                    </div>,
                    document.body
                )}

            <RecordDrawer
                isOpen={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title="Resumen del cliente"
            >
                {selectedCustomer && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 4 }}>
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 12,
                                paddingBottom: 14,
                                borderBottom: '1px solid var(--mac-divider)',
                            }}
                        >
                            <div className="catalog-card-emblem">
                                {selectedCustomer.nombres?.charAt(0)}
                                {selectedCustomer.apellidos?.charAt(0)}
                            </div>
                            <div style={{ minWidth: 0 }}>
                                <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 650 }}>
                                    {selectedCustomer.nombres} {selectedCustomer.apellidos}
                                </h3>
                                <p
                                    style={{
                                        margin: '3px 0 0',
                                        fontSize: 12.5,
                                        color: 'var(--mac-text-tertiary)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 5,
                                    }}
                                >
                                    <Mail size={12.5} /> {selectedCustomer.email}
                                </p>
                            </div>
                        </div>

                        <div className="mac-quicklook-grid">
                            <div className="mac-kv">
                                <span className="mac-kv-label">
                                    <CreditCard size={11} style={{ display: 'inline', marginRight: 4 }} />
                                    Documento
                                </span>
                                <span className="mac-kv-value">{selectedCustomer.dni || 'No registrado'}</span>
                            </div>
                            <div className="mac-kv">
                                <span className="mac-kv-label">
                                    <Phone size={11} style={{ display: 'inline', marginRight: 4 }} />
                                    Teléfono
                                </span>
                                <span className="mac-kv-value">{selectedCustomer.telefono || 'No registrado'}</span>
                            </div>
                            <div className="mac-kv">
                                <span className="mac-kv-label">Pedidos realizados</span>
                                <span className="mac-kv-value" style={{ color: 'var(--mac-accent)' }}>
                                    {number(selectedCustomer.pedidos_count)}
                                </span>
                            </div>
                            <div className="mac-kv">
                                <span className="mac-kv-label">Facturación total</span>
                                <span className="mac-kv-value" style={{ color: 'var(--mac-success)' }}>
                                    S/ {fmt(selectedCustomer.total_gastado)}
                                </span>
                            </div>
                            <div
                                className="mac-kv"
                                style={{
                                    gridColumn: '1 / -1',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                }}
                            >
                                <span className="mac-kv-label" style={{ margin: 0 }}>
                                    Puntos de fidelización
                                </span>
                                <span className="mac-kv-value">
                                    {number(selectedCustomer.loyalty_points || 0)} pts
                                </span>
                            </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 6 }}>
                            {canEdit && (
                                <Link href={`/admin/clientes/${selectedCustomer.id}/edit`} className="mac-btn">
                                    <Pencil size={14} />
                                    <span>Editar</span>
                                </Link>
                            )}
                            <Link
                                href={`/admin/clientes/${selectedCustomer.id}`}
                                className="mac-btn mac-btn--primary"
                            >
                                <span>Ficha completa</span>
                                <ArrowRight size={14} />
                            </Link>
                        </div>
                    </div>
                )}
            </RecordDrawer>
        </AdminLayout>
    );
}

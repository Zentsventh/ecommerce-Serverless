import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { canAccess } from '../../../Components/Admin/navigation';
import AdminLayout from '../../../Layouts/AdminLayout';
import RemoteSelect from '../../../Components/Admin/RemoteSelect';
import useDialog from '../../../Components/Admin/useDialog';
import InventoryCards from './InventoryCards';
import { productImageProps, imageFallback } from '../../../utils/productImages';
import '../../../../css/admin/products-catalog.css';
import '../../../../css/admin/inventory-dashboard.css';
import {
    ResponsiveContainer,
    ComposedChart,
    BarChart,
    Bar,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    Treemap,
    Cell,
    LabelList,
} from 'recharts';
import {
    AlertOctagon,
    AlertTriangle,
    ArrowRightLeft,
    BarChart3,
    Boxes,
    Check,
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    ClipboardList,
    DollarSign,
    Home,
    Layers,
    LayoutGrid,
    List,
    Package,
    Plus,
    RefreshCcw,
    Search,
    SlidersHorizontal,
    TrendingUp,
    X,
} from 'lucide-react';

const KIMORA_SCALE = [
    '#002757',
    '#004797',
    '#0e5bb5',
    '#1d6fd1',
    '#2563eb',
    '#3b82f6',
    '#60a5fa',
    '#0284c7',
];

const tooltipStyle = {
    background: '#ffffff',
    border: '1px solid #dce6f2',
    borderRadius: '10px',
    color: '#0f172a',
    boxShadow: '0 10px 26px rgba(15, 23, 42, 0.12)',
    padding: '9px 12px',
    fontSize: '12px',
};

function GaugeIcon({ size = 18 }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M12 14 15.5 9.5" />
            <path d="M3.34 19a10 10 0 1 1 17.32 0" />
        </svg>
    );
}

function ExistenceBadgeLabel({ x, y, value }) {
    if (value === null || value === undefined) return null;
    const text = Number(value || 0).toLocaleString('es-PE');
    const width = Math.max(28, text.length * 6.8 + 10);
    return (
        <g transform={`translate(${x - width / 2}, ${Math.max(2, y - 22)})`}>
            <rect width={width} height={17} rx={4} fill="#004797" />
            <text
                x={width / 2}
                y={12}
                textAnchor="middle"
                fill="#ffffff"
                fontSize={10}
                fontWeight={700}
                fontFamily="Manrope Variable, system-ui, sans-serif"
            >
                {text}
            </text>
        </g>
    );
}

function inventoryImageUrl(path) {
    if (!path || typeof path !== 'string') return '';
    if (/^https?:\/\//i.test(path) || path.startsWith('/')) return path;
    if (path.startsWith('images/') || path.startsWith('storage/')) return `/${path}`;
    return `/storage/${path}`;
}

function TreemapNode(props) {
    const { x, y, width, height, index, name, existencias, onSelectNode } = props;
    if (!width || !height || width < 4 || height < 4) return null;
    const fill = KIMORA_SCALE[index % KIMORA_SCALE.length];
    const showText = width > 56 && height > 34;
    const maxChars = Math.max(5, Math.floor((width - 12) / 6.6));
    const rawName = String(name || '');
    const displayName = rawName.length > maxChars ? `${rawName.slice(0, maxChars - 1)}…` : rawName;

    return (
        <g
            onClick={() => onSelectNode && onSelectNode(props)}
            style={{ cursor: onSelectNode ? 'pointer' : 'default' }}
        >
            <rect
                x={x}
                y={y}
                width={width}
                height={height}
                fill={fill}
                stroke="#ffffff"
                strokeWidth={2}
                rx={4}
            />
            {showText && (
                <>
                    <text
                        x={x + 7}
                        y={y + height - (height > 44 ? 19 : 8)}
                        fill="#ffffff"
                        stroke="none"
                        fontFamily="Manrope Variable, system-ui, sans-serif"
                        fontSize={11}
                        fontWeight={650}
                        style={{ pointerEvents: 'none' }}
                    >
                        {displayName}
                    </text>
                    {height > 44 && (
                        <text
                            x={x + 7}
                            y={y + height - 6}
                            fill="rgba(255, 255, 255, 0.88)"
                            stroke="none"
                            fontFamily="Manrope Variable, system-ui, sans-serif"
                            fontSize={10.5}
                            fontWeight={600}
                            style={{ pointerEvents: 'none' }}
                        >
                            {Number(existencias || 0).toLocaleString('es-PE')}
                        </text>
                    )}
                </>
            )}
        </g>
    );
}

export default function Dashboard({
    productos,
    cardCounts = {},
    categorias = [],
    marcas = [],
    flowKpis,
    stockAnalysis,
    topItems = [],
    comparativa = [],
    slicerCategories = [],
    slicerProducts = [],
    filters = {},
}) {
    const adjustmentPending = useRef(false);
    const modalRef = useRef(null);
    const searchInputRef = useRef(null);
    const [adjustError, setAdjustError] = useState('');
    const page = usePage();
    const canViewProducts = canAccess(page.props.auth?.user, 'ver_productos');

    const resolveSectionFromUrl = (urlStr) => {
        try {
            const qIndex = String(urlStr || '').indexOf('?');
            const search = qIndex >= 0 ? String(urlStr).slice(qIndex) : '';
            const params = new URLSearchParams(search);
            if (params.get('vista') === 'existencias' || params.get('estado')) {
                return 'existencias';
            }
        } catch {}
        return 'analisis';
    };

    const [activeSection, setActiveSection] = useState(() =>
        resolveSectionFromUrl(typeof window !== 'undefined' ? window.location.search : page.url)
    );
    const activeSectionRef = useRef(activeSection);

    useEffect(() => {
        activeSectionRef.current = activeSection;
    }, [activeSection]);

    // When clicking "Inventario" (/admin/inventario) in the sidebar, always reset cleanly to Análisis
    useEffect(() => {
        const nextSection = resolveSectionFromUrl(page.url);
        setActiveSection(nextSection);
    }, [page.url]);

    const switchSection = (section) => {
        activeSectionRef.current = section;
        setActiveSection(section);
        try {
            window.sessionStorage.removeItem('kimora.inventory.section');
            const url = new URL(window.location.href);
            if (section === 'existencias') {
                url.searchParams.set('vista', 'existencias');
            } else {
                url.searchParams.delete('vista');
            }
            window.history.replaceState(window.history.state, '', url.toString());
        } catch {}
    };

    const [viewMode, setViewMode] = useState(() => {
        if (typeof window === 'undefined') return 'grid';
        return window.localStorage.getItem('kimora.inventory.view') || 'grid';
    });

    const changeViewMode = (mode) => {
        setViewMode(mode);
        try {
            window.localStorage.setItem('kimora.inventory.view', mode);
        } catch {}
    };

    const [form, setForm] = useState({
        categoria_id: filters.categoria_id || '',
        marca_id: filters.marca_id || '',
        variante_id: filters.variante_id || '',
        q: filters.q || '',
        periodo: filters.periodo || 'mes_actual',
        orden_top: filters.orden_top || 'existencias',
        agrupacion: filters.agrupacion || 'producto',
        estado: filters.estado || '',
        per_page: String(filters.per_page || 12),
    });

    const [adjustModal, setAdjustModal] = useState({
        open: false,
        variante_id: '',
        label: '',
        tipo: 'entrada',
        disponible: null,
        operacion_ajuste: 'suma',
        cantidad: 1,
        motivo: '',
        submitting: false,
    });

    const closeAdjustModal = useCallback(() => {
        if (!adjustmentPending.current) setAdjustModal((prev) => ({ ...prev, open: false }));
    }, []);
    useDialog(adjustModal.open, modalRef, closeAdjustModal);

    useEffect(() => {
        setForm({
            categoria_id: filters.categoria_id || '',
            marca_id: filters.marca_id || '',
            variante_id: filters.variante_id || '',
            q: filters.q || '',
            periodo: filters.periodo || 'mes_actual',
            orden_top: filters.orden_top || 'existencias',
            agrupacion: filters.agrupacion || 'producto',
            estado: filters.estado || '',
            per_page: String(filters.per_page || 12),
        });
    }, [
        filters.categoria_id,
        filters.marca_id,
        filters.variante_id,
        filters.q,
        filters.periodo,
        filters.orden_top,
        filters.agrupacion,
        filters.estado,
        filters.per_page,
    ]);

    useEffect(() => {
        const onKey = (e) => {
            if (
                e.key === '/' &&
                document.activeElement?.tagName !== 'INPUT' &&
                document.activeElement?.tagName !== 'TEXTAREA' &&
                document.activeElement?.tagName !== 'SELECT'
            ) {
                e.preventDefault();
                searchInputRef.current?.focus();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const money = (value) =>
        Number(value || 0).toLocaleString('es-PE', { style: 'currency', currency: 'PEN' });
    const signedMoney = (value) => {
        const num = Number(value || 0);
        if (num < 0) return `-${money(Math.abs(num))}`;
        return money(num);
    };
    const number = (value) => Number(value || 0).toLocaleString('es-PE');

    const navigateWith = useCallback((patch) => {
        setForm((prev) => {
            const next = { ...prev, ...patch };
            const query = Object.fromEntries(
                Object.entries(next).filter(([, v]) => v !== '' && v !== null && v !== undefined)
            );
            if (activeSectionRef.current === 'existencias') {
                query.vista = 'existencias';
            }
            router.get('/admin/inventario', query, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            });
            return next;
        });
    }, []);

    useEffect(() => {
        const currentPropQ = filters.q || '';
        if (form.q === currentPropQ) return undefined;
        const timer = setTimeout(() => {
            navigateWith({ q: form.q });
        }, 320);
        return () => clearTimeout(timer);
    }, [form.q, filters.q, navigateWith]);

    const clearFilters = () => {
        const reset = {
            categoria_id: '',
            marca_id: '',
            variante_id: '',
            q: '',
            periodo: form.periodo,
            orden_top: 'existencias',
            agrupacion: form.agrupacion,
            estado: '',
            per_page: form.per_page,
        };
        setForm(reset);
        const baseQuery = {
            periodo: form.periodo,
            agrupacion: form.agrupacion,
            per_page: form.per_page,
            ...(activeSectionRef.current === 'existencias' ? { vista: 'existencias' } : {}),
        };
        router.get('/admin/inventario', baseQuery, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const openAdjustModal = (row = null, tipo = 'entrada') => {
        setAdjustError('');
        setAdjustModal({
            open: true,
            variante_id: row?.id
                ? String(row.id)
                : stockAnalysis?.variante_id
                  ? String(stockAnalysis.variante_id)
                  : '',
            label: row
                ? `${row.producto_nombre} (${row.sku})`
                : stockAnalysis?.variante_id
                  ? stockAnalysis.titulo
                  : '',
            tipo,
            disponible: row ? Math.max(0, Number(row.stock) - Number(row.reservado || 0)) : null,
            operacion_ajuste: 'suma',
            cantidad: 1,
            motivo: '',
            submitting: false,
        });
    };

    const submitQuickAdjust = (e) => {
        e.preventDefault();
        if (!adjustModal.variante_id || adjustmentPending.current) return;
        const movement = {
            variante_id: adjustModal.variante_id,
            tipo: adjustModal.tipo,
            operacion_ajuste: adjustModal.operacion_ajuste,
            cantidad: adjustModal.cantidad,
            motivo: adjustModal.motivo,
        };
        const fingerprint = JSON.stringify(movement);
        let pending;
        try {
            pending = JSON.parse(sessionStorage.getItem('panel.inventory.pending') || 'null');
        } catch {
            pending = null;
        }
        const operationKey =
            pending?.fingerprint === fingerprint ? pending.key : crypto.randomUUID();
        try {
            sessionStorage.setItem(
                'panel.inventory.pending',
                JSON.stringify({ fingerprint, key: operationKey })
            );
        } catch {}
        adjustmentPending.current = true;
        setAdjustModal((prev) => ({ ...prev, submitting: true }));
        router.post(
            '/admin/inventario/movimientos',
            { ...movement, operation_key: operationKey },
            {
                preserveScroll: true,
                onSuccess: () => {
                    try {
                        sessionStorage.removeItem('panel.inventory.pending');
                    } catch {}
                    setAdjustModal((prev) => ({ ...prev, open: false, submitting: false }));
                },
                onError: (errors) => {
                    setAdjustError(
                        Object.values(errors).flat().join(' ') ||
                            'No se pudo registrar el movimiento.'
                    );
                    setAdjustModal((prev) => ({ ...prev, submitting: false }));
                },
                onFinish: () => {
                    adjustmentPending.current = false;
                },
            }
        );
    };

    const salidasUnidades = Math.abs(Number(flowKpis?.salidas?.unidades ?? 0));
    const salidasValor = Math.abs(Number(flowKpis?.salidas?.valor ?? 0));
    const ajustesUnidades = Number(flowKpis?.ajustes?.unidades ?? 0);
    const ajustesValor = Number(flowKpis?.ajustes?.valor ?? 0);

    const biKpis = [
        {
            label: 'Inventario Inicial',
            unitsText: number(flowKpis?.inicial?.unidades ?? 0),
            moneyText: money(flowKpis?.inicial?.valor ?? 0),
        },
        {
            label: 'Entradas (Compras)',
            unitsText: number(flowKpis?.entradas?.unidades ?? 0),
            moneyText: money(flowKpis?.entradas?.valor ?? 0),
        },
        {
            label: 'Salidas (Ventas)',
            unitsText: salidasUnidades > 0 ? `-${number(salidasUnidades)}` : '0',
            moneyText: salidasValor > 0 ? `-${money(salidasValor)}` : money(0),
        },
        {
            label: 'Ajuste de Inventario',
            unitsText:
                ajustesUnidades > 0 ? `+${number(ajustesUnidades)}` : number(ajustesUnidades),
            moneyText: signedMoney(ajustesValor),
        },
        {
            label: 'Existencias',
            unitsText: number(flowKpis?.existencias?.unidades ?? 0),
            moneyText: money(flowKpis?.existencias?.valor ?? 0),
        },
    ];

    const rankTabs = [
        { id: 'existencias', label: 'Existencias' },
        { id: 'entradas', label: 'Compras' },
        { id: 'salidas', label: 'Salidas' },
        { id: 'ajustes', label: 'Ajuste de Inv.' },
        { id: 'inicial', label: 'Inventario Inicial' },
    ];

    const periodOptions = [
        { id: 'mes_actual', label: 'Este mes' },
        { id: 'mes_anterior', label: 'Mes anterior' },
        { id: '30d', label: 'Últimos 30 días' },
        { id: '90d', label: 'Últimos 90 días' },
        { id: 'todo', label: 'Todo el historial' },
    ];

    const healthBanner = (() => {
        const tone = stockAnalysis?.estado?.tone || 'green';
        const label = stockAnalysis?.estado?.label || 'Stock Óptimo';
        if (tone === 'red') return { cls: 'is-red', Icon: AlertOctagon, label };
        if (tone === 'amber') return { cls: 'is-amber', Icon: AlertTriangle, label };
        if (tone === 'blue') return { cls: 'is-blue', Icon: TrendingUp, label };
        return { cls: '', Icon: Check, label };
    })();

    const treemapData = comparativa
        .filter((item) => item.existencias > 0)
        .map((item) => ({
            ...item,
            name: item.nombre_completo || item.nombre,
            size: Math.max(1, item.existencias),
        }));

    const handleCardOrChartSelect = (item) => {
        if (!item) return;
        if (form.agrupacion === 'producto' && item.variante_id) {
            const same = String(form.variante_id) === String(item.variante_id);
            navigateWith({ variante_id: same ? '' : String(item.variante_id) });
        } else if (item.categoria_id) {
            const same = String(form.categoria_id) === String(item.categoria_id);
            navigateWith({
                categoria_id: same ? '' : String(item.categoria_id),
                variante_id: '',
                agrupacion: same ? 'categoria' : 'producto',
            });
        }
    };

    const hasActiveFilters = Boolean(
        form.categoria_id || form.marca_id || form.variante_id || form.q || form.estado
    );

    const previewImage = stockAnalysis?.imagen || topItems[0]?.imagen || '';
    const HealthIcon = healthBanner.Icon;

    return (
        <AdminLayout title="Inventario">
            <Head title="Inventario" />

            <div className="mac-products inventory-dashboard">
                {/* Breadcrumbs */}
                <nav className="catalog-breadcrumbs" aria-label="Ruta de navegación">
                    <Link href="/admin">
                        <Home size={13} />
                        <span>Catálogo y almacén</span>
                    </Link>
                    <ChevronRight size={12} />
                    <span>Inventario</span>
                </nav>

                {/* Unified Executive Header */}
                <header className="catalog-header">
                    <div className="catalog-heading">
                        <div className="catalog-heading-icon" aria-hidden="true">
                            <Boxes size={22} />
                        </div>
                        <div>
                            <h1>Inventario</h1>
                            <p>Control de existencias y movimientos.</p>
                        </div>
                    </div>

                    <div className="mac-toolbar-actions">
                        <div className="inv-mode-tabs" role="tablist" aria-label="Vista de inventario">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeSection === 'analisis'}
                                className={`inv-mode-tab ${activeSection === 'analisis' ? 'is-active' : ''}`}
                                onClick={() => switchSection('analisis')}
                            >
                                <BarChart3 size={14} />
                                <span>Análisis</span>
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={activeSection === 'existencias'}
                                className={`inv-mode-tab ${activeSection === 'existencias' ? 'is-active' : ''}`}
                                onClick={() => switchSection('existencias')}
                            >
                                <Package size={14} />
                                <span>Existencias</span>
                            </button>
                        </div>

                        <Link href="/admin/inventario/movimientos" className="mac-btn">
                            <ArrowRightLeft size={14.5} />
                            <span>Kardex</span>
                        </Link>

                        <button
                            type="button"
                            onClick={() => openAdjustModal(null)}
                            className="mac-btn mac-btn--primary"
                        >
                            <Plus size={15} />
                            <span>Movimiento</span>
                        </button>
                    </div>
                </header>

                {activeSection === 'existencias' ? (
                    /* =====================================================================
                       SECTION 1: EXISTENCIAS (Operational Stock Cards / Table)
                       ===================================================================== */
                    <>
                        <section className="catalog-metrics" aria-label="Estado de existencias">
                            <button
                                type="button"
                                className={`catalog-metric ${!form.estado ? 'is-active' : ''}`}
                                onClick={() => navigateWith({ estado: '' })}
                            >
                                <div className="catalog-metric-icon">
                                    <Boxes size={20} />
                                </div>
                                <div className="catalog-metric-content">
                                    <span>Total variantes</span>
                                    <strong>{number(cardCounts.total ?? productos?.total ?? 0)}</strong>
                                    <span className="inv-metric-sub">
                                        {money(flowKpis?.existencias?.valor ?? 0)}
                                    </span>
                                </div>
                            </button>

                            <button
                                type="button"
                                className={`catalog-metric catalog-metric--green ${form.estado === 'disponible' ? 'is-active' : ''}`}
                                onClick={() =>
                                    navigateWith({
                                        estado: form.estado === 'disponible' ? '' : 'disponible',
                                    })
                                }
                            >
                                <div className="catalog-metric-icon">
                                    <CheckCircle2 size={20} />
                                </div>
                                <div className="catalog-metric-content">
                                    <span>Con stock</span>
                                    <strong>{number(cardCounts.disponible ?? 0)}</strong>
                                </div>
                            </button>

                            <button
                                type="button"
                                className={`catalog-metric catalog-metric--amber ${form.estado === 'bajo' ? 'is-active' : ''}`}
                                onClick={() =>
                                    navigateWith({ estado: form.estado === 'bajo' ? '' : 'bajo' })
                                }
                            >
                                <div className="catalog-metric-icon">
                                    <AlertTriangle size={20} />
                                </div>
                                <div className="catalog-metric-content">
                                    <span>Stock bajo</span>
                                    <strong>{number(cardCounts.bajo ?? 0)}</strong>
                                </div>
                            </button>

                            <button
                                type="button"
                                className={`catalog-metric catalog-metric--red ${form.estado === 'agotado' ? 'is-active' : ''}`}
                                onClick={() =>
                                    navigateWith({
                                        estado: form.estado === 'agotado' ? '' : 'agotado',
                                    })
                                }
                            >
                                <div className="catalog-metric-icon">
                                    <AlertOctagon size={20} />
                                </div>
                                <div className="catalog-metric-content">
                                    <span>Agotados</span>
                                    <strong>{number(cardCounts.agotado ?? 0)}</strong>
                                </div>
                            </button>
                        </section>

                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                navigateWith({ q: form.q });
                            }}
                            className="mac-filterbar inv-toolbar"
                            role="search"
                            aria-label="Filtros de inventario"
                        >
                            <div className="mac-search-field">
                                <span className="mac-search-icon">
                                    <Search size={14.5} />
                                </span>
                                <input
                                    ref={searchInputRef}
                                    maxLength={100}
                                    value={form.q}
                                    onChange={(e) => setForm((prev) => ({ ...prev, q: e.target.value }))}
                                    className="mac-search-input"
                                    placeholder="Buscar por nombre o SKU…"
                                    aria-label="Buscar producto o SKU"
                                />
                                {form.q ? (
                                    <button
                                        type="button"
                                        className="mac-search-clear"
                                        onClick={() => navigateWith({ q: '' })}
                                        aria-label="Limpiar búsqueda"
                                    >
                                        <X size={13} />
                                    </button>
                                ) : (
                                    <kbd className="mac-kbd">/</kbd>
                                )}
                            </div>

                            <div className="mac-select-wrap">
                                <select
                                    value={form.categoria_id}
                                    className="mac-select"
                                    aria-label="Filtrar por categoría"
                                    onChange={(e) =>
                                        navigateWith({
                                            categoria_id: e.target.value,
                                            variante_id: '',
                                            agrupacion: e.target.value ? 'producto' : 'categoria',
                                        })
                                    }
                                >
                                    <option value="">Categorías</option>
                                    {categorias.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.nombre}
                                        </option>
                                    ))}
                                </select>
                                <span className="mac-select-chevron">
                                    <ChevronDown size={13} />
                                </span>
                            </div>

                            <div className="mac-select-wrap">
                                <select
                                    value={form.marca_id}
                                    onChange={(e) =>
                                        navigateWith({ marca_id: e.target.value, variante_id: '' })
                                    }
                                    className="mac-select"
                                    aria-label="Filtrar por marca"
                                >
                                    <option value="">Marcas</option>
                                    {marcas.map((m) => (
                                        <option key={m.id} value={m.id}>
                                            {m.nombre}
                                        </option>
                                    ))}
                                </select>
                                <span className="mac-select-chevron">
                                    <ChevronDown size={13} />
                                </span>
                            </div>

                            <div className="mac-select-wrap">
                                <select
                                    value={form.estado}
                                    onChange={(e) => navigateWith({ estado: e.target.value })}
                                    className="mac-select"
                                    aria-label="Filtrar por estado"
                                >
                                    <option value="">Todos los estados</option>
                                    <option value="disponible">Con stock</option>
                                    <option value="bajo">Stock bajo</option>
                                    <option value="agotado">Agotados</option>
                                </select>
                                <span className="mac-select-chevron">
                                    <ChevronDown size={13} />
                                </span>
                            </div>

                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={clearFilters}
                                    className="mac-btn mac-btn--ghost"
                                    title="Restablecer filtros"
                                >
                                    <RefreshCcw size={13.5} />
                                    <span>Limpiar</span>
                                </button>
                            )}

                            <div className="catalog-view-toggle" role="group" aria-label="Modo de vista">
                                <button
                                    type="button"
                                    className={viewMode === 'grid' ? 'is-active' : ''}
                                    onClick={() => changeViewMode('grid')}
                                    aria-label="Vista en cuadrícula"
                                    title="Cuadrícula"
                                >
                                    <LayoutGrid size={15} />
                                </button>
                                <button
                                    type="button"
                                    className={viewMode === 'list' ? 'is-active' : ''}
                                    onClick={() => changeViewMode('list')}
                                    aria-label="Vista en tabla"
                                    title="Lista"
                                >
                                    <List size={15} />
                                </button>
                            </div>
                        </form>

                        <InventoryCards
                            productos={productos}
                            viewMode={viewMode}
                            form={form}
                            navigateWith={navigateWith}
                            openAdjustModal={openAdjustModal}
                            number={number}
                            money={money}
                            canViewProducts={canViewProducts}
                            inventoryImageUrl={inventoryImageUrl}
                        />
                    </>
                ) : (
                    /* =====================================================================
                       SECTION 2: EXECUTIVE BI ANÁLISIS (Corporate Blue #004797)
                       ===================================================================== */
                    <div className="bi-board">
                        {/* TIER 1: Blue Title Block + 5 Underlined Flow Metrics */}
                        <section className="bi-top-strip" aria-label="Resumen ejecutivo del periodo">
                            <div className="bi-brand-banner">
                                <h2>
                                    Panel de Control de Inventario ·{' '}
                                    {flowKpis?.periodo_label || 'Periodo actual'}
                                </h2>

                                <div className="bi-period-select-wrap">
                                    <select
                                        aria-label="Periodo de análisis"
                                        value={form.periodo}
                                        onChange={(e) => navigateWith({ periodo: e.target.value })}
                                        className="bi-period-select"
                                    >
                                        {periodOptions.map((opt) => (
                                            <option key={opt.id} value={opt.id}>
                                                {opt.label}
                                            </option>
                                        ))}
                                    </select>
                                    <span className="bi-period-chevron">
                                        <ChevronDown size={13} />
                                    </span>
                                </div>
                            </div>

                            <div className="bi-kpis-row">
                                {biKpis.map((kpi) => (
                                    <div key={kpi.label} className="bi-kpi-col">
                                        <span className="bi-kpi-label">{kpi.label}</span>
                                        <strong className="bi-kpi-units">{kpi.unitsText}</strong>
                                        <span className="bi-kpi-money">{kpi.moneyText}</span>
                                    </div>
                                ))}
                            </div>
                        </section>

                        {/* TIER 2: Slicer | Análisis de Stock | Productos Ordenados */}
                        <div className="bi-middle-grid">
                            {/* Left Slicer */}
                            <aside className="bi-panel" aria-label="Selector rápido">
                                <div className="bi-slicer-head">
                                    <span className="bi-slicer-title">
                                        {form.agrupacion === 'producto' ? 'Productos' : 'Categorías'}
                                    </span>
                                    <div className="bi-slicer-tools">
                                        <button
                                            type="button"
                                            className={`bi-tool-btn ${form.agrupacion === 'categoria' ? 'is-active' : ''}`}
                                            title={
                                                form.agrupacion === 'producto'
                                                    ? 'Cambiar a Categorías'
                                                    : 'Cambiar a Productos'
                                            }
                                            onClick={() =>
                                                navigateWith({
                                                    agrupacion:
                                                        form.agrupacion === 'producto'
                                                            ? 'categoria'
                                                            : 'producto',
                                                    variante_id: '',
                                                })
                                            }
                                        >
                                            <SlidersHorizontal size={13} />
                                        </button>
                                        {(form.categoria_id || form.variante_id || form.marca_id || form.q) && (
                                            <button
                                                type="button"
                                                className="bi-tool-btn is-active"
                                                title="Limpiar selección"
                                                onClick={() =>
                                                    navigateWith({
                                                        categoria_id: '',
                                                        variante_id: '',
                                                        marca_id: '',
                                                        q: '',
                                                    })
                                                }
                                            >
                                                <RefreshCcw size={12.5} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="bi-slicer-list">
                                    {form.agrupacion === 'producto'
                                        ? slicerProducts.map((item) => {
                                              const hasSel = Boolean(form.variante_id);
                                              const active = String(form.variante_id) === String(item.id);
                                              return (
                                                  <button
                                                      key={item.id}
                                                      type="button"
                                                      onClick={() =>
                                                          navigateWith({
                                                              variante_id: active ? '' : String(item.id),
                                                          })
                                                      }
                                                      title={`${item.nombre} (${item.sku})`}
                                                      className={`bi-slicer-pill ${
                                                          active
                                                              ? 'is-active'
                                                              : hasSel
                                                                ? 'is-dimmed'
                                                                : ''
                                                      }`}
                                                  >
                                                      <span>{item.nombre}</span>
                                                      <small>{number(item.stock)}</small>
                                                  </button>
                                              );
                                          })
                                        : slicerCategories.map((cat) => {
                                              const hasSel = Boolean(form.categoria_id);
                                              const active = String(form.categoria_id) === String(cat.id);
                                              return (
                                                  <button
                                                      key={cat.id}
                                                      type="button"
                                                      onClick={() =>
                                                          navigateWith({
                                                              categoria_id: active ? '' : String(cat.id),
                                                              variante_id: '',
                                                              agrupacion: active ? 'categoria' : 'producto',
                                                          })
                                                      }
                                                      title={cat.nombre}
                                                      className={`bi-slicer-pill ${
                                                          active
                                                              ? 'is-active'
                                                              : hasSel
                                                                ? 'is-dimmed'
                                                                : ''
                                                      }`}
                                                  >
                                                      <span>{cat.nombre}</span>
                                                      <small>{number(cat.stock)}</small>
                                                  </button>
                                              );
                                          })}
                                </div>
                            </aside>

                            {/* Center: Análisis de Stock de Inventario */}
                            <section className="bi-panel" aria-label="Análisis de Stock de Inventario">
                                <div className="bi-section-head">
                                    <h3 className="bi-section-title">
                                        <GaugeIcon size={17} />
                                        <span>Análisis de Stock de Inventario</span>
                                    </h3>

                                    <div className="mac-select-wrap" style={{ minWidth: 128 }}>
                                        <select
                                            value={form.marca_id}
                                            onChange={(e) =>
                                                navigateWith({
                                                    marca_id: e.target.value,
                                                    variante_id: '',
                                                })
                                            }
                                            className="mac-select"
                                            style={{ height: 28, fontSize: 11.5 }}
                                            aria-label="Filtrar por marca"
                                        >
                                            <option value="">Todas las marcas</option>
                                            {marcas.map((m) => (
                                                <option key={m.id} value={m.id}>
                                                    {m.nombre}
                                                </option>
                                            ))}
                                        </select>
                                        <span className="mac-select-chevron">
                                            <ChevronDown size={12} />
                                        </span>
                                    </div>
                                </div>

                                <div className="bi-stat-pair">
                                    <div className="bi-split-metric">
                                        <div className="bi-navy-tag">Cantidad de Productos</div>
                                        <div className="bi-framed-val">
                                            {number(stockAnalysis?.cantidad ?? 0)}
                                        </div>
                                    </div>
                                    <div className="bi-split-metric">
                                        <div className="bi-navy-tag">Duración de Inventario (días)</div>
                                        <div className="bi-framed-val">
                                            {stockAnalysis?.duracion_dias !== null &&
                                            stockAnalysis?.duracion_dias !== undefined
                                                ? number(stockAnalysis.duracion_dias)
                                                : '—'}
                                        </div>
                                    </div>
                                </div>

                                <div className="bi-inspector-body">
                                    <div className="bi-product-preview">
                                        <div className="bi-preview-frame">
                                            {previewImage ? (
                                                <img
                                                    {...productImageProps(
                                                        inventoryImageUrl(previewImage),
                                                        240,
                                                        '88px'
                                                    )}
                                                    alt={stockAnalysis?.titulo || ''}
                                                    loading="lazy"
                                                    onError={imageFallback}
                                                />
                                            ) : (
                                                <Package size={30} />
                                            )}
                                        </div>
                                        <span className="bi-preview-caption" title={stockAnalysis?.titulo}>
                                            {stockAnalysis?.titulo || 'Catálogo general'}
                                        </span>
                                    </div>

                                    <div className="bi-inspector-right">
                                        <div className="bi-status-banner">
                                            <div className={`bi-status-check ${healthBanner.cls}`}>
                                                <HealthIcon size={20} strokeWidth={2.5} />
                                            </div>
                                            <div className="bi-status-text">{healthBanner.label}</div>
                                        </div>

                                        <div className="bi-thresholds-grid">
                                            <div className="bi-threshold-box">
                                                <span className="bi-threshold-cap">Stock Máximo</span>
                                                <strong className="bi-threshold-num">
                                                    {number(stockAnalysis?.stock_maximo ?? 0)}
                                                </strong>
                                            </div>
                                            <div className="bi-threshold-box">
                                                <span className="bi-threshold-cap">Stock Mínimo</span>
                                                <strong className="bi-threshold-num">
                                                    {number(stockAnalysis?.stock_minimo ?? 0)}
                                                </strong>
                                            </div>
                                            <div className="bi-threshold-box">
                                                <span className="bi-threshold-cap">Stock Seguridad</span>
                                                <strong className="bi-threshold-num">
                                                    {number(stockAnalysis?.stock_seguridad ?? 0)}
                                                </strong>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </section>

                            {/* Right: Cantidad de Productos Ordenados de Mayor a Menor */}
                            <section className="bi-panel" aria-label="Ranking visual de mayor a menor">
                                <div className="bi-section-head">
                                    <h3 className="bi-section-title">
                                        <Layers size={17} />
                                        <span>
                                            Cantidad de{' '}
                                            {form.agrupacion === 'producto' ? 'Productos' : 'Categorías'}{' '}
                                            Ordenados de Mayor a Menor
                                        </span>
                                    </h3>
                                </div>

                                <div className="bi-rank-tabs" role="tablist" aria-label="Criterio de orden">
                                    {rankTabs.map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={form.orden_top === tab.id}
                                            className={`bi-rank-tab ${form.orden_top === tab.id ? 'is-active' : ''}`}
                                            onClick={() => navigateWith({ orden_top: tab.id })}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>

                                {topItems.length > 0 ? (
                                    <div className="bi-showcase-strip">
                                        {topItems.map((item) => {
                                            const isSelected =
                                                (form.agrupacion === 'producto' &&
                                                    String(form.variante_id) === String(item.variante_id)) ||
                                                (form.agrupacion === 'categoria' &&
                                                    String(form.categoria_id) === String(item.categoria_id));
                                            return (
                                                <button
                                                    key={`${item.id}-${item.nombre}`}
                                                    type="button"
                                                    onClick={() => handleCardOrChartSelect(item)}
                                                    title={`${item.nombre} (${number(item.valor)} u. · ${Number(item.porcentaje ?? 0).toFixed(2)}%)`}
                                                    className={`bi-showcase-item ${isSelected ? 'is-selected' : ''}`}
                                                >
                                                    <div className="bi-showcase-thumb">
                                                        {item.imagen ? (
                                                            <img
                                                                {...productImageProps(
                                                                    inventoryImageUrl(item.imagen),
                                                                    180,
                                                                    '56px'
                                                                )}
                                                                alt=""
                                                                loading="lazy"
                                                                onError={imageFallback}
                                                            />
                                                        ) : (
                                                            <Package size={24} />
                                                        )}
                                                    </div>
                                                    <strong className="bi-showcase-val">
                                                        {number(item.valor)}
                                                    </strong>
                                                    <span className="bi-showcase-pct">
                                                        {Number(item.porcentaje ?? 0).toFixed(2)}%
                                                    </span>
                                                    <span className="bi-showcase-name">{item.nombre}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="inventory-chart-empty" style={{ minHeight: 160 }}>
                                        Sin registros para este criterio.
                                    </div>
                                )}
                            </section>
                        </div>

                        {/* TIER 3: 3 Bottom Visual BI Charts */}
                        <div className="bi-bottom-grid">
                            {/* Chart 1: Comparativa de Entradas y Salidas */}
                            <section className="bi-panel">
                                <div className="bi-section-head">
                                    <h3 className="bi-section-title">
                                        <BarChart3 size={17} />
                                        <span>
                                            Comparativa de Entradas y Salidas de{' '}
                                            {form.agrupacion === 'producto' ? 'Productos' : 'Categorías'}
                                        </span>
                                    </h3>
                                </div>
                                <div style={{ height: 248 }}>
                                    {comparativa.length ? (
                                        <ResponsiveContainer width="100%" height="100%">
                                            <ComposedChart
                                                data={comparativa.slice(0, 7)}
                                                margin={{ top: 22, right: 10, left: -14, bottom: 2 }}
                                            >
                                                <CartesianGrid stroke="#edf2f7" vertical={false} />
                                                <XAxis
                                                    dataKey="nombre"
                                                    tick={{ fontSize: 10.5, fill: '#475569' }}
                                                    interval={0}
                                                    tickFormatter={(v) =>
                                                        String(v).length > 11 ? `${String(v).slice(0, 10)}…` : v
                                                    }
                                                    height={30}
                                                />
                                                <YAxis tick={{ fontSize: 10.5, fill: '#64748b' }} width={36} />
                                                <Tooltip
                                                    contentStyle={tooltipStyle}
                                                    formatter={(val, name) => [number(val), name]}
                                                    labelFormatter={(_, payload) =>
                                                        payload?.[0]?.payload?.nombre_completo || ''
                                                    }
                                                />
                                                <Legend
                                                    verticalAlign="top"
                                                    align="center"
                                                    height={26}
                                                    wrapperStyle={{ fontSize: 11, top: 0 }}
                                                />
                                                <Bar
                                                    dataKey="entradas"
                                                    name="Suma de Entradas (Inv.)"
                                                    fill="#cbd5e1"
                                                    radius={[4, 4, 0, 0]}
                                                />
                                                <Bar
                                                    dataKey="salidas"
                                                    name="Suma de Salidas (Inv.)"
                                                    fill="#002d62"
                                                    radius={[4, 4, 0, 0]}
                                                />
                                                <Line
                                                    type="monotone"
                                                    dataKey="existencias"
                                                    name="Suma de Existencia"
                                                    stroke="#475569"
                                                    strokeWidth={2}
                                                    dot={{ r: 3.5, fill: '#004797', stroke: '#ffffff', strokeWidth: 1.5 }}
                                                    label={<ExistenceBadgeLabel />}
                                                />
                                            </ComposedChart>
                                        </ResponsiveContainer>
                                    ) : (
                                        <div className="inventory-chart-empty">Sin datos en este filtro.</div>
                                    )}
                                </div>
                            </section>

                            {/* Chart 2: Valor del Inventario Final */}
                            <section className="bi-panel">
                                <div className="bi-section-head" style={{ flexWrap: 'wrap' }}>
                                    <h3 className="bi-section-title">
                                        <DollarSign size={17} />
                                        <span>Valor del Inventario Final</span>
                                    </h3>

                                    <div className="bi-valuation-callouts">
                                        <span className="bi-callout-chip" title="Valorización total">
                                            <span className="bi-callout-icon">
                                                <DollarSign size={13} />
                                            </span>
                                            {money(flowKpis?.existencias?.valor ?? 0)}
                                        </span>
                                        <span className="bi-callout-chip" title="Existencias totales">
                                            <span className="bi-callout-icon bi-callout-icon--blue">
                                                <ClipboardList size={13} />
                                            </span>
                                            {number(flowKpis?.existencias?.unidades ?? 0)}
                                        </span>
                                    </div>
                                </div>

                                <div style={{ height: 248 }}>
                                    {comparativa.length ? (
                                        <ResponsiveContainer width="100%" height="100%">
                                            <BarChart
                                                layout="vertical"
                                                data={comparativa.slice(0, 7)}
                                                margin={{ top: 4, right: 54, left: 2, bottom: 4 }}
                                            >
                                                <CartesianGrid stroke="#edf2f7" horizontal={false} />
                                                <XAxis type="number" hide />
                                                <YAxis
                                                    type="category"
                                                    dataKey="nombre"
                                                    width={96}
                                                    tick={{ fontSize: 10.5, fill: '#334155' }}
                                                    tickFormatter={(v) =>
                                                        String(v).length > 14 ? `${String(v).slice(0, 13)}…` : v
                                                    }
                                                />
                                                <Tooltip
                                                    contentStyle={tooltipStyle}
                                                    formatter={(val) => [money(val), 'Valor Final']}
                                                    labelFormatter={(_, payload) =>
                                                        payload?.[0]?.payload?.nombre_completo || ''
                                                    }
                                                />
                                                <Bar
                                                    dataKey="valor_final"
                                                    name="Valor Final"
                                                    radius={[0, 4, 4, 0]}
                                                    barSize={16}
                                                >
                                                    {comparativa.slice(0, 7).map((entry, idx) => (
                                                        <Cell
                                                            key={entry.id || idx}
                                                            fill={idx % 2 === 0 ? '#002d62' : '#004797'}
                                                            style={{ cursor: 'pointer' }}
                                                            onClick={() => handleCardOrChartSelect(entry)}
                                                        />
                                                    ))}
                                                    <LabelList
                                                        dataKey="valor_final"
                                                        position="right"
                                                        formatter={(v) =>
                                                            Number(v || 0).toLocaleString('es-PE', {
                                                                maximumFractionDigits: 0,
                                                            })
                                                        }
                                                        style={{
                                                            fill: '#334155',
                                                            fontSize: 10.5,
                                                            fontWeight: 700,
                                                        }}
                                                    />
                                                </Bar>
                                            </BarChart>
                                        </ResponsiveContainer>
                                    ) : (
                                        <div className="inventory-chart-empty">Sin datos en este filtro.</div>
                                    )}
                                </div>
                            </section>

                            {/* Chart 3: Composición del Inventario */}
                            <section className="bi-panel">
                                <div className="bi-section-head">
                                    <h3 className="bi-section-title">
                                        <Boxes size={17} />
                                        <span>Composición del Inventario</span>
                                    </h3>
                                </div>

                                <div style={{ height: 248 }}>
                                    {treemapData.length > 0 ? (
                                        <ResponsiveContainer width="100%" height="100%">
                                            <Treemap
                                                data={treemapData}
                                                dataKey="size"
                                                stroke="#ffffff"
                                                content={<TreemapNode onSelectNode={handleCardOrChartSelect} />}
                                            >
                                                <Tooltip
                                                    contentStyle={tooltipStyle}
                                                    formatter={(_, __, item) => [
                                                        `${number(item?.payload?.existencias)} u. · ${money(item?.payload?.valor_final)}`,
                                                        item?.payload?.nombre_completo || item?.payload?.name,
                                                    ]}
                                                />
                                            </Treemap>
                                        </ResponsiveContainer>
                                    ) : (
                                        <div className="inventory-chart-empty">Sin existencias para graficar.</div>
                                    )}
                                </div>
                            </section>
                        </div>
                    </div>
                )}
            </div>

            {/* Quick Kardex Adjust Modal */}
            {adjustModal.open &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        className="mac-modal-backdrop"
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget) {
                                closeAdjustModal();
                            }
                        }}
                    >
                        <div
                            ref={modalRef}
                            className="mac-quicklook"
                            style={{ maxWidth: 460, overflow: 'visible' }}
                            role="dialog"
                            aria-modal="true"
                            aria-label="Registrar movimiento en Kardex"
                        >
                            <header className="mac-quicklook-bar">
                                <span className="mac-quicklook-title">Registrar movimiento</span>
                                <button
                                    type="button"
                                    className="mac-icon-action"
                                    onClick={closeAdjustModal}
                                    aria-label="Cerrar"
                                >
                                    <X size={15} />
                                </button>
                            </header>

                            <form
                                onSubmit={submitQuickAdjust}
                                style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}
                            >
                                {adjustError && (
                                    <div className="inventory-form-error" role="alert">
                                        {adjustError}
                                    </div>
                                )}
                                {adjustModal.label ? (
                                    <div className="mac-kv">
                                        <span className="mac-kv-label">Producto</span>
                                        <span className="mac-kv-value" style={{ whiteSpace: 'normal' }}>
                                            {adjustModal.label}
                                        </span>
                                        {adjustModal.disponible !== null &&
                                            adjustModal.disponible !== undefined && (
                                                <span className="inventory-helper">
                                                    Disponible actual: {number(adjustModal.disponible)} u.
                                                </span>
                                            )}
                                    </div>
                                ) : (
                                    <RemoteSelect
                                        label="Producto / SKU *"
                                        labelClassName="mac-label"
                                        endpoint="/admin/selectores/variantes"
                                        value={adjustModal.variante_id}
                                        onChange={(value) =>
                                            setAdjustModal((prev) => ({ ...prev, variante_id: value }))
                                        }
                                        getLabel={(row) => `${row.nombre} · ${row.sku}`}
                                    />
                                )}

                                <div className="mac-form-grid">
                                    <div className="mac-field">
                                        <span className="mac-label">Operación</span>
                                        <div className="mac-select-wrap" style={{ width: '100%' }}>
                                            <select
                                                value={adjustModal.tipo}
                                                onChange={(e) =>
                                                    setAdjustModal((prev) => ({
                                                        ...prev,
                                                        tipo: e.target.value,
                                                    }))
                                                }
                                                className="mac-select"
                                            >
                                                <option value="entrada">Entrada (+)</option>
                                                <option value="salida">Salida (−)</option>
                                                <option value="ajuste">Ajuste</option>
                                            </select>
                                            <span className="mac-select-chevron">
                                                <ChevronDown size={13.5} />
                                            </span>
                                        </div>
                                    </div>

                                    <label className="mac-field">
                                        <span className="mac-label">Cantidad *</span>
                                        <input
                                            type="number"
                                            min="1"
                                            required
                                            value={adjustModal.cantidad}
                                            onChange={(e) =>
                                                setAdjustModal((prev) => ({
                                                    ...prev,
                                                    cantidad: e.target.value,
                                                }))
                                            }
                                            className="mac-input"
                                        />
                                    </label>
                                </div>

                                {adjustModal.tipo === 'ajuste' && (
                                    <div className="mac-field">
                                        <span className="mac-label">Sentido</span>
                                        <div className="mac-seg-bar">
                                            <button
                                                type="button"
                                                className={`mac-seg-item ${adjustModal.operacion_ajuste === 'suma' ? 'is-active' : ''}`}
                                                onClick={() =>
                                                    setAdjustModal((prev) => ({
                                                        ...prev,
                                                        operacion_ajuste: 'suma',
                                                    }))
                                                }
                                            >
                                                Sumar (+)
                                            </button>
                                            <button
                                                type="button"
                                                className={`mac-seg-item ${adjustModal.operacion_ajuste === 'resta' ? 'is-active' : ''}`}
                                                onClick={() =>
                                                    setAdjustModal((prev) => ({
                                                        ...prev,
                                                        operacion_ajuste: 'resta',
                                                    }))
                                                }
                                            >
                                                Restar (−)
                                            </button>
                                        </div>
                                    </div>
                                )}

                                <label className="mac-field">
                                    <span className="mac-label">Motivo *</span>
                                    <input
                                        type="text"
                                        required
                                        maxLength={255}
                                        placeholder="Ej. Reposición / Conteo físico"
                                        value={adjustModal.motivo}
                                        onChange={(e) =>
                                            setAdjustModal((prev) => ({
                                                ...prev,
                                                motivo: e.target.value,
                                            }))
                                        }
                                        className="mac-input"
                                    />
                                </label>

                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                                    <button type="button" className="mac-btn" onClick={closeAdjustModal}>
                                        Cancelar
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={adjustModal.submitting || !adjustModal.variante_id}
                                        className="mac-btn mac-btn--primary"
                                    >
                                        {adjustModal.submitting ? 'Guardando…' : 'Guardar'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>,
                    document.body
                )}
        </AdminLayout>
    );
}

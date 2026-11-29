import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import RemoteSelect from '../../../Components/Admin/RemoteSelect';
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
} from 'recharts';
import {
    Package,
    ArrowRightLeft,
    Filter,
    RefreshCcw,
    Search,
    ExternalLink,
    CheckCircle2,
    AlertTriangle,
    AlertOctagon,
    TrendingUp,
    Clock,
    Layers,
    DollarSign,
    Plus,
    X,
    SlidersHorizontal,
} from 'lucide-react';

const TREEMAP_COLORS = ['#1e3a8a', '#1d4ed8', '#2563eb', '#3b82f6', '#4338ca', '#4f46e5', '#6366f1', '#0284c7', '#0ea5e9', '#38bdf8'];

function TreemapNode(props) {
    const { x, y, width, height, index, name, existencias, onSelectNode } = props;
    if (!width || !height || width < 4 || height < 4) return null;
    const fill = TREEMAP_COLORS[index % TREEMAP_COLORS.length];
    const showText = width > 68 && height > 38;
    const maxChars = Math.max(6, Math.floor((width - 16) / 6.8));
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
                        x={x + 8}
                        y={y + 19}
                        fill="#ffffff"
                        stroke="none"
                        fontFamily="Inter, system-ui, -apple-system, sans-serif"
                        fontSize={11.5}
                        fontWeight={600}
                        style={{ pointerEvents: 'none' }}
                    >
                        {displayName}
                    </text>
                    {height > 46 && (
                        <text
                            x={x + 8}
                            y={y + 36}
                            fill="#e2e8f0"
                            stroke="none"
                            fontFamily="Inter, system-ui, -apple-system, sans-serif"
                            fontSize={11}
                            fontWeight={500}
                            style={{ pointerEvents: 'none' }}
                        >
                            {Number(existencias || 0).toLocaleString('es-PE')} u.
                        </text>
                    )}
                </>
            )}
        </g>
    );
}

export default function Dashboard({
    logoUrl,
    productos,
    categorias = [],
    marcas = [],
    flowKpis,
    stockAnalysis,
    topItems = [],
    comparativa = [],
    slicerCategories = [],
    slicerProducts = [],
    filters = {},
    usuario_nombre,
}) {
    const { flash, errors: pageErrors } = usePage().props;

    const [form, setForm] = useState({
        categoria_id: filters.categoria_id || '',
        marca_id: filters.marca_id || '',
        variante_id: filters.variante_id || '',
        q: filters.q || '',
        periodo: filters.periodo || 'mes_actual',
        orden_top: filters.orden_top || 'existencias',
        agrupacion: filters.agrupacion || 'categoria',
    });

    // Modal de ajuste rápido de Kardex desde el mismo panel
    const [adjustModal, setAdjustModal] = useState({
        open: false,
        variante_id: '',
        label: '',
        tipo: 'entrada',
        operacion_ajuste: 'suma',
        cantidad: 1,
        motivo: '',
        submitting: false,
    });

    const money = (value) =>
        Number(value || 0).toLocaleString('es-PE', { style: 'currency', currency: 'PEN' });
    const number = (value) => Number(value || 0).toLocaleString('es-PE');

    const navigateWith = (patch) => {
        const next = { ...form, ...patch };
        setForm(next);
        const query = Object.fromEntries(
            Object.entries(next).filter(([, v]) => v !== '' && v !== null && v !== undefined)
        );
        router.get('/admin/inventario', query, { preserveState: true, preserveScroll: true, replace: true });
    };

    const applySearchForm = (e) => {
        e.preventDefault();
        navigateWith({});
    };

    const clearFilters = () => {
        const reset = {
            categoria_id: '',
            marca_id: '',
            variante_id: '',
            q: '',
            periodo: form.periodo,
            orden_top: 'existencias',
            agrupacion: 'categoria',
        };
        setForm(reset);
        router.get('/admin/inventario', { periodo: form.periodo }, { preserveState: true, preserveScroll: true });
    };

    const openAdjustModal = (row = null) => {
        setAdjustModal({
            open: true,
            variante_id: row?.id ? String(row.id) : (stockAnalysis?.variante_id ? String(stockAnalysis.variante_id) : ''),
            label: row ? `${row.producto_nombre} (${row.sku})` : (stockAnalysis?.variante_id ? stockAnalysis.titulo : ''),
            tipo: 'entrada',
            operacion_ajuste: 'suma',
            cantidad: 1,
            motivo: '',
            submitting: false,
        });
    };

    const submitQuickAdjust = (e) => {
        e.preventDefault();
        if (!adjustModal.variante_id) return;
        setAdjustModal((prev) => ({ ...prev, submitting: true }));
        router.post(
            '/admin/inventario/movimientos',
            {
                variante_id: adjustModal.variante_id,
                tipo: adjustModal.tipo,
                operacion_ajuste: adjustModal.operacion_ajuste,
                cantidad: adjustModal.cantidad,
                motivo: adjustModal.motivo,
                operation_key: crypto.randomUUID(),
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setAdjustModal((prev) => ({ ...prev, open: false, submitting: false }));
                },
                onError: () => {
                    setAdjustModal((prev) => ({ ...prev, submitting: false }));
                },
            }
        );
    };

    const flowCards = [
        {
            label: 'Inventario Inicial',
            units: flowKpis?.inicial?.unidades ?? 0,
            value: flowKpis?.inicial?.valor ?? 0,
            accent: 'border-b-indigo-600',
            textTone: 'text-slate-900',
        },
        {
            label: 'Entradas',
            units: flowKpis?.entradas?.unidades ?? 0,
            value: flowKpis?.entradas?.valor ?? 0,
            accent: 'border-b-emerald-600',
            textTone: 'text-emerald-700',
        },
        {
            label: 'Salidas (Ventas)',
            units: flowKpis?.salidas?.unidades ?? 0,
            value: flowKpis?.salidas?.valor ?? 0,
            accent: 'border-b-rose-600',
            textTone: 'text-rose-700',
        },
        {
            label: 'Ajustes de Inventario',
            units: flowKpis?.ajustes?.unidades ?? 0,
            value: flowKpis?.ajustes?.valor ?? 0,
            accent: 'border-b-amber-500',
            textTone: 'text-slate-900',
        },
        {
            label: 'Existencias',
            units: flowKpis?.existencias?.unidades ?? 0,
            value: flowKpis?.existencias?.valor ?? 0,
            sub:
                (flowKpis?.existencias?.reservadas ?? 0) > 0
                    ? `${number(flowKpis.existencias.disponibles)} disp. · ${number(flowKpis.existencias.reservadas)} res.`
                    : null,
            accent: 'border-b-blue-700',
            textTone: 'text-blue-800',
        },
    ];

    const sortTabs = [
        { id: 'existencias', label: 'Existencias' },
        { id: 'entradas', label: 'Entradas' },
        { id: 'salidas', label: 'Salidas (Ventas)' },
        { id: 'ajustes', label: 'Ajustes' },
        { id: 'inicial', label: 'Inv. Inicial' },
    ];

    const periodOptions = [
        { id: 'mes_actual', label: 'Este mes' },
        { id: 'mes_anterior', label: 'Mes anterior' },
        { id: '30d', label: 'Últimos 30 días' },
        { id: '90d', label: 'Últimos 90 días' },
        { id: 'todo', label: 'Todo el historial' },
    ];

    const statusBadge = (() => {
        const tone = stockAnalysis?.estado?.tone || 'green';
        const label = stockAnalysis?.estado?.label || 'Stock Óptimo';
        if (tone === 'red') {
            return {
                wrap: 'bg-rose-50 border-rose-200 text-rose-800',
                iconWrap: 'bg-rose-600 text-white',
                Icon: AlertOctagon,
                label,
            };
        }
        if (tone === 'amber') {
            return {
                wrap: 'bg-amber-50 border-amber-200 text-amber-800',
                iconWrap: 'bg-amber-500 text-white',
                Icon: AlertTriangle,
                label,
            };
        }
        if (tone === 'blue') {
            return {
                wrap: 'bg-sky-50 border-sky-200 text-sky-800',
                iconWrap: 'bg-sky-600 text-white',
                Icon: TrendingUp,
                label,
            };
        }
        return {
            wrap: 'bg-emerald-50 border-emerald-200 text-emerald-800',
            iconWrap: 'bg-emerald-600 text-white',
            Icon: CheckCircle2,
            label,
        };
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

    const hasActiveFilters = Boolean(form.categoria_id || form.marca_id || form.variante_id || form.q);

    return (
        <AdminLayout logoUrl={logoUrl} usuario_nombre={usuario_nombre}>
            <Head title="Panel de Control de Inventario" />
            <main className="p-4 lg:p-6 max-w-[1640px] mx-auto min-h-screen bg-slate-100/80 space-y-5">
                {(flash?.success || pageErrors?.error || flash?.error) && (
                    <div
                        className={`px-4 py-3 rounded-xl border text-sm font-medium ${
                            flash?.success
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : 'bg-rose-50 border-rose-200 text-rose-800'
                        }`}
                    >
                        {flash?.success || pageErrors?.error || flash?.error}
                    </div>
                )}

                {/* Fila 1: Banner Título + 5 KPIs de Flujo (Estilo BI) */}
                <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                    <div className="xl:col-span-3 bg-gradient-to-br from-[#0f295c] via-[#1e3a8a] to-[#312e81] text-white rounded-2xl p-5 shadow-md flex flex-col justify-between">
                        <div>
                            <span className="text-[11px] uppercase tracking-wider font-semibold text-blue-200">
                                {flowKpis?.periodo_label || 'Periodo actual'}
                            </span>
                            <h1 className="text-xl font-bold leading-snug mt-1">
                                Panel de Control de Inventario
                            </h1>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                            <select
                                aria-label="Periodo de análisis"
                                value={form.periodo}
                                onChange={(e) => navigateWith({ periodo: e.target.value })}
                                className="bg-white/15 hover:bg-white/20 text-white text-xs font-medium rounded-lg px-2.5 py-1.5 border border-white/20 focus:outline-none focus:ring-2 focus:ring-white/40"
                            >
                                {periodOptions.map((opt) => (
                                    <option key={opt.id} value={opt.id} className="text-slate-900">
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                            <button
                                type="button"
                                onClick={() => openAdjustModal(null)}
                                className="inline-flex items-center gap-1 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                            >
                                <Plus className="w-3.5 h-3.5" /> Ajuste
                            </button>
                            <Link
                                href="/admin/inventario/movimientos"
                                className="inline-flex items-center gap-1 bg-white/15 hover:bg-white/25 text-white text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors"
                            >
                                <ArrowRightLeft className="w-3.5 h-3.5" /> Kardex
                            </Link>
                        </div>
                    </div>

                    <div className="xl:col-span-9 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        {flowCards.map((card) => (
                            <div
                                key={card.label}
                                className={`bg-white rounded-2xl p-4 shadow-sm border border-slate-200/80 border-b-4 ${card.accent} flex flex-col justify-between`}
                            >
                                <span className="text-xs font-semibold text-slate-500">{card.label}</span>
                                <div className="my-2">
                                    <div className={`text-2xl lg:text-[26px] font-extrabold tracking-tight ${card.textTone}`}>
                                        {number(card.units)}
                                    </div>
                                    <div className="text-xs font-semibold text-slate-500 mt-0.5">
                                        {money(card.value)}
                                    </div>
                                </div>
                                {card.sub ? (
                                    <div className="text-[11px] font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md w-fit">
                                        {card.sub}
                                    </div>
                                ) : (
                                    <div className="text-[11px] text-slate-400">Unidades / Valor</div>
                                )}
                            </div>
                        ))}
                    </div>
                </section>

                {/* Barra compacta de filtros avanzados */}
                <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-3.5">
                    <form onSubmit={applySearchForm} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                        <div className="md:col-span-3">
                            <label className="text-xs font-semibold text-slate-500 block mb-1">Buscar producto o SKU</label>
                            <div className="relative">
                                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                                <input
                                    maxLength={100}
                                    value={form.q}
                                    onChange={(e) => setForm({ ...form, q: e.target.value })}
                                    className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    placeholder="Ej: Taladro, GWS..."
                                />
                            </div>
                        </div>
                        <div className="md:col-span-2">
                            <label className="text-xs font-semibold text-slate-500 block mb-1">Marca</label>
                            <select
                                className="w-full py-1.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                value={form.marca_id}
                                onChange={(e) => navigateWith({ marca_id: e.target.value, variante_id: '' })}
                            >
                                <option value="">Todas las marcas</option>
                                {marcas.map((m) => (
                                    <option key={m.id} value={m.id}>
                                        {m.nombre}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="md:col-span-3">
                            <RemoteSelect
                                label="Producto específico"
                                labelClassName="text-xs font-semibold text-slate-500 block mb-1"
                                endpoint="/admin/selectores/variantes"
                                value={form.variante_id}
                                onChange={(value) => navigateWith({ variante_id: value })}
                                params={{ categoria_id: form.categoria_id, marca_id: form.marca_id }}
                                getLabel={(row) => `${row.nombre} · ${row.sku}`}
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="text-xs font-semibold text-slate-500 block mb-1">Agrupar gráficos por</label>
                            <div className="inline-flex w-full rounded-lg border border-slate-300 p-0.5 bg-slate-50">
                                <button
                                    type="button"
                                    onClick={() => navigateWith({ agrupacion: 'categoria' })}
                                    className={`flex-1 text-xs font-semibold py-1 rounded-md transition-colors cursor-pointer ${
                                        form.agrupacion === 'categoria'
                                            ? 'bg-[#1e3a8a] text-white shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Categorías
                                </button>
                                <button
                                    type="button"
                                    onClick={() => navigateWith({ agrupacion: 'producto' })}
                                    className={`flex-1 text-xs font-semibold py-1 rounded-md transition-colors cursor-pointer ${
                                        form.agrupacion === 'producto'
                                            ? 'bg-[#1e3a8a] text-white shadow-sm'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Productos
                                </button>
                            </div>
                        </div>
                        <div className="md:col-span-2 flex items-center justify-end gap-2">
                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={clearFilters}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                                >
                                    <RefreshCcw className="w-3.5 h-3.5" /> Limpiar
                                </button>
                            )}
                            <button
                                type="submit"
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer"
                            >
                                <Filter className="w-3.5 h-3.5" /> Aplicar
                            </button>
                        </div>
                    </form>
                </section>

                {/* Fila 2: Slicer Lateral + Análisis de Stock + Ordenados de Mayor a Menor */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                    {/* Columna 1: Slicer lateral interactivo (estilo botones morados/azules) */}
                    <aside className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-3.5 flex flex-col">
                        <div className="flex items-center justify-between mb-2.5">
                            <span className="text-xs font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1.5">
                                <SlidersHorizontal className="w-3.5 h-3.5 text-blue-700" />
                                {form.agrupacion === 'producto' ? 'Productos' : 'Categorías'}
                            </span>
                            {(form.categoria_id || form.variante_id) && (
                                <button
                                    type="button"
                                    onClick={() => navigateWith({ categoria_id: '', variante_id: '', agrupacion: 'categoria' })}
                                    className="text-[11px] text-blue-600 hover:underline font-medium cursor-pointer"
                                >
                                    Ver todo
                                </button>
                            )}
                        </div>
                        <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
                            <button
                                type="button"
                                onClick={() => navigateWith({ categoria_id: '', variante_id: '' })}
                                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer flex justify-between items-center ${
                                    !form.categoria_id && !form.variante_id
                                        ? 'bg-[#1e3a8a] text-white shadow-sm'
                                        : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-800'
                                }`}
                            >
                                <span>Todas</span>
                            </button>

                            {form.agrupacion === 'producto'
                                ? slicerProducts.map((item) => {
                                      const active = String(form.variante_id) === String(item.id);
                                      return (
                                          <button
                                              key={item.id}
                                              type="button"
                                              onClick={() => navigateWith({ variante_id: active ? '' : String(item.id) })}
                                              title={`${item.nombre} (${item.sku})`}
                                              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer flex justify-between items-center gap-2 ${
                                                  active
                                                      ? 'bg-[#3730a3] text-white shadow-sm'
                                                      : 'bg-indigo-50/70 text-slate-700 hover:bg-indigo-100'
                                              }`}
                                          >
                                              <span className="truncate">{item.nombre}</span>
                                              <span className={`text-[10px] px-1.5 py-0.5 rounded ${active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'}`}>
                                                  {number(item.stock)}
                                              </span>
                                          </button>
                                      );
                                  })
                                : slicerCategories.map((cat) => {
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
                                              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer flex justify-between items-center gap-2 ${
                                                  active
                                                      ? 'bg-[#3730a3] text-white shadow-sm'
                                                      : 'bg-indigo-50/70 text-slate-700 hover:bg-indigo-100'
                                              }`}
                                          >
                                              <span className="truncate">{cat.nombre}</span>
                                              <span className={`text-[10px] px-1.5 py-0.5 rounded ${active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'}`}>
                                                  {number(cat.stock)}
                                              </span>
                                          </button>
                                      );
                                  })}
                        </div>
                    </aside>

                    {/* Columna 2: Análisis de Stock de Inventario */}
                    <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex flex-col justify-between">
                        <div>
                            <div className="flex items-center justify-between gap-2 mb-3">
                                <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                                    <TrendingUp className="w-4 h-4 text-blue-700" />
                                    Análisis de Stock de Inventario
                                </h2>
                                {stockAnalysis?.producto_id && (
                                    <Link
                                        href={`/admin/products/${stockAnalysis.producto_id}`}
                                        className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                                    >
                                        Ficha <ExternalLink className="w-3 h-3" />
                                    </Link>
                                )}
                            </div>

                            {/* Tarjetas Cantidad y Duración */}
                            <div className="grid grid-cols-2 gap-3 mb-4">
                                <div className="border border-slate-200 rounded-xl p-2.5 flex items-center justify-between bg-slate-50/60">
                                    <span className="text-[11px] font-bold text-[#0f295c] uppercase leading-tight">
                                        Stock<br />Disponible
                                    </span>
                                    <span className="text-xl font-extrabold text-slate-900">
                                        {number(stockAnalysis?.cantidad ?? 0)}
                                    </span>
                                </div>
                                <div className="border border-slate-200 rounded-xl p-2.5 flex items-center justify-between bg-slate-50/60">
                                    <span className="text-[11px] font-bold text-[#0f295c] uppercase leading-tight flex items-center gap-1">
                                        <Clock className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                                        Duración<br />(días)
                                    </span>
                                    <span className="text-xl font-extrabold text-slate-900">
                                        {stockAnalysis?.duracion_dias !== null && stockAnalysis?.duracion_dias !== undefined
                                            ? number(stockAnalysis.duracion_dias)
                                            : '—'}
                                    </span>
                                </div>
                            </div>

                            {/* Centro: Imagen + Semáforo */}
                            <div className="grid grid-cols-12 gap-3 items-center my-2">
                                <div className="col-span-5 flex flex-col items-center justify-center p-2 bg-slate-50 rounded-xl border border-slate-100">
                                    {stockAnalysis?.imagen ? (
                                        <img
                                            src={stockAnalysis.imagen}
                                            alt={stockAnalysis.titulo}
                                            className="w-24 h-24 object-contain rounded-lg"
                                        />
                                    ) : (
                                        <Package className="w-16 h-16 text-slate-300 my-4" />
                                    )}
                                    <p className="text-xs font-bold text-slate-800 text-center mt-2 line-clamp-2">
                                        {stockAnalysis?.titulo}
                                    </p>
                                    <span className="text-[11px] text-slate-400 text-center">
                                        {stockAnalysis?.subtitulo}
                                    </span>
                                </div>

                                <div className="col-span-7 space-y-2.5">
                                    <div className={`border rounded-xl p-3 flex items-center gap-3 ${statusBadge.wrap}`}>
                                        <div className={`p-2 rounded-lg ${statusBadge.iconWrap}`}>
                                            <statusBadge.Icon className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <div className="text-[11px] uppercase font-semibold opacity-75">
                                                Estado actual
                                            </div>
                                            <div className="text-base font-extrabold">{statusBadge.label}</div>
                                        </div>
                                    </div>
                                    <div className="text-xs text-slate-500 flex justify-between px-1">
                                        <span>Stock físico: <strong>{number(stockAnalysis?.fisico ?? 0)}</strong></span>
                                        <span>Reservado web: <strong>{number(stockAnalysis?.reservado ?? 0)}</strong></span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 3 métricas inferiores: Máximo, Mínimo, Seguridad */}
                        <div className="grid grid-cols-3 gap-2.5 mt-4">
                            <div className="rounded-xl border border-slate-200 overflow-hidden text-center">
                                <div className="bg-[#0f295c] text-white text-[11px] font-semibold py-1.5 px-1">
                                    Stock Máximo
                                </div>
                                <div className="py-2 text-lg font-extrabold text-slate-800 bg-white">
                                    {number(stockAnalysis?.stock_maximo ?? 0)}
                                </div>
                            </div>
                            <div className="rounded-xl border border-slate-200 overflow-hidden text-center">
                                <div className="bg-[#0f295c] text-white text-[11px] font-semibold py-1.5 px-1">
                                    Stock Mínimo
                                </div>
                                <div className="py-2 text-lg font-extrabold text-slate-800 bg-white">
                                    {number(stockAnalysis?.stock_minimo ?? 0)}
                                </div>
                            </div>
                            <div className="rounded-xl border border-slate-200 overflow-hidden text-center">
                                <div className="bg-[#0f295c] text-white text-[11px] font-semibold py-1.5 px-1">
                                    Stock Seguridad
                                </div>
                                <div className="py-2 text-lg font-extrabold text-slate-800 bg-white">
                                    {number(stockAnalysis?.stock_seguridad ?? 0)}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Columna 3: Productos / Categorías Ordenados de Mayor a Menor */}
                    <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex flex-col justify-between">
                        <div>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                                <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                                    <Layers className="w-4 h-4 text-indigo-700" />
                                    {form.agrupacion === 'producto' ? 'Productos' : 'Categorías'} Ordenados de Mayor a Menor
                                </h2>
                                <span className="text-[11px] text-slate-400">Haz clic en una tarjeta para filtrar</span>
                            </div>

                            {/* Selector de criterio (tabs estilo barra morada) */}
                            <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1.5 rounded-xl mb-4">
                                {sortTabs.map((tab) => {
                                    const active = form.orden_top === tab.id;
                                    return (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => navigateWith({ orden_top: tab.id })}
                                            className={`flex-1 min-w-[90px] py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                                                active
                                                    ? 'bg-[#3730a3] text-white shadow-sm'
                                                    : 'text-slate-600 hover:bg-white hover:text-slate-900'
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Grilla de tarjetas con imagen + cantidad + % */}
                            {topItems.length > 0 ? (
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7 gap-2.5">
                                    {topItems.map((item) => {
                                        const isSelected =
                                            (form.agrupacion === 'producto' && String(form.variante_id) === String(item.variante_id)) ||
                                            (form.agrupacion === 'categoria' && String(form.categoria_id) === String(item.categoria_id));
                                        return (
                                            <button
                                                key={`${item.id}-${item.nombre}`}
                                                type="button"
                                                onClick={() => handleCardOrChartSelect(item)}
                                                className={`group text-center rounded-xl border p-2.5 transition-all cursor-pointer flex flex-col items-center justify-between ${
                                                    isSelected
                                                        ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/30'
                                                        : 'border-slate-200 bg-slate-50/40 hover:bg-white hover:border-blue-300 hover:shadow-sm'
                                                }`}
                                            >
                                                <div className="w-16 h-16 flex items-center justify-center mb-2">
                                                    {item.imagen ? (
                                                        <img
                                                            src={item.imagen}
                                                            alt={item.nombre}
                                                            className="max-w-full max-h-full object-contain group-hover:scale-105 transition-transform"
                                                        />
                                                    ) : (
                                                        <Package className="w-10 h-10 text-slate-300" />
                                                    )}
                                                </div>
                                                <div>
                                                    <div className="text-base font-extrabold text-slate-900 leading-tight">
                                                        {number(item.valor)}
                                                    </div>
                                                    <div className="text-xs font-bold text-indigo-700 mt-0.5">
                                                        {item.porcentaje.toFixed(1)}%
                                                    </div>
                                                    <div
                                                        className="text-[11px] font-medium text-slate-600 mt-1 line-clamp-2 leading-tight"
                                                        title={item.nombre}
                                                    >
                                                        {item.nombre}
                                                    </div>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="py-16 text-center text-slate-400 text-sm">
                                    No hay registros suficientes para el filtro seleccionado.
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* Fila 3: 3 Gráficos Interactivos (Comparativa + Valor Final + Treemap) */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* Gráfico 1: Comparativa de Entradas, Salidas y Existencias */}
                    <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4">
                        <h3 className="text-sm font-bold text-slate-800 mb-2">
                            Comparativa de Entradas, Salidas y Existencias
                        </h3>
                        <div className="h-80">
                            <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={comparativa} margin={{ top: 6, right: 14, left: 16, bottom: 16 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                    <XAxis
                                        dataKey="nombre"
                                        tick={{ fontSize: 10.5, fill: '#475569' }}
                                        interval={0}
                                        angle={-25}
                                        textAnchor="end"
                                        height={74}
                                    />
                                    <YAxis tick={{ fontSize: 11, fill: '#475569' }} width={40} />
                                    <Tooltip
                                        formatter={(val, name) => [number(val), name]}
                                        labelFormatter={(_, payload) => payload?.[0]?.payload?.nombre_completo || ''}
                                    />
                                    <Legend verticalAlign="top" align="right" height={30} wrapperStyle={{ fontSize: 11 }} />
                                    <Bar dataKey="entradas" name="Entradas" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                                    <Bar dataKey="salidas" name="Salidas" fill="#1e3a8a" radius={[4, 4, 0, 0]} />
                                    <Line
                                        type="monotone"
                                        dataKey="existencias"
                                        name="Existencias"
                                        stroke="#4338ca"
                                        strokeWidth={2.5}
                                        dot={{ r: 3.5, fill: '#4338ca' }}
                                    />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Gráfico 2: Valor del Inventario Final */}
                    <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex flex-col">
                        <div className="flex items-start justify-between gap-2 mb-2">
                            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                                <DollarSign className="w-4 h-4 text-emerald-600" />
                                Valor del Inventario Final
                            </h3>
                            <div className="flex gap-2">
                                <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1 text-right">
                                    <div className="text-[10px] font-semibold text-emerald-700 uppercase">Valor Total</div>
                                    <div className="text-xs font-extrabold text-emerald-900">
                                        {money(flowKpis?.existencias?.valor ?? 0)}
                                    </div>
                                </div>
                                <div className="bg-blue-50 border border-blue-200 rounded-lg px-2.5 py-1 text-right">
                                    <div className="text-[10px] font-semibold text-blue-700 uppercase">Unidades</div>
                                    <div className="text-xs font-extrabold text-blue-900">
                                        {number(flowKpis?.existencias?.unidades ?? 0)}
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="h-72 flex-1">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart
                                    layout="vertical"
                                    data={comparativa.slice(0, 7)}
                                    margin={{ top: 8, right: 20, left: 6, bottom: 5 }}
                                >
                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                                    <XAxis
                                        type="number"
                                        tickCount={4}
                                        tick={{ fontSize: 10.5, fill: '#475569' }}
                                        tickFormatter={(v) => (v >= 1000 ? `S/${(v / 1000).toFixed(0)}k` : `S/${v}`)}
                                    />
                                    <YAxis
                                        type="category"
                                        dataKey="nombre"
                                        width={125}
                                        tick={{ fontSize: 10.5, fill: '#334155' }}
                                    />
                                    <Tooltip
                                        formatter={(val) => [money(val), 'Valor final']}
                                        labelFormatter={(_, payload) => payload?.[0]?.payload?.nombre_completo || ''}
                                    />
                                    <Bar dataKey="valor_final" name="Valor Final" radius={[0, 6, 6, 0]}>
                                        {comparativa.slice(0, 7).map((entry, idx) => (
                                            <Cell
                                                key={entry.id || idx}
                                                fill={TREEMAP_COLORS[idx % TREEMAP_COLORS.length]}
                                                style={{ cursor: 'pointer' }}
                                                onClick={() => handleCardOrChartSelect(entry)}
                                            />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Gráfico 3: Composición del Inventario (Treemap) */}
                    <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex flex-col">
                        <h3 className="text-sm font-bold text-slate-800 mb-3">Composición del Inventario</h3>
                        <div className="h-72 flex-1">
                            {treemapData.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                    <Treemap
                                        data={treemapData}
                                        dataKey="size"
                                        stroke="#fff"
                                        content={<TreemapNode onSelectNode={handleCardOrChartSelect} />}
                                    >
                                        <Tooltip
                                            formatter={(_, __, item) => [
                                                `${number(item?.payload?.existencias)} u. · ${money(item?.payload?.valor_final)}`,
                                                item?.payload?.nombre_completo || item?.payload?.name,
                                            ]}
                                        />
                                    </Treemap>
                                </ResponsiveContainer>
                            ) : (
                                <div className="h-full flex items-center justify-center text-slate-400 text-xs">
                                    Sin existencias para graficar
                                </div>
                            )}
                        </div>
                    </div>
                </section>

                {/* Fila 4: Tabla Operativa del Catálogo */}
                <section className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap justify-between items-center gap-3">
                        <h2 className="text-base font-bold text-slate-800">
                            Detalle Operativo del Catálogo{' '}
                            <span className="text-slate-400 font-normal text-sm ml-1">
                                ({number(productos.total)} variantes)
                            </span>
                        </h2>
                        <button
                            type="button"
                            onClick={() => openAdjustModal(null)}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#1e3a8a] hover:bg-blue-900 text-white px-3.5 py-2 rounded-lg cursor-pointer"
                        >
                            <Plus className="w-4 h-4" /> Registrar Movimiento
                        </button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-xs uppercase tracking-wider">
                                    <th className="px-5 py-3 font-semibold">Producto</th>
                                    <th className="px-4 py-3 font-semibold">SKU</th>
                                    <th className="px-4 py-3 font-semibold text-right">Stock / Disp.</th>
                                    <th className="px-4 py-3 font-semibold text-right">Mínimo</th>
                                    <th className="px-4 py-3 font-semibold text-right">Costo</th>
                                    <th className="px-4 py-3 font-semibold text-right">Precio Venta</th>
                                    <th className="px-4 py-3 font-semibold text-right">Vendidos</th>
                                    <th className="px-5 py-3 font-semibold text-right">Acción</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {productos.data.map((p) => {
                                    const disp = Math.max(0, Number(p.stock) - Number(p.reservado || 0));
                                    return (
                                        <tr key={p.id} className="hover:bg-slate-50/80 transition-colors group">
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center gap-3">
                                                    {p.imagen ? (
                                                        <img
                                                            src={p.imagen}
                                                            alt={p.producto_nombre}
                                                            className="w-9 h-9 rounded-lg object-contain border border-slate-200 bg-white p-0.5 shrink-0"
                                                        />
                                                    ) : (
                                                        <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                                                            <Package className="w-4 h-4" />
                                                        </div>
                                                    )}
                                                    <div>
                                                        <Link
                                                            href={`/admin/products/${p.producto_id}`}
                                                            className="text-blue-700 font-semibold hover:text-blue-900 inline-flex items-center gap-1"
                                                        >
                                                            {p.producto_nombre}
                                                            <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                                                        </Link>
                                                        <div className="text-xs text-slate-400">
                                                            {p.categoria || 'Sin categoría'} · {p.marca || 'Sin marca'}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5 text-slate-600 font-mono text-xs">{p.sku}</td>
                                            <td className="px-4 py-3.5 text-right">
                                                <span
                                                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                                        disp <= p.stock_minimo
                                                            ? 'bg-rose-100 text-rose-700'
                                                            : 'bg-emerald-100 text-emerald-700'
                                                    }`}
                                                >
                                                    {number(p.stock)}
                                                </span>
                                                {Number(p.reservado || 0) > 0 && (
                                                    <div className="text-[11px] text-amber-600 mt-0.5">
                                                        {number(disp)} disp. ({number(p.reservado)} res.)
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-4 py-3.5 text-right text-slate-500">{number(p.stock_minimo)}</td>
                                            <td className="px-4 py-3.5 text-right font-medium text-slate-700">{money(p.precio_compra)}</td>
                                            <td className="px-4 py-3.5 text-right font-semibold text-slate-900">{money(p.precio)}</td>
                                            <td className="px-4 py-3.5 text-right text-slate-600">{number(p.unidades_vendidas)}</td>
                                            <td className="px-5 py-3.5 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => openAdjustModal(p)}
                                                    className="px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg cursor-pointer"
                                                >
                                                    Ajustar
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                                {!productos.data.length && (
                                    <tr>
                                        <td colSpan="8" className="px-6 py-12 text-center text-slate-500">
                                            <Package className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                                            <p className="font-semibold">No se encontraron productos</p>
                                            <p className="text-xs">Prueba limpiando o ajustando los filtros activos.</p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {productos.links && productos.links.length > 3 && (
                        <div className="px-6 py-4 border-t border-slate-200 flex justify-center">
                            <nav className="inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                                {productos.links.map((link, i) =>
                                    link.url ? (
                                        <Link
                                            key={i}
                                            href={link.url}
                                            preserveScroll
                                            className={`relative inline-flex items-center px-3.5 py-2 border text-xs font-semibold ${
                                                link.active
                                                    ? 'z-10 bg-blue-50 border-blue-600 text-blue-700'
                                                    : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                                            } ${i === 0 ? 'rounded-l-md' : ''} ${i === productos.links.length - 1 ? 'rounded-r-md' : ''}`}
                                        >
                                            <span dangerouslySetInnerHTML={{ __html: link.label }} />
                                        </Link>
                                    ) : (
                                        <span
                                            key={i}
                                            className={`relative inline-flex items-center px-3.5 py-2 border border-slate-300 bg-white text-xs font-medium text-slate-300 ${
                                                i === 0 ? 'rounded-l-md' : ''
                                            } ${i === productos.links.length - 1 ? 'rounded-r-md' : ''}`}
                                        >
                                            <span dangerouslySetInnerHTML={{ __html: link.label }} />
                                        </span>
                                    )
                                )}
                            </nav>
                        </div>
                    )}
                </section>
            </main>

            {/* Modal de Ajuste Rápido de Kardex */}
            {adjustModal.open && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-bold text-slate-900">Registrar Movimiento en Kardex</h3>
                            <button
                                type="button"
                                onClick={() => setAdjustModal((prev) => ({ ...prev, open: false }))}
                                className="text-slate-400 hover:text-slate-600 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={submitQuickAdjust} className="space-y-4">
                            {adjustModal.label ? (
                                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-semibold text-slate-800">
                                    {adjustModal.label}
                                </div>
                            ) : (
                                <RemoteSelect
                                    label="Producto / SKU *"
                                    labelClassName="text-xs font-semibold text-slate-600 block mb-1"
                                    endpoint="/admin/selectores/variantes"
                                    value={adjustModal.variante_id}
                                    onChange={(value) => setAdjustModal((prev) => ({ ...prev, variante_id: value }))}
                                    getLabel={(row) => `${row.nombre} · ${row.sku}`}
                                />
                            )}

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-xs font-semibold text-slate-600 block mb-1">Tipo</label>
                                    <select
                                        value={adjustModal.tipo}
                                        onChange={(e) => setAdjustModal((prev) => ({ ...prev, tipo: e.target.value }))}
                                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                                    >
                                        <option value="entrada">Entrada (+)</option>
                                        <option value="salida">Salida (-)</option>
                                        <option value="ajuste">Ajuste</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-semibold text-slate-600 block mb-1">Cantidad</label>
                                    <input
                                        type="number"
                                        min="1"
                                        required
                                        value={adjustModal.cantidad}
                                        onChange={(e) => setAdjustModal((prev) => ({ ...prev, cantidad: e.target.value }))}
                                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                                    />
                                </div>
                            </div>

                            {adjustModal.tipo === 'ajuste' && (
                                <div>
                                    <label className="text-xs font-semibold text-slate-600 block mb-1">Operación de ajuste</label>
                                    <select
                                        value={adjustModal.operacion_ajuste}
                                        onChange={(e) => setAdjustModal((prev) => ({ ...prev, operacion_ajuste: e.target.value }))}
                                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                                    >
                                        <option value="suma">Sumar al inventario (+)</option>
                                        <option value="resta">Restar al inventario (-)</option>
                                    </select>
                                </div>
                            )}

                            <div>
                                <label className="text-xs font-semibold text-slate-600 block mb-1">Motivo *</label>
                                <input
                                    type="text"
                                    required
                                    maxLength={255}
                                    placeholder="Ej: Reposición de mercadería / Conteo físico"
                                    value={adjustModal.motivo}
                                    onChange={(e) => setAdjustModal((prev) => ({ ...prev, motivo: e.target.value }))}
                                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setAdjustModal((prev) => ({ ...prev, open: false }))}
                                    className="px-4 py-2 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={adjustModal.submitting || !adjustModal.variante_id}
                                    className="px-4 py-2 text-sm font-semibold text-white bg-[#1e3a8a] hover:bg-blue-900 disabled:opacity-50 rounded-lg cursor-pointer"
                                >
                                    {adjustModal.submitting ? 'Guardando...' : 'Guardar en Kardex'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}

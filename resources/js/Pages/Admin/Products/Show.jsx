import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import ProductDescription from '@/Components/ProductDescription';
import {
    ArrowLeft,
    BarChart3,
    Box,
    Check,
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    Clock,
    Copy,
    DollarSign,
    Edit,
    Eye,
    EyeOff,
    FileText,
    History,
    Image as ImageIcon,
    Info,
    Layers,
    Package,
    Ruler,
    Shield,
    Store,
    Tag,
    TrendingDown,
    TrendingUp,
    Truck,
    Weight,
    Zap,
} from 'lucide-react';

const fmt = (n) =>
    Number(n || 0).toLocaleString('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

const fmtDate = (d) =>
    d
        ? new Date(d).toLocaleDateString('es-PE', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
          })
        : '—';

const fmtDateTime = (d) =>
    d
        ? new Date(d).toLocaleDateString('es-PE', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          })
        : '—';

const imgUrl = (path) => {
    if (!path) return '';
    if (/^https?:\/\//i.test(path) || path.startsWith('/')) return path;
    if (path.startsWith('storage/')) return `/${path}`;
    return `/storage/${path}`;
};

const DOT_TONES = {
    ok: 'bg-emerald-500',
    warn: 'bg-amber-500',
    danger: 'bg-rose-500',
    muted: 'bg-slate-400',
    accent: 'bg-[#004797]',
};

function StatusPill({ children, tone = 'muted', dot = false, icon: Icon }) {
    return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
            {dot && <span className={`h-1.5 w-1.5 rounded-full ${DOT_TONES[tone] || DOT_TONES.muted}`} />}
            {!dot && Icon && <Icon className="h-3.5 w-3.5 text-slate-500" />}
            {children}
        </span>
    );
}

function SectionCard({ children, className = '' }) {
    return (
        <div className={`rounded-xl border border-slate-200 bg-white shadow-xs ${className}`}>
            {children}
        </div>
    );
}

function SectionHeading({ icon: Icon, children, action }) {
    return (
        <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                {Icon && (
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                        <Icon className="h-4 w-4" />
                    </span>
                )}
                <span>{children}</span>
            </h3>
            {action}
        </div>
    );
}

function MetaRow({ label, value, mono = false, icon: Icon }) {
    return (
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 py-2.5 last:border-b-0">
            <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-500">
                {Icon && <Icon className="h-3.5 w-3.5 text-slate-400" />}
                {label}
            </span>
            <span
                className={`min-w-0 text-right text-xs font-semibold break-words text-slate-800 ${
                    mono ? 'rounded bg-slate-100 px-2 py-0.5 font-mono text-slate-700' : ''
                }`}
            >
                {value || '—'}
            </span>
        </div>
    );
}

function KpiCard({ icon: Icon, label, value, sub }) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300">
            <div className="mb-2 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                    <Icon className="h-4 w-4" />
                </span>
                <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                    {label}
                </span>
            </div>
            <div className="truncate text-xl font-bold tracking-tight text-slate-900">{value}</div>
            {sub && <div className="mt-1 truncate text-xs text-slate-500">{sub}</div>}
        </div>
    );
}

export default function Show({
    producto,
    costoPromedio = 0,
    historialPrecios = [],
    movimientos = [],
}) {
    const [activeTab, setActiveTab] = useState('specs');
    const [currentImage, setCurrentImage] = useState(0);
    const [imgError, setImgError] = useState({});
    const [copiedSku, setCopiedSku] = useState(false);

    const copySku = () => {
        if (!producto.sku_base || !navigator?.clipboard) return;
        navigator.clipboard.writeText(producto.sku_base);
        setCopiedSku(true);
        setTimeout(() => setCopiedSku(false), 1800);
    };

    const variantes = producto.variantes || [];
    const variante = variantes[0];
    const precio = parseFloat(variante?.precio || 0);
    const precioAnterior = variante?.precio_anterior ? parseFloat(variante.precio_anterior) : null;
    const stock =
        variantes.length > 1
            ? variantes.reduce((acc, v) => acc + Number(v.stock || 0), 0)
            : Number(variante?.stock ?? 0);
    const stockMin = Number(variante?.stock_minimo ?? 0);
    const stockMax = Number(variante?.stock_maximo ?? 0);
    const imagenes = producto.imagenes || [];
    const specs = producto.producto_especificaciones || [];
    const categorias = producto.categorias || [];
    const audits = producto.audits || [];

    const margen =
        precio > 0 && costoPromedio > 0
            ? (((precio - costoPromedio) / precio) * 100).toFixed(1)
            : null;
    const hasDiscount = Boolean(precioAnterior && precioAnterior > precio);
    const discountPct = hasDiscount ? ((1 - precio / precioAnterior) * 100).toFixed(0) : null;

    const stockStatus = stock <= 0 ? 'empty' : stock <= (stockMin || 5) ? 'low' : 'ok';
    const stockTone = stockStatus === 'empty' ? 'danger' : stockStatus === 'low' ? 'warn' : 'ok';

    const prevImage = () => setCurrentImage((i) => (i > 0 ? i - 1 : imagenes.length - 1));
    const nextImage = () => setCurrentImage((i) => (i < imagenes.length - 1 ? i + 1 : 0));

    const tabs = [
        { key: 'specs', label: 'Ficha Técnica', icon: ClipboardList },
        { key: 'description', label: 'Descripción', icon: FileText },
        { key: 'inventory', label: 'Inventario', icon: Package },
        { key: 'pricing', label: 'Historial Precios', icon: DollarSign },
        { key: 'shipping', label: 'Logística', icon: Truck },
        { key: 'audit', label: 'Historial de Cambios', icon: History },
    ];

    const stockRatio = stockMax > 0 ? Math.min(100, Math.round((stock / stockMax) * 100)) : 0;

    return (
        <AdminLayout>
            <Head title={`Producto: ${producto.nombre}`} />

            <div className="mx-auto max-w-7xl space-y-6 pb-10">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                        <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                            <Link href="/admin/products" className="transition hover:text-[#004797]">
                                Catálogo
                            </Link>
                            <span>/</span>
                            <Link href="/admin/products" className="transition hover:text-[#004797]">
                                Productos
                            </Link>
                            <span>/</span>
                            <span className="truncate font-medium text-slate-700">{producto.nombre}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                                <Package className="h-5 w-5" />
                            </span>
                            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                                Detalle del Producto
                            </h1>
                            <StatusPill tone={producto.activo ? 'ok' : 'muted'} dot>
                                {producto.activo ? 'Activo' : 'Inactivo'}
                            </StatusPill>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        {producto.sku_base && (
                            <button
                                type="button"
                                onClick={copySku}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
                            >
                                {copiedSku ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                                )}
                                {copiedSku ? 'SKU copiado' : 'Copiar SKU'}
                            </button>
                        )}
                        <Link
                            href="/admin/products"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
                        >
                            <ArrowLeft className="h-3.5 w-3.5 text-slate-500" />
                            Volver
                        </Link>
                        <Link
                            href={`/admin/products/${producto.id}/edit`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#004797] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#003670]"
                        >
                            <Edit className="h-3.5 w-3.5" />
                            Editar Producto
                        </Link>
                    </div>
                </div>

                {/* KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <KpiCard
                        icon={DollarSign}
                        label="Precio Venta"
                        value={`S/ ${fmt(precio)}`}
                        sub={
                            hasDiscount
                                ? `Antes: S/ ${fmt(precioAnterior)} (−${discountPct}%)`
                                : 'Precio vigente'
                        }
                    />
                    <KpiCard
                        icon={Package}
                        label="Stock Disponible"
                        value={`${stock} und.`}
                        sub={stockMin > 0 ? `Mínimo: ${stockMin} und.` : 'Sin mínimo configurado'}
                    />
                    <KpiCard
                        icon={TrendingUp}
                        label="Margen Bruto"
                        value={margen ? `${margen}%` : '—'}
                        sub={
                            costoPromedio > 0
                                ? `Costo promedio: S/ ${fmt(costoPromedio)}`
                                : 'Sin costo registrado'
                        }
                    />
                    <KpiCard
                        icon={Layers}
                        label="Categoría"
                        value={categorias[0]?.nombre || '—'}
                        sub={
                            categorias.length > 1
                                ? `+${categorias.length - 1} categoría${categorias.length > 2 ? 's' : ''}`
                                : 'Clasificación principal'
                        }
                    />
                </div>

                {/* Main Content Grid */}
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                    {/* Left Column */}
                    <div className="space-y-6 lg:col-span-8">
                        {/* Gallery + Overview */}
                        <SectionCard className="overflow-hidden">
                            <div className="flex flex-col md:flex-row">
                                {/* Gallery */}
                                <div className="relative flex min-h-72 w-full shrink-0 items-center justify-center border-b border-slate-200 bg-slate-50 md:w-72 md:border-r md:border-b-0 lg:w-80">
                                    {imagenes.length > 0 ? (
                                        <>
                                            <img
                                                src={imgUrl(
                                                    imagenes[currentImage]?.storage_path ||
                                                        imagenes[currentImage]?.url
                                                )}
                                                alt={producto.nombre}
                                                className="h-72 w-full object-contain p-5"
                                                onError={(e) => {
                                                    if (!imgError[currentImage]) {
                                                        setImgError((prev) => ({
                                                            ...prev,
                                                            [currentImage]: true,
                                                        }));
                                                        e.target.src = imagenes[currentImage]?.url || '';
                                                    }
                                                }}
                                            />
                                            {imagenes.length > 1 && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={prevImage}
                                                        aria-label="Imagen anterior"
                                                        className="absolute top-1/2 left-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-xs transition hover:bg-white"
                                                    >
                                                        <ChevronLeft className="h-4 w-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={nextImage}
                                                        aria-label="Imagen siguiente"
                                                        className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-xs transition hover:bg-white"
                                                    >
                                                        <ChevronRight className="h-4 w-4" />
                                                    </button>
                                                    <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-lg border border-slate-200 bg-white/95 p-1.5 shadow-xs">
                                                        {imagenes.map((img, i) => (
                                                            <button
                                                                key={img.id || i}
                                                                type="button"
                                                                onClick={() => setCurrentImage(i)}
                                                                className={`h-9 w-9 overflow-hidden rounded-md border-2 bg-slate-50 transition ${
                                                                    i === currentImage
                                                                        ? 'border-[#004797] opacity-100'
                                                                        : 'border-transparent opacity-60 hover:opacity-90'
                                                                }`}
                                                            >
                                                                <img
                                                                    src={imgUrl(img.storage_path || img.url)}
                                                                    alt=""
                                                                    className="h-full w-full object-cover"
                                                                    onError={(e) => {
                                                                        e.target.src = img.url || '';
                                                                    }}
                                                                />
                                                            </button>
                                                        ))}
                                                    </div>
                                                </>
                                            )}
                                            <span className="absolute top-3 right-3 rounded-full bg-slate-900/70 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                                {currentImage + 1} / {imagenes.length}
                                            </span>
                                        </>
                                    ) : (
                                        <div className="flex flex-col items-center gap-2 text-slate-400">
                                            <ImageIcon className="h-10 w-10" />
                                            <span className="text-xs font-medium">Sin imágenes</span>
                                        </div>
                                    )}
                                </div>

                                {/* Product Summary */}
                                <div className="min-w-0 flex-1 p-6">
                                    <h2 className="mb-4 text-lg font-bold leading-snug text-slate-900 sm:text-xl">
                                        {producto.nombre}
                                    </h2>

                                    <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
                                        <MetaRow
                                            label="SKU Base"
                                            value={producto.sku_base}
                                            mono
                                            icon={Tag}
                                        />
                                        <MetaRow
                                            label="Marca"
                                            value={producto.marca?.nombre || 'Genérica'}
                                            icon={Zap}
                                        />
                                        <MetaRow
                                            label="Categorías"
                                            value={
                                                categorias.map((c) => c.nombre).join(', ') ||
                                                'Sin categoría'
                                            }
                                            icon={Layers}
                                        />
                                        <MetaRow
                                            label="Stock total"
                                            value={`${stock} unidades`}
                                            icon={Package}
                                        />
                                        <MetaRow
                                            label="Creado"
                                            value={fmtDate(producto.created_at)}
                                            icon={Clock}
                                        />
                                        <MetaRow
                                            label="Última edición"
                                            value={fmtDate(producto.updated_at)}
                                            icon={Clock}
                                        />
                                    </div>

                                    <div className="mt-5 flex flex-wrap gap-2">
                                        <StatusPill tone={producto.activo ? 'ok' : 'muted'} dot>
                                            {producto.activo
                                                ? 'Activo en catálogo'
                                                : 'Inactivo / Oculto'}
                                        </StatusPill>
                                        <StatusPill tone={stockTone} dot>
                                            {stockStatus === 'empty'
                                                ? 'Sin stock'
                                                : stockStatus === 'low'
                                                  ? 'Stock bajo'
                                                  : 'Stock disponible'}
                                        </StatusPill>
                                        {producto.retiro_tienda && (
                                            <StatusPill icon={Store}>Retiro en tienda</StatusPill>
                                        )}
                                        {producto.envio_domicilio && (
                                            <StatusPill icon={Truck}>Envío a domicilio</StatusPill>
                                        )}
                                        {hasDiscount && (
                                            <StatusPill icon={TrendingDown}>
                                                −{discountPct}% descuento
                                            </StatusPill>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </SectionCard>

                        {/* Tabs Card */}
                        <SectionCard className="p-6">
                            <div className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200 pb-px">
                                {tabs.map((tab) => {
                                    const Icon = tab.icon;
                                    const active = activeTab === tab.key;
                                    return (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            onClick={() => setActiveTab(tab.key)}
                                            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap transition sm:text-sm ${
                                                active
                                                    ? 'border-[#004797] text-[#004797]'
                                                    : 'border-transparent text-slate-500 hover:text-slate-800'
                                            }`}
                                        >
                                            <Icon className="h-4 w-4" />
                                            {tab.label}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Tab: Ficha Técnica */}
                            {activeTab === 'specs' && (
                                <div>
                                    {specs.length > 0 ? (
                                        <div className="overflow-hidden rounded-lg border border-slate-200">
                                            <table className="w-full border-collapse text-left text-sm">
                                                <thead>
                                                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                                        <th className="px-4 py-3">Característica</th>
                                                        <th className="px-4 py-3">Detalle</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {specs.map((spec, i) => (
                                                        <tr
                                                            key={spec.id || i}
                                                            className="transition hover:bg-slate-50"
                                                        >
                                                            <td className="px-4 py-3 font-medium text-slate-900">
                                                                {spec.clave}
                                                            </td>
                                                            <td className="px-4 py-3 text-slate-600">
                                                                {spec.valor}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center rounded-lg border border-slate-200 bg-slate-50 py-10 text-center text-slate-500">
                                            <Info className="mb-2 h-8 w-8 text-slate-300" />
                                            <p className="text-sm">
                                                No hay especificaciones registradas.
                                            </p>
                                            <Link
                                                href={`/admin/products/${producto.id}/edit`}
                                                className="mt-2 text-xs font-semibold text-[#004797] hover:underline"
                                            >
                                                Agregar especificaciones
                                            </Link>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Tab: Descripción */}
                            {activeTab === 'description' && (
                                <div className="space-y-6">
                                    {producto.descripcion ? (
                                        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-5">
                                            <ProductDescription
                                                value={producto.descripcion}
                                                className="space-y-3 text-sm leading-relaxed text-slate-700 [&_strong]:font-semibold [&_strong]:text-slate-900 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5"
                                            />
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center rounded-lg border border-slate-200 bg-slate-50 py-10 text-center text-slate-500">
                                            <FileText className="mb-2 h-8 w-8 text-slate-300" />
                                            <p className="text-sm">Sin descripción registrada.</p>
                                        </div>
                                    )}

                                    {producto.garantias && (
                                        <div>
                                            <SectionHeading icon={Shield}>
                                                Cambios y Devoluciones
                                            </SectionHeading>
                                            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-5">
                                                <ProductDescription
                                                    value={producto.garantias}
                                                    className="space-y-3 text-sm leading-relaxed text-slate-700 [&_strong]:font-semibold [&_strong]:text-slate-900 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Tab: Inventario */}
                            {activeTab === 'inventory' && (
                                <div className="space-y-6">
                                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                                        {[
                                            { label: 'Disponible', value: stock },
                                            {
                                                label: 'Reservado',
                                                value: variante?.stock_reservado || 0,
                                            },
                                            { label: 'Mín. Alerta', value: stockMin || '—' },
                                            { label: 'Máx. Capacidad', value: stockMax || '—' },
                                        ].map((item) => (
                                            <div
                                                key={item.label}
                                                className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-center"
                                            >
                                                <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                                                    {item.label}
                                                </div>
                                                <div className="mt-1 text-2xl font-bold text-slate-900">
                                                    {item.value}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {stockMax > 0 && (
                                        <div>
                                            <div className="mb-1.5 flex justify-between text-xs text-slate-500">
                                                <span>Nivel de stock</span>
                                                <span className="font-medium text-slate-700">
                                                    {stockRatio}% de capacidad
                                                </span>
                                            </div>
                                            <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                                                <div
                                                    className="h-full rounded-full bg-[#004797] transition-all"
                                                    style={{ width: `${stockRatio}%` }}
                                                />
                                            </div>
                                        </div>
                                    )}

                                    {variantes.length > 0 && (
                                        <div>
                                            <SectionHeading icon={Box}>
                                                Variantes del Producto
                                            </SectionHeading>
                                            <div className="overflow-x-auto rounded-lg border border-slate-200">
                                                <table className="w-full border-collapse text-left text-sm">
                                                    <thead>
                                                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                                            <th className="px-4 py-3">SKU</th>
                                                            <th className="px-4 py-3 text-right">
                                                                Precio
                                                            </th>
                                                            <th className="px-4 py-3 text-center">
                                                                Stock
                                                            </th>
                                                            <th className="px-4 py-3 text-center">
                                                                Estado
                                                            </th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100">
                                                        {variantes.map((v, i) => (
                                                            <tr
                                                                key={v.id || i}
                                                                className="transition hover:bg-slate-50"
                                                            >
                                                                <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                                                                    {v.sku || '—'}
                                                                </td>
                                                                <td className="px-4 py-3 text-right font-semibold text-slate-900">
                                                                    S/ {fmt(v.precio)}
                                                                </td>
                                                                <td className="px-4 py-3 text-center">
                                                                    <StatusPill
                                                                        dot
                                                                        tone={
                                                                            v.stock <= 0
                                                                                ? 'danger'
                                                                                : v.stock <= 5
                                                                                  ? 'warn'
                                                                                  : 'ok'
                                                                        }
                                                                    >
                                                                        {v.stock} und.
                                                                    </StatusPill>
                                                                </td>
                                                                <td className="px-4 py-3 text-center">
                                                                    <StatusPill
                                                                        dot
                                                                        tone={
                                                                            v.activo
                                                                                ? 'ok'
                                                                                : 'muted'
                                                                        }
                                                                    >
                                                                        {v.activo
                                                                            ? 'Activo'
                                                                            : 'Inactivo'}
                                                                    </StatusPill>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}

                                    <div>
                                        <SectionHeading icon={Clock}>
                                            Movimientos Recientes de Inventario
                                        </SectionHeading>
                                        {movimientos.length > 0 ? (
                                            <div className="overflow-x-auto rounded-lg border border-slate-200">
                                                <table className="w-full border-collapse text-left text-xs">
                                                    <thead>
                                                        <tr className="border-b border-slate-200 bg-slate-50 font-semibold tracking-wider text-slate-500 uppercase">
                                                            <th className="px-4 py-3">Fecha</th>
                                                            <th className="px-4 py-3">Tipo</th>
                                                            <th className="px-4 py-3 text-right">
                                                                Cantidad
                                                            </th>
                                                            <th className="px-4 py-3 text-right">
                                                                Stock
                                                            </th>
                                                            <th className="px-4 py-3">Motivo</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100">
                                                        {movimientos.map((m, i) => (
                                                            <tr
                                                                key={m.id || i}
                                                                className="transition hover:bg-slate-50"
                                                            >
                                                                <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                                                                    {fmtDateTime(m.created_at)}
                                                                </td>
                                                                <td className="px-4 py-3">
                                                                    <StatusPill
                                                                        dot
                                                                        tone={
                                                                            m.cantidad >= 0
                                                                                ? 'ok'
                                                                                : 'danger'
                                                                        }
                                                                    >
                                                                        {m.tipo || 'ajuste'}
                                                                    </StatusPill>
                                                                </td>
                                                                <td
                                                                    className={`px-4 py-3 text-right font-semibold ${
                                                                        m.cantidad >= 0
                                                                            ? 'text-slate-900'
                                                                            : 'text-rose-600'
                                                                    }`}
                                                                >
                                                                    {m.cantidad > 0
                                                                        ? `+${m.cantidad}`
                                                                        : m.cantidad}
                                                                </td>
                                                                <td className="px-4 py-3 text-right text-slate-600">
                                                                    {m.stock_anterior} →{' '}
                                                                    <strong className="text-slate-900">
                                                                        {m.stock_nuevo}
                                                                    </strong>
                                                                </td>
                                                                <td className="px-4 py-3 text-slate-600">
                                                                    {m.motivo || '—'}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        ) : (
                                            <div className="rounded-lg border border-slate-200 bg-slate-50 py-8 text-center text-xs text-slate-500">
                                                No hay movimientos de inventario registrados para este producto.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Tab: Historial Precios */}
                            {activeTab === 'pricing' && (
                                <div className="space-y-6">
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                                            <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                                                Precio Actual
                                            </div>
                                            <div className="mt-1 text-xl font-bold text-[#004797]">
                                                S/ {fmt(precio)}
                                            </div>
                                        </div>
                                        {precioAnterior && (
                                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                                                <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                                                    Precio Anterior
                                                </div>
                                                <div className="mt-1 text-xl font-bold text-slate-400 line-through">
                                                    S/ {fmt(precioAnterior)}
                                                </div>
                                            </div>
                                        )}
                                        {costoPromedio > 0 && (
                                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                                                <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                                                    Costo Promedio
                                                </div>
                                                <div className="mt-1 text-xl font-bold text-slate-800">
                                                    S/ {fmt(costoPromedio)}
                                                </div>
                                            </div>
                                        )}
                                        {margen && (
                                            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                                                <div className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                                                    Margen Bruto
                                                </div>
                                                <div className="mt-1 text-xl font-bold text-slate-900">
                                                    {margen}%
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {historialPrecios.length > 0 ? (
                                        <div className="overflow-x-auto rounded-lg border border-slate-200">
                                            <table className="w-full border-collapse text-left text-xs">
                                                <thead>
                                                    <tr className="border-b border-slate-200 bg-slate-50 font-semibold tracking-wider text-slate-500 uppercase">
                                                        <th className="px-4 py-3">Desde</th>
                                                        <th className="px-4 py-3">Hasta</th>
                                                        <th className="px-4 py-3 text-right">
                                                            Precio
                                                        </th>
                                                        <th className="px-4 py-3">Motivo</th>
                                                        <th className="px-4 py-3">Usuario</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {historialPrecios.map((hp, i) => (
                                                        <tr
                                                            key={hp.id || i}
                                                            className="transition hover:bg-slate-50"
                                                        >
                                                            <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                                                                {fmtDateTime(hp.fecha_inicio)}
                                                            </td>
                                                            <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                                                                {hp.fecha_fin ? (
                                                                    fmtDateTime(hp.fecha_fin)
                                                                ) : (
                                                                    <StatusPill dot tone="ok">
                                                                        Vigente
                                                                    </StatusPill>
                                                                )}
                                                            </td>
                                                            <td className="px-4 py-3 text-right font-semibold text-slate-900">
                                                                S/ {fmt(hp.precio)}
                                                            </td>
                                                            <td className="px-4 py-3 text-slate-600">
                                                                {hp.motivo || '—'}
                                                            </td>
                                                            <td className="px-4 py-3 text-slate-500">
                                                                {hp.usuario_nombre || 'Sistema'}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center rounded-lg border border-slate-200 bg-slate-50 py-8 text-center text-slate-500">
                                            <BarChart3 className="mb-2 h-7 w-7 text-slate-300" />
                                            <p className="text-xs">
                                                No hay cambios de precio registrados todavía.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Tab: Logística */}
                            {activeTab === 'shipping' && (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                                            <SectionHeading icon={Weight}>Peso</SectionHeading>
                                            <div className="text-2xl font-bold text-slate-900">
                                                {variante?.peso || '—'}{' '}
                                                <span className="text-xs font-medium text-slate-500">
                                                    kg
                                                </span>
                                            </div>
                                        </div>
                                        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                                            <SectionHeading icon={Ruler}>
                                                Dimensiones del embalaje
                                            </SectionHeading>
                                            <div className="flex flex-wrap items-center gap-3 text-sm">
                                                <div>
                                                    <span className="block text-[11px] text-slate-500">
                                                        Largo
                                                    </span>
                                                    <span className="font-semibold text-slate-900">
                                                        {variante?.shipping_length_cm || '—'} cm
                                                    </span>
                                                </div>
                                                <span className="text-slate-300">×</span>
                                                <div>
                                                    <span className="block text-[11px] text-slate-500">
                                                        Ancho
                                                    </span>
                                                    <span className="font-semibold text-slate-900">
                                                        {variante?.shipping_width_cm || '—'} cm
                                                    </span>
                                                </div>
                                                <span className="text-slate-300">×</span>
                                                <div>
                                                    <span className="block text-[11px] text-slate-500">
                                                        Alto
                                                    </span>
                                                    <span className="font-semibold text-slate-900">
                                                        {variante?.shipping_height_cm || '—'} cm
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-4">
                                            <div className="flex items-center gap-3">
                                                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                                                    <Store className="h-4 w-4" />
                                                </span>
                                                <div>
                                                    <div className="text-sm font-semibold text-slate-900">
                                                        Retiro en tienda
                                                    </div>
                                                    <div className="text-xs text-slate-500">
                                                        {producto.retiro_tienda
                                                            ? 'Habilitado'
                                                            : 'Deshabilitado'}
                                                    </div>
                                                </div>
                                            </div>
                                            <StatusPill
                                                dot
                                                tone={producto.retiro_tienda ? 'ok' : 'muted'}
                                            >
                                                {producto.retiro_tienda ? 'Sí' : 'No'}
                                            </StatusPill>
                                        </div>

                                        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-4">
                                            <div className="flex items-center gap-3">
                                                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                                                    <Truck className="h-4 w-4" />
                                                </span>
                                                <div>
                                                    <div className="text-sm font-semibold text-slate-900">
                                                        Envío a domicilio
                                                    </div>
                                                    <div className="text-xs text-slate-500">
                                                        {producto.envio_domicilio
                                                            ? 'Habilitado'
                                                            : 'Deshabilitado'}
                                                    </div>
                                                </div>
                                            </div>
                                            <StatusPill
                                                dot
                                                tone={producto.envio_domicilio ? 'ok' : 'muted'}
                                            >
                                                {producto.envio_domicilio ? 'Sí' : 'No'}
                                            </StatusPill>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Tab: Historial de Cambios */}
                            {activeTab === 'audit' && (
                                <div>
                                    {audits.length > 0 ? (
                                        <div className="overflow-x-auto rounded-lg border border-slate-200">
                                            <table className="w-full border-collapse text-left text-xs">
                                                <thead>
                                                    <tr className="border-b border-slate-200 bg-slate-50 font-semibold tracking-wider text-slate-500 uppercase">
                                                        <th className="px-4 py-3">Fecha</th>
                                                        <th className="px-4 py-3">Evento</th>
                                                        <th className="px-4 py-3">Usuario</th>
                                                        <th className="px-4 py-3">Cambios</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {audits.slice(0, 20).map((a, i) => (
                                                        <tr
                                                            key={i}
                                                            className="transition hover:bg-slate-50"
                                                        >
                                                            <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                                                                {fmtDateTime(a.created_at)}
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                <StatusPill
                                                                    dot
                                                                    tone={
                                                                        a.event === 'created'
                                                                            ? 'ok'
                                                                            : a.event === 'deleted'
                                                                              ? 'danger'
                                                                              : 'accent'
                                                                    }
                                                                >
                                                                    {a.event === 'created'
                                                                        ? 'Creado'
                                                                        : a.event === 'updated'
                                                                          ? 'Editado'
                                                                          : a.event === 'deleted'
                                                                            ? 'Eliminado'
                                                                            : a.event}
                                                                </StatusPill>
                                                            </td>
                                                            <td className="px-4 py-3 font-medium text-slate-800">
                                                                {a.user?.nombre ||
                                                                    a.user?.name ||
                                                                    'Sistema'}
                                                            </td>
                                                            <td className="px-4 py-3">
                                                                {a.modified &&
                                                                Object.keys(a.modified).length >
                                                                    0 ? (
                                                                    <div className="flex flex-wrap gap-1">
                                                                        {Object.keys(
                                                                            a.modified
                                                                        ).map((k) => (
                                                                            <span
                                                                                key={k}
                                                                                className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                                                                            >
                                                                                {k}
                                                                            </span>
                                                                        ))}
                                                                    </div>
                                                                ) : (
                                                                    <span className="text-slate-400">
                                                                        —
                                                                    </span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center rounded-lg border border-slate-200 bg-slate-50 py-10 text-center text-slate-500">
                                            <Clock className="mb-2 h-8 w-8 text-slate-300" />
                                            <p className="text-sm">
                                                No hay registros de auditoría disponibles.
                                            </p>
                                            <p className="mt-1 text-xs text-slate-400">
                                                Los cambios se registran automáticamente con el
                                                paquete Auditable.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </SectionCard>
                    </div>

                    {/* Right Sidebar */}
                    <div className="space-y-5 lg:col-span-4">
                        {/* Datos de Venta */}
                        <SectionCard className="p-5">
                            <SectionHeading icon={DollarSign}>Datos de Venta</SectionHeading>
                            <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
                                <div className="flex items-baseline justify-between gap-2">
                                    <span className="text-xs font-medium text-slate-500">
                                        Precio Venta
                                    </span>
                                    <span className="text-2xl font-bold tracking-tight text-[#004797]">
                                        S/ {fmt(precio)}
                                    </span>
                                </div>
                                {hasDiscount && (
                                    <div className="mt-2 flex items-center justify-between border-t border-dashed border-slate-200 pt-2">
                                        <span className="text-xs text-slate-500">
                                            Precio anterior
                                        </span>
                                        <span className="text-xs text-slate-400 line-through">
                                            S/ {fmt(precioAnterior)}
                                        </span>
                                    </div>
                                )}
                            </div>
                            {costoPromedio > 0 && (
                                <MetaRow
                                    label="Costo promedio"
                                    value={`S/ ${fmt(costoPromedio)}`}
                                />
                            )}
                            {margen && (
                                <div className="flex items-center justify-between pt-2.5">
                                    <span className="text-xs font-medium text-slate-500">
                                        Margen bruto
                                    </span>
                                    <StatusPill
                                        dot
                                        tone={
                                            parseFloat(margen) >= 20
                                                ? 'ok'
                                                : parseFloat(margen) >= 10
                                                  ? 'warn'
                                                  : 'danger'
                                        }
                                    >
                                        {margen}%
                                    </StatusPill>
                                </div>
                            )}
                        </SectionCard>

                        {/* Inventario */}
                        <SectionCard className="p-5">
                            <SectionHeading icon={Package}>Inventario</SectionHeading>
                            <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-center">
                                <div className="text-3xl font-bold text-slate-900">{stock}</div>
                                <div className="mt-0.5 flex items-center justify-center gap-1.5 text-xs font-medium text-slate-500">
                                    <span
                                        className={`h-1.5 w-1.5 rounded-full ${DOT_TONES[stockTone]}`}
                                    />
                                    unidades disponibles
                                </div>
                            </div>
                            <MetaRow
                                label="Reservado"
                                value={`${variante?.stock_reservado || 0} und.`}
                            />
                            <MetaRow
                                label="Stock mínimo"
                                value={stockMin > 0 ? `${stockMin} und.` : '—'}
                            />
                            <MetaRow
                                label="Stock máximo"
                                value={stockMax > 0 ? `${stockMax} und.` : '—'}
                            />
                            <MetaRow
                                label="Stock seguridad"
                                value={
                                    variante?.stock_seguridad
                                        ? `${variante.stock_seguridad} und.`
                                        : '—'
                                }
                            />
                        </SectionCard>

                        {/* Visibilidad */}
                        <SectionCard className="p-5">
                            <SectionHeading icon={Eye}>Visibilidad</SectionHeading>
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                                    <span className="flex items-center gap-2 text-xs font-medium text-slate-700">
                                        {producto.activo ? (
                                            <Eye className="h-4 w-4 text-slate-500" />
                                        ) : (
                                            <EyeOff className="h-4 w-4 text-slate-400" />
                                        )}
                                        Estado en catálogo
                                    </span>
                                    <StatusPill dot tone={producto.activo ? 'ok' : 'muted'}>
                                        {producto.activo ? 'Publicado' : 'Borrador'}
                                    </StatusPill>
                                </div>

                                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                                    <span className="flex items-center gap-2 text-xs font-medium text-slate-700">
                                        <Store className="h-4 w-4 text-slate-500" />
                                        Retiro en tienda
                                    </span>
                                    <StatusPill
                                        dot
                                        tone={producto.retiro_tienda ? 'ok' : 'muted'}
                                    >
                                        {producto.retiro_tienda ? 'Sí' : 'No'}
                                    </StatusPill>
                                </div>

                                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                                    <span className="flex items-center gap-2 text-xs font-medium text-slate-700">
                                        <Truck className="h-4 w-4 text-slate-500" />
                                        Envío a domicilio
                                    </span>
                                    <StatusPill
                                        dot
                                        tone={producto.envio_domicilio ? 'ok' : 'muted'}
                                    >
                                        {producto.envio_domicilio ? 'Sí' : 'No'}
                                    </StatusPill>
                                </div>
                            </div>
                        </SectionCard>

                        {/* Categorías */}
                        <SectionCard className="p-5">
                            <SectionHeading icon={Layers}>Categorías</SectionHeading>
                            {categorias.length > 0 ? (
                                <div className="flex flex-wrap gap-2">
                                    {categorias.map((c) => (
                                        <span
                                            key={c.id}
                                            className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700"
                                        >
                                            {c.nombre}
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-slate-500">Sin categorías asignadas</p>
                            )}
                        </SectionCard>

                        {/* Información del Sistema */}
                        <SectionCard className="p-5">
                            <SectionHeading icon={Clock}>Información del Sistema</SectionHeading>
                            <MetaRow label="ID del producto" value={`#${producto.id}`} mono />
                            <MetaRow
                                label="Fecha de creación"
                                value={fmtDateTime(producto.created_at)}
                            />
                            <MetaRow
                                label="Última actualización"
                                value={fmtDateTime(producto.updated_at)}
                            />
                        </SectionCard>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}

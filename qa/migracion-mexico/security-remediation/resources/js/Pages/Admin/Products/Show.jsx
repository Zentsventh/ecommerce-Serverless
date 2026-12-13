import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import ProductDescription from '@/Components/ProductDescription';
import '../../../../css/admin/products-catalog.css';
import '../../../../css/admin/product-show.css';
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
    ExternalLink,
    FileText,
    History,
    Home,
    Image as ImageIcon,
    Info,
    Layers,
    Package,
    Shield,
    Store,
    TrendingUp,
    Truck,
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
    const stockFisico = Number(
        producto.stock_fisico ??
            (variantes.length > 1
                ? variantes.reduce((acc, v) => acc + Number(v.stock || 0), 0)
                : Number(variante?.stock ?? 0))
    );
    const stockReservado = Number(producto.stock_reservado || 0);
    const stock = Number(producto.stock_disponible ?? Math.max(0, stockFisico - stockReservado));
    const stockMin = Number(producto.stock_minimo ?? variante?.stock_minimo ?? 0);
    const stockSeguridad = Number(producto.stock_seguridad ?? variante?.stock_seguridad ?? 0);
    const stockMax = Number(producto.stock_maximo ?? variante?.stock_maximo ?? 0);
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

    const stockThreshold = Math.max(stockMin, stockSeguridad);
    const stockStatus =
        stock <= 0 ? 'empty' : stockThreshold > 0 && stock <= stockThreshold ? 'low' : 'ok';

    const stockCap = Math.max(stockMax, stockFisico, stockThreshold > 0 ? stockThreshold * 3 : 10, 1);
    const stockPct =
        stock <= 0 ? 0 : Math.min(100, Math.max(8, Math.round((stock / stockCap) * 100)));

    const prevImage = () => setCurrentImage((i) => (i > 0 ? i - 1 : imagenes.length - 1));
    const nextImage = () => setCurrentImage((i) => (i < imagenes.length - 1 ? i + 1 : 0));

    const hasDimensions =
        variante?.shipping_length_cm ||
        variante?.shipping_width_cm ||
        variante?.shipping_height_cm;

    const tabs = [
        { key: 'specs', label: 'Ficha técnica', icon: ClipboardList, count: specs.length },
        { key: 'description', label: 'Descripción y garantía', icon: FileText },
        { key: 'inventory', label: 'Variantes y Kardex', icon: Package, count: movimientos.length },
        { key: 'pricing', label: 'Historial de precios', icon: DollarSign, count: historialPrecios.length },
        { key: 'audit', label: 'Auditoría', icon: History, count: audits.length },
    ];

    return (
        <AdminLayout title={producto.nombre}>
            <Head title={`${producto.nombre} | Productos`} />

            <div className="mac-products pshow-page">
                {/* Breadcrumbs */}
                <nav className="catalog-breadcrumbs" aria-label="Ruta de navegación">
                    <Link href="/admin/products">
                        <Home size={13} />
                        <span>Catálogo y almacén</span>
                    </Link>
                    <ChevronRight size={12} />
                    <Link href="/admin/products">Productos</Link>
                    <ChevronRight size={12} />
                    <span>{producto.nombre}</span>
                </nav>

                {/* Executive Header */}
                <header className="catalog-header">
                    <div className="catalog-heading">
                        <div className="catalog-heading-icon" aria-hidden="true">
                            <Package size={22} />
                        </div>
                        <div>
                            <h1>{producto.nombre}</h1>
                            <div className="pshow-submeta">
                                <span
                                    className={`catalog-product-state ${
                                        producto.activo ? 'is-active' : ''
                                    }`}
                                >
                                    <span />
                                    {producto.activo ? 'Activo' : 'Inactivo'}
                                </span>

                                {producto.sku_base && (
                                    <button
                                        type="button"
                                        onClick={copySku}
                                        className="pshow-sku-chip"
                                        title="Copiar código SKU"
                                    >
                                        <span>SKU: {producto.sku_base}</span>
                                        {copiedSku ? (
                                            <Check size={12} style={{ color: '#15803d' }} />
                                        ) : (
                                            <Copy size={11.5} />
                                        )}
                                    </button>
                                )}

                                {producto.marca?.nombre && (
                                    <span className="pshow-brand-tag">
                                        · {producto.marca.nombre}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="mac-toolbar-actions">
                        {producto.slug && producto.activo ? (
                            <a
                                href={`/producto/${producto.slug}`}
                                target="_blank"
                                rel="noreferrer"
                                className="mac-btn"
                            >
                                <span>Ver en tienda</span>
                                <ExternalLink size={13.5} />
                            </a>
                        ) : null}

                        <Link href="/admin/products" className="mac-btn">
                            <ArrowLeft size={14.5} />
                            <span>Volver</span>
                        </Link>

                        <Link
                            href={`/admin/products/${producto.id}/edit`}
                            className="mac-btn mac-btn--primary"
                        >
                            <Edit size={14.5} />
                            <span>Editar producto</span>
                        </Link>
                    </div>
                </header>

                {/* Unified Hero Showcase: Gallery Studio + Non-Repetitive Executive Metrics */}
                <section className="pshow-hero-card" aria-label="Resumen del producto">
                    {/* Left: Gallery Studio */}
                    <div className="pshow-gallery">
                        {imagenes.length > 0 ? (
                            <>
                                <span className="pshow-img-counter">
                                    {currentImage + 1} / {imagenes.length}
                                </span>

                                <div className="pshow-main-img-wrap">
                                    <img
                                        src={imgUrl(
                                            imagenes[currentImage]?.storage_path ||
                                                imagenes[currentImage]?.url
                                        )}
                                        alt={producto.nombre}
                                        className="pshow-main-img"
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
                                </div>

                                {imagenes.length > 1 && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={prevImage}
                                            aria-label="Imagen anterior"
                                            className="pshow-nav-btn pshow-nav-btn--prev"
                                        >
                                            <ChevronLeft size={15} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={nextImage}
                                            aria-label="Imagen siguiente"
                                            className="pshow-nav-btn pshow-nav-btn--next"
                                        >
                                            <ChevronRight size={15} />
                                        </button>

                                        <div className="pshow-thumbs">
                                            {imagenes.map((img, i) => (
                                                <button
                                                    key={img.id || i}
                                                    type="button"
                                                    onClick={() => setCurrentImage(i)}
                                                    className={`pshow-thumb ${
                                                        i === currentImage ? 'is-active' : ''
                                                    }`}
                                                    aria-label={`Ver imagen ${i + 1}`}
                                                >
                                                    <img
                                                        src={imgUrl(img.storage_path || img.url)}
                                                        alt=""
                                                        onError={(e) => {
                                                            e.target.src = img.url || '';
                                                        }}
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </>
                        ) : (
                            <div
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: 8,
                                    color: '#94a3b8',
                                }}
                            >
                                <ImageIcon size={36} />
                                <span style={{ fontSize: 12, fontWeight: 600 }}>Sin imagen</span>
                            </div>
                        )}
                    </div>

                    {/* Right: Structured Commercial & Stock Summary */}
                    <div className="pshow-summary">
                        <div className="pshow-stats-grid">
                            {/* 1. Precio de venta */}
                            <div className="pshow-stat-box pshow-stat-box--primary">
                                <div className="pshow-stat-head">
                                    <span>Precio de venta</span>
                                    <DollarSign size={14} style={{ color: '#004797' }} />
                                </div>
                                <div className="pshow-stat-value">S/ {fmt(precio)}</div>
                                <div className="pshow-stat-sub">
                                    {hasDiscount ? (
                                        <>
                                            <span style={{ textDecoration: 'line-through' }}>
                                                S/ {fmt(precioAnterior)}
                                            </span>
                                            <span className="pshow-discount-badge">
                                                −{discountPct}%
                                            </span>
                                        </>
                                    ) : (
                                        <span>Precio con IGV vigente</span>
                                    )}
                                </div>
                            </div>

                            {/* 2. Rentabilidad y costo */}
                            <div className="pshow-stat-box">
                                <div className="pshow-stat-head">
                                    <span>Margen y costo</span>
                                    <TrendingUp size={14} />
                                </div>
                                <div className="pshow-stat-value">
                                    {margen ? `${margen}%` : '—'}
                                </div>
                                <div className="pshow-stat-sub">
                                    <span>
                                        {costoPromedio > 0
                                            ? `Costo prom. S/ ${fmt(costoPromedio)}`
                                            : 'Costo sin registrar'}
                                    </span>
                                </div>
                            </div>

                            {/* 3. Disponibilidad de almacén */}
                            <div className="pshow-stat-box">
                                <div className="pshow-stat-head">
                                    <span>Disponibilidad</span>
                                    <span
                                        className={`catalog-product-state ${
                                            stockStatus === 'empty'
                                                ? 'is-red'
                                                : stockStatus === 'low'
                                                  ? 'is-amber'
                                                  : 'is-active'
                                        }`}
                                    >
                                        <span />
                                        {stockStatus === 'empty'
                                            ? 'Agotado'
                                            : stockStatus === 'low'
                                              ? 'Stock bajo'
                                              : 'En stock'}
                                    </span>
                                </div>
                                <div className="pshow-stat-value">{stock} u.</div>
                                <div className="pshow-stock-bar" aria-hidden="true">
                                    <div
                                        className={`pshow-stock-fill ${
                                            stockStatus === 'empty'
                                                ? 'is-danger'
                                                : stockStatus === 'low'
                                                  ? 'is-warn'
                                                  : ''
                                        }`}
                                        style={{ width: `${stockPct}%` }}
                                    />
                                </div>
                                <div className="pshow-stat-sub">
                                    <span>
                                        Fís. {stockFisico} · Res. {stockReservado} · Mín. {stockMin}
                                        {stockMax > 0 ? ` · Máx. ${stockMax}` : ''}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Non-Repetitive Classification, Channels & Logistics Grid */}
                        <div className="pshow-meta-grid">
                            <div className="pshow-meta-item">
                                <span className="pshow-meta-label">
                                    <Layers size={13} /> Categorías
                                </span>
                                <div className="pshow-pills-row">
                                    {categorias.length > 0 ? (
                                        categorias.map((c) => (
                                            <span key={c.id} className="pshow-tag">
                                                {c.nombre}
                                            </span>
                                        ))
                                    ) : (
                                        <span className="pshow-meta-text">Sin categoría</span>
                                    )}
                                </div>
                            </div>

                            <div className="pshow-meta-item">
                                <span className="pshow-meta-label">
                                    <Store size={13} /> Canales de entrega
                                </span>
                                <div className="pshow-pills-row">
                                    <span
                                        className={`pshow-tag ${
                                            producto.retiro_tienda ? 'pshow-tag--ok' : ''
                                        }`}
                                    >
                                        <Store size={12.5} />
                                        {producto.retiro_tienda
                                            ? 'Retiro en tienda'
                                            : 'Sin retiro'}
                                    </span>
                                    <span
                                        className={`pshow-tag ${
                                            producto.envio_domicilio ? 'pshow-tag--ok' : ''
                                        }`}
                                    >
                                        <Truck size={12.5} />
                                        {producto.envio_domicilio
                                            ? 'Envío a domicilio'
                                            : 'Sin envío'}
                                    </span>
                                </div>
                            </div>

                            <div className="pshow-meta-item">
                                <span className="pshow-meta-label">
                                    <Truck size={13} /> Peso y embalaje
                                </span>
                                <span className="pshow-meta-text">
                                    {variante?.peso ? `${variante.peso} kg` : 'Peso no registrado'}
                                    {hasDimensions
                                        ? ` · ${variante?.shipping_length_cm || '—'} × ${
                                              variante?.shipping_width_cm || '—'
                                          } × ${variante?.shipping_height_cm || '—'} cm`
                                        : ''}
                                </span>
                            </div>

                            <div className="pshow-meta-item">
                                <span className="pshow-meta-label">
                                    <Clock size={13} /> Registro del sistema
                                </span>
                                <span className="pshow-meta-text">
                                    ID #{producto.id} · Editado {fmtDate(producto.updated_at)} (creado{' '}
                                    {fmtDate(producto.created_at)})
                                </span>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Full-Width Clean Tabbed Details */}
                <section className="pshow-tabs-card">
                    <div className="pshow-tabs-bar" role="tablist" aria-label="Secciones del producto">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            const active = activeTab === tab.key;
                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={active}
                                    onClick={() => setActiveTab(tab.key)}
                                    className={`pshow-tab-btn ${active ? 'is-active' : ''}`}
                                >
                                    <Icon size={15} />
                                    <span>{tab.label}</span>
                                    {typeof tab.count === 'number' && (
                                        <span className="pshow-tab-count">{tab.count}</span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    <div className="pshow-tab-body">
                        {/* 1. Ficha Técnica */}
                        {activeTab === 'specs' &&
                            (specs.length > 0 ? (
                                <div className="pshow-specs-grid">
                                    {specs.map((spec, i) => (
                                        <div key={spec.id || i} className="pshow-spec-item">
                                            <span className="pshow-spec-key">{spec.clave}</span>
                                            <span className="pshow-spec-val">{spec.valor}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="mac-empty-state" style={{ padding: '32px 16px' }}>
                                    <div className="mac-empty-icon">
                                        <Info size={20} />
                                    </div>
                                    <h3 className="mac-empty-title">Sin especificaciones técnicas</h3>
                                    <p className="mac-empty-desc">
                                        Agrega atributos técnicos para enriquecer la ficha del cliente.
                                    </p>
                                    <Link
                                        href={`/admin/products/${producto.id}/edit`}
                                        className="mac-btn mac-btn--primary"
                                    >
                                        Agregar especificaciones
                                    </Link>
                                </div>
                            ))}

                        {/* 2. Descripción y garantía */}
                        {activeTab === 'description' && (
                            <div
                                className={
                                    producto.garantias ? 'pshow-desc-grid' : undefined
                                }
                            >
                                <div className="pshow-desc-box">
                                    <h4>
                                        <FileText size={15} style={{ color: '#004797' }} />
                                        Descripción comercial
                                    </h4>
                                    {producto.descripcion ? (
                                        <ProductDescription
                                            value={producto.descripcion}
                                            className="pshow-rich-text"
                                        />
                                    ) : (
                                        <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
                                            Sin descripción registrada.
                                        </p>
                                    )}
                                </div>

                                {producto.garantias && (
                                    <div className="pshow-desc-box">
                                        <h4>
                                            <Shield size={15} style={{ color: '#004797' }} />
                                            Garantía y devoluciones
                                        </h4>
                                        <ProductDescription
                                            value={producto.garantias}
                                            className="pshow-rich-text"
                                        />
                                    </div>
                                )}
                            </div>
                        )}

                        {/* 3. Variantes y Kardex */}
                        {activeTab === 'inventory' && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                                {variantes.length > 0 && (
                                    <div>
                                        <div className="pshow-subhead">
                                            <h4>Variantes configuradas</h4>
                                            {variante?.id && (
                                                <Link
                                                    href={`/admin/inventario/movimientos?variante_id=${variante.id}`}
                                                    className="mac-btn"
                                                    style={{ height: 29, fontSize: 12 }}
                                                >
                                                    <ClipboardList size={13.5} />
                                                    <span>Abrir en Kardex</span>
                                                </Link>
                                            )}
                                        </div>

                                        <div className="mac-table-surface">
                                            <div className="mac-table-scroll">
                                                <table className="mac-table">
                                                    <thead>
                                                        <tr>
                                                            <th>SKU</th>
                                                            <th style={{ textAlign: 'right' }}>Precio</th>
                                                            <th style={{ textAlign: 'right' }}>Costo</th>
                                                            <th style={{ textAlign: 'center' }}>Físico / Res.</th>
                                                            <th style={{ textAlign: 'center' }}>Disponible</th>
                                                            <th style={{ textAlign: 'center' }}>Mín. / Seg. / Máx.</th>
                                                            <th style={{ textAlign: 'center' }}>Estado</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {variantes.map((v, i) => {
                                                            const available = Number(
                                                                v.stock_disponible ??
                                                                    Math.max(
                                                                        0,
                                                                        Number(v.stock || 0) -
                                                                            Number(v.stock_reservado || 0)
                                                                    )
                                                            );
                                                            const threshold = Math.max(
                                                                Number(v.stock_minimo || 0),
                                                                Number(v.stock_seguridad || 0)
                                                            );
                                                            const stateCls =
                                                                available <= 0
                                                                    ? 'is-red'
                                                                    : threshold > 0 &&
                                                                        available <= threshold
                                                                      ? 'is-amber'
                                                                      : 'is-active';
                                                            return (
                                                                <tr key={v.id || i}>
                                                                    <td
                                                                        style={{
                                                                            fontFamily: 'var(--mac-mono)',
                                                                            fontWeight: 650,
                                                                        }}
                                                                    >
                                                                        {v.sku || '—'}
                                                                    </td>
                                                                    <td
                                                                        style={{
                                                                            textAlign: 'right',
                                                                            fontWeight: 700,
                                                                        }}
                                                                    >
                                                                        S/ {fmt(v.precio)}
                                                                    </td>
                                                                    <td
                                                                        style={{
                                                                            textAlign: 'right',
                                                                            color: '#64748b',
                                                                        }}
                                                                    >
                                                                        {v.precio_compra
                                                                            ? `S/ ${fmt(v.precio_compra)}`
                                                                            : '—'}
                                                                    </td>
                                                                    <td style={{ textAlign: 'center', color: '#475569' }}>
                                                                        {v.stock ?? 0} / {v.stock_reservado || 0}
                                                                    </td>
                                                                    <td style={{ textAlign: 'center' }}>
                                                                        <span
                                                                            className={`catalog-product-state ${stateCls}`}
                                                                        >
                                                                            <span />
                                                                            {available} u.
                                                                        </span>
                                                                    </td>
                                                                    <td style={{ textAlign: 'center', color: '#475569' }}>
                                                                        {v.stock_minimo ?? 0} / {v.stock_seguridad ?? 0} /{' '}
                                                                        {v.stock_maximo ?? 0}
                                                                    </td>
                                                                    <td style={{ textAlign: 'center' }}>
                                                                        <span
                                                                            className={`catalog-product-state ${
                                                                                v.activo ? 'is-active' : ''
                                                                            }`}
                                                                        >
                                                                            <span />
                                                                            {v.activo ? 'Activo' : 'Inactivo'}
                                                                        </span>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div>
                                    <div className="pshow-subhead">
                                        <h4>Movimientos recientes</h4>
                                    </div>

                                    {movimientos.length > 0 ? (
                                        <div className="mac-table-surface">
                                            <div className="mac-table-scroll">
                                                <table className="mac-table">
                                                    <thead>
                                                        <tr>
                                                            <th>Fecha</th>
                                                            <th>Operación</th>
                                                            <th style={{ textAlign: 'right' }}>Variación</th>
                                                            <th style={{ textAlign: 'right' }}>Transición</th>
                                                            <th>Motivo</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {movimientos.map((m, i) => (
                                                            <tr key={m.id || i}>
                                                                <td style={{ color: '#64748b', whiteSpace: 'nowrap' }}>
                                                                    {fmtDateTime(m.created_at)}
                                                                </td>
                                                                <td>
                                                                    <span
                                                                        className={`catalog-product-state ${
                                                                            m.cantidad >= 0 ? 'is-active' : 'is-red'
                                                                        }`}
                                                                    >
                                                                        <span />
                                                                        {m.tipo || 'ajuste'}
                                                                    </span>
                                                                </td>
                                                                <td
                                                                    style={{
                                                                        textAlign: 'right',
                                                                        fontWeight: 700,
                                                                        color:
                                                                            m.cantidad >= 0 ? '#15803d' : '#dc2626',
                                                                    }}
                                                                >
                                                                    {m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad}
                                                                </td>
                                                                <td style={{ textAlign: 'right', color: '#475569' }}>
                                                                    {m.stock_anterior} →{' '}
                                                                    <strong style={{ color: '#0f172a' }}>
                                                                        {m.stock_nuevo}
                                                                    </strong>
                                                                </td>
                                                                <td style={{ color: '#334155' }}>
                                                                    {m.motivo || '—'}
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="mac-empty-state" style={{ padding: '26px 16px' }}>
                                            <div className="mac-empty-icon">
                                                <Box size={18} />
                                            </div>
                                            <p className="mac-empty-desc">
                                                Aún no se registran movimientos de Kardex en este producto.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* 4. Historial de precios */}
                        {activeTab === 'pricing' &&
                            (historialPrecios.length > 0 ? (
                                <div className="mac-table-surface">
                                    <div className="mac-table-scroll">
                                        <table className="mac-table">
                                            <thead>
                                                <tr>
                                                    <th>Desde</th>
                                                    <th>Hasta</th>
                                                    <th style={{ textAlign: 'right' }}>Precio</th>
                                                    <th>Motivo</th>
                                                    <th>Responsable</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {historialPrecios.map((hp, i) => (
                                                    <tr key={hp.id || i}>
                                                        <td style={{ color: '#64748b', whiteSpace: 'nowrap' }}>
                                                            {fmtDateTime(hp.fecha_inicio)}
                                                        </td>
                                                        <td style={{ color: '#64748b', whiteSpace: 'nowrap' }}>
                                                            {hp.fecha_fin ? (
                                                                fmtDateTime(hp.fecha_fin)
                                                            ) : (
                                                                <span className="catalog-product-state is-active">
                                                                    <span />
                                                                    Vigente
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td style={{ textAlign: 'right', fontWeight: 700 }}>
                                                            S/ {fmt(hp.precio)}
                                                        </td>
                                                        <td>{hp.motivo || '—'}</td>
                                                        <td style={{ color: '#64748b' }}>
                                                            {hp.usuario_nombre || 'Sistema'}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ) : (
                                <div className="mac-empty-state" style={{ padding: '32px 16px' }}>
                                    <div className="mac-empty-icon">
                                        <BarChart3 size={20} />
                                    </div>
                                    <h3 className="mac-empty-title">Sin cambios históricos</h3>
                                    <p className="mac-empty-desc">
                                        El precio vigente S/ {fmt(precio)} se mantiene desde el registro inicial.
                                    </p>
                                </div>
                            ))}

                        {/* 5. Auditoría */}
                        {activeTab === 'audit' &&
                            (audits.length > 0 ? (
                                <div className="mac-table-surface">
                                    <div className="mac-table-scroll">
                                        <table className="mac-table">
                                            <thead>
                                                <tr>
                                                    <th>Fecha</th>
                                                    <th>Acción</th>
                                                    <th>Usuario</th>
                                                    <th>Campos modificados</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {audits.slice(0, 20).map((a, i) => (
                                                    <tr key={i}>
                                                        <td style={{ color: '#64748b', whiteSpace: 'nowrap' }}>
                                                            {fmtDateTime(a.created_at)}
                                                        </td>
                                                        <td>
                                                            <span
                                                                className={`catalog-product-state ${
                                                                    a.event === 'created'
                                                                        ? 'is-active'
                                                                        : a.event === 'deleted'
                                                                          ? 'is-red'
                                                                          : 'is-amber'
                                                                }`}
                                                            >
                                                                <span />
                                                                {a.event === 'created'
                                                                    ? 'Creado'
                                                                    : a.event === 'updated'
                                                                      ? 'Editado'
                                                                      : a.event === 'deleted'
                                                                        ? 'Eliminado'
                                                                        : a.event}
                                                            </span>
                                                        </td>
                                                        <td style={{ fontWeight: 600 }}>
                                                            {a.user?.nombre || a.user?.name || 'Sistema'}
                                                        </td>
                                                        <td>
                                                            {a.modified && Object.keys(a.modified).length > 0 ? (
                                                                <div className="pshow-pills-row">
                                                                    {Object.keys(a.modified).map((k) => (
                                                                        <span
                                                                            key={k}
                                                                            className="pshow-tag"
                                                                            style={{
                                                                                fontFamily: 'var(--mac-mono)',
                                                                                fontSize: 11,
                                                                            }}
                                                                        >
                                                                            {k}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            ) : (
                                                                <span style={{ color: '#94a3b8' }}>—</span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ) : (
                                <div className="mac-empty-state" style={{ padding: '32px 16px' }}>
                                    <div className="mac-empty-icon">
                                        <History size={20} />
                                    </div>
                                    <h3 className="mac-empty-title">Sin eventos de auditoría</h3>
                                    <p className="mac-empty-desc">
                                        Las próximas ediciones sobre este producto quedarán registradas aquí.
                                    </p>
                                </div>
                            ))}
                    </div>
                </section>
            </div>
        </AdminLayout>
    );
}

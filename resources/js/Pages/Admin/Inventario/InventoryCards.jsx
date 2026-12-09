import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from '@inertiajs/react';
import {
    ChevronLeft,
    ChevronRight,
    ClipboardList,
    ExternalLink,
    Eye,
    Minus,
    Package,
    Plus,
    SlidersHorizontal,
    X,
} from 'lucide-react';
import { productImageProps, imageFallback } from '../../../utils/productImages';

function pageLabel(raw) {
    const label = String(raw || '');
    if (/previous|anterior|&laquo;/i.test(label)) return <ChevronLeft size={14} />;
    if (/next|siguiente|&raquo;/i.test(label)) return <ChevronRight size={14} />;
    return label.replace(/&laquo;|&raquo;/g, '').trim();
}

function computeStockMetrics(product) {
    const physical = Number(product.stock || 0);
    const reserved = Number(product.reservado || 0);
    const available = Math.max(0, physical - reserved);
    const minimum = Number(product.stock_minimo || 0);
    const safety = Number(product.stock_seguridad || 0);
    const maximum = Number(product.stock_maximo || 0);
    const threshold = Math.max(minimum, safety);

    const status =
        available <= 0
            ? { tone: 'red', stateCls: 'is-red', label: 'Agotado' }
            : threshold > 0 && available <= threshold
              ? { tone: 'amber', stateCls: 'is-amber', label: 'Stock bajo' }
              : { tone: 'green', stateCls: 'is-active', label: 'En stock' };

    const cap = Math.max(maximum, physical, threshold > 0 ? threshold * 3 : 10, 1);
    const pct = available <= 0 ? 0 : Math.min(100, Math.max(8, Math.round((available / cap) * 100)));

    return { physical, reserved, available, minimum, safety, maximum, threshold, status, pct };
}

export default function InventoryCards({
    productos,
    viewMode = 'grid',
    form,
    navigateWith,
    openAdjustModal,
    number,
    money,
    canViewProducts,
    inventoryImageUrl,
}) {
    const rows = productos?.data || [];
    const [quickItem, setQuickItem] = useState(null);

    if (!rows.length) {
        return (
            <section className="mac-card catalog-empty-state">
                <div className="mac-empty-state">
                    <div className="mac-empty-icon">
                        <Package size={20} />
                    </div>
                    <h3 className="mac-empty-title">Sin variantes encontradas</h3>
                    <p className="mac-empty-desc">Ajusta la búsqueda o cambia el filtro de estado.</p>
                    {(form.estado || form.q || form.categoria_id || form.marca_id) && (
                        <button
                            type="button"
                            className="mac-btn"
                            onClick={() =>
                                navigateWith({ estado: '', q: '', categoria_id: '', marca_id: '', variante_id: '' })
                            }
                        >
                            Ver todo el inventario
                        </button>
                    )}
                </div>
            </section>
        );
    }

    return (
        <>
            {viewMode === 'grid' ? (
                <div className="inv-cards-grid">
                    {rows.map((product) => {
                        const m = computeStockMetrics(product);
                        return (
                            <article
                                key={product.id}
                                className="inv-stock-card"
                                aria-label={`${product.producto_nombre}, SKU ${product.sku}`}
                            >
                                <div className="inv-card-top">
                                    <button
                                        type="button"
                                        className="inv-card-thumb"
                                        onClick={() => setQuickItem(product)}
                                        title="Ver detalle de existencias"
                                        aria-label={`Ver detalle de existencias de ${product.producto_nombre}`}
                                    >
                                        {product.imagen ? (
                                            <img
                                                {...productImageProps(inventoryImageUrl(product.imagen), 320, '76px')}
                                                alt=""
                                                loading="lazy"
                                                onError={imageFallback}
                                            />
                                        ) : (
                                            <Package size={24} />
                                        )}
                                    </button>
                                    <span className={`catalog-product-state ${m.status.stateCls}`}>
                                        <span />
                                        {m.status.label}
                                    </span>
                                </div>

                                <div className="inv-card-body">
                                    <button
                                        type="button"
                                        className="inv-card-title"
                                        onClick={() => setQuickItem(product)}
                                    >
                                        {product.producto_nombre}
                                    </button>
                                    <span className="inv-card-sub">
                                        SKU: {product.sku}
                                        {product.marca ? ` · ${product.marca}` : ''}
                                    </span>
                                </div>

                                <div className="inv-meter-box">
                                    <div className="inv-meter-row">
                                        <span className="inv-meter-qty">
                                            {number(m.available)} <small>disp.</small>
                                        </span>
                                        <span className="inv-meter-price">{money(product.precio)}</span>
                                    </div>
                                    <div className="inv-meter-bar" aria-hidden="true">
                                        <div
                                            className={`inv-meter-fill ${
                                                m.status.tone === 'red'
                                                    ? 'is-red'
                                                    : m.status.tone === 'amber'
                                                      ? 'is-amber'
                                                      : ''
                                            }`}
                                            style={{ width: `${m.pct}%` }}
                                        />
                                    </div>
                                    <div className="inv-meter-tags">
                                        <span>Mín. {number(m.minimum)}</span>
                                        {m.reserved > 0 ? (
                                            <span className="inv-reserved-tag">{number(m.reserved)} res.</span>
                                        ) : (
                                            <span>Costo {money(product.precio_compra)}</span>
                                        )}
                                    </div>
                                </div>

                                <div className="inv-card-footer">
                                    <div className="inv-quick-moves">
                                        <button
                                            type="button"
                                            className="inv-move-btn inv-move-btn--in"
                                            onClick={() => openAdjustModal(product, 'entrada')}
                                            title="Registrar entrada"
                                            aria-label={`Registrar entrada de ${product.producto_nombre}`}
                                        >
                                            <Plus size={13} />
                                            <span>Entrada</span>
                                        </button>
                                        <button
                                            type="button"
                                            className="inv-move-btn inv-move-btn--out"
                                            onClick={() => openAdjustModal(product, 'salida')}
                                            disabled={m.available <= 0}
                                            aria-label={`Registrar salida de ${product.producto_nombre}`}
                                            title={
                                                m.available <= 0
                                                    ? 'Sin unidades disponibles'
                                                    : 'Registrar salida'
                                            }
                                        >
                                            <Minus size={13} />
                                            <span>Salida</span>
                                        </button>
                                    </div>

                                    <div className="inv-icon-links">
                                        <button
                                            type="button"
                                            className="mac-icon-action"
                                            onClick={() => openAdjustModal(product, 'ajuste')}
                                            title="Ajuste de conteo"
                                            aria-label="Ajuste de conteo"
                                        >
                                            <SlidersHorizontal size={14} />
                                        </button>
                                        <button
                                            type="button"
                                            className="mac-icon-action"
                                            onClick={() => setQuickItem(product)}
                                            title="Detalle rápido"
                                            aria-label="Detalle rápido"
                                        >
                                            <Eye size={14} />
                                        </button>
                                        <Link
                                            href={`/admin/inventario/movimientos?variante_id=${encodeURIComponent(product.id)}`}
                                            className="mac-icon-action"
                                            title="Ver Kardex"
                                            aria-label="Ver Kardex"
                                        >
                                            <ClipboardList size={14} />
                                        </Link>
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                </div>
            ) : (
                <section className="mac-table-surface">
                    <div className="mac-table-scroll">
                        <table className="mac-table">
                            <thead>
                                <tr>
                                    <th>Producto</th>
                                    <th>Marca / Categoría</th>
                                    <th>Estado</th>
                                    <th>Disponible</th>
                                    <th>Mín. / Seg.</th>
                                    <th style={{ textAlign: 'right' }}>Costo / Venta</th>
                                    <th style={{ textAlign: 'right' }}>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((product) => {
                                    const m = computeStockMetrics(product);
                                    return (
                                        <tr key={product.id}>
                                            <td>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                                    <div
                                                        className="mac-thumb"
                                                        style={{ width: 40, height: 40, flexShrink: 0 }}
                                                        onClick={() => setQuickItem(product)}
                                                    >
                                                        {product.imagen ? (
                                                            <img
                                                                {...productImageProps(
                                                                    inventoryImageUrl(product.imagen),
                                                                    160,
                                                                    '40px'
                                                                )}
                                                                alt=""
                                                                loading="lazy"
                                                                onError={imageFallback}
                                                            />
                                                        ) : (
                                                            <Package size={16} style={{ color: '#94a3b8' }} />
                                                        )}
                                                    </div>
                                                    <div className="mac-product-meta">
                                                        <button
                                                            type="button"
                                                            onClick={() => setQuickItem(product)}
                                                            style={{
                                                                border: 0,
                                                                background: 'none',
                                                                padding: 0,
                                                                textAlign: 'left',
                                                                fontWeight: 650,
                                                                fontSize: 13,
                                                                color: 'var(--mac-text-primary)',
                                                                cursor: 'pointer',
                                                            }}
                                                        >
                                                            {product.producto_nombre}
                                                        </button>
                                                        <span className="mac-product-sub">SKU: {product.sku}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <div className="mac-product-meta">
                                                    <span style={{ fontSize: 12.5 }}>{product.marca || '—'}</span>
                                                    <span className="mac-product-sub">{product.categoria || '—'}</span>
                                                </div>
                                            </td>
                                            <td>
                                                <span className={`catalog-product-state ${m.status.stateCls}`}>
                                                    <span />
                                                    {m.status.label}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="inv-table-stock">
                                                    <strong style={{ fontSize: 13.5, fontVariantNumeric: 'tabular-nums' }}>
                                                        {number(m.available)} u.
                                                    </strong>
                                                    <div className="inv-meter-bar" style={{ width: 72 }}>
                                                        <div
                                                            className={`inv-meter-fill ${
                                                                m.status.tone === 'red'
                                                                    ? 'is-red'
                                                                    : m.status.tone === 'amber'
                                                                      ? 'is-amber'
                                                                      : ''
                                                            }`}
                                                            style={{ width: `${m.pct}%` }}
                                                        />
                                                    </div>
                                                    {m.reserved > 0 && (
                                                        <span className="mac-stock-detail">
                                                            Fís. {number(m.physical)} · Res. {number(m.reserved)}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td style={{ fontVariantNumeric: 'tabular-nums', fontSize: 12.5, color: '#475569' }}>
                                                {number(m.minimum)} / {number(m.safety)}
                                            </td>
                                            <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                                                <div className="mac-product-meta" style={{ alignItems: 'flex-end' }}>
                                                    <strong style={{ fontSize: 13 }}>{money(product.precio)}</strong>
                                                    <span className="mac-product-sub">Costo {money(product.precio_compra)}</span>
                                                </div>
                                            </td>
                                            <td style={{ textAlign: 'right' }}>
                                                <div className="inv-table-actions">
                                                    <button
                                                        type="button"
                                                        className="inv-move-btn inv-move-btn--in"
                                                        onClick={() => openAdjustModal(product, 'entrada')}
                                                        title="Registrar entrada"
                                                    >
                                                        <Plus size={13} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="inv-move-btn inv-move-btn--out"
                                                        onClick={() => openAdjustModal(product, 'salida')}
                                                        disabled={m.available <= 0}
                                                        title="Registrar salida"
                                                    >
                                                        <Minus size={13} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="mac-icon-action"
                                                        onClick={() => openAdjustModal(product, 'ajuste')}
                                                        title="Ajuste"
                                                    >
                                                        <SlidersHorizontal size={14} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="mac-icon-action"
                                                        onClick={() => setQuickItem(product)}
                                                        title="Detalle"
                                                    >
                                                        <Eye size={14} />
                                                    </button>
                                                    <Link
                                                        href={`/admin/inventario/movimientos?variante_id=${encodeURIComponent(product.id)}`}
                                                        className="mac-icon-action"
                                                        title="Kardex"
                                                    >
                                                        <ClipboardList size={14} />
                                                    </Link>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </section>
            )}

            <footer className="mac-table-footer" style={{ border: '1px solid #e1e9f3', borderRadius: 12, background: '#fff' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <span className="mac-pagination-summary">
                        {productos.from && productos.to
                            ? `${productos.from}–${productos.to} de ${productos.total}`
                            : `${rows.length} variantes`}
                    </span>
                    <label className="catalog-page-size">
                        Mostrar
                        <select
                            value={form.per_page}
                            onChange={(e) => navigateWith({ per_page: e.target.value })}
                            aria-label="Variantes por página"
                        >
                            <option value="12">12</option>
                            <option value="24">24</option>
                            <option value="50">50</option>
                        </select>
                    </label>
                </div>

                {productos.links && productos.links.length > 3 && (
                    <nav className="mac-pagination" aria-label="Paginación de inventario">
                        {productos.links.map((link, index) =>
                            link.url ? (
                                <Link
                                    key={index}
                                    href={
                                        link.url.includes('vista=')
                                            ? link.url
                                            : `${link.url}${link.url.includes('?') ? '&' : '?'}vista=existencias`
                                    }
                                    preserveScroll
                                    className={`mac-page-link ${link.active ? 'is-active' : ''}`}
                                    aria-current={link.active ? 'page' : undefined}
                                >
                                    {pageLabel(link.label)}
                                </Link>
                            ) : (
                                <span key={index} className="mac-page-link is-disabled" aria-disabled="true">
                                    {pageLabel(link.label)}
                                </span>
                            )
                        )}
                    </nav>
                )}
            </footer>

            {/* Quick-Look Variant Detail Modal */}
            {quickItem &&
                typeof document !== 'undefined' &&
                createPortal(
                    (() => {
                        const m = computeStockMetrics(quickItem);
                        return (
                            <div
                                className="mac-modal-backdrop"
                                onMouseDown={(e) => {
                                    if (e.target === e.currentTarget) setQuickItem(null);
                                }}
                            >
                                <div
                                    className="mac-quicklook"
                                    style={{ maxWidth: 460 }}
                                    role="dialog"
                                    aria-modal="true"
                                    aria-label={quickItem.producto_nombre}
                                >
                                    <header className="mac-quicklook-bar">
                                        <span className="mac-quicklook-title">Detalle de stock</span>
                                        <button
                                            type="button"
                                            className="mac-icon-action"
                                            onClick={() => setQuickItem(null)}
                                            aria-label="Cerrar"
                                        >
                                            <X size={15} />
                                        </button>
                                    </header>

                                    <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
                                        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                                            <div
                                                className="inv-card-thumb"
                                                style={{ width: 68, height: 68, cursor: 'default' }}
                                            >
                                                {quickItem.imagen ? (
                                                    <img
                                                        {...productImageProps(
                                                            inventoryImageUrl(quickItem.imagen),
                                                            240,
                                                            '68px'
                                                        )}
                                                        alt=""
                                                        onError={imageFallback}
                                                    />
                                                ) : (
                                                    <Package size={24} />
                                                )}
                                            </div>
                                            <div style={{ minWidth: 0, flex: 1 }}>
                                                <span className={`catalog-product-state ${m.status.stateCls}`}>
                                                    <span />
                                                    {m.status.label}
                                                </span>
                                                <h3
                                                    style={{
                                                        margin: '6px 0 2px',
                                                        fontSize: 15,
                                                        fontWeight: 700,
                                                        color: '#0f172a',
                                                    }}
                                                >
                                                    {quickItem.producto_nombre}
                                                </h3>
                                                <span style={{ fontSize: 12, color: '#64748b' }}>
                                                    SKU: {quickItem.sku} · {quickItem.marca || 'Sin marca'} ·{' '}
                                                    {quickItem.categoria || 'Sin categoría'}
                                                </span>
                                            </div>
                                        </div>

                                        <div
                                            style={{
                                                display: 'grid',
                                                gridTemplateColumns: 'repeat(3, 1fr)',
                                                gap: 8,
                                            }}
                                        >
                                            <div className="mac-kv">
                                                <span className="mac-kv-label">Disponible</span>
                                                <span className="mac-kv-value" style={{ fontSize: 18, color: '#004797' }}>
                                                    {number(m.available)} u.
                                                </span>
                                            </div>
                                            <div className="mac-kv">
                                                <span className="mac-kv-label">Físico</span>
                                                <span className="mac-kv-value" style={{ fontSize: 18 }}>
                                                    {number(m.physical)} u.
                                                </span>
                                            </div>
                                            <div className="mac-kv">
                                                <span className="mac-kv-label">Reservado</span>
                                                <span className="mac-kv-value" style={{ fontSize: 18 }}>
                                                    {number(m.reserved)} u.
                                                </span>
                                            </div>
                                        </div>

                                        <div
                                            style={{
                                                display: 'grid',
                                                gridTemplateColumns: 'repeat(3, 1fr)',
                                                gap: 8,
                                            }}
                                        >
                                            <div className="mac-kv">
                                                <span className="mac-kv-label">Mín. / Seg.</span>
                                                <span className="mac-kv-value">
                                                    {number(m.minimum)} / {number(m.safety)} u.
                                                </span>
                                            </div>
                                            <div className="mac-kv">
                                                <span className="mac-kv-label">Costo unit.</span>
                                                <span className="mac-kv-value">{money(quickItem.precio_compra)}</span>
                                            </div>
                                            <div className="mac-kv">
                                                <span className="mac-kv-label">Precio venta</span>
                                                <span className="mac-kv-value">{money(quickItem.precio)}</span>
                                            </div>
                                        </div>

                                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                            <button
                                                type="button"
                                                className="inv-move-btn inv-move-btn--in"
                                                style={{ flex: 1, justifyContent: 'center', height: 34 }}
                                                onClick={() => {
                                                    const target = quickItem;
                                                    setQuickItem(null);
                                                    openAdjustModal(target, 'entrada');
                                                }}
                                            >
                                                <Plus size={14} /> Entrada
                                            </button>
                                            <button
                                                type="button"
                                                className="inv-move-btn inv-move-btn--out"
                                                style={{ flex: 1, justifyContent: 'center', height: 34 }}
                                                disabled={m.available <= 0}
                                                onClick={() => {
                                                    const target = quickItem;
                                                    setQuickItem(null);
                                                    openAdjustModal(target, 'salida');
                                                }}
                                            >
                                                <Minus size={14} /> Salida
                                            </button>
                                            <button
                                                type="button"
                                                className="inv-move-btn"
                                                style={{ flex: 1, justifyContent: 'center', height: 34 }}
                                                onClick={() => {
                                                    const target = quickItem;
                                                    setQuickItem(null);
                                                    openAdjustModal(target, 'ajuste');
                                                }}
                                            >
                                                <SlidersHorizontal size={14} /> Ajuste
                                            </button>
                                        </div>

                                        <div
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                paddingTop: 10,
                                                borderTop: '1px solid #eef2f6',
                                                fontSize: 12,
                                                color: '#64748b',
                                            }}
                                        >
                                            <span>{number(quickItem.unidades_vendidas)} ventas acumuladas</span>
                                            <div style={{ display: 'flex', gap: 10 }}>
                                                <Link
                                                    href={`/admin/inventario/movimientos?variante_id=${encodeURIComponent(quickItem.id)}`}
                                                    className="mac-btn mac-btn--ghost"
                                                    style={{ height: 28, padding: '0 10px', fontSize: 12 }}
                                                >
                                                    <ClipboardList size={13} /> Kardex
                                                </Link>
                                                {canViewProducts && (
                                                    <Link
                                                        href={`/admin/products/${quickItem.producto_id}`}
                                                        className="mac-btn mac-btn--ghost"
                                                        style={{ height: 28, padding: '0 10px', fontSize: 12 }}
                                                    >
                                                        Ficha <ExternalLink size={12} />
                                                    </Link>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })(),
                    document.body
                )}
        </>
    );
}

import { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { cartPost } from '../../utils/cartRequest';
import { productImageProps, imageFallback } from '../../utils/productImages';
import '../../../css/home/product-card.css';

const priceFormatter = new Intl.NumberFormat('es-PE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});
const formatPrice = (price) => priceFormatter.format(Number(price || 0));

export default function ProductCard({ product }) {
    const [status, setStatus] = useState('idle'); // idle | adding | added
    const { auth } = usePage().props;

    if (!product) return null;

    const href = `/producto/${product.slug || product.id}`;
    const rawBrand =
        typeof product.marca === 'object' && product.marca !== null
            ? product.marca.nombre
            : product.marca;
    const brandName =
        rawBrand && !/^(sin marca|gen[eé]rico)$/i.test(String(rawBrand).trim())
            ? String(rawBrand).trim()
            : '';
    const technicalName = product.dato_tecnico?.clave
        ? String(product.dato_tecnico.clave).toLocaleLowerCase('es-PE').replace(/^./, letter => letter.toLocaleUpperCase('es-PE'))
        : '';

    const currentPrice = Number(product.precio_actual || 0);
    const oldPrice = Number(product.precio_anterior || 0);
    const hasDiscount = oldPrice > currentPrice && currentPrice > 0;
    // Derive the badge from the prices actually displayed, so it cannot
    // advertise a discount that is inconsistent with the card.
    const discountPct = hasDiscount ? Math.round(100 * (1 - currentPrice / oldPrice)) : 0;

    const stock = Number(product.stock || 0);
    const inStock = stock > 0;
    const lowStock = stock > 0 && stock <= 2;

    const handleAddToCart = (e) => {
        if (e) e.preventDefault();
        if (!inStock || status === 'adding') return;

        cartPost(
            '/cart/add',
            {
                producto_id: product.id,
                variante_id: product.variante_id,
                cantidad: 1,
                precio: product.precio_actual,
            },
            {
                preserveScroll: true,
                onStart: () => setStatus('adding'),
                onSuccess: () => {
                    setStatus('added');
                    window.dispatchEvent(new CustomEvent('open-cart'));
                    setTimeout(() => setStatus('idle'), 900);
                },
                onError: () => setStatus('idle'),
            }
        );
    };

    return (
        <article className="efe-product-card">
            {discountPct >= 5 && (
                <div className="efe-product-badges">
                    <span className="efe-badge-discount">-{discountPct}%</span>
                </div>
            )}

            <div className="efe-product-actions-top">
                <button
                    type="button"
                    className="efe-action-btn efe-quick-view-btn"
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        window.dispatchEvent(new CustomEvent('open-quick-view', { detail: product }));
                    }}
                    title="Vista rápida"
                    aria-label={`Vista rápida de ${product.nombre}`}
                >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
                        <circle cx="12" cy="12" r="3" />
                    </svg>
                </button>
                <button
                    type="button"
                    className="efe-action-btn efe-wishlist-btn"
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (auth?.user) {
                            window.dispatchEvent(new CustomEvent('open-list-modal', { detail: product }));
                        } else {
                            router.get('/login');
                        }
                    }}
                    title="Guardar en mis listas"
                    aria-label={`Guardar ${product.nombre} en mis listas`}
                >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                    </svg>
                </button>
            </div>

            <Link className="efe-product-img-wrap" href={href} aria-label={product.nombre}>
                <img
                    {...productImageProps(product.imagen)}
                    alt={product.nombre}
                    loading="lazy"
                    onError={imageFallback}
                />
            </Link>

            <div className="efe-product-info">
                {brandName && <span className="efe-brand-name">{brandName}</span>}

                <h3 className="efe-product-name">
                    <Link href={href}>{product.nombre}</Link>
                </h3>

                <p className="efe-product-detail">
                    {product.dato_tecnico?.valor
                        ? `${technicalName}: ${product.dato_tecnico.valor}`
                        : product.sku ? `Modelo: ${product.sku}` : '\u00a0'}
                </p>

                <div className="efe-price-row">
                    <span className="efe-price-current">S/ {formatPrice(currentPrice)}</span>
                    {hasDiscount && (
                        <span className="efe-price-old">S/ {formatPrice(oldPrice)}</span>
                    )}
                </div>

                <div
                    className={`efe-stock-line ${
                        !inStock ? 'is-out' : lowStock ? 'is-low' : 'is-in'
                    }`}
                >
                    <span className="efe-stock-dot" aria-hidden="true" />
                    <span>
                        {!inStock
                            ? 'Sin stock'
                            : lowStock
                              ? `Últimas ${stock} und.`
                              : 'En stock'}
                    </span>
                </div>
            </div>

            <div className="efe-product-actions">
                {inStock ? (
                    <button
                        type="button"
                        className={`efe-btn-cart ${status === 'adding' ? 'is-loading' : ''} ${
                            status === 'added' ? 'is-success' : ''
                        }`}
                        onClick={handleAddToCart}
                        disabled={status === 'adding'}
                        aria-label={`Agregar ${product.nombre} al carrito`}
                    >
                        {status === 'adding' ? (
                            <span>Agregando…</span>
                        ) : status === 'added' ? (
                            <>
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <polyline points="20 6 9 17 4 12" />
                                </svg>
                                <span>Agregado</span>
                            </>
                        ) : (
                            <>
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <circle cx="9" cy="21" r="1" />
                                    <circle cx="20" cy="21" r="1" />
                                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                                </svg>
                                <span>Agregar</span>
                            </>
                        )}
                    </button>
                ) : (
                    <Link className="efe-btn-cart is-secondary" href={href}>
                        Ver producto
                    </Link>
                )}
            </div>
        </article>
    );
}

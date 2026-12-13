import { productImageProps, imageFallback } from '../../utils/productImages';
import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import useStoreDialog from '../../Hooks/useStoreDialog';
import { Link, router, usePage } from '@inertiajs/react';
import { motion, AnimatePresence } from 'framer-motion';
import { descriptionToPlainText } from '../ProductDescription';
import '../../../css/home/quick-view.css';

const cleanBrandName = (brand) => {
    const raw = String(brand || '').trim();
    if (!raw || /^(sin marca|gen[eé]rico)$/i.test(raw)) {
        return '';
    }
    return raw;
};

const extractQuickSpecs = (descripcion, brandToSkip = '') => {
    const plain = descriptionToPlainText(descripcion || '');
    if (!plain) return [];

    const normalizedBrand = brandToSkip.toLowerCase();
    return plain
        .split(/\r?\n/)
        .map((line) => line.replace(/^[\s•\-*]+/, '').trim())
        .filter((line) => {
            if (!line || line.length < 3) return false;
            if (/^marca\s*:/i.test(line) && normalizedBrand && line.toLowerCase().includes(normalizedBrand)) {
                return false;
            }
            return true;
        })
        .slice(0, 4);
};

export default function QuickViewModal({ product, isOpen, onClose, onAddToCart, adding = false }) {
    const panel = useStoreDialog(isOpen && !!product, onClose);
    const { errors, commercePolicy = {} } = usePage().props;
    const [quantity, setQuantity] = useState(1);
    const isAdding = adding;

    useEffect(() => {
        setQuantity(1);
    }, [product?.id, isOpen]);

    const brandLabel = useMemo(() => cleanBrandName(product?.marca), [product?.marca]);
    const specLines = useMemo(
        () => extractQuickSpecs(product?.descripcion, brandLabel),
        [product?.descripcion, brandLabel]
    );

    if (!product) return null;

    const maxPermitido = Math.min(commercePolicy.max_quantity ?? 5, product?.stock || 0);
    const hasRealDiscount =
        Number(product.precio_anterior || 0) > Number(product.precio_actual || 0) &&
        Number(product.descuento || 0) >= 5;

    const formatPrice = (price) =>
        new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
            Number(price || 0)
        );

    const handleAdd = (e) => {
        onAddToCart(product, quantity, e);
    };

    const goToProduct = () => {
        onClose?.();
        router.get(`/producto/${product.slug || product.id}`);
    };

    const modalNode = (
        <AnimatePresence>
            {isOpen && product && (
                <motion.div
                    className="efe-quick-view-overlay"
                    onClick={onClose}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                >
                    <motion.div
                        ref={panel}
                        role="dialog"
                        aria-modal="true"
                        aria-label={`Vista rápida: ${product.nombre}`}
                        tabIndex={-1}
                        className="efe-quick-view-modal"
                        onClick={(e) => e.stopPropagation()}
                        initial={{ opacity: 0, scale: 0.96, y: 14 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, y: 14 }}
                        transition={{ duration: 0.18, ease: 'easeOut' }}
                    >
                        <button
                            type="button"
                            className="efe-quick-view-close"
                            onClick={onClose}
                            aria-label="Cerrar vista rápida"
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                        </button>

                        <div className="efe-qv-content">
                            <div className="efe-qv-image-side" onClick={goToProduct} style={{ cursor: 'pointer' }}>
                                <img
                                    {...productImageProps(product.imagen, 640, '(max-width: 768px) 90vw, 440px')}
                                    onError={imageFallback}
                                    alt={product.nombre}
                                    className="efe-qv-main-img"
                                />
                                {hasRealDiscount && (
                                    <span className="efe-qv-discount">-{product.descuento}%</span>
                                )}
                            </div>

                            <div className="efe-qv-info-side">
                                <div className="efe-qv-meta-top">
                                    {brandLabel && <span className="efe-qv-brand">{brandLabel}</span>}
                                    {product.sku && <span className="efe-qv-sku">SKU: {product.sku}</span>}
                                </div>

                                <h2 className="efe-qv-title" onClick={goToProduct} style={{ cursor: 'pointer' }}>
                                    {product.nombre}
                                </h2>

                                {errors?.cart && <p className="efe-qv-error" role="alert">{errors.cart}</p>}

                                <div className="efe-qv-prices-block">
                                    <div className="efe-qv-prices">
                                        <span className="efe-qv-current-price">
                                            S/ {formatPrice(product.precio_actual)}
                                        </span>
                                        {hasRealDiscount && (
                                            <span className="efe-qv-old-price">
                                                S/ {formatPrice(product.precio_anterior)}
                                            </span>
                                        )}
                                    </div>
                                    <span className="efe-qv-tax-caption">
                                        Incluye IGV
                                    </span>
                                </div>

                                {specLines.length > 0 ? (
                                    <ul className="efe-qv-specs-list" aria-label="Especificaciones principales">
                                        {specLines.map((line, idx) => {
                                            const colonIdx = line.indexOf(':');
                                            if (colonIdx > 0 && colonIdx < 28) {
                                                const key = line.slice(0, colonIdx).trim();
                                                const val = line.slice(colonIdx + 1).trim();
                                                return (
                                                    <li key={idx}>
                                                        <span className="efe-qv-spec-key">{key}:</span>{' '}
                                                        <span className="efe-qv-spec-val">{val}</span>
                                                    </li>
                                                );
                                            }
                                            return <li key={idx}>{line}</li>;
                                        })}
                                    </ul>
                                ) : (
                                    <p className="efe-qv-desc">
                                        Consulta las especificaciones completas, medidas y opciones de despacho en la ficha técnica del equipo.
                                    </p>
                                )}

                                <div className={`efe-qv-stock-row ${product.stock <= 0 ? 'is-out' : product.stock <= 2 ? 'is-low' : 'is-ok'}`}>
                                    <span className="efe-qv-stock-dot" aria-hidden="true" />
                                    {product.stock > 2
                                        ? `Disponible en almacén (${product.stock} unid.)`
                                        : product.stock > 0
                                        ? `Últimas ${product.stock} ${product.stock === 1 ? 'unidad disponible' : 'unidades disponibles'} en almacén`
                                        : 'Temporalmente sin existencias'}
                                </div>

                                <div className="efe-qv-actions">
                                    {product.stock > 0 ? (
                                        <>
                                            <div className="efe-qv-primary-actions">
                                                <div className="efe-qv-qty" aria-label="Cantidad">
                                                    <button
                                                        type="button"
                                                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                                                        disabled={quantity <= 1}
                                                        aria-label="Reducir cantidad"
                                                    >
                                                        −
                                                    </button>
                                                    <span>{quantity}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setQuantity(Math.min(maxPermitido, quantity + 1))}
                                                        disabled={quantity >= maxPermitido}
                                                        aria-label="Aumentar cantidad"
                                                    >
                                                        +
                                                    </button>
                                                </div>

                                                <button
                                                    type="button"
                                                    className="efe-qv-btn-secondary"
                                                    onClick={(e) => handleAdd(e)}
                                                    disabled={isAdding}
                                                >
                                                    {isAdding ? 'Agregando...' : 'Agregar al carrito'}
                                                </button>
                                            </div>
                                            <button
                                                type="button"
                                                className="efe-qv-btn-primary efe-qv-buy-now"
                                                onClick={(e) => {
                                                    onAddToCart(product, quantity, e, true);
                                                }}
                                                disabled={isAdding}
                                            >
                                                Comprar ahora
                                            </button>
                                        </>
                                    ) : (
                                        <button
                                            type="button"
                                            className="efe-qv-btn-disabled"
                                            disabled
                                        >
                                            Sin stock disponible
                                        </button>
                                    )}
                                </div>

                                <div className="efe-qv-more">
                                    <Link href={`/producto/${product.slug || product.id}`} onClick={onClose}>
                                        Ver ficha técnica completa
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                            <line x1="5" y1="12" x2="19" y2="12" />
                                            <polyline points="12 5 19 12 12 19" />
                                        </svg>
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );

    if (typeof document !== 'undefined') {
        return createPortal(modalNode, document.body);
    }

    return modalNode;
}

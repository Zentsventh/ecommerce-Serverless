import { cartPost } from '../utils/cartRequest';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Head, usePage, router, Link } from '@inertiajs/react';
import { fireConfetti } from '../utils/confetti';
import { useDeviceContext } from '@/Contexts/DeviceContext';

/* Componentes */
import Header from '../Components/Home/Header';
import CategoryNavBar from '../Components/Home/CategoryNavBar';
import CategoryDrawer from '../Components/Home/CategoryDrawer';
import Footer from '../Components/Home/Footer';
import ProductReviews from '../Components/Home/ProductReviews';
import LoginModal from '../Components/Home/LoginModal';
import AddToListModal from '../Components/Home/AddToListModal';
import CartDrawer from '../Components/Home/CartDrawer';
import { DEFAULT_IMAGE } from '../Components/Home/constants';

/* Estilos */
import '../../css/home/base.css';
import '../../css/home/header.css';
import '../../css/home/category-nav.css';
import '../../css/home/category-drawer.css';
import '../../css/home/footer.css';
import '../../css/home/producto.css';

/* Formateador de precios */
const formatPrice = (price) =>
    new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
        Number(price || 0)
    );

/* ── Sección: Arma tu Pack de Trabajo (Comprados frecuentemente juntos) ── */
function BundleSection({ producto, complementarios = [] }) {
    const accesorios = Array.isArray(complementarios) ? complementarios.slice(0, 2) : [];
    const [selectedIds, setSelectedIds] = useState(() =>
        accesorios.length > 0 ? [accesorios[0].id] : []
    );
    const [isAddingBundle, setIsAddingBundle] = useState(false);

    useEffect(() => {
        setSelectedIds(accesorios.length > 0 ? [accesorios[0].id] : []);
    }, [producto?.id]);

    if (!producto?.stock || producto.stock <= 0 || accesorios.length === 0) {
        return null;
    }

    const toggleItem = (id) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const chosenAccessories = accesorios.filter((a) => selectedIds.includes(a.id));
    const totalPaquete =
        Number(producto.precio_actual || 0) +
        chosenAccessories.reduce((sum, a) => sum + Number(a.precio_actual || 0), 0);

    const handleAddBundle = (e) => {
        if (isAddingBundle) return;
        setIsAddingBundle(true);

        const queue = [
            {
                producto_id: producto.id,
                variante_id: producto.variante_id,
                cantidad: 1,
                precio: producto.precio_actual,
            },
            ...chosenAccessories.map((acc) => ({
                producto_id: acc.id,
                variante_id: acc.variante_id,
                cantidad: 1,
                precio: acc.precio_actual,
            })),
        ];

        const runStep = (idx) => {
            if (idx >= queue.length) {
                setIsAddingBundle(false);
                if (e?.currentTarget) fireConfetti(e);
                window.dispatchEvent(new CustomEvent('open-cart'));
                return;
            }
            cartPost('/cart/add', queue[idx], {
                preserveScroll: true,
                onSuccess: () => runStep(idx + 1),
                onError: () => runStep(idx + 1),
            });
        };

        runStep(0);
    };

    return (
        <section className="kimura-pdp-shell kimura-section-block" aria-label="Pack recomendado">
            <div className="kimura-section-head">
                <div>
                    <span className="kimura-section-eyebrow">Complementos de taller</span>
                    <h2 className="kimura-section-title">Arma tu pack de trabajo</h2>
                </div>
            </div>

            <div className="kimura-bundle-panel">
                <div className="kimura-bundle-items">
                    {/* Producto base */}
                    <div className="kimura-bundle-card is-base">
                        <div className="kimura-bundle-check" aria-hidden="true">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                        </div>
                        <div className="kimura-bundle-thumb">
                            <img
                                src={producto.imagen || DEFAULT_IMAGE}
                                alt={producto.nombre}
                                onError={(e) => {
                                    e.currentTarget.onerror = null;
                                    e.currentTarget.src = DEFAULT_IMAGE;
                                }}
                            />
                        </div>
                        <span className="kimura-bundle-tag">Equipo principal</span>
                        <span className="kimura-bundle-name">{producto.nombre}</span>
                        <span className="kimura-bundle-price">S/ {formatPrice(producto.precio_actual)}</span>
                    </div>

                    {accesorios.map((acc) => {
                        const checked = selectedIds.includes(acc.id);
                        return (
                            <div key={acc.id} style={{ display: 'flex', alignItems: 'stretch', gap: '12px' }}>
                                <div className="kimura-bundle-plus" aria-hidden="true">+</div>
                                <div
                                    role="checkbox"
                                    aria-checked={checked}
                                    tabIndex={0}
                                    onClick={() => toggleItem(acc.id)}
                                    onKeyDown={(ev) => {
                                        if (ev.key === 'Enter' || ev.key === ' ') {
                                            ev.preventDefault();
                                            toggleItem(acc.id);
                                        }
                                    }}
                                    className={`kimura-bundle-card ${checked ? 'is-selected' : ''}`}
                                >
                                    <div className="kimura-bundle-check">
                                        {checked && (
                                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                                <polyline points="20 6 9 17 4 12" />
                                            </svg>
                                        )}
                                    </div>
                                    <div className="kimura-bundle-thumb">
                                        <img
                                            src={acc.imagen || DEFAULT_IMAGE}
                                            alt={acc.nombre}
                                            onError={(e) => {
                                                e.currentTarget.onerror = null;
                                                e.currentTarget.src = DEFAULT_IMAGE;
                                            }}
                                        />
                                    </div>
                                    <span className="kimura-bundle-tag">{acc.marca || 'Complemento'}</span>
                                    <span className="kimura-bundle-name">{acc.nombre}</span>
                                    <span className="kimura-bundle-price">S/ {formatPrice(acc.precio_actual)}</span>
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="kimura-bundle-summary">
                    <span className="kimura-bundle-total-label">
                        Total por {chosenAccessories.length + 1}{' '}
                        {chosenAccessories.length === 0 ? 'producto' : 'productos seleccionados'}
                    </span>
                    <div className="kimura-bundle-total-val">S/ {formatPrice(totalPaquete)}</div>
                    <button
                        type="button"
                        className="kimura-btn-buy-now"
                        style={{ height: '46px', fontSize: '14px' }}
                        onClick={handleAddBundle}
                        disabled={isAddingBundle}
                    >
                        {isAddingBundle ? 'Agregando pack...' : 'Agregar pack al carrito'}
                    </button>
                </div>
            </div>
        </section>
    );
}

/* ── Sección: Clientes también compraron (Carrusel organizado de 4 columnas) ── */
function RelatedProductsSection({ recomendados = [], categoriaLink, categoriaNombre }) {
    const trackRef = useRef(null);
    const [canPrev, setCanPrev] = useState(false);
    const [canNext, setCanNext] = useState(false);
    const [addingId, setAddingId] = useState(null);
    const [addedId, setAddedId] = useState(null);

    const updateScrollState = useCallback(() => {
        const el = trackRef.current;
        if (!el) return;
        setCanPrev(el.scrollLeft > 4);
        setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    }, []);

    useEffect(() => {
        const el = trackRef.current;
        if (!el) return;
        updateScrollState();
        const ro = new ResizeObserver(updateScrollState);
        ro.observe(el);
        return () => ro.disconnect();
    }, [recomendados.length, updateScrollState]);

    if (!Array.isArray(recomendados) || recomendados.length === 0) {
        return null;
    }

    const scrollByPage = (dir) => {
        const el = trackRef.current;
        if (!el) return;
        el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: 'smooth' });
    };

    const handleQuickAdd = (e, rec) => {
        e.preventDefault();
        e.stopPropagation();
        if (addingId || !rec.stock || rec.stock <= 0) return;

        setAddingId(rec.id);
        cartPost(
            '/cart/add',
            {
                producto_id: rec.id,
                variante_id: rec.variante_id,
                cantidad: 1,
                precio: rec.precio_actual,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    fireConfetti(e);
                    setAddingId(null);
                    setAddedId(rec.id);
                    window.dispatchEvent(new CustomEvent('open-cart'));
                    setTimeout(() => setAddedId(null), 1200);
                },
                onError: () => setAddingId(null),
            }
        );
    };

    return (
        <section className="kimura-pdp-shell kimura-section-block" aria-labelledby="kimura-related-heading">
            <div className="kimura-section-head">
                <div>
                    <span className="kimura-section-eyebrow">Alternativas y equipos similares</span>
                    <h2 id="kimura-related-heading" className="kimura-section-title">
                        Clientes también compraron
                    </h2>
                </div>

                <div className="kimura-section-controls">
                    <Link
                        href={categoriaLink || '/catalogo'}
                        className="kimura-see-all-link"
                    >
                        {categoriaNombre ? `Ver más en ${categoriaNombre}` : 'Ver catálogo completo'} →
                    </Link>

                    {(canPrev || canNext) && (
                        <div className="kimura-carousel-btn-group" aria-label="Controles de carrusel">
                            <button
                                type="button"
                                className="kimura-round-arrow"
                                onClick={() => scrollByPage(-1)}
                                disabled={!canPrev}
                                aria-label="Ver anteriores"
                            >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="15 18 9 12 15 6" />
                                </svg>
                            </button>
                            <button
                                type="button"
                                className="kimura-round-arrow"
                                onClick={() => scrollByPage(1)}
                                disabled={!canNext}
                                aria-label="Ver siguientes"
                            >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="9 18 15 12 9 6" />
                                </svg>
                            </button>
                        </div>
                    )}
                </div>
            </div>

            <div
                className="kimura-related-track"
                ref={trackRef}
                onScroll={updateScrollState}
            >
                {recomendados.map((rec) => {
                    const href = `/producto/${rec.slug || rec.id}`;
                    const discount =
                        rec.descuento > 0
                            ? rec.descuento
                            : rec.precio_anterior > rec.precio_actual
                            ? Math.round(100 * (1 - rec.precio_actual / rec.precio_anterior))
                            : 0;
                    const isBusy = addingId === rec.id;
                    const isDone = addedId === rec.id;

                    return (
                        <article key={rec.id} className="kimura-rel-card">
                            {discount > 0 && (
                                <span className="kimura-rel-badge">-{discount}%</span>
                            )}

                            <Link href={href} className="kimura-rel-img-link">
                                <img
                                    src={rec.imagen || DEFAULT_IMAGE}
                                    alt={rec.nombre}
                                    loading="lazy"
                                    onError={(e) => {
                                        e.currentTarget.onerror = null;
                                        e.currentTarget.src = DEFAULT_IMAGE;
                                    }}
                                />
                            </Link>

                            <div className="kimura-rel-body">
                                <span className="kimura-rel-brand">
                                    {rec.marca || 'KIMORA'}
                                </span>

                                <Link href={href} className="kimura-rel-name">
                                    {rec.nombre}
                                </Link>

                                <div className="kimura-rel-price-block">
                                    <span className="kimura-rel-price-now">
                                        S/ {formatPrice(rec.precio_actual)}
                                    </span>
                                    {rec.precio_anterior > rec.precio_actual && (
                                        <span className="kimura-rel-price-old">
                                            S/ {formatPrice(rec.precio_anterior)}
                                        </span>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    className="kimura-rel-cta"
                                    disabled={!rec.stock || rec.stock <= 0 || isBusy}
                                    onClick={(e) => handleQuickAdd(e, rec)}
                                >
                                    {!rec.stock || rec.stock <= 0 ? (
                                        'Sin stock'
                                    ) : isBusy ? (
                                        'Agregando...'
                                    ) : isDone ? (
                                        '¡Agregado!'
                                    ) : (
                                        <>
                                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                                <circle cx="9" cy="21" r="1" />
                                                <circle cx="20" cy="21" r="1" />
                                                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                                            </svg>
                                            Agregar al carrito
                                        </>
                                    )}
                                </button>
                            </div>
                        </article>
                    );
                })}
            </div>
        </section>
    );
}

/* ── Página Principal de Detalle de Producto ── */
export default function Producto() {
    const {
        producto: baseProducto,
        detalles,
        auth,
        logoUrl,
        recomendados = [],
        complementarios = [],
        flash,
        cart,
        categorias,
        canonicalUrl,
        promedioEstrellas = 0,
        totalReviews = 0,
        commercePolicy,
    } = usePage().props;

    const [selectedVariantId, setSelectedVariantId] = useState(baseProducto?.variante_id);
    const selectedVariant = baseProducto?.variantes?.find(
        (v) => v.variante_id === Number(selectedVariantId)
    );
    const producto = { ...baseProducto, ...selectedVariant };
    producto.descuento =
        producto.precio_anterior > producto.precio_actual
            ? Math.round(100 * (1 - producto.precio_actual / producto.precio_anterior))
            : 0;
    const ahorroMonto =
        producto.precio_anterior > producto.precio_actual
            ? Number(producto.precio_anterior) - Number(producto.precio_actual)
            : 0;

    useEffect(() => {
        setSelectedVariantId(baseProducto?.variante_id);
    }, [baseProducto?.id, baseProducto?.variante_id]);

    const { isMobile } = useDeviceContext();
    const [isCatOpen, setIsCatOpen] = useState(false);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [isLoginOpen, setIsLoginOpen] = useState(false);
    const [isListModalOpen, setIsListModalOpen] = useState(false);
    const [copiedLink, setCopiedLink] = useState(false);

    /* Galería e interacción de zoom */
    const images =
        detalles?.todas_imagenes?.length > 0
            ? detalles.todas_imagenes
            : [producto?.imagen || DEFAULT_IMAGE];
    const [activeIndex, setActiveIndex] = useState(0);
    const activeImage = images[activeIndex] || images[0] || DEFAULT_IMAGE;
    const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
    const [isZooming, setIsZooming] = useState(false);

    /* Compra y pestañas */
    const [quantity, setQuantity] = useState(1);
    const maxPermitido = Math.max(
        1,
        Math.min(commercePolicy?.max_quantity || 10, producto?.stock || 0)
    );
    const [isAdding, setIsAdding] = useState(false);
    const [addSuccess, setAddSuccess] = useState(false);
    const [activeTab, setActiveTab] = useState('desc');

    useEffect(() => {
        setQuantity(1);
        setActiveIndex(0);
        setIsZooming(false);
    }, [producto?.id]);

    useEffect(() => {
        const handleOpenCart = () => setIsCartOpen(true);
        const handleOpenCategories = () => setIsCatOpen(true);
        window.addEventListener('open-cart', handleOpenCart);
        window.addEventListener('open-categories', handleOpenCategories);

        if (producto?.id) {
            try {
                let viewed = JSON.parse(localStorage.getItem('recently_viewed') || '[]');
                viewed = viewed.filter((p) => p.id !== producto.id);
                viewed.unshift({
                    id: producto.id,
                    nombre: producto.nombre,
                    imagen: producto.imagen || detalles?.todas_imagenes?.[0] || DEFAULT_IMAGE,
                    slug: producto.slug || producto.id,
                });
                if (viewed.length > 10) viewed = viewed.slice(0, 10);
                localStorage.setItem('recently_viewed', JSON.stringify(viewed));
            } catch {
                // ignore storage quota errors
            }
        }

        return () => {
            window.removeEventListener('open-cart', handleOpenCart);
            window.removeEventListener('open-categories', handleOpenCategories);
        };
    }, [producto?.id]);

    const handleMouseMove = (e) => {
        const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
        setZoomPos({
            x: ((e.clientX - left) / width) * 100,
            y: ((e.clientY - top) / height) * 100,
        });
    };

    const handleAddToCart = (e) => {
        if (isAdding) return;
        setIsAdding(true);
        cartPost(
            '/cart/add',
            {
                producto_id: producto.id,
                variante_id: producto.variante_id,
                cantidad: quantity,
                precio: producto.precio_actual,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (e?.currentTarget) fireConfetti(e);
                    setIsAdding(false);
                    setAddSuccess(true);
                    window.dispatchEvent(new CustomEvent('open-cart'));
                    setTimeout(() => setAddSuccess(false), 1000);
                },
                onError: () => setIsAdding(false),
            }
        );
    };

    const handleQuickBuy = () => {
        if (isAdding) return;
        setIsAdding(true);
        cartPost(
            '/cart/add',
            {
                producto_id: producto.id,
                variante_id: producto.variante_id,
                cantidad: quantity,
                precio: producto.precio_actual,
            },
            {
                preserveScroll: true,
                onSuccess: () => router.get('/checkout'),
                onError: () => setIsAdding(false),
            }
        );
    };

    const handleShareLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopiedLink(true);
            setTimeout(() => setCopiedLink(false), 1800);
        } catch {
            // fallback silencioso
        }
    };

    /* Construir ficha técnica consolidada (especificaciones + metadatos base) */
    const rawSpecs = Array.isArray(detalles?.especificaciones) ? detalles.especificaciones : [];
    const baseSpecs = [
        producto?.marca ? { nombre: 'Marca', valor: producto.marca } : null,
        producto?.sku ? { nombre: 'Código / SKU', valor: producto.sku } : null,
        detalles?.subcategoria?.nombre
            ? { nombre: 'Línea de producto', valor: detalles.subcategoria.nombre }
            : detalles?.categoria_principal?.nombre
            ? { nombre: 'Categoría', valor: detalles.categoria_principal.nombre }
            : null,
        producto?.peso ? { nombre: 'Peso aproximado', valor: `${producto.peso} kg` } : null,
    ].filter(Boolean);

    const existingNames = new Set(rawSpecs.map((s) => String(s.nombre || '').toLowerCase()));
    const mergedSpecs = [
        ...baseSpecs.filter((b) => !existingNames.has(b.nombre.toLowerCase())),
        ...rawSpecs,
        {
            nombre: 'Disponibilidad en almacén',
            valor: producto?.stock > 0 ? `${producto.stock} unidades disponibles` : 'Agotado',
        },
    ];

    const quickHighlightSpecs = mergedSpecs.slice(0, 4);

    const catPrincipal = detalles?.categoria_principal;
    const subCat = detalles?.subcategoria;
    const relatedCategoryLink = subCat?.slug
        ? `/catalogo?categoria=${encodeURIComponent(catPrincipal?.slug || '')}&subcategoria=${encodeURIComponent(subCat.slug)}`
        : catPrincipal?.slug
        ? `/catalogo?categoria=${encodeURIComponent(catPrincipal.slug)}`
        : '/catalogo';

    return (
        <div className="efe-producto-page">
            <Head>
                <link head-key="canonical" rel="canonical" href={canonicalUrl} />
                <title>
                    {producto?.nombre
                        ? `${producto.nombre} | KIMORA`
                        : 'Producto | KIMORA'}
                </title>
                <meta
                    head-key="description"
                    name="description"
                    content={
                        producto?.descripcion?.replace(/<[^>]+>/g, ' ')?.trim()?.substring(0, 155) ||
                        'Equipos y herramientas profesionales en Inversiones Kimora.'
                    }
                />
                <meta
                    property="og:title"
                    content={
                        producto?.nombre
                            ? `${producto.nombre} | KIMORA`
                            : 'KIMORA | Tu tienda de productos de Ferretería'
                    }
                />
                <meta property="og:type" content="product" />
                {images[0] && <meta property="og:image" content={images[0]} />}
                <meta property="product:price:amount" content={producto?.precio_actual} />
                <meta property="product:price:currency" content="PEN" />
            </Head>

            <Header
                cartCount={cart?.count || 0}
                onOpenCart={() => window.dispatchEvent(new CustomEvent('open-cart'))}
                onOpenCategories={() => setIsCatOpen(true)}
                logoUrl={logoUrl}
            />
            <CategoryNavBar
                categorias={categorias || []}
                onOpenCategories={() => setIsCatOpen(true)}
            />

            {/* Contenedor Maestro de Producto */}
            <main className="efe-producto-container">
                {/* Barra superior: Breadcrumb jerárquico + SKU */}
                <div className="kimura-pdp-topbar">
                    <nav className="efe-breadcrumb" aria-label="Ruta de navegación">
                        <Link href="/">Inicio</Link>
                        <span className="bc-sep">›</span>
                        {catPrincipal ? (
                            <>
                                <Link href={`/catalogo?categoria=${encodeURIComponent(catPrincipal.slug)}`}>
                                    {catPrincipal.nombre}
                                </Link>
                                <span className="bc-sep">›</span>
                            </>
                        ) : null}
                        {subCat ? (
                            <>
                                <Link
                                    href={`/catalogo?categoria=${encodeURIComponent(catPrincipal?.slug || '')}&subcategoria=${encodeURIComponent(subCat.slug)}`}
                                >
                                    {subCat.nombre}
                                </Link>
                                <span className="bc-sep">›</span>
                            </>
                        ) : null}
                        <span className="bc-current">{producto?.nombre}</span>
                    </nav>

                    {producto?.sku && (
                        <span className="kimura-sku-chip">SKU: {producto.sku}</span>
                    )}
                </div>

                {/* Bloque Principal: Galería + Buy Box */}
                <section className="kimura-pdp-hero">
                    {/* Izquierda: Galería Profesional */}
                    <div className="kimura-gallery-col">
                        <div className="kimura-gallery-stage">
                            {images.length > 1 && (
                                <div className="kimura-thumbs-rail" role="tablist" aria-label="Miniaturas del producto">
                                    {images.map((imgUrl, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            className={`kimura-thumb-btn ${activeIndex === idx ? 'is-active' : ''}`}
                                            onClick={() => {
                                                setActiveIndex(idx);
                                                setIsZooming(false);
                                            }}
                                            aria-label={`Ver imagen ${idx + 1}`}
                                        >
                                            <img
                                                src={imgUrl}
                                                alt={`${producto?.nombre} vista ${idx + 1}`}
                                                onError={(e) => {
                                                    e.currentTarget.onerror = null;
                                                    e.currentTarget.src = DEFAULT_IMAGE;
                                                }}
                                            />
                                        </button>
                                    ))}
                                </div>
                            )}

                            <div className="kimura-main-viewport">
                                <div className="kimura-viewport-badges">
                                    {producto.descuento > 0 && (
                                        <span className="kimura-discount-pill">
                                            -{producto.descuento}% DCTO
                                        </span>
                                    )}
                                </div>

                                {images.length > 1 && (
                                    <span className="kimura-counter-pill">
                                        {activeIndex + 1} / {images.length}
                                    </span>
                                )}

                                {images.length > 1 && !isZooming && (
                                    <>
                                        <button
                                            type="button"
                                            className="kimura-nav-img-btn is-prev"
                                            onClick={() =>
                                                setActiveIndex((prev) =>
                                                    prev === 0 ? images.length - 1 : prev - 1
                                                )
                                            }
                                            aria-label="Imagen anterior"
                                        >
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                                                <polyline points="15 18 9 12 15 6" />
                                            </svg>
                                        </button>
                                        <button
                                            type="button"
                                            className="kimura-nav-img-btn is-next"
                                            onClick={() =>
                                                setActiveIndex((prev) =>
                                                    prev === images.length - 1 ? 0 : prev + 1
                                                )
                                            }
                                            aria-label="Siguiente imagen"
                                        >
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                                                <polyline points="9 18 15 12 9 6" />
                                            </svg>
                                        </button>
                                    </>
                                )}

                                <div
                                    onMouseMove={isZooming ? handleMouseMove : undefined}
                                    onClick={() => setIsZooming(!isZooming)}
                                    onMouseLeave={() => setIsZooming(false)}
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        backgroundImage: isZooming ? `url(${activeImage})` : 'none',
                                        backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
                                        backgroundSize: '165%',
                                        backgroundRepeat: 'no-repeat',
                                        cursor: isZooming ? 'zoom-out' : 'zoom-in',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >
                                    <img
                                        src={activeImage}
                                        alt={producto?.nombre}
                                        onError={(e) => {
                                            e.currentTarget.onerror = null;
                                            e.currentTarget.src = DEFAULT_IMAGE;
                                        }}
                                        style={{
                                            width: '100%',
                                            height: '100%',
                                            objectFit: 'contain',
                                            padding: 'clamp(16px, 3vw, 28px)',
                                            opacity: isZooming ? 0 : 1,
                                            transition: 'opacity 0.18s ease',
                                        }}
                                    />
                                </div>

                                {!isZooming && (
                                    <span className="kimura-zoom-hint">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                            <circle cx="11" cy="11" r="8" />
                                            <line x1="21" y1="21" x2="16.65" y2="16.65" />
                                            <line x1="11" y1="8" x2="11" y2="14" />
                                            <line x1="8" y1="11" x2="14" y2="11" />
                                        </svg>
                                        Clic para ampliar
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Sello de respaldo comercial */}
                        <div className="kimura-trust-strip">
                            <div className="kimura-trust-item">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                                </svg>
                                <span>Garantía oficial en Perú</span>
                            </div>
                            <div className="kimura-trust-item">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                    <polyline points="14 2 14 8 20 8" />
                                </svg>
                                <span>Ticket interno de compra</span>
                            </div>
                            <div className="kimura-trust-item">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
                                </svg>
                                <span>Soporte técnico Kimora</span>
                            </div>
                        </div>
                    </div>

                    {/* Derecha: Información y Caja de Compra */}
                    <div className="kimura-buybox-col">
                        <div className="kimura-meta-row">
                            {producto?.marca ? (
                                <Link
                                    href={`/catalogo?marca=${encodeURIComponent(producto.marca)}`}
                                    className="kimura-brand-pill"
                                >
                                    {producto.marca}
                                </Link>
                            ) : (
                                <span className="kimura-brand-pill">KIMORA</span>
                            )}

                            {producto?.stock > 5 ? (
                                <span className="kimura-stock-badge in-stock">
                                    <span className="kimura-stock-dot" />
                                    En stock ({producto.stock} disponibles)
                                </span>
                            ) : producto?.stock > 0 ? (
                                <span className="kimura-stock-badge low-stock">
                                    <span className="kimura-stock-dot" />
                                    ¡Últimas {producto.stock} unidades!
                                </span>
                            ) : (
                                <span className="kimura-stock-badge out-stock">
                                    <span className="kimura-stock-dot" />
                                     Temporalmente sin stock
                                </span>
                            )}
                        </div>

                        <h1 className="kimura-pdp-title">{producto?.nombre}</h1>

                        {totalReviews > 0 && (
                            <a href="#product-reviews-section" className="kimura-rating-inline">
                                <span className="kimura-rating-stars">
                                    {'★'.repeat(Math.round(promedioEstrellas))}
                                    {'☆'.repeat(5 - Math.round(promedioEstrellas))}
                                </span>
                                <strong>{promedioEstrellas}/5</strong>
                                <span>({totalReviews} {totalReviews === 1 ? 'opinión' : 'opiniones'})</span>
                            </a>
                        )}

                        {/* Panel de Precio */}
                        <div className="kimura-price-panel">
                            <div className="kimura-price-main-row">
                                <span className="kimura-price-now">
                                    S/ {formatPrice(producto?.precio_actual)}
                                </span>
                                {producto?.precio_anterior > producto?.precio_actual && (
                                    <span className="kimura-price-before">
                                        S/ {formatPrice(producto.precio_anterior)}
                                    </span>
                                )}
                                {ahorroMonto > 0 && (
                                    <span className="kimura-savings-tag">
                                        Ahorras S/ {formatPrice(ahorroMonto)}
                                    </span>
                                )}
                            </div>
                            <div className="kimura-price-tax-note">
                                Precio incluye IGV · Despacho inmediato a Lima y todo el Perú
                            </div>
                        </div>

                        {/* Mini resumen rápido de atributos clave */}
                        {quickHighlightSpecs.length > 0 && (
                            <div className="kimura-quick-specs">
                                {quickHighlightSpecs.map((sp, i) => (
                                    <div key={i} className="kimura-quick-spec-item">
                                        <span className="kimura-quick-spec-label">{sp.nombre}</span>
                                        <span className="kimura-quick-spec-val" title={sp.valor}>
                                            {sp.valor}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {flash?.error && (
                            <div
                                style={{
                                    color: '#991b1b',
                                    backgroundColor: '#fef2f2',
                                    border: '1px solid #fecaca',
                                    padding: '12px 16px',
                                    borderRadius: '12px',
                                    marginBottom: '16px',
                                    fontSize: '13.5px',
                                }}
                            >
                                {flash.error}
                            </div>
                        )}

                        {/* Selector de variantes cuando aplique */}
                        {baseProducto?.variantes?.length > 1 && (
                            <div className="kimura-variant-field">
                                <label htmlFor="kimura-variant-select">Presentación / Modelo</label>
                                <select
                                    id="kimura-variant-select"
                                    className="kimura-variant-select"
                                    value={selectedVariantId || ''}
                                    onChange={(e) => {
                                        setSelectedVariantId(Number(e.target.value));
                                        setQuantity(1);
                                    }}
                                >
                                    {baseProducto.variantes.map((v) => (
                                        <option key={v.variante_id} value={v.variante_id}>
                                            {v.label || v.sku} · S/ {formatPrice(v.precio_actual)}
                                            {v.stock <= 0 ? ' · Agotado' : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {/* Controles de compra */}
                        {producto?.stock > 0 ? (
                            <div className="kimura-purchase-controls">
                                <div className="kimura-qty-and-cart">
                                    <div className="kimura-qty-stepper" aria-label="Selector de cantidad">
                                        <button
                                            type="button"
                                            onClick={() => setQuantity(Math.max(1, quantity - 1))}
                                            disabled={quantity <= 1 || isAdding}
                                            aria-label="Disminuir cantidad"
                                        >
                                            −
                                        </button>
                                        <span>{quantity}</span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setQuantity(Math.min(maxPermitido, quantity + 1))
                                            }
                                            disabled={quantity >= maxPermitido || isAdding}
                                            aria-label="Aumentar cantidad"
                                        >
                                            +
                                        </button>
                                    </div>

                                    <button
                                        type="button"
                                        className="kimura-btn-add-cart"
                                        onClick={handleAddToCart}
                                        disabled={isAdding || addSuccess}
                                    >
                                        {isAdding ? (
                                            'Agregando...'
                                        ) : addSuccess ? (
                                            '✓ Añadido al carrito'
                                        ) : (
                                            <>
                                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                                    <circle cx="9" cy="21" r="1" />
                                                    <circle cx="20" cy="21" r="1" />
                                                    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                                                </svg>
                                                Agregar al carrito
                                            </>
                                        )}
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    className="kimura-btn-buy-now"
                                    onClick={handleQuickBuy}
                                    disabled={isAdding || addSuccess}
                                >
                                    Comprar ahora
                                </button>
                            </div>
                        ) : (
                            <div className="kimura-purchase-controls">
                                <button
                                    type="button"
                                    className="kimura-btn-buy-now"
                                    disabled
                                    style={{ background: '#cbd5e1', boxShadow: 'none', cursor: 'not-allowed' }}
                                >
                                    Producto temporalmente agotado
                                </button>
                            </div>
                        )}

                        {/* Acciones secundarias */}
                        <div className="kimura-secondary-actions">
                            <button
                                type="button"
                                className="kimura-sec-link"
                                onClick={() => {
                                    if (auth?.user) {
                                        setIsListModalOpen(true);
                                    } else {
                                        router.get('/login');
                                    }
                                }}
                            >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                                </svg>
                                Guardar en mis listas
                            </button>

                            <button
                                type="button"
                                className="kimura-sec-link"
                                onClick={handleShareLink}
                            >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="18" cy="5" r="3" />
                                    <circle cx="6" cy="12" r="3" />
                                    <circle cx="18" cy="19" r="3" />
                                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                                    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                                </svg>
                                {copiedLink ? '¡Enlace copiado!' : 'Compartir ficha'}
                            </button>
                        </div>

                        {/* Opciones de entrega organizadas en 2 columnas */}
                        <div className="kimura-logistics-grid">
                            <div className="kimura-logistics-card">
                                <div className="kimura-logistics-icon">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <rect x="1" y="3" width="15" height="13" rx="2" />
                                        <path d="M16 8h4l3 3v5h-7V8z" />
                                        <circle cx="5.5" cy="18.5" r="2.5" />
                                        <circle cx="18.5" cy="18.5" r="2.5" />
                                    </svg>
                                </div>
                                <div>
                                    <div className="kimura-logistics-title">Envío a domicilio</div>
                                    <div className={`kimura-logistics-sub ${producto?.envio_domicilio ? '' : 'is-muted'}`}>
                                        {producto?.envio_domicilio
                                            ? 'Disponible · Lima y provincias'
                                            : 'No disponible'}
                                    </div>
                                </div>
                            </div>

                            <div className="kimura-logistics-card">
                                <div className="kimura-logistics-icon">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                                        <polyline points="9 22 9 12 15 12 15 22" />
                                    </svg>
                                </div>
                                <div>
                                    <div className="kimura-logistics-title">Retiro en tienda</div>
                                    <div className={`kimura-logistics-sub ${producto?.retiro_tienda ? '' : 'is-muted'}`}>
                                        {producto?.retiro_tienda
                                            ? 'Disponible gratis en sede'
                                            : 'Solo despacho a domicilio'}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Pestañas de Información Técnica */}
                <section className="kimura-pdp-tabs" aria-label="Información detallada del producto">
                    <div className="kimura-tabs-nav" role="tablist">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'desc'}
                            onClick={() => setActiveTab('desc')}
                            className={`kimura-tab-trigger ${activeTab === 'desc' ? 'is-active' : ''}`}
                        >
                            Descripción del Producto
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'specs'}
                            onClick={() => setActiveTab('specs')}
                            className={`kimura-tab-trigger ${activeTab === 'specs' ? 'is-active' : ''}`}
                        >
                            Ficha Técnica
                            <span className="kimura-tab-count">{mergedSpecs.length}</span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'warranty'}
                            onClick={() => setActiveTab('warranty')}
                            className={`kimura-tab-trigger ${activeTab === 'warranty' ? 'is-active' : ''}`}
                        >
                            Garantía y Devoluciones
                        </button>
                    </div>

                    <div className="kimura-tab-panel">
                        {activeTab === 'desc' && (
                            <div
                                className="kimura-rich-desc"
                                dangerouslySetInnerHTML={{
                                    __html:
                                        producto?.descripcion ||
                                        '<p>Equipo de uso profesional distribuido por Inversiones Kimora con respaldo técnico y repuestos garantizados.</p>',
                                }}
                            />
                        )}

                        {activeTab === 'specs' && (
                            <div className="kimura-specs-grid">
                                {mergedSpecs.map((spec, idx) => (
                                    <div key={idx} className="kimura-spec-row">
                                        <span className="kimura-spec-key">
                                            {spec.nombre || 'Característica'}
                                        </span>
                                        <span className="kimura-spec-val">{spec.valor}</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {activeTab === 'warranty' && (
                            <div>
                                <div className="kimura-warranty-cards">
                                    <div className="kimura-warranty-box">
                                        <h4>Garantía de Fábrica</h4>
                                        <p>
                                            Cobertura directa ante defectos de fabricación con respaldo técnico autorizado en el Perú.
                                        </p>
                                    </div>
                                    <div className="kimura-warranty-box">
                                        <h4>Cambios en 7 días</h4>
                                        <p>
                                            Solicita cambio o revisión presentando tu comprobante y el equipo con su empaque original.
                                        </p>
                                    </div>
                                    <div className="kimura-warranty-box">
                                        <h4>Servicio Postventa</h4>
                                        <p>
                                            Asesoría para puesta en marcha, consumibles compatibles y repuestos originales.
                                        </p>
                                    </div>
                                </div>

                                {producto?.garantias && (
                                    <div
                                        className="kimura-rich-desc"
                                        style={{ whiteSpace: 'pre-line', paddingTop: '8px' }}
                                    >
                                        {producto.garantias}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </section>
            </main>

            {/* Arma tu Pack de Trabajo */}
            <BundleSection producto={producto} complementarios={complementarios} />

            {/* Clientes también compraron — 4 columnas organizadas y responsivas */}
            <RelatedProductsSection
                recomendados={recomendados}
                categoriaLink={relatedCategoryLink}
                categoriaNombre={subCat?.nombre || catPrincipal?.nombre}
            />

            {/* Opiniones de compradores */}
            <div id="product-reviews-section" style={{ width: '100%' }}>
                <ProductReviews productId={producto.id} />
            </div>

            {isMobile && (
                <div className="sticky-bottom-cta">
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '12px',
                        }}
                    >
                        <div>
                            <div style={{ fontSize: '18px', fontWeight: '800', color: '#004797' }}>
                                S/ {formatPrice(producto?.precio_actual)}
                            </div>
                            {producto?.precio_anterior > producto?.precio_actual && (
                                <div
                                    style={{
                                        fontSize: '12px',
                                        textDecoration: 'line-through',
                                        color: '#94a3b8',
                                    }}
                                >
                                    S/ {formatPrice(producto?.precio_anterior)}
                                </div>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={handleAddToCart}
                            className="kimura-btn-buy-now"
                            disabled={!producto?.stock || producto.stock <= 0 || isAdding || addSuccess}
                            style={{ width: 'auto', flex: '1', maxWidth: '220px', height: '44px' }}
                        >
                            {isAdding ? 'Agregando...' : 'Agregar al carrito'}
                        </button>
                    </div>
                </div>
            )}

            <div style={{ flexGrow: 1 }} />
            <Footer />

            <CategoryDrawer
                isOpen={isCatOpen}
                onClose={() => setIsCatOpen(false)}
                categorias={categorias || []}
            />

            <CartDrawer cart={cart} isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />

            <LoginModal
                isOpen={isLoginOpen}
                onClose={() => setIsLoginOpen(false)}
                onSuccessCallback={() => handleAddToCart()}
            />

            <AddToListModal
                isOpen={isListModalOpen}
                onClose={() => setIsListModalOpen(false)}
                producto={producto}
            />
        </div>
    );
}

import { productImageProps, imageFallback } from '../utils/productImages';
import { cartPost } from '../utils/cartRequest';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Head, usePage, router, Link } from '@inertiajs/react';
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
import ProductCard from '../Components/Home/ProductCard';
import QuickViewModal from '../Components/Home/QuickViewModal';
import { DEFAULT_IMAGE } from '../Components/Home/constants';
import ProductDescription, { descriptionToPlainText } from '../Components/ProductDescription';
import { getWeightPresentation } from '../utils/productWeight';

/* Estilos */
import '../../css/home/base.css';
import '../../css/home/header.css';
import '../../css/home/category-nav.css';
import '../../css/home/category-drawer.css';
import '../../css/home/product-card.css';
import '../../css/home/footer.css';
import '../../css/home/producto.css';
import '../../css/home/kimora-design.css';
import '../../css/home/store-polish.css';

/* Formateador de precios */
const formatPrice = (price) =>
    new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
        Number(price || 0)
    );

const ACCESSORY_NAME_REGEX =
    /\b(disco|discos|broca|brocas|cincel|cinceles|electrodo|electrodos|alambre|careta|máscara|mascara|guante|guantes|lente|lentes|accesorio|accesorios|juego|kit|manguera|boquilla|porta\s*electrodo|pinza|aceite|bater[ií]a|cargador|rollo|escobilla|lija|copa|adaptador|mandril|llave|punta|puntas|hoja|cuchilla)\b/i;

/* Sugerencias opcionales: la selección por nombre no confirma compatibilidad. */
function BundleSection({ producto, complementarios = [] }) {
    const mainPrice = Number(producto?.precio_actual || 0);
    const accesorios = (Array.isArray(complementarios) ? complementarios : [])
        .filter((item) => {
            if (!item || Number(item.stock || 0) <= 0) return false;
            const itemName = String(item.nombre || '');
            const itemPrice = Number(item.precio_actual || 0);
            if (!ACCESSORY_NAME_REGEX.test(itemName)) return false;
            if (mainPrice >= 180 && itemPrice >= mainPrice * 0.85) return false;
            return true;
        })
        .slice(0, 2);
    const [selectedIds, setSelectedIds] = useState([]);
    const [isAddingBundle, setIsAddingBundle] = useState(false);
    const [bundleError, setBundleError] = useState('');

    useEffect(() => {
        setSelectedIds([]);
        setBundleError('');
    }, [producto?.id, producto?.variante_id]);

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
        setBundleError('');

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
                window.dispatchEvent(new CustomEvent('open-cart'));
                return;
            }
            cartPost('/cart/add', queue[idx], {
                preserveScroll: true,
                onSuccess: () => runStep(idx + 1),
                onError: () => {
                    setIsAddingBundle(false);
                    setBundleError('No se pudieron agregar todos los productos. Revisa tu carrito antes de volver a intentarlo.');
                    if (idx > 0) window.dispatchEvent(new CustomEvent('open-cart'));
                },
            });
        };

        runStep(0);
    };

    return (
        <section className="kimura-pdp-shell kimura-section-block" aria-label="Productos sugeridos">
            <div className="kimura-section-head">
                <div>
                    <h2 className="kimura-section-title">Completa tu compra</h2>
                    <p className="kimura-section-subtitle">Elige los accesorios que necesitas y consulta su compatibilidad antes de comprar.</p>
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
                                {...productImageProps(producto.imagen, 320, '120px')}
                                loading="lazy"
                                alt={producto.nombre}
                                onError={imageFallback}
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
                                            {...productImageProps(acc.imagen, 320, '120px')}
                                            loading="lazy"
                                            alt={acc.nombre}
                                            onError={imageFallback}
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
                        {isAddingBundle ? 'Agregando...' : chosenAccessories.length ? 'Agregar selección al carrito' : 'Agregar producto al carrito'}
                    </button>
                    {bundleError && <p className="kimura-bundle-error" role="alert">{bundleError}</p>}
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
                    <h2 id="kimura-related-heading" className="kimura-section-title">
                        Equipos relacionados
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
                {recomendados.map((rec) => (
                    <div key={rec.id} className="kimura-rel-slot">
                        <ProductCard product={rec} />
                    </div>
                ))}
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
        globalConfig,
        pickupLocations = [],
    } = usePage().props;

    const [selectedVariantId, setSelectedVariantId] = useState(baseProducto?.variante_id);
    const selectedVariant = baseProducto?.variantes?.find(
        (v) => v.variante_id === Number(selectedVariantId)
    );
    const producto = { ...baseProducto, ...selectedVariant };
    const precioActual = Number(producto.precio_actual || 0);
    const precioAnterior = Number(producto.precio_anterior || 0);
    producto.descuento =
        precioAnterior > precioActual
            ? Math.round(100 * (1 - precioActual / precioAnterior))
            : 0;
    const ahorroMonto =
        precioAnterior > precioActual
            ? precioAnterior - precioActual
            : 0;

    useEffect(() => {
        setSelectedVariantId(baseProducto?.variante_id);
    }, [baseProducto?.id, baseProducto?.variante_id]);

    const { isMobile } = useDeviceContext();
    const [isCatOpen, setIsCatOpen] = useState(false);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [isLoginOpen, setIsLoginOpen] = useState(false);
    const [isListModalOpen, setIsListModalOpen] = useState(false);
    const [listModalProduct, setListModalProduct] = useState(null);
    const [quickViewProduct, setQuickViewProduct] = useState(null);
    const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);
    const [copiedLink, setCopiedLink] = useState(false);
    const [showStickyCta, setShowStickyCta] = useState(false);
    const purchaseControlsRef = useRef(null);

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
        const handleOpenQuickView = (e) => {
            setQuickViewProduct(e.detail);
            setIsQuickViewOpen(true);
        };
        const handleOpenListModal = (e) => {
            setListModalProduct(e.detail || null);
            setIsListModalOpen(true);
        };
        window.addEventListener('open-cart', handleOpenCart);
        window.addEventListener('open-categories', handleOpenCategories);
        window.addEventListener('open-quick-view', handleOpenQuickView);
        window.addEventListener('open-list-modal', handleOpenListModal);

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
            window.removeEventListener('open-quick-view', handleOpenQuickView);
            window.removeEventListener('open-list-modal', handleOpenListModal);
        };
    }, [producto?.id]);

    useEffect(() => {
        if (!isMobile || !purchaseControlsRef.current) {
            setShowStickyCta(false);
            return;
        }
        const updateStickyCta = () => {
            const controls = purchaseControlsRef.current;
            setShowStickyCta(Boolean(controls && controls.getBoundingClientRect().bottom <= 0));
        };

        updateStickyCta();
        const observer = new IntersectionObserver(updateStickyCta, { threshold: 0 });
        observer.observe(purchaseControlsRef.current);
        window.addEventListener('scroll', updateStickyCta, { passive: true });
        window.addEventListener('resize', updateStickyCta);
        return () => {
            observer.disconnect();
            window.removeEventListener('scroll', updateStickyCta);
            window.removeEventListener('resize', updateStickyCta);
        };
    }, [isMobile, producto?.id]);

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

    /* Construir ficha técnica consolidada (especificaciones + metadatos revisados) */
    const rawSpecs = Array.isArray(detalles?.especificaciones) ? detalles.especificaciones : [];
    const weightPresentation = getWeightPresentation(
        producto?.peso,
        descriptionToPlainText(producto?.descripcion || ''),
        rawSpecs
    );
    const weightKeyRegex = /^peso(?:\s+(?:del\s+producto|del\s+equipo|aproximado|aprox\.?|neto|bruto))?$/i;
    const knownSpecNames = new Set();
    const nonWeightSpecs = weightPresentation.specs.filter((s) => {
        const name = String(s?.nombre || '').trim();
        const value = String(s?.valor || '').trim();
        const key = name.toLocaleLowerCase('es-PE');
        if (!name || !value || weightKeyRegex.test(name) || knownSpecNames.has(key)) return false;
        knownSpecNames.add(key);
        return true;
    });
    const resolvedWeightSpec = {
        nombre: 'Peso',
        valor:
            !weightPresentation.conflict && weightPresentation.resolvedWeight
                ? `${weightPresentation.resolvedWeight} kg`
                : 'Peso no disponible',
    };
    const baseSpecs = [
        producto?.marca ? { nombre: 'Marca', valor: producto.marca } : null,
        producto?.sku ? { nombre: 'Código / SKU', valor: producto.sku } : null,
        detalles?.subcategoria?.nombre
            ? { nombre: 'Línea de producto', valor: detalles.subcategoria.nombre }
            : detalles?.categoria_principal?.nombre
              ? { nombre: 'Categoría', valor: detalles.categoria_principal.nombre }
              : null,
    ].filter(Boolean);

    const existingNames = new Set(nonWeightSpecs.map((s) => String(s.nombre || '').toLowerCase()));
    const mergedSpecs = [
        ...baseSpecs.filter((b) => !existingNames.has(b.nombre.toLowerCase())),
        ...nonWeightSpecs,
        resolvedWeightSpec,
        {
            nombre: 'Disponibilidad en almacén',
            valor: producto?.stock > 0 ? `${producto.stock} unidades disponibles` : 'Agotado',
        },
    ];

    // La marca, el SKU y la disponibilidad ya aparecen en la cabecera de la ficha.
    // Evitar repetirlos permite dar prioridad a las características del producto.
    const seenHighlights = new Set(
        [producto?.marca, producto?.sku].filter(Boolean).map((value) => String(value).trim().toLowerCase())
    );
    const quickHighlightSpecs = mergedSpecs.filter((spec) => {
        const value = String(spec?.valor || '').trim();
        const normalized = value.toLowerCase();
        if (!value || value === 'Peso no disponible' || seenHighlights.has(normalized)
            || /^(disponibilidad|línea de producto|categoría)/i.test(String(spec?.nombre || ''))) return false;
        seenHighlights.add(normalized);
        return true;
    }).sort((a, b) => {
        const isTechnical = (s) => /potencia|voltaje|tensi[oó]n|di[aá]metro|capacidad|velocidad|peso|bater[ií]a/i.test(String(s.nombre || ''));
        return Number(isTechnical(b)) - Number(isTechnical(a));
    }).slice(0, 4);
    const deliveryArea = commercePolicy?.delivery_area || 'Lima Metropolitana';
    const minDeliveryDays = commercePolicy?.delivery_min_business_days ?? 1;
    const maxDeliveryDays = commercePolicy?.delivery_max_business_days ?? 4;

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
                                <div className="kimura-thumbs-rail" role="group" aria-label="Miniaturas del producto">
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
                                            aria-pressed={activeIndex === idx}
                                        >
                                            <img
                                                {...productImageProps(imgUrl, 320, '80px')}
                                                loading="lazy"
                                                alt={`${producto?.nombre} vista ${idx + 1}`}
                                                onError={imageFallback}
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
                                    role="button"
                                    tabIndex={0}
                                    aria-label={isZooming ? 'Cerrar ampliación de imagen' : 'Ampliar imagen del producto'}
                                    aria-pressed={isZooming}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter' || event.key === ' ') {
                                            event.preventDefault();
                                            setIsZooming((current) => !current);
                                        }
                                    }}
                                    style={{
                                        width: '100%',
                                        height: '100%',
                                        backgroundImage: isZooming ? `url(${productImageProps(activeImage, 1600).src})` : 'none',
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
                                        {...productImageProps(activeImage, 960, '(max-width: 768px) 100vw, 55vw')}
                                        loading="eager"
                                        fetchPriority="high"
                                        alt={producto?.nombre}
                                        onError={imageFallback}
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

                    </div>

                    {/* Derecha: Información y Caja de Compra */}
                    <div className="kimura-buybox-col">
                        <div className="kimura-meta-row">
                            {producto?.marca && !/^(sin marca|gen[eé]rico)$/i.test(producto.marca) ? (
                                <Link
                                    href={`/catalogo?marca=${encodeURIComponent(producto.marca)}`}
                                    className="kimura-brand-pill"
                                >
                                    {producto.marca}
                                </Link>
                            ) : (
                                <span className="kimura-brand-pill">KIMORA</span>
                            )}

                            {producto?.stock > 2 ? (
                                <span className="kimura-stock-badge in-stock">
                                    <span className="kimura-stock-dot" />
                                    En stock ({producto.stock} disponibles)
                                </span>
                            ) : producto?.stock > 0 ? (
                                <span className="kimura-stock-badge low-stock">
                                    <span className="kimura-stock-dot" />
                                    Últimas {producto.stock} {producto.stock === 1 ? 'unidad disponible' : 'unidades disponibles'}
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

                        <nav className="kimura-product-shortcuts" aria-label="Explorar información del producto">
                            <a href="#product-details" onClick={() => setActiveTab('specs')}>Ficha técnica <span aria-hidden="true">↗</span></a>
                            <a href="#product-delivery">Entrega y retiro <span aria-hidden="true">↗</span></a>
                            <a href="#product-reviews-section">Opiniones {totalReviews > 0 && `(${totalReviews})`} <span aria-hidden="true">↗</span></a>
                        </nav>

                        {/* Atributos principales y precio */}
                        {quickHighlightSpecs.length > 0 && (
                            <div className="kimura-quick-specs" aria-label="Características principales">
                                {quickHighlightSpecs.map((sp, i) => (
                                    <div key={i} className="kimura-quick-spec-item">
                                        <span className="kimura-quick-spec-label">{sp.nombre}</span>
                                        <span className="kimura-quick-spec-val" title={sp.valor}>{sp.valor}</span>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="kimura-price-panel">
                            <div className="kimura-price-label">Precio online</div>
                            <div className="kimura-price-main-row">
                                <span className="kimura-price-now">
                                    S/ {formatPrice(producto?.precio_actual)}
                                </span>
                                {precioAnterior > precioActual && (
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
                                Incluye IGV
                            </div>
                        </div>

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

                        <div id="product-delivery" className="kimura-delivery-section">
                            <h2 className="kimura-delivery-heading">Entrega</h2>
                            <div className="kimura-delivery-lines">
                                <p><strong>Envío:</strong> {producto?.envio_domicilio ? `${deliveryArea} · ${minDeliveryDays} a ${maxDeliveryDays} días hábiles` : 'No disponible'}</p>
                                <p><strong>Retiro:</strong> {producto?.retiro_tienda ? 'Gratis en tienda' : 'No disponible'}</p>
                                {producto?.retiro_tienda && pickupLocations[0]?.address && <details><summary>Ver dirección de retiro</summary><p>{pickupLocations[0].address}</p></details>}
                            </div>
                        </div>

                        {/* Controles de compra */}
                        {producto?.stock > 0 ? (
                            <div ref={purchaseControlsRef} className="kimura-purchase-controls">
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
                            <div ref={purchaseControlsRef} className="kimura-purchase-controls">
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
                            <a
                                href={`${
                                    (globalConfig?.whatsapp_url ||
                                        commercePolicy?.support_whatsapp_url ||
                                        'https://wa.me/51988262351').split('?')[0]
                                }?text=${encodeURIComponent(
                                    `Hola KIMORA, deseo cotizar ${
                                        producto?.stock > 0 ? `${quantity} unid. de` : 'disponibilidad de'
                                    } ${producto?.nombre || 'este equipo'}${
                                        producto?.sku ? ` (SKU: ${producto.sku})` : ''
                                    }.`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="kimura-sec-link"
                            >
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                                </svg>
                                Cotizar por WhatsApp
                            </a>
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

                    </div>
                </section>

                {/* Pestañas de Información Técnica */}
                <section id="product-details" className="kimura-pdp-tabs" aria-label="Información detallada del producto">
                    <div className="kimura-details-heading"><div><span>CONOCE TU PRODUCTO</span><h2>Información del producto</h2></div><p>Revisa sus características, garantía y condiciones.</p></div>
                    <div className="kimura-tabs-nav" role="tablist" aria-label="Información del producto" onKeyDown={(event) => {
                        const tabs = ['desc', 'specs', 'warranty'];
                        let index = tabs.indexOf(activeTab);
                        if (event.key === 'ArrowRight') index = (index + 1) % tabs.length;
                        else if (event.key === 'ArrowLeft') index = (index + tabs.length - 1) % tabs.length;
                        else if (event.key === 'Home') index = 0;
                        else if (event.key === 'End') index = tabs.length - 1;
                        else return;
                        event.preventDefault();
                        setActiveTab(tabs[index]);
                        document.getElementById(`product-tab-${tabs[index]}`)?.focus();
                    }}>
                        <button
                            type="button"
                            role="tab"
                            id="product-tab-desc"
                            aria-controls="product-info-panel"
                            tabIndex={activeTab === 'desc' ? 0 : -1}
                            aria-selected={activeTab === 'desc'}
                            onClick={() => setActiveTab('desc')}
                            className={`kimura-tab-trigger ${activeTab === 'desc' ? 'is-active' : ''}`}
                        >
                            Descripción del Producto
                        </button>
                        <button
                            type="button"
                            role="tab"
                            id="product-tab-specs"
                            aria-controls="product-info-panel"
                            tabIndex={activeTab === 'specs' ? 0 : -1}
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
                            id="product-tab-warranty"
                            aria-controls="product-info-panel"
                            tabIndex={activeTab === 'warranty' ? 0 : -1}
                            aria-selected={activeTab === 'warranty'}
                            onClick={() => setActiveTab('warranty')}
                            className={`kimura-tab-trigger ${activeTab === 'warranty' ? 'is-active' : ''}`}
                        >
                            Garantía y Devoluciones
                        </button>
                    </div>

                    <div id="product-info-panel" className="kimura-tab-panel" role="tabpanel" aria-labelledby={`product-tab-${activeTab}`} tabIndex={0}>
                        {activeTab === 'desc' && (
                            <ProductDescription
                                className="kimura-rich-desc product-description"
                                value={weightPresentation.description || 'Consulta las características de este producto con nuestro equipo.'}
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
                                        <h4>Garantía del producto</h4>
                                        <p>
                                            {producto?.garantias || 'Consulta las condiciones aplicables a este producto con nuestro equipo.'}
                                        </p>
                                    </div>
                                    <div className="kimura-warranty-box">
                                        <h4>Cambios y devoluciones</h4>
                                        <p>
                                            Consulta las condiciones y el plazo aplicable en nuestra <Link href="/devoluciones">política de devoluciones</Link>.
                                        </p>
                                    </div>
                                    <div className="kimura-warranty-box">
                                        <h4>Servicio Postventa</h4>
                                        <p>
                                            Contáctanos si necesitas orientación después de tu compra.
                                        </p>
                                    </div>
                                </div>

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

            {isMobile && showStickyCta && producto?.stock > 0 && (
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
                            <div style={{ fontSize: '17px', fontWeight: '800', color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>
                                S/ {formatPrice(producto?.precio_actual)}
                            </div>
                            {precioAnterior > precioActual && (
                                <div
                                    style={{
                                        fontSize: '11.5px',
                                        textDecoration: 'line-through',
                                        color: '#94a3b8',
                                        fontVariantNumeric: 'tabular-nums',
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
                            style={{ width: 'auto', flex: '1', maxWidth: '210px', height: '42px', fontSize: '13.5px' }}
                        >
                            {isAdding ? 'Agregando…' : addSuccess ? '✓ Agregado' : 'Agregar al carrito'}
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

            <QuickViewModal
                isOpen={isQuickViewOpen}
                onClose={() => setIsQuickViewOpen(false)}
                product={quickViewProduct}
                onAddToCart={(target, qty, _ev, buyNow = false) => {
                    cartPost(
                        '/cart/add',
                        {
                            producto_id: target.id,
                            variante_id: target.variante_id,
                            cantidad: qty,
                            precio: target.precio_actual,
                        },
                        {
                            preserveScroll: true,
                            onSuccess: () => {
                                setIsQuickViewOpen(false);
                                if (buyNow) router.visit('/checkout');
                                else window.dispatchEvent(new CustomEvent('open-cart'));
                            },
                        }
                    );
                }}
            />

            <AddToListModal
                isOpen={isListModalOpen}
                onClose={() => {
                    setIsListModalOpen(false);
                    setListModalProduct(null);
                }}
                product={listModalProduct || producto}
            />
        </div>
    );
}

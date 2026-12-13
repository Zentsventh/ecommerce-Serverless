import { productImageProps, imageFallback } from '../utils/productImages';
import React, { Suspense, useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { cartPost } from '../utils/cartRequest';
import Header from '../Components/Home/Header';
import CategoryNavBar from '../Components/Home/CategoryNavBar';
import HeroCarousel from '../Components/Home/HeroCarousel';
import ProductCarousel from '../Components/Home/ProductCarousel';
import FavoriteCategories from '../Components/Home/FavoriteCategories';
import CartDrawer from '../Components/Home/CartDrawer';
import Toast from '../Components/Home/Toast';
import BrandShowcase from '../Components/Home/BrandShowcase';
import LoadingSpinner from '../Components/LoadingSpinner';
import ErrorBoundary from '../Components/ErrorBoundary';

const Footer = React.lazy(() => import('../Components/Home/Footer'));
const CategoryDrawer = React.lazy(() => import('../Components/Home/CategoryDrawer'));
const QuickViewModal = React.lazy(() => import('../Components/Home/QuickViewModal'));
const AddToListModal = React.lazy(() => import('../Components/Home/AddToListModal'));

import '../../css/home/base.css';
import '../../css/home/header.css';
import '../../css/home/category-nav.css';
import '../../css/home/category-drawer.css';
import '../../css/home/hero-carousel.css';
import '../../css/home/product-card.css';
import '../../css/home/product-carousel.css';
import '../../css/home/cart-drawer.css';
import '../../css/home/footer.css';
import '../../css/home/kimora-home-preview.css';
import '../../css/home/kimora-design.css';
import '../../css/home/store-polish.css';

const FALLBACK_HERO_BANNERS = [
    { id: 'campana-1', titulo: 'Rotomartillos y demoledores profesionales', imagen_url: '/images/banners/1.png', enlace_url: '/catalogo?categoria=perforacion-y-demolicion' },
    { id: 'campana-2', titulo: 'Amoladoras, taladros y sierras eléctricas', imagen_url: '/images/banners/2.png', enlace_url: '/catalogo?categoria=amoladoras-y-desbaste' },
    { id: 'campana-3', titulo: 'Ofertas de la semana en maquinaria y herramientas', imagen_url: '/images/banners/3.png', enlace_url: '/catalogo?ofertas=1' },
    { id: 'campana-4', titulo: 'Compresoras, pistolas de calor y taller', imagen_url: '/images/banners/4.png', enlace_url: '/catalogo?categoria=aire-pintura-y-calor' },
    { id: 'campana-5', titulo: 'Hidrolavadoras y aspiradoras industriales', imagen_url: '/images/banners/5.png', enlace_url: '/catalogo?categoria=limpieza-industrial' },
];

const formatMoney = (value) =>
    new Intl.NumberFormat('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(Number(value || 0));

export default function Home({
    categoriaProductos = [],
    mejorSemana = [],
    masVendidos = [],
    topMarcas = [],
    banners = [],
    logoUrl,
}) {
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [isCatOpen, setIsCatOpen] = useState(false);
    const [quickViewProduct, setQuickViewProduct] = useState(null);
    const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);
    const [addingIds, setAddingIds] = useState({});
    const [isListModalOpen, setIsListModalOpen] = useState(false);
    const [listModalProduct, setListModalProduct] = useState(null);

    const { cart, flash, globalConfig, commercePolicy = {} } = usePage().props;

    const dbHeroBanners = Array.isArray(banners)
        ? banners.filter((b) => (b.posicion === 'hero' || !b.posicion) && b.imagen_url)
        : [];
    const heroBanners = dbHeroBanners.length > 0 ? dbHeroBanners : FALLBACK_HERO_BANNERS;

    // Solo consideramos móvil dedicado cuando la imagen móvil es distinta a la panorámica de escritorio
    const hasDedicatedMobileBanners =
        heroBanners.length > 0 &&
        heroBanners.every(
            (banner) =>
                Boolean(banner.imagen_mobile_url) &&
                banner.imagen_mobile_url !== banner.imagen_url
        );

    const featuredProduct = Array.isArray(mejorSemana)
        ? mejorSemana.find(
              (product) =>
                  product.stock > 0 && product.imagen && Number(product.precio_actual) > 0
          ) || null
        : null;

    const categoriesWithProducts = Array.isArray(categoriaProductos)
        ? categoriaProductos.filter((cat) => Array.isArray(cat.productos) && cat.productos.length > 0)
        : [];

    const prioritizeAvailable = (list = [], limit = 12) => {
        const items = Array.isArray(list) ? list : [];
        const available = items.filter((p) => Number(p.stock) > 0);
        const soldOut = items.filter((p) => !(Number(p.stock) > 0));
        return (available.length >= 5 ? available : [...available, ...soldOut]).slice(0, limit);
    };

    const categoryHref = (cat) =>
        cat.slug
            ? `/catalogo?categoria=${encodeURIComponent(cat.slug)}`
            : `/catalogo?categoria_id=${cat.id}`;

    const weeklyDeals = prioritizeAvailable(
        mejorSemana.filter(
            (product) =>
                Number(product.precio_actual) > 0 &&
                Number(product.precio_anterior) > Number(product.precio_actual)
        ),
        14
    );

    const showcasedIds = new Set(weeklyDeals.map((product) => String(product.id)));
    const availablePicks = [];
    const pickCategories = categoriesWithProducts.slice(1);
    const maxPicks = Math.max(0, ...pickCategories.map((category) => category.productos.length));
    for (let index = 0; index < maxPicks && availablePicks.length < 12; index += 1) {
        for (const category of pickCategories) {
            const product = category.productos[index];
            if (product && Number(product.stock) > 0 && !showcasedIds.has(String(product.id))) {
                availablePicks.push(product);
                showcasedIds.add(String(product.id));
                if (availablePicks.length === 12) break;
            }
        }
    }

    const bestSellersClean = prioritizeAvailable(masVendidos, 12);
    const secondaryShowcaseProducts =
        bestSellersClean.length >= 4 ? bestSellersClean : availablePicks;
    const secondaryShowcaseTitle =
        bestSellersClean.length >= 4 ? 'Equipos más comprados' : 'Selección disponible en almacén';
    const secondaryShowcaseLink =
        bestSellersClean.length >= 4 ? '/catalogo?mas_vendidos=1' : '/catalogo?disponibles=1';

    useEffect(() => {
        const handleOpenCart = () => setIsCartOpen(true);
        const handleOpenCategories = () => setIsCatOpen(true);
        const handleOpenQuickView = (e) => {
            setQuickViewProduct(e.detail);
            setIsQuickViewOpen(true);
        };
        const handleOpenListModal = (e) => {
            setListModalProduct(e.detail);
            setIsListModalOpen(true);
        };

        window.addEventListener('open-cart', handleOpenCart);
        window.addEventListener('open-categories', handleOpenCategories);
        window.addEventListener('open-quick-view', handleOpenQuickView);
        window.addEventListener('open-list-modal', handleOpenListModal);

        return () => {
            window.removeEventListener('open-cart', handleOpenCart);
            window.removeEventListener('open-categories', handleOpenCategories);
            window.removeEventListener('open-quick-view', handleOpenQuickView);
            window.removeEventListener('open-list-modal', handleOpenListModal);
        };
    }, []);

    const handleQuickViewAddToCart = (product, quantity, _event, buyNow = false) => {
        setAddingIds((prev) => ({ ...prev, [product.id]: 'adding' }));
        cartPost(
            '/cart/add',
            {
                producto_id: product.id,
                variante_id: product.variante_id,
                cantidad: quantity,
                precio: product.precio_actual,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setAddingIds((prev) => ({ ...prev, [product.id]: 'success' }));
                    setIsQuickViewOpen(false);
                    if (buyNow) {
                        router.visit('/checkout');
                        return;
                    }
                    window.dispatchEvent(new CustomEvent('open-cart'));
                    setTimeout(() => {
                        setAddingIds((prev) => ({ ...prev, [product.id]: null }));
                    }, 1000);
                },
                onError: () => {
                    setAddingIds((prev) => ({ ...prev, [product.id]: null }));
                },
            }
        );
    };

    const bentoSoldaduraImg =
        categoriesWithProducts.find((c) => c.slug === 'soldadura-y-corte')?.imagen ||
        '/images/ferretec/categorias/soldadura-y-corte.png';
    const deliveryArea = commercePolicy.delivery_area || 'Lima Metropolitana';
    const seoDescription =
        globalConfig?.seo_description && !/todo el per[uú]/i.test(globalConfig.seo_description)
            ? globalConfig.seo_description
            : `KIMORA Ferretería: máquinas de soldar, taladros, amoladoras, demoledores y herramientas profesionales con entrega en ${deliveryArea} y retiro en sede Ate.`;

    return (
        <ErrorBoundary>
            <div className="efe-home">
                <h1 className="kimura-visually-hidden">
                    KIMORA Ferretería: equipos y herramientas profesionales
                </h1>
                <Head>
                    <title>
                        {globalConfig?.seo_title ||
                            `${globalConfig?.business_trade_name || 'KIMORA Ferretería'} | Herramientas y maquinaria`}
                    </title>
                    <meta head-key="description" name="description" content={seoDescription} />
                    <meta
                        property="og:title"
                        content={
                            globalConfig?.seo_title ||
                            `${globalConfig?.business_trade_name || 'KIMORA Ferretería'} | Herramientas y maquinaria`
                        }
                    />
                    <meta property="og:description" content={seoDescription} />
                    <meta property="og:type" content="website" />
                </Head>

                <Toast message={flash?.success} type="success" />
                <Toast message={flash?.error} type="error" />

                <Header
                    cartCount={cart?.count || 0}
                    onOpenCart={() => setIsCartOpen(true)}
                    onOpenCategories={() => setIsCatOpen(true)}
                    logoUrl={logoUrl}
                />

                {categoriaProductos.length > 0 && (
                    <CategoryNavBar
                        categorias={categoriaProductos}
                        onOpenCategories={() => setIsCatOpen(true)}
                    />
                )}

                {/* 1. HERO: carrusel panorámico en escritorio + composición legible en móvil */}
                <div className={`kimora-preview-hero${!hasDedicatedMobileBanners ? ' has-mobile-hero' : ''}`}>
                    <HeroCarousel banners={heroBanners} />

                    {!hasDedicatedMobileBanners && (
                        <div className="kimura-home-shell kimura-mobile-hero-wrap">
                            <section className="kimura-mobile-hero" aria-label="Oferta principal">
                                <div className="kimura-mobile-hero-copy">
                                    <span className={`kimura-mobile-hero-kicker${featuredProduct?.descuento > 0 ? ' is-offer' : ''}`}>
                                        {featuredProduct?.descuento > 0
                                            ? `Oferta -${featuredProduct.descuento}%`
                                            : 'Destacado en stock'}
                                    </span>
                                    <h2>
                                        {featuredProduct
                                            ? featuredProduct.nombre
                                            : 'Maquinaria y herramientas para taller y obra'}
                                    </h2>
                                    {featuredProduct ? (
                                        <div className="kimura-mobile-hero-pricing">
                                            <span className="kimura-mobile-hero-price">
                                                S/ {formatMoney(featuredProduct.precio_actual)}
                                            </span>
                                            {featuredProduct.precio_anterior > featuredProduct.precio_actual && (
                                                <span className="kimura-mobile-hero-old">
                                                    S/ {formatMoney(featuredProduct.precio_anterior)}
                                                </span>
                                            )}
                                        </div>
                                    ) : (
                                        <p className="kimura-mobile-hero-sub">
                                            Entrega en {deliveryArea} y retiro gratis en sede Ate.
                                        </p>
                                    )}
                                    <div className="kimura-mobile-hero-actions">
                                        <Link
                                            href={
                                                featuredProduct
                                                    ? `/producto/${featuredProduct.slug || featuredProduct.id}`
                                                    : '/catalogo?ofertas=1'
                                            }
                                            className="kimura-mobile-hero-btn"
                                        >
                                            {featuredProduct ? 'Ver equipo' : 'Ver ofertas'}
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                <line x1="5" y1="12" x2="19" y2="12" />
                                                <polyline points="12 5 19 12 12 19" />
                                            </svg>
                                        </Link>
                                        <Link href="/catalogo" className="kimura-mobile-hero-secondary">
                                            Catálogo
                                        </Link>
                                    </div>
                                </div>

                                <Link
                                    href={
                                        featuredProduct
                                            ? `/producto/${featuredProduct.slug || featuredProduct.id}`
                                            : '/catalogo'
                                    }
                                    className="kimura-mobile-hero-stage"
                                    aria-label={featuredProduct ? featuredProduct.nombre : 'Explorar catálogo'}
                                >
                                    <img
                                        {...productImageProps(featuredProduct?.imagen || bentoSoldaduraImg, 640, '90vw')}
                                        alt=""
                                        loading="eager"
                                        fetchPriority="high"
                                        onError={imageFallback}
                                    />
                                </Link>
                            </section>
                        </div>
                    )}
                </div>

                <FavoriteCategories categories={categoriaProductos} />

                {/* 2. OFERTAS DE LA SEMANA (Gancho comercial principal) */}
                {weeklyDeals.length > 0 && (
                    <section className="kimura-home-shell kimura-home-section" aria-label="Ofertas de la semana">
                        <div className="kimura-deals-box kimura-offers-box kimura-offers-highlight">
                            <div className="kimura-sec-head">
                                <div className="kimura-offers-head-group">
                                    <span className="kimura-offers-badge">Precios rebajados</span>
                                    <h2 className="kimura-sec-title">Ofertas de la semana</h2>
                                </div>
                                <Link href="/catalogo?ofertas=1" className="kimura-sec-link">
                                    Ver todas las ofertas →
                                </Link>
                            </div>

                            <ProductCarousel products={weeklyDeals} />
                        </div>
                    </section>
                )}

                {/* 3. MARCAS OFICIALES (Intercaladas para ritmo visual estilo retail) */}
                <BrandShowcase brands={topMarcas} title="Las mejores marcas para tus proyectos" />

                {/* 5. EQUIPOS MÁS COMPRADOS / SELECCIÓN EN ALMACÉN (una sola vitrina limpia sin fatiga) */}
                {secondaryShowcaseProducts.length > 0 && (
                    <section
                        className="kimura-home-shell kimura-home-section"
                        aria-labelledby="secondary-showcase-title"
                    >
                        <div className="kimura-deals-box">
                            <div className="kimura-sec-head">
                                <h2 id="secondary-showcase-title" className="kimura-sec-title">
                                    {secondaryShowcaseTitle}
                                </h2>
                                <Link href={secondaryShowcaseLink} className="kimura-sec-link">
                                    Ver selección completa →
                                </Link>
                            </div>
                            <ProductCarousel products={secondaryShowcaseProducts} />
                        </div>
                    </section>
                )}

                <Suspense fallback={null}>
                    <Footer />
                </Suspense>

                <CartDrawer
                    isOpen={isCartOpen}
                    onClose={() => setIsCartOpen(false)}
                    cart={cart}
                />

                <Suspense fallback={<LoadingSpinner />}>
                    <CategoryDrawer
                        isOpen={isCatOpen}
                        onClose={() => setIsCatOpen(false)}
                        categorias={categoriaProductos}
                    />
                </Suspense>

                <Suspense fallback={<LoadingSpinner />}>
                    <QuickViewModal
                        adding={addingIds[quickViewProduct?.id] === 'adding'}
                        isOpen={isQuickViewOpen}
                        onClose={() => setIsQuickViewOpen(false)}
                        product={quickViewProduct}
                        onAddToCart={handleQuickViewAddToCart}
                    />
                </Suspense>

                {isListModalOpen && (
                    <Suspense fallback={null}>
                        <AddToListModal
                            isOpen={isListModalOpen}
                            onClose={() => setIsListModalOpen(false)}
                            product={listModalProduct}
                        />
                    </Suspense>
                )}
            </div>
        </ErrorBoundary>
    );
}

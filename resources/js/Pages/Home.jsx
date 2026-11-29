import React, { Suspense, useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { cartPost } from '../utils/cartRequest';
import Header from '../Components/Home/Header';
import CategoryNavBar from '../Components/Home/CategoryNavBar';
import HeroCarousel from '../Components/Home/HeroCarousel';
import ProductCarousel from '../Components/Home/ProductCarousel';
import ProductCard from '../Components/Home/ProductCard';
import CartDrawer from '../Components/Home/CartDrawer';
import Toast from '../Components/Home/Toast';
import LoadingSpinner from '../Components/LoadingSpinner';
import ErrorBoundary from '../Components/ErrorBoundary';
import { DEFAULT_IMAGE } from '../Components/Home/constants';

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

const fallbackBanner = [1, 2, 3, 4, 5].map((number) => ({
    id: `kimora-hero-${number}`,
    titulo: `Promociones de ferretería ${number}`,
    imagen_url: `/images/banners/${number}.png`,
    enlace_url: '/catalogo',
}));

export default function Home({ categoriaProductos = [], mejorSemana = [], banners = [], logoUrl }) {
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [isCatOpen, setIsCatOpen] = useState(false);
    const [quickViewProduct, setQuickViewProduct] = useState(null);
    const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);
    const [addingIds, setAddingIds] = useState({});
    const [isListModalOpen, setIsListModalOpen] = useState(false);
    const [listModalProduct, setListModalProduct] = useState(null);

    const { cart, flash, globalConfig } = usePage().props;

    const heroBanners = Array.isArray(banners) && banners.length > 0
        ? banners.filter((b) => b.posicion === 'hero' || !b.posicion)
        : fallbackBanner;

    const categoriesWithProducts = Array.isArray(categoriaProductos)
        ? categoriaProductos.filter((cat) => Array.isArray(cat.productos) && cat.productos.length > 0)
        : [];

    const [activeCatId, setActiveCatId] = useState(() => categoriesWithProducts[0]?.id ?? null);

    useEffect(() => {
        if (!activeCatId && categoriesWithProducts.length > 0) {
            setActiveCatId(categoriesWithProducts[0].id);
        }
    }, [categoriesWithProducts.length, activeCatId]);

    const activeCategory =
        categoriesWithProducts.find((c) => c.id === activeCatId) ||
        categoriesWithProducts[0] ||
        null;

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
        cartPost('/cart/add', {
            producto_id: product.id,
            variante_id: product.variante_id,
            cantidad: quantity,
            precio: product.precio_actual,
        }, {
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
        });
    };

    /* Imágenes reales locales para el Mosaico Bento */
    const bentoSoldaduraImg =
        categoriesWithProducts.find((c) => c.slug === 'soldadura-y-corte')?.imagen ||
        '/images/ferretec/categorias/soldadura-y-corte.png';
    const bentoPerforacionImg =
        categoriesWithProducts.find((c) => c.slug === 'perforacion-y-demolicion')?.imagen ||
        '/images/ferretec/categorias/perforacion-y-demolicion.png';
    const bentoAmoladoraImg =
        categoriesWithProducts.find((c) => c.slug === 'amoladoras-y-desbaste')?.imagen ||
        '/images/ferretec/categorias/amoladoras-y-desbaste.png';

    return (
        <ErrorBoundary>
            <div className="efe-home">
                <Head>
                    <title>{globalConfig?.seo_title || `${globalConfig?.business_trade_name || 'KIMORA Ferretería'} | Tu tienda de productos de Ferretería`}</title>
                    <meta
                        head-key="description"
                        name="description"
                        content={globalConfig?.seo_description || 'KIMORA Ferretería: máquinas de soldar, taladros, amoladoras, demoledores, compresoras y herramientas profesionales con entrega rápida.'}
                    />
                    <meta property="og:title" content={globalConfig?.seo_title || `${globalConfig?.business_trade_name || 'KIMORA Ferretería'} | Tu tienda de productos de Ferretería`} />
                    <meta
                        property="og:description"
                        content={globalConfig?.seo_description || 'KIMORA Ferretería: máquinas de soldar, taladros, amoladoras, demoledores, compresoras y herramientas profesionales con entrega rápida.'}
                    />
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

                {/* 1. HERO COMPACTO */}
                <div className="kimora-preview-hero">
                    <HeroCarousel banners={heroBanners.length > 0 ? heroBanners : fallbackBanner} />
                </div>

                {/* Categorías favoritas de la tienda */}
                {categoriaProductos.length > 0 && (
                    <section className="kimura-home-shell kimura-home-section kimura-favorite-section" aria-label="Categorías favoritas">
                        <h2 className="kimura-favorite-title">Las categorías <strong>favoritas</strong></h2>

                        <div className="kimura-cat-strip">
                            {categoriaProductos.slice(0, 6).map((cat) => {
                                const imgSrc =
                                    cat.image ||
                                    cat.imagen ||
                                    cat.productos?.[0]?.imagen ||
                                    DEFAULT_IMAGE;
                                const href = cat.slug
                                    ? `/catalogo?categoria=${encodeURIComponent(cat.slug)}`
                                    : `/catalogo?categoria_id=${cat.id}`;

                                return (
                                    <Link key={cat.id} href={href} className="kimura-cat-tile">
                                        <span className="kimura-cat-label">{cat.nombre} <span aria-hidden="true">›</span></span>
                                        <div className="kimura-cat-avatar">
                                            <img
                                                src={imgSrc}
                                                alt={cat.nombre}
                                                loading="lazy"
                                                onError={(e) => {
                                                    e.currentTarget.onerror = null;
                                                    e.currentTarget.src = DEFAULT_IMAGE;
                                                }}
                                            />
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </section>
                )}

                {/* 3. OFERTAS DE LA SEMANA (Carrusel compacto de 5 columnas) */}
                {Array.isArray(mejorSemana) && mejorSemana.length > 0 && (
                    <section className="kimura-home-shell kimura-home-section" aria-label="Ofertas destacadas">
                        <div className="kimura-deals-box">
                            <div className="kimura-sec-head">
                                <div>
                                    <span className="kimura-deals-badge">
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                            <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                                        </svg>
                                        Oportunidades de la semana
                                    </span>
                                    <h2 className="kimura-sec-title">Ofertas destacadas en maquinaria</h2>
                                </div>
                                <Link href="/catalogo?ofertas=1" className="kimura-sec-link">
                                    Ver todas las ofertas →
                                </Link>
                            </div>

                            <ProductCarousel products={mejorSemana} />
                        </div>
                    </section>
                )}

                {/* 4. MOSAICO COMERCIAL BENTO (Ritmo visual estilo Falabella / Sodimac) */}
                <section className="kimura-home-shell kimura-home-section" aria-label="Especiales ferreteros">
                    <div className="kimura-bento-grid">
                        <Link
                            href="/catalogo?categoria=soldadura-y-corte"
                            className="kimura-bento-card tone-1"
                        >
                            <div className="kimura-bento-copy">
                                <span className="kimura-bento-tag">Línea Industrial</span>
                                <h3>Soldadura &amp; Corte</h3>
                                <p>Inversoras MMA, MIG/MAG, TIG, plasma y caretas fotosensibles.</p>
                                <span className="kimura-bento-cta">Ver soldadoras →</span>
                            </div>
                            <div className="kimura-bento-art">
                                <img src={bentoSoldaduraImg} alt="Soldadura y Corte" loading="lazy" />
                            </div>
                        </Link>

                        <Link
                            href="/catalogo?categoria=perforacion-y-demolicion"
                            className="kimura-bento-card tone-2"
                        >
                            <div className="kimura-bento-copy">
                                <span className="kimura-bento-tag">Alto Impacto</span>
                                <h3>Perforación &amp; Obra</h3>
                                <p>Taladros percutores, rotomartillos SDS Plus/Max y demoledores.</p>
                                <span className="kimura-bento-cta">Ver equipos →</span>
                            </div>
                            <div className="kimura-bento-art">
                                <img src={bentoPerforacionImg} alt="Perforación y Demolición" loading="lazy" />
                            </div>
                        </Link>

                        <Link
                            href="/catalogo?categoria=amoladoras-y-desbaste"
                            className="kimura-bento-card tone-3"
                        >
                            <div className="kimura-bento-copy">
                                <span className="kimura-bento-tag">Taller Profesional</span>
                                <h3>Amoladoras &amp; Desbaste</h3>
                                <p>Esmeriles angulares, rectificadoras y pulidoras de uso continuo.</p>
                                <span className="kimura-bento-cta">Equipar taller →</span>
                            </div>
                            <div className="kimura-bento-art">
                                <img src={bentoAmoladoraImg} alt="Amoladoras y Desbaste" loading="lazy" />
                            </div>
                        </Link>
                    </div>
                </section>

                {/* 5. VITRINA INTERACTIVA POR PESTAÑAS (Todas las categorías en 1 solo bloque organizado) */}
                {categoriesWithProducts.length > 0 && activeCategory && (
                    <section className="kimura-home-shell kimura-home-section" aria-label="Vitrina por categorías">
                        <div className="kimura-tabs-showcase">
                            <div className="kimura-sec-head" style={{ marginBottom: '12px' }}>
                                <div>
                                    <span className="kimura-sec-eyebrow">Catálogo organizado sin scroll infinito</span>
                                    <h2 className="kimura-sec-title">Explora equipos por categoría</h2>
                                </div>
                                <Link
                                    href={
                                        activeCategory.slug
                                            ? `/catalogo?categoria=${encodeURIComponent(activeCategory.slug)}`
                                            : `/catalogo?categoria_id=${activeCategory.id}`
                                    }
                                    className="kimura-sec-link"
                                >
                                    Ver todo en {activeCategory.nombre} →
                                </Link>
                            </div>

                            {/* Pestañas interactivas de las 8 categorías */}
                            <div className="kimura-cat-tabs-bar" role="tablist" aria-label="Categorías">
                                {categoriesWithProducts.map((cat) => {
                                    const isSelected = cat.id === activeCategory.id;
                                    return (
                                        <button
                                            key={cat.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={isSelected}
                                            className={`kimura-cat-tab-btn ${isSelected ? 'is-active' : ''}`}
                                            onClick={() => setActiveCatId(cat.id)}
                                        >
                                            <span>{cat.nombre}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Subcategorías rápidas de la categoría seleccionada */}
                            {Array.isArray(activeCategory.subcategorias) &&
                                activeCategory.subcategorias.length > 0 && (
                                    <div className="kimura-subcat-bar">
                                        <div className="kimura-subcat-chips">
                                            {activeCategory.subcategorias.map((sub) => (
                                                <Link
                                                    key={sub.id}
                                                    href={`/catalogo?categoria=${encodeURIComponent(activeCategory.slug || '')}&subcategoria=${encodeURIComponent(sub.slug || sub.nombre)}`}
                                                    className="kimura-subcat-chip"
                                                >
                                                    {sub.nombre}
                                                </Link>
                                            ))}
                                        </div>
                                    </div>
                                )}

                            {/* Grilla compacta de 5 columnas x 2 filas (10 productos) */}
                            <div className="kimura-showcase-grid">
                                {activeCategory.productos.slice(0, 10).map((prod) => (
                                    <ProductCard key={prod.id} product={prod} />
                                ))}
                            </div>

                            <div className="kimura-showcase-footer">
                                <Link
                                    href={
                                        activeCategory.slug
                                            ? `/catalogo?categoria=${encodeURIComponent(activeCategory.slug)}`
                                            : `/catalogo?categoria_id=${activeCategory.id}`
                                    }
                                    className="kimura-view-more-btn"
                                >
                                    Explorar todos los productos de {activeCategory.nombre} →
                                </Link>
                            </div>
                        </div>
                    </section>
                )}

                <Suspense fallback={null}>
                    <Footer />
                </Suspense>

                <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} cart={cart} />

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

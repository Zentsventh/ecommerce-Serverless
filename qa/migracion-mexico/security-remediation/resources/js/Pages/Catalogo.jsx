import { cartPost } from '../utils/cartRequest';
import { useEffect, useMemo, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { AnimatedList } from '../Components/Animations/AnimatedList';
import Header from '../Components/Home/Header';
import CatalogFilters from '../Components/Home/CatalogFilters';
import CategoryNavBar from '../Components/Home/CategoryNavBar';
import CategoryDrawer from '../Components/Home/CategoryDrawer';
import CartDrawer from '../Components/Home/CartDrawer';
import Footer from '../Components/Home/Footer';
import Toast from '../Components/Home/Toast';
import QuickViewModal from '../Components/Home/QuickViewModal';
import AddToListModal from '../Components/Home/AddToListModal';
import ProductCard from '../Components/Home/ProductCard';
import ProductCardSkeleton from '../Components/Home/ProductCardSkeleton';
import { useDeviceContext } from '@/Contexts/DeviceContext';

import '../../css/home/base.css';
import '../../css/home/header.css';
import '../../css/home/category-nav.css';
import '../../css/home/category-drawer.css';
import '../../css/home/product-card.css';
import '../../css/home/catalogo.css';
import '../../css/home/cart-drawer.css';
import '../../css/home/brand-stories.css';
import '../../css/home/footer.css';
import '../../css/home/kimora-design.css';
import '../../css/home/store-polish.css';

export default function Catalogo({
    productos = [],
    categorias = [],
    marcasDisponibles = [],
    filtrosTecnicos = {},
    categoriaActiva = null,
    subcategoriaActiva = null,
    filtros = {},
    totalProductos = 0,
    logoUrl,
    lateralBanners = [],
}) {
    const { cart, flash, errors = {} } = usePage().props;
    const { isMobile, isTablet } = useDeviceContext();
    const compactFilters = isMobile || isTablet;
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [isCatOpen, setIsCatOpen] = useState(false);
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const [marca, setMarca] = useState(filtros.marca || '');
    const [technical, setTechnical] = useState({ potencia: filtros.potencia || '', voltaje: filtros.voltaje || '', uso: filtros.uso || '' });
    const [precioMin, setPrecioMin] = useState(filtros.precio_min || '');
    const [precioMax, setPrecioMax] = useState(filtros.precio_max || '');
    const [disponibles, setDisponibles] = useState(filtros.disponibles === true || String(filtros.disponibles) === '1');
    const [sort, setSort] = useState(typeof filtros.sort === 'string' ? filtros.sort : 'relevancia');
    const [addingIds, setAddingIds] = useState({});
    const [isLoadingFilters, setIsLoadingFilters] = useState(false);
    const [quickViewProduct, setQuickViewProduct] = useState(null);
    const [isQuickViewOpen, setIsQuickViewOpen] = useState(false);
    const [isListModalOpen, setIsListModalOpen] = useState(false);
    const [listModalProduct, setListModalProduct] = useState(null);

    useEffect(() => {
        setMarca(filtros.marca || '');
        setTechnical({ potencia: filtros.potencia || '', voltaje: filtros.voltaje || '', uso: filtros.uso || '' });
        setPrecioMin(filtros.precio_min ?? '');
        setPrecioMax(filtros.precio_max ?? '');
        setDisponibles(filtros.disponibles === true || String(filtros.disponibles) === '1');
        setSort(typeof filtros.sort === 'string' ? filtros.sort : 'relevancia');
    }, [filtros.marca, filtros.potencia, filtros.voltaje, filtros.uso, filtros.precio_min, filtros.precio_max, filtros.sort, filtros.disponibles]);

    const productList = Array.isArray(productos) ? productos : productos?.data || [];
    const totalCount =
        !Array.isArray(productos) && productos?.total !== undefined
            ? productos.total
            : totalProductos;
    const firstResult = productList.length ? ((productos?.current_page || 1) - 1) * 24 + 1 : 0;
    const lastResult = firstResult ? firstResult + productList.length - 1 : 0;
    const numberFormat = new Intl.NumberFormat('es-PE');
    const invalidPriceRange = precioMin !== '' && precioMax !== '' && Number(precioMin) > Number(precioMax);
    const rootCategory = categorias.find(category => category.nombre === categoriaActiva);

    const closeFilters = () => {
        setIsFilterOpen(false);
        setMarca(filtros.marca || '');
        setTechnical({ potencia: filtros.potencia || '', voltaje: filtros.voltaje || '', uso: filtros.uso || '' });
        setPrecioMin(filtros.precio_min ?? '');
        setPrecioMax(filtros.precio_max ?? '');
        setDisponibles(filtros.disponibles === true || String(filtros.disponibles) === '1');
    };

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

    // Preserve only explicit navigation parameters. A category inferred from a
    // search term must not silently become an additional category filter.
    const catalogContext = useMemo(() => ({
        categoria_id: filtros.categoria_id || undefined,
        categoria: filtros.categoria || undefined,
        subcategoria: filtros.subcategoria || undefined,
        q: filtros.q || undefined,
        ofertas: filtros.ofertas || undefined,
        mas_vendidos: filtros.mas_vendidos || undefined,
    }), [filtros.categoria_id, filtros.categoria, filtros.subcategoria, filtros.q, filtros.ofertas, filtros.mas_vendidos]);

    const activeFilters = [
        filtros.marca && { key: 'marca', label: `Marca: ${filtros.marca}` },
        filtros.potencia && { key: 'potencia', label: `Potencia: ${filtros.potencia}` },
        filtros.voltaje && { key: 'voltaje', label: `Voltaje: ${filtros.voltaje}` },
        filtros.uso && { key: 'uso', label: `Uso: ${filtros.uso}` },
        filtros.precio_min != null && filtros.precio_min !== '' && { key: 'precio_min', label: `Desde S/ ${filtros.precio_min}` },
        filtros.precio_max != null && filtros.precio_max !== '' && { key: 'precio_max', label: `Hasta S/ ${filtros.precio_max}` },
        (filtros.disponibles === true || String(filtros.disponibles) === '1') && { key: 'disponibles', label: 'Disponibles' },
    ].filter(Boolean);

    const removeFilter = (key) => {
        setIsLoadingFilters(true);
        router.get('/catalogo', {
            ...catalogContext,
            marca: key === 'marca' ? undefined : filtros.marca || undefined,
            potencia: key === 'potencia' ? undefined : filtros.potencia || undefined,
            voltaje: key === 'voltaje' ? undefined : filtros.voltaje || undefined,
            uso: key === 'uso' ? undefined : filtros.uso || undefined,
            precio_min: key === 'precio_min' ? undefined : filtros.precio_min,
            precio_max: key === 'precio_max' ? undefined : filtros.precio_max,
            disponibles: key === 'disponibles' ? undefined : filtros.disponibles || undefined,
            sort: filtros.sort || undefined,
        }, { preserveState: true, preserveScroll: true, onFinish: () => setIsLoadingFilters(false) });
    };

    const applyFilters = (overrides = {}) => {
        const nextMarca = overrides.marca !== undefined ? overrides.marca : marca;
        const nextTech = overrides.technical !== undefined ? overrides.technical : technical;
        const nextMin = overrides.precioMin !== undefined ? overrides.precioMin : precioMin;
        const nextMax = overrides.precioMax !== undefined ? overrides.precioMax : precioMax;
        const nextDisp = overrides.disponibles !== undefined ? overrides.disponibles : disponibles;
        if (nextMin !== '' && nextMax !== '' && Number(nextMin) > Number(nextMax)) return;
        setIsLoadingFilters(true);
        router.get(
            '/catalogo',
            {
                ...catalogContext,
                marca: nextMarca || undefined,
                potencia: nextTech.potencia || undefined,
                voltaje: nextTech.voltaje || undefined,
                uso: nextTech.uso || undefined,
                precio_min: nextMin || undefined,
                precio_max: nextMax || undefined,
                disponibles: nextDisp ? 1 : undefined,
                sort: sort !== 'relevancia' ? sort : undefined,
            },
            {
                preserveState: true,
                preserveScroll: true,
                onSuccess: () => setIsFilterOpen(false),
                onFinish: () => setIsLoadingFilters(false),
            }
        );
    };

    const clearFilters = () => {
        setMarca('');
        setTechnical({ potencia: '', voltaje: '', uso: '' });
        setPrecioMin('');
        setPrecioMax('');
        setDisponibles(false);
        setSort('relevancia');
        setIsLoadingFilters(true);
        router.get(
            '/catalogo',
            { ...catalogContext },
            {
                preserveState: false,
                preserveScroll: true,
                onSuccess: () => setIsFilterOpen(false),
                onFinish: () => setIsLoadingFilters(false),
            }
        );
    };

    const handleQuickViewAddToCart = (product, quantity = 1, _e = null, buyNow = false) => {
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
                    }, 800);
                },
                onError: () => {
                    setAddingIds((prev) => ({ ...prev, [product.id]: null }));
                },
            }
        );
    };

    const pageTitle = filtros?.q
        ? `Resultados para "${filtros.q}"`
        : filtros?.ofertas
          ? 'Ofertas en herramientas y equipos'
          : filtros?.mas_vendidos
            ? 'Equipos más vendidos'
            : subcategoriaActiva || categoriaActiva || 'Catálogo de productos';

    return (
        <div className="efe-catalogo-page">
            {(errors.precio_min || errors.precio_max) && (
                <p role="alert" style={{ padding: '12px 24px', color: '#991b1b' }}>
                    {errors.precio_min || errors.precio_max}
                </p>
            )}
            <Head>
                <title>{pageTitle}</title>
                <meta
                    name="description"
                    content="Catálogo de herramientas y maquinaria KIMORA. Filtra por categoría, marca y rango de precio con entrega en Lima Metropolitana."
                />
                <meta property="og:title" content={`${pageTitle} | KIMORA`} />
                <meta
                    property="og:description"
                    content="Catálogo de herramientas y maquinaria KIMORA. Filtra por categoría, marca y rango de precio."
                />
            </Head>

            <Toast message={flash?.success} type="success" />
            <Toast message={flash?.error} type="error" />

            <Header
                cartCount={cart?.count || 0}
                onOpenCart={() => setIsCartOpen(true)}
                onOpenCategories={() => setIsCatOpen(true)}
                logoUrl={logoUrl}
                searchQuery={filtros.q || ''}
            />

            {categorias.length > 0 && (
                <CategoryNavBar
                    categorias={categorias}
                    onOpenCategories={() => setIsCatOpen(true)}
                    onSelectCategory={(cat) =>
                        router.get('/catalogo', { categoria: cat.nombre }, { preserveScroll: true })
                    }
                />
            )}

            <nav className="catalogo-breadcrumb" aria-label="Ruta de navegación">
                <div className="catalogo-breadcrumb-inner">
                    <Link href="/">Inicio</Link>
                    <span className="catalogo-breadcrumb-sep">/</span>
                    {(categoriaActiva || subcategoriaActiva || filtros?.ofertas || filtros?.mas_vendidos || filtros?.q)
                        ? <Link href="/catalogo">Catálogo</Link>
                        : <span className="catalogo-breadcrumb-active" aria-current="page">Catálogo</span>}
                    {subcategoriaActiva && rootCategory && <>
                        <span className="catalogo-breadcrumb-sep">/</span>
                        <Link href={`/catalogo?categoria_id=${rootCategory.id}`}>{rootCategory.nombre}</Link>
                    </>}
                    {filtros.q && !categoriaActiva && !subcategoriaActiva && !filtros.ofertas && !filtros.mas_vendidos && <>
                        <span className="catalogo-breadcrumb-sep">/</span>
                        <span className="catalogo-breadcrumb-active" aria-current="page">Búsqueda</span>
                    </>}
                    {(categoriaActiva || subcategoriaActiva || filtros?.ofertas || filtros?.mas_vendidos) && (
                        <>
                            <span className="catalogo-breadcrumb-sep">/</span>
                            <span className="catalogo-breadcrumb-active" aria-current="page">
                                {subcategoriaActiva ||
                                    categoriaActiva ||
                                    (filtros?.ofertas ? 'Ofertas' : 'Más vendidos')}
                            </span>
                        </>
                    )}
                </div>
            </nav>

            <div className="catalogo-layout">
                <CatalogFilters
                    categorias={categorias}
                    marcas={marcasDisponibles || []}
                    selectedId={filtros.categoria_id}
                    selectedName={subcategoriaActiva || categoriaActiva}
                    marca={marca}
                    setMarca={setMarca}
                    precioMin={precioMin}
                    setPrecioMin={setPrecioMin}
                    precioMax={precioMax}
                    setPrecioMax={setPrecioMax}
                    disponibles={disponibles}
                    setDisponibles={setDisponibles}
                    onApply={() => applyFilters()}
                    onInstantFilter={(patch) => {
                        if (!compactFilters) applyFilters(patch);
                    }}
                    onClear={clearFilters}
                    pending={isLoadingFilters}
                    mobile={compactFilters}
                    open={isFilterOpen}
                    onClose={closeFilters}
                    totalCount={totalCount}
                    technicalOptions={filtrosTecnicos}
                    technical={technical}
                    setTechnical={setTechnical}
                    banners={lateralBanners || []}
                    error={invalidPriceRange ? 'El precio máximo debe ser mayor o igual al mínimo.' : errors.precio_min || errors.precio_max}
                    invalid={invalidPriceRange}
                />

                <main className="catalogo-main">
                    <div className="catalogo-heading">
                        <div>
                            <h1>{pageTitle}</h1>
                        </div>
                    </div>
                    <div className="catalogo-top-bar">
                        <div className="catalogo-top-bar-left">
                            {compactFilters && (
                                <button
                                    type="button"
                                    className="btn-filter-mobile"
                                    onClick={() => setIsFilterOpen(true)}
                                    aria-haspopup="dialog"
                                    aria-expanded={isFilterOpen}
                                >
                                    <svg
                                        width="16"
                                        height="16"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.85"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                    >
                                        <line x1="4" y1="6" x2="20" y2="6" />
                                        <line x1="7" y1="12" x2="17" y2="12" />
                                        <line x1="10" y1="18" x2="14" y2="18" />
                                    </svg>
                                    Filtros
                                    {activeFilters.length > 0 && <span className="catalogo-filter-count">{activeFilters.length}</span>}
                                </button>
                            )}
                            <div className="catalogo-results-count" aria-live="polite">
                                {firstResult > 0 ? <><span>Mostrando {numberFormat.format(firstResult)}–{numberFormat.format(lastResult)} de </span><strong>{numberFormat.format(totalCount)}</strong></> : <strong>{numberFormat.format(totalCount)}</strong>}{' '}
                                {Number(totalCount) === 1 ? 'producto' : 'productos'}
                            </div>
                        </div>

                        <div className="catalogo-sort-container">
                            <label htmlFor="sort-select" className={isMobile ? 'hide-mobile' : ''}>
                                Ordenar:
                            </label>
                            <select
                                id="sort-select"
                                value={sort}
                                onChange={(e) => {
                                    setSort(e.target.value);
                                    setIsLoadingFilters(true);
                                    router.get(
                                        '/catalogo',
                                        {
                                            ...catalogContext,
                                            marca: filtros.marca || undefined,
                                            potencia: filtros.potencia || undefined,
                                            voltaje: filtros.voltaje || undefined,
                                            uso: filtros.uso || undefined,
                                            precio_min: filtros.precio_min ?? undefined,
                                            precio_max: filtros.precio_max ?? undefined,
                                            disponibles: filtros.disponibles || undefined,
                                            sort:
                                                e.target.value !== 'relevancia'
                                                    ? e.target.value
                                                    : undefined,
                                        },
                                        {
                                            preserveState: true,
                                            preserveScroll: true,
                                            onFinish: () => setIsLoadingFilters(false),
                                        }
                                    );
                                }}
                                className="catalogo-sort-select"
                            >
                                <option value="relevancia">Relevancia</option>
                                <option value="descuento">Mayor descuento</option>
                                <option value="precio_asc">Menor precio</option>
                                <option value="precio_desc">Mayor precio</option>
                            </select>
                        </div>
                    </div>

                    {activeFilters.length > 0 && (
                        <div className="catalogo-active-filters" aria-label="Filtros aplicados">
                            <span>Filtros aplicados:</span>
                            {activeFilters.map((filter) => (
                                <button key={filter.key} type="button" onClick={() => removeFilter(filter.key)}
                                    disabled={isLoadingFilters} aria-label={`Quitar filtro ${filter.label}`}>
                                    {filter.label}<span aria-hidden="true">×</span>
                                </button>
                            ))}
                            <button type="button" className="catalogo-clear-filters" onClick={clearFilters} disabled={isLoadingFilters}>Limpiar filtros</button>
                        </div>
                    )}

                    {productList.length === 0 && !isLoadingFilters ? (
                        <div className="catalogo-empty">
                            <span className="catalogo-empty-icon" aria-hidden="true">⌕</span>
                            <h2>No encontramos productos</h2>
                            <p>Prueba ajustando los filtros seleccionados o el término de búsqueda.</p>
                            {activeFilters.length > 0 ? <button type="button" onClick={clearFilters}>Limpiar filtros</button> : <Link href="/catalogo">Ver todos los productos</Link>}
                        </div>
                    ) : (
                        <AnimatedList className="catalogo-grid" aria-busy={isLoadingFilters} style={{ position: 'relative' }}>
                            {isLoadingFilters
                                ? Array.from({ length: 8 }).map((_, i) => (
                                      <ProductCardSkeleton key={i} className="efe-product-card" />
                                  ))
                                : productList.map((product) => (
                                      <ProductCard key={product.id} product={product} />
                                  ))}
                        </AnimatedList>
                    )}

                    {productos?.last_page > 1 && (
                        <nav className="store-pagination" aria-label="Páginas del catálogo">
                            <p aria-live="polite">
                                Página {productos.current_page} de {productos.last_page}
                            </p>
                            <div>
                                {productos.links?.map((link, index) =>
                                    link.url ? (
                                        <Link
                                            key={index}
                                            href={link.url}
                                            aria-current={link.active ? 'page' : undefined}
                                            className={link.active ? 'is-active' : ''}
                                            preserveState
                                            onStart={() => setIsLoadingFilters(true)}
                                            onFinish={() => setIsLoadingFilters(false)}
                                        >
                                            {index === 0
                                                ? 'Anterior'
                                                : index === productos.links.length - 1
                                                  ? 'Siguiente'
                                                  : link.label}
                                        </Link>
                                    ) : (
                                        <span key={index} aria-disabled="true">
                                            {index === 0
                                                ? 'Anterior'
                                                : index === productos.links.length - 1
                                                  ? 'Siguiente'
                                                  : link.label}
                                        </span>
                                    )
                                )}
                            </div>
                        </nav>
                    )}
                </main>
            </div>

            <Footer />

            <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} cart={cart} />

            <QuickViewModal
                adding={addingIds[quickViewProduct?.id] === 'adding'}
                isOpen={isQuickViewOpen}
                onClose={() => setIsQuickViewOpen(false)}
                product={quickViewProduct}
                onAddToCart={handleQuickViewAddToCart}
            />

            <CategoryDrawer
                isOpen={isCatOpen}
                onClose={() => setIsCatOpen(false)}
                categorias={categorias}
            />

            {isListModalOpen && (
                <AddToListModal
                    isOpen={isListModalOpen}
                    onClose={() => setIsListModalOpen(false)}
                    product={listModalProduct}
                />
            )}
        </div>
    );
}

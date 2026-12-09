import { productImageProps } from '../../../utils/productImages';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Head, Link, useForm, usePage, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { canAccess } from '../../../Components/Admin/navigation';
import { useConfirm } from '@/Contexts/ConfirmContext';
import '../../../../css/admin/products-catalog.css';
import {
    ArrowDown,
    ArrowUp,
    Check,
    Boxes,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronsUpDown,
    CircleCheck,
    Copy,
    Download,
    Eye,
    Home,
    Image as ImageIcon,
    Layers,
    LayoutGrid,
    List,
    Maximize2,
    MoreHorizontal,
    Package,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Tag,
    Trash2,
    X,
} from 'lucide-react';

const formatCurrency = (value) =>
    Number(value || 0).toLocaleString('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

const resolveImageUrl = (path) => {
    if (!path || typeof path !== 'string') return '';
    if (/^https?:\/\//i.test(path) || path.startsWith('/')) return path;
    if (path.startsWith('storage/')) return `/${path}`;
    return `/storage/${path}`;
};

function ProductThumb({ product, onQuickLook }) {
    const [failed, setFailed] = useState(false);
    const firstUrl = product.imagenes?.[0]?.url ? resolveImageUrl(product.imagenes[0].url) : '';

    if (!firstUrl || failed) {
        return (
            <button
                type="button"
                className="mac-thumb mac-thumb--empty"
                onClick={onQuickLook}
                title="Vista rápida (Espacio)"
                aria-label={`Vista rápida de ${product.nombre}`}
            >
                <ImageIcon size={15} strokeWidth={1.7} />
            </button>
        );
    }

    return (
        <button
            type="button"
            className="mac-thumb"
            onClick={onQuickLook}
            title="Vista rápida (Espacio)"
            aria-label={`Vista rápida de ${product.nombre}`}
        >
            <img
                {...productImageProps(firstUrl, 320, '64px')}
                alt={product.nombre}
                loading="lazy"
                onError={() => setFailed(true)}
            />
        </button>
    );
}

function QuickLookModal({ product, onClose, canEdit }) {
    const [activeImg, setActiveImg] = useState(0);
    const [failedMap, setFailedMap] = useState({});

    useEffect(() => {
        setActiveImg(0);
        setFailedMap({});
    }, [product?.id]);

    useEffect(() => {
        if (!product) return;
        const onKey = (e) => {
            if (e.key === 'Escape' || e.key === ' ') {
                e.preventDefault();
                onClose();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [product, onClose]);

    if (!product || typeof document === 'undefined') return null;

    const images = product.imagenes || [];
    const currentSrc = images[activeImg]?.url ? resolveImageUrl(images[activeImg].url) : '';
    const variante = product.variantes?.[0];
    const price = Number(variante?.precio || 0);
    const totalStock = Number(product.stock_fisico ?? (product.variantes || []).reduce((sum, v) => sum + Number(v.stock || 0), 0));
    const reservedStock = Number(product.stock_reservado || 0);
    const availableStock = Number(product.stock_disponible ?? Math.max(0, totalStock - reservedStock));
    const threshold = Math.max(Number(product.stock_minimo || 0), Number(product.stock_seguridad || 0));
    const stockTone = availableStock <= 0 ? 'danger' : threshold > 0 && availableStock <= threshold ? 'warn' : 'ok';
    const categories = (product.categorias || [])
        .slice()
        .sort((a, b) => (a.categoria_padre_id === null ? -1 : b.categoria_padre_id === null ? 1 : 0));

    return createPortal(
        <div
            className="mac-modal-backdrop"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div
                className="mac-quicklook"
                role="dialog"
                aria-modal="true"
                aria-label={`Vista rápida: ${product.nombre}`}
            >
                <header className="mac-quicklook-bar">
                    <div className="mac-window-dots">
                        <button
                            type="button"
                            className="mac-window-dot mac-window-dot--close"
                            onClick={onClose}
                            aria-label="Cerrar"
                        />
                        <span className="mac-window-dot mac-window-dot--inert" aria-hidden="true" />
                        <span className="mac-window-dot mac-window-dot--inert" aria-hidden="true" />
                    </div>
                    <span className="mac-quicklook-title">
                        {product.sku_base || `#${product.id}`}
                    </span>
                    <button
                        type="button"
                        className="mac-icon-action"
                        onClick={onClose}
                        aria-label="Cerrar"
                    >
                        <X size={15} />
                    </button>
                </header>

                <div className="mac-quicklook-body">
                    <div className="mac-quicklook-stage">
                        <div className="mac-quicklook-preview">
                            {currentSrc && !failedMap[activeImg] ? (
                                <img
                                    src={currentSrc}
                                    alt={product.nombre}
                                    onError={() =>
                                        setFailedMap((prev) => ({ ...prev, [activeImg]: true }))
                                    }
                                />
                            ) : (
                                <Package size={36} strokeWidth={1.4} style={{ color: '#9ca3af' }} />
                            )}
                        </div>

                        {images.length > 1 && (
                            <div className="mac-quicklook-thumbs">
                                {images.map((img, idx) => (
                                    <button
                                        key={img.id || idx}
                                        type="button"
                                        className={`mac-quicklook-thumb ${idx === activeImg ? 'is-active' : ''}`}
                                        onClick={() => setActiveImg(idx)}
                                        aria-label={`Imagen ${idx + 1}`}
                                    >
                                        <img src={resolveImageUrl(img.url)} alt="" />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="mac-quicklook-info">
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
                                <span className={`mac-status ${product.activo ? 'mac-status--ok' : 'mac-status--neutral'}`}>
                                    <span className="mac-dot" />
                                    {product.activo ? 'Activo' : 'Inactivo'}
                                </span>
                                <span className={`mac-status mac-status--${stockTone}`}>
                                    <span className="mac-dot" />
                                    {availableStock <= 0
                                        ? 'Agotado'
                                        : threshold > 0 && availableStock <= threshold
                                          ? `Stock bajo (${availableStock} disponibles)`
                                          : `${availableStock} disponibles`}
                                </span>
                            </div>
                            <h2 className="mac-quicklook-heading">{product.nombre}</h2>
                        </div>

                        <div className="mac-quicklook-grid">
                            <div className="mac-kv">
                                <span className="mac-kv-label">Precio</span>
                                <span className="mac-kv-value">S/ {formatCurrency(price)}</span>
                            </div>
                            <div className="mac-kv">
                                <span className="mac-kv-label">SKU</span>
                                <span className="mac-kv-value" style={{ fontFamily: 'var(--mac-mono)', fontSize: 12 }}>
                                    {product.sku_base || '—'}
                                </span>
                            </div>
                            <div className="mac-kv">
                                <span className="mac-kv-label">Marca</span>
                                <span className="mac-kv-value">{product.marca?.nombre || '—'}</span>
                            </div>
                            <div className="mac-kv">
                                <span className="mac-kv-label">Categoría</span>
                                <span className="mac-kv-value">{categories[0]?.nombre || '—'}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <footer className="mac-quicklook-footer">
                    <span style={{ fontSize: 11.5, color: 'var(--mac-text-tertiary)' }}>
                        ID #{product.id}
                    </span>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <Link
                            href={`/admin/products/${product.id}`}
                            className="mac-btn"
                            onClick={onClose}
                        >
                            <Eye size={14} />
                            Ver ficha
                        </Link>
                        {canEdit && (
                            <Link
                                href={`/admin/products/${product.id}/edit`}
                                className="mac-btn mac-btn--primary"
                                onClick={onClose}
                            >
                                <Pencil size={14} />
                                Editar
                            </Link>
                        )}
                    </div>
                </footer>
            </div>
        </div>,
        document.body
    );
}

export default function Index({ productos, categorias, marcas, resumen = {}, filters }) {
    const confirmDialog = useConfirm();
    const user = usePage().props.auth?.user;

    const canCreate = canAccess(user, 'crear_producto');
    const canEdit = canAccess(user, 'editar_producto');
    const canDelete = canAccess(user, 'eliminar_producto');

    const { delete: destroy } = useForm();
    const [search, setSearch] = useState(filters?.search || '');
    const [categoriaId, setCategoriaId] = useState(filters?.categoria_id || '');
    const [marcaId, setMarcaId] = useState(filters?.marca_id || '');
    const [estado, setEstado] = useState(filters?.estado || '');
    const [perPage, setPerPage] = useState(String(filters?.per_page || 10));
    const [selectedId, setSelectedId] = useState(null);
    const [copiedId, setCopiedId] = useState(null);
    const [quickLookProduct, setQuickLookProduct] = useState(null);
    const [contextMenu, setContextMenu] = useState(null);
    const [view, setView] = useState('grid');

    const searchInputRef = useRef(null);
    const menuRef = useRef(null);
    const skipFirstDebounce = useRef(true);

    const rows = productos?.data || [];

    const applyQuery = useCallback((nextParams, replace = false) => {
        const cleaned = Object.fromEntries(
            Object.entries({ per_page: perPage, ...nextParams }).filter(([, v]) => v !== '' && v !== null && v !== undefined)
        );
        router.get('/admin/products', cleaned, {
            preserveState: true,
            preserveScroll: true,
            replace,
        });
    }, [perPage]);

    useEffect(() => {
        if (skipFirstDebounce.current) {
            skipFirstDebounce.current = false;
            return;
        }
        if (search === (filters?.search || '')) return;

        const timer = setTimeout(() => {
            applyQuery(
                {
                    search,
                    categoria_id: categoriaId,
                    marca_id: marcaId,
                    estado,
                    sort: filters?.sort,
                    direction: filters?.direction,
                    per_page: perPage,
                },
                true
            );
        }, 300);

        return () => clearTimeout(timer);
    }, [search, categoriaId, marcaId, estado, filters?.search, filters?.sort, filters?.direction, applyQuery]);

    const handleFilterChange = (field, value) => {
        const next = {
            search,
            categoria_id: categoriaId,
            marca_id: marcaId,
            estado,
            sort: filters?.sort,
            direction: filters?.direction,
            per_page: perPage,
            [field]: value,
        };
        if (field === 'categoria_id') {
            next.marca_id = '';
            setMarcaId('');
        }
        applyQuery(next);
    };

    const handleTabChange = (nextEstado) => {
        setEstado(nextEstado);
        applyQuery({
            search,
            categoria_id: categoriaId,
            marca_id: marcaId,
            estado: nextEstado,
            sort: filters?.sort,
            direction: filters?.direction,
            per_page: perPage,
        });
    };

    const handleResetFilters = () => {
        setSearch('');
        setCategoriaId('');
        setMarcaId('');
        setEstado('');
        setPerPage('10');
        router.get('/admin/products', { per_page: 10 }, { preserveState: true, preserveScroll: true });
    };

    const handleSort = (field) => {
        const direction = filters?.sort === field && filters?.direction === 'asc' ? 'desc' : 'asc';
        applyQuery({
            search,
            categoria_id: categoriaId,
            marca_id: marcaId,
            estado,
            sort: field,
            direction,
            per_page: perPage,
        });
    };

    const renderSortIcon = (field) => {
        if (filters?.sort !== field) {
            return <ChevronsUpDown size={12} strokeWidth={1.7} style={{ opacity: 0.45 }} />;
        }
        return filters?.direction === 'asc' ? (
            <ArrowUp size={12} strokeWidth={2} style={{ color: 'var(--mac-accent)' }} />
        ) : (
            <ArrowDown size={12} strokeWidth={2} style={{ color: 'var(--mac-accent)' }} />
        );
    };

    const handleCopySku = useCallback((product, e) => {
        if (e) e.stopPropagation();
        if (!product?.sku_base || !navigator?.clipboard) return;
        navigator.clipboard.writeText(product.sku_base);
        setCopiedId(product.id);
        setTimeout(() => {
            setCopiedId((current) => (current === product.id ? null : current));
        }, 1400);
    }, []);

    const handleDelete = useCallback(
        async (product) => {
            setContextMenu(null);
            const ok = await confirmDialog(
                `¿Eliminar "${product.nombre}" del catálogo?`,
                {
                    title: 'Eliminar producto',
                    confirmText: 'Eliminar',
                    tone: 'danger',
                }
            );
            if (ok) {
                destroy(`/admin/products/${product.id}`, { preserveScroll: true });
            }
        },
        [confirmDialog, destroy]
    );

    const openContextMenu = useCallback((product, x, y) => {
        const clampedX = typeof window !== 'undefined' ? Math.min(x, window.innerWidth - 236) : x;
        const clampedY = typeof window !== 'undefined' ? Math.min(y, window.innerHeight - 240) : y;
        setSelectedId(product.id);
        setContextMenu({
            product,
            x: Math.max(12, clampedX),
            y: Math.max(12, clampedY),
        });
    }, []);

    useEffect(() => {
        if (!contextMenu) return;
        const close = () => setContextMenu(null);
        const onPointerDown = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) close();
        };
        const onKeyDown = (e) => {
            if (e.key === 'Escape') close();
        };
        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close);
        };
    }, [contextMenu]);

    useEffect(() => {
        const onKeyDown = (e) => {
            const tag = document.activeElement?.tagName;
            const isTyping =
                tag === 'INPUT' ||
                tag === 'TEXTAREA' ||
                tag === 'SELECT' ||
                document.activeElement?.isContentEditable;

            if (isTyping || quickLookProduct || contextMenu) return;

            if (e.key === '/' && !e.metaKey && !e.ctrlKey) {
                e.preventDefault();
                searchInputRef.current?.focus();
                return;
            }
            if (!rows.length) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                const currentIdx = rows.findIndex((r) => r.id === selectedId);
                const nextIdx =
                    e.key === 'ArrowDown'
                        ? Math.min(rows.length - 1, currentIdx + 1)
                        : Math.max(0, currentIdx <= 0 ? 0 : currentIdx - 1);
                setSelectedId(rows[nextIdx].id);
            } else if (e.key === ' ' && selectedId) {
                const target = rows.find((r) => r.id === selectedId);
                if (target) {
                    e.preventDefault();
                    setQuickLookProduct(target);
                }
            } else if (e.key === 'Enter' && selectedId) {
                e.preventDefault();
                router.visit(`/admin/products/${selectedId}`);
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [rows, selectedId, quickLookProduct, contextMenu]);

    const hasActiveFilters = Boolean(
        filters?.search ||
            filters?.categoria_id ||
            filters?.marca_id ||
            filters?.estado ||
            search ||
            categoriaId ||
            marcaId ||
            estado
    );

    const cleanPaginationLabel = (rawLabel) => {
        if (!rawLabel) return { type: 'text', text: '' };
        const text = String(rawLabel).replace(/&laquo;|&raquo;/g, '').trim();
        if (/previous|anterior/i.test(text) || String(rawLabel).includes('&laquo;')) return { type: 'prev' };
        if (/next|siguiente/i.test(text) || String(rawLabel).includes('&raquo;')) return { type: 'next' };
        return { type: 'text', text };
    };

    return (
        <AdminLayout title="Productos">
            <Head title="Productos" />

            <div className="mac-products">
                <nav className="catalog-breadcrumbs" aria-label="Ruta de navegación">
                    <Link href="/admin/inventario" aria-label="Catálogo y almacén">
                        <Home size={14} />
                        <span>Catálogo y almacén</span>
                    </Link>
                    <ChevronRight size={13} aria-hidden="true" />
                    <span aria-current="page">Productos</span>
                </nav>

                <header className="catalog-header">
                    <div className="catalog-heading">
                        <span className="catalog-heading-icon" aria-hidden="true"><Layers size={25} /></span>
                        <div>
                            <h1>Productos</h1>
                            <p>Gestiona el catálogo, los precios y el stock de tu ferretería.</p>
                        </div>
                    </div>
                    <div className="mac-toolbar-actions">
                        <a href="/admin/products/exportar" className="mac-btn" title="Exportar productos a CSV">
                            <Download size={15} /> Exportar
                        </a>
                        {canCreate && (
                            <Link href="/admin/products/create" className="mac-btn mac-btn--primary">
                                <Plus size={16} /> Nuevo producto
                            </Link>
                        )}
                    </div>
                </header>

                <section className="catalog-metrics" aria-label="Resumen del catálogo">
                    {[
                        { id: '', label: 'Total de productos', value: resumen?.todos ?? productos?.total ?? rows.length, icon: Package, tone: 'blue' },
                        { id: 'activos', label: 'Productos activos', value: resumen?.activos ?? 0, icon: CircleCheck, tone: 'green' },
                        { id: 'stock_bajo', label: 'Stock bajo', value: resumen?.stock_bajo ?? 0, icon: Boxes, tone: 'amber' },
                        { id: 'agotados', label: 'Agotados', value: resumen?.agotados ?? 0, icon: Tag, tone: 'red' },
                    ].map(({ id, label, value, icon: Icon, tone }) => (
                        <button
                            key={id || 'todos'}
                            type="button"
                            className={`catalog-metric catalog-metric--${tone} ${(estado || '') === id ? 'is-active' : ''}`}
                            onClick={() => handleTabChange(id)}
                            aria-pressed={(estado || '') === id}
                        >
                            <span className="catalog-metric-icon"><Icon size={22} strokeWidth={1.9} /></span>
                            <span className="catalog-metric-content">
                                <span>{label}</span>
                                <strong>{Number(value).toLocaleString('es-PE')}</strong>
                            </span>
                        </button>
                    ))}
                </section>

                <section className="mac-table-surface mac-catalog" aria-label="Catálogo de productos">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyQuery({
                                search,
                                categoria_id: categoriaId,
                                marca_id: marcaId,
                                estado,
                                sort: filters?.sort,
                                direction: filters?.direction,
                            });
                        }}
                        className="mac-catalog-toolbar"
                        role="search"
                    >
                        <div className="mac-search-field">
                            <span className="mac-search-icon">
                                <Search size={14.5} strokeWidth={1.85} />
                            </span>
                            <input
                                ref={searchInputRef}
                                type="text"
                                className="mac-search-input"
                                placeholder="Buscar por nombre o SKU…"
                                aria-label="Buscar producto"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                            {search ? (
                                <button
                                    type="button"
                                    className="mac-search-clear"
                                    onClick={() => {
                                        setSearch('');
                                        applyQuery({
                                            categoria_id: categoriaId,
                                            marca_id: marcaId,
                                            estado,
                                            sort: filters?.sort,
                                            direction: filters?.direction,
                                        });
                                    }}
                                    aria-label="Limpiar búsqueda"
                                >
                                    <X size={13} />
                                </button>
                            ) : (
                                <kbd className="mac-search-shortcut" aria-hidden="true">/</kbd>
                            )}
                        </div>

                        <div className="mac-select-wrap">
                            <select
                                value={categoriaId}
                                onChange={(e) => {
                                    setCategoriaId(e.target.value);
                                    handleFilterChange('categoria_id', e.target.value);
                                }}
                                className="mac-select"
                                aria-label="Categoría"
                            >
                                <option value="">Categorías</option>
                                {categorias?.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.categoria_padre_id ? `↳ ${c.nombre}` : c.nombre}
                                    </option>
                                ))}
                            </select>
                            <span className="mac-select-chevron">
                                <ChevronDown size={13.5} />
                            </span>
                        </div>

                        <div className="mac-select-wrap">
                            <select
                                value={marcaId}
                                onChange={(e) => {
                                    setMarcaId(e.target.value);
                                    handleFilterChange('marca_id', e.target.value);
                                }}
                                className="mac-select"
                                aria-label="Marca"
                            >
                                <option value="">Marcas</option>
                                {marcas?.map((m) => (
                                    <option key={m.id} value={m.id}>
                                        {m.nombre}
                                    </option>
                                ))}
                            </select>
                            <span className="mac-select-chevron">
                                <ChevronDown size={13.5} />
                            </span>
                        </div>

                        <div className="mac-select-wrap">
                            <select
                                value={estado}
                                onChange={(e) => {
                                    setEstado(e.target.value);
                                    handleTabChange(e.target.value);
                                }}
                                className="mac-select"
                                aria-label="Filtrar por estado"
                            >
                                <option value="">Todos los estados</option>
                                <option value="activos">Activos</option>
                                <option value="inactivos">Inactivos</option>
                                <option value="stock_bajo">Stock bajo</option>
                                <option value="agotados">Agotados</option>
                            </select>
                            <span className="mac-select-chevron"><ChevronDown size={13.5} /></span>
                        </div>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="mac-btn mac-btn--ghost"
                            >
                                <RotateCcw size={13.5} />
                                <span>Limpiar</span>
                            </button>
                        )}

                        <div className="catalog-view-toggle" role="group" aria-label="Diseño del catálogo">
                            <button type="button" className={view === 'grid' ? 'is-active' : ''} onClick={() => setView('grid')} aria-label="Vista de tarjetas" aria-pressed={view === 'grid'}>
                                <LayoutGrid size={17} />
                            </button>
                            <button type="button" className={view === 'list' ? 'is-active' : ''} onClick={() => setView('list')} aria-label="Vista de lista" aria-pressed={view === 'list'}>
                                <List size={17} />
                            </button>
                        </div>
                    </form>

                    {view === 'grid' && (
                        rows.length > 0 ? (
                            <div className="catalog-grid">
                                {rows.map((producto) => {
                                    const variante = producto.variantes?.[0];
                                    const physical = Number(producto.stock_fisico ?? (producto.variantes || []).reduce((sum, item) => sum + Number(item.stock || 0), 0));
                                    const reserved = Number(producto.stock_reservado || 0);
                                    const available = Number(producto.stock_disponible ?? Math.max(0, physical - reserved));
                                    const threshold = Math.max(Number(producto.stock_minimo || 0), Number(producto.stock_seguridad || 0));
                                    const low = available > 0 && threshold > 0 && available <= threshold;
                                    const tone = available <= 0 ? 'red' : low ? 'amber' : 'green';
                                    const isMenuOpen = contextMenu?.product?.id === producto.id;
                                    return (
                                        <article
                                            key={producto.id}
                                            className={`catalog-card ${isMenuOpen ? 'is-menu-open' : ''}`}
                                            onContextMenu={(e) => {
                                                e.preventDefault();
                                                openContextMenu(producto, e.clientX, e.clientY);
                                            }}
                                        >
                                            <div className="catalog-card-top">
                                                <ProductThumb product={producto} onQuickLook={() => setQuickLookProduct(producto)} />
                                                <span className={`catalog-product-state ${producto.activo ? 'is-active' : ''}`}>
                                                    <span aria-hidden="true" />{producto.activo ? 'Activo' : 'Inactivo'}
                                                </span>
                                            </div>
                                            <div className="catalog-card-info">
                                                <Link href={`/admin/products/${producto.id}`} className="catalog-card-name" title={producto.nombre}>
                                                    {producto.nombre}
                                                </Link>
                                                <span className="catalog-card-sku">SKU: {producto.sku_base || variante?.sku || '—'}</span>
                                                <div className="catalog-card-price-row">
                                                    <strong className="catalog-card-price">
                                                        {variante ? `S/ ${formatCurrency(variante.precio)}` : 'Sin precio'}
                                                    </strong>
                                                    {variante?.precio_anterior && Number(variante.precio_anterior) > Number(variante.precio) && (
                                                        <del className="catalog-card-old-price">S/ {formatCurrency(variante.precio_anterior)}</del>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="catalog-card-footer">
                                                <span className={`catalog-stock-pill is-${tone}`} title={`Físico: ${physical} · Reservado: ${reserved} · Disponible: ${available}`}>
                                                    <Package size={13} /> {available} disp.
                                                </span>
                                                <div className="catalog-card-actions">
                                                    <button type="button" className="mac-icon-action" onClick={() => setQuickLookProduct(producto)} aria-label={`Vista rápida de ${producto.nombre}`} title="Vista rápida">
                                                        <Eye size={15} />
                                                    </button>
                                                    {canEdit && (
                                                        <Link href={`/admin/products/${producto.id}/edit`} className="mac-icon-action" aria-label={`Editar ${producto.nombre}`} title="Editar">
                                                            <Pencil size={15} />
                                                        </Link>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className={`mac-icon-action ${isMenuOpen ? 'is-active' : ''}`}
                                                        onClick={(e) => {
                                                            const rect = e.currentTarget.getBoundingClientRect();
                                                            openContextMenu(producto, rect.right - 214, rect.bottom + 6);
                                                        }}
                                                        aria-label={`Más opciones de ${producto.nombre}`}
                                                        aria-haspopup="menu"
                                                        aria-expanded={isMenuOpen}
                                                    >
                                                        <MoreHorizontal size={16} />
                                                    </button>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        ) : (
                            <div className="mac-empty-state catalog-empty-state">
                                <span className="mac-empty-icon"><Package size={20} /></span>
                                <h2 className="mac-empty-title">Sin productos</h2>
                                <p className="mac-empty-desc">{hasActiveFilters ? 'No hay coincidencias con los filtros actuales.' : 'Aún no hay productos registrados.'}</p>
                                {hasActiveFilters && <button type="button" onClick={handleResetFilters} className="mac-btn"><RotateCcw size={14} /> Limpiar filtros</button>}
                            </div>
                        )
                    )}

                    {view === 'list' && <div className="mac-table-scroll">
                        <table className="mac-table">
                            <thead>
                                <tr>
                                    <th>
                                        <button
                                            type="button"
                                            className={`mac-th-btn ${filters?.sort === 'nombre' ? 'is-sorted' : ''}`}
                                            onClick={() => handleSort('nombre')}
                                        >
                                            <span>Producto</span>
                                            {renderSortIcon('nombre')}
                                        </button>
                                    </th>
                                    <th className="mac-col-hide-md">Categoría</th>
                                    <th style={{ textAlign: 'right' }}>Precio</th>
                                    <th style={{ textAlign: 'right' }}>Stock</th>
                                    <th>
                                        <button
                                            type="button"
                                            className={`mac-th-btn ${filters?.sort === 'activo' ? 'is-sorted' : ''}`}
                                            onClick={() => handleSort('activo')}
                                        >
                                            <span>Estado</span>
                                            {renderSortIcon('activo')}
                                        </button>
                                    </th>
                                    <th style={{ textAlign: 'right', width: 96 }} />
                                </tr>
                            </thead>

                            <tbody>
                                {rows.length > 0 ? (
                                    rows.map((producto) => {
                                        const variante = producto.variantes?.[0];
                                        const price = Number(variante?.precio || 0);
                                        const oldPrice = variante?.precio_anterior
                                            ? Number(variante.precio_anterior)
                                            : null;
                                        const totalStock = Number(producto.stock_fisico ?? (producto.variantes || []).reduce(
                                            (acc, v) => acc + Number(v.stock || 0),
                                            0
                                        ));
                                        const reservedStock = Number(producto.stock_reservado || 0);
                                        const availableStock = Number(producto.stock_disponible ?? Math.max(0, totalStock - reservedStock));
                                        const threshold = Math.max(Number(producto.stock_minimo || 0), Number(producto.stock_seguridad || 0));
                                        const stockClass =
                                            availableStock <= 0
                                                ? 'mac-stock--danger'
                                                : threshold > 0 && availableStock <= threshold
                                                  ? 'mac-stock--warn'
                                                  : '';
                                        const sortedCats = (producto.categorias || [])
                                            .slice()
                                            .sort((a, b) =>
                                                a.categoria_padre_id === null
                                                    ? -1
                                                    : b.categoria_padre_id === null
                                                      ? 1
                                                      : 0
                                            );
                                        const isSelected = selectedId === producto.id;
                                        const isMenuOpen = contextMenu?.product?.id === producto.id;
                                        const isCopied = copiedId === producto.id;

                                        return (
                                            <tr
                                                key={producto.id}
                                                className={`${isSelected ? 'is-selected' : ''} ${
                                                    isMenuOpen ? 'is-menu-open' : ''
                                                }`}
                                                onClick={() => setSelectedId(producto.id)}
                                                onDoubleClick={() => setQuickLookProduct(producto)}
                                                onContextMenu={(e) => {
                                                    e.preventDefault();
                                                    openContextMenu(producto, e.clientX, e.clientY);
                                                }}
                                            >
                                                <td>
                                                    <div className="mac-product-cell">
                                                        <ProductThumb
                                                            product={producto}
                                                            onQuickLook={(e) => {
                                                                e.stopPropagation();
                                                                setQuickLookProduct(producto);
                                                            }}
                                                        />
                                                        <div className="mac-product-meta">
                                                            <Link
                                                                href={`/admin/products/${producto.id}`}
                                                                className="mac-product-name"
                                                                title={producto.nombre}
                                                            >
                                                                {producto.nombre}
                                                            </Link>
                                                            <span className="mac-product-sub">
                                                                {producto.sku_base && (
                                                                    <button
                                                                        type="button"
                                                                        className={`mac-sku-inline ${isCopied ? 'is-copied' : ''}`}
                                                                        onClick={(e) => handleCopySku(producto, e)}
                                                                        title="Copiar SKU"
                                                                    >
                                                                        {isCopied ? 'Copiado' : producto.sku_base}
                                                                    </button>
                                                                )}
                                                                {producto.sku_base && producto.marca?.nombre && (
                                                                    <span className="mac-sub-sep" />
                                                                )}
                                                                {producto.marca?.nombre && (
                                                                    <span>{producto.marca.nombre}</span>
                                                                )}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="mac-col-hide-md">
                                                    {sortedCats.length > 0 ? (
                                                        <div className="mac-tag-list">
                                                            <span className="mac-tag" title={sortedCats[0].nombre}>
                                                                {sortedCats[0].nombre}
                                                            </span>
                                                            {sortedCats.length > 1 && (
                                                                <span className="mac-tag mac-tag--more">
                                                                    +{sortedCats.length - 1}
                                                                </span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span style={{ color: 'var(--mac-text-quaternary)' }}>—</span>
                                                    )}
                                                </td>

                                                <td className="mac-col-num">
                                                    {variante ? (
                                                        <div>
                                                            <span className="mac-price-main">
                                                                S/ {formatCurrency(price)}
                                                            </span>
                                                            {oldPrice && oldPrice > price && (
                                                                <span className="mac-price-old">
                                                                    S/ {formatCurrency(oldPrice)}
                                                                </span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span style={{ color: 'var(--mac-text-quaternary)' }}>—</span>
                                                    )}
                                                </td>

                                                <td className="mac-col-num">
                                                    <span className={`mac-stock ${stockClass}`}>
                                                        <span
                                                            className={`mac-dot ${
                                                                availableStock <= 0
                                                                    ? 'mac-dot--red'
                                                                    : threshold > 0 && availableStock <= threshold
                                                                      ? 'mac-dot--amber'
                                                                      : 'mac-dot--green'
                                                            }`}
                                                        />
                                                        {availableStock}
                                                    </span>
                                                    <span className="mac-stock-detail" title={`Físico: ${totalStock} · Reservado: ${reservedStock}`}>
                                                        {totalStock} físico · {reservedStock} reserv.
                                                    </span>
                                                </td>

                                                <td>
                                                    <span className="mac-state">
                                                        <span
                                                            className={`mac-dot ${
                                                                producto.activo ? 'mac-dot--green' : ''
                                                            }`}
                                                            style={
                                                                !producto.activo
                                                                    ? { background: 'var(--mac-text-quaternary)' }
                                                                    : undefined
                                                            }
                                                        />
                                                        {producto.activo ? 'Activo' : 'Inactivo'}
                                                    </span>
                                                </td>

                                                <td style={{ textAlign: 'right' }}>
                                                    <div className="mac-row-actions">
                                                        <Link
                                                            href={`/admin/products/${producto.id}`}
                                                            className="mac-icon-action"
                                                            title="Ver ficha"
                                                        >
                                                            <Eye size={14.5} strokeWidth={1.8} />
                                                        </Link>
                                                        {canEdit && (
                                                            <Link
                                                                href={`/admin/products/${producto.id}/edit`}
                                                                className="mac-icon-action"
                                                                title="Editar"
                                                            >
                                                                <Pencil size={14} strokeWidth={1.8} />
                                                            </Link>
                                                        )}
                                                        <button
                                                            type="button"
                                                            className={`mac-icon-action ${isMenuOpen ? 'is-active' : ''}`}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                const rect = e.currentTarget.getBoundingClientRect();
                                                                openContextMenu(producto, rect.right - 214, rect.bottom + 6);
                                                            }}
                                                            title="Más opciones"
                                                            aria-haspopup="menu"
                                                            aria-expanded={isMenuOpen}
                                                        >
                                                            <MoreHorizontal size={15} strokeWidth={1.9} />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan="6">
                                            <div className="mac-empty-state">
                                                <div className="mac-empty-icon">
                                                    <Package size={20} strokeWidth={1.6} />
                                                </div>
                                                <h3 className="mac-empty-title">Sin productos</h3>
                                                <p className="mac-empty-desc">
                                                    {hasActiveFilters
                                                        ? 'No hay coincidencias con los filtros actuales.'
                                                        : 'Aún no hay productos registrados.'}
                                                </p>
                                                {hasActiveFilters && (
                                                    <button
                                                        type="button"
                                                        onClick={handleResetFilters}
                                                        className="mac-btn"
                                                        style={{ marginTop: 6 }}
                                                    >
                                                        <RotateCcw size={13.5} />
                                                        Restablecer filtros
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>}

                    {(rows.length > 0 || (productos?.links && productos.links.length > 3)) && (
                        <footer className="mac-table-footer">
                            <span className="mac-pagination-summary">
                                {productos?.from && productos?.to
                                    ? `${productos.from}–${productos.to} de ${productos.total}`
                                    : `${rows.length} ${rows.length === 1 ? 'producto' : 'productos'}`}
                            </span>

                            <label className="catalog-page-size">
                                <span>Mostrar</span>
                                <select
                                    value={perPage}
                                    onChange={(e) => {
                                        const nextPerPage = e.target.value;
                                        setPerPage(nextPerPage);
                                        applyQuery({
                                            search,
                                            categoria_id: categoriaId,
                                            marca_id: marcaId,
                                            estado,
                                            sort: filters?.sort,
                                            direction: filters?.direction,
                                            per_page: nextPerPage,
                                        });
                                    }}
                                    aria-label="Productos por página"
                                >
                                    <option value="10">10</option>
                                    <option value="20">20</option>
                                    <option value="50">50</option>
                                </select>
                                <span>por página</span>
                            </label>

                            {productos?.links && productos.links.length > 3 && (
                                <nav className="mac-pagination" aria-label="Paginación">
                                    {productos.links.map((link, idx) => {
                                        const parsed = cleanPaginationLabel(link.label);
                                        const disabled = !link.url;
                                        return (
                                            <Link
                                                key={idx}
                                                href={link.url || '#'}
                                                preserveScroll
                                                className={`mac-page-link ${link.active ? 'is-active' : ''} ${
                                                    disabled ? 'is-disabled' : ''
                                                }`}
                                                aria-current={link.active ? 'page' : undefined}
                                            >
                                                {parsed.type === 'prev' ? (
                                                    <ChevronLeft size={14} strokeWidth={2} />
                                                ) : parsed.type === 'next' ? (
                                                    <ChevronRight size={14} strokeWidth={2} />
                                                ) : (
                                                    parsed.text
                                                )}
                                            </Link>
                                        );
                                    })}
                                </nav>
                            )}
                        </footer>
                    )}
                </section>
            </div>

            {contextMenu &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        ref={menuRef}
                        className="mac-context-menu"
                        role="menu"
                        style={{ top: contextMenu.y, left: contextMenu.x }}
                    >
                        <div className="mac-context-header">{contextMenu.product.nombre}</div>

                        <button
                            type="button"
                            role="menuitem"
                            className="mac-context-item"
                            onClick={() => {
                                const p = contextMenu.product;
                                setContextMenu(null);
                                setQuickLookProduct(p);
                            }}
                        >
                            <Maximize2 size={14} />
                            <span>Vista rápida</span>
                            <kbd>Espacio</kbd>
                        </button>

                        <Link
                            href={`/admin/products/${contextMenu.product.id}`}
                            role="menuitem"
                            className="mac-context-item"
                            onClick={() => setContextMenu(null)}
                        >
                            <Eye size={14} />
                            <span>Ver ficha</span>
                            <kbd>↵</kbd>
                        </Link>

                        {canEdit && (
                            <Link
                                href={`/admin/products/${contextMenu.product.id}/edit`}
                                role="menuitem"
                                className="mac-context-item"
                                onClick={() => setContextMenu(null)}
                            >
                                <Pencil size={14} />
                                <span>Editar</span>
                            </Link>
                        )}

                        {contextMenu.product.sku_base && (
                            <button
                                type="button"
                                role="menuitem"
                                className="mac-context-item"
                                onClick={(e) => {
                                    handleCopySku(contextMenu.product, e);
                                    setContextMenu(null);
                                }}
                            >
                                <Copy size={14} />
                                <span>Copiar SKU</span>
                            </button>
                        )}

                        {canDelete && (
                            <>
                                <div className="mac-context-sep" role="separator" />
                                <button
                                    type="button"
                                    role="menuitem"
                                    className="mac-context-item mac-context-item--danger"
                                    onClick={() => handleDelete(contextMenu.product)}
                                >
                                    <Trash2 size={14} />
                                    <span>Eliminar…</span>
                                </button>
                            </>
                        )}
                    </div>,
                    document.body
                )}

            <QuickLookModal
                product={quickLookProduct}
                onClose={() => setQuickLookProduct(null)}
                canEdit={canEdit}
            />
        </AdminLayout>
    );
}

import '../../../css/home/category-nav.css';
import { Link, usePage } from '@inertiajs/react';
import { useLocation } from '@/Contexts/LocationContext';

const QuickIcon = ({ type }) => {
    switch (type) {
        case 'ofertas':
            return (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
                </svg>
            );
        case 'mas-vendidos':
            return (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
            );
        case 'soldadoras':
            return (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                </svg>
            );
        case 'taladros':
            return (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 9a2 2 0 0 1-2 2H6l-3-3 3-3h6a2 2 0 0 1 2 2v2Z" />
                    <path d="M14 7h5l2 2-2 2h-5" />
                    <path d="M9 11l-2 9h4l1-9" />
                </svg>
            );
        case 'amoladoras':
            return (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <circle cx="12" cy="12" r="3" />
                </svg>
            );
        case 'demoledores':
            return (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 4h6v6h-6z" />
                    <path d="M4 14l10-10" />
                    <path d="M10 14l-6 6" />
                </svg>
            );
        case 'compresoras':
            return (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" />
                </svg>
            );
        default:
            return null;
    }
};

function findCategoryIdBySlug(categorias = [], targetSlug) {
    for (const cat of categorias) {
        if (cat.slug === targetSlug) return cat.id;
        if (Array.isArray(cat.subcategorias)) {
            const found = findCategoryIdBySlug(cat.subcategorias, targetSlug);
            if (found) return found;
        }
    }
    return null;
}

export default function CategoryNavBar({ categorias = [], onOpenCategories }) {
    const { location } = useLocation();
    const { url } = usePage();

    const buildCatHref = (slug, fallbackSubcat) => {
        const id = findCategoryIdBySlug(categorias, slug);
        return id
            ? `/catalogo?categoria_id=${id}`
            : `/catalogo?subcategoria=${encodeURIComponent(fallbackSubcat)}`;
    };

    const quickItems = [
        {
            key: 'ofertas',
            label: 'Ofertas',
            icon: 'ofertas',
            href: '/catalogo?ofertas=1&sort=descuento',
            active: url.includes('ofertas=1'),
            highlight: 'hot',
        },
        {
            key: 'mas-vendidos',
            label: 'Más vendidos',
            icon: 'mas-vendidos',
            href: '/catalogo?mas_vendidos=1',
            active: url.includes('mas_vendidos=1'),
            highlight: 'star',
        },
        {
            key: 'soldadoras',
            label: 'Soldadoras',
            icon: 'soldadoras',
            href: buildCatHref('maquinas-de-soldar', 'Máquinas de Soldar'),
            active: (() => {
                const id = findCategoryIdBySlug(categorias, 'maquinas-de-soldar');
                return id ? url.includes(`categoria_id=${id}`) : url.includes('maquinas-de-soldar');
            })(),
        },
        {
            key: 'taladros',
            label: 'Taladros',
            icon: 'taladros',
            href: buildCatHref('taladros', 'Taladros'),
            active: (() => {
                const id = findCategoryIdBySlug(categorias, 'taladros');
                return id ? url.includes(`categoria_id=${id}`) : url.includes('subcategoria=Taladros');
            })(),
        },
        {
            key: 'amoladoras',
            label: 'Amoladoras',
            icon: 'amoladoras',
            href: buildCatHref('amoladoras', 'Amoladoras'),
            active: (() => {
                const id = findCategoryIdBySlug(categorias, 'amoladoras');
                return id ? url.includes(`categoria_id=${id}`) : url.includes('subcategoria=Amoladoras');
            })(),
        },
        {
            key: 'demoledores',
            label: 'Demoledores',
            icon: 'demoledores',
            href: buildCatHref('demoledores', 'Demoledores'),
            active: (() => {
                const id = findCategoryIdBySlug(categorias, 'demoledores');
                return id ? url.includes(`categoria_id=${id}`) : url.includes('subcategoria=Demoledores');
            })(),
        },
        {
            key: 'compresoras',
            label: 'Compresoras',
            icon: 'compresoras',
            href: buildCatHref('compresoras', 'Compresoras de Aire'),
            active: (() => {
                const id = findCategoryIdBySlug(categorias, 'compresoras');
                return id ? url.includes(`categoria_id=${id}`) : url.includes('Compresoras');
            })(),
        },
    ];

    return (
        <nav className="efe-category-bar" aria-label="Accesos rápidos y categorías">
            <div className="efe-category-bar-inner">
                <button
                    type="button"
                    className="efe-nav-location-btn"
                    onClick={() => window.dispatchEvent(new CustomEvent('open-location-modal'))}
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
                        <circle cx="12" cy="10" r="3" />
                    </svg>
                    <span>{location.distrito ? `${location.distrito}, ${location.departamento}` : 'Ingresa tu ubicación'}</span>
                </button>

                <button
                    type="button"
                    className="efe-cat-nav-all"
                    onClick={() => (onOpenCategories ? onOpenCategories() : window.dispatchEvent(new CustomEvent('open-categories')))}
                    aria-haspopup="dialog"
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="M3 6h18M3 12h18M3 18h18" />
                    </svg>
                    <span>Categorías</span>
                </button>

                <div className="efe-category-nav">
                    {quickItems.map((item) => (
                        <Link
                            key={item.key}
                            href={item.href}
                            prefetch="hover"
                            cacheFor="10s"
                            className={`efe-cat-nav-item${item.active ? ' is-active' : ''}${item.highlight ? ` is-${item.highlight}` : ''}`}
                        >
                            <span className="efe-cat-nav-icon" aria-hidden="true">
                                <QuickIcon type={item.icon} />
                            </span>
                            <span>{item.label}</span>
                        </Link>
                    ))}
                </div>
            </div>
        </nav>
    );
}

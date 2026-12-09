import '../../../css/home/category-nav.css';
import { useEffect, useRef, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';

const QuickIcon = ({ type }) => {
    switch (type) {
        case 'ofertas':
            return (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
                </svg>
            );
        case 'mas-vendidos':
            return (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
            );
        case 'soldadoras':
            return (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                </svg>
            );
        case 'taladros':
            return (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 9a2 2 0 0 1-2 2H6l-3-3 3-3h6a2 2 0 0 1 2 2v2Z" />
                    <path d="M14 7h5l2 2-2 2h-5" />
                    <path d="M9 11l-2 9h4l1-9" />
                </svg>
            );
        case 'amoladoras':
            return (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <circle cx="12" cy="12" r="3" />
                </svg>
            );
        case 'demoledores':
            return (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 4h6v6h-6z" />
                    <path d="M4 14l10-10" />
                    <path d="M10 14l-6 6" />
                </svg>
            );
        case 'compresoras':
            return (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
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
    const { url } = usePage();
    const navRef = useRef(null);
    const [isStuck, setIsStuck] = useState(false);

    // Sincroniza exactamente el offset sticky con la altura real del Header azul principal
    useEffect(() => {
        const navEl = navRef.current;
        if (!navEl || typeof window === 'undefined') return undefined;

        const headerEl = document.querySelector('.efe-header');
        const syncHeaderOffset = () => {
            if (headerEl) {
                navEl.style.setProperty('--efe-header-height', `${headerEl.offsetHeight}px`);
            }
        };

        const handleScroll = () => {
            setIsStuck(window.scrollY > 8);
        };

        syncHeaderOffset();
        handleScroll();

        const ro =
            headerEl && typeof ResizeObserver !== 'undefined'
                ? new ResizeObserver(syncHeaderOffset)
                : null;
        ro?.observe(headerEl);
        window.addEventListener('resize', syncHeaderOffset);
        window.addEventListener('scroll', handleScroll, { passive: true });

        return () => {
            ro?.disconnect();
            window.removeEventListener('resize', syncHeaderOffset);
            window.removeEventListener('scroll', handleScroll);
        };
    }, []);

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
        <nav
            ref={navRef}
            className={`efe-category-bar${isStuck ? ' is-stuck' : ''}`}
            aria-label="Accesos rápidos y categorías"
        >
            <div className="efe-category-bar-inner">
                <button
                    type="button"
                    className="efe-cat-nav-all"
                    onClick={() =>
                        onOpenCategories
                            ? onOpenCategories()
                            : window.dispatchEvent(new CustomEvent('open-categories'))
                    }
                    aria-haspopup="dialog"
                >
                    <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        aria-hidden="true"
                    >
                        <path d="M3 6h18M3 12h18M3 18h18" />
                    </svg>
                    <span>Categorías</span>
                </button>

                <span className="efe-cat-nav-sep" aria-hidden="true" />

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

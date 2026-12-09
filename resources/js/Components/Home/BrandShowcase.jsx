import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from '@inertiajs/react';
import '../../../css/home/brand-showcase.css';

function BrandMark({ brand }) {
    const [failed, setFailed] = useState(false);

    return (
        <span className="kbs-circle" aria-hidden="true">
            {brand.logo_url && !failed ? (
                <img
                    src={brand.logo_url}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="kbs-logo"
                    onError={() => setFailed(true)}
                />
            ) : (
                <span className="kbs-wordmark">{brand.nombre}</span>
            )}
        </span>
    );
}

export default function BrandShowcase({ brands = [], title = 'Encuentra tus marcas' }) {
    const items = Array.isArray(brands) ? brands.filter((brand) => brand?.nombre) : [];
    const trackRef = useRef(null);
    const [pages, setPages] = useState(1);
    const [activePage, setActivePage] = useState(0);

    const measure = useCallback(() => {
        const el = trackRef.current;
        if (!el) return;
        const total = Math.max(1, Math.ceil((el.scrollWidth - 4) / el.clientWidth));
        setPages(total);
        const maxScroll = el.scrollWidth - el.clientWidth;
        const ratio = maxScroll > 0 ? el.scrollLeft / maxScroll : 0;
        setActivePage(Math.round(ratio * (total - 1)));
    }, []);

    useEffect(() => {
        const el = trackRef.current;
        if (!el) return undefined;
        measure();
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
        ro?.observe(el);
        return () => ro?.disconnect();
    }, [measure, items.length]);

    const goToPage = (index) => {
        const el = trackRef.current;
        if (!el) return;
        const maxScroll = el.scrollWidth - el.clientWidth;
        const target = pages > 1 ? (maxScroll * index) / (pages - 1) : 0;
        el.scrollTo({ left: target, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };

    const step = (dir) => goToPage(Math.min(pages - 1, Math.max(0, activePage + dir)));

    if (!items.length) return null;

    return (
        <section className="kimura-home-shell kimura-home-section kbs-section" aria-labelledby="kbs-title">
            <h2 id="kbs-title" className="kbs-title">{title}</h2>

            <div className="kbs-viewport">
                {pages > 1 && (
                    <button
                        type="button"
                        className="kbs-arrow kbs-arrow--prev"
                        onClick={() => step(-1)}
                        disabled={activePage === 0}
                        aria-label="Marcas anteriores"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="15 18 9 12 15 6" />
                        </svg>
                    </button>
                )}

                <ul className="kbs-track" ref={trackRef} onScroll={measure} aria-label="Marcas disponibles">
                    {items.map((brand) => (
                        <li key={brand.nombre} className="kbs-item">
                            <Link
                                href={`/catalogo?marca=${encodeURIComponent(brand.nombre)}`}
                                className="kbs-link"
                                aria-label={`Ver productos ${brand.nombre}`}
                            >
                                <BrandMark brand={brand} />
                                <span className="kbs-name">{brand.nombre}</span>
                            </Link>
                        </li>
                    ))}
                </ul>

                {pages > 1 && (
                    <button
                        type="button"
                        className="kbs-arrow kbs-arrow--next"
                        onClick={() => step(1)}
                        disabled={activePage >= pages - 1}
                        aria-label="Más marcas"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="9 18 15 12 9 6" />
                        </svg>
                    </button>
                )}
            </div>

            {pages > 1 && (
                <div className="kbs-dots" role="group" aria-label="Páginas de marcas">
                    {Array.from({ length: pages }).map((_, i) => (
                        <button
                            key={i}
                            type="button"
                            aria-pressed={i === activePage}
                            aria-label={`Página ${i + 1}`}
                            className={`kbs-dot ${i === activePage ? 'is-active' : ''}`}
                            onClick={() => goToPage(i)}
                        />
                    ))}
                </div>
            )}
        </section>
    );
}

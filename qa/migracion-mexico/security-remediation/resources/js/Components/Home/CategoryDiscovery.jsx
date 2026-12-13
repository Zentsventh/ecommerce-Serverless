import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import ProductCarousel from './ProductCarousel';
import { DEFAULT_IMAGE } from './constants';
import { imageFallback, productImageProps } from '../../utils/productImages';
import '../../../css/home/category-discovery.css';

export default function CategoryDiscovery({ categories = [], categoryHref, prioritizeAvailable }) {
    const [activeId, setActiveId] = useState(null);
    const track = useRef(null);
    const [edges, setEdges] = useState({ start: true, end: true });
    const active = categories.find((category) => String(category.id) === String(activeId))
        || categories.find((category) => category.productos?.length)
        || categories[0];
    const updateEdges = useCallback(() => {
        const element = track.current;
        if (element) setEdges({ start: element.scrollLeft <= 1, end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 1 });
    }, []);
    useEffect(() => {
        if (!track.current) return undefined;
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateEdges) : null;
        observer?.observe(track.current);
        window.addEventListener('resize', updateEdges);
        updateEdges();
        return () => { observer?.disconnect(); window.removeEventListener('resize', updateEdges); };
    }, [updateEdges, categories.length]);
    if (!active) return null;
    const products = prioritizeAvailable(active.productos || [], 12);
    const move = (direction) => track.current?.scrollBy({ left: direction * track.current.clientWidth * .8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });

    return (
        <section className="kimura-home-shell kimura-home-section store-discovery-section" aria-labelledby="discovery-title">
            <div className="store-discovery">
                <div className="store-discovery-header">
                    <div>
                        <h2 id="discovery-title">Explora por departamento</h2>
                    </div>
                    <Link href="/catalogo" className="store-discovery-all">Ver catálogo completo <ArrowRight size={16} /></Link>
                </div>

                <div className="store-category-nav">
                    <div ref={track} className="store-category-track" role="group" aria-label="Seleccionar categoría" tabIndex={0} onScroll={updateEdges}>
                        {categories.map((category) => {
                            const selected = String(category.id) === String(active.id);
                            const image = category.image || category.imagen || category.productos?.[0]?.imagen || DEFAULT_IMAGE;
                            return <button type="button" key={category.id} className={`store-category-option ${selected ? 'is-active' : ''}`} aria-pressed={selected} onClick={() => setActiveId(category.id)}>
                                <span className="store-category-name">{category.nombre}<ChevronRight size={15} aria-hidden="true" /></span>
                                <span className="store-category-image"><img {...productImageProps(image, 320, '180px')} alt="" loading="lazy" onError={imageFallback} /></span>
                            </button>;
                        })}
                    </div>
                    {(!edges.start || !edges.end) && <div className="store-category-controls">
                        <button type="button" onClick={() => move(-1)} disabled={edges.start} aria-label="Categorías anteriores"><ChevronLeft size={17} /></button>
                        <button type="button" onClick={() => move(1)} disabled={edges.end} aria-label="Categorías siguientes"><ChevronRight size={17} /></button>
                    </div>}
                </div>

                <div className="store-discovery-products" aria-live="polite">
                    <div className="store-discovery-products-head">
                        <div><h3>{active.nombre}</h3></div>
                        <Link href={categoryHref(active)}>Ver categoría <ArrowRight size={15} /></Link>
                    </div>
                    {Array.isArray(active.subcategorias) && active.subcategorias.length > 0 && <nav className="store-discovery-subcategories" aria-label={`Subcategorías de ${active.nombre}`}>
                        {active.subcategorias.map((sub) => <Link key={sub.id} href={`${categoryHref(active)}&subcategoria=${encodeURIComponent(sub.slug || sub.nombre)}`}>{sub.nombre}</Link>)}
                    </nav>}
                    {products.length ? <ProductCarousel key={active.id} products={products} /> : <div className="store-discovery-empty"><strong>Esta categoría aún no tiene productos destacados.</strong><Link href={categoryHref(active)}>Explorar el catálogo <ArrowRight size={14} /></Link></div>}
                </div>
            </div>
        </section>
    );
}

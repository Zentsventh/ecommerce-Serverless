import '../../../css/home/product-carousel.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ProductCard from './ProductCard';

export default function ProductCarousel({ products = [] }) {
    const trackRef = useRef(null);
    const [edges, setEdges] = useState({ start: true, end: true });

    const measure = useCallback(() => {
        const track = trackRef.current;
        if (!track) return;
        setEdges({
            start: track.scrollLeft <= 2,
            end: track.scrollLeft + track.clientWidth >= track.scrollWidth - 2,
        });
    }, []);

    useEffect(() => {
        const track = trackRef.current;
        if (!track) return undefined;
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
        observer?.observe(track);
        measure();
        return () => observer?.disconnect();
    }, [measure, products.length]);

    const move = (direction) => {
        const track = trackRef.current;
        if (!track) return;
        track.scrollBy({
            left: direction * track.clientWidth * 0.85,
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
                ? 'auto'
                : 'smooth',
        });
    };

    const hasOverflow = !edges.start || !edges.end;

    return (
        <div className="efe-section-carousel">
            {hasOverflow && (
                <button
                    type="button"
                    className="kimura-carousel-side-btn is-prev"
                    onClick={() => move(-1)}
                    disabled={edges.start}
                    aria-label="Productos anteriores"
                >
                    <ChevronLeft size={20} />
                </button>
            )}

            <div
                className="efe-carousel-track"
                ref={trackRef}
                onScroll={measure}
                tabIndex={0}
                role="region"
                aria-label="Carrusel de productos"
            >
                {products.map((product) => (
                    <div className="store-carousel-item" key={product.id}>
                        <ProductCard product={product} />
                    </div>
                ))}
            </div>

            {hasOverflow && (
                <button
                    type="button"
                    className="kimura-carousel-side-btn is-next"
                    onClick={() => move(1)}
                    disabled={edges.end}
                    aria-label="Productos siguientes"
                >
                    <ChevronRight size={20} />
                </button>
            )}
        </div>
    );
}

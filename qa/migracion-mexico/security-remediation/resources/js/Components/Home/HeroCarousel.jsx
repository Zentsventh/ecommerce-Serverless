import { optimizedAsset, imageFallback, productImageProps } from '../../utils/productImages';
import { useEffect, useRef, useState } from 'react';
import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useDeviceContext } from '@/Contexts/DeviceContext';

export default function HeroCarousel({ banners = [] }) {
    const [current, setCurrent] = useState(0);
    const [hover, setHover] = useState(false);
    const [focus, setFocus] = useState(false);
    const [paused, setPaused] = useState(false);
    const [visible, setVisible] = useState(true);
    const pointer = useRef(null);
    const { prefersReducedMotion } = useDeviceContext();
    const count = banners.length;
    const go = (direction) => setCurrent((index) => (index + direction + count) % count);

    useEffect(() => {
        const visibility = () => setVisible(!document.hidden);
        document.addEventListener('visibilitychange', visibility);
        return () => document.removeEventListener('visibilitychange', visibility);
    }, []);

    useEffect(() => {
        if (count < 2 || paused || hover || focus || !visible || prefersReducedMotion) return;
        const interval = setInterval(() => setCurrent((index) => (index + 1) % count), 6500);
        return () => clearInterval(interval);
    }, [count, paused, hover, focus, visible, prefersReducedMotion]);

    useEffect(() => setCurrent(0), [count]);
    if (!count) return null;

    return (
        <section
            className="efe-hero-carousel"
            aria-label="Promociones principales"
            aria-roledescription="carrusel"
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
            onFocusCapture={() => setFocus(true)}
            onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setFocus(false);
            }}
            onPointerDown={(event) => {
                pointer.current = { x: event.clientX, y: event.clientY };
            }}
            onPointerUp={(event) => {
                if (!pointer.current) return;
                const dx = event.clientX - pointer.current.x;
                const dy = event.clientY - pointer.current.y;
                pointer.current = null;
                if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) && count > 1) {
                    go(dx < 0 ? 1 : -1);
                }
            }}
        >
            <div className="efe-hero-track" style={{ transform: `translateX(-${current * 100}%)` }}>
                {banners.map((banner, index) => {
                    const url = banner.enlace_url || banner.link_url;
                    const isExternal = url && (url.startsWith('http://') || url.startsWith('https://'));
                    const hasLink = url && url !== '#';

                    const image = banner.product || banner.generic ? (
                        <Link className="efe-hero-live" href={banner.product ? `/producto/${banner.product.slug || banner.product.id}` : '/catalogo'}>
                            <div className="efe-hero-live-copy">
                                <span className="efe-hero-live-kicker"><b>SELECCIÓN KIMORA</b><i aria-hidden="true" /></span>
                                <h2>{banner.product ? <>Potencia para<br /><em>hacer más.</em></> : <>Construye.<br /><em>Repara. Avanza.</em></>}</h2>
                                {banner.product ? <><p className="efe-hero-live-product">{banner.product.nombre}</p><div className="efe-hero-live-price"><strong>S/ {Number(banner.product.precio_actual).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>{Number(banner.product.precio_anterior) > Number(banner.product.precio_actual) && <del>S/ {Number(banner.product.precio_anterior).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</del>}{banner.product.descuento > 0 && <span className="efe-hero-live-discount">-{banner.product.descuento}%</span>}</div></> : <p className="efe-hero-live-product">Herramientas y maquinaria profesional para cada proyecto.</p>}
                                <span className="efe-hero-live-action">{banner.product ? 'Ver producto' : 'Explorar catálogo'} <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
                                <span className="efe-hero-live-note"><i aria-hidden="true" /> Asesoría técnica disponible</span>
                            </div>
                            {banner.product && <div className="efe-hero-live-image"><img {...productImageProps(banner.product.imagen, 640, '40vw')} alt="" loading={index === 0 ? 'eager' : 'lazy'} onError={imageFallback} /></div>}
                        </Link>
                    ) : (
                        <picture>
                            {banner.imagen_mobile_url && (
                                <source media="(max-width: 767px)" srcSet={optimizedAsset(banner.imagen_mobile_url)} />
                            )}
                            <img
                                src={optimizedAsset(banner.imagen_url || banner.image)}
                                onError={(event) => {
                                    event.currentTarget.parentElement?.querySelectorAll('source').forEach(source => source.removeAttribute('srcset'));
                                    imageFallback(event);
                                }}
                                alt={banner.titulo || 'Equipos y herramientas KIMORA'}
                                width="2367"
                                height="728"
                                loading={index === 0 ? 'eager' : 'lazy'}
                                decoding="async"
                                fetchPriority={index === 0 ? 'high' : 'auto'}
                                draggable="false"
                            />
                        </picture>
                    );

                    return (
                        <div
                            key={banner.id || index}
                            className="efe-hero-slide"
                            inert={index !== current}
                            aria-hidden={index !== current}
                        >
                            {banner.product || banner.generic ? image : !hasLink ? (
                                image
                            ) : isExternal ? (
                                <a href={url} target="_blank" rel="noopener noreferrer">
                                    {image}
                                </a>
                            ) : (
                                <Link href={url}>{image}</Link>
                            )}
                        </div>
                    );
                })}
            </div>

            {count > 1 && (
                <>
                    <button
                        type="button"
                        className="efe-hero-arrow efe-hero-arrow--prev"
                        onClick={() => go(-1)}
                        aria-label="Promoción anterior"
                    >
                        <ChevronLeft size={18} strokeWidth={1.85} />
                    </button>
                    <button
                        type="button"
                        className="efe-hero-arrow efe-hero-arrow--next"
                        onClick={() => go(1)}
                        aria-label="Promoción siguiente"
                    >
                        <ChevronRight size={18} strokeWidth={1.85} />
                    </button>
                    <div className="efe-hero-controls-bar">
                        <span className="efe-hero-count" aria-live="polite">
                            {String(current + 1).padStart(2, '0')} <span>/ {String(count).padStart(2, '0')}</span>
                        </span>
                        <div className="efe-hero-dots">
                            {banners.map((_, index) => (
                                <button
                                    type="button"
                                    key={index}
                                    className={`efe-hero-dot ${index === current ? 'is-active' : ''}`}
                                    onClick={() => setCurrent(index)}
                                    aria-label={`Ver promoción ${index + 1}`}
                                    aria-current={index === current ? 'true' : undefined}
                                />
                            ))}
                        </div>
                        <button
                            type="button"
                            className="hero-autoplay-toggle"
                            onClick={() => setPaused((value) => !value)}
                            aria-label={paused ? 'Reanudar carrusel' : 'Pausar carrusel'}
                        >
                            {paused ? <Play size={12} strokeWidth={2} /> : <Pause size={12} strokeWidth={2} />}
                        </button>
                    </div>
                </>
            )}
        </section>
    );
}

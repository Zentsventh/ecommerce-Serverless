import { optimizedAsset } from '../../utils/productImages';
import '../../../css/home/brand-stories.css';
import React, { useRef, useState } from 'react';
import { router } from '@inertiajs/react';

function BrandPlateItem({ marca, isSelected, onClick }) {
    const [imgFailed, setImgFailed] = useState(false);
    const imgSrc = marca.logo_url || null;

    return (
        <button
            type="button"
            className={`efe-brand-plate ${isSelected ? 'is-selected' : ''}`}
            onClick={onClick}
            title={`Filtrar por ${marca.nombre}`}
            aria-pressed={isSelected}
        >
            {imgSrc && !imgFailed ? (
                <img
                    src={optimizedAsset(imgSrc)}
                    decoding="async"
                    alt={marca.nombre}
                    className="efe-brand-plate-logo"
                    loading="lazy"
                    onError={() => setImgFailed(true)}
                />
            ) : (
                <span className="efe-brand-plate-wordmark">{marca.nombre}</span>
            )}
        </button>
    );
}

export default function BrandStories({ marcas = [], currentMarca = '' }) {
    const scrollRef = useRef(null);

    if (!marcas || marcas.length === 0) return null;

    const scroll = (direction) => {
        if (scrollRef.current) {
            scrollRef.current.scrollBy({
                left: direction === 'left' ? -300 : 300,
                behavior: 'smooth',
            });
        }
    };

    const handleMarcaClick = (nombreMarca) => {
        const newMarca =
            currentMarca.toLowerCase() === nombreMarca.toLowerCase() ? '' : nombreMarca;
        const currentUrl = new URL(window.location.href);
        if (newMarca) {
            currentUrl.searchParams.set('marca', newMarca);
        } else {
            currentUrl.searchParams.delete('marca');
        }
        router.visit(currentUrl.pathname + currentUrl.search, {
            preserveScroll: true,
            preserveState: true,
        });
    };

    return (
        <section className="efe-brand-stories-section" aria-label="Filtrar por marca">
            <div className="efe-brand-stories-header">
                <h3 className="efe-brand-stories-title">Marcas disponibles</h3>
                {currentMarca && (
                    <button
                        type="button"
                        className="efe-brand-clear-btn"
                        onClick={() => handleMarcaClick(currentMarca)}
                    >
                        Ver todas las marcas
                    </button>
                )}
            </div>

            <div className="efe-brand-stories-carousel-container">
                <button
                    type="button"
                    className="efe-carousel-btn efe-carousel-left"
                    onClick={() => scroll('left')}
                    aria-label="Marcas anteriores"
                >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6" />
                    </svg>
                </button>

                <div className="efe-brand-stories-wrapper" ref={scrollRef}>
                    {marcas.map((marca, idx) => {
                        const isSelected =
                            currentMarca.toLowerCase() === marca.nombre.toLowerCase();
                        return (
                            <BrandPlateItem
                                key={marca.id || marca.nombre || idx}
                                marca={marca}
                                isSelected={isSelected}
                                onClick={() => handleMarcaClick(marca.nombre)}
                            />
                        );
                    })}
                </div>

                <button
                    type="button"
                    className="efe-carousel-btn efe-carousel-right"
                    onClick={() => scroll('right')}
                    aria-label="Marcas siguientes"
                >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="9 18 15 12 9 6" />
                    </svg>
                </button>
            </div>
        </section>
    );
}

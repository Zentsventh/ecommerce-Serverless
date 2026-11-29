import React from 'react';
import { Link } from '@inertiajs/react';
import '../../../css/home/favorite-categories.css';

export default function FavoriteCategories({ categories = [], onSelect }) {
    if (!categories || categories.length === 0) return null;

    return (
        <section className="favorite-categories-section">
            <h2 className="section-title">Las categorías <strong>favoritas</strong></h2>
            <div className="favorite-categories-grid">
                {categories.map((cat) => {
                    const imgSrc = cat.image || cat.imagen || cat.productos?.[0]?.imagen || '/images/logo-kimura.png';
                    const targetHref = `/catalogo?categoria_id=${cat.id}`;

                    if (onSelect) {
                        return (
                            <button type="button" onClick={() => onSelect(cat)} key={cat.id} className="favorite-category-card kimora-favorite-category">
                                <img src={imgSrc} alt={cat.nombre} className="favorite-category-image" loading="lazy" />
                                <span>{cat.nombre}</span>
                            </button>
                        );
                    }

                    return (
                        <Link href={targetHref} key={cat.id} className="favorite-category-card kimora-favorite-category" style={{ textDecoration: 'none' }}>
                            <img src={imgSrc} alt={cat.nombre} className="favorite-category-image" loading="lazy" />
                            <span>{cat.nombre}</span>
                        </Link>
                    );
                })}
            </div>
        </section>
    );
}

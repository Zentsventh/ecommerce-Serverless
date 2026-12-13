import { Link } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import { imageFallback, productImageProps } from '../../utils/productImages';
import '../../../css/home/favorite-categories.css';

export default function FavoriteCategories({ categories = [], onSelect }) {
    const featured = categories.filter(category => category?.id && category?.nombre).slice(0, 6);
    if (!featured.length) return null;

    return (
        <section className="favorite-categories-section" aria-labelledby="favorite-categories-title">
            <div className="favorite-categories-inner">
                <div className="favorite-categories-heading">
                    <div>
                        <span className="favorite-categories-kicker">EXPLORA KIMORA</span>
                        <h2 id="favorite-categories-title">Las categorías <strong>favoritas</strong></h2>
                    </div>
                    <Link href="/catalogo" className="favorite-categories-all">Ver todo el catálogo <ArrowUpRight size={17} aria-hidden="true" /></Link>
                </div>
                <div className="favorite-categories-grid">
                    {featured.map(category => {
                        const image = category.image || category.imagen || category.productos?.[0]?.imagen;
                        const content = <>
                            <span className="favorite-category-label">{category.nombre}<ArrowUpRight size={16} aria-hidden="true" /></span>
                            <span className="favorite-category-image-wrap">
                                {image && <img {...productImageProps(image, 360, '200px')} alt="" loading="lazy" onError={imageFallback} />}
                            </span>
                        </>;
                        return onSelect
                            ? <button type="button" onClick={() => onSelect(category)} key={category.id} className="favorite-category-card">{content}</button>
                            : <Link href={`/catalogo?categoria_id=${category.id}`} key={category.id} className="favorite-category-card">{content}</Link>;
                    })}
                </div>
            </div>
        </section>
    );
}

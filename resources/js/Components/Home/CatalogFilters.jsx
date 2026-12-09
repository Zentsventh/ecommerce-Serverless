import { optimizedAsset, imageFallback } from '../../utils/productImages';
import { useEffect, useId, useMemo, useState } from 'react';
import { Link } from '@inertiajs/react';
import { ChevronDown, ChevronRight, Layers, PackageCheck, Search, SlidersHorizontal, Tag, Wallet, X } from 'lucide-react';
import useStoreDialog from '../../Hooks/useStoreDialog';
import { normalizeLabel as normalize, filterCategoryTree } from '../../utils/categoryNavigation';
import '../../../css/home/catalog-filters.css';

const isSelected = (category, id, name) => id ? String(category.id) === String(id) : category.nombre === name;
const containsSelected = (category, id, name) => isSelected(category, id, name) || category.subcategorias?.some(child => containsSelected(child, id, name));
const priceRanges = [
    { label: 'Hasta S/ 100', min: '', max: '100' },
    { label: 'S/ 100 a S/ 500', min: '100', max: '500' },
    { label: 'S/ 500 a S/ 1,000', min: '500', max: '1000' },
    { label: 'Desde S/ 1,000', min: '1000', max: '' },
];

export function CategoryBranch({ category, selectedId, selectedName, searching, onNavigate }) {
    const children = category.subcategorias || [];
    const selected = isSelected(category, selectedId, selectedName);
    const inPath = containsSelected(category, selectedId, selectedName);
    const [expanded, setExpanded] = useState(Boolean(inPath));
    const childrenId = useId();
    useEffect(() => setExpanded(Boolean(inPath)), [inPath, selectedId, selectedName]);
    const open = searching || expanded;
    return <li className={`store-category-branch${selected ? ' is-selected' : ''}${inPath ? ' is-in-path' : ''}`}>
        <div className="store-category-row">
            <Link href={`/catalogo?categoria_id=${category.id}`} prefetch="hover" cacheFor="10s"
                aria-current={selected ? 'page' : undefined} onClick={onNavigate}>{category.nombre}</Link>
            {children.length > 0 && <button type="button" onClick={() => setExpanded(!expanded)}
                disabled={searching} aria-expanded={open} aria-controls={childrenId}
                aria-label={`${open ? 'Contraer' : 'Mostrar'} subcategorías de ${category.nombre}`}>
                <ChevronRight size={16} className={open ? 'is-expanded' : ''} />
            </button>}
        </div>
        {children.length > 0 && open && <ul id={childrenId} className="store-category-children">
            {children.map(child => <CategoryBranch key={child.id} category={child} selectedId={selectedId}
                selectedName={selectedName} searching={searching} onNavigate={onNavigate} />)}
        </ul>}
    </li>;
}

function FilterSection({ title, icon: Icon, children }) {
    return <details className="store-filter-section" open>
        <summary><span><Icon size={17} aria-hidden="true" />{title}</span><ChevronDown size={16} aria-hidden="true" /></summary>
        <div className="store-filter-section-content">{children}</div>
    </details>;
}

export default function CatalogFilters({ categorias, marcas, selectedId, selectedName, marca, setMarca,
    precioMin, setPrecioMin, precioMax, setPrecioMax, disponibles, setDisponibles, onApply, onInstantFilter, onClear, pending, mobile, open, onClose,
    totalCount, banners = [], error, invalid = false, technicalOptions = {}, technical = {}, setTechnical }) {
    const [categorySearch, setCategorySearch] = useState('');
    const [brandSearch, setBrandSearch] = useState('');
    const prefix = useId();
    const panel = useStoreDialog(mobile && open, onClose);
    const filteredCategories = useMemo(() => filterCategoryTree(categorias, categorySearch), [categorias, categorySearch]);
    const filteredBrands = useMemo(() => marcas.filter(brand => normalize(brand.nombre).includes(normalize(brandSearch))), [marcas, brandSearch]);
    const activeCount = Number(Boolean(marca)) + Number(precioMin !== '' && precioMin != null) + Number(precioMax !== '' && precioMax != null) + Number(Boolean(disponibles))
        + ['potencia', 'voltaje', 'uso'].filter(key => Boolean(technical[key])).length;
    const technicalGroups = [
        ['potencia', 'Potencia'], ['voltaje', 'Voltaje'], ['uso', 'Tipo de uso'],
    ].filter(([key]) => Array.isArray(technicalOptions[key]) && technicalOptions[key].length > 0);
    const navigate = () => { if (mobile) onClose(); };
    if (mobile && !open) return null;

    return <>
        {mobile && <div className="store-filter-overlay" onClick={onClose} aria-hidden="true" />}
        <aside ref={panel} tabIndex={-1} className={`catalogo-sidebar store-filter-sidebar${mobile ? ' is-mobile' : ''}`}
            role={mobile ? 'dialog' : undefined} aria-modal={mobile ? true : undefined} aria-labelledby={`${prefix}-title`}>
            <form className="store-filter-panel" onSubmit={event => { event.preventDefault(); if (!pending && !invalid) onApply(); }}>
                <header className="store-filter-header">
                    <div className="store-filter-heading"><span className="store-filter-heading-icon"><SlidersHorizontal size={18} /></span>
                        <div><h2 id={`${prefix}-title`}>Filtrar productos</h2><p>Encuentra lo que necesitas</p></div></div>
                    {mobile && <button type="button" className="store-filter-close" onClick={onClose} aria-label="Cerrar filtros"><X size={21} /></button>}
                </header>
                <div className="store-filter-content">
                    <FilterSection title="Disponibilidad" icon={PackageCheck}>
                        <label className="store-filter-brand"><input type="checkbox" checked={disponibles} onChange={event => { const val = event.target.checked; setDisponibles(val); onInstantFilter?.({ disponibles: val }); }} disabled={pending} /><span>Solo con stock disponible</span></label>
                    </FilterSection>
                    <FilterSection title="Categorías" icon={Layers}>
                        <label className="store-filter-search"><Search size={16} aria-hidden="true" /><input type="search"
                            value={categorySearch} onChange={event => setCategorySearch(event.target.value)} placeholder="Buscar categoría" aria-label="Buscar categoría" /></label>
                        <nav aria-label="Categorías del catálogo" className="store-filter-category-list">
                            <Link href="/catalogo" className={`store-filter-all${!selectedId && !selectedName ? ' is-selected' : ''}`}
                                aria-current={!selectedId && !selectedName ? 'page' : undefined} onClick={navigate}>Todos los productos</Link>
                            <ul className="store-category-tree">{filteredCategories.map(category => <CategoryBranch key={category.id}
                                category={category} selectedId={selectedId} selectedName={selectedName} searching={Boolean(categorySearch.trim())} onNavigate={navigate} />)}</ul>
                            {!filteredCategories.length && <p className="store-filter-empty" role="status">No encontramos esa categoría.</p>}
                        </nav>
                    </FilterSection>
                    <FilterSection title="Marcas" icon={Tag}>
                        <label className="store-filter-search"><Search size={16} aria-hidden="true" /><input type="search"
                            value={brandSearch} onChange={event => setBrandSearch(event.target.value)} placeholder="Buscar marca" aria-label="Buscar marca" /></label>
                        <fieldset className="store-filter-brands" disabled={pending}><legend className="store-filter-sr-only">Elige una marca</legend>
                            {[{ nombre: '', count: null }, ...filteredBrands].map(brand => <label key={brand.nombre} className={`store-filter-brand${marca === brand.nombre ? ' is-selected' : ''}`}>
                                <input type="radio" name="marca" value={brand.nombre} checked={marca === brand.nombre} onChange={() => { setMarca(brand.nombre); onInstantFilter?.({ marca: brand.nombre }); }} />
                                <span>{brand.nombre || 'Todas las marcas'}</span>{brand.count != null && <small>{brand.count}</small>}
                            </label>)}
                            {!filteredBrands.length && <p className="store-filter-empty" role="status">No encontramos esa marca.</p>}
                        </fieldset>
                    </FilterSection>
                    {technicalGroups.length > 0 && <FilterSection title="Especificaciones técnicas" icon={SlidersHorizontal}>
                        <p className="store-filter-hint">Valores registrados en los productos de esta selección.</p>
                        {technicalGroups.map(([key, label]) => <div className="store-filter-technical" key={key}>
                            <label htmlFor={`${prefix}-${key}`}>{label}</label>
                            <select id={`${prefix}-${key}`} value={technical[key] || ''} disabled={pending}
                                onChange={event => { const val = event.target.value; const nextTech = { ...technical, [key]: val }; setTechnical(nextTech); onInstantFilter?.({ technical: nextTech }); }}>
                                <option value="">Cualquiera</option>
                                {technicalOptions[key].map(option => <option key={option.value} value={option.value}>
                                    {option.value} ({option.count})
                                </option>)}
                            </select>
                        </div>)}
                    </FilterSection>}
                    <FilterSection title="Precio" icon={Wallet}>
                        <p className="store-filter-hint">Define tu presupuesto en soles</p>
                        <div className="store-filter-price-ranges" aria-label="Rangos de precio sugeridos">
                            {priceRanges.map(range => <button key={range.label} type="button"
                                aria-pressed={String(precioMin) === range.min && String(precioMax) === range.max}
                                onClick={() => { setPrecioMin(range.min); setPrecioMax(range.max); onInstantFilter?.({ precioMin: range.min, precioMax: range.max }); }} disabled={pending}>
                                {range.label}
                            </button>)}
                        </div>
                        <div className="store-filter-price-grid">{[
                            ['min', 'Desde', precioMin, setPrecioMin], ['max', 'Hasta', precioMax, setPrecioMax],
                        ].map(([key, label, value, setValue]) => <div key={key}><label htmlFor={`${prefix}-${key}`}>{label}</label>
                            <div className="store-filter-price-input"><span aria-hidden="true">S/</span><input id={`${prefix}-${key}`} type="number" min="0" step="0.01"
                                inputMode="decimal" placeholder={key === 'min' ? '0' : 'Sin límite'} value={value} disabled={pending} aria-invalid={invalid || undefined} onChange={event => setValue(event.target.value)} /></div>
                        </div>)}</div>
                    </FilterSection>
                </div>
                <footer className="store-filter-footer">{error && <p role="alert" className="store-filter-error">{error}</p>}<p aria-live="polite">{activeCount ? `${activeCount} ${activeCount === 1 ? 'ajuste seleccionado' : 'ajustes seleccionados'}` : `${new Intl.NumberFormat('es-PE').format(totalCount)} productos para explorar`}</p>
                    <div><button type="button" className="store-filter-reset" onClick={onClear} disabled={pending}>Restablecer</button>
                        <button type="submit" className="store-filter-apply" disabled={pending || invalid}>{pending ? 'Actualizando…' : 'Ver resultados'}</button></div>
                </footer>
            </form>
            {!mobile && banners.length > 0 && <div className="store-filter-banners">{banners.map(banner => <div key={banner.id}>
                {banner.enlace_url ? <a href={banner.enlace_url} target="_blank" rel="noreferrer"><img src={optimizedAsset(banner.imagen_url)} alt={banner.titulo || 'Promoción'} loading="lazy" decoding="async" onError={imageFallback} /></a>
                    : <img src={optimizedAsset(banner.imagen_url)} alt={banner.titulo || 'Promoción'} loading="lazy" decoding="async" onError={imageFallback} />}
            </div>)}</div>}
        </aside>
    </>;
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import axios from 'axios';
import { useConfirm } from '@/Contexts/ConfirmContext';
import { canAccess } from '../../../Components/Admin/navigation';
import useDialog from '../../../Components/Admin/useDialog';
import { descriptionToPlainText } from '../../../Components/ProductDescription';
import { productImageProps } from '../../../utils/productImages';
import {
    ArrowLeft,
    ChevronDown,
    ClipboardList,
    DollarSign,
    Image as ImageIcon,
    Layers,
    Package,
    Plus,
    Save,
    Tag,
    Trash2,
    Truck,
    Upload,
    X,
} from 'lucide-react';
import '../../../../css/admin/product-form.css';

const MAX_PRODUCT_IMAGES = 12;

function imagePreviewUrl(path) {
    if (!path || typeof path !== 'string') return '';
    if (/^https?:\/\//i.test(path) || path.startsWith('/')) return path;
    if (path.startsWith('storage/')) return `/${path}`;
    return `/storage/${path}`;
}

function ProductImagePreview({ value, index }) {
    const isFile = typeof File !== 'undefined' && value instanceof File;
    const objectUrl = useMemo(() => (isFile ? URL.createObjectURL(value) : ''), [isFile, value]);
    const src = isFile ? objectUrl : imagePreviewUrl(value);
    const [failed, setFailed] = useState(false);

    useEffect(
        () => () => {
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        },
        [objectUrl]
    );
    useEffect(() => setFailed(false), [src]);

    return (
        <div
            style={{
                height: 124,
                borderRadius: 9,
                background: '#ffffff',
                border: '1px solid var(--mac-border)',
                display: 'grid',
                placeItems: 'center',
                padding: 8,
                overflow: 'hidden',
            }}
        >
            {src && !failed ? (
                <img
                    {...productImageProps(src, 320, '175px')}
                    alt={`Vista previa de imagen ${index + 1}`}
                    onError={() => setFailed(true)}
                    style={{ maxWidth: '100%', maxHeight: 106, objectFit: 'contain' }}
                />
            ) : (
                <div style={{ textAlign: 'center', color: '#94a3b8', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <ImageIcon size={22} strokeWidth={1.5} />
                    <span style={{ fontSize: 11 }}>
                        {value ? 'Vista previa no disponible' : 'Sin imagen'}
                    </span>
                </div>
            )}
        </div>
    );
}

export default function Form({ producto, marcas, categorias }) {
    const confirmDialog = useConfirm();
    const user = usePage().props.auth?.user;
    const canCreateCategory = canAccess(user, 'gestionar_categorias');
    const canCreateBrand =
        canAccess(user, 'crear_producto') ||
        canAccess(user, 'editar_producto') ||
        canCreateCategory;

    const isEditing = !!producto;

    const precioActual = producto?.variantes?.[0]?.precio || '';
    const stockActual = producto?.variantes?.[0]?.stock ?? 0;
    const pesoActual = producto?.variantes?.[0]?.peso ?? 1.0;

    const defaultImages =
        producto?.imagenes?.map((image) => image.storage_path || image.url) || [];
    while (defaultImages.length < 3) defaultImages.push('');

    const { data, setData, post, processing, errors, transform, setError, clearErrors } = useForm({
        nombre: producto?.nombre || '',
        marca_id: producto?.marca_id || '',
        sku_base: producto?.sku_base || '',
        descripcion: descriptionToPlainText(producto?.descripcion || ''),
        garantias: producto?.garantias || '',
        activo: producto?.activo ?? true,
        precio: precioActual,
        precio_compra: producto?.variantes?.[0]?.precio_compra ?? '',
        peso_kg: pesoActual,
        shipping_length_cm: producto?.variantes?.[0]?.shipping_length_cm || '',
        shipping_width_cm: producto?.variantes?.[0]?.shipping_width_cm || '',
        shipping_height_cm: producto?.variantes?.[0]?.shipping_height_cm || '',
        retiro_tienda: producto ? Boolean(producto.retiro_tienda) : true,
        envio_domicilio: producto ? Boolean(producto.envio_domicilio) : true,
        stock: stockActual,
        categorias: producto?.categorias?.map((c) => c.id) || [],
        imagenes: defaultImages,
        especificaciones:
            producto?.producto_especificaciones?.map((pe) => ({
                nombre: pe.clave || '',
                valor: pe.valor,
            })) || [],
    });

    const [localCategorias, setLocalCategorias] = useState(categorias || []);
    const [localMarcas, setLocalMarcas] = useState(marcas || []);
    const [selectedMainCategory, setSelectedMainCategory] = useState(() => {
        const mainCat = (producto?.categorias || []).find((c) => !c.categoria_padre_id);
        return mainCat ? String(mainCat.id) : '';
    });

    // Modal: Nueva Categoría
    const [showCatModal, setShowCatModal] = useState(false);
    const [newCatNombre, setNewCatNombre] = useState('');
    const [newCatPadreId, setNewCatPadreId] = useState('');
    const [isSavingCat, setIsSavingCat] = useState(false);
    const [categoryError, setCategoryError] = useState('');
    const categoryDialog = useRef(null);
    const closeCategory = useCallback(() => setShowCatModal(false), []);
    useDialog(showCatModal, categoryDialog, closeCategory);

    // Modal: Nueva Marca
    const [showBrandModal, setShowBrandModal] = useState(false);
    const [newBrandNombre, setNewBrandNombre] = useState('');
    const [isSavingBrand, setIsSavingBrand] = useState(false);
    const [brandError, setBrandError] = useState('');
    const brandDialog = useRef(null);
    const closeBrand = useCallback(() => setShowBrandModal(false), []);
    useDialog(showBrandModal, brandDialog, closeBrand);

    transform((formData) => ({
        ...formData,
        _method: isEditing ? 'put' : 'post',
        imagenes: formData.imagenes
            ? formData.imagenes.filter((img) => img !== null && img !== '')
            : [],
    }));

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (
            !(await confirmDialog(
                isEditing
                    ? '¿Confirmas la actualización de los datos de este producto?'
                    : '¿Deseas registrar este nuevo producto en el catálogo?',
                {
                    title: isEditing ? 'Actualizar producto' : 'Crear producto',
                    confirmText: 'Guardar',
                }
            ))
        ) {
            return;
        }

        if (isEditing) {
            post(`/admin/products/${producto.id}`, {
                preserveScroll: true,
                forceFormData: true,
            });
        } else {
            post('/admin/products', {
                preserveScroll: true,
                forceFormData: true,
            });
        }
    };

    const handleImageChange = (index, value) => {
        if (value instanceof File && (!['image/jpeg', 'image/png', 'image/webp'].includes(value.type) || value.size > 5 * 1024 * 1024)) {
            setError(`imagenes.${index}`, 'Selecciona JPG, PNG o WebP de hasta 5 MB.');
            return;
        }
        clearErrors(`imagenes.${index}`, 'imagenes');
        const next = [...data.imagenes];
        next[index] = value;
        setData('imagenes', next);
    };

    const handleCategoryToggle = (catId) => {
        const has = data.categorias.includes(catId);
        if (has) {
            setData(
                'categorias',
                data.categorias.filter((id) => id !== catId)
            );
        } else {
            setData('categorias', [...data.categorias, catId]);
        }
    };

    const handleSaveNewCategory = async (e) => {
        e.preventDefault();
        if (isSavingCat) return;
        setIsSavingCat(true);
        setCategoryError('');
        try {
            const res = await axios.post('/admin/categorias/api', {
                nombre: newCatNombre,
                categoria_padre_id: newCatPadreId || null,
            });
            if (res.data.success) {
                const created = res.data.categoria;
                setLocalCategorias((prev) => [...prev, created]);
                setShowCatModal(false);
                setNewCatNombre('');
                setNewCatPadreId('');
                if (!created.categoria_padre_id) {
                    setSelectedMainCategory(String(created.id));
                }
                setData('categorias', [...data.categorias, created.id]);
            }
        } catch (error) {
            setCategoryError(
                Object.values(error.response?.data?.errors || {})
                    .flat()
                    .join(' ') ||
                    error.response?.data?.message ||
                    'No se pudo crear la categoría.'
            );
        } finally {
            setIsSavingCat(false);
        }
    };

    const handleSaveNewBrand = async (e) => {
        e.preventDefault();
        if (isSavingBrand) return;
        setIsSavingBrand(true);
        setBrandError('');
        try {
            const res = await axios.post('/admin/marcas/api', {
                nombre: newBrandNombre,
            });
            if (res.data.success && res.data.marca) {
                const created = res.data.marca;
                setLocalMarcas((prev) =>
                    [...prev, created].sort((a, b) => a.nombre.localeCompare(b.nombre))
                );
                setData('marca_id', created.id);
                setShowBrandModal(false);
                setNewBrandNombre('');
            }
        } catch (error) {
            setBrandError(
                Object.values(error.response?.data?.errors || {})
                    .flat()
                    .join(' ') ||
                    error.response?.data?.message ||
                    'No se pudo registrar la marca.'
            );
        } finally {
            setIsSavingBrand(false);
        }
    };

    const addEspecificacion = () => {
        setData('especificaciones', [...data.especificaciones, { nombre: '', valor: '' }]);
    };

    const updateEspecificacion = (index, field, val) => {
        const next = [...data.especificaciones];
        next[index][field] = val;
        setData('especificaciones', next);
    };

    const removeEspecificacion = (index) => {
        const next = [...data.especificaciones];
        next.splice(index, 1);
        setData('especificaciones', next);
    };

    return (
        <AdminLayout title={isEditing ? 'Editar producto' : 'Nuevo producto'}>
            <Head title={isEditing ? 'Editar Producto' : 'Nuevo Producto'} />

            <form onSubmit={handleSubmit} className="mac-products">
                {/* Header */}
                <header className="mac-page-header">
                    <div className="mac-page-heading-stack">
                        <div className="mac-page-title-group">
                            <h1 className="mac-page-title">
                                {isEditing ? 'Editar Producto' : 'Nuevo Producto'}
                            </h1>
                            {isEditing && producto?.sku_base && (
                                <span className="mac-count-badge" style={{ fontFamily: 'var(--mac-mono)' }}>
                                    {producto.sku_base}
                                </span>
                            )}
                        </div>
                        <p className="mac-page-subtitle">
                            Configura información comercial, precios, galería multimedia, ficha técnica y logística
                        </p>
                    </div>

                    <div className="mac-toolbar-actions">
                        <Link href="/admin/products" className="mac-btn">
                            <ArrowLeft size={14.5} />
                            <span>Volver</span>
                        </Link>
                        <button type="submit" disabled={processing} className="mac-btn mac-btn--primary">
                            <Save size={14.5} />
                            <span>
                                {processing
                                    ? 'Guardando…'
                                    : isEditing
                                      ? 'Actualizar producto'
                                      : 'Guardar producto'}
                            </span>
                        </button>
                    </div>
                </header>

                {/* Two-Column Studio Layout */}
                <div className="mac-bento-main" style={{ alignItems: 'start' }}>
                    {/* Left Column: Core Details, Media & Specs */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
                        {/* Basic Info */}
                        <section className="mac-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div className="mac-card-head" style={{ marginBottom: 0 }}>
                                <div>
                                    <h2 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <Package size={15.5} style={{ color: 'var(--mac-accent)' }} />
                                        Información principal
                                    </h2>
                                </div>
                            </div>

                            <div className="mac-form-grid">
                                <label className="mac-field" style={{ gridColumn: '1 / -1' }}>
                                    <span className="mac-label">Nombre comercial del producto *</span>
                                    <input
                                        type="text"
                                        value={data.nombre}
                                        onChange={(e) => setData('nombre', e.target.value)}
                                        placeholder="Ej. Taladro percutor industrial 850 W"
                                        className="mac-input"
                                        required
                                    />
                                    {errors.nombre && <span className="mac-field-error">{errors.nombre}</span>}
                                </label>

                                <label className="mac-field">
                                    <span className="mac-label">Código SKU Base</span>
                                    <input
                                        type="text"
                                        value={data.sku_base}
                                        onChange={(e) => setData('sku_base', e.target.value)}
                                        placeholder="Autogenerado si se deja vacío"
                                        className="mac-input"
                                        style={{ fontFamily: 'var(--mac-mono)' }}
                                    />
                                    {errors.sku_base && <span className="mac-field-error">{errors.sku_base}</span>}
                                </label>

                                <div className="mac-field">
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <span className="mac-label">Marca *</span>
                                        {canCreateBrand && (
                                            <button
                                                type="button"
                                                onClick={() => setShowBrandModal(true)}
                                                style={{
                                                    border: 0,
                                                    background: 'transparent',
                                                    color: 'var(--mac-accent)',
                                                    fontSize: 11.5,
                                                    fontWeight: 600,
                                                    cursor: 'pointer',
                                                    padding: 0,
                                                }}
                                            >
                                                + Nueva marca
                                            </button>
                                        )}
                                    </div>
                                    <div className="mac-select-wrap" style={{ width: '100%' }}>
                                        <select
                                            value={data.marca_id}
                                            onChange={(e) => setData('marca_id', e.target.value)}
                                            className="mac-select"
                                            style={{ height: 36 }}
                                            required
                                        >
                                            <option value="">Seleccionar marca…</option>
                                            {localMarcas.map((m) => (
                                                <option key={m.id} value={m.id}>
                                                    {m.nombre}
                                                </option>
                                            ))}
                                        </select>
                                        <span className="mac-select-chevron">
                                            <ChevronDown size={13.5} />
                                        </span>
                                    </div>
                                    {errors.marca_id && <span className="mac-field-error">{errors.marca_id}</span>}
                                </div>
                            </div>

                            <label className="mac-field">
                                <span className="mac-label">Descripción comercial</span>
                                <textarea
                                    rows={4}
                                    value={data.descripcion}
                                    onChange={(e) => setData('descripcion', e.target.value)}
                                    placeholder={'Describe características, usos y accesorios incluidos.\n• Viñetas y párrafos se formatean automáticamente en tienda.'}
                                    className="mac-textarea"
                                />
                                {errors.descripcion && <span className="mac-field-error">{errors.descripcion}</span>}
                            </label>

                            <label className="mac-field">
                                <span className="mac-label">Garantía, cambios y devoluciones</span>
                                <textarea
                                    rows={3}
                                    value={data.garantias}
                                    onChange={(e) => setData('garantias', e.target.value)}
                                    placeholder="Condiciones de garantía oficial o cambios aplicables…"
                                    className="mac-textarea"
                                />
                            </label>
                        </section>

                        {/* Gallery */}
                        <section className="mac-card">
                            <div className="mac-card-head">
                                <div>
                                    <h2 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <ImageIcon size={15.5} style={{ color: 'var(--mac-accent)' }} />
                                        Galería de imágenes
                                    </h2>
                                    <p className="mac-card-subtitle">
                                        La primera imagen actúa como portada principal en tienda y POS (máx. {MAX_PRODUCT_IMAGES}).
                                        {' '}JPG, PNG o WebP: hasta 5 MB y 16 megapíxeles por imagen.
                                    </p>
                                </div>
                                {data.imagenes.length < MAX_PRODUCT_IMAGES && (
                                    <button
                                        type="button"
                                        className="mac-btn"
                                        style={{ height: 30, fontSize: 12 }}
                                        onClick={() => setData('imagenes', [...data.imagenes, ''])}
                                    >
                                        <Plus size={13.5} />
                                        <span>Añadir espacio</span>
                                    </button>
                                )}
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 12 }}>
                                {data.imagenes.map((image, index) => (
                                    <div
                                        key={index}
                                        className="mac-kv"
                                        style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 10 }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                            <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--mac-text-secondary)' }}>
                                                {index === 0 ? 'Portada principal' : `Imagen ${index + 1}`}
                                            </span>
                                            {image && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleImageChange(index, '')}
                                                    style={{
                                                        border: 0,
                                                        background: 'transparent',
                                                        color: 'var(--mac-danger)',
                                                        fontSize: 11,
                                                        fontWeight: 600,
                                                        cursor: 'pointer',
                                                    }}
                                                >
                                                    Quitar
                                                </button>
                                            )}
                                        </div>

                                        <ProductImagePreview value={image} index={index} />

                                        <label
                                            htmlFor={`product-image-${index}`}
                                            className="mac-btn"
                                            style={{ height: 29, fontSize: 11.5, width: '100%' }}
                                        >
                                            <Upload size={13} />
                                            <span>{image ? 'Reemplazar archivo' : 'Subir imagen'}</span>
                                        </label>
                                        <input
                                            id={`product-image-${index}`}
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            onChange={(e) => handleImageChange(index, e.target.files?.[0] || '')}
                                            style={{ display: 'none' }}
                                        />
                                    </div>
                                ))}
                            </div>

                            {Object.entries(errors)
                                .filter(([key]) => /^imagenes(?:\.\d+)?$/.test(key))
                                .map(([key, message]) => (
                                    <div className="mac-field-error" role="alert" key={key} style={{ marginTop: 8 }}>
                                        {message}
                                    </div>
                                ))}
                        </section>

                        {/* Technical Specs */}
                        <section className="mac-card">
                            <div className="mac-card-head">
                                <div>
                                    <h2 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                        <ClipboardList size={15.5} style={{ color: 'var(--mac-accent)' }} />
                                        Ficha técnica
                                    </h2>
                                    <p className="mac-card-subtitle">
                                        Atributos estructurados visibles en la pestaña técnica del producto.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    className="mac-btn"
                                    style={{ height: 30, fontSize: 12 }}
                                    onClick={addEspecificacion}
                                >
                                    <Plus size={13.5} />
                                    <span>Agregar atributo</span>
                                </button>
                            </div>

                            {data.especificaciones.length === 0 ? (
                                <div className="mac-kv" style={{ textAlign: 'center', padding: '18px 12px', color: 'var(--mac-text-tertiary)', fontSize: 12.5 }}>
                                    Sin especificaciones técnicas registradas.
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                    {data.especificaciones.map((spec, index) => (
                                        <div key={index} style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr auto', gap: 8, alignItems: 'center' }}>
                                            <input
                                                type="text"
                                                aria-label={`Característica ${index + 1}`}
                                                placeholder="Ej. Potencia"
                                                value={spec.nombre}
                                                onChange={(e) => updateEspecificacion(index, 'nombre', e.target.value)}
                                                className="mac-input"
                                                required
                                            />
                                            <input
                                                type="text"
                                                aria-label={`Detalle ${index + 1}`}
                                                placeholder="Ej. 850 W"
                                                value={spec.valor}
                                                onChange={(e) => updateEspecificacion(index, 'valor', e.target.value)}
                                                className="mac-input"
                                                required
                                            />
                                            <button
                                                type="button"
                                                className="mac-icon-action"
                                                onClick={() => removeEspecificacion(index)}
                                                aria-label={`Eliminar característica ${index + 1}`}
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                            {errors.especificaciones && (
                                <div className="mac-field-error" style={{ marginTop: 8 }}>
                                    Verifica que todas las especificaciones tengan nombre y valor.
                                </div>
                            )}
                        </section>
                    </div>

                    {/* Right Column: Pricing, Stock, Categories & Shipping */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
                        {/* Pricing & Stock */}
                        <section className="mac-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <h2 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <DollarSign size={15.5} style={{ color: 'var(--mac-accent)' }} />
                                Precios e inventario
                            </h2>

                            <div className="mac-form-grid">
                                <label className="mac-field">
                                    <span className="mac-label">Precio de venta (S/) *</span>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        required
                                        value={data.precio}
                                        onChange={(e) => setData('precio', e.target.value)}
                                        className="mac-input"
                                    />
                                    {errors.precio && <span className="mac-field-error">{errors.precio}</span>}
                                </label>

                                <label className="mac-field">
                                    <span className="mac-label">Costo de compra (S/) *</span>
                                    <input
                                        id="precio_compra"
                                        type="number"
                                        min="0"
                                        step="0.0001"
                                        required
                                        value={data.precio_compra}
                                        onChange={(e) => setData('precio_compra', e.target.value)}
                                        className="mac-input"
                                    />
                                    {errors.precio_compra && <span className="mac-field-error">{errors.precio_compra}</span>}
                                </label>
                            </div>

                            <label className="mac-field">
                                <span className="mac-label">Stock físico disponible *</span>
                                <input
                                    type="number"
                                    min="0"
                                    required
                                    value={data.stock}
                                    onChange={(e) => setData('stock', parseInt(e.target.value, 10) || 0)}
                                    className="mac-input"
                                />
                                <span className="mac-field-hint">
                                    Toda variación registra automáticamente un movimiento en el Kardex.
                                </span>
                                {errors.stock && <span className="mac-field-error">{errors.stock}</span>}
                            </label>

                            <div style={{ paddingTop: 8, borderTop: '1px solid var(--mac-divider)' }}>
                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 9, cursor: 'pointer', fontSize: 13, fontWeight: 550 }}>
                                    <input
                                        type="checkbox"
                                        checked={data.activo}
                                        onChange={(e) => setData('activo', e.target.checked)}
                                        style={{ accentColor: 'var(--mac-accent)', width: 16, height: 16 }}
                                    />
                                    <span>Producto visible y activo para venta</span>
                                </label>
                            </div>
                        </section>

                        {/* Categories */}
                        <section className="mac-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                <h2 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <Layers size={15.5} style={{ color: 'var(--mac-accent)' }} />
                                    Categorías
                                </h2>
                                {canCreateCategory && (
                                    <button
                                        type="button"
                                        className="mac-btn mac-btn--ghost"
                                        style={{ height: 26, padding: '0 8px', fontSize: 11.5, color: 'var(--mac-accent)' }}
                                        onClick={() => setShowCatModal(true)}
                                    >
                                        <Plus size={12.5} /> Nueva categoría
                                    </button>
                                )}
                            </div>

                            <div className="mac-field">
                                <span className="mac-label">1. Categoría principal</span>
                                <div className="mac-select-wrap" style={{ width: '100%' }}>
                                    <select
                                        value={selectedMainCategory}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setSelectedMainCategory(val);
                                            if (val && !data.categorias.includes(parseInt(val, 10))) {
                                                setData('categorias', [...data.categorias, parseInt(val, 10)]);
                                            }
                                        }}
                                        className="mac-select"
                                        style={{ height: 36 }}
                                    >
                                        <option value="">Seleccionar línea…</option>
                                        {localCategorias
                                            .filter((c) => !c.categoria_padre_id)
                                            .map((cat) => (
                                                <option key={cat.id} value={cat.id}>
                                                    {cat.nombre}
                                                </option>
                                            ))}
                                    </select>
                                    <span className="mac-select-chevron">
                                        <ChevronDown size={13.5} />
                                    </span>
                                </div>
                            </div>

                            <div className="mac-field">
                                <span className="mac-label">2. Subcategorías</span>
                                {selectedMainCategory ? (
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                        {localCategorias.filter(
                                            (c) => String(c.categoria_padre_id) === String(selectedMainCategory)
                                        ).length > 0 ? (
                                            localCategorias
                                                .filter((c) => String(c.categoria_padre_id) === String(selectedMainCategory))
                                                .map((cat) => {
                                                    const active = data.categorias.includes(cat.id);
                                                    return (
                                                        <button
                                                            key={cat.id}
                                                            type="button"
                                                            onClick={() => handleCategoryToggle(cat.id)}
                                                            className={`mac-pos-cat ${active ? 'is-active' : ''}`}
                                                            style={{ height: 27, fontSize: 11.5 }}
                                                        >
                                                            {cat.nombre}
                                                        </button>
                                                    );
                                                })
                                        ) : (
                                            <span className="mac-field-hint">
                                                Esta categoría no tiene subcategorías asociadas.
                                            </span>
                                        )}
                                    </div>
                                ) : (
                                    <span className="mac-field-hint">
                                        Elige primero una categoría principal para ver sus subcategorías.
                                    </span>
                                )}
                            </div>

                            {data.categorias.length > 0 && (
                                <div style={{ paddingTop: 10, borderTop: '1px solid var(--mac-divider)' }}>
                                    <span className="mac-kv-label" style={{ marginBottom: 6 }}>
                                        Asignadas actualmente:
                                    </span>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                                        {data.categorias.map((id) => {
                                            const c = localCategorias.find((cat) => cat.id === id);
                                            if (!c) return null;
                                            return (
                                                <span
                                                    key={id}
                                                    className="mac-count-badge"
                                                    style={{ gap: 5, paddingRight: 6 }}
                                                >
                                                    {c.nombre}
                                                    <button
                                                        type="button"
                                                        onClick={() => handleCategoryToggle(id)}
                                                        style={{
                                                            border: 0,
                                                            background: 'transparent',
                                                            color: 'inherit',
                                                            cursor: 'pointer',
                                                            padding: 0,
                                                            lineHeight: 1,
                                                        }}
                                                        aria-label={`Quitar ${c.nombre}`}
                                                    >
                                                        ×
                                                    </button>
                                                </span>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </section>

                        {/* Logistics & Dimensions */}
                        <section className="mac-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <h2 className="mac-card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <Truck size={15.5} style={{ color: 'var(--mac-accent)' }} />
                                Logística y despacho
                            </h2>

                            <div className="mac-form-grid">
                                <label className="mac-field">
                                    <span className="mac-label">Peso unitario (kg) *</span>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        required
                                        value={data.peso_kg}
                                        onChange={(e) => setData('peso_kg', parseFloat(e.target.value) || 0)}
                                        className="mac-input"
                                    />
                                    {errors.peso_kg && <span className="mac-field-error">{errors.peso_kg}</span>}
                                </label>

                                <label className="mac-field">
                                    <span className="mac-label">Largo (cm)</span>
                                    <input
                                        type="number"
                                        min="0.01"
                                        max="1000"
                                        step="0.01"
                                        value={data.shipping_length_cm}
                                        onChange={(e) => setData('shipping_length_cm', e.target.value)}
                                        className="mac-input"
                                    />
                                </label>

                                <label className="mac-field">
                                    <span className="mac-label">Ancho (cm)</span>
                                    <input
                                        type="number"
                                        min="0.01"
                                        max="1000"
                                        step="0.01"
                                        value={data.shipping_width_cm}
                                        onChange={(e) => setData('shipping_width_cm', e.target.value)}
                                        className="mac-input"
                                    />
                                </label>

                                <label className="mac-field">
                                    <span className="mac-label">Alto (cm)</span>
                                    <input
                                        type="number"
                                        min="0.01"
                                        max="1000"
                                        step="0.01"
                                        value={data.shipping_height_cm}
                                        onChange={(e) => setData('shipping_height_cm', e.target.value)}
                                        className="mac-input"
                                    />
                                </label>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 6, borderTop: '1px solid var(--mac-divider)' }}>
                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
                                    <input
                                        type="checkbox"
                                        checked={data.retiro_tienda}
                                        onChange={(e) => setData('retiro_tienda', e.target.checked)}
                                        style={{ accentColor: 'var(--mac-accent)', width: 15, height: 15 }}
                                    />
                                    <span>Permitir retiro en tienda física</span>
                                </label>
                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
                                    <input
                                        type="checkbox"
                                        checked={data.envio_domicilio}
                                        onChange={(e) => setData('envio_domicilio', e.target.checked)}
                                        style={{ accentColor: 'var(--mac-accent)', width: 15, height: 15 }}
                                    />
                                    <span>Permitir envío a domicilio</span>
                                </label>
                            </div>
                        </section>
                    </div>
                </div>
            </form>

            {/* Modal Nueva Categoría */}
            {showCatModal &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        className="mac-modal-backdrop"
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget) setShowCatModal(false);
                        }}
                    >
                        <div
                            ref={categoryDialog}
                            role="dialog"
                            aria-modal="true"
                            aria-label="Nueva categoría"
                            className="mac-alert-dialog"
                            style={{ maxWidth: 380, textAlign: 'left' }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                                <h2 className="mac-alert-title" style={{ margin: 0 }}>
                                    Nueva categoría
                                </h2>
                                <button type="button" className="mac-icon-action" onClick={() => setShowCatModal(false)}>
                                    <X size={15} />
                                </button>
                            </div>
                            <form onSubmit={handleSaveNewCategory} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                {categoryError && <div className="mac-field-error" role="alert">{categoryError}</div>}
                                <label className="mac-field">
                                    <span className="mac-label">Nombre *</span>
                                    <input
                                        type="text"
                                        value={newCatNombre}
                                        onChange={(e) => setNewCatNombre(e.target.value)}
                                        className="mac-input"
                                        placeholder="Ej. Herramientas eléctricas"
                                        required
                                    />
                                </label>
                                <div className="mac-field">
                                    <span className="mac-label">Categoría padre (opcional)</span>
                                    <div className="mac-select-wrap" style={{ width: '100%' }}>
                                        <select
                                            value={newCatPadreId}
                                            onChange={(e) => setNewCatPadreId(e.target.value)}
                                            className="mac-select"
                                        >
                                            <option value="">Ninguna (categoría principal)</option>
                                            {localCategorias
                                                .filter((c) => !c.categoria_padre_id)
                                                .map((c) => (
                                                    <option key={c.id} value={c.id}>
                                                        {c.nombre}
                                                    </option>
                                                ))}
                                        </select>
                                        <span className="mac-select-chevron">
                                            <ChevronDown size={13.5} />
                                        </span>
                                    </div>
                                </div>
                                <div className="mac-alert-actions" style={{ marginTop: 6 }}>
                                    <button type="button" onClick={() => setShowCatModal(false)} className="mac-btn">
                                        Cancelar
                                    </button>
                                    <button type="submit" disabled={isSavingCat} className="mac-btn mac-btn--primary">
                                        {isSavingCat ? 'Guardando…' : 'Crear categoría'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>,
                    document.body
                )}

            {/* Modal Nueva Marca */}
            {showBrandModal &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        className="mac-modal-backdrop"
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget) setShowBrandModal(false);
                        }}
                    >
                        <div
                            ref={brandDialog}
                            role="dialog"
                            aria-modal="true"
                            aria-label="Nueva marca"
                            className="mac-alert-dialog"
                            style={{ maxWidth: 360, textAlign: 'left' }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                                <h2 className="mac-alert-title" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 7 }}>
                                    <Tag size={15} style={{ color: 'var(--mac-accent)' }} />
                                    Registrar nueva marca
                                </h2>
                                <button type="button" className="mac-icon-action" onClick={() => setShowBrandModal(false)}>
                                    <X size={15} />
                                </button>
                            </div>
                            <form onSubmit={handleSaveNewBrand} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                {brandError && <div className="mac-field-error" role="alert">{brandError}</div>}
                                <label className="mac-field">
                                    <span className="mac-label">Nombre de la marca *</span>
                                    <input
                                        type="text"
                                        value={newBrandNombre}
                                        onChange={(e) => setNewBrandNombre(e.target.value)}
                                        className="mac-input"
                                        placeholder="Ej. Bosch, Makita, DeWalt…"
                                        autoFocus
                                        required
                                    />
                                </label>
                                <div className="mac-alert-actions" style={{ marginTop: 6 }}>
                                    <button type="button" onClick={() => setShowBrandModal(false)} className="mac-btn">
                                        Cancelar
                                    </button>
                                    <button type="submit" disabled={isSavingBrand} className="mac-btn mac-btn--primary">
                                        {isSavingBrand ? 'Guardando…' : 'Crear marca'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>,
                    document.body
                )}
        </AdminLayout>
    );
}

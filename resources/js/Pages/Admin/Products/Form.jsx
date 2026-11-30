import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import axios from 'axios';
import { useConfirm } from '@/Contexts/ConfirmContext';
import { canAccess } from '../../../Components/Admin/navigation';
import useDialog from '../../../Components/Admin/useDialog';
import { descriptionToPlainText } from '../../../Components/ProductDescription';
import '../../../../css/admin/product-form.css';

const MAX_PRODUCT_IMAGES = 8;

function imagePreviewUrl(path) {
    if (!path || typeof path !== 'string') return '';
    if (/^https?:\/\//i.test(path) || path.startsWith('/')) return path;
    if (path.startsWith('storage/')) return `/${path}`;
    return `/storage/${path}`;
}

function ProductImagePreview({ value, index }) {
    const isFile = typeof File !== 'undefined' && value instanceof File;
    const objectUrl = useMemo(() => isFile ? URL.createObjectURL(value) : '', [isFile, value]);
    const src = isFile ? objectUrl : imagePreviewUrl(value);
    const [failed, setFailed] = useState(false);

    useEffect(() => () => {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
    }, [objectUrl]);
    useEffect(() => setFailed(false), [src]);

    return (
        <div className="product-image-preview">
            {src && !failed ? (
                <img src={src} alt={`Vista previa de imagen ${index + 1}`} onError={() => setFailed(true)} />
            ) : (
                <div className="product-image-preview__empty">
                    <img src="/images/product-unavailable.svg" alt="" aria-hidden="true" />
                    <span>{value ? 'No se pudo cargar la vista previa' : 'Aún no hay una imagen'}</span>
                </div>
            )}
        </div>
    );
}

export default function Form({ producto, marcas, categorias, listaEspecificaciones = [] }) {
    const confirmDialog = useConfirm();
    const canCreateCategory = canAccess(usePage().props.auth?.user, 'gestionar_categorias');

    const isEditing = !!producto;
    
    const precioActual = producto?.variantes?.[0]?.precio || '';
    const stockActual = producto?.variantes?.[0]?.stock ?? 0;
    const pesoActual = producto?.variantes?.[0]?.peso ?? 1.0;
    
    const defaultImages = producto?.imagenes?.map(image => image.storage_path || image.url) || [];
    while (defaultImages.length < 3) defaultImages.push('');

    const { data, setData, post, put, processing, errors, transform } = useForm({
        nombre: producto?.nombre || '',
        marca_id: producto?.marca_id || '',
        sku_base: producto?.sku_base || '',
        descripcion: descriptionToPlainText(producto?.descripcion || ''),
        garantias: producto?.garantias || '',
        activo: producto?.activo ?? true,
        precio: precioActual,
        peso_kg: pesoActual,
        shipping_length_cm: producto?.variantes?.[0]?.shipping_length_cm || '',
        shipping_width_cm: producto?.variantes?.[0]?.shipping_width_cm || '',
        shipping_height_cm: producto?.variantes?.[0]?.shipping_height_cm || '',
        retiro_tienda: producto ? Boolean(producto.retiro_tienda) : true,
        envio_domicilio: producto ? Boolean(producto.envio_domicilio) : true,
        stock: stockActual,
        categorias: producto?.categorias?.map(c => c.id) || [],
        imagenes: defaultImages,
        especificaciones: producto?.producto_especificaciones?.map(pe => ({
            nombre: pe.clave || '',
            valor: pe.valor
        })) || [],
    });

    const [localCategorias, setLocalCategorias] = useState(categorias);
    const [selectedMainCategory, setSelectedMainCategory] = useState('');
    
    // Modal state for category creation
    const [showCatModal, setShowCatModal] = useState(false);
    const [newCatNombre, setNewCatNombre] = useState('');
    const [newCatPadreId, setNewCatPadreId] = useState('');
    const [isSavingCat, setIsSavingCat] = useState(false);
    const [categoryError, setCategoryError] = useState('');
    const categoryDialog = useRef(null);
    const closeCategory = useCallback(() => setShowCatModal(false), []);
    useDialog(showCatModal, categoryDialog, closeCategory);

    const submit = async (e) => {
        e.preventDefault();
        // Filtrar imagenes vacias o nulas
        const currentImages = data.imagenes.filter(img => img !== null && img !== '');
        
        if (isEditing) {
            // Inertia doesn't support put with filtered object directly on the helper easily without transforming, 
            // but we can use the `transform` method or just use `post` with `_method: 'put'` or similar.
            // Inertia's router.put or form.put uses the form data. Let's mutate `data` or use `transform`.
        }
    };
    
    transform((data) => ({
        ...data,
        _method: isEditing ? 'put' : 'post',
        imagenes: data.imagenes ? data.imagenes.filter(img => img !== null && img !== '') : []
    }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!await confirmDialog(
            isEditing ? '¿Estás seguro de que quieres actualizar este producto?' : '¿Estás seguro de que quieres crear este producto?',
            { confirmText: 'Guardar' }
        )) {
            return;
        }

        if (isEditing) {
            post(`/admin/products/${producto.id}`, {
                preserveScroll: true,
                forceFormData: true,
            });
        } else {
            post(`/admin/products`, {
                preserveScroll: true,
                forceFormData: true,
            });
        }
    };

    const handleImageChange = (index, value) => {
        const newImages = [...data.imagenes];
        newImages[index] = value;
        setData('imagenes', newImages);
    };

    const handleCategoryToggle = (catId) => {
        const has = data.categorias.includes(catId);
        if (has) {
            setData('categorias', data.categorias.filter(id => id !== catId));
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
                categoria_padre_id: newCatPadreId || null
            });
            if (res.data.success) {
                setLocalCategorias([...localCategorias, res.data.categoria]);
                setShowCatModal(false);
                setNewCatNombre('');
                setNewCatPadreId('');
                if (res.data.categoria.categoria_padre_id) {
                    setData('categorias', [...data.categorias, res.data.categoria.id]);
                }
            }
        } catch (error) {
            setCategoryError(Object.values(error.response?.data?.errors || {}).flat().join(' ') || error.response?.data?.message || 'No se pudo crear la categoría. Intenta de nuevo.');
        } finally {
            setIsSavingCat(false);
        }
    };

    const addEspecificacion = () => {
        setData('especificaciones', [...data.especificaciones, { nombre: '', valor: '' }]);
    };

    const updateEspecificacion = (index, field, val) => {
        const newSpecs = [...data.especificaciones];
        newSpecs[index][field] = val;
        setData('especificaciones', newSpecs);
    };

    const removeEspecificacion = (index) => {
        const newSpecs = [...data.especificaciones];
        newSpecs.splice(index, 1);
        setData('especificaciones', newSpecs);
    };

    return (
        <AdminLayout>
            <Head title={isEditing ? 'Editar Producto' : 'Nuevo Producto'} />
            
            <div className="product-editor">
            <div className="product-editor__header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                <div>
                <p className="product-editor__eyebrow">Catálogo · Gestión de inventario</p>
                <h1 className="product-editor__title" style={{ fontSize: '24px', fontWeight: 'bold', color: 'var(--admin-text-main)' }}>
                    {isEditing ? 'Editar Producto' : 'Crear Nuevo Producto'}
                </h1>
                </div>
                <Link className="product-editor__back" href="/admin/products" style={{ color: 'var(--admin-text-muted)', textDecoration: 'none', fontWeight: '500' }}>
                    &larr; Volver a productos
                </Link>
            </div>

            <div className="product-editor__card" style={{ background: 'var(--admin-bg-panel)', borderRadius: '12px', padding: '30px', boxShadow: '0 4px 6px rgba(0,0,0,0.05)' }}>
                <form className="product-editor__form" onSubmit={handleSubmit} style={{ display: 'grid', gap: '24px' }}>
                    
                    {/* Información Básica */}
                    <div className="product-editor__section product-editor__section--basics" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
                        <div>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: 'var(--admin-text-main)' }}>Nombre del Producto</label>
                            <input 
                                type="text" 
                                value={data.nombre} 
                                onChange={e => setData('nombre', e.target.value)}
                                style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--admin-border)', background: 'transparent', color: 'var(--admin-text-main)' }} 
                            />
                            {errors.nombre && <div style={{ color: '#3b82f6', fontSize: '12px', marginTop: '4px' }}>{errors.nombre}</div>}
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: 'var(--admin-text-main)' }}>SKU Base</label>
                            <input 
                                type="text" 
                                value={data.sku_base} 
                                onChange={e => setData('sku_base', e.target.value)}
                                style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--admin-border)', background: 'transparent', color: 'var(--admin-text-main)' }} 
                            />
                        </div>
                    </div>

                    {/* Precios, Stock y Marca */}
                    <div className="product-editor__section product-editor__section--pricing" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
                        <div>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: 'var(--admin-text-main)' }}>Precio Base (S/)</label>
                            <input 
                                type="number" step="0.01" 
                                value={data.precio} 
                                onChange={e => setData('precio', e.target.value)}
                                style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--admin-border)', background: 'transparent', color: 'var(--admin-text-main)' }} 
                            />
                            {errors.precio && <div style={{ color: '#3b82f6', fontSize: '12px', marginTop: '4px' }}>{errors.precio}</div>}
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: 'var(--admin-text-main)' }}>Peso (Kg)</label>
                            <input 
                                type="number" step="0.01" 
                                value={data.peso_kg} 
                                onChange={e => setData('peso_kg', parseFloat(e.target.value) || 0)}
                                style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--admin-border)', background: 'transparent', color: 'var(--admin-text-main)' }} 
                            />
                            {errors.peso_kg && <div style={{ color: '#3b82f6', fontSize: '12px', marginTop: '4px' }}>{errors.peso_kg}</div>}
                        </div>
                        {['shipping_length_cm', 'shipping_width_cm', 'shipping_height_cm'].map((key, index) => <label key={key}>
                            {['Largo de embalaje (cm)', 'Ancho de embalaje (cm)', 'Alto de embalaje (cm)'][index]}
                            <input type="number" min="0.01" max="1000" step="0.01" value={data[key]} onChange={e => setData(key, e.target.value)} style={{width: '100%', padding: 10}} />
                            {errors[key] && <span role="alert">{errors[key]}</span>}
                        </label>)}
                        <label><input type="checkbox" checked={data.retiro_tienda} onChange={e => setData('retiro_tienda', e.target.checked)} /> Permitir retiro en tienda</label>
                        <label><input type="checkbox" checked={data.envio_domicilio} onChange={e => setData('envio_domicilio', e.target.checked)} /> Permitir envío a domicilio</label>

                        <div>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: 'var(--admin-text-main)' }}>Stock disponible</label>
                            <input 
                                type="number" 
                                value={data.stock} 
                                onChange={e => setData('stock', parseInt(e.target.value) || 0)}
                                style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--admin-border)', background: 'transparent', color: 'var(--admin-text-main)' }} 
                            />
                            {errors.stock && <div style={{ color: '#3b82f6', fontSize: '12px', marginTop: '4px' }}>{errors.stock}</div>}
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: 'var(--admin-text-main)' }}>Marca *</label>
                            <select 
                                value={data.marca_id} 
                                onChange={e => setData('marca_id', e.target.value)}
                                style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--admin-border)', background: 'var(--admin-bg-body)', color: 'var(--admin-text-main)', appearance: 'none' }} 
                            >
                                <option value="">Seleccione una marca</option>
                                {marcas.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                            </select>
                            {errors.marca_id && <div style={{ color: '#3b82f6', fontSize: '12px', marginTop: '4px' }}>{errors.marca_id}</div>}
                        </div>
                    </div>

                    {/* Descripción */}
                    <div className="product-editor__section product-editor__section--description">
                        <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: 'var(--admin-text-main)' }}>Descripción</label>
                        <textarea 
                            rows="4"
                            value={data.descripcion} 
                            onChange={e => setData('descripcion', e.target.value)}
                            placeholder={'Describe el producto con tus propias palabras.\n\nEjemplo:\nMARCA: Crown\nPOTENCIA: 810 W\n• Incluye accesorios'}
                            aria-describedby="product-description-hint"
                            style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--admin-border)', background: 'transparent', color: 'var(--admin-text-main)' }} 
                        />
                        <p id="product-description-hint" className="product-editor__hint">Escribe texto normal. Los párrafos, viñetas y rótulos se mostrarán ordenados en la tienda. No necesitas escribir etiquetas HTML.</p>
                        {errors.descripcion && <div className="product-editor__error" role="alert">{errors.descripcion}</div>}
                    </div>

                    {/* Cambios y Devoluciones */}
                    <div className="product-editor__section">
                        <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: 'var(--admin-text-main)' }}>Cambios y Devoluciones</label>
                        <textarea 
                            rows="4"
                            value={data.garantias} 
                            onChange={e => setData('garantias', e.target.value)}
                            style={{ width: '100%', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--admin-border)', background: 'transparent', color: 'var(--admin-text-main)' }} 
                        />
                    </div>

                    {/* Galería: conserva rutas existentes y permite reemplazar o ampliar imágenes */}
                    <div className="product-editor__section product-editor__gallery" style={{ background: 'rgba(0, 123, 255, 0.03)', padding: '20px', borderRadius: '12px', border: '1px dashed rgba(0, 123, 255, 0.3)' }}>
                        <div className="product-editor__gallery-heading">
                            <div>
                                <h3 className="product-editor__section-title">Galería de imágenes</h3>
                                <p className="product-editor__section-caption">Las imágenes actuales se conservan al guardar. Puedes reemplazar una imagen o añadir nuevas.</p>
                            </div>
                            {data.imagenes.length < MAX_PRODUCT_IMAGES && (
                                <button className="product-editor__secondary-button" type="button" onClick={() => setData('imagenes', [...data.imagenes, ''])}>+ Agregar imagen</button>
                            )}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
                            {data.imagenes.map((image, index) => (
                                <div className="product-image-card" key={index}>
                                    <div className="product-image-card__heading">
                                        <label htmlFor={`product-image-${index}`}>Imagen {index + 1}</label>
                                        {image && <button className="product-image-card__remove" type="button" onClick={() => handleImageChange(index, '')}>Quitar</button>}
                                    </div>
                                    <ProductImagePreview value={image} index={index} />
                                    <input
                                        id={`product-image-${index}`}
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,image/avif"
                                        onChange={e => handleImageChange(index, e.target.files?.[0] || '')}
                                    />
                                </div>
                            ))}
                        </div>
                        {Object.entries(errors).filter(([key]) => /^imagenes\.\d+$/.test(key)).map(([key, message]) => <div className="product-editor__error" role="alert" key={key}>{message}</div>)}
                    </div>

                    {/* Especificaciones */}
                    <div className="product-editor__section product-editor__specs" style={{ background: 'var(--admin-bg-panel)', padding: '20px', borderRadius: '12px', border: '1px solid var(--admin-border)' }}>
                        <div className="product-editor__gallery-heading">
                            <div>
                                <h3 className="product-editor__section-title">Ficha técnica</h3>
                                <p className="product-editor__section-caption">Organiza las características principales para que sean fáciles de consultar.</p>
                            </div>
                            <button className="product-editor__secondary-button" type="button" onClick={addEspecificacion}>+ Agregar característica</button>
                        </div>
                        
                        {data.especificaciones.length === 0 ? (
                            <div className="product-editor__empty-state">Todavía no hay características. Puedes agregarlas cuando quieras.</div>
                        ) : (
                            <div className="product-spec-table-wrap">
                                <table className="product-spec-table">
                                    <thead><tr><th scope="col">Característica</th><th scope="col">Detalle</th><th scope="col"><span className="sr-only">Acciones</span></th></tr></thead>
                                    <tbody>
                                        {data.especificaciones.map((spec, index) => (
                                            <tr key={index}>
                                                <td data-label="Característica">
                                                    <input type="text" aria-label={`Característica ${index + 1}`} placeholder="Ej. Potencia" value={spec.nombre} onChange={(e) => updateEspecificacion(index, 'nombre', e.target.value)} required />
                                                </td>
                                                <td data-label="Detalle">
                                                    <input type="text" aria-label={`Detalle ${index + 1}`} placeholder="Ej. 600 W" value={spec.valor} onChange={(e) => updateEspecificacion(index, 'valor', e.target.value)} required />
                                                </td>
                                                <td className="product-spec-table__actions">
                                                    <button className="product-spec-table__remove" type="button" onClick={() => removeEspecificacion(index)} aria-label={`Eliminar característica ${index + 1}`} title="Eliminar característica">×</button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                        {errors.especificaciones && <div style={{ color: '#3b82f6', fontSize: '12px', marginTop: '8px' }}>Verifique los datos de la ficha técnica.</div>}
                    </div>

                    {/* Categorías y Estado */}
                    <div className="admin-grid-charts product-editor__section product-editor__categories">
                        <div style={{ background: 'var(--admin-bg-panel)', padding: '20px', borderRadius: '12px', border: '1px solid var(--admin-border)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                                <label style={{ display: 'block', margin: 0, fontWeight: 'bold', color: 'var(--admin-text-main)' }}>Categorías del Producto</label>
                                {canCreateCategory && <button type="button" onClick={() => setShowCatModal(true)} style={{ background: 'var(--admin-bg-body)', color: '#004797', border: '1px solid #004797', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' }}>+ Nueva Categoría</button>}
                            </div>
                            
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
                                <div>
                                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', color: 'var(--admin-text-muted)' }}>1. Categoría Principal</label>
                                    <select 
                                        value={selectedMainCategory} 
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setSelectedMainCategory(val);
                                            if (val && !data.categorias.includes(parseInt(val))) {
                                                setData('categorias', [...data.categorias, parseInt(val)]);
                                            }
                                        }} 
                                        style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--admin-border)', background: 'transparent' }}
                                    >
                                        <option value="">-- Seleccionar --</option>
                                        {localCategorias.filter(c => !c.categoria_padre_id).map(cat => (
                                            <option key={cat.id} value={cat.id}>{cat.nombre}</option>
                                        ))}
                                    </select>
                                </div>
                                
                                <div>
                                    <label style={{ display: 'block', marginBottom: '8px', fontSize: '13px', color: 'var(--admin-text-muted)' }}>2. Subcategorías (Opcional)</label>
                                    {selectedMainCategory ? (
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', maxHeight: '150px', overflowY: 'auto', padding: '5px' }}>
                                            {localCategorias.filter(c => c.categoria_padre_id == selectedMainCategory).length > 0 ? (
                                                localCategorias.filter(c => c.categoria_padre_id == selectedMainCategory).map(cat => (
                                                    <label key={cat.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--admin-bg-body)', padding: '6px 12px', borderRadius: '20px', cursor: 'pointer', border: data.categorias.includes(cat.id) ? '1px solid #004797' : '1px solid var(--admin-border)' }}>
                                                        <input 
                                                            type="checkbox" 
                                                            checked={data.categorias.includes(cat.id)}
                                                            onChange={() => handleCategoryToggle(cat.id)}
                                                            style={{ display: 'none' }}
                                                        />
                                                        <span style={{ fontSize: '12px', color: data.categorias.includes(cat.id) ? '#004797' : 'var(--admin-text-main)', fontWeight: data.categorias.includes(cat.id) ? 'bold' : 'normal' }}>{cat.nombre}</span>
                                                    </label>
                                                ))
                                            ) : (
                                                <span style={{ fontSize: '12px', color: 'var(--admin-text-muted)', fontStyle: 'italic' }}>No hay subcategorías</span>
                                            )}
                                        </div>
                                    ) : (
                                        <div style={{ padding: '10px', background: 'var(--admin-bg-body)', borderRadius: '8px', color: 'var(--admin-text-muted)', fontSize: '12px', textAlign: 'center' }}>Selecciona primero una principal</div>
                                    )}
                                </div>
                            </div>
                            
                            {data.categorias.length > 0 && (
                                <div style={{ marginTop: '15px', paddingTop: '10px', borderTop: '1px dashed var(--admin-border)' }}>
                                    <span style={{ fontSize: '12px', color: 'var(--admin-text-muted)', display: 'block', marginBottom: '5px' }}>Seleccionadas:</span>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                                        {data.categorias.map(id => {
                                            const c = localCategorias.find(cat => cat.id === id);
                                            return c ? <span key={id} style={{ background: 'rgba(0, 71, 151, 0.1)', color: '#004797', padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold' }}>{c.nombre} <button type="button" onClick={() => handleCategoryToggle(id)} style={{ background:'none',border:'none',color:'#004797',cursor:'pointer',marginLeft:'5px',padding:0 }}>×</button></span> : null;
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                        <div>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: 'var(--admin-text-main)' }}>Estado</label>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                                <input 
                                    type="checkbox" 
                                    checked={data.activo}
                                    onChange={e => setData('activo', e.target.checked)}
                                    style={{ width: '18px', height: '18px', accentColor: '#007BFF' }}
                                />
                                <span style={{ color: 'var(--admin-text-main)' }}>Producto Activo en Tienda</span>
                            </label>
                        </div>
                    </div>

                    <div className="product-editor__actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '10px', paddingTop: '20px', borderTop: '1px solid var(--admin-border)' }}>
                        <Link href="/admin/products" style={{ padding: '10px 20px', borderRadius: '8px', color: 'var(--admin-text-main)', textDecoration: 'none', fontWeight: '500' }}>
                            Cancelar
                        </Link>
                        <button 
                            type="submit" 
                            disabled={processing}
                            style={{ background: '#007BFF', color: 'white', border: 'none', padding: '10px 24px', borderRadius: '8px', fontWeight: 'bold', cursor: processing ? 'not-allowed' : 'pointer', opacity: processing ? 0.7 : 1, boxShadow: '0 4px 10px rgba(0, 123, 255, 0.3)' }}
                        >
                            {processing ? 'Guardando...' : (isEditing ? 'Actualizar Producto' : 'Guardar Producto')}
                        </button>
                    </div>
                </form>
            </div>
            </div>

            {/* Modal Nueva Categoria */}
            {showCatModal && (
                <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
                    <div ref={categoryDialog} role="dialog" aria-modal="true" aria-label="Nueva categoría" style={{ background: 'white', padding: '30px', borderRadius: '12px', width: '100%', maxWidth: '400px' }}>
                        <h2 style={{ margin: '0 0 20px 0', fontSize: '20px', fontWeight: 'bold', color: 'var(--admin-text-main)' }}>Nueva Categoría</h2>
                        <form onSubmit={handleSaveNewCategory} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                            {categoryError && <div className="panel-inline-error" role="alert">{categoryError}</div>}
                            <div>
                                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '13px' }}>Nombre</label>
                                <input type="text" value={newCatNombre} onChange={e => setNewCatNombre(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #ccc' }} required />
                            </div>
                            <div>
                                <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold', fontSize: '13px' }}>Categoría Padre (Opcional)</label>
                                <select value={newCatPadreId} onChange={e => setNewCatPadreId(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #ccc' }}>
                                    <option value="">Ninguna (Será Principal)</option>
                                    {localCategorias.filter(c => !c.categoria_padre_id).map(c => (
                                        <option key={c.id} value={c.id}>{c.nombre}</option>
                                    ))}
                                </select>
                            </div>
                            <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                                <button type="button" onClick={() => setShowCatModal(false)} style={{ flex: 1, padding: '10px', borderRadius: '6px', border: '1px solid #ccc', background: 'transparent', cursor: 'pointer' }}>Cancelar</button>
                                <button type="submit" disabled={isSavingCat} style={{ flex: 1, padding: '10px', borderRadius: '6px', border: 'none', background: '#004797', color: 'white', fontWeight: 'bold', cursor: 'pointer' }}>
                                    {isSavingCat ? 'Guardando...' : 'Guardar'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}

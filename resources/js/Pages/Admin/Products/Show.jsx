import React from 'react';
import { Head, Link } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { Edit, ArrowLeft, Image as ImageIcon, DollarSign, TrendingUp, Package, Tag, Layers, CheckCircle, AlertCircle, ShoppingCart } from 'lucide-react';

export default function Show({ producto }) {
    const precio = parseFloat(producto.variantes?.[0]?.precio || 0);

    return (
        <AdminLayout>
            <Head title={`Producto: ${producto.nombre}`} />
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
                <h1 style={{ fontSize: '24px', margin: 0, fontWeight: '700', color: '#1E293B', display: 'flex', alignItems: 'center', gap: '12px', letterSpacing: '-0.02em' }}>
                    <div style={{ padding: '8px', backgroundColor: '#F0F9FF', borderRadius: '10px', color: '#004797' }}>
                        <Package size={24} />
                    </div>
                    Detalle del Producto
                </h1>
                <div style={{ display: 'flex', gap: '12px' }}>
                    <Link 
                        href="/admin/products" 
                        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#F1F5F9'; e.currentTarget.style.color = '#1E293B'; e.currentTarget.style.borderColor = '#94A3B8'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#ffffff'; e.currentTarget.style.color = '#475569'; e.currentTarget.style.borderColor = '#E2E8F0'; }}
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#ffffff', color: '#475569', textDecoration: 'none', padding: '10px 14px', borderRadius: '8px', fontWeight: '600', fontSize: '13px', border: '1px solid #E2E8F0', transition: 'all 0.2s ease', boxShadow: '0 1px 2px rgba(0,0,0,0.02)' }}
                    >
                        <ArrowLeft size={16} />
                        Volver
                    </Link>
                    <Link 
                        href={`/admin/products/${producto.id}/edit`} 
                        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#009BE0'; e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 71, 151, 0.3)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#004797'; e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 2px 4px rgba(0, 71, 151, 0.2)'; }}
                        style={{ display: 'flex', alignItems: 'center', gap: '8px', background: '#004797', color: 'white', textDecoration: 'none', padding: '10px 16px', borderRadius: '8px', fontWeight: '600', fontSize: '13px', transition: 'all 0.2s ease', boxShadow: '0 2px 4px rgba(0, 71, 151, 0.2)' }}
                    >
                        <Edit size={16} />
                        Editar Producto
                    </Link>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', gap: '24px', alignItems: 'start' }}>
                
                {/* Info Principal */}
                <div style={{ background: '#ffffff', borderRadius: '12px', padding: '32px', boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.05)', border: '1px solid #E2E8F0', display: 'flex', gap: '32px', flexWrap: 'wrap' }}>
                    <div style={{ width: '180px', height: '180px', borderRadius: '12px', overflow: 'hidden', background: '#F8FAFC', flexShrink: 0, border: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {producto.imagenes && producto.imagenes.length > 0 ? (
                            <img src={`/storage/${producto.imagenes[0].url.replace('/storage/', '')}`} alt={producto.nombre} style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#fff' }} onError={(e) => e.target.src = producto.imagenes[0].url} />
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', color: '#94A3B8' }}>
                                <ImageIcon size={32} />
                                <span style={{ fontSize: '13px', fontWeight: '500' }}>Sin imagen</span>
                            </div>
                        )}
                    </div>
                    
                    <div style={{ flex: 1, minWidth: '250px' }}>
                        <h2 style={{ fontSize: '24px', fontWeight: '800', margin: '0 0 16px 0', color: '#1E293B', letterSpacing: '-0.02em' }}>{producto.nombre}</h2>
                        
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                            <div>
                                <p style={{ margin: '0 0 4px 0', color: '#64748B', fontSize: '12px', fontWeight: '600', letterSpacing: '0.05em' }}>SKU BASE</p>
                                <p style={{ margin: '0', color: '#1E293B', fontWeight: '600', fontSize: '14px', fontFamily: 'monospace', background: '#F1F5F9', padding: '4px 8px', borderRadius: '6px', display: 'inline-block' }}>{producto.sku_base}</p>
                            </div>
                            
                            <div>
                                <p style={{ margin: '0 0 4px 0', color: '#64748B', fontSize: '12px', fontWeight: '600', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '4px' }}><Tag size={12} /> MARCA</p>
                                <p style={{ margin: '0', color: '#1E293B', fontWeight: '500', fontSize: '14px' }}>{producto.marca ? producto.marca.nombre : 'Genérica'}</p>
                            </div>
                            
                            <div>
                                <p style={{ margin: '0 0 4px 0', color: '#64748B', fontSize: '12px', fontWeight: '600', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '4px' }}><Layers size={12} /> CATEGORÍA</p>
                                <p style={{ margin: '0', color: '#1E293B', fontWeight: '500', fontSize: '14px' }}>{producto.categorias && producto.categorias.length > 0 ? producto.categorias[0].nombre : 'Sin categoría'}</p>
                            </div>
                            
                            <div>
                                <p style={{ margin: '0 0 4px 0', color: '#64748B', fontSize: '12px', fontWeight: '600', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '4px' }}><Package size={12} /> STOCK ACTUAL</p>
                                <p style={{ margin: '0', color: '#1E293B', fontWeight: '700', fontSize: '14px' }}>{producto.variantes?.[0]?.stock || 0} unidades</p>
                            </div>
                        </div>

                        <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <span style={{ color: '#64748B', fontSize: '13px', fontWeight: '600' }}>Estado del sistema:</span>
                            {producto.activo ? (
                                <span style={{ padding: '6px 16px', borderRadius: '9999px', fontSize: '13px', fontWeight: '700', background: '#ECFDF5', color: '#10B981', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <CheckCircle size={14} /> Activo en catálogo
                                </span>
                            ) : (
                                <span style={{ padding: '6px 16px', borderRadius: '9999px', fontSize: '13px', fontWeight: '700', background: '#F1F5F9', color: '#64748B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <AlertCircle size={14} /> Inactivo / Oculto
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Información de Venta */}
                <div style={{ background: '#ffffff', borderRadius: '12px', padding: '24px', border: '1px solid #E2E8F0', boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.05)', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#1E293B', margin: '0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <DollarSign size={20} style={{ color: '#004797' }} />
                        Datos de Venta
                    </h3>

                    <div style={{ background: '#F8FAFC', padding: '20px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ color: '#64748B', fontSize: '14px', fontWeight: '500' }}>Precio Venta Público:</span>
                            <span style={{ fontWeight: '800', fontSize: '20px', color: '#1E293B' }}>S/ {Number(precio).toLocaleString('en-US', {minimumFractionDigits:2})}</span>
                        </div>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}

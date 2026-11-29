import React from 'react';
import { Head, Link, useForm, usePage, router } from '@inertiajs/react';
import AdminLayout from '../../../Layouts/AdminLayout';
import OrderRefundPanel from '../../../Components/Admin/OrderRefundPanel';
import { useConfirm } from '@/Contexts/ConfirmContext';
import { ArrowLeft, FileText, Package, RefreshCw, User, CreditCard, Box, Calendar, Save, CheckCircle, Truck } from 'lucide-react';

export default function Show({ pedido, paymentReviews = [], refunds = [] }) {
    const confirmDialog = useConfirm();

    const { flash } = usePage().props;
    const pickup = pedido.direccion_envio_snapshot?.delivery_type === 'tienda' || pedido.direccion_envio_snapshot?.shipping_quote?.source === 'pickup';
    const { data, setData, put, processing, errors } = useForm({
        estado: (pedido?.estado || '').toLowerCase(),
        fulfillment_reference: pedido.fulfillment_reference || '',
        tracking_number: pedido.tracking_number || pedido.envio?.tracking || '',
        courier_name: pedido.courier_name || pedido.envio?.proveedor || '',
        estado_envio: pedido.envio?.estado || ''
    });

    const updateStatus = (e) => {
        e.preventDefault();
        put(`/admin/pedidos/${pedido.id}/estado`);
    };

    return (
        <AdminLayout logoUrl={null}>
            {paymentReviews.length > 0 && <p role="alert" style={{padding: 16, background: "#FFF4CC"}}>Este pedido tiene {paymentReviews.length} intento(s) de pago que requieren conciliación con Niubiz. Verifica la transacción antes de solicitar otro cobro.</p>}
            <Head title={`Pedido ${pedido.codigo}`} />
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <Link 
                        href="/admin/pedidos" 
                        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#F1F5F9'; e.currentTarget.style.color = '#1E293B'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#ffffff'; e.currentTarget.style.color = '#64748B'; }}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '40px', height: '40px', background: '#ffffff', border: '1px solid #E2E8F0', borderRadius: '8px', color: '#64748B', transition: 'all 0.2s ease', boxShadow: '0 1px 2px rgba(0,0,0,0.02)' }}
                    >
                        <ArrowLeft size={20} />
                    </Link>
                    <div>
                        <h1 style={{ fontSize: '24px', fontWeight: '700', color: '#1E293B', margin: 0, display: 'flex', alignItems: 'center', gap: '8px', letterSpacing: '-0.02em' }}>
                            Pedido <span style={{ color: '#004797' }}>#{pedido.codigo}</span>
                        </h1>
                        <p style={{ color: '#64748B', margin: '4px 0 0 0', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                            <Calendar size={14} /> {new Date(pedido.created_at).toLocaleString('es-PE')}
                        </p>
                    </div>
                </div>
            </div>

            {flash?.error && (
                <div style={{ background: '#FEF2F2', color: '#B91C1C', padding: '16px', borderRadius: '8px', marginBottom: '24px', border: '1px solid #FECACA' }}>
                    {flash.error}
                </div>
            )}
            {flash?.success && (
                <div style={{ background: '#ECFDF5', color: '#059669', padding: '16px', borderRadius: '8px', marginBottom: '24px', fontWeight: '600', border: '1px solid #A7F3D0', display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <CheckCircle size={20} />
                    {flash.success}
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 380px', gap: '24px', alignItems: 'start' }}>
                {/* Lado izquierdo: Artículos */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                    <div style={{ background: '#ffffff', borderRadius: '12px', padding: '24px', boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.05)', border: '1px solid #E2E8F0' }}>
                        <h2 style={{ fontSize: '16px', fontWeight: '700', color: '#1E293B', borderBottom: '1px solid #E2E8F0', paddingBottom: '16px', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Package size={18} style={{ color: '#004797' }} /> Artículos del Pedido
                        </h2>
                        
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '500px' }}>
                                <thead>
                                    <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                        <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: '600', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', borderRadius: '6px 0 0 6px' }}>Producto</th>
                                        <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: '600', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Precio</th>
                                        <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: '600', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'center' }}>Cant.</th>
                                        <th style={{ padding: '12px 16px', fontSize: '12px', fontWeight: '600', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', textAlign: 'right', borderRadius: '0 6px 6px 0' }}>Subtotal</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {pedido.items?.map(item => (
                                        <tr key={item.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                            <td style={{ padding: '16px', color: '#1E293B' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                    <div style={{ width: '44px', height: '44px', borderRadius: '8px', background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #E2E8F0', flexShrink: 0, overflow: 'hidden', padding: '2px' }}>
                                                        {item.variante?.producto?.imagenes?.[0]?.url ? (
                                                            <img
                                                                src={item.variante.producto.imagenes[0].url}
                                                                alt={item.variante?.producto?.nombre || item.producto_nombre || 'Producto'}
                                                                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                                            />
                                                        ) : (
                                                            <Box size={20} style={{ color: '#94A3B8' }} />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <div style={{ fontWeight: '600', fontSize: '14px', lineHeight: '1.4' }}>{item.variante?.producto?.nombre || item.producto_nombre || 'Producto Desconocido'}</div>
                                                        {item.variante?.sku && <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>SKU: {item.variante.sku}</div>}
                                                    </div>
                                                </div>
                                            </td>
                                            <td style={{ padding: '16px', color: '#64748B', fontSize: '14px', fontWeight: '500' }}>S/ {item.precio_unitario}</td>
                                            <td style={{ padding: '16px', color: '#1E293B', fontWeight: '600', fontSize: '14px', textAlign: 'center' }}>{item.cantidad}</td>
                                            <td style={{ padding: '16px', textAlign: 'right', color: '#1E293B', fontWeight: '700', fontSize: '14px' }}>S/ {item.subtotal}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div style={{ marginTop: '24px', display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'flex-end', fontSize: '14px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', width: '250px', color: '#64748B' }}>
                                <span>Subtotal:</span>
                                <span style={{ fontWeight: '500', color: '#1E293B' }}>S/ {pedido.subtotal}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', width: '250px', color: '#64748B' }}>
                                <span>Envío:</span>
                                <span style={{ fontWeight: '500', color: '#1E293B' }}>S/ {pedido.costo_envio}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', width: '250px', fontWeight: '800', color: '#1E293B', fontSize: '18px', borderTop: '1px solid #E2E8F0', paddingTop: '12px' }}>
                                <span>Total:</span>
                                <span style={{ color: '#004797' }}>S/ {pedido.total}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Lado derecho: Info y Estado */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                    
                    {/* Actualizar Estado */}
                    <div style={{ background: '#ffffff', borderRadius: '12px', padding: '24px', boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.05)', border: '1px solid #E2E8F0' }}>
                        <h2 style={{ fontSize: '16px', fontWeight: '700', color: '#1E293B', borderBottom: '1px solid #E2E8F0', paddingBottom: '16px', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <RefreshCw size={18} style={{ color: '#004797' }} /> Actualizar Estado
                        </h2>
                        
                        <form onSubmit={updateStatus}>
                            {Object.values(errors).map((error,i)=><p key={i} role="alert">{error}</p>)}
                            <p style={{fontSize:13}}>Confirma la recepción con una constancia real. Al cancelar un pedido antes del despacho, el stock se restituye automáticamente al inventario central.</p>
                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '8px', color: '#64748B', fontSize: '13px', fontWeight: '600' }}>Estado del Pedido</label>
                                <select 
                                    value={data.estado} 
                                    onChange={e => setData('estado', e.target.value)}
                                    onFocus={(e) => { e.target.style.borderColor = '#004797'; e.target.style.boxShadow = '0 0 0 3px rgba(0, 71, 151, 0.1)'; e.target.style.backgroundColor = '#ffffff'; }}
                                    onBlur={(e) => { e.target.style.borderColor = '#E2E8F0'; e.target.style.boxShadow = 'none'; e.target.style.backgroundColor = '#F8FAFC'; }}
                                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #E2E8F0', background: '#F8FAFC', color: '#1E293B', fontSize: '14px', outline: 'none', transition: 'all 0.2s ease', cursor: 'pointer' }}
                                >
                                    <option value="pendiente">Pendiente</option>
                                    <option value="pagado">Pagado</option>
                                    <option value="procesando">Procesando</option>
                                    {!pickup && <option value="enviado">Enviado</option>}
                                    <option value="completado">Completado</option>
                                    <option value="cancelado">Cancelado</option>
                                </select>
                            </div>

                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', marginBottom: '8px', color: '#64748B', fontSize: '13px', fontWeight: '600' }}>Código de Tracking</label>
                                <input 
                                    type="text"
                                    maxLength={100}
                                    value={data.tracking_number}
                                    onChange={e => setData('tracking_number', e.target.value)}
                                    onFocus={(e) => { e.target.style.borderColor = '#004797'; e.target.style.boxShadow = '0 0 0 3px rgba(0, 71, 151, 0.1)'; e.target.style.backgroundColor = '#ffffff'; }}
                                    onBlur={(e) => { e.target.style.borderColor = '#E2E8F0'; e.target.style.boxShadow = 'none'; e.target.style.backgroundColor = '#F8FAFC'; }}
                                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #E2E8F0', background: '#F8FAFC', color: '#1E293B', fontSize: '14px', outline: 'none', transition: 'all 0.2s ease', boxSizing: 'border-box' }}
                                />
                            </div>

                            <label style={{ display: 'block', marginBottom: 16 }}>Empresa de transporte
                                <input type="text" maxLength={100} value={data.courier_name} onChange={e => setData('courier_name', e.target.value)} style={{ display: 'block', width: '100%', padding: 10 }} />
                            </label>
                            <label style={{display:'block',marginBottom:16}}>Referencia de recepción o retiro
                                <input required={data.estado==='completado'} maxLength={255} value={data.fulfillment_reference} onChange={e=>setData('fulfillment_reference',e.target.value)} placeholder="Guía, acta o constancia real de recepción" style={{display:'block',width:'100%',padding:12}} />
                            </label>
                            <div style={{ marginBottom: '24px' }}>
                                <label style={{ display: 'block', marginBottom: '8px', color: '#64748B', fontSize: '13px', fontWeight: '600' }}>Estado de Envío</label>
                                <select 
                                    value={data.estado_envio} 
                                    onChange={e => setData('estado_envio', e.target.value)}
                                    onFocus={(e) => { e.target.style.borderColor = '#004797'; e.target.style.boxShadow = '0 0 0 3px rgba(0, 71, 151, 0.1)'; e.target.style.backgroundColor = '#ffffff'; }}
                                    onBlur={(e) => { e.target.style.borderColor = '#E2E8F0'; e.target.style.boxShadow = 'none'; e.target.style.backgroundColor = '#F8FAFC'; }}
                                    style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #E2E8F0', background: '#F8FAFC', color: '#1E293B', fontSize: '14px', outline: 'none', transition: 'all 0.2s ease', cursor: 'pointer' }}
                                >
                                    <option value="">Seleccionar...</option>
                                    <option value="Preparando">Preparando</option>
                                    {!pickup && <option value="Enviado">Enviado / En Tránsito</option>}
                                    {!pickup && <option value="Entregado">Entregado</option>}
                                    {pickup && <option value="Listo para recoger">Listo para recoger</option>}
                                    {pickup && <option value="Recogido">Recogido</option>}
                                </select>
                            </div>
                            
                            <button 
                                type="submit" 
                                disabled={processing}
                                onMouseEnter={(e) => { if(!e.currentTarget.disabled) { e.currentTarget.style.backgroundColor = '#0F172A'; e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.15)'; } }}
                                onMouseLeave={(e) => { if(!e.currentTarget.disabled) { e.currentTarget.style.backgroundColor = '#1E293B'; e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)'; } }}
                                style={{ width: '100%', background: '#1E293B', color: 'white', border: 'none', padding: '12px', borderRadius: '8px', fontWeight: '600', fontSize: '14px', cursor: processing ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', transition: 'all 0.2s ease', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', opacity: processing ? 0.7 : 1 }}
                            >
                                <Save size={16} />
                                {processing ? 'Actualizando...' : 'Guardar Estado'}
                            </button>
                        </form>
                    </div>

                    {/* Información del Cliente */}
                    <div style={{ background: '#ffffff', borderRadius: '12px', padding: '24px', boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.05)', border: '1px solid #E2E8F0' }}>
                        <h2 style={{ fontSize: '16px', fontWeight: '700', color: '#1E293B', borderBottom: '1px solid #E2E8F0', paddingBottom: '16px', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <User size={18} style={{ color: '#004797' }} /> Información del Cliente
                        </h2>
                        {pedido.usuario ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '14px' }}>
                                    <span style={{ color: '#64748B', fontWeight: '500' }}>Nombre</span>
                                    <span style={{ color: '#1E293B', fontWeight: '600' }}>{pedido.usuario.nombres} {pedido.usuario.apellidos}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '14px' }}>
                                    <span style={{ color: '#64748B', fontWeight: '500' }}>Email</span>
                                    <span style={{ color: '#1E293B', fontWeight: '600' }}>{pedido.usuario.email}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '14px' }}>
                                    <span style={{ color: '#64748B', fontWeight: '500' }}>Teléfono</span>
                                    <span style={{ color: '#1E293B', fontWeight: '600' }}>{pedido.usuario.telefono || 'N/A'}</span>
                                </div>
                            </div>
                        ) : (
                            <div style={{ padding: '12px', background: '#FEE2E2', color: '#EF4444', borderRadius: '8px', fontSize: '13px', fontWeight: '600', textAlign: 'center' }}>Usuario Eliminado</div>
                        )}
                    </div>
                    
                    {/* Acciones de Pago */}
                    <div style={{ background: '#ffffff', borderRadius: '12px', padding: '24px', boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.05)', border: '1px solid #E2E8F0' }}>
                        <h2 style={{ fontSize: '16px', fontWeight: '700', color: '#1E293B', borderBottom: '1px solid #E2E8F0', paddingBottom: '16px', margin: '0 0 16px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <CreditCard size={18} style={{ color: '#004797' }} /> Acciones de Pago
                        </h2>
                        <div style={{ background: '#F8FAFC', padding: '16px', borderRadius: '8px', border: '1px solid #E2E8F0', marginBottom: '20px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px', marginBottom: '8px' }}>
                                <span style={{ color: '#64748B' }}>Método de Pago</span>
                                <span style={{ color: '#1E293B', fontWeight: '700', textTransform: 'capitalize' }}>{pedido.pago?.metodo || 'Desconocido'}</span>
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '13px' }}>
                                <span style={{ color: '#64748B' }}>Estado del Pago</span>
                                <span style={{ 
                                    color: pedido.pago?.estado === 'completado' ? '#059669' : pedido.pago?.estado === 'pendiente' ? '#D97706' : '#EF4444', 
                                    fontWeight: '700', 
                                    textTransform: 'capitalize',
                                    background: pedido.pago?.estado === 'completado' ? '#D1FAE5' : pedido.pago?.estado === 'pendiente' ? '#FEF3C7' : '#FEE2E2',
                                    padding: '2px 8px',
                                    borderRadius: '9999px',
                                    fontSize: '11px'
                                }}>
                                    {pedido.pago?.estado || 'Desconocido'}
                                </span>
                            </div>
                        </div>
                        
                        {pedido.pago?.estado === 'completado' && pedido.estado !== 'cancelado' ? (
                            <button 
                                onClick={async () => { if(await confirmDialog('¿Solicitar anulación manual del pago en Niubiz? El pedido seguirá activo hasta confirmar la anulación.')) {
                                        router.post(`/admin/pedidos/${pedido.id}/reembolsar`);
                                    }
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#B91C1C'; e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 4px 12px rgba(220, 38, 38, 0.2)'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#DC2626'; e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'none'; }}
                                style={{ width: '100%', background: '#DC2626', color: 'white', border: 'none', padding: '12px', borderRadius: '8px', fontWeight: '600', fontSize: '14px', cursor: 'pointer', transition: 'all 0.2s ease', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                            >
                                <RefreshCw size={16} />
                                Solicitar anulación Niubiz
                            </button>
                        ) : pedido.pago?.estado === 'reembolso_pendiente' ? (
                            <p>Registra la evidencia de la anulación en la sección Devoluciones de dinero.</p>
                        ) : (
                            <p style={{ color: '#94A3B8', fontSize: '13px', textAlign: 'center', margin: 0, fontWeight: '500' }}>No es posible reembolsar este pedido actualmente.</p>
                        )}
                    </div>
                </div>
            </div>
            <OrderRefundPanel orderId={pedido.id} refunds={refunds} />
        </AdminLayout>
    );
}

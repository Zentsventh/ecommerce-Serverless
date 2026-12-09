import { productImageProps } from '../../../utils/productImages';
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import useDialog from '../../../Components/Admin/useDialog';
import { createPortal } from 'react-dom';
import { Head, router, usePage, Link } from '@inertiajs/react';
import {
    ChevronDown,
    Clock,
    DollarSign,
    FileText,
    Package,
    PauseCircle,
    Plus,
    Receipt,
    Search,
    ShoppingCart,
    Trash2,
    User,
    X,
} from 'lucide-react';
import AdminLayout from '../../../Layouts/AdminLayout';
import { useConfirm } from '@/Contexts/ConfirmContext';
import Swal from 'sweetalert2';
import useDocumentLookup, { fullLastName } from '../../../Hooks/useDocumentLookup';
import DocumentSearchButton from '../../../Components/DocumentSearchButton';

const fmt = (value) =>
    Number(value || 0).toLocaleString('es-PE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

export default function PosIndex({
    productos,
    metodosPago,
    categorias = [],
    ventasHoy,
    ticketsHoy,
    igv_porcentaje = 18,
}) {
    const confirmDialog = useConfirm();
    const { flash, auth } = usePage().props;

    const [carrito, setCarrito] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [metodoPagoId, setMetodoPagoId] = useState(metodosPago?.[0]?.id || '');
    const [selectedCategory, setSelectedCategory] = useState('Todas');

    const [clienteDoc, setClienteDoc] = useState('');
    const [clienteTipo, setClienteTipo] = useState('DNI');
    const [clienteNombre, setClienteNombre] = useState('');
    const [clienteApellidos, setClienteApellidos] = useState('');
    const [clienteTelefono, setClienteTelefono] = useState('');
    const [clienteCorreo, setClienteCorreo] = useState('');
    const [clienteDireccion, setClienteDireccion] = useState('');
    const clienteLookup = useDocumentLookup({
        tipo: clienteTipo,
        numero: clienteDoc,
        onFound: ({ tipo, data }) => {
            setClienteNombre(tipo === 'RUC' ? data.nombre_o_razon_social || '' : data.nombres || '');
            setClienteApellidos(tipo === 'RUC' ? '' : fullLastName(data));
            setClienteDireccion(data.direccion || '');
        },
    });

    const sellingRef = useRef(false);
    const operationRef = useRef(null);
    const [isSelling, setIsSelling] = useState(false);
    const [notice, setNotice] = useState(null);
    const notify = (text, type = 'error') => setNotice({ text, type });
    const canDiscount =
        auth?.user?.roles?.some((r) => r.nombre === 'admin') ||
        auth?.user?.permisos?.includes('pos.descontar');

    const [showPausadas, setShowPausadas] = useState(false);
    const [ventasPausadas, setVentasPausadas] = useState([]);
    const [heldBusy, setHeldBusy] = useState(false);
    const [heldError, setHeldError] = useState('');
    const heldOperation = useRef(null);
    const activeHeldId = useRef(null);
    const heldRequest = useRef(false);
    const checkoutDialog = useRef(null);
    const heldDialog = useRef(null);
    const closeCheckout = useCallback(() => setShowCheckoutModal(false), []);
    const closeHeld = useCallback(() => setShowPausadas(false), []);


    const searchInputRef = useRef(null);
    const [showCheckoutModal, setShowCheckoutModal] = useState(false);
    const [pagos, setPagos] = useState([{ metodo_pago_id: metodosPago?.[0]?.id || '', monto: 0 }]);
    const [montoRecibido, setMontoRecibido] = useState('');
    useDialog(showCheckoutModal, checkoutDialog, closeCheckout);
    useDialog(showPausadas, heldDialog, closeHeld);

    const [descuentoTipo, setDescuentoTipo] = useState('fijo');
    const [descuentoValor, setDescuentoValor] = useState('');
    const [productList, setProductList] = useState(productos || []);
    const [productError, setProductError] = useState(false);
    const [searchAttempt, setSearchAttempt] = useState(0);

    const categoriasDisponibles = useMemo(() => {
        if (categorias && categorias.length > 0) {
            return ['Todas', ...categorias];
        }
        const cats = new Set((productos || []).map((p) => p.categoria_nombre).filter(Boolean));
        return ['Todas', ...Array.from(cats)];
    }, [productos, categorias]);

    useEffect(() => {
        const controller = new AbortController();
        const fetchProducts = async () => {
            try {
                const params = new URLSearchParams();
                if (searchTerm) params.append('search', searchTerm);
                if (selectedCategory && selectedCategory !== 'Todas') {
                    params.append('categoria', selectedCategory);
                }
                const res = await fetch(`/admin/pos/buscar-productos?${params.toString()}`, {
                    signal: controller.signal,
                });
                if (!res.ok) throw new Error('search failed');
                const json = await res.json();
                if (!json.success || !Array.isArray(json.data)) throw new Error('search failed');
                setProductList(json.data);
                setProductError(false);
            } catch (e) {
                if (e?.name !== 'AbortError') setProductError(true);
            }
        };

        const timer = setTimeout(fetchProducts, 280);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [searchTerm, selectedCategory, searchAttempt]);

    const agregarAlCarrito = (producto) => {
        const idx = carrito.findIndex((i) => i.variante_id === producto.variante_id);
        if (idx >= 0) {
            if (carrito[idx].cantidad < producto.stock) {
                const updated = [...carrito];
                updated[idx].cantidad += 1;
                setCarrito(updated);
            }
        } else {
            setCarrito([
                ...carrito,
                {
                    variante_id: producto.variante_id,
                    producto_nombre: producto.nombre,
                    precio_unitario: parseFloat(producto.precio),
                    cantidad: 1,
                    stock: producto.stock,
                    imagen: producto.imagen,
                    sku: producto.sku,
                },
            ]);
        }
    };

    const cambiarCantidad = (idx, delta) => {
        const updated = [...carrito];
        const newQty = updated[idx].cantidad + delta;
        if (newQty <= 0) {
            updated.splice(idx, 1);
        } else if (newQty <= updated[idx].stock) {
            updated[idx].cantidad = newQty;
        }
        setCarrito(updated);
    };

    const eliminarItem = (idx) => {
        setCarrito(carrito.filter((_, i) => i !== idx));
    };

    useEffect(() => {
        if (carrito.length === 0) {
            activeHeldId.current = null;
            operationRef.current = null;
            setDescuentoValor('');
            setDescuentoTipo('fijo');
        }
    }, [carrito.length]);

    const subtotalBruto = carrito.reduce((sum, i) => sum + i.precio_unitario * i.cantidad, 0);
    const montoDescuento =
        descuentoTipo === 'porcentaje'
            ? subtotalBruto * (Number(descuentoValor) / 100)
            : Number(descuentoValor);
    const total = Math.max(0, subtotalBruto - montoDescuento);

    const factor = 1 + Number(igv_porcentaje) / 100;
    const subtotal = total / factor;
    const igv = total - subtotal;

    useEffect(() => {
        if (pagos.length === 1 && !showCheckoutModal) {
            setPagos([{ metodo_pago_id: metodoPagoId, monto: total }]);
        }
    }, [total, metodoPagoId]);

    const loadHeldSales = useCallback(async () => {
        try {
            const { data } = await axios.get('/admin/pos/ventas-pausadas');
            setVentasPausadas(data.data.map((row) => ({ ...row.snapshot, id: row.id, fecha: new Date(row.created_at.replace(' ', 'T')).toLocaleString('es-PE') })));
            setHeldError('');
        } catch {
            setHeldError('No se pudieron cargar las ventas en espera.');
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        const migrateLegacy = async () => {
            const key = `pos_ventas_pausadas_${auth?.user?.id}`;
            try {
                const legacy = JSON.parse(localStorage.getItem(key) || '[]');
                if (Array.isArray(legacy) && legacy.length) {
                    for (const old of legacy) {
                        const subtotal = (old.carrito || []).reduce((sum, item) => sum + Number(item.precio_unitario) * Number(item.cantidad), 0);
                        await axios.post('/admin/pos/ventas-pausadas', { operation_key: `legacy-${auth?.user?.id}-${old.id}`, snapshot: {
                            carrito: old.carrito, clienteDoc: old.clienteDoc || '', clienteNombre: old.clienteNombre || '', clienteDireccion: old.clienteDireccion || '',
                            descuentoTipo: 'fijo', descuentoValor: Math.max(0, Number((subtotal - Number(old.total || 0)).toFixed(2))), metodoPagoId: null, total: Number(old.total || 0),
                        } });
                    }
                    localStorage.removeItem(key);
                }
                if (!cancelled) await loadHeldSales();
            } catch {
                if (!cancelled) setHeldError('No se pudieron sincronizar las ventas en espera. Tus ventas locales siguen guardadas en este navegador.');
            }
        };
        migrateLegacy();
        return () => { cancelled = true; };
    }, [auth?.user?.id, loadHeldSales]);

    const pausarVenta = async () => {
        if (carrito.length === 0 || heldRequest.current) return;
        operationRef.current ||= crypto.randomUUID();
        const snapshot = { carrito, clienteTipo, clienteDoc, clienteNombre, clienteApellidos, clienteTelefono, clienteCorreo, clienteDireccion, descuentoTipo, descuentoValor: Number(descuentoValor || 0), metodoPagoId: metodoPagoId || null, total, saleOperationKey: operationRef.current };
        const fingerprint = JSON.stringify(snapshot);
        if (heldOperation.current?.fingerprint !== fingerprint) heldOperation.current = { fingerprint, key: crypto.randomUUID() };
        heldRequest.current = true;
        setHeldBusy(true);
        try {
            await axios.post('/admin/pos/ventas-pausadas', { operation_key: heldOperation.current.key, snapshot });
            if (activeHeldId.current) {
                try { await axios.delete(`/admin/pos/ventas-pausadas/${activeHeldId.current}`); } catch { /* The new copy is saved; the older copy remains available. */ }
            }
            activeHeldId.current = null; operationRef.current = null;
            heldOperation.current = null;
            setCarrito([]); setClienteTipo('DNI'); setClienteDoc(''); setClienteNombre(''); setClienteApellidos(''); setClienteTelefono(''); setClienteCorreo(''); setClienteDireccion('');
            setDescuentoValor(''); setDescuentoTipo('fijo');
            await loadHeldSales();
            notify('Venta guardada en espera.', 'success');
        } catch {
            notify('No se pudo guardar la venta en espera. El ticket sigue abierto; intenta nuevamente.');
        } finally { heldRequest.current = false; setHeldBusy(false); }
    };

    const recuperarVenta = async (sale) => {
        if (heldRequest.current) return;
        const hasCurrentTicket = carrito.length > 0 || clienteDoc || clienteNombre || clienteApellidos || clienteTelefono || clienteCorreo || clienteDireccion || descuentoValor;
        if (hasCurrentTicket && !(await confirmDialog('El ticket actual será reemplazado. Guarda o pausa primero los cambios que necesites conservar.', { title: 'Reemplazar ticket', confirmText: 'Reemplazar', tone: 'danger' }))) return;
        heldRequest.current = true; setHeldBusy(true);
        try {
            activeHeldId.current = sale.id;
            operationRef.current = sale.saleOperationKey || crypto.randomUUID();
            setCarrito(sale.carrito); setClienteTipo(sale.clienteTipo || (sale.clienteDoc?.length === 11 ? 'RUC' : 'DNI')); setClienteDoc(sale.clienteDoc || ''); setClienteNombre(sale.clienteNombre || ''); setClienteApellidos(sale.clienteApellidos || ''); setClienteTelefono(sale.clienteTelefono || ''); setClienteCorreo(sale.clienteCorreo || ''); setClienteDireccion(sale.clienteDireccion || '');
            setDescuentoTipo(sale.descuentoTipo || 'fijo'); setDescuentoValor(String(sale.descuentoValor || ''));
            if (sale.metodoPagoId) setMetodoPagoId(sale.metodoPagoId);
            setShowPausadas(false);
        } catch { notify('No se pudo recuperar la venta. Actualiza la lista e intenta nuevamente.'); }
        finally { heldRequest.current = false; setHeldBusy(false); }
    };

    const eliminarPausada = async (id) => {
        if (heldRequest.current || !(await confirmDialog('Se eliminará esta venta en espera.', { title: 'Descartar venta', confirmText: 'Descartar', tone: 'danger' }))) return;
        heldRequest.current = true; setHeldBusy(true);
        try { await axios.delete(`/admin/pos/ventas-pausadas/${id}`); setVentasPausadas((rows) => rows.filter((row) => row.id !== id)); }
        catch { notify('No se pudo descartar la venta. Intenta nuevamente.'); }
        finally { heldRequest.current = false; setHeldBusy(false); }
    };

    const iniciarCobro = () => {
        if (carrito.length === 0) return;
        setPagos([{ metodo_pago_id: metodoPagoId, monto: Number(total.toFixed(2)) }]);
        setMontoRecibido('');
        setShowCheckoutModal(true);
    };

    useEffect(() => {
        const handleKeyDown = async (e) => {
            if (showCheckoutModal || showPausadas) return;
            if (e.key === 'F2') {
                e.preventDefault();
                iniciarCobro();
            } else if (e.key === 'F4') {
                e.preventDefault();
                searchInputRef.current?.focus();
            } else if (e.key === 'F8') {
                e.preventDefault();
                pausarVenta();
            } else if (e.key === 'Escape') {
                if (showCheckoutModal || showPausadas) {
                    setShowCheckoutModal(false);
                    setShowPausadas(false);
                } else if (carrito.length > 0 && document.activeElement?.tagName !== 'INPUT') {
                    if (await confirmDialog('¿Deseas vaciar el ticket actual?', { title: 'Vaciar ticket', confirmText: 'Vaciar', tone: 'danger' })) {
                        setCarrito([]);
                        setClienteDoc('');
                        setClienteNombre('');
                        setClienteDireccion('');
                    }
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    });

    const completarVenta = () => {
        if (sellingRef.current) return;
        const sumaPagos = pagos.reduce((sum, p) => sum + Number(p.monto), 0);
        if (Math.round(sumaPagos * 100) !== Math.round(total * 100)) {
            notify(
                `La suma de los pagos (S/ ${fmt(sumaPagos)}) debe coincidir con el total (S/ ${fmt(total)}).`
            );
            return;
        }

        sellingRef.current = true;
        setIsSelling(true);
        operationRef.current ||= crypto.randomUUID();
        router.post(
            '/admin/pos/venta',
            {
                operation_key: operationRef.current,
                items: carrito.map((i) => ({
                    variante_id: i.variante_id,
                    producto_nombre: i.producto_nombre,
                    precio_unitario: i.precio_unitario,
                    cantidad: i.cantidad,
                })),
                metodo_pago_id: pagos[0]?.metodo_pago_id || metodoPagoId,
                pagos,
                tipo_comprobante: 'ticket',
                descuento: montoDescuento,
                cliente:
                    !clienteDoc && !clienteNombre && !clienteApellidos && !clienteTelefono && !clienteCorreo
                        ? null
                        : {
                              tipo_documento: clienteTipo,
                              numero_documento: clienteDoc,
                              nombre_razon_social: [clienteNombre, clienteApellidos].filter(Boolean).join(' '),
                              nombres: clienteNombre,
                              apellidos: clienteApellidos,
                              telefono: clienteTelefono,
                              correo: clienteCorreo,
                              direccion: clienteDireccion,
                          },
            },
            {
                onSuccess: (page) => {
                    if (!page.props.flash?.venta_id) return;
                    operationRef.current = null;
                    const completedHeldId = activeHeldId.current;
                    activeHeldId.current = null;
                    if (completedHeldId) axios.delete(`/admin/pos/ventas-pausadas/${completedHeldId}`).then(loadHeldSales).catch(() => notify('Venta registrada. No se pudo retirar la copia en espera; puedes descartarla manualmente.'));
                    setCarrito([]);
                    setClienteDoc('');
                    setClienteTipo('DNI');
                    setClienteNombre('');
                    setClienteApellidos('');
                    setClienteTelefono('');
                    setClienteCorreo('');
                    setClienteDireccion('');
                    setDescuentoValor('');
                    setDescuentoTipo('fijo');
                    setShowCheckoutModal(false);
                    setPagos([{ metodo_pago_id: metodosPago?.[0]?.id || '', monto: 0 }]);
                },
                onFinish: () => {
                    sellingRef.current = false;
                    setIsSelling(false);
                },
                onError: (errs) => {
                    notify('No se pudo guardar la venta:\n' + Object.values(errs).join('\n'));
                },
            }
        );
    };

    useEffect(() => {
        if (flash?.error) {
            Swal.fire({
                icon: 'error',
                title: 'Error en cobro',
                text: flash.error,
                confirmButtonColor: '#004797',
                confirmButtonText: 'Aceptar',
            });
        }
        if (flash?.success) {
            Swal.fire({
                icon: 'success',
                title: 'Venta registrada',
                text: flash.success,
                confirmButtonColor: '#004797',
                confirmButtonText: 'Aceptar',
                timer: 2800,
                timerProgressBar: true,
            });
            if (flash?.venta_id) {
                window.open(`/admin/pos/ticket/${flash.venta_id}`, '_blank');
            }
        }
    }, [flash]);

    // Barcode Scanner Listener
    useEffect(() => {
        let barcodeBuffer = '';
        let lastKeyTime = Date.now();

        const handleKeyDown = (e) => {
            if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
                if (e.key === 'Enter' && barcodeBuffer.length > 2) {
                    e.preventDefault();
                    const localMatch = productList.find((p) => p.sku === barcodeBuffer);
                    if (localMatch && localMatch.stock > 0) {
                        agregarAlCarrito(localMatch);
                        setSearchTerm('');
                    } else if (!localMatch) {
                        fetch(`/admin/pos/buscar-productos?search=${encodeURIComponent(barcodeBuffer)}`)
                            .then((r) => r.json())
                            .then((json) => {
                                if (json.success && json.data.length > 0) {
                                    const prod = json.data[0];
                                    if (prod.stock > 0) agregarAlCarrito(prod);
                                    else notify('Sin stock: ' + prod.nombre);
                                } else {
                                    notify('Código no encontrado: ' + barcodeBuffer);
                                }
                                setSearchTerm('');
                            })
                            .catch(() => {
                                notify('No se pudo consultar el producto. Comprueba la conexión e intenta nuevamente.');
                                setSearchAttempt((n) => n + 1);
                            });
                    }
                    barcodeBuffer = '';
                }
                return;
            }

            const currentTime = Date.now();
            if (currentTime - lastKeyTime > 50) {
                barcodeBuffer = '';
            }
            lastKeyTime = currentTime;

            if (e.key === 'Enter') {
                if (barcodeBuffer.length > 2) {
                    e.preventDefault();
                    const localMatch = productList.find((p) => p.sku === barcodeBuffer);
                    if (localMatch && localMatch.stock > 0) {
                        agregarAlCarrito(localMatch);
                    } else if (localMatch && localMatch.stock <= 0) {
                        notify('El producto escaneado no tiene stock: ' + localMatch.nombre);
                    } else {
                        fetch(`/admin/pos/buscar-productos?search=${barcodeBuffer}`)
                            .then((r) => r.json())
                            .then((json) => {
                                if (json.success && json.data.length > 0) {
                                    const prod = json.data[0];
                                    if (prod.stock > 0) agregarAlCarrito(prod);
                                    else notify('Sin stock: ' + prod.nombre);
                                } else {
                                    notify('Código no encontrado: ' + barcodeBuffer);
                                }
                            });
                    }
                }
                barcodeBuffer = '';
            } else if (e.key.length === 1) {
                barcodeBuffer += e.key;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [productList, carrito]);

    const totalUnits = carrito.reduce((acc, item) => acc + item.cantidad, 0);
    const faltaCobrar = Math.max(0, total - pagos.reduce((sum, p) => sum + Number(p.monto || 0), 0));
    const isSingleCash =
        pagos.length === 1 &&
        metodosPago
            ?.find((m) => String(m.id) === String(pagos[0]?.metodo_pago_id))
            ?.nombre?.toLowerCase()
            .includes('efectivo');

    return (
        <AdminLayout title="Punto de venta">
            <Head title="Punto de Venta · POS" />

            {notice && (
                <div
                    className={`panel-flash ${notice.type === 'error' ? 'is-error' : 'is-success'}`}
                    role={notice.type === 'error' ? 'alert' : 'status'}
                >
                    <span style={{ whiteSpace: 'pre-line' }}>{notice.text}</span>
                    <button
                        type="button"
                        className="panel-icon-button"
                        aria-label="Cerrar aviso"
                        onClick={() => setNotice(null)}
                    >
                        <X size={15} />
                    </button>
                </div>
            )}

            <div className="mac-products">
                {/* POS Executive Toolbar */}
                <header className="mac-page-header">
                    <div className="mac-page-heading-stack">
                        <div className="mac-page-title-group">
                            <h1 className="mac-page-title">Punto de Venta</h1>
                            <span className="mac-count-badge">Cajero: {auth?.user?.nombres || 'Activo'}</span>
                            <span className="mac-header-stats">
                                <span>F4 Buscar · F8 Pausar · F2 Cobrar</span>
                            </span>
                        </div>
                    </div>

                    <div className="mac-toolbar-actions">
                        <div className="mac-status mac-status--neutral" style={{ height: 34, padding: '0 12px' }}>
                            <span style={{ color: 'var(--mac-text-tertiary)' }}>Hoy:</span>
                            <strong style={{ color: 'var(--mac-accent)' }}>S/ {fmt(ventasHoy)}</strong>
                            <span style={{ color: 'var(--mac-text-tertiary)' }}>· {ticketsHoy} tkt</span>
                        </div>

                        {(ventasPausadas.length > 0 || heldError) && (
                            <button
                                type="button"
                                onClick={() => { setShowPausadas(true); loadHeldSales(); }}
                                className="mac-btn"
                                style={{ borderColor: 'var(--mac-accent)', color: 'var(--mac-accent)' }}
                            >
                                <Clock size={14.5} />
                                <span>En espera ({ventasPausadas.length})</span>
                            </button>
                        )}

                        <Link href="/admin/pos/historial" className="mac-btn">
                            <FileText size={14.5} />
                            <span>Historial de ventas</span>
                        </Link>
                    </div>
                </header>

                <a href="#pos-ticket" className="pos-ticket-jump">Ver ticket <span>{totalUnits} uds · S/ {fmt(total)}</span></a>
                <div className="mac-pos-shell">
                    {/* Left Column: Product Grid */}
                    <section className="mac-card mac-pos-catalog" aria-label="Catálogo de punto de venta">
                        {productError && <div className="panel-inline-error" role="alert">No se pudieron actualizar los productos. <button type="button" onClick={() => setSearchAttempt((n) => n + 1)}>Reintentar</button></div>}
                        <div className="mac-search-field pos-search-field">
                            <span className="mac-search-icon">
                                <Search size={15} />
                            </span>
                            <input
                                ref={searchInputRef}
                                type="text"
                                className="mac-search-input"
                                placeholder="Escanear código de barras o buscar por nombre / SKU…"
                                aria-label="Buscar o escanear producto"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            {searchTerm ? (
                                <button
                                    type="button"
                                    className="mac-search-clear"
                                    onClick={() => setSearchTerm('')}
                                    aria-label="Limpiar búsqueda"
                                >
                                    <X size={13} />
                                </button>
                            ) : (
                                <kbd className="mac-search-shortcut">F4</kbd>
                            )}
                        </div>

                        <div className="mac-pos-cats" role="tablist" aria-label="Categorías">
                            {categoriasDisponibles.map((cat) => (
                                <button
                                    key={cat}
                                    type="button"
                                    role="tab"
                                    aria-selected={selectedCategory === cat}
                                    className={`mac-pos-cat ${selectedCategory === cat ? 'is-active' : ''}`}
                                    onClick={() => setSelectedCategory(cat)}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>

                        <div className="mac-pos-products">
                            {productList.length > 0 ? (
                                productList.map((prod) => {
                                    const out = prod.stock <= 0;
                                    const stockMinimo = Math.max(Number(prod.stock_minimo || 0), Number(prod.stock_seguridad || 0));
                                    const low = prod.stock > 0 && stockMinimo > 0 && prod.stock <= stockMinimo;
                                    return (
                                        <button
                                            key={prod.variante_id || prod.producto_id}
                                            type="button"
                                            disabled={out}
                                            className="mac-pos-tile"
                                            onClick={() => !out && agregarAlCarrito(prod)}
                                        >
                                            <div>
                                                <div className="mac-pos-tile-img">
                                                    {prod.imagen ? (
                                                        <img
                                                            {...productImageProps(prod.imagen, 320, '100px')}
                                                            alt={prod.nombre}
                                                            loading="lazy"
                                                            onError={(e) => {
                                                                e.currentTarget.style.display = 'none';
                                                            }}
                                                        />
                                                    ) : (
                                                        <Package size={24} strokeWidth={1.5} style={{ color: '#94a3b8' }} />
                                                    )}
                                                </div>
                                                <div className="mac-pos-tile-title" style={{ marginTop: 8 }}>
                                                    {prod.nombre}
                                                </div>
                                                <div className="mac-pos-tile-sku" style={{ marginTop: 2 }}>
                                                    {prod.sku}
                                                </div>
                                            </div>

                                            <div className="mac-pos-tile-foot">
                                                <span className="mac-pos-tile-price">
                                                    S/ {fmt(prod.precio)}
                                                </span>
                                                <span
                                                    className={`mac-status mac-status--${
                                                        out ? 'danger' : low ? 'warn' : 'ok'
                                                    }`}
                                                    style={{ height: 19, padding: '0 6px', fontSize: 10.5 }}
                                                >
                                                    {prod.stock}
                                                </span>
                                            </div>
                                        </button>
                                    );
                                })
                            ) : (
                                <div className="mac-empty-state" style={{ gridColumn: '1 / -1' }}>
                                    <div className="mac-empty-icon">
                                        <Package size={20} />
                                    </div>
                                    <h3 className="mac-empty-title">Sin coincidencias</h3>
                                    <p className="mac-empty-desc">
                                        No encontramos productos disponibles con ese criterio.
                                    </p>
                                </div>
                            )}
                        </div>
                    </section>

                    {/* Right Column: Ticket Drawer */}
                    <aside id="pos-ticket" className="mac-card mac-pos-ticket" aria-label="Ticket de venta actual">
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                paddingBottom: 11,
                                borderBottom: '1px solid var(--mac-divider)',
                                marginBottom: 10,
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <span className="mac-kpi-icon" style={{ width: 28, height: 28, borderRadius: 7 }}>
                                    <Receipt size={15} />
                                </span>
                                <strong style={{ fontSize: 13.5, fontWeight: 600 }}>Ticket de venta</strong>
                                {totalUnits > 0 && (
                                    <span className="mac-count-badge">{totalUnits} uds</span>
                                )}
                            </div>
                            {carrito.length > 0 && (
                                <button
                                    type="button"
                                    className="mac-btn mac-btn--ghost"
                                    style={{ height: 26, padding: '0 8px', fontSize: 11.5 }}
                                    onClick={() => setCarrito([])}
                                >
                                    Vaciar
                                </button>
                            )}
                        </div>

                        {/* Line Items */}
                        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', marginBottom: 10 }}>
                            {carrito.length === 0 ? (
                                <div className="mac-empty-state" style={{ padding: '32px 12px' }}>
                                    <div className="mac-empty-icon">
                                        <ShoppingCart size={20} />
                                    </div>
                                    <h3 className="mac-empty-title">Ticket vacío</h3>
                                    <p className="mac-empty-desc">
                                        Selecciona productos del catálogo o escanea un código de barras.
                                    </p>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                    {carrito.map((item, index) => (
                                        <div
                                            key={item.variante_id || index}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 8,
                                                padding: '8px 0',
                                                borderBottom: '1px solid var(--mac-divider)',
                                            }}
                                        >
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div
                                                    style={{
                                                        fontSize: 12.5,
                                                        fontWeight: 560,
                                                        color: 'var(--mac-text-primary)',
                                                        whiteSpace: 'nowrap',
                                                        overflow: 'hidden',
                                                        textOverflow: 'ellipsis',
                                                    }}
                                                    title={item.producto_nombre}
                                                >
                                                    {item.producto_nombre}
                                                </div>
                                                <div style={{ fontSize: 11, color: 'var(--mac-text-tertiary)', fontVariantNumeric: 'tabular-nums' }}>
                                                    S/ {fmt(item.precio_unitario)} c/u
                                                </div>
                                            </div>

                                            <div className="mac-pos-stepper">
                                                <button type="button" onClick={() => cambiarCantidad(index, -1)} aria-label="Disminuir">
                                                    −
                                                </button>
                                                <span>{item.cantidad}</span>
                                                <button type="button" onClick={() => cambiarCantidad(index, 1)} aria-label="Aumentar">
                                                    +
                                                </button>
                                            </div>

                                            <div
                                                style={{
                                                    minWidth: 68,
                                                    textAlign: 'right',
                                                    fontSize: 12.5,
                                                    fontWeight: 600,
                                                    fontVariantNumeric: 'tabular-nums',
                                                }}
                                            >
                                                S/ {fmt(item.precio_unitario * item.cantidad)}
                                            </div>

                                            <button
                                                type="button"
                                                className="mac-icon-action"
                                                onClick={() => eliminarItem(index)}
                                                aria-label="Quitar ítem"
                                            >
                                                <Trash2 size={13.5} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Customer + Discount + Totals */}
                        <div style={{ borderTop: '1px solid var(--mac-divider)', paddingTop: 11 }}>
                            {/* Optional Customer Lookup */}
                            <div
                                style={{
                                    padding: '9px 10px',
                                    borderRadius: 9,
                                    background: 'var(--mac-input-bg)',
                                    border: '1px solid var(--mac-divider)',
                                    marginBottom: 10,
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 600, color: 'var(--mac-text-secondary)' }}>
                                        <User size={13} style={{ color: 'var(--mac-accent)' }} />
                                        Cliente
                                    </span>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr auto', gap: 6 }}>
                                    <select aria-label="Tipo de documento del cliente" value={clienteTipo} onChange={(e) => { setClienteTipo(e.target.value); setClienteDoc(''); setClienteNombre(''); setClienteApellidos(''); setClienteTelefono(''); setClienteCorreo(''); setClienteDireccion(''); }} className="mac-select" style={{ height: 30, fontSize: 11 }}>
                                        <option value="DNI">DNI</option>
                                        <option value="CE">CE</option>
                                        <option value="PAS">PAS</option>
                                        <option value="RUC">RUC</option>
                                        <option value="OTRO">OTRO</option>
                                    </select>
                                    <input
                                        type="text"
                                        inputMode={['DNI', 'RUC'].includes(clienteTipo) ? 'numeric' : 'text'}
                                        maxLength={clienteTipo === 'RUC' ? 11 : clienteTipo === 'DNI' ? 8 : 20}
                                        placeholder={clienteTipo === 'RUC' ? '11 dígitos' : clienteTipo === 'DNI' ? '8 dígitos' : 'Número de documento'}
                                        value={clienteDoc}
                                        onChange={(e) => {
                                            const value = ['DNI', 'RUC'].includes(clienteTipo) ? e.target.value.replace(/\D/g, '') : e.target.value;
                                            setClienteDoc(value.slice(0, clienteTipo === 'RUC' ? 11 : clienteTipo === 'DNI' ? 8 : 20));
                                            setClienteNombre('');
                                            setClienteApellidos('');
                                            setClienteTelefono('');
                                            setClienteCorreo('');
                                            setClienteDireccion('');
                                        }}
                                        className="mac-input"
                                        style={{ height: 30, fontSize: 12, padding: '0 9px' }}
                                    />
                                    <DocumentSearchButton lookup={clienteLookup} style={{ height: 30, fontSize: 11, padding: '0 10px' }} />
                                </div>
                                {clienteLookup.status && <div role="status" style={{ fontSize: 11, marginTop: 4 }}>{clienteLookup.status.text}</div>}
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>
                                    <input
                                        type="text"
                                        placeholder={clienteTipo === 'RUC' ? 'Razón social' : 'Nombres'}
                                        value={clienteNombre}
                                        onChange={(e) => setClienteNombre(e.target.value)}
                                        className="mac-input"
                                        style={{ height: 30, fontSize: 12, padding: '0 9px' }}
                                    />
                                    {clienteTipo !== 'RUC' && <input type="text" placeholder="Apellidos" value={clienteApellidos} onChange={(e) => setClienteApellidos(e.target.value)} className="mac-input" style={{ height: 30, fontSize: 12, padding: '0 9px' }} />}
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>
                                    <input type="tel" placeholder="Celular" value={clienteTelefono} onChange={(e) => setClienteTelefono(e.target.value)} className="mac-input" style={{ height: 30, fontSize: 12, padding: '0 9px' }} />
                                    <input type="email" placeholder="Correo" value={clienteCorreo} onChange={(e) => setClienteCorreo(e.target.value)} className="mac-input" style={{ height: 30, fontSize: 12, padding: '0 9px' }} />
                                </div>
                            </div>

                            {/* Discount + Payment Method */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 10 }}>
                                <div style={{ display: 'flex', gap: 4 }}>
                                    <select
                                        value={descuentoTipo}
                                        onChange={(e) => setDescuentoTipo(e.target.value)}
                                        disabled={!canDiscount}
                                        className="mac-select"
                                        style={{ width: 64, height: 31, padding: '0 8px', fontSize: 11.5 }}
                                        aria-label="Tipo de descuento"
                                    >
                                        <option value="fijo">S/</option>
                                        <option value="porcentaje">%</option>
                                    </select>
                                    <input
                                        type="number"
                                        min="0"
                                        step={descuentoTipo === 'porcentaje' ? '1' : '0.50'}
                                        placeholder="Desc."
                                        value={descuentoValor}
                                        disabled={!canDiscount}
                                        onChange={(e) => setDescuentoValor(e.target.value)}
                                        className="mac-input"
                                        style={{ height: 31, fontSize: 12, padding: '0 8px' }}
                                    />
                                </div>

                                <div className="mac-select-wrap" style={{ minWidth: 0 }}>
                                    <select
                                        value={metodoPagoId}
                                        onChange={(e) => setMetodoPagoId(e.target.value)}
                                        className="mac-select"
                                        style={{ height: 31, fontSize: 12 }}
                                        aria-label="Método de pago principal"
                                    >
                                        {metodosPago?.map((m) => (
                                            <option key={m.id} value={m.id}>
                                                {m.nombre}
                                            </option>
                                        ))}
                                    </select>
                                    <span className="mac-select-chevron">
                                        <ChevronDown size={13} />
                                    </span>
                                </div>
                            </div>

                            {/* Breakdown */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--mac-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span>Gravado (sin IGV)</span>
                                    <span>S/ {fmt(subtotal)}</span>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                    <span>IGV ({igv_porcentaje}%)</span>
                                    <span>S/ {fmt(igv)}</span>
                                </div>
                                {montoDescuento > 0 && (
                                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--mac-accent)', fontWeight: 600 }}>
                                        <span>Descuento aplicado</span>
                                        <span>− S/ {fmt(montoDescuento)}</span>
                                    </div>
                                )}
                            </div>

                            <div className="mac-pos-total-banner">
                                <span style={{ fontSize: 12, fontWeight: 650, letterSpacing: '0.04em', color: 'var(--mac-text-secondary)' }}>
                                    TOTAL A PAGAR
                                </span>
                                <span style={{ fontSize: 20, fontWeight: 700, color: 'var(--mac-accent)', fontVariantNumeric: 'tabular-nums' }}>
                                    S/ {fmt(total)}
                                </span>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '0.85fr 1.35fr', gap: 8 }}>
                                <button
                                    type="button"
                                    className="mac-btn"
                                    disabled={carrito.length === 0 || heldBusy}
                                    onClick={pausarVenta}
                                    style={{ height: 38 }}
                                >
                                    <PauseCircle size={15} />
                                    <span>Pausar (F8)</span>
                                </button>
                                <button
                                    type="button"
                                    className="mac-btn mac-btn--primary"
                                    disabled={carrito.length === 0}
                                    onClick={iniciarCobro}
                                    style={{ height: 38, fontWeight: 600 }}
                                >
                                    <ShoppingCart size={15} />
                                    <span>Cobrar (F2)</span>
                                </button>
                            </div>
                        </div>
                    </aside>
                </div>
            </div>

            {/* Checkout / Split Payment Liquid Glass Modal */}
            {showCheckoutModal &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        className="mac-modal-backdrop"
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget) setShowCheckoutModal(false);
                        }}
                    >
                        <div
                            className="mac-quicklook mac-pos-dialog"
                            ref={checkoutDialog}
                            tabIndex={-1}
                            style={{ maxWidth: 440 }}
                            role="dialog"
                            aria-modal="true"
                            aria-label="Confirmar cobro"
                        >
                            <header className="mac-quicklook-bar">
                                <span className="mac-quicklook-title">Confirmar cobro de venta</span>
                                <button
                                    type="button"
                                    className="mac-icon-action"
                                    onClick={() => setShowCheckoutModal(false)}
                                    aria-label="Cerrar"
                                >
                                    <X size={15} />
                                </button>
                            </header>

                            <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
                                <div
                                    style={{
                                        padding: '14px 16px',
                                        borderRadius: 12,
                                        background: 'var(--mac-accent-soft)',
                                        border: '1px solid rgba(0, 71, 151, 0.16)',
                                        textAlign: 'center',
                                    }}
                                >
                                    <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.05em', color: 'var(--mac-text-tertiary)' }}>
                                        IMPORTE TOTAL
                                    </div>
                                    <div style={{ fontSize: 28, fontWeight: 750, color: 'var(--mac-accent)', fontVariantNumeric: 'tabular-nums', marginTop: 2 }}>
                                        S/ {fmt(total)}
                                    </div>
                                </div>

                                <div>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                        <span className="mac-label">Distribución de pago</span>
                                        <button
                                            type="button"
                                            className="mac-btn mac-btn--ghost"
                                            style={{ height: 25, padding: '0 8px', fontSize: 11.5, color: 'var(--mac-accent)' }}
                                            onClick={() =>
                                                setPagos([
                                                    ...pagos,
                                                    { metodo_pago_id: metodosPago?.[0]?.id || '', monto: Number(faltaCobrar.toFixed(2)) },
                                                ])
                                            }
                                        >
                                            <Plus size={12.5} /> Pago mixto
                                        </button>
                                    </div>

                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                        {pagos.map((pago, index) => (
                                            <div key={index} style={{ display: 'flex', gap: 8 }}>
                                                <div className="mac-select-wrap" style={{ flex: 1, minWidth: 0 }}>
                                                    <select
                                                        value={pago.metodo_pago_id}
                                                        onChange={(e) => {
                                                            const nuevos = [...pagos];
                                                            nuevos[index].metodo_pago_id = e.target.value;
                                                            setPagos(nuevos);
                                                        }}
                                                        className="mac-select"
                                                    >
                                                        {metodosPago?.map((m) => (
                                                            <option key={m.id} value={m.id}>
                                                                {m.nombre}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <span className="mac-select-chevron">
                                                        <ChevronDown size={13} />
                                                    </span>
                                                </div>

                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    value={pago.monto}
                                                    onChange={(e) => {
                                                        const nuevos = [...pagos];
                                                        nuevos[index].monto = e.target.value;
                                                        setPagos(nuevos);
                                                    }}
                                                    className="mac-input"
                                                    style={{ width: 112, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
                                                />

                                                {pagos.length > 1 && (
                                                    <button
                                                        type="button"
                                                        className="mac-icon-action"
                                                        onClick={() => setPagos(pagos.filter((_, i) => i !== index))}
                                                        aria-label="Eliminar línea de pago"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {faltaCobrar > 0.009 && (
                                    <div className="mac-kv" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span className="mac-kv-label" style={{ margin: 0 }}>Pendiente por cubrir</span>
                                        <span className="mac-kv-value" style={{ color: 'var(--mac-danger)' }}>
                                            S/ {fmt(faltaCobrar)}
                                        </span>
                                    </div>
                                )}

                                {isSingleCash && (
                                    <div className="mac-kv" style={{ padding: 12 }}>
                                        <span className="mac-kv-label" style={{ marginBottom: 8 }}>
                                            Calculadora rápida de efectivo y vuelto
                                        </span>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginBottom: 10 }}>
                                            {[
                                                { label: 'Exacto', val: Number(total.toFixed(2)) },
                                                { label: 'S/ 20', val: 20 },
                                                { label: 'S/ 50', val: 50 },
                                                { label: 'S/ 100', val: 100 },
                                            ].map((btn) => (
                                                <button
                                                    key={btn.label}
                                                    type="button"
                                                    className="mac-btn"
                                                    style={{ height: 28, padding: 0, fontSize: 11.5 }}
                                                    onClick={() => setMontoRecibido(btn.val)}
                                                >
                                                    {btn.label}
                                                </button>
                                            ))}
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, alignItems: 'center' }}>
                                            <div>
                                                <span className="mac-kv-label">Efectivo recibido</span>
                                                <input
                                                    type="number"
                                                    step="0.10"
                                                    value={montoRecibido}
                                                    onChange={(e) => setMontoRecibido(e.target.value)}
                                                    placeholder="0.00"
                                                    className="mac-input"
                                                    style={{ height: 32 }}
                                                />
                                            </div>
                                            <div style={{ textAlign: 'right' }}>
                                                <span className="mac-kv-label">Vuelto a entregar</span>
                                                <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--mac-success)', fontVariantNumeric: 'tabular-nums' }}>
                                                    S/ {Number(montoRecibido) >= total ? fmt(Number(montoRecibido) - total) : '0.00'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <footer className="mac-quicklook-footer">
                                <button type="button" className="mac-btn" onClick={() => setShowCheckoutModal(false)}>
                                    Cancelar
                                </button>
                                <button
                                    type="button"
                                    className="mac-btn mac-btn--primary"
                                    disabled={isSelling}
                                    onClick={completarVenta}
                                >
                                    <DollarSign size={15} />
                                    <span>{isSelling ? 'Procesando…' : 'Emitir ticket y cobrar'}</span>
                                </button>
                            </footer>
                        </div>
                    </div>,
                    document.body
                )}

            {/* Paused Sales Modal */}
            {showPausadas &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        className="mac-modal-backdrop"
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget) setShowPausadas(false);
                        }}
                    >
                        <div className="mac-quicklook mac-pos-dialog" ref={heldDialog} tabIndex={-1} style={{ maxWidth: 480 }} role="dialog" aria-modal="true" aria-label="Ventas en espera">
                            <header className="mac-quicklook-bar">
                                <span className="mac-quicklook-title">Ventas pausadas en espera ({ventasPausadas.length})</span>
                                <button type="button" className="mac-icon-action" onClick={() => setShowPausadas(false)} aria-label="Cerrar ventas en espera">
                                    <X size={15} />
                                </button>
                            </header>

                            <div style={{ padding: 18, maxHeight: '65vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
                                {heldError && <div className="panel-inline-error" role="alert">{heldError} <button type="button" onClick={() => window.location.reload()}>Reintentar</button></div>}
                                {ventasPausadas.length === 0 ? (
                                    <p style={{ textAlign: 'center', color: 'var(--mac-text-tertiary)', margin: '18px 0' }}>
                                        No hay tickets en espera.
                                    </p>
                                ) : (
                                    ventasPausadas.map((vp) => (
                                        <div
                                            key={vp.id}
                                            className="mac-kv"
                                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '11px 13px' }}
                                        >
                                            <div style={{ minWidth: 0 }}>
                                                <div style={{ fontSize: 12.5, fontWeight: 600 }}>{vp.fecha}</div>
                                                <div style={{ fontSize: 11.5, color: 'var(--mac-text-tertiary)', marginTop: 2 }}>
                                                    {vp.carrito.length} {vp.carrito.length === 1 ? 'ítem' : 'ítems'} ·{' '}
                                                    <strong style={{ color: 'var(--mac-accent)' }}>S/ {fmt(vp.total)}</strong>
                                                    {vp.clienteNombre ? ` · ${vp.clienteNombre}` : ''}
                                                </div>
                                            </div>
                                            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                                                <button
                                                    type="button"
                                                    className="mac-icon-action"
                                                    disabled={heldBusy}
                                                    aria-label="Descartar venta en espera"
                                                    onClick={() => eliminarPausada(vp.id)}
                                                    title="Descartar"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="mac-btn mac-btn--primary"
                                                    style={{ height: 29, padding: '0 11px', fontSize: 12 }}
                                                    disabled={heldBusy}
                                                    onClick={() => recuperarVenta(vp)}
                                                >
                                                    Retomar
                                                </button>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            <footer className="mac-quicklook-footer" style={{ justifyContent: 'flex-end' }}>
                                <button type="button" className="mac-btn" onClick={() => setShowPausadas(false)}>
                                    Cerrar
                                </button>
                            </footer>
                        </div>
                    </div>,
                    document.body
                )}
        </AdminLayout>
    );
}

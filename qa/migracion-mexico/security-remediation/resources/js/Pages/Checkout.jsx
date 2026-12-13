import { loadCulqiCheckout } from '../utils/culqiCheckout';
import useDocumentLookup, { fullLastName } from '../Hooks/useDocumentLookup';
import React, { useState, useEffect, useRef } from 'react';
import { usePage } from '@inertiajs/react';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

function MapUpdater({ center }) {
    const map = useMap();
    useEffect(() => {
        map.setView([center.lat, center.lng], map.getZoom());
    }, [center, map]);
    return null;
}
import CheckoutFlow from '../Components/Home/CheckoutFlow';
import axios from 'axios';
import Swal from 'sweetalert2';
import { LIMA_DISTRICTS, resolveLimaDistrictFromNominatim } from '../utils/limaDistricts';
import '../../css/home/base.css';
import '../../css/home/header.css';
import '../../css/home/checkout.css';

const LIMA_DISTRITOS = [...LIMA_DISTRICTS].sort();

export default function Checkout({ cart = [], total = 0, loyaltyPoints = 0, savedAddress = null, pickupLocations = [], googleMapsKey }) {
    const { auth, flash, globalConfig } = usePage().props;
    const user = auth?.user;

    // Si no hay items en props directos, usamos el formato de estructura del array
    const cartItems = Array.isArray(cart) ? cart : cart.items || Object.values(cart || {});
    const baseCartTotal =
        total || cartItems.reduce((acc, item) => acc + item.precio * item.cantidad, 0);

    // Estados
    const [step, setStep] = useState(1);
    useEffect(() => {
        if (step > 1) axios.post('/api/checkout/step-metric', { event: step === 2 ? 'checkout_review' : 'checkout_payment' }).catch(() => {});
    }, [step]);

    // Estado Dirección
    const [addressSaved, setAddressSaved] = useState(false);
    const [addressData, setAddressData] = useState({
        tipo: 'Casa',
        direccion: savedAddress?.direccion || user?.direccion || '',
        distrito: savedAddress?.distrito || user?.distrito || '',
        codigo_postal: savedAddress?.codigo_postal || '',
        referencia: savedAddress?.referencia || user?.referencia || '',
        receptor: 'Seré yo',
        nombres: user ? user.nombres : '',
        apellidos: user ? user.apellidos || '' : '',
        tipoDoc: 'DNI',
        doc: user?.dni || '',
        celular: user?.telefono || '',
        guardarDireccion: true,
        pickup_location_id: pickupLocations[0]?.id || '',
    });

    const [isCreating, setIsCreating] = useState(false);

    // Estado Entrega
    const [deliveryType, setDeliveryType] = useState('domicilio');
    const [apiShippingCost, setApiShippingCost] = useState(0);
    const [shippingInfo, setShippingInfo] = useState(null);
    const [isCalculatingShipping, setIsCalculatingShipping] = useState(false);
    const [shippingCalculated, setShippingCalculated] = useState(false);
    const [deliveryCalcError, setDeliveryCalcError] = useState(null);
    const shippingAbortRef = useRef(null);

    // Estado Contacto de confirmación
    const [facturacionData, setFacturacionData] = useState({
        comprobante: 'Ticket',
        cambiarDatos: false,
        nombres: user ? `${user.nombres} ${user.apellidos || ''}`.trim() : '',
        dni: /^[0-9]{8}$/.test(user?.dni || '') ? user.dni : '',
        email: user?.email || '',
    });

    const [billingConfirmed, setBillingConfirmed] = useState(Boolean(user?.email));
    const [addressError, setAddressError] = useState(null);

    const handleFacturacionChange = (field, value) => {
        setBillingConfirmed(false);
        setFacturacionData((prev) => ({ ...prev, [field]: value }));
    };

    const [culqiSession, setCulqiSession] = useState(null);
    const [culqiMethod, setCulqiMethod] = useState('card');
    const paymentProvider = 'culqi';
    const [culqiError, setCulqiError] = useState(null);
    const [isFetchingCulqi, setIsFetchingCulqi] = useState(false);
    const [isProcessingCulqi, setIsProcessingCulqi] = useState(false);
    const culqiCheckoutRef = useRef(null);
    const culqiContext = useRef(null);
    const [paymentRetry, setPaymentRetry] = useState(0);
    const paymentRequests = useRef(Promise.resolve());

    // Estado Cupón
    const [couponCode, setCouponCode] = useState('');
    const [appliedCoupon, setAppliedCoupon] = useState(null);
    const [couponMessage, setCouponMessage] = useState(null);
    const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

    // Puntos de fidelidad
    const [usePoints, setUsePoints] = useState(false);

    useEffect(() => {
        // Restore a draft only for its owner; never restore completed steps or cached tariffs.
        const owner = String(user?.id ?? 'guest');
        if (sessionStorage.getItem('checkout_customer') !== owner) {
            ['checkout_address', 'checkout_delivery', 'checkout_shipping_cost'].forEach(key => sessionStorage.removeItem(key));
            return;
        }
        try {
            const parsed = JSON.parse(sessionStorage.getItem('checkout_address') || 'null');
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                setAddressData(previous => ({ ...previous, ...Object.fromEntries(Object.keys(previous)
                    .filter(key => typeof parsed[key] === typeof previous[key] && ['string', 'boolean'].includes(typeof parsed[key])).map(key => [key, parsed[key]])) }));
            }
        } catch { sessionStorage.removeItem('checkout_address'); }
        const delivery = sessionStorage.getItem('checkout_delivery');
        if (delivery === 'domicilio' || (delivery === 'tienda' && pickupLocations.length > 0)) setDeliveryType(delivery);
    }, []);

    const handleAddressChange = (field, value) => {
        setAddressError(null);
        setAddressData((prev) => ({ ...prev, [field]: value }));
    };

    const documentLookup = useDocumentLookup({
        tipo: addressData.tipoDoc,
        numero: addressData.doc,
        onFound: ({ data }) => setAddressData((prev) => ({
            ...prev,
            nombres: data.nombres || prev.nombres,
            apellidos: fullLastName(data) || prev.apellidos,
        })),
    });

    // Cálculo automático de costo de delivery en tiempo real
    const calculateShippingAuto = async (address, currentDeliveryType) => {
        if (currentDeliveryType === 'tienda') {
            setApiShippingCost(0);
            setShippingInfo({ source: 'pickup', courier: 'Retiro en tienda', test: false });
            setShippingCalculated(true);
            setIsCalculatingShipping(false);
            setDeliveryCalcError(null);
            return;
        }

        if (!address?.distrito || !LIMA_DISTRITOS.includes(address.distrito)) {
            setApiShippingCost(0);
            setShippingInfo(null);
            setShippingCalculated(false);
            setIsCalculatingShipping(false);
            setDeliveryCalcError(null);
            return;
        }

        if (shippingAbortRef.current) {
            shippingAbortRef.current.abort();
        }
        const abortController = new AbortController();
        shippingAbortRef.current = abortController;

        setIsCalculatingShipping(true);
        setDeliveryCalcError(null);

        try {
            const payload = {
                address: {
                    ...address,
                    departamento: 'LIMA',
                    provincia: 'LIMA',
                    codigo_postal: /^[0-9]{5}$/.test(address.codigo_postal || '') ? address.codigo_postal : null,
                },
            };
            const res = await axios.post('/api/shipping/calculate', payload, {
                signal: abortController.signal,
            });
            const data = res.data;
            if (Number.isFinite(Number(data.costo)) && data.costo != null && Number(data.costo) >= 0) {
                setApiShippingCost(Number(data.costo));
                setShippingInfo(data);
                setShippingCalculated(true);
                setDeliveryCalcError(null);
                sessionStorage.setItem('checkout_shipping_cost', String(data.costo));
            } else {
                setDeliveryCalcError('No pudimos calcular la tarifa de entrega.');
            }
        } catch (err) {
            if (axios.isCancel(err) || err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
                return;
            }
            const msg = err.response?.data?.errors
                ? Object.values(err.response.data.errors).flat()[0]
                : (err.response?.data?.message || err.message || 'Error al calcular entrega');
            setDeliveryCalcError(msg);
            setShippingCalculated(false);
        } finally {
            if (shippingAbortRef.current === abortController) {
                setIsCalculatingShipping(false);
            }
        }
    };

    useEffect(() => {
        if (deliveryType === 'tienda') {
            calculateShippingAuto(addressData, 'tienda');
            return;
        }

        if (!addressData.distrito || !LIMA_DISTRITOS.includes(addressData.distrito)) {
            setApiShippingCost(0);
            setShippingInfo(null);
            setShippingCalculated(false);
            setIsCalculatingShipping(false);
            setDeliveryCalcError(null);
            return;
        }

        const timer = setTimeout(() => {
            calculateShippingAuto(addressData, deliveryType);
        }, 250);

        return () => clearTimeout(timer);
    }, [deliveryType, addressData.distrito, addressData.direccion, addressData.codigo_postal]);

    const defaultCenter = { lat: -12.046374, lng: -77.042793 };
    const [mapCenter, setMapCenter] = useState(defaultCenter);
    const [coordInput, setCoordInput] = useState('');
    const [mapError, setMapError] = useState('');

    // Algoritmo de búsqueda de dirección (Nominatim - OpenStreetMap, 100% GRATIS)
    const buscarEnMapa = async () => {
        setMapError('');
        if (!addressData.direccion || !addressData.distrito) {
            setMapError('Por favor ingresa tu Dirección y Distrito para buscar en el mapa.');
            return;
        }
        const query = `${addressData.direccion}, ${addressData.distrito}, Lima, Peru`;
        try {
            const res = await fetch(
                `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&countrycodes=pe&limit=1`,
                {
                    headers: { 'Accept-Language': 'es' },
                }
            );
            const data = await res.json();
            if (data && data.length > 0) {
                setMapCenter({ lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) });
            } else {
                setMapError(
                    'No pudimos ubicar la dirección exacta. Intenta con GPS o mueve el pin manualmente.'
                );
            }
        } catch (e) {
            setMapError('Error al buscar dirección. Intenta con el botón GPS.');
        }
    };

    // GPS: Detectar ubicación automática del dispositivo
    const [loadingGps, setLoadingGps] = useState(false);
    const usarGPS = () => {
        setMapError('');
        if (!navigator.geolocation) {
            setMapError('Tu navegador no soporta geolocalización.');
            return;
        }
        setLoadingGps(true);
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                setMapCenter({ lat, lng });
                // Reverse geocoding con Nominatim para autocompletar dirección
                try {
                    const res = await fetch(
                        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
                        {
                            headers: { 'Accept-Language': 'es' },
                        }
                    );
                    const data = await res.json();
                    if (data && data.address) {
                        const addr = data.address;
                        const road = addr.road || addr.pedestrian || addr.footway || '';
                        const houseNumber = addr.house_number || '';
                        const suburb = addr.suburb || addr.neighbourhood || '';
                        const fullAddr = [road, houseNumber, suburb].filter(Boolean).join(', ');
                        if (fullAddr) {
                            handleAddressChange('direccion', fullAddr);
                        }
                        // Detectar distrito oficial de Lima Metropolitana (incluyendo centros poblados como Huaycán -> Ate)
                        const { district: match } = resolveLimaDistrictFromNominatim(data, LIMA_DISTRITOS);
                        if (match) {
                            handleAddressChange('distrito', match);
                        }
                    }
                } catch (e) {
                    // Reverse geocoding falló, pero la ubicación GPS sí se obtuvo
                }
                setLoadingGps(false);
            },
            (error) => {
                setLoadingGps(false);
                if (error.code === 1) {
                    setMapError('Permiso de ubicación denegado. Activa el GPS en tu navegador.');
                } else {
                    setMapError('No se pudo obtener tu ubicación. Intenta buscar manualmente.');
                }
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    };

    const aplicarCoordenadas = () => {
        setMapError('');
        // Formato esperado: -12.047778761857543, -77.05840290487406
        const parts = coordInput.split(',');
        if (parts.length === 2) {
            const lat = parseFloat(parts[0].trim());
            const lng = parseFloat(parts[1].trim());
            if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
                setMapCenter({ lat, lng });
            } else {
                setMapError('Ingresa una latitud entre −90 y 90 y una longitud entre −180 y 180.');
            }
        } else {
            setMapError('Formato inválido. Debe ser: Latitud, Longitud');
        }
    };

    const handleAddressSubmit = async () => {
        if (isCreating || loadingGps) return;
        setAddressError(null);
        const required = ['nombres', 'apellidos', 'doc', 'celular', ...(deliveryType === 'domicilio' ? ['direccion', 'distrito'] : [])];
        const emailClean = String(facturacionData.email || '').trim();
        if (required.some(key => !String(addressData[key] || '').trim()) || !/^9[0-9]{8}$/.test(addressData.celular)
            || (addressData.tipoDoc === 'DNI' && !/^[0-9]{8}$/.test(addressData.doc))
            || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailClean)) {
            setAddressError('Completa todos los campos obligatorios, un correo válido, documento y celular de 9 dígitos.');
            return;
        }
        if (deliveryType === 'domicilio' && !LIMA_DISTRITOS.includes(addressData.distrito)) {
            setAddressError('Selecciona un distrito de Lima de la lista.');
            return;
        }
        setIsCreating(true);
        try {
            if (deliveryType === 'domicilio') {
                const validation = (await axios.post('/api/shipping/validate-address', addressData)).data;
                if (!validation.is_valid) throw new Error('No pudimos validar la dirección. Revisa los datos.');
                const data = (await axios.post('/api/shipping/calculate', {
                    address: {
                        ...addressData,
                        departamento: 'LIMA',
                        provincia: 'LIMA',
                        codigo_postal: /^[0-9]{5}$/.test(addressData.codigo_postal || '') ? addressData.codigo_postal : null,
                    },
                })).data;
                if (!Number.isFinite(Number(data.costo)) || data.costo == null || Number(data.costo) < 0) throw new Error('No pudimos confirmar el costo de envío.');
                setApiShippingCost(Number(data.costo));
                setShippingInfo(data);
                setShippingCalculated(true);
            } else {
                setApiShippingCost(0);
                setShippingInfo({ source: 'pickup', courier: 'Retiro en tienda', test: false });
            }
            setFacturacionData(previous => ({ ...previous,
                email: emailClean,
                nombres: previous.cambiarDatos ? previous.nombres : `${addressData.nombres} ${addressData.apellidos}`.trim(),
                dni: previous.cambiarDatos ? previous.dni : addressData.tipoDoc === 'DNI' ? addressData.doc : '',
            }));
            setBillingConfirmed(true);
            setAddressSaved(true);
            setStep(3);
            sessionStorage.setItem('checkout_customer', String(user?.id ?? 'guest'));
            sessionStorage.setItem('checkout_address', JSON.stringify({ ...addressData, coordinates: mapCenter }));
            sessionStorage.setItem('checkout_delivery', deliveryType);
        } catch (error) {
            setAddressError(error.response?.data?.errors ? Object.values(error.response.data.errors).flat()[0]
                : error.message && !error.isAxiosError ? error.message : 'No pudimos confirmar la entrega. Reintenta antes de continuar.');
        } finally { setIsCreating(false); }
    };

    const paymentKey = JSON.stringify({ cartItems, deliveryType, addressData, facturacionData, coupon: appliedCoupon?.codigo || '', usePoints });
    useEffect(() => {
        let cancelled = false;
        setCulqiSession(null);
        setCulqiError(null);
        if (step !== 3 || !billingConfirmed) { setIsFetchingCulqi(false); return; }
        setIsFetchingCulqi(true);
        const timer = setTimeout(() => {
            paymentRequests.current = paymentRequests.current.catch(() => {}).then(async () => {
                if (cancelled) return;
                const isCurrent = () => !cancelled;
                await fetchCulqiSession(appliedCoupon?.codigo || '', isCurrent, paymentKey);
            });
        }, 350);
        return () => { cancelled = true; clearTimeout(timer); };
    }, [step, paymentKey, paymentRetry, billingConfirmed]);

    useEffect(() => {
        if (culqiSession?.methods?.[culqiMethod]) return;
        if (culqiSession?.methods?.card) setCulqiMethod('card');
        else if (culqiSession?.methods?.yape) setCulqiMethod('yape');
    }, [culqiSession]);

    useEffect(() => {
        const onThreeDsMessage = async (event) => {
            if (event.origin !== window.location.origin || !culqiContext.current) return;
            const response = event.data;
            if (!response || typeof response !== 'object') return;
            if (response.error) {
                setCulqiError('No se pudo completar la autenticación bancaria. Puedes volver a intentarlo o contactar con ayuda.');
                setIsProcessingCulqi(false);
                return;
            }
            if (!response.parameters3DS) return;
            const { token, deviceId, quote, method } = culqiContext.current;
            await submitCulqiPayment(token, deviceId, response.parameters3DS, quote, method);
        };
        window.addEventListener('message', onThreeDsMessage);
        return () => window.removeEventListener('message', onThreeDsMessage);
    }, []);

    const fetchCulqiSession = async (couponCodeStr, isCurrent, quoteKey) => {
        setIsFetchingCulqi(true);
        setCulqiError(null);
        const emailValue = facturacionData.email || document.getElementById('checkout-email')?.value || '';
        try {
            const response = await axios.post('/api/checkout/culqi/session', {
                email: emailValue,
                coupon: couponCodeStr || '',
                deliveryType,
                distrito: addressData.distrito,
                shippingCost: apiShippingCost,
                facturacion: facturacionData,
                shippingAddress: addressData,
                usePoints,
            });
            if (!isCurrent()) return;
            await loadCulqiCheckout();
            if (isCurrent()) setCulqiSession({
                ...response.data,
                amountMinor: Number(response.data.amount),
                amount: Number(response.data.amountPEN),
                email: emailValue,
                quoteKey,
            });
        } catch (error) {
            if (!isCurrent()) return;
            setCulqiError(error.response?.data?.error || error.message || 'No pudimos preparar el pago con Culqi.');
        } finally {
            if (isCurrent()) setIsFetchingCulqi(false);
        }
    };

    const submitCulqiPayment = async (token, deviceId, threeDs, quote, method = 'card') => {
        if (culqiContext.current?.submitting) return;
        culqiContext.current = { ...culqiContext.current, token, deviceId, quote, method, submitting: true };
        setIsProcessingCulqi(true);
        setCulqiError(null);
        try {
            const response = await axios.post('/api/checkout/culqi/authorize', {
                purchaseNumber: quote.purchaseNumber,
                token,
                paymentMethod: method,
                ...(deviceId ? { deviceId } : {}),
                ...(threeDs ? { threeDs } : {}),
            });
            if (response.data.status === 'requires_action') {
                const threeDsClient = window.Culqi3DS;
                if (!threeDsClient?.initAuthentication) throw new Error('La autenticación 3DS no está disponible. El intento quedó pendiente de verificación.');
                culqiContext.current.submitting = false;
                threeDsClient.publicKey = quote.publicKey;
                threeDsClient.settings = {
                    charge: { totalAmount: quote.amountMinor, currency: 'PEN', returnUrl: window.location.origin + '/checkout' },
                    card: { email: quote.email },
                };
                threeDsClient.initAuthentication(token);
                return;
            }
            if (response.data.status === 'approved' && response.data.redirectUrl) {
                window.location.assign(response.data.redirectUrl);
                return;
            }
            throw new Error('Culqi no devolvió un estado de pago reconocido.');
        } catch (error) {
            culqiContext.current = null;
            setIsProcessingCulqi(false);
            setCulqiError(error.response?.data?.error || error.message || 'No pudimos confirmar el pago.');
        } finally {
            if (culqiContext.current) culqiContext.current.submitting = false;
        }
    };

    const openCulqiCheckout = async () => {
        if (!culqiSession || culqiSession.quoteKey !== paymentKey || isFetchingCulqi || !billingConfirmed) return;
        if (!culqiSession.methods?.[culqiMethod]) {
            setCulqiError('Este medio de pago no está disponible para el importe actual.');
            return;
        }
        if (culqiSession.expiresAt <= Date.now() + 300000) {
            setPaymentRetry(value => value + 1);
            return;
        }
        try {
            const { checkout: CulqiCheckout } = await loadCulqiCheckout();
            const email = facturacionData.email || document.getElementById('checkout-email')?.value || '';
            const names = `${addressData.nombres || ''} ${addressData.apellidos || ''}`.trim().split(/\s+/);
            const isYape = culqiMethod === 'yape';
            const instance = new CulqiCheckout(culqiSession.publicKey, {
                settings: {
                    title: 'KIMORA Ferretería',
                    currency: 'PEN',
                    amount: culqiSession.amountMinor,
                    ...(isYape ? { order: culqiSession.orderId } : {}),
                },
                client: { email, firstName: names[0] || '', lastName: names.slice(1).join(' ') },
                options: {
                    lang: 'es', installments: !isYape, modal: true,
                    paymentMethods: {
                        tarjeta: !isYape,
                        yape: isYape,
                        billetera: false,
                        bancaMovil: false,
                        agente: false,
                        cuotealo: false,
                    },
                },
                appearance: { theme: 'default', hiddenCulqiLogo: false, hiddenBanner: false },
            });
            culqiCheckoutRef.current = instance;
            culqiContext.current = { quote: culqiSession, method: culqiMethod, submitting: false };
            instance.culqi = async () => {
                if (instance.token?.id) {
                    instance.close?.();
                    try {
                        if (isYape) {
                            await submitCulqiPayment(instance.token.id, null, null, culqiSession, 'yape');
                            return;
                        }
                        const threeDsClient = window.Culqi3DS;
                        if (!threeDsClient?.generateDevice) {
                            throw new Error('La validación antifraude de Culqi no está disponible. Recarga la página e inténtalo nuevamente.');
                        }
                        threeDsClient.publicKey = culqiSession.publicKey;
                        threeDsClient.settings = {
                            charge: { totalAmount: culqiSession.amountMinor, currency: 'PEN', returnUrl: window.location.origin + '/checkout' },
                            card: { email: culqiSession.email || facturacionData.email },
                        };
                        const deviceId = await threeDsClient.generateDevice();
                        if (!deviceId) throw new Error('No se pudo iniciar la validación antifraude.');
                        culqiContext.current = { ...culqiContext.current, token: instance.token.id, deviceId, quote: culqiSession, method: 'card' };
                        await submitCulqiPayment(instance.token.id, deviceId, null, culqiSession, 'card');
                    } catch (error) {
                        culqiContext.current = null;
                        setIsProcessingCulqi(false);
                        setCulqiError(error.message || 'No se pudo iniciar la validación antifraude.');
                    }
                } else if (instance.error) {
                    setCulqiError('Culqi no pudo tokenizar el medio de pago. Verifica los datos e inténtalo otra vez.');
                }
            };
            instance.open();
        } catch (error) {
            setCulqiError(error.message || 'No se pudo abrir el formulario seguro de Culqi.');
        }
    };

    const retryCulqiAuthentication = () => {
        const context = culqiContext.current;
        if (!context?.token || !context?.deviceId || !window.Culqi3DS?.initAuthentication) return;
        window.Culqi3DS.publicKey = context.quote.publicKey;
        window.Culqi3DS.settings = {
            charge: { totalAmount: context.quote.amountMinor, currency: 'PEN', returnUrl: window.location.origin + '/checkout' },
            card: { email: context.quote.email },
        };
        setCulqiError(null);
        setIsProcessingCulqi(true);
        window.Culqi3DS.initAuthentication(context.token);
    };

    const handleDeliveryConfirm = async () => {
        if (addressSaved && deliveryType) {
            setStep(3);
            sessionStorage.setItem('checkout_delivery', deliveryType);


        }
    };

    const handleApplyCoupon = async () => {
        setCouponMessage(null);
        if (isApplyingCoupon || !couponCode.trim()) return;

        setIsApplyingCoupon(true);
        try {
            const res = await axios.post('/api/checkout/apply-coupon', { codigo: couponCode.trim() });
            const data = res.data;
            if (data.error) {
                setCouponMessage({ type: 'error', text: data.error });
                setAppliedCoupon(null);
            } else {
                setAppliedCoupon(data);
                setCouponMessage({
                    type: 'success',
                    text: 'Cupón aceptado. El descuento se confirma al preparar el pago.',
                });

                // Highlight total animation

                // Refrescar el PaymentIntent con el nuevo monto

            }
        } catch (e) {
            if (e.response && e.response.data && e.response.data.error) {
                setCouponMessage({ type: 'error', text: e.response.data.error });
            } else {
                setCouponMessage({
                    type: 'error',
                    text: 'Error al conectar con el servidor para aplicar el cupón.',
                });
            }
        } finally {
            setIsApplyingCoupon(false);
        }
    };

    let discountAmount = 0;
    if (appliedCoupon) {
        if (appliedCoupon.tipo === 'porcentaje') {
            discountAmount = baseCartTotal * (parseFloat(appliedCoupon.valor) / 100);
        } else {
            discountAmount = parseFloat(appliedCoupon.valor);
        }
    }

    discountAmount = Math.min(baseCartTotal, Math.max(0, discountAmount));

    let pointsDiscount = 0;
    if (usePoints && loyaltyPoints > 0) {
        const remainingTotal = Math.max(0, baseCartTotal - discountAmount);
        pointsDiscount = Math.min(loyaltyPoints, Math.floor(remainingTotal * 10)) / 10;
    }

    const deliveryCost = deliveryType === 'tienda' ? 0 : ((shippingCalculated || addressSaved) && addressData.distrito ? apiShippingCost : 0);
    const activePaymentQuote = culqiSession;
    const activePaymentError = culqiError;
    const activePaymentLoading = isFetchingCulqi;
    const cartTotal = activePaymentQuote?.quoteKey === paymentKey ? activePaymentQuote.amount : Math.max(0, baseCartTotal - discountAmount - pointsDiscount) + deliveryCost;

    const editAddress = () => { setAddressSaved(false); setBillingConfirmed(false); setStep(1); };
    return <CheckoutFlow model={{
        step, address: addressData, addressSaved, deliveryType, shippingCost: deliveryCost, shippingInfo, canSaveAddress: Boolean(user),
        pickupLocations,
        addressError, isCreating: isCreating || loadingGps, districts: LIMA_DISTRITOS,
        isCalculatingShipping, shippingCalculated, deliveryCalcError,
        onAddressChange: handleAddressChange, onAddressSubmit: handleAddressSubmit, documentLookup,
        onDeliveryChange: value => {
            setDeliveryType(value);
            setAddressSaved(false);
            if (value === 'tienda') {
                setApiShippingCost(0);
                setShippingInfo({ source: 'pickup', courier: 'Retiro en tienda', test: false });
                setShippingCalculated(true);
            }
        },
        onDeliveryConfirm: handleDeliveryConfirm, onEditAddress: editAddress,
        billing: facturacionData, billingConfirmed,
        onBillingChange: (field, value) => { handleFacturacionChange(field, value); if (['nombres', 'dni'].includes(field)) setFacturacionData(previous => ({ ...previous, cambiarDatos: true })); },
        onBillingConfirm: () => setBillingConfirmed(true), onEditBilling: () => setBillingConfirmed(false),
        couponCode, setCouponCode, appliedCoupon, couponMessage, couponPending: isApplyingCoupon,
        onApplyCoupon: handleApplyCoupon, onRemoveCoupon: () => { setAppliedCoupon(null); setCouponCode(''); setCouponMessage(null); },
        loyaltyPoints, usePoints, setUsePoints, quote: activePaymentQuote, quoteKey: paymentKey,
        quoteFetching: activePaymentLoading, quoteError: activePaymentError,
        paymentProvider, culqiMethod, onCulqiMethodChange: setCulqiMethod,
        paymentProcessing: isProcessingCulqi,
        culqiChallengeRetry: Boolean(culqiContext.current?.token && culqiError),
        onPay: openCulqiCheckout,
        onRetry: () => setPaymentRetry(value => value + 1),
        onRetryCulqiAuthentication: retryCulqiAuthentication,
        cartItems, baseTotal: baseCartTotal, discountAmount, pointsDiscount, cartTotal, flashError: flash?.error,
        whatsappUrl: globalConfig?.whatsapp_url || 'https://wa.me/51988262351',
        businessRuc: globalConfig?.business_ruc || '20547867352',
    }} map={<>
        <div className="purchase-map-controls"><button type="button" className="purchase-outline" onClick={buscarEnMapa} disabled={isCreating}>Buscar dirección</button>
            <button type="button" className="purchase-outline" onClick={usarGPS} disabled={loadingGps || isCreating}>{loadingGps ? 'Ubicando…' : 'Usar mi ubicación'}</button></div>
        <div className="purchase-map" style={{ height: '300px', width: '100%', zIndex: 0, borderRadius: '8px', overflow: 'hidden' }}>
            <MapContainer center={[mapCenter.lat, mapCenter.lng]} zoom={16} style={{ height: '100%', width: '100%' }}>
                <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; OpenStreetMap'
                />
                <Marker 
                    position={[mapCenter.lat, mapCenter.lng]} 
                    draggable={true}
                    eventHandlers={{
                        dragend: (e) => {
                            const marker = e.target;
                            setMapCenter({ lat: marker.getLatLng().lat, lng: marker.getLatLng().lng });
                        }
                    }}
                />
                <MapUpdater center={mapCenter} />
            </MapContainer>
        </div>
        <div className="purchase-map-controls"><label className="purchase-field" htmlFor="purchase-map-coordinates"><span>Coordenadas (opcional)</span><input id="purchase-map-coordinates" value={coordInput} onChange={event => setCoordInput(event.target.value)} placeholder="Latitud, longitud" /></label><button type="button" className="purchase-outline" onClick={aplicarCoordenadas}>Ubicar pin</button></div>
        {mapError && <p className="purchase-inline-message is-error" role="status">{mapError}</p>}
        <p className="purchase-helper">El mapa es opcional. Confirma siempre la dirección y el distrito escritos.</p>
    </>} />;
}

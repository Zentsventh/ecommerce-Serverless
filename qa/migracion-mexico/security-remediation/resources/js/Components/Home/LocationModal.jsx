import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { usePage } from '@inertiajs/react';
import { useShipping } from '@/Contexts/ShippingContext';
import { useLocation } from '@/Contexts/LocationContext';
import Swal from 'sweetalert2';
import axios from 'axios';
import useStoreDialog from '../../Hooks/useStoreDialog';
import { LIMA_DISTRICTS, resolveLimaDistrictFromNominatim } from '../../utils/limaDistricts';
import '../../../css/home/location-modal.css';

export default function LocationModal({ isOpen, onClose, onLocationSelect }) {
    const panel = useStoreDialog(isOpen, onClose);
    const { commercePolicy = {} } = usePage().props;
    const districts =
        Array.isArray(commercePolicy.delivery_districts) && commercePolicy.delivery_districts.length > 0
            ? commercePolicy.delivery_districts
            : LIMA_DISTRICTS;
    const deliveryArea = commercePolicy.delivery_area || 'Lima Metropolitana';

    const [distrito, setDistrito] = useState('');
    const [isLoadingGps, setIsLoadingGps] = useState(false);
    const [gpsNotice, setGpsNotice] = useState(null);
    const { setShipping } = useShipping();
    const { location } = useLocation();

    useEffect(() => {
        if (!isOpen) return;
        const current = location?.distrito || '';
        setDistrito(districts.includes(current) ? current : 'Ate');
        setGpsNotice(null);
        setIsLoadingGps(false);
    }, [isOpen, location?.distrito]);

    if (!isOpen) return null;

    const applySelectedDistrict = (selectedDistrict) => {
        const selected = {
            departamento: 'Lima',
            provincia: 'Lima',
            distrito: selectedDistrict,
        };

        if (onLocationSelect) {
            onLocationSelect(selected);
        }

        axios
            .post('/api/shipping/calculate', { address: selected })
            .then(({ data }) => {
                setShipping(data);
            })
            .catch(() => {
                // Si el carrito aún está vacío, solo guardamos el distrito seleccionado
            });
    };

    const handleGpsLocation = () => {
        setGpsNotice(null);
        if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
            setGpsNotice({
                type: 'error',
                message: 'Tu navegador no admite geolocalización automática.',
            });
            return;
        }

        const reverseGeocode = async (latitude, longitude, zoom) => {
            const res = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=${zoom}&addressdetails=1`,
                { headers: { 'Accept-Language': 'es' } }
            );
            return res.ok ? res.json() : null;
        };

        setIsLoadingGps(true);
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                try {
                    const { latitude, longitude } = position.coords;
                    const primaryData = await reverseGeocode(latitude, longitude, 18);
                    let resolution = resolveLimaDistrictFromNominatim(primaryData, districts);

                    // Fallback to district-level boundary lookup when zoom 18 only returns a local urban zone.
                    if (!resolution.district && !resolution.outOfCoverage) {
                        const districtLevelData = await reverseGeocode(latitude, longitude, 12);
                        const fallbackResolution = resolveLimaDistrictFromNominatim(districtLevelData, districts);
                        if (fallbackResolution.district || fallbackResolution.outOfCoverage) {
                            resolution = {
                                ...fallbackResolution,
                                detectedLabel: resolution.detectedLabel || fallbackResolution.detectedLabel,
                            };
                        }
                    }

                    setIsLoadingGps(false);

                    if (resolution.district) {
                        setDistrito(resolution.district);
                        applySelectedDistrict(resolution.district);
                        const zoneNote =
                            resolution.detectedLabel &&
                            resolution.detectedLabel.toLowerCase() !== resolution.district.toLowerCase()
                                ? `${resolution.detectedLabel} (${resolution.district}), Lima`
                                : `${resolution.district}, Lima`;

                        Swal.fire({
                            title: 'Ubicación detectada',
                            text: zoneNote,
                            icon: 'success',
                            confirmButtonColor: '#004797',
                            timer: 1800,
                            showConfirmButton: false,
                        });
                        onClose();
                        return;
                    }

                    if (resolution.outOfCoverage) {
                        setGpsNotice({
                            type: 'error',
                            message: resolution.detectedLabel
                                ? `Ubicación detectada (${resolution.detectedLabel}) fuera de cobertura de envío a domicilio (${deliveryArea}). Selecciona un distrito disponible o retiro en sede Ate.`
                                : `Tu ubicación actual está fuera de ${deliveryArea}. Selecciona un distrito disponible o retiro en sede Ate.`,
                        });
                        return;
                    }

                    setGpsNotice({
                        type: 'info',
                        message: resolution.detectedLabel
                            ? `Detectamos la zona "${resolution.detectedLabel}". Selecciona tu distrito de ${deliveryArea} en la lista para confirmar el envío.`
                            : `No pudimos determinar el distrito automáticamente. Selecciónalo manualmente de la lista.`,
                    });
                } catch {
                    setIsLoadingGps(false);
                    setGpsNotice({
                        type: 'error',
                        message: 'No se pudo consultar el distrito desde tu GPS. Selecciónalo manualmente de la lista.',
                    });
                }
            },
            (error) => {
                setIsLoadingGps(false);
                setGpsNotice({
                    type: 'error',
                    message:
                        error?.code === 1
                            ? 'Permiso de ubicación denegado. Habilita el GPS en tu navegador o elige tu distrito abajo.'
                            : 'No se pudo obtener tu ubicación actual. Selecciona tu distrito manualmente.',
                });
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
        );
    };

    const handleContinue = () => {
        if (!distrito) {
            Swal.fire({
                text: 'Selecciona un distrito de Lima Metropolitana.',
                icon: 'warning',
                confirmButtonColor: '#004797',
            });
            return;
        }

        applySelectedDistrict(distrito);
        onClose();
    };

    const modalContent = (
        <div className="loc-modal-overlay" onClick={onClose}>
            <div
                ref={panel}
                role="dialog"
                aria-modal="true"
                aria-label="Seleccionar distrito de entrega"
                tabIndex={-1}
                className="loc-modal-container"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="loc-modal-header">
                    <h3>Distrito de entrega</h3>
                    <button type="button" onClick={onClose} className="loc-modal-close" aria-label="Cerrar modal">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                <div className="loc-modal-body">
                    <button
                        type="button"
                        className="loc-gps-btn"
                        onClick={handleGpsLocation}
                        disabled={isLoadingGps}
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="12" cy="12" r="3" />
                            <path d="M12 2v3" />
                            <path d="M12 19v3" />
                            <path d="M2 12h3" />
                            <path d="M19 12h3" />
                            <circle cx="12" cy="12" r="7" />
                        </svg>
                        {isLoadingGps ? 'Detectando ubicación...' : 'Usar mi ubicación actual (GPS)'}
                    </button>

                    {gpsNotice && (
                        <p
                            className={`loc-gps-status${gpsNotice.type === 'info' ? ' loc-gps-status--info' : ''}`}
                            role="alert"
                        >
                            {gpsNotice.message}
                        </p>
                    )}

                    <div className="loc-divider">
                        <span>o selecciona tu distrito</span>
                    </div>

                    <p className="loc-modal-notice">
                        Realizamos entregas a domicilio únicamente en distritos de{' '}
                        <strong>{deliveryArea}</strong>. También contamos con retiro gratis en sede Ate.
                    </p>

                    <div className="loc-form-group">
                        <label htmlFor="location-distrito">Distrito ({deliveryArea})</label>
                        <select
                            id="location-distrito"
                            className="loc-select"
                            value={distrito}
                            onChange={(e) => setDistrito(e.target.value)}
                        >
                            {districts.map((d) => (
                                <option key={d} value={d}>
                                    {d}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="loc-modal-footer">
                    <button type="button" className="loc-continue-btn" onClick={handleContinue}>
                        Confirmar distrito
                    </button>
                </div>
            </div>
        </div>
    );

    return typeof document !== 'undefined'
        ? createPortal(modalContent, document.body)
        : modalContent;
}

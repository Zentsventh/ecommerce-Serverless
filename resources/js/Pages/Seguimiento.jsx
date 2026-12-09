import { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import Header from '../Components/Home/Header';
import Footer from '../Components/Home/Footer';
import CartDrawer from '../Components/Home/CartDrawer';
import Toast from '../Components/Home/Toast';

import '../../css/home/base.css';
import '../../css/home/header.css';
import '../../css/home/info-pages.css';
import '../../css/home/cart-drawer.css';
import '../../css/home/footer.css';
import '../../css/home/kimora-design.css';

const formatPrice = (price) =>
    new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
        Number(price || 0)
    );

const formatDate = (raw) => {
    if (!raw) return null;
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return raw;
    return new Intl.DateTimeFormat('es-PE', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(d);
};

const ORDER_STEPS = [
    { key: 'registrado', label: 'Pedido registrado' },
    { key: 'confirmado', label: 'Pago confirmado' },
    { key: 'despacho', label: 'En preparación / ruta' },
    { key: 'entregado', label: 'Entregado' },
];

const resolveTrackingStatus = (pedido) => {
    const rawOrder = String(pedido?.estado || '').toLowerCase().trim();
    const rawShip = String(pedido?.envio?.estado || '').toLowerCase().trim();

    if (/cancel|anulad|rechaz|fallid/.test(rawOrder) || /cancel|devuelt/.test(rawShip)) {
        return {
            isCancelled: true,
            stepIndex: 0,
            badgeLabel: 'Cancelado',
            badgeTone: 'danger',
            shipLabel: pedido?.envio?.estado ? formatHumanState(pedido.envio.estado) : 'Sin despacho activo',
        };
    }

    if (/entregad|completad|finalizad/.test(rawOrder) || /entregad|recogid/.test(rawShip)) {
        return {
            isCancelled: false,
            stepIndex: 3,
            badgeLabel: 'Entregado',
            badgeTone: 'success',
            shipLabel: 'Entrega completada',
        };
    }

    if (
        /enviad|despach|ruta|camino|listo|prepar|proces/.test(rawOrder) ||
        /enviad|despach|ruta|camino|listo|prepar|transit/.test(rawShip) ||
        Boolean(pedido?.envio?.tracking)
    ) {
        return {
            isCancelled: false,
            stepIndex: 2,
            badgeLabel: /listo/.test(rawOrder + ' ' + rawShip) ? 'Listo para retiro' : 'En preparación / ruta',
            badgeTone: 'primary',
            shipLabel: pedido?.envio?.estado ? formatHumanState(pedido.envio.estado) : 'En proceso logístico',
        };
    }

    if (/pagad|aprobad|confirmad/.test(rawOrder)) {
        return {
            isCancelled: false,
            stepIndex: 1,
            badgeLabel: 'Pago confirmado',
            badgeTone: 'primary',
            shipLabel: pedido?.envio?.estado ? formatHumanState(pedido.envio.estado) : 'Programando preparación',
        };
    }

    return {
        isCancelled: false,
        stepIndex: 0,
        badgeLabel: rawOrder ? formatHumanState(pedido.estado) : 'Pendiente de pago',
        badgeTone: 'warning',
        shipLabel: pedido?.envio?.estado ? formatHumanState(pedido.envio.estado) : 'Pendiente de confirmación',
    };
};

function formatHumanState(val) {
    const clean = String(val || '').replace(/[_-]+/g, ' ').trim();
    if (!clean) return 'Pendiente';
    return clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase();
}

export default function Seguimiento({ codigo = '', pedido = null, error = null, logoUrl }) {
    const { cart, flash, globalConfig } = usePage().props;
    const [trackingCode, setTrackingCode] = useState(codigo || '');
    const [isCartOpen, setIsCartOpen] = useState(false);

    useEffect(() => {
        setTrackingCode(codigo || '');
    }, [codigo]);

    useEffect(() => {
        const handleOpenCart = () => setIsCartOpen(true);
        window.addEventListener('open-cart', handleOpenCart);
        return () => window.removeEventListener('open-cart', handleOpenCart);
    }, []);

    const handleSubmit = (event) => {
        event.preventDefault();
        const value = trackingCode.trim();
        router.get('/seguimiento', value ? { codigo: value } : {}, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const statusInfo = pedido ? resolveTrackingStatus(pedido) : null;
    const whatsappBase = (globalConfig?.whatsapp_url || 'https://wa.me/51988262351').split('?')[0];

    return (
        <div className="efe-home">
            <Head title="Seguimiento de pedido | KIMORA Ferretería" />

            <Toast message={flash?.success} type="success" />
            <Toast message={flash?.error} type="error" />

            <Header
                minimal={false}
                cartCount={cart?.count || 0}
                onOpenCart={() => setIsCartOpen(true)}
                logoUrl={logoUrl}
            />

            <main className="kimora-info-main kimora-track-main">
                <section className="kimora-track-hero">
                    <div className="kimora-track-hero-inner">
                        <nav className="kimora-info-breadcrumb" aria-label="Ruta de navegación">
                            <Link href="/">Inicio</Link>
                            <span aria-hidden="true">/</span>
                            <span>Seguimiento de pedido</span>
                        </nav>

                        <div className="kimora-track-hero-head">
                            <div className="kimora-track-hero-icon" aria-hidden="true">
                                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="1" y="3" width="15" height="13" rx="2" />
                                    <path d="M16 8h4l3 3v5h-7V8z" />
                                    <circle cx="5.5" cy="18.5" r="2.5" />
                                    <circle cx="18.5" cy="18.5" r="2.5" />
                                </svg>
                            </div>
                            <div>
                                <h1 className="kimora-track-title">Sigue tu pedido</h1>
                                <p className="kimora-track-subtitle">
                                    Ingresa el código de tu pedido.
                                </p>
                            </div>
                        </div>

                        <form className="kimora-track-search" onSubmit={handleSubmit}>
                            <div className="kimora-track-input-wrap">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <circle cx="11" cy="11" r="8" />
                                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                                </svg>
                                <input
                                    id="codigo"
                                    type="text"
                                    value={trackingCode}
                                    onChange={(event) => setTrackingCode(event.target.value)}
                                    placeholder="Ingresa tu código de pedido"
                                    aria-label="Código de pedido"
                                    className="kimora-track-input"
                                />
                            </div>
                            <button type="submit" className="kimora-track-btn">
                                Consultar pedido
                            </button>
                        </form>

                        {error && (
                            <div className="kimora-track-alert" role="alert">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <circle cx="12" cy="12" r="10" />
                                    <line x1="12" y1="8" x2="12" y2="12" />
                                    <line x1="12" y1="16" x2="12.01" y2="16" />
                                </svg>
                                <span>No encontramos ese pedido. Revisa el código.</span>
                            </div>
                        )}
                        <p className="kimora-track-help">El código está en la confirmación de compra. <a href={whatsappBase} target="_blank" rel="noopener noreferrer">¿Necesitas ayuda?</a></p>
                    </div>
                </section>

                {pedido && statusInfo && <section className="kimora-info-shell">
                        <div className="kimora-track-card">
                            <div className="kimora-track-card-header">
                                <div>
                                    <span className="kimora-track-code-caption">Código de orden</span>
                                    <h2 className="kimora-track-code-value">{pedido.codigo}</h2>
                                </div>
                                <span className={`kimora-track-status-pill tone-${statusInfo.badgeTone}`}>
                                    {statusInfo.badgeLabel}
                                </span>
                            </div>

                            {statusInfo.isCancelled ? (
                                <div className="kimora-track-cancelled-box">
                                    <strong>Este pedido figura como cancelado o anulado.</strong>
                                    <p>
                                        Si realizaste un pago o necesitas asistencia con la reprogramación de tu compra, comunícate con nuestro equipo comercial indicando el código <strong>{pedido.codigo}</strong>.
                                    </p>
                                </div>
                            ) : (
                                <ol className="kimora-track-stepper" aria-label="Progreso del pedido">
                                    {ORDER_STEPS.map((step, idx) => {
                                        const state =
                                            idx < statusInfo.stepIndex
                                                ? 'is-done'
                                                : idx === statusInfo.stepIndex
                                                ? 'is-current'
                                                : 'is-upcoming';
                                        return (
                                            <li key={step.key} className={`kimora-track-step ${state}`}>
                                                <div className="kimora-track-step-marker" aria-hidden="true">
                                                    {idx < statusInfo.stepIndex ? (
                                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                                            <polyline points="20 6 9 17 4 12" />
                                                        </svg>
                                                    ) : (
                                                        <span>{idx + 1}</span>
                                                    )}
                                                </div>
                                                <div className="kimora-track-step-copy">
                                                    <strong>{step.label}</strong>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ol>
                            )}

                            <div className="kimora-track-meta-grid">
                                <div className="kimora-track-meta-item">
                                    <span className="kimora-track-meta-label">Importe total</span>
                                    <strong className="kimora-track-meta-val">S/ {formatPrice(pedido.total)}</strong>
                                </div>
                                <div className="kimora-track-meta-item">
                                    <span className="kimora-track-meta-label">Fecha de registro</span>
                                    <strong className="kimora-track-meta-val">
                                        {formatDate(pedido.fecha) || 'Registrado'}
                                    </strong>
                                </div>
                                <div className="kimora-track-meta-item">
                                    <span className="kimora-track-meta-label">Estado logístico</span>
                                    <strong className="kimora-track-meta-val">{statusInfo.shipLabel}</strong>
                                </div>
                                {pedido.envio?.courier && (
                                    <div className="kimora-track-meta-item">
                                        <span className="kimora-track-meta-label">Operador / modalidad</span>
                                        <strong className="kimora-track-meta-val">{pedido.envio.courier}</strong>
                                    </div>
                                )}
                                {pedido.envio?.tracking && (
                                    <div className="kimora-track-meta-item">
                                        <span className="kimora-track-meta-label">Guía / seguimiento</span>
                                        <strong className="kimora-track-meta-val">{pedido.envio.tracking}</strong>
                                    </div>
                                )}
                            </div>

                            <div className="kimora-track-support-bar">
                                <div>
                                    <strong>¿Necesitas ayuda con tu pedido?</strong>
                                </div>
                                <a
                                    href={`${whatsappBase}?text=${encodeURIComponent(
                                        `Hola KIMORA, consulto por el estado de mi pedido ${pedido.codigo}.`
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="kimora-track-wa-link"
                                >
                                    Consultar por WhatsApp
                                </a>
                            </div>
                        </div>
                </section>}
            </main>

            <Footer />

            <CartDrawer
                isOpen={isCartOpen}
                onClose={() => setIsCartOpen(false)}
                cart={cart}
            />
        </div>
    );
}

import { useEffect, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowRight, Check, CircleAlert, CreditCard, Lock, Mail, MapPin, Package, RefreshCw, ShieldCheck, Store, Tag, Truck, X } from 'lucide-react';
import PurchaseHeader, { PurchaseBackLink } from './PurchaseHeader';
import { productImageProps, imageFallback } from '../../utils/productImages';

const money = (value) =>
    new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(Number(value) || 0);

function Field({ id, label, children, wide = false }) {
    return (
        <div className={`purchase-field${wide ? ' is-wide' : ''}`}>
            <label htmlFor={id}>{label}</label>
            {children}
        </div>
    );
}

const PAYMENT_BADGES = [
    { label: 'VISA', tone: 'visa' },
    { label: 'Mastercard', tone: 'mc' },
    { label: 'Amex', tone: 'amex' },
    { label: 'Diners', tone: 'diners' },
    { label: 'Yape', tone: 'yape' },
    { label: 'PagoEfectivo', tone: 'pe' },
];

export default function CheckoutFlow({ model: m, map }) {
    const [now, setNow] = useState(Date.now());
    const [mapOpen, setMapOpen] = useState(false);

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 15000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        document.getElementById('purchase-current-step')?.focus();
    }, [m.step]);

    const quoteMatches = m.quote?.quoteKey === m.quoteKey;
    const ready =
        quoteMatches &&
        m.quote.expiresAt > now + 300000 &&
        !m.quoteFetching &&
        !m.couponPending &&
        m.billingConfirmed;
    const expired = quoteMatches && m.quote.expiresAt <= now + 300000;
    const summary = quoteMatches ? m.quote.summary : null;
    const items = quoteMatches && m.quote.items ? m.quote.items : m.cartItems;
    const pickup = m.pickupLocations.find(
        (location) => location.id === Number(m.address.pickup_location_id)
    );
    const shippingInfo = quoteMatches ? m.quote.shipping : m.shippingInfo;
    const shippingLabel =
        shippingInfo?.source === 'store'
            ? 'Tarifa de entrega Kimora'
            : shippingInfo?.source === 'free_shipping'
              ? 'Envío gratis aplicado por el monto de tu compra'
              : '';

    const isPaymentStep = m.step >= 2;

    const addressField = (key, label, options = {}) => (
        <Field key={key} id={`purchase-address-${key}`} label={label} wide={options.wide}>
            <input
                id={`purchase-address-${key}`}
                name={key}
                value={m.address[key] || ''}
                onChange={(event) => m.onAddressChange(key, event.target.value)}
                disabled={m.isCreating}
                required={options.required !== false}
                maxLength={options.maxLength || 100}
                {...options.input}
            />
        </Field>
    );

    const billingField = (key, label, options = {}) => (
        <Field key={key} id={`purchase-billing-${key}`} label={label} wide={options.wide}>
            <input
                id={`purchase-billing-${key}`}
                name={key}
                value={m.billing[key] || ''}
                onChange={(event) => m.onBillingChange(key, event.target.value)}
                required={options.required !== false}
                maxLength={options.maxLength || 255}
                {...options.input}
            />
        </Field>
    );

    return (
        <div className="purchase-page">
            <Head title="Finalizar compra | KIMORA Ferretería">
                <meta name="robots" content="noindex,nofollow" />
            </Head>
            <PurchaseHeader stage={isPaymentStep ? 3 : 2} onDelivery={m.onEditAddress} />

            <main className="purchase-container">
                <PurchaseBackLink href="/carrito">Volver al carrito</PurchaseBackLink>

                <div className="purchase-title">
                    <h1 tabIndex={-1} id="purchase-current-step">
                        {isPaymentStep ? 'Confirmación y pago seguro' : 'Datos de entrega y contacto'}
                    </h1>
                    <p>
                        {isPaymentStep
                            ? 'Verifica el resumen de tu pedido, aplica un cupón si dispones de uno y completa tu pago con Culqi.'
                            : 'Elige envío a domicilio en Lima Metropolitana o retiro gratuito en nuestra sede de Ate.'}
                    </p>
                </div>

                {m.flashError && (
                    <div className="purchase-alert is-error" role="alert">
                        {m.flashError}
                        <Link href="/ayuda">Contactar con ayuda</Link>
                    </div>
                )}

                <div className="purchase-layout">
                    <div className="purchase-main">
                        {m.step === 1 && (
                            <form
                                className="purchase-card purchase-section"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    m.onAddressSubmit();
                                }}
                            >
                                <div className="purchase-section-heading">
                                    <span className="purchase-section-icon">
                                        <Truck size={20} />
                                    </span>
                                    <div>
                                        <h2>Modalidad de entrega</h2>
                                        <p>Cobertura verificada en Lima Metropolitana y retiro en sede Ate.</p>
                                    </div>
                                </div>

                                <fieldset className="purchase-delivery-options" disabled={m.isCreating}>
                                    <legend className="purchase-sr-only">Elige cómo recibir tu pedido</legend>
                                    {[
                                        ['domicilio', 'Envío a domicilio', 'Despacho en Lima Metropolitana (1 a 4 días hábiles)', Truck],
                                        ['tienda', 'Retiro en tienda Ate', 'Gratis en Av. La Industrial N.º 313 Int. 15, Ate', Store],
                                    ].map(([value, label, hint, Icon]) => (
                                        <label
                                            key={value}
                                            className={`purchase-delivery-option${m.deliveryType === value ? ' is-selected' : ''}`}
                                        >
                                            <input
                                                type="radio"
                                                name="delivery"
                                                value={value}
                                                disabled={value === 'tienda' && !m.pickupLocations.length}
                                                checked={m.deliveryType === value}
                                                onChange={() => m.onDeliveryChange(value)}
                                            />
                                            <Icon size={21} aria-hidden="true" />
                                            <span>
                                                <strong>{label}</strong>
                                                <small>
                                                    {value === 'tienda' && !m.pickupLocations.length
                                                        ? 'Retiro temporalmente no disponible'
                                                        : hint}
                                                </small>
                                            </span>
                                        </label>
                                    ))}
                                </fieldset>

                                <div className="purchase-form-block">
                                    <h3>
                                        {m.deliveryType === 'tienda'
                                            ? 'Datos de quien recoge y contacto'
                                            : 'Datos de quien recibe y contacto'}
                                    </h3>
                                    <p>Ingresa tu DNI de 8 dígitos y pulsa Buscar para completar tus nombres.</p>
                                    <div className="purchase-form-grid">
                                        <Field id="purchase-document-type" label="Tipo de documento *">
                                            <select
                                                id="purchase-document-type"
                                                value={m.address.tipoDoc}
                                                disabled={m.isCreating}
                                                onChange={(event) => {
                                                    m.onAddressChange('tipoDoc', event.target.value);
                                                    m.onAddressChange('doc', '');
                                                }}
                                            >
                                                <option value="DNI">DNI</option>
                                                <option value="CE">Carné de extranjería</option>
                                                <option value="PASAPORTE">Pasaporte</option>
                                            </select>
                                        </Field>
                                        {addressField('doc', 'Número de documento *', {
                                            maxLength: m.address.tipoDoc === 'DNI' ? 8 : 20,
                                            input: {
                                                inputMode: m.address.tipoDoc === 'DNI' ? 'numeric' : 'text',
                                                pattern:
                                                    m.address.tipoDoc === 'DNI'
                                                        ? '[0-9]{8}'
                                                        : '[A-Za-z0-9]{4,20}',
                                                placeholder:
                                                    m.address.tipoDoc === 'DNI'
                                                        ? '8 dígitos'
                                                        : 'Número de documento',
                                            },
                                        })}
                                        {m.documentLookup?.canSearch && (
                                            <div className="purchase-form-field">
                                                <button type="button" className="purchase-outline" onClick={m.documentLookup.search} disabled={m.documentLookup.loading}>
                                                    {m.documentLookup.loading ? 'Buscando…' : 'Buscar DNI'}
                                                </button>
                                                {m.documentLookup.status && <span role="status">{m.documentLookup.status.text}</span>}
                                            </div>
                                        )}
                                        {addressField('nombres', 'Nombres *', {
                                            input: { autoComplete: 'given-name' },
                                        })}
                                        {addressField('apellidos', 'Apellidos *', {
                                            input: { autoComplete: 'family-name' },
                                        })}
                                        {addressField('celular', 'Celular (WhatsApp) *', {
                                            maxLength: 9,
                                            input: {
                                                type: 'tel',
                                                inputMode: 'tel',
                                                autoComplete: 'tel-national',
                                                pattern: '9[0-9]{8}',
                                                placeholder: '9XXXXXXXX',
                                            },
                                        })}
                                        <Field id="checkout-email" label="Correo para confirmación *">
                                            <input
                                                id="checkout-email"
                                                type="email"
                                                autoComplete="email"
                                                required
                                                maxLength={254}
                                                placeholder="nombre@correo.com"
                                                value={m.billing.email || ''}
                                                disabled={m.isCreating}
                                                onChange={(event) =>
                                                    m.onBillingChange('email', event.target.value)
                                                }
                                            />
                                        </Field>
                                    </div>
                                </div>

                                {m.deliveryType === 'domicilio' ? (
                                    <div className="purchase-form-block">
                                        <h3>Dirección de entrega en Lima Metropolitana</h3>
                                        <div className="purchase-form-grid">
                                            <Field id="purchase-district" label="Distrito *">
                                                <select
                                                    id="purchase-district"
                                                    value={m.address.distrito || ''}
                                                    onChange={(event) =>
                                                        m.onAddressChange('distrito', event.target.value)
                                                    }
                                                    disabled={m.isCreating}
                                                    required
                                                >
                                                    <option value="">Selecciona un distrito</option>
                                                    {m.districts.map((district) => (
                                                        <option key={district} value={district}>
                                                            {district}
                                                        </option>
                                                    ))}
                                                </select>
                                            </Field>
                                            {addressField('direccion', 'Av. / Calle / Jr., número e interior *', {
                                                wide: true,
                                                maxLength: 255,
                                                input: {
                                                    autoComplete: 'street-address',
                                                    placeholder: 'Ej. Av. La Industrial 313, Int. 15',
                                                },
                                            })}
                                            {addressField('referencia', 'Referencia de ubicación (opcional)', {
                                                wide: true,
                                                required: false,
                                                maxLength: 255,
                                                input: {
                                                    placeholder: 'Frente a parque, portón gris, altura cuadra...',
                                                },
                                            })}
                                            {m.canSaveAddress && (
                                                <label className="purchase-points">
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(m.address.guardarDireccion)}
                                                        onChange={(event) =>
                                                            m.onAddressChange(
                                                                'guardarDireccion',
                                                                event.target.checked
                                                            )
                                                        }
                                                    />
                                                    <span>Guardar esta dirección en mi cuenta</span>
                                                </label>
                                            )}
                                        </div>

                                        {m.isCalculatingShipping ? (
                                            <div
                                                className="purchase-delivery-rate-preview is-loading"
                                                role="status"
                                                aria-live="polite"
                                            >
                                                <span className="purchase-spinner" />
                                                <div className="purchase-delivery-rate-info">
                                                    <strong>Calculando tarifa de envío…</strong>
                                                    <small className="purchase-delivery-rate-note">
                                                        Verificando cobertura para {m.address.distrito || 'tu distrito'}
                                                    </small>
                                                </div>
                                            </div>
                                        ) : m.shippingCalculated && m.address.distrito ? (
                                            <div
                                                className={`purchase-delivery-rate-preview ${m.shippingCost === 0 ? 'is-free' : 'is-success'}`}
                                                role="status"
                                                aria-live="polite"
                                            >
                                                <div className="purchase-delivery-rate-icon">
                                                    <Truck size={18} />
                                                </div>
                                                <div className="purchase-delivery-rate-info">
                                                    <div className="purchase-delivery-rate-header">
                                                        <span>
                                                            Envío a <strong>{m.address.distrito}</strong>:
                                                        </span>
                                                        <span className="purchase-delivery-rate-price">
                                                            {m.shippingCost === 0 ? (
                                                                <span className="purchase-badge-free">
                                                                    Envío gratis
                                                                </span>
                                                            ) : (
                                                                <strong>{money(m.shippingCost)}</strong>
                                                            )}
                                                        </span>
                                                    </div>
                                                    <small className="purchase-delivery-rate-note">
                                                        {m.shippingInfo?.source === 'free_shipping'
                                                            ? 'Beneficio aplicado por compras desde S/ 299'
                                                            : m.shippingInfo?.courier || 'Despacho Kimora'}
                                                        {m.shippingInfo?.delivery_window?.min_business_days &&
                                                        m.shippingInfo?.delivery_window?.max_business_days
                                                            ? ` · Entrega estimada: ${m.shippingInfo.delivery_window.min_business_days} a ${m.shippingInfo.delivery_window.max_business_days} días hábiles`
                                                            : ''}
                                                    </small>
                                                </div>
                                            </div>
                                        ) : !m.address.distrito ? (
                                            <div className="purchase-delivery-rate-preview is-hint">
                                                <Truck size={18} />
                                                <p>Selecciona tu distrito para ver el costo exacto de envío.</p>
                                            </div>
                                        ) : null}

                                        {m.deliveryCalcError && (
                                            <div
                                                className="purchase-alert is-error"
                                                role="alert"
                                                style={{ marginTop: '12px', marginBottom: 0 }}
                                            >
                                                {m.deliveryCalcError}
                                            </div>
                                        )}

                                        <details
                                            className="purchase-map-details"
                                            onToggle={(event) => setMapOpen(event.currentTarget.open)}
                                        >
                                            <summary>
                                                <MapPin size={16} />
                                                Ubicar en mapa o usar GPS del dispositivo (opcional)
                                            </summary>
                                            {mapOpen && map}
                                        </details>
                                    </div>
                                ) : (
                                    <div className="purchase-form-block">
                                        <label>
                                            Sede de retiro
                                            <select
                                                required
                                                value={m.address.pickup_location_id}
                                                onChange={(event) =>
                                                    m.onAddressChange(
                                                        'pickup_location_id',
                                                        Number(event.target.value)
                                                    )
                                                }
                                            >
                                                <option value="">Selecciona una sede</option>
                                                {m.pickupLocations.map((location) => (
                                                    <option key={location.id} value={location.id}>
                                                        {location.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </label>

                                        {m.pickupLocations
                                            .filter(
                                                (location) =>
                                                    location.id === Number(m.address.pickup_location_id)
                                            )
                                            .map((location) => (
                                                <div key={location.id} className="purchase-notice">
                                                    <Store size={18} />
                                                    <p>
                                                        <strong>{location.address}</strong>
                                                        <br />
                                                        Horario: {location.hours}
                                                        <br />
                                                        Presenta tu documento de identidad y código de pedido cuando recibas la confirmación de retiro.
                                                    </p>
                                                </div>
                                            ))}

                                        <div
                                            className="purchase-delivery-rate-preview is-free"
                                            style={{ marginTop: '14px' }}
                                        >
                                            <div className="purchase-delivery-rate-icon">
                                                <Store size={18} />
                                            </div>
                                            <div className="purchase-delivery-rate-info">
                                                <div className="purchase-delivery-rate-header">
                                                    <span>Retiro en tienda seleccionado:</span>
                                                    <span className="purchase-delivery-rate-price">
                                                        <span className="purchase-badge-free">Gratis</span>
                                                    </span>
                                                </div>
                                                <small className="purchase-delivery-rate-note">
                                                    Sin recargo de envío. Recoge directamente en nuestra sede de Ate.
                                                </small>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {m.addressError && (
                                    <div className="purchase-alert is-error" role="alert" style={{ marginTop: '16px' }}>
                                        {m.addressError}
                                    </div>
                                )}

                                <div className="purchase-section-actions">
                                    <button type="submit" className="purchase-primary" disabled={m.isCreating}>
                                        {m.isCreating ? 'Validando datos…' : 'Continuar al pago'}
                                        <ArrowRight size={18} />
                                    </button>
                                </div>
                            </form>
                        )}

                        {isPaymentStep && (
                            <>
                                {/* Resumen compacto y editable de entrega + contacto */}
                                <section className="purchase-card purchase-section purchase-compact-review">
                                    <div className="purchase-compact-review-head">
                                        <div className="purchase-section-heading" style={{ marginBottom: 0 }}>
                                            <span className="purchase-section-icon">
                                                <Check size={19} />
                                            </span>
                                            <div>
                                                <h2>Entrega y contacto confirmados</h2>
                                                <p>
                                                    {m.deliveryType === 'tienda'
                                                        ? `Retiro gratis en ${pickup?.name || 'Sede Ate'}`
                                                        : `${m.address.direccion}, ${m.address.distrito}, Lima`}
                                                </p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            className="purchase-outline purchase-btn-sm"
                                            onClick={m.onEditAddress}
                                        >
                                            Editar datos
                                        </button>
                                    </div>

                                    <div className="purchase-compact-review-grid">
                                        <div>
                                            <span>Recibe / Recoge</span>
                                            <strong>
                                                {m.address.nombres} {m.address.apellidos} ({m.address.tipoDoc}:{' '}
                                                {m.address.doc})
                                            </strong>
                                        </div>
                                        <div>
                                            <span>Contacto</span>
                                            <strong>
                                                {m.billing.email} · Cel. {m.address.celular}
                                            </strong>
                                        </div>
                                    </div>

                                    {!m.billingConfirmed && (
                                        <form
                                            className="purchase-inline-email-edit"
                                            onSubmit={(event) => {
                                                event.preventDefault();
                                                m.onBillingConfirm();
                                            }}
                                        >
                                            <div className="purchase-form-grid">
                                                {billingField('email', 'Correo electrónico de confirmación *', {
                                                    wide: true,
                                                    maxLength: 254,
                                                    input: {
                                                        type: 'email',
                                                        autoComplete: 'email',
                                                        placeholder: 'tu@correo.com',
                                                    },
                                                })}
                                            </div>
                                            <div className="purchase-section-actions">
                                                <button type="submit" className="purchase-primary">
                                                    Guardar correo
                                                    <Check size={17} />
                                                </button>
                                            </div>
                                        </form>
                                    )}
                                </section>

                                {/* Cupón y puntos */}
                                <section className="purchase-card purchase-section">
                                    <details
                                        className="purchase-benefits"
                                        open={Boolean(m.appliedCoupon || m.usePoints)}
                                    >
                                        <summary>
                                            <span className="purchase-benefits-icon"><Tag size={18} /></span>
                                            <span className="purchase-benefits-label">
                                                <strong>Cupones y puntos</strong>
                                                <small>Aplica tus beneficios antes de pagar</small>
                                            </span>
                                        </summary>
                                        <form
                                            className="purchase-coupon-form"
                                            onSubmit={(event) => {
                                                event.preventDefault();
                                                m.onApplyCoupon();
                                            }}
                                        >
                                            <label htmlFor="purchase-coupon" className="purchase-sr-only">
                                                Código de cupón
                                            </label>
                                            <input
                                                id="purchase-coupon"
                                                value={m.couponCode}
                                                onChange={(event) => m.setCouponCode(event.target.value)}
                                                placeholder="Ingresa tu cupón promocional"
                                                maxLength={100}
                                                disabled={m.couponPending}
                                            />
                                            <button
                                                type="submit"
                                                className="purchase-outline"
                                                disabled={m.couponPending || !m.couponCode.trim()}
                                            >
                                                {m.couponPending ? 'Validando…' : 'Aplicar'}
                                            </button>
                                        </form>
                                        {m.appliedCoupon && (
                                            <div className="purchase-coupon-applied">
                                                <span>Cupón aplicado: {m.appliedCoupon.codigo}</span>
                                                <button
                                                    type="button"
                                                    className="purchase-text-button"
                                                    aria-label="Quitar cupón"
                                                    onClick={m.onRemoveCoupon}
                                                >
                                                    <X size={16} />
                                                    Quitar
                                                </button>
                                            </div>
                                        )}
                                        {m.couponMessage && (
                                            <p
                                                className={`purchase-inline-message${m.couponMessage.type === 'error' ? ' is-error' : ''}`}
                                                role="status"
                                            >
                                                {m.couponMessage.text}
                                            </p>
                                        )}
                                        {m.loyaltyPoints > 0 && (
                                            <label className="purchase-points">
                                                <input
                                                    type="checkbox"
                                                    checked={m.usePoints}
                                                    onChange={(event) => m.setUsePoints(event.target.checked)}
                                                />
                                                <span>
                                                    Canjear mis {m.loyaltyPoints} puntos disponibles
                                                    <small>
                                                        El descuento se refleja automáticamente en el monto a pagar.
                                                    </small>
                                                </span>
                                            </label>
                                        )}
                                    </details>
                                </section>

                                <section
                                    className="purchase-card purchase-section purchase-payment"
                                    aria-labelledby="purchase-payment-title"
                                    aria-busy={m.quoteFetching || m.paymentProcessing}
                                >
                                    <div className="purchase-section-heading">
                                        <span className="purchase-section-icon">
                                            <ShieldCheck size={20} />
                                        </span>
                                        <div>
                                            <span className="purchase-payment-eyebrow">CULQI SANDBOX</span>
                                            <h2 id="purchase-payment-title">Pago seguro con Culqi</h2>
                                            <p>Usa el formulario seguro de Culqi. KIMORA no recibe los datos de tu tarjeta ni el código de Yape.</p>
                                        </div>
                                    </div>

                                    <div className="purchase-pay-methods" aria-label="Medios de pago disponibles">
                                        {(m.culqiMethod === 'yape'
                                            ? PAYMENT_BADGES.filter((badge) => badge.tone === 'yape')
                                            : PAYMENT_BADGES.slice(0, 4)
                                        ).map((b) => (
                                            <span key={b.label} className={`purchase-pay-badge is-${b.tone}`}>
                                                {b.label}
                                            </span>
                                        ))}
                                        <span className="purchase-pay-badge is-sandbox">Sandbox</span>
                                    </div>

                                    {quoteMatches && m.quote.methods?.card && m.quote.methods?.yape && (
                                        <fieldset className="purchase-delivery-options" aria-label="Elige el medio de pago">
                                            {[
                                                ['card', 'Tarjeta', 'Crédito o débito', CreditCard],
                                                ['yape', 'Yape', 'Paga desde tu cuenta Yape', null],
                                            ].map(([value, label, hint, Icon]) => (
                                                <label
                                                    key={value}
                                                    className={`purchase-delivery-option${m.culqiMethod === value ? ' is-selected' : ''}`}
                                                >
                                                    <input
                                                        type="radio"
                                                        name="culqi-payment-method"
                                                        value={value}
                                                        checked={m.culqiMethod === value}
                                                        onChange={() => m.onCulqiMethodChange(value)}
                                                    />
                                                    {Icon && <Icon size={21} aria-hidden="true" />}
                                                    <span>
                                                        <strong>{label}</strong>
                                                        <small>{hint}</small>
                                                    </span>
                                                </label>
                                            ))}
                                        </fieldset>
                                    )}

                                    {!m.billingConfirmed ? (
                                        <p className="purchase-notice">
                                            <Mail size={16} />
                                            <span>Confirma tu correo electrónico arriba para habilitar la pasarela.</span>
                                        </p>
                                    ) : m.quoteFetching || m.couponPending ? (
                                        <div className="purchase-payment-loading" role="status">
                                            <span className="purchase-spinner" />
                                            <span>
                                                {m.couponPending
                                                    ? 'Validando descuento…'
                                                    : 'Preparando pago seguro con Culqi...'}
                                            </span>
                                        </div>
                                    ) : m.paymentProcessing ? (
                                        <div className="purchase-payment-loading" role="status">
                                            <span className="purchase-spinner" />
                                            <span>Verificando el pago. No vuelvas a intentarlo hasta recibir una respuesta.</span>
                                        </div>
                                    ) : m.quoteError ? (
                                        <div className="purchase-payment-error" role="alert">
                                            <span className="purchase-payment-error-icon"><CircleAlert size={20} /></span>
                                            <div className="purchase-payment-error-content">
                                                <strong>El pago aún no está disponible</strong>
                                                <p>{m.quoteError}</p>
                                                <div className="purchase-payment-error-actions">
                                                    {!m.culqiChallengeRetry && m.quoteErrorCode !== 'gateway_unavailable' && (
                                                        <button type="button" className="purchase-outline" onClick={m.onRetry}>
                                                            <RefreshCw size={16} /> Reintentar pago
                                                        </button>
                                                    )}
                                                    <Link href="/ayuda" className="purchase-payment-help">¿Necesitas ayuda?</Link>
                                                </div>
                                            </div>
                                        </div>
                                    ) : ready ? (
                                        <>
                                            <div className="purchase-payment-amount">
                                                <span>Importe total confirmado (incl. IGV)</span>
                                                <strong>{money(m.quote.amount)}</strong>
                                            </div>
                                            <button
                                                type="button"
                                                className="purchase-primary purchase-pay-cta"
                                                onClick={m.onPay}
                                                disabled={m.paymentProcessing}
                                            >
                                                <Lock size={17} aria-hidden="true" />
                                                <span>Continuar con {m.culqiMethod === 'yape' ? 'Yape' : 'Culqi'} {money(m.quote.amount)}</span>
                                                <ArrowRight size={18} />
                                            </button>
                                            <p className="purchase-helper">
                                                {m.culqiMethod === 'yape' ? <span aria-hidden="true">Yape</span> : <CreditCard size={14} aria-hidden="true" />}
                                                <span>
                                                    {m.culqiMethod === 'yape'
                                                        ? 'Sandbox: usa el celular 900 000 001 y cualquier código de verificación de 6 dígitos en el formulario de Culqi.'
                                                        : 'Se abrirá el formulario oficial de Culqi en Sandbox. Tu stock queda reservado durante esta sesión.'}
                                                </span>
                                            </p>
                                        </>
                                    ) : (
                                        <>
                                            <p className="purchase-muted">
                                                {expired
                                                    ? 'La sesión segura expiró por inactividad. Actualízala para continuar.'
                                                    : 'Actualiza la sesión de pago para confirmar el monto.'}
                                            </p>
                                            <button
                                                type="button"
                                                className="purchase-outline"
                                                onClick={m.onRetry}
                                            >
                                                Actualizar sesión de pago
                                            </button>
                                        </>
                                    )}

                                    {m.culqiChallengeRetry && (
                                        <button type="button" className="purchase-outline" onClick={m.onRetryCulqiAuthentication}>
                                            Reintentar autenticacion bancaria
                                        </button>
                                    )}
                                </section>
                            </>
                        )}

                        {m.addressSaved && shippingLabel && (
                            <p className="purchase-helper" role="status">
                                {shippingLabel}
                            </p>
                        )}
                    </div>

                    <aside
                        className="purchase-card purchase-summary"
                        aria-labelledby="checkout-summary-title"
                    >
                        <header>
                            <h2 id="checkout-summary-title">Resumen de tu pedido</h2>
                            <p>
                                {items.length} {items.length === 1 ? 'producto' : 'productos'}
                            </p>
                        </header>
                        <div className="purchase-summary-content">
                            <div className="purchase-summary-items">
                                {items.map((item) => (
                                    <article key={item.line_id || item.variante_id || item.id}>
                                        <span className="purchase-summary-image">
                                            <Package size={20} />
                                            {item.imagen && (
                                                <img
                                                    {...productImageProps(item.imagen, 160, '50px')}
                                                    alt=""
                                                    onError={imageFallback}
                                                />
                                            )}
                                        </span>
                                        <div>
                                            <h3>{item.nombre}</h3>
                                            <p>
                                                {item.cantidad}{' '}
                                                {item.cantidad === 1 ? 'unidad' : 'unidades'} ·{' '}
                                                {money(item.precio * item.cantidad)}
                                            </p>
                                        </div>
                                    </article>
                                ))}
                            </div>

                            <Link href="/carrito" className="purchase-secondary-link">
                                Modificar carrito
                            </Link>

                            <dl className="purchase-totals">
                                <div>
                                    <dt>Subtotal (incl. IGV)</dt>
                                    <dd>{money(summary?.subtotal ?? m.baseTotal)}</dd>
                                </div>
                                {(summary?.couponDiscount ?? m.discountAmount) > 0 && (
                                    <div className="is-discount">
                                        <dt>Descuento cupón</dt>
                                        <dd>− {money(summary?.couponDiscount ?? m.discountAmount)}</dd>
                                    </div>
                                )}
                                {(summary?.pointsDiscount ?? m.pointsDiscount) > 0 && (
                                    <div className="is-discount">
                                        <dt>Canje de puntos</dt>
                                        <dd>− {money(summary?.pointsDiscount ?? m.pointsDiscount)}</dd>
                                    </div>
                                )}
                                <div>
                                    <dt>Entrega</dt>
                                    <dd>
                                        {m.deliveryType === 'tienda'
                                            ? 'Gratis (Sede Ate)'
                                            : m.isCalculatingShipping
                                              ? 'Calculando…'
                                              : m.shippingCalculated || m.addressSaved
                                                ? Number(summary?.shipping ?? m.shippingCost) === 0
                                                    ? 'Gratis'
                                                    : money(summary?.shipping ?? m.shippingCost)
                                                : 'Por calcular'}
                                    </dd>
                                </div>
                                {m.deliveryType === 'domicilio' &&
                                    shippingInfo?.delivery_window?.min_business_days &&
                                    shippingInfo?.delivery_window?.max_business_days && (
                                        <div>
                                            <dt>Plazo estimado</dt>
                                            <dd>
                                                {shippingInfo.delivery_window.min_business_days} a{' '}
                                                {shippingInfo.delivery_window.max_business_days} días hábiles
                                            </dd>
                                        </div>
                                    )}
                                <div className="is-total">
                                    <dt>{ready ? 'Total a pagar' : 'Total estimado'}</dt>
                                    <dd>{money(quoteMatches ? m.quote.amount : m.cartTotal)}</dd>
                                </div>
                            </dl>

                            <p className="purchase-helper">
                                {ready
                                    ? 'Importe verificado y unidades reservadas para tu pago.'
                                    : 'Los precios incluyen IGV y se verifican al preparar el pago.'}
                            </p>
                        </div>
                    </aside>
                </div>
            </main>
        </div>
    );
}

import { productImageProps, imageFallback } from '../utils/productImages';
import { cartPost } from '../utils/cartRequest';
import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowRight, CheckCircle2, Minus, Package, Plus, ShieldCheck, ShoppingBag, Tag, Trash2, Truck } from 'lucide-react';
import Toast from '../Components/Home/Toast';
import PurchaseHeader, { PurchaseBackLink } from '../Components/Home/PurchaseHeader';
import { LIMA_DISTRICTS } from '../utils/limaDistricts';
import { useLocation } from '@/Contexts/LocationContext';

const money = (value) =>
    new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(Number(value) || 0);

export default function Cart() {
    const { cart = {}, flash, commercePolicy = {} } = usePage().props;
    const { location } = useLocation() || {};
    const items = cart.items || [];
    const districts = commercePolicy.delivery_districts?.length
        ? commercePolicy.delivery_districts
        : LIMA_DISTRICTS;

    const initialDistrict =
        location?.district && districts.includes(location.district) ? location.district : '';

    const [pendingId, setPendingId] = useState(null);
    const [district, setDistrict] = useState(initialDistrict);
    const [estimate, setEstimate] = useState(null);
    const [estimateError, setEstimateError] = useState('');
    const [estimating, setEstimating] = useState(false);
    const estimateRequest = useRef(null);
    const cartSignature = JSON.stringify(
        items.map((item) => [item.id, item.variante_id, item.cantidad])
    );

    const subtotal = Number(cart.total || 0);
    const freeShippingEnabled = commercePolicy.free_shipping_enabled !== false;
    const freeThreshold = Number(commercePolicy.free_shipping_threshold ?? 299);
    const remainingForFree = Math.max(0, freeThreshold - subtotal);
    const progressPct =
        freeThreshold > 0 ? Math.min(100, Math.round((subtotal / freeThreshold) * 100)) : 100;

    // Cálculo automático de tarifa de envío al elegir distrito o modificar cantidades
    useEffect(() => {
        estimateRequest.current?.abort();
        if (!district || !items.length) {
            setEstimate(null);
            setEstimateError('');
            setEstimating(false);
            return undefined;
        }

        const controller = new AbortController();
        estimateRequest.current = controller;
        setEstimating(true);
        setEstimateError('');

        axios
            .post(
                '/api/shipping/calculate',
                { address: { departamento: 'LIMA', provincia: 'LIMA', distrito: district } },
                { signal: controller.signal }
            )
            .then(({ data }) => {
                if (data.costo == null || !Number.isFinite(Number(data.costo)) || Number(data.costo) < 0) {
                    throw new Error();
                }
                if (!controller.signal.aborted) {
                    setEstimate(Number(data.costo));
                }
            })
            .catch((error) => {
                if (!controller.signal.aborted) {
                    setEstimate(null);
                    setEstimateError(
                        Object.values(error.response?.data?.errors || {}).flat()[0] ||
                            'No pudimos calcular la entrega para ese distrito.'
                    );
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setEstimating(false);
                }
            });

        return () => controller.abort();
    }, [cartSignature, district]);

    const busy = useRef(false);
    const mutate = (url, data) => {
        if (busy.current) return;
        busy.current = true;
        setPendingId(data.producto_id);
        cartPost(url, data, {
            preserveScroll: true,
            onFinish: () => {
                busy.current = false;
                setPendingId(null);
            },
        });
    };

    return (
        <div className="purchase-page">
            <Head title="Carrito de compras | KIMORA Ferretería">
                <meta name="robots" content="noindex,nofollow" />
            </Head>
            <Toast message={flash?.error || flash?.success} type={flash?.error ? 'error' : 'success'} />
            <PurchaseHeader stage={1} />

            <main className="purchase-container">
                <PurchaseBackLink />
                <div className="purchase-title">
                    <h1>Carrito de compras</h1>
                    <p>Revisa las unidades seleccionadas, calcula tu envío en Lima o elige retiro gratis en sede Ate en el siguiente paso.</p>
                </div>

                {items.length ? (
                    <div className="purchase-layout">
                        <section
                            className="purchase-card purchase-cart-list"
                            aria-label="Productos del carrito"
                            aria-busy={pendingId !== null}
                        >
                            {freeShippingEnabled && freeThreshold > 0 && (
                                <div className={`purchase-free-ship-banner ${remainingForFree === 0 ? 'is-unlocked' : ''}`}>
                                    <div className="purchase-free-ship-row">
                                        {remainingForFree === 0 ? (
                                            <>
                                                <CheckCircle2 size={18} aria-hidden="true" />
                                                <span>
                                                    <strong>¡Tu pedido califica para envío gratis en Lima Metropolitana!</strong>
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                <Truck size={18} aria-hidden="true" />
                                                <span>
                                                    Agrega <strong>{money(remainingForFree)}</strong> más en productos para obtener{' '}
                                                    <strong>envío gratis en Lima Metropolitana</strong>.
                                                </span>
                                            </>
                                        )}
                                    </div>
                                    <div className="purchase-free-ship-bar" aria-hidden="true">
                                        <div style={{ width: `${progressPct}%` }} />
                                    </div>
                                </div>
                            )}

                            <header className="purchase-cart-list-heading">
                                <div>
                                    <h2>Equipos seleccionados</h2>
                                    <p>
                                        {items.length} {items.length === 1 ? 'producto' : 'productos'} en tu carrito
                                    </p>
                                </div>
                                <ShoppingBag size={20} aria-hidden="true" />
                            </header>

                            {items.map((item) => {
                                const productHref = `/producto/${item.slug || item.id}`;
                                const cleanBrand =
                                    item.marca && !/^(sin marca|gen[eé]rico)$/i.test(item.marca)
                                        ? item.marca
                                        : null;

                                return (
                                    <article
                                        className="purchase-cart-item"
                                        key={item.line_id || item.variante_id || item.id}
                                    >
                                        <Link
                                            href={productHref}
                                            className="purchase-product-image"
                                            tabIndex={-1}
                                            aria-hidden="true"
                                        >
                                            <Package size={28} aria-hidden="true" />
                                            {item.imagen && (
                                                <img
                                                    {...productImageProps(item.imagen, 320, '96px')}
                                                    alt={item.nombre || ''}
                                                    onError={imageFallback}
                                                />
                                            )}
                                        </Link>

                                        <div className="purchase-product-info">
                                            {cleanBrand && (
                                                <span className="purchase-eyebrow">{cleanBrand}</span>
                                            )}
                                            <h2>
                                                <Link href={productHref}>{item.nombre}</Link>
                                            </h2>
                                            <p className="purchase-product-reference">
                                                {item.codigo ? `SKU: ${item.codigo}` : `Código #${item.id}`}
                                            </p>
                                            <span className="purchase-product-delivery">
                                                <Truck size={14} aria-hidden="true" />
                                                Envío en {commercePolicy.delivery_area || 'Lima Metropolitana'} o retiro en Ate
                                            </span>
                                        </div>

                                        <div className="purchase-product-controls">
                                            <div className="purchase-line-price">
                                                <strong>{money(item.precio * item.cantidad)}</strong>
                                                {item.cantidad > 1 && (
                                                    <small>{money(item.precio)} c/u</small>
                                                )}
                                            </div>
                                            <div className="purchase-quantity-row">
                                                <div className="purchase-quantity">
                                                    <button
                                                        type="button"
                                                        disabled={pendingId !== null || item.cantidad <= 1}
                                                        aria-label={`Reducir cantidad de ${item.nombre}`}
                                                        onClick={() =>
                                                            mutate('/cart/update', {
                                                                producto_id: item.id,
                                                                variante_id: item.variante_id,
                                                                cantidad: item.cantidad - 1,
                                                            })
                                                        }
                                                    >
                                                        <Minus size={15} />
                                                    </button>
                                                    <output aria-label={`Cantidad de ${item.nombre}`}>
                                                        {item.cantidad}
                                                    </output>
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            pendingId !== null ||
                                                            item.cantidad >=
                                                                (commercePolicy.max_quantity ?? 10)
                                                        }
                                                        aria-label={`Aumentar cantidad de ${item.nombre}`}
                                                        onClick={() =>
                                                            mutate('/cart/update', {
                                                                producto_id: item.id,
                                                                variante_id: item.variante_id,
                                                                cantidad: item.cantidad + 1,
                                                            })
                                                        }
                                                    >
                                                        <Plus size={15} />
                                                    </button>
                                                </div>
                                                <button
                                                    type="button"
                                                    className="purchase-remove"
                                                    disabled={pendingId !== null}
                                                    aria-label={`Retirar ${item.nombre}`}
                                                    onClick={() =>
                                                        mutate('/cart/remove', {
                                                            producto_id: item.id,
                                                            variante_id: item.variante_id,
                                                        })
                                                    }
                                                >
                                                    <Trash2 size={17} />
                                                </button>
                                            </div>
                                            {pendingId === item.id && (
                                                <small className="purchase-muted" role="status">
                                                    Actualizando…
                                                </small>
                                            )}
                                        </div>
                                    </article>
                                );
                            })}
                        </section>

                        <aside
                            className="purchase-card purchase-summary"
                            aria-labelledby="cart-summary-title"
                        >
                            <header>
                                <h2 id="cart-summary-title">Resumen de compra</h2>
                                <p>
                                    {cart.count || items.reduce((sum, item) => sum + item.cantidad, 0)}{' '}
                                    unidades · {items.length}{' '}
                                    {items.length === 1 ? 'producto' : 'productos'}
                                </p>
                            </header>

                            <div className="purchase-summary-content">
                                <div className="purchase-shipping-estimate">
                                    <label htmlFor="cart-shipping-district">
                                        Calcular envío en Lima Metropolitana
                                    </label>
                                    <div className="purchase-shipping-estimate-controls">
                                        <select
                                            id="cart-shipping-district"
                                            value={district}
                                            onChange={(event) => setDistrict(event.target.value)}
                                        >
                                            <option value="">Selecciona tu distrito</option>
                                            {districts.map((name) => (
                                                <option key={name} value={name}>
                                                    {name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <p role="status">
                                        {estimating
                                            ? `Calculando tarifa para ${district}…`
                                            : estimateError ||
                                              (estimate !== null
                                                  ? estimate === 0
                                                      ? `Envío gratis a ${district}. También puedes retirar sin costo en Ate.`
                                                      : `Tarifa estimada a ${district}: ${money(estimate)}. Retiro en tienda Ate: Gratis.`
                                                  : 'Selecciona un distrito para ver el costo de entrega al instante.')}
                                    </p>
                                </div>

                                <dl className="purchase-totals">
                                    <div>
                                        <dt>Subtotal (incl. IGV)</dt>
                                        <dd>{money(subtotal)}</dd>
                                    </div>
                                    <div>
                                        <dt>Entrega{estimate !== null && district ? ` (${district})` : ''}</dt>
                                        <dd>
                                            {estimating
                                                ? 'Calculando…'
                                                : estimate === null
                                                  ? 'Se elige al continuar'
                                                  : estimate === 0
                                                    ? 'Gratis'
                                                    : money(estimate)}
                                        </dd>
                                    </div>
                                    <div className="is-total">
                                        <dt>{estimate === null ? 'Subtotal a pagar' : 'Total estimado'}</dt>
                                        <dd>
                                            {money(
                                                subtotal + (estimate === null ? 0 : Number(estimate))
                                            )}
                                        </dd>
                                    </div>
                                </dl>

                                <button
                                    type="button"
                                    className="purchase-primary"
                                    disabled={pendingId !== null}
                                    onClick={() => router.visit('/checkout')}
                                >
                                    <span>Ir a entrega y pago</span>
                                    <ArrowRight size={18} />
                                </button>

                                <Link href="/catalogo" className="purchase-secondary-link">
                                    <ShoppingBag size={16} />
                                    Seguir agregando productos
                                </Link>

                                <p className="purchase-helper">
                                    <Tag size={15} aria-hidden="true" />
                                    <span>Cupones y puntos se aplican antes de confirmar el pago.</span>
                                </p>
                                <p className="purchase-helper">
                                    <ShieldCheck size={15} aria-hidden="true" />
                                    <span>Pago con tarjeta mediante Culqi Sandbox. Los medios adicionales no están habilitados.</span>
                                </p>
                            </div>
                        </aside>
                    </div>
                ) : (
                    <section className="purchase-card purchase-empty">
                        <span className="purchase-status-icon">
                            <ShoppingBag size={32} />
                        </span>
                        <h2>Tu carrito está vacío</h2>
                        <p>Explora nuestro catálogo de herramientas eléctricas, soldadura y equipos de taller.</p>
                        <Link className="purchase-primary" href="/catalogo">
                            Ver catálogo de productos
                            <ArrowRight size={18} />
                        </Link>
                    </section>
                )}
            </main>
        </div>
    );
}

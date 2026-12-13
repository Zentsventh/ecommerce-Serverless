import { useRef, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, CheckCircle2, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { productImageProps, imageFallback } from '../../utils/productImages';
import { cartPost } from '../../utils/cartRequest';
import useStoreDialog from '../../Hooks/useStoreDialog';
import '../../../css/home/cart-drawer.css';

const money = (value) =>
    new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(Number(value) || 0);

export default function CartDrawer({ cart, isOpen, onClose }) {
    const panel = useStoreDialog(isOpen, onClose);
    const { flash, commercePolicy = {} } = usePage().props;
    const [pending, setPending] = useState(false);
    const busy = useRef(false);
    const items = cart?.items || [];
    const count = items.reduce((total, item) => total + Number(item.cantidad || 0), 0);
    const subtotal = Number(cart?.total || 0);

    const freeShippingEnabled = commercePolicy.free_shipping_enabled !== false;
    const freeThreshold = Number(commercePolicy.free_shipping_threshold ?? 299);
    const remainingForFree = Math.max(0, freeThreshold - subtotal);
    const progressPct = freeThreshold > 0 ? Math.min(100, Math.round((subtotal / freeThreshold) * 100)) : 100;

    const mutate = (url, data) => {
        if (busy.current) return;
        busy.current = true;
        setPending(true);
        cartPost(url, data, {
            preserveScroll: true,
            onFinish: () => {
                busy.current = false;
                setPending(false);
            },
        });
    };

    return (
        <>
            <div className={`efe-cart-overlay${isOpen ? ' is-open' : ''}`} onClick={onClose} />
            <aside
                ref={panel}
                role={isOpen ? 'dialog' : undefined}
                aria-modal={isOpen ? 'true' : undefined}
                aria-labelledby="drawer-cart-title"
                aria-hidden={!isOpen}
                inert={!isOpen ? true : undefined}
                tabIndex={-1}
                className={`efe-cart-drawer${isOpen ? ' is-open' : ''}`}
            >
                <header className="drawer-cart-header">
                    <div>
                        <h2 id="drawer-cart-title">
                            Mi carrito <span>{count}</span>
                        </h2>
                    </div>
                    <button
                        type="button"
                        className="drawer-cart-icon-button"
                        onClick={onClose}
                        aria-label="Cerrar carrito"
                    >
                        <X size={20} />
                    </button>
                </header>

                {items.length > 0 && freeShippingEnabled && freeThreshold > 0 && (
                    <div className={`drawer-free-ship ${remainingForFree === 0 ? 'is-unlocked' : ''}`}>
                        <div className="drawer-free-ship-copy">
                            {remainingForFree === 0 ? (
                                <>
                                    <CheckCircle2 size={16} aria-hidden="true" />
                                    <span>
                                        <strong>¡Envío gratis activado!</strong> Válido para Lima Metropolitana.
                                    </span>
                                </>
                            ) : (
                                <>
                                    <Truck size={16} aria-hidden="true" />
                                    <span>
                                        Te faltan <strong>{money(remainingForFree)}</strong> para obtener{' '}
                                        <strong>envío gratis</strong> en Lima.
                                    </span>
                                </>
                            )}
                        </div>
                        <div className="drawer-free-ship-track" aria-hidden="true">
                            <div className="drawer-free-ship-fill" style={{ width: `${progressPct}%` }} />
                        </div>
                    </div>
                )}

                {flash?.error && (
                    <p className="drawer-cart-error" role="alert">
                        {flash.error}
                    </p>
                )}

                <div className="drawer-cart-body" aria-busy={pending}>
                    {items.length ? (
                        <>
                            <div className="drawer-cart-list-heading">
                                <span>
                                    {count} {count === 1 ? 'unidad seleccionada' : 'unidades seleccionadas'}
                                </span>
                                <button
                                    type="button"
                                    disabled={pending}
                                    onClick={() => mutate('/cart/clear', {})}
                                >
                                    Vaciar todo
                                </button>
                            </div>

                            {items.map((item) => {
                                const productHref = `/producto/${item.slug || item.id}`;
                                const cleanBrand =
                                    item.marca && !/^(sin marca|gen[eé]rico)$/i.test(item.marca)
                                        ? item.marca
                                        : null;

                                return (
                                    <article
                                        key={item.line_id || item.variante_id || item.id}
                                        className="drawer-cart-item"
                                    >
                                        <Link
                                            href={productHref}
                                            onClick={onClose}
                                            className="drawer-cart-image"
                                            tabIndex={-1}
                                            aria-hidden="true"
                                        >
                                            <img
                                                {...productImageProps(item.imagen, 320, '80px')}
                                                alt=""
                                                onError={imageFallback}
                                            />
                                        </Link>
                                        <div className="drawer-cart-item-info">
                                            {cleanBrand && (
                                                <span className="drawer-cart-brand">{cleanBrand}</span>
                                            )}
                                            <h3>
                                                <Link href={productHref} onClick={onClose}>
                                                    {item.nombre}
                                                </Link>
                                            </h3>
                                            <strong>{money(item.precio * item.cantidad)}</strong>
                                            {item.cantidad > 1 && (
                                                <small>{money(item.precio)} c/u</small>
                                            )}
                                            <div className="drawer-cart-item-actions">
                                                <div className="drawer-cart-quantity">
                                                    <button
                                                        type="button"
                                                        disabled={pending || item.cantidad <= 1}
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
                                                            pending ||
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
                                                    className="drawer-cart-remove"
                                                    disabled={pending}
                                                    aria-label={`Retirar ${item.nombre}`}
                                                    onClick={() =>
                                                        mutate('/cart/remove', {
                                                            producto_id: item.id,
                                                            variante_id: item.variante_id,
                                                        })
                                                    }
                                                >
                                                    <Trash2 size={15} /> Quitar
                                                </button>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                            {pending && (
                                <p className="drawer-cart-updating" role="status">
                                    Actualizando carrito…
                                </p>
                            )}
                        </>
                    ) : (
                        <div className="drawer-cart-empty">
                            <span>
                                <ShoppingBag size={30} />
                            </span>
                            <h3>Tu carrito está vacío</h3>
                            <p>Explora nuestras herramientas, equipos de soldadura y accesorios disponibles.</p>
                            <Link href="/catalogo" onClick={onClose} className="drawer-cart-link">
                                Ver catálogo <ArrowRight size={16} />
                            </Link>
                        </div>
                    )}
                </div>

                {items.length > 0 && (
                    <footer className="drawer-cart-footer">
                        <div className="drawer-cart-subtotal">
                            <span>Subtotal ({count} {count === 1 ? 'unid.' : 'unid.'})</span>
                            <strong>{money(subtotal)}</strong>
                        </div>
                        <p className="drawer-cart-tax-note">
                            <ShieldCheck size={14} aria-hidden="true" />
                            <span>Incluye IGV · Retiro gratis en Ate o envío en Lima</span>
                        </p>
                        <Link
                            href="/checkout"
                            aria-disabled={pending}
                            onClick={(event) => {
                                if (pending) event.preventDefault();
                                else onClose();
                            }}
                            className="drawer-cart-primary"
                        >
                            Ir a pagar <ArrowRight size={17} />
                        </Link>
                        <div className="drawer-cart-secondary-row">
                            <Link
                                href="/carrito"
                                onClick={(event) => {
                                    if (pending) event.preventDefault();
                                    else onClose();
                                }}
                                className="drawer-cart-view-link"
                            >
                                Ver carrito y calcular envío
                            </Link>
                            <button
                                type="button"
                                className="drawer-cart-continue"
                                onClick={onClose}
                            >
                                Seguir comprando
                            </button>
                        </div>
                    </footer>
                )}
            </aside>
        </>
    );
}

import { productImageProps, imageFallback } from '../utils/productImages';
import { cartPost } from '../utils/cartRequest';
import { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowRight, Layers, ShoppingCart, Trash2 } from 'lucide-react';
import Header from '../Components/Home/Header';
import Footer from '../Components/Home/Footer';
import CartDrawer from '../Components/Home/CartDrawer';
import Toast from '../Components/Home/Toast';

import '../../css/home/base.css';
import '../../css/home/header.css';
import '../../css/home/cart-drawer.css';
import '../../css/home/footer.css';
import '../../css/home/store-auth-aux.css';

const money = (value) =>
    new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(Number(value) || 0);

export default function Comparador({ productos = [], especificacionesUnicas = [], logoUrl }) {
    const { cart, flash } = usePage().props;
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [pending, setPending] = useState(false);
    const [addingId, setAddingId] = useState(null);

    useEffect(() => {
        const handleOpenCart = () => setIsCartOpen(true);
        window.addEventListener('open-cart', handleOpenCart);
        return () => window.removeEventListener('open-cart', handleOpenCart);
    }, []);

    const remove = (id) =>
        router.post(
            '/comparador/remove',
            { producto_id: id },
            {
                preserveScroll: true,
                onStart: () => setPending(true),
                onFinish: () => setPending(false),
            }
        );

    const clearAll = () =>
        router.post(
            '/comparador/clear',
            {},
            {
                preserveScroll: true,
                onStart: () => setPending(true),
                onFinish: () => setPending(false),
            }
        );

    const addToCart = (p) => {
        if (addingId || !p.stock || p.stock <= 0) return;
        setAddingId(p.id);
        cartPost(
            '/cart/add',
            {
                producto_id: p.id,
                variante_id: p.variante_id,
                cantidad: 1,
                precio: p.precio,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setAddingId(null);
                    setIsCartOpen(true);
                },
                onError: () => setAddingId(null),
            }
        );
    };

    return (
        <div className="kimora-auth-page">
            <Head title="Comparador de equipos | KIMORA Ferretería" />
            <Toast message={flash?.success} type="success" />
            <Toast message={flash?.error} type="error" />

            <Header
                logoUrl={logoUrl}
                cartCount={cart?.count || 0}
                onOpenCart={() => setIsCartOpen(true)}
            />

            <main className="kimora-aux-shell">
                <div className="kimora-aux-head">
                    <div>
                        <nav className="kimora-aux-breadcrumb" aria-label="Ruta de navegación">
                            <Link href="/">Inicio</Link>
                            <span>/</span>
                            <Link href="/catalogo">Catálogo</Link>
                            <span>/</span>
                            <span>Comparador</span>
                        </nav>
                        <h1>Comparador técnico de equipos</h1>
                        <p>
                            Compara hasta 4 herramientas lado a lado para elegir la especificación adecuada.
                        </p>
                    </div>

                    {productos.length > 0 && (
                        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                            <Link href="/catalogo" className="kimora-aux-ghost">
                                + Agregar otro equipo
                            </Link>
                            <button
                                type="button"
                                onClick={clearAll}
                                disabled={pending}
                                className="kimora-aux-ghost"
                            >
                                <Trash2 size={15} /> Limpiar comparador
                            </button>
                        </div>
                    )}
                </div>

                {productos.length > 0 ? (
                    <div
                        className="kimora-compare-wrap"
                        tabIndex={0}
                        role="region"
                        aria-label="Tabla de comparación técnica"
                    >
                        <table className="kimora-compare-table">
                            <thead>
                                <tr>
                                    <th scope="col">Especificación</th>
                                    {productos.map((p) => {
                                        const href = `/producto/${p.slug || p.id}`;
                                        return (
                                            <th scope="col" key={p.id}>
                                                <div className="kimora-compare-prod-head">
                                                    <button
                                                        type="button"
                                                        className="kimora-compare-remove"
                                                        onClick={() => remove(p.id)}
                                                        disabled={pending}
                                                        aria-label={`Quitar ${p.nombre}`}
                                                    >
                                                        ✕ Quitar
                                                    </button>
                                                    <Link href={href} className="kimora-compare-thumb">
                                                        <img
                                                            {...productImageProps(p.imagen, 320, '180px')}
                                                            alt={p.nombre}
                                                            loading="lazy"
                                                            onError={imageFallback}
                                                        />
                                                    </Link>
                                                    <Link href={href} className="kimora-compare-name">
                                                        {p.nombre}
                                                    </Link>
                                                    <span className="kimora-compare-price">
                                                        {money(p.precio)}
                                                    </span>
                                                    {p.stock > 0 ? (
                                                        <button
                                                            type="button"
                                                            className="kimora-aux-cta"
                                                            style={{ width: '100%', justifyContent: 'center', height: '40px', fontSize: '13px' }}
                                                            disabled={addingId === p.id}
                                                            onClick={() => addToCart(p)}
                                                        >
                                                            <ShoppingCart size={15} />
                                                            {addingId === p.id
                                                                ? 'Agregando…'
                                                                : 'Agregar al carrito'}
                                                        </button>
                                                    ) : (
                                                        <span
                                                            style={{
                                                                display: 'block',
                                                                textAlign: 'center',
                                                                padding: '9px',
                                                                borderRadius: '9px',
                                                                background: '#f1f5f9',
                                                                color: '#64748b',
                                                                fontSize: '12.5px',
                                                                fontWeight: 600,
                                                            }}
                                                        >
                                                            Temporalmente agotado
                                                        </span>
                                                    )}
                                                </div>
                                            </th>
                                        );
                                    })}
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <th scope="row">Marca</th>
                                    {productos.map((p) => (
                                        <td key={p.id}>
                                            <strong>{p.marca}</strong>
                                        </td>
                                    ))}
                                </tr>
                                <tr>
                                    <th scope="row">Código SKU</th>
                                    {productos.map((p) => (
                                        <td key={p.id}>{p.sku || `#${p.id}`}</td>
                                    ))}
                                </tr>
                                <tr>
                                    <th scope="row">Disponibilidad</th>
                                    {productos.map((p) => (
                                        <td key={p.id}>
                                            {p.stock > 0
                                                ? `En stock (${p.stock} unid.)`
                                                : 'Sin stock'}
                                        </td>
                                    ))}
                                </tr>
                                {especificacionesUnicas.map((name) => (
                                    <tr key={name}>
                                        <th scope="row">{name}</th>
                                        {productos.map((p) => (
                                            <td key={p.id}>
                                                {p.especificaciones?.find((s) => s.nombre === name)
                                                    ?.valor || '—'}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <section className="kimora-aux-empty">
                        <span className="kimora-aux-empty-icon">
                            <Layers size={28} />
                        </span>
                        <h2>Aún no has seleccionado equipos para comparar</h2>
                        <p>
                            Explora nuestro catálogo y añade hasta 4 máquinas o herramientas para comparar potencia, voltaje, precio y disponibilidad.
                        </p>
                        <Link href="/catalogo" className="kimora-aux-cta">
                            Explorar catálogo <ArrowRight size={16} />
                        </Link>
                    </section>
                )}
            </main>

            <Footer />
            <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} cart={cart} />
        </div>
    );
}

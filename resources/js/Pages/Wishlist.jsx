import { useEffect, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowRight, Heart, Settings, ShoppingCart } from 'lucide-react';
import Header from '../Components/Home/Header';
import Footer from '../Components/Home/Footer';
import CartDrawer from '../Components/Home/CartDrawer';
import { productImageProps, imageFallback } from '../utils/productImages';
import { cartPost } from '../utils/cartRequest';

import '../../css/home/base.css';
import '../../css/home/header.css';
import '../../css/home/cart-drawer.css';
import '../../css/home/footer.css';
import '../../css/home/store-auth-aux.css';

const money = (value) =>
    new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(Number(value) || 0);

export default function Wishlist() {
    const { cart } = usePage().props;
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [wishlists, setWishlists] = useState([]);
    const [selectedId, setSelectedId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [addingId, setAddingId] = useState(null);

    useEffect(() => {
        fetch('/wishlist/lists', { headers: { Accept: 'application/json' } })
            .then((res) => (res.ok ? res.json() : []))
            .then((data) => {
                const lists = Array.isArray(data) ? data : [];
                setWishlists(lists);
                if (lists.length > 0) {
                    setSelectedId(lists[0].id);
                }
                setLoading(false);
            })
            .catch(() => setLoading(false));
    }, []);

    const activeList = wishlists.find((l) => l.id === selectedId) || wishlists[0] || null;
    const activeItems = (activeList?.items || []).filter((it) => it?.producto);

    const handleAddToCart = (prod) => {
        const variant = prod?.variantes?.[0];
        if (!prod || addingId) return;
        setAddingId(prod.id);
        cartPost(
            '/cart/add',
            {
                producto_id: prod.id,
                variante_id: variant?.id,
                cantidad: 1,
                precio: variant?.precio || 0,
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
            <Head title="Mis listas guardadas | KIMORA Ferretería" />
            <Header
                cartCount={cart?.count || 0}
                onOpenCart={() => setIsCartOpen(true)}
            />

            <main className="kimora-aux-shell">
                <div className="kimora-aux-head">
                    <div>
                        <nav className="kimora-aux-breadcrumb" aria-label="Ruta de navegación">
                            <Link href="/">Inicio</Link>
                            <span>/</span>
                            <Link href="/perfil">Mi cuenta</Link>
                            <span>/</span>
                            <span>Mis listas</span>
                        </nav>
                        <h1>Mis listas de compras y favoritos</h1>
                        <p>Organiza los equipos y consumibles que utilizas con frecuencia en tus proyectos.</p>
                    </div>
                    <Link href="/perfil?tab=listas" className="kimora-aux-ghost">
                        <Settings size={15} /> Administrar listas en mi perfil
                    </Link>
                </div>

                {loading ? (
                    <div className="kimora-aux-empty">
                        <p>Cargando tus listas guardadas…</p>
                    </div>
                ) : wishlists.length > 0 ? (
                    <div className="kimora-wishlist-layout">
                        <aside className="kimora-wishlist-tabs" aria-label="Seleccionar lista">
                            {wishlists.map((list) => {
                                const count =
                                    list.items_count ?? (Array.isArray(list.items) ? list.items.length : 0);
                                const isActive = activeList?.id === list.id;
                                return (
                                    <button
                                        key={list.id}
                                        type="button"
                                        onClick={() => setSelectedId(list.id)}
                                        className={`kimora-wishlist-tab ${isActive ? 'is-active' : ''}`}
                                    >
                                        <span>{list.nombre}</span>
                                        <span className="kimora-wishlist-count">{count}</span>
                                    </button>
                                );
                            })}
                        </aside>

                        <section className="kimora-wishlist-panel">
                            {activeItems.length > 0 ? (
                                <div className="kimora-wishlist-items">
                                    {activeItems.map((it) => {
                                        const prod = it.producto;
                                        const imgUrl = prod.imagenes?.[0]?.url;
                                        const variant = prod.variantes?.[0];
                                        const href = `/producto/${prod.slug || prod.id}`;
                                        return (
                                            <article key={it.id} className="kimora-wishlist-card">
                                                <Link href={href} className="kimora-wishlist-card-img">
                                                    <img
                                                        {...productImageProps(imgUrl, 320, '160px')}
                                                        alt={prod.nombre}
                                                        loading="lazy"
                                                        onError={imageFallback}
                                                    />
                                                </Link>
                                                {prod.marca?.nombre && (
                                                    <span
                                                        style={{
                                                            fontSize: '11px',
                                                            fontWeight: 700,
                                                            color: '#004797',
                                                            textTransform: 'uppercase',
                                                        }}
                                                    >
                                                        {prod.marca.nombre}
                                                    </span>
                                                )}
                                                <h3>
                                                    <Link href={href}>{prod.nombre}</Link>
                                                </h3>
                                                {variant?.precio && (
                                                    <strong style={{ fontSize: '17px', color: '#0f172a' }}>
                                                        {money(variant.precio)}
                                                    </strong>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => handleAddToCart(prod)}
                                                    disabled={addingId === prod.id}
                                                    className="kimora-aux-cta"
                                                    style={{
                                                        marginTop: 'auto',
                                                        width: '100%',
                                                        justifyContent: 'center',
                                                        height: '38px',
                                                        fontSize: '13px',
                                                    }}
                                                >
                                                    <ShoppingCart size={15} />
                                                    {addingId === prod.id
                                                        ? 'Agregando…'
                                                        : 'Agregar al carrito'}
                                                </button>
                                            </article>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                                    <p style={{ color: '#64748b', marginBottom: '16px' }}>
                                        Esta lista aún no contiene productos guardados.
                                    </p>
                                    <Link href="/catalogo" className="kimora-aux-cta">
                                        Explorar equipos <ArrowRight size={16} />
                                    </Link>
                                </div>
                            )}
                        </section>
                    </div>
                ) : (
                    <section className="kimora-aux-empty">
                        <span className="kimora-aux-empty-icon">
                            <Heart size={28} />
                        </span>
                        <h2>Aún no tienes listas guardadas</h2>
                        <p>
                            Guarda tus herramientas y accesorios favoritos desde cualquier ficha de producto para volver a comprarlos rápidamente.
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

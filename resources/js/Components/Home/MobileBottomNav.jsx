import React from 'react';
import { Link, router } from '@inertiajs/react';
import { useDeviceContext } from '@/Contexts/DeviceContext';
import { Home, MessageCircle, ShoppingCart, User, Menu } from 'lucide-react';
import '../../../css/home/mobile-nav.css';

export default function MobileBottomNav({ user, cart, onOpenChat }) {
    const { isMobile, isTablet } = useDeviceContext();
    const cartCount = cart?.count || 0;

    if (!isMobile && !isTablet) return null;

    const openCart = (e) => {
        e.preventDefault();
        if (document.querySelector('.efe-cart-drawer')) window.dispatchEvent(new CustomEvent('open-cart'));
        else router.visit('/carrito');
    };

    const openCategories = (e) => {
        e.preventDefault();
        if (document.querySelector('.efe-cat-drawer')) window.dispatchEvent(new CustomEvent('open-categories'));
        else router.visit('/catalogo');
    };

    return (
        <nav className="efe-mobile-bottom-nav" aria-label="Navegación móvil">
            <Link href="/" className="nav-item">
                <Home size={20} strokeWidth={1.75} />
                <span>Inicio</span>
            </Link>

            <button type="button" className="nav-item" onClick={openCategories}>
                <Menu size={20} strokeWidth={1.75} />
                <span>Categorías</span>
            </button>

            <button id="mobile-chat-open" type="button" className="nav-item" onClick={onOpenChat} aria-label="Abrir asistencia">
                <MessageCircle size={20} strokeWidth={1.75} />
                <span>Asistencia</span>
            </button>

            {user ? (
                <Link href="/perfil" className="nav-item">
                    <User size={20} strokeWidth={1.75} />
                    <span>Cuenta</span>
                </Link>
            ) : (
                <Link href="/?login=1" className="nav-item">
                    <User size={20} strokeWidth={1.75} />
                    <span>Ingresar</span>
                </Link>
            )}

            <button type="button" className="nav-item" onClick={openCart}>
                <div className="cart-icon-wrapper">
                    <ShoppingCart size={20} strokeWidth={1.75} />
                    {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
                </div>
                <span>Carrito</span>
            </button>
        </nav>
    );
}

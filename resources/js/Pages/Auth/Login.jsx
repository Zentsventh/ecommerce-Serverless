import { useState } from 'react';
import { Head, useForm, Link, usePage } from '@inertiajs/react';
import Header from '../../Components/Home/Header';
import Footer from '../../Components/Home/Footer';
import CartDrawer from '../../Components/Home/CartDrawer';
import { LOGO_COLOR } from '../../Components/Home/constants';
import '../../../css/home/base.css';
import '../../../css/home/header.css';
import '../../../css/home/cart-drawer.css';
import '../../../css/home/footer.css';
import '../../../css/home/store-auth-aux.css';

export default function Login() {
    const { cart, flash } = usePage().props;
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const submit = (e) => {
        e.preventDefault();
        post('/login');
    };

    return (
        <div className="kimora-auth-page">
            <Head title="Iniciar sesión | KIMORA Ferretería" />
            <Header
                cartCount={cart?.count || 0}
                onOpenCart={() => setIsCartOpen(true)}
            />

            <main className="kimora-auth-main">
                <div className="kimora-auth-card">
                    <div className="kimora-auth-head">
                        <Link href="/" aria-label="Ir al inicio">
                            <img
                                src={LOGO_COLOR}
                                alt="KIMORA Ferretería"
                                className="kimora-auth-logo"
                                onError={(e) => {
                                    if (!e.currentTarget.src.endsWith(LOGO_COLOR)) {
                                        e.currentTarget.src = LOGO_COLOR;
                                    }
                                }}
                            />
                        </Link>
                        <h1 className="kimora-auth-title">Inicia sesión en tu cuenta</h1>
                        <p className="kimora-auth-sub">
                            Gestiona tus compras, direcciones en Lima y seguimiento de pedidos.
                        </p>
                    </div>

                    {flash?.success && (
                        <div className="kimora-auth-alert is-ok" role="status">
                            {flash.success}
                        </div>
                    )}
                    {flash?.error && (
                        <div className="kimora-auth-alert is-err" role="alert">
                            {flash.error}
                        </div>
                    )}

                    <form onSubmit={submit} className="kimora-auth-form">
                        <div className="kimora-auth-field">
                            <label htmlFor="login-page-email" className="kimora-auth-label">
                                Correo electrónico
                            </label>
                            <div className="kimora-auth-control">
                                <span className="kimora-auth-icon" aria-hidden="true">
                                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                        <rect x="2" y="4" width="20" height="16" rx="2" />
                                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                                    </svg>
                                </span>
                                <input
                                    id="login-page-email"
                                    type="email"
                                    name="email"
                                    autoComplete="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="nombre@correo.com"
                                    required
                                    className={`kimora-auth-input has-icon ${errors.email ? 'is-error' : ''}`}
                                />
                            </div>
                            {errors.email && <p className="kimora-auth-error">{errors.email}</p>}
                        </div>

                        <div className="kimora-auth-field">
                            <label htmlFor="login-page-password" className="kimora-auth-label">
                                Contraseña
                            </label>
                            <div className="kimora-auth-control">
                                <span className="kimora-auth-icon" aria-hidden="true">
                                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                    </svg>
                                </span>
                                <input
                                    id="login-page-password"
                                    type={showPassword ? 'text' : 'password'}
                                    name="password"
                                    autoComplete="current-password"
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    placeholder="Ingresa tu contraseña"
                                    required
                                    className={`kimora-auth-input has-icon has-eye ${errors.password ? 'is-error' : ''}`}
                                />
                                <button
                                    type="button"
                                    className="kimora-auth-eye"
                                    onClick={() => setShowPassword(!showPassword)}
                                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                >
                                    {showPassword ? (
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                            <circle cx="12" cy="12" r="3" />
                                        </svg>
                                    ) : (
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                                            <line x1="1" y1="1" x2="23" y2="23" />
                                        </svg>
                                    )}
                                </button>
                            </div>
                            {errors.password && <p className="kimora-auth-error">{errors.password}</p>}
                        </div>

                        <div className="kimora-auth-row-between">
                            <label className="kimora-auth-check">
                                <input
                                    type="checkbox"
                                    checked={Boolean(data.remember)}
                                    onChange={(e) => setData('remember', e.target.checked)}
                                />
                                <span>Recordar sesión</span>
                            </label>
                            <Link href="/recuperar-contrasena" className="kimora-auth-link" style={{ fontSize: '13px' }}>
                                ¿Olvidaste tu contraseña?
                            </Link>
                        </div>

                        <button type="submit" disabled={processing} className="kimora-auth-btn">
                            {processing ? 'Iniciando sesión…' : 'Iniciar sesión'}
                        </button>

                        <div className="kimora-auth-divider">
                            <span>o continúa con</span>
                        </div>

                        <a href="/auth/google" className="kimora-auth-google">
                            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                                <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.13-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                            </svg>
                            <span>Continuar con Google</span>
                        </a>

                        <div className="kimora-auth-foot">
                            ¿Aún no tienes una cuenta?{' '}
                            <Link href="/registro" className="kimora-auth-link">
                                Crear cuenta
                            </Link>
                        </div>
                    </form>
                </div>
            </main>

            <Footer />
            <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} cart={cart} />
        </div>
    );
}

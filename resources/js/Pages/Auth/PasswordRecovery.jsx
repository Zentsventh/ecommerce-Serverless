import { useState } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import Header from '../../Components/Home/Header';
import Footer from '../../Components/Home/Footer';
import CartDrawer from '../../Components/Home/CartDrawer';
import { LOGO_COLOR } from '../../Components/Home/constants';
import '../../../css/home/base.css';
import '../../../css/home/header.css';
import '../../../css/home/cart-drawer.css';
import '../../../css/home/footer.css';
import '../../../css/home/store-auth-aux.css';

export default function PasswordRecovery({ token = null, email = '' }) {
    const { flash, cart } = usePage().props;
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [showPass, setShowPass] = useState(false);

    const form = useForm({
        email,
        token: token || '',
        password: '',
        password_confirmation: '',
    });

    const submit = (event) => {
        event.preventDefault();
        form.post(token ? '/restablecer-contrasena' : '/recuperar-contrasena', {
            onFinish: () => form.reset('password', 'password_confirmation'),
        });
    };

    return (
        <div className="kimora-auth-page">
            <Head
                title={
                    token
                        ? 'Restablecer contraseña | KIMORA Ferretería'
                        : 'Recuperar contraseña | KIMORA Ferretería'
                }
            >
                <meta name="robots" content="noindex,nofollow" />
            </Head>

            <Header
                cartCount={cart?.count || 0}
                onOpenCart={() => setIsCartOpen(true)}
            />

            <main className="kimora-auth-main">
                <section className="kimora-auth-card">
                    <div className="kimora-auth-head">
                        <Link href="/" aria-label="Ir al inicio">
                            <img
                                src={LOGO_COLOR}
                                alt="KIMORA Ferretería"
                                className="kimora-auth-logo"
                            />
                        </Link>
                        <h1 className="kimora-auth-title">
                            {token ? 'Define tu nueva contraseña' : 'Recupera el acceso a tu cuenta'}
                        </h1>
                        <p className="kimora-auth-sub">
                            {token
                                ? 'Ingresa una nueva clave segura para tu cuenta KIMORA.'
                                : 'Te enviaremos un enlace seguro de restablecimiento al correo registrado.'}
                        </p>
                    </div>

                    {flash?.success && (
                        <div className="kimora-auth-alert is-ok" role="status">
                            {flash.success}
                        </div>
                    )}

                    <form onSubmit={submit} className="kimora-auth-form">
                        <div className="kimora-auth-field">
                            <label htmlFor="recovery-email" className="kimora-auth-label">
                                Correo electrónico
                            </label>
                            <input
                                id="recovery-email"
                                type="email"
                                autoComplete="email"
                                required
                                value={form.data.email}
                                onChange={(e) => form.setData('email', e.target.value)}
                                placeholder="nombre@correo.com"
                                className={`kimora-auth-input ${form.errors.email ? 'is-error' : ''}`}
                            />
                            {form.errors.email && (
                                <p role="alert" className="kimora-auth-error">
                                    {form.errors.email}
                                </p>
                            )}
                        </div>

                        {token && (
                            <>
                                <div className="kimora-auth-field">
                                    <label htmlFor="recovery-password" className="kimora-auth-label">
                                        Nueva contraseña
                                    </label>
                                    <div className="kimora-auth-control">
                                        <input
                                            id="recovery-password"
                                            type={showPass ? 'text' : 'password'}
                                            autoComplete="new-password"
                                            minLength={8}
                                            required
                                            value={form.data.password}
                                            onChange={(e) => form.setData('password', e.target.value)}
                                            placeholder="Mínimo 8 caracteres"
                                            className={`kimora-auth-input has-eye ${form.errors.password ? 'is-error' : ''}`}
                                        />
                                        <button
                                            type="button"
                                            className="kimora-auth-eye"
                                            onClick={() => setShowPass(!showPass)}
                                            aria-label={showPass ? 'Ocultar' : 'Mostrar'}
                                        >
                                            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                                <circle cx="12" cy="12" r="3" />
                                            </svg>
                                        </button>
                                    </div>
                                    <p className="kimora-auth-note">
                                        Incluye al menos 8 caracteres, mayúsculas, minúsculas, números y un símbolo.
                                    </p>
                                </div>

                                <div className="kimora-auth-field">
                                    <label
                                        htmlFor="recovery-confirmation"
                                        className="kimora-auth-label"
                                    >
                                        Confirmar nueva contraseña
                                    </label>
                                    <input
                                        id="recovery-confirmation"
                                        type={showPass ? 'text' : 'password'}
                                        autoComplete="new-password"
                                        required
                                        value={form.data.password_confirmation}
                                        onChange={(e) =>
                                            form.setData('password_confirmation', e.target.value)
                                        }
                                        placeholder="Repite la contraseña"
                                        className="kimora-auth-input"
                                    />
                                    {form.errors.password && (
                                        <p role="alert" className="kimora-auth-error">
                                            {form.errors.password}
                                        </p>
                                    )}
                                </div>
                            </>
                        )}

                        <button type="submit" className="kimora-auth-btn" disabled={form.processing}>
                            {form.processing
                                ? 'Procesando…'
                                : token
                                  ? 'Guardar nueva contraseña'
                                  : 'Enviar enlace de recuperación'}
                        </button>

                        <div className="kimora-auth-foot">
                            <Link href="/login" className="kimora-auth-link">
                                ← Volver a iniciar sesión
                            </Link>
                        </div>
                    </form>
                </section>
            </main>

            <Footer />
            <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} cart={cart} />
        </div>
    );
}

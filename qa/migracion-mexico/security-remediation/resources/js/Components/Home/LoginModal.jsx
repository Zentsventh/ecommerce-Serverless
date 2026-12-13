import { useForm, Link } from '@inertiajs/react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import useStoreDialog from '../../Hooks/useStoreDialog';
import { LOGO_COLOR } from './constants';
import '../../../css/home/login-modal.css';

export default function LoginModal({ isOpen, onClose, onSuccessCallback }) {
    const panel = useStoreDialog(isOpen, onClose);
    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: false,
    });
    const [showPassword, setShowPassword] = useState(false);

    if (!isOpen) return null;

    const submit = (e) => {
        e.preventDefault();
        post('/login', {
            onSuccess: () => {
                reset();
                onClose();
                if (onSuccessCallback) {
                    onSuccessCallback();
                }
            },
        });
    };

    const modalNode = (
        <div className="kimora-login-overlay" onClick={onClose}>
            <div
                ref={panel}
                role="dialog"
                aria-modal="true"
                aria-label="Iniciar sesión en KIMORA Ferretería"
                tabIndex={-1}
                className="kimora-login-dialog"
                onClick={(e) => e.stopPropagation()}
            >
                <button
                    type="button"
                    className="kimora-login-close"
                    onClick={onClose}
                    aria-label="Cerrar ventana"
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                </button>

                <div className="kimora-login-head">
                    <img
                        src={LOGO_COLOR}
                        alt="KIMORA Ferretería"
                        className="kimora-login-logo"
                        onError={(e) => {
                            if (!e.currentTarget.src.endsWith(LOGO_COLOR)) {
                                e.currentTarget.src = LOGO_COLOR;
                            }
                        }}
                    />
                    <h2 className="kimora-login-title">Accede a tu cuenta</h2>
                    <p className="kimora-login-subtitle">
                        Consulta tus pedidos, direcciones guardadas y listas de compras.
                    </p>
                </div>

                <form onSubmit={submit} className="kimora-login-form">
                    <div className="kimora-login-field">
                        <label htmlFor="kimora-login-email" className="kimora-login-label">
                            Correo electrónico
                        </label>
                        <div className="kimora-login-input-wrap">
                            <span className="kimora-login-input-icon" aria-hidden="true">
                                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="2" y="4" width="20" height="16" rx="2" />
                                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                                </svg>
                            </span>
                            <input
                                id="kimora-login-email"
                                type="email"
                                name="email"
                                autoComplete="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                placeholder="nombre@empresa.com"
                                required
                                className={`kimora-login-input ${errors.email ? 'is-error' : ''}`}
                            />
                        </div>
                        {errors.email && <p className="kimora-login-error">{errors.email}</p>}
                    </div>

                    <div className="kimora-login-field">
                        <label htmlFor="kimora-login-password" className="kimora-login-label">
                            Contraseña
                        </label>
                        <div className="kimora-login-input-wrap">
                            <span className="kimora-login-input-icon" aria-hidden="true">
                                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                </svg>
                            </span>
                            <input
                                id="kimora-login-password"
                                type={showPassword ? 'text' : 'password'}
                                name="password"
                                autoComplete="current-password"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                placeholder="Ingresa tu contraseña"
                                required
                                className={`kimora-login-input has-toggle ${errors.password ? 'is-error' : ''}`}
                            />
                            <button
                                type="button"
                                className="kimora-login-eye"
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
                        {errors.password && <p className="kimora-login-error">{errors.password}</p>}
                    </div>

                    <div className="kimora-login-aux">
                        <label className="kimora-login-remember">
                            <input
                                type="checkbox"
                                checked={Boolean(data.remember)}
                                onChange={(e) => setData('remember', e.target.checked)}
                            />
                            <span>Recordar sesión</span>
                        </label>
                        <Link href="/recuperar-contrasena" onClick={onClose} className="kimora-login-forgot">
                            ¿Olvidaste tu contraseña?
                        </Link>
                    </div>

                    <button type="submit" disabled={processing} className="kimora-login-submit">
                        {processing ? 'Iniciando sesión...' : 'Iniciar sesión'}
                    </button>

                    <div className="kimora-login-divider">
                        <span>o continúa con</span>
                    </div>

                    <a href="/auth/google" className="kimora-login-google">
                        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                            <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.13-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                        </svg>
                        <span>Continuar con Google</span>
                    </a>

                    <div className="kimora-login-footer">
                        ¿Aún no tienes cuenta?{' '}
                        <Link href="/registro" onClick={onClose}>
                            Crear cuenta
                        </Link>
                    </div>
                </form>
            </div>
        </div>
    );

    if (typeof document !== 'undefined') {
        return createPortal(modalNode, document.body);
    }

    return modalNode;
}

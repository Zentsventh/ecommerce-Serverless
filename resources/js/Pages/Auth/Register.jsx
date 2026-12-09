import { useState } from 'react';
import { Head, router, Link, usePage } from '@inertiajs/react';
import Header from '../../Components/Home/Header';
import Footer from '../../Components/Home/Footer';
import CartDrawer from '../../Components/Home/CartDrawer';
import { LOGO_COLOR } from '../../Components/Home/constants';
import useDocumentLookup, { fullLastName } from '../../Hooks/useDocumentLookup';
import DocumentSearchButton from '../../Components/DocumentSearchButton';
import '../../../css/home/base.css';
import '../../../css/home/header.css';
import '../../../css/home/cart-drawer.css';
import '../../../css/home/footer.css';
import '../../../css/home/store-auth-aux.css';

export default function Register({ errors }) {
    const { cart } = usePage().props;
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [form, setForm] = useState({
        nombres: '',
        apellidos: '',
        tipo_documento: 'DNI',
        dni: '',
        email: '',
        codigo_pais: '+51',
        telefono: '',
        password: '',
        password_confirmation: '',
        acepta_programa: false,
        acepta_terminos: false,
        acepta_promociones: false,
    });
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const lookup = useDocumentLookup({
        tipo: form.tipo_documento,
        numero: form.dni,
        onFound: ({ data }) =>
            setForm((prev) => ({
                ...prev,
                nombres: data.nombres || prev.nombres,
                apellidos: fullLastName(data) || prev.apellidos,
            })),
    });
    const { loading: loadingApi, status: documentStatus } = lookup;

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setForm((prev) => ({
            ...prev,
            [name]:
                type === 'checkbox'
                    ? checked
                    : name === 'dni' && prev.tipo_documento === 'DNI'
                      ? value.replace(/\D/g, '').slice(0, 8)
                      : value,
            ...(name === 'tipo_documento' && value === 'DNI'
                ? { dni: prev.dni.replace(/\D/g, '').slice(0, 8) }
                : {}),
        }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setLoading(true);
        router.post('/registro', form, {
            preserveScroll: true,
            onError: () => setLoading(false),
            onFinish: () => setLoading(false),
        });
    };

    const rules = [
        { label: 'Mínimo 8 caracteres', ok: form.password.length >= 8 },
        { label: 'Al menos 1 mayúscula', ok: /[A-Z]/.test(form.password) },
        { label: 'Al menos 1 minúscula', ok: /[a-z]/.test(form.password) },
        { label: 'Al menos 1 número', ok: /[0-9]/.test(form.password) },
        { label: 'Al menos 1 símbolo (!@#$...)', ok: /[^A-Za-z0-9\s]/.test(form.password) },
        { label: 'Sin espacios', ok: form.password.length > 0 && !/\s/.test(form.password) },
    ];

    return (
        <div className="kimora-auth-page">
            <Head title="Crear cuenta | KIMORA Ferretería" />
            <Header
                cartCount={cart?.count || 0}
                onOpenCart={() => setIsCartOpen(true)}
            />

            <main className="kimora-auth-main">
                <div className="kimora-auth-card is-wide">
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
                        <h1 className="kimora-auth-title">Crea tu cuenta en KIMORA</h1>
                        <p className="kimora-auth-sub">
                            Guarda tus direcciones de entrega, acumula puntos y consulta tus compras en tiempo real.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="kimora-auth-form">
                        <div className="kimora-auth-field">
                            <label htmlFor="reg-dni" className="kimora-auth-label">
                                Documento de identidad *
                            </label>
                            <div className="kimora-auth-doc-row">
                                <select
                                    name="tipo_documento"
                                    aria-label="Tipo de documento"
                                    value={form.tipo_documento}
                                    onChange={handleChange}
                                    className="kimora-auth-select"
                                >
                                    <option value="DNI">DNI</option>
                                    <option value="CE">C.E.</option>
                                    <option value="PASAPORTE">Pasaporte</option>
                                </select>
                                <input
                                    id="reg-dni"
                                    type="text"
                                    name="dni"
                                    value={form.dni}
                                    onChange={handleChange}
                                    placeholder={
                                        form.tipo_documento === 'DNI'
                                            ? '8 dígitos'
                                            : 'Número de documento'
                                    }
                                    required
                                    inputMode={form.tipo_documento === 'DNI' ? 'numeric' : 'text'}
                                    maxLength={form.tipo_documento === 'DNI' ? 8 : 20}
                                    pattern={form.tipo_documento === 'DNI' ? '[0-9]{8}' : undefined}
                                    className={`kimora-auth-input ${errors?.dni ? 'is-error' : ''}`}
                                />
                                <DocumentSearchButton lookup={lookup} className="kimora-auth-button" />
                            </div>
                            {loadingApi && (
                                <p className="kimora-auth-note" role="status">
                                    Consultando padrón…
                                </p>
                            )}
                            {documentStatus && (
                                <p
                                    className={`kimora-auth-note ${documentStatus.type}`}
                                    role="status"
                                    aria-live="polite"
                                >
                                    {documentStatus.text}
                                </p>
                            )}
                            {errors?.dni && <p className="kimora-auth-error">{errors.dni}</p>}
                        </div>

                        <div className="kimora-auth-grid-2">
                            <div className="kimora-auth-field">
                                <label htmlFor="reg-nombres" className="kimora-auth-label">
                                    Nombres *
                                </label>
                                <input
                                    id="reg-nombres"
                                    type="text"
                                    name="nombres"
                                    value={form.nombres}
                                    onChange={handleChange}
                                    placeholder="Tus nombres"
                                    required
                                    className={`kimora-auth-input ${errors?.nombres ? 'is-error' : ''}`}
                                />
                                {errors?.nombres && (
                                    <p className="kimora-auth-error">{errors.nombres}</p>
                                )}
                            </div>

                            <div className="kimora-auth-field">
                                <label htmlFor="reg-apellidos" className="kimora-auth-label">
                                    Apellidos *
                                </label>
                                <input
                                    id="reg-apellidos"
                                    type="text"
                                    name="apellidos"
                                    value={form.apellidos}
                                    onChange={handleChange}
                                    placeholder="Tus apellidos"
                                    required
                                    className={`kimora-auth-input ${errors?.apellidos ? 'is-error' : ''}`}
                                />
                                {errors?.apellidos && (
                                    <p className="kimora-auth-error">{errors.apellidos}</p>
                                )}
                            </div>
                        </div>

                        <div className="kimora-auth-grid-2">
                            <div className="kimora-auth-field">
                                <label htmlFor="reg-email" className="kimora-auth-label">
                                    Correo electrónico *
                                </label>
                                <input
                                    id="reg-email"
                                    type="email"
                                    name="email"
                                    value={form.email}
                                    onChange={handleChange}
                                    placeholder="nombre@correo.com"
                                    required
                                    className={`kimora-auth-input ${errors?.email ? 'is-error' : ''}`}
                                />
                                {errors?.email && (
                                    <p className="kimora-auth-error">{errors.email}</p>
                                )}
                            </div>

                            <div className="kimora-auth-field">
                                <label htmlFor="reg-telefono" className="kimora-auth-label">
                                    Celular *
                                </label>
                                <div className="kimora-auth-phone-row">
                                    <div className="kimora-auth-prefix">+51</div>
                                    <input
                                        id="reg-telefono"
                                        type="tel"
                                        name="telefono"
                                        value={form.telefono}
                                        onChange={handleChange}
                                        placeholder="9XXXXXXXX"
                                        maxLength={9}
                                        required
                                        className={`kimora-auth-input ${errors?.telefono ? 'is-error' : ''}`}
                                    />
                                </div>
                                {errors?.telefono && (
                                    <p className="kimora-auth-error">{errors.telefono}</p>
                                )}
                            </div>
                        </div>

                        <div className="kimora-auth-grid-2">
                            <div className="kimora-auth-field">
                                <label htmlFor="reg-password" className="kimora-auth-label">
                                    Contraseña *
                                </label>
                                <div className="kimora-auth-control">
                                    <input
                                        id="reg-password"
                                        type={showPassword ? 'text' : 'password'}
                                        name="password"
                                        value={form.password}
                                        onChange={handleChange}
                                        placeholder="Crea una contraseña"
                                        required
                                        className={`kimora-auth-input has-eye ${errors?.password ? 'is-error' : ''}`}
                                    />
                                    <button
                                        type="button"
                                        className="kimora-auth-eye"
                                        onClick={() => setShowPassword(!showPassword)}
                                        aria-label={showPassword ? 'Ocultar' : 'Mostrar'}
                                    >
                                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                            <circle cx="12" cy="12" r="3" />
                                        </svg>
                                    </button>
                                </div>
                            </div>

                            <div className="kimora-auth-field">
                                <label htmlFor="reg-password-confirm" className="kimora-auth-label">
                                    Confirmar contraseña *
                                </label>
                                <div className="kimora-auth-control">
                                    <input
                                        id="reg-password-confirm"
                                        type={showConfirmPassword ? 'text' : 'password'}
                                        name="password_confirmation"
                                        value={form.password_confirmation}
                                        onChange={handleChange}
                                        placeholder="Repite la contraseña"
                                        required
                                        className="kimora-auth-input has-eye"
                                    />
                                    <button
                                        type="button"
                                        className="kimora-auth-eye"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        aria-label={showConfirmPassword ? 'Ocultar' : 'Mostrar'}
                                    >
                                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                            <circle cx="12" cy="12" r="3" />
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        </div>

                        {errors?.password && (
                            <p className="kimora-auth-error">{errors.password}</p>
                        )}

                        <div className="kimora-auth-rules">
                            <span className="kimora-auth-rules-title">Requisitos de seguridad:</span>
                            <div className="kimora-auth-rules-grid">
                                {rules.map((r) => (
                                    <div
                                        key={r.label}
                                        className={`kimora-auth-rule ${r.ok ? 'is-valid' : ''}`}
                                    >
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            {r.ok ? (
                                                <polyline points="20 6 9 17 4 12" />
                                            ) : (
                                                <circle cx="12" cy="12" r="8" />
                                            )}
                                        </svg>
                                        <span>{r.label}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <label className="kimora-auth-check">
                                <input
                                    type="checkbox"
                                    name="acepta_terminos"
                                    checked={form.acepta_terminos}
                                    onChange={handleChange}
                                    required
                                />
                                <span>
                                    Acepto los{' '}
                                    <Link href="/terminos" target="_blank">
                                        Términos y Condiciones
                                    </Link>{' '}
                                    y la{' '}
                                    <Link href="/privacidad" target="_blank">
                                        Política de Privacidad
                                    </Link>{' '}
                                    *
                                </span>
                            </label>
                            <label className="kimora-auth-check">
                                <input
                                    type="checkbox"
                                    name="acepta_programa"
                                    checked={form.acepta_programa}
                                    onChange={handleChange}
                                />
                                <span>Deseo acumular puntos en mis compras dentro del Programa KIMORA</span>
                            </label>
                            <label className="kimora-auth-check">
                                <input
                                    type="checkbox"
                                    name="acepta_promociones"
                                    checked={form.acepta_promociones}
                                    onChange={handleChange}
                                />
                                <span>Deseo recibir ofertas y novedades de herramientas por correo</span>
                            </label>
                        </div>

                        <button type="submit" disabled={loading} className="kimora-auth-btn">
                            {loading ? 'Creando cuenta…' : 'Crear cuenta'}
                        </button>

                        <div className="kimora-auth-divider">
                            <span>o regístrate con</span>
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
                            ¿Ya tienes una cuenta registrada?{' '}
                            <Link href="/login" className="kimora-auth-link">
                                Iniciar sesión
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

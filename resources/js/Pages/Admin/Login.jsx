import { Head, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import '../../../css/home/base.css'; 

export default function AdminLogin() {
    const { flash } = usePage().props;
    const { data, setData, post, processing, errors } = useForm({
        email: 'admin@kimora.com',
        password: '',
        remember: false,
    });
    
    const [showPassword, setShowPassword] = useState(false);

    const submit = (e) => {
        e.preventDefault();
        post('/admin/login');
    };

    return (
        <div style={{ 
            minHeight: '100vh', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            background: 'radial-gradient(circle at 20% 30%, #064b9c 0%, #021a42 60%, #010f26 100%)',
            fontFamily: 'Manrope Variable, system-ui, sans-serif',
            padding: '20px'
        }}>
            <Head title="Login - Administrador" />
            
            <div style={{ position: 'relative', width: '100%', maxWidth: '400px' }}>
                
                {/* THE LOGIN CARD (Restaurado a los colores azules brillantes anteriores) */}
                <div style={{
                    position: 'relative',
                    zIndex: 2,
                    background: 'linear-gradient(135deg, #028dfc 0%, #0152cc 100%)',
                    padding: 'min(50px, 10vw) min(40px, 8vw)',
                    borderRadius: '12px',
                    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4)',
                    color: 'white'
                }}>
                    {/* Logo sin color (blanco) y subtítulo del panel */}
                    <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                        <div style={{ margin: '0 auto 14px' }}>
                            <img
                                src="/images/logo-kimura-blanco.png?v=2"
                                alt="Logo Kimura"
                                style={{
                                    height: 'clamp(56px, 12vw, 70px)',
                                    width: 'auto',
                                    maxWidth: '100%',
                                    objectFit: 'contain',
                                    display: 'block',
                                    margin: '0 auto',
                                }}
                            />
                        </div>
                        <p style={{ margin: 0, fontSize: '12px', fontWeight: 700, letterSpacing: '0.18em', color: 'rgba(255,255,255,0.88)', textTransform: 'uppercase' }}>
                            Panel de Control
                        </p>
                    </div>

                    {flash?.error && (
                        <div style={{ 
                            background: 'rgba(255, 0, 0, 0.2)', 
                            border: '1px solid #ff4d4d',
                            color: '#ff4d4d', 
                            padding: '10px', 
                            borderRadius: '4px',
                            marginBottom: '20px',
                            fontSize: '14px',
                            textAlign: 'center'
                        }}>
                            {flash.error}
                        </div>
                    )}

                    <form onSubmit={submit}>
                        {/* Email Input */}
                        <div style={{ marginBottom: '30px', position: 'relative' }}>
                            <div style={{ position: 'absolute', top: '10px', left: '0' }}>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#e0e0e0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                                    <polyline points="22,6 12,13 2,6"></polyline>
                                </svg>
                            </div>
                            <input
                                type="email"
                                placeholder="Correo Electrónico"
                                value={data.email}
                                onChange={e => setData('email', e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: '10px 10px 10px 35px',
                                    border: 'none',
                                    borderBottom: '1px solid rgba(255,255,255,0.5)',
                                    background: 'transparent',
                                    color: 'white',
                                    fontSize: '15px',
                                    outline: 'none',
                                    transition: 'border-color 0.3s'
                                }}
                                required
                            />
                            {errors.email && <div style={{ color: '#ffb3b3', fontSize: '12px', marginTop: '4px' }}>{errors.email}</div>}
                        </div>

                        {/* Password Input */}
                        <div style={{ marginBottom: '25px', position: 'relative' }}>
                            <div style={{ position: 'absolute', top: '10px', left: '0' }}>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#e0e0e0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                                    <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                                </svg>
                            </div>
                            <input
                                type={showPassword ? "text" : "password"}
                                placeholder="Contraseña"
                                value={data.password}
                                onChange={e => setData('password', e.target.value)}
                                style={{
                                    width: '100%',
                                    padding: '10px 35px 10px 35px',
                                    border: 'none',
                                    borderBottom: '1px solid rgba(255,255,255,0.5)',
                                    background: 'transparent',
                                    color: 'white',
                                    fontSize: '15px',
                                    outline: 'none',
                                    transition: 'border-color 0.3s'
                                }}
                                required
                            />
                            <div 
                                style={{ position: 'absolute', top: '10px', right: '0', cursor: 'pointer' }}
                                onClick={() => setShowPassword(!showPassword)}
                            >
                                {showPassword ? (
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#e0e0e0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                        <circle cx="12" cy="12" r="3"></circle>
                                    </svg>
                                ) : (
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#e0e0e0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                                        <line x1="1" y1="1" x2="23" y2="23"></line>
                                    </svg>
                                )}
                            </div>
                            {errors.password && <div style={{ color: '#ffb3b3', fontSize: '12px', marginTop: '4px' }}>{errors.password}</div>}
                        </div>

                        {/* Options (Remember Me) */}
                        <div style={{ display: 'flex', justifyContent: 'flex-start', alignItems: 'center', marginBottom: '35px', fontSize: '13px' }}>
                            <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', color: '#e0e0e0' }}>
                                <input
                                    type="checkbox"
                                    checked={data.remember}
                                    onChange={e => setData('remember', e.target.checked)}
                                    style={{ marginRight: '8px', cursor: 'pointer' }}
                                />
                                Recordarme
                            </label>
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={processing}
                            style={{
                                width: '100%',
                                background: 'linear-gradient(90deg, #00d2ff 0%, #009cff 100%)',
                                color: '#fff',
                                padding: '15px',
                                border: 'none',
                                borderRadius: '8px',
                                fontSize: '16px',
                                fontWeight: 'bold',
                                letterSpacing: '2px',
                                cursor: processing ? 'not-allowed' : 'pointer',
                                opacity: processing ? 0.8 : 1,
                                boxShadow: '0 4px 15px rgba(0, 210, 255, 0.4)',
                                transition: 'transform 0.2s, box-shadow 0.2s'
                            }}
                            onMouseOver={e => !processing && (e.currentTarget.style.transform = 'translateY(-2px)')}
                            onMouseOut={e => !processing && (e.currentTarget.style.transform = 'translateY(0)')}
                        >
                            {processing ? 'INICIANDO SESIÓN...' : 'INICIAR SESIÓN'}
                        </button>
                    </form>
                </div>

            </div>
        </div>
    );
}

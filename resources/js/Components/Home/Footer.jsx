import '../../../css/home/footer.css';
import { Link, usePage } from '@inertiajs/react';
import { LOGO_WHITE } from './constants';

/* Renderiza el pie de página sincronizado con la Información Comercial centralizada. */
export default function Footer() {
    const { globalConfig } = usePage().props;
    const footerLogo = globalConfig?.logo_blanco_url || LOGO_WHITE;
    const legalName = globalConfig?.business_legal_name || 'INVERSIONES KIMORA E.I.R.L.';
    const tradeName = globalConfig?.business_trade_name || 'KIMORA Ferretería';
    const ruc = globalConfig?.business_ruc || '20547867352';
    const fiscalAddress = globalConfig?.business_fiscal_address || '';
    const contactEmail = globalConfig?.email_contacto && !/novape/i.test(globalConfig.email_contacto) ? globalConfig.email_contacto : null;
    const contactPhone = globalConfig?.telefono_contacto && !['+51 987 654 321', '+51 999 888 777'].includes(globalConfig.telefono_contacto) ? globalConfig.telefono_contacto : null;

    const aboutLinks = [
        { label: 'Quiénes somos', href: '/nosotros' },
        { label: 'Trabaja con nosotros', href: '/trabaja-con-nosotros' },
        { label: 'Términos y condiciones', href: '/terminos' },
        { label: 'Políticas de privacidad', href: '/privacidad' },
    ];
    const helpLinks = [
        { label: 'Centro de ayuda y contacto', href: '/ayuda' },
        { label: 'Seguimiento de pedido', href: '/seguimiento' },
        { label: 'Devoluciones y garantías', href: '/devoluciones' },
        { label: 'Preguntas frecuentes', href: '/faq' },
    ];
    const socials = [
        { label: 'Facebook', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg>, url: globalConfig?.facebook_url },
        { label: 'Instagram', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>, url: globalConfig?.instagram_url },
    ].filter(social => social.url && !/novape/i.test(social.url));

    return (
        <footer className="efe-footer">
            <div className="efe-footer-grid">
                {/* Columna 1: Marca, Identidad Tributaria & Sobre Nosotros */}
                <div>
                    <Link href="/" className="efe-footer-brand" aria-label="Ir al inicio">
                        <img
                            src={footerLogo}
                            alt={tradeName}
                            className="efe-footer-logo"
                            onError={(e) => { if (!e.currentTarget.src.endsWith(LOGO_WHITE)) e.currentTarget.src = LOGO_WHITE; }}
                        />
                    </Link>
                    <div style={{ color: 'rgba(255,255,255,0.88)', fontSize: '12.5px', lineHeight: '1.55', marginBottom: '16px' }}>
                        <div style={{ fontWeight: '700', color: '#ffffff' }}>{legalName}</div>
                        <div>RUC: {ruc}</div>
                        {fiscalAddress && <div style={{ color: 'rgba(255,255,255,0.75)', marginTop: '4px' }}>{fiscalAddress}</div>}
                    </div>
                    <h4 className="efe-footer-title">Sobre Nosotros</h4>
                    {aboutLinks.map(item => (
                        <Link key={item.href} href={item.href} className="efe-footer-link">{item.label}</Link>
                    ))}
                </div>

                {/* Columna 2: Servicio al cliente (Ayuda) */}
                <div>
                    <h4 className="efe-footer-title">Servicio al cliente</h4>
                    {helpLinks.map(item => (
                        <Link key={item.href} href={item.href} className="efe-footer-link">{item.label}</Link>
                    ))}
                </div>

                {/* Columna 3: Síguenos & Contáctanos */}
                <div>
                    {socials.length > 0 && (
                        <>
                            <h4 className="efe-footer-title">Síguenos en:</h4>
                            <div className="efe-footer-socials" style={{ marginBottom: '24px' }}>
                                {socials.map(social => (
                                    <a key={social.label} href={social.url} className="efe-footer-social" target="_blank" rel="noreferrer" title={social.label}>
                                        {social.icon}
                                    </a>
                                ))}
                            </div>
                        </>
                    )}

                    <h4 className="efe-footer-title" style={{ marginBottom: '12px' }}>Contáctanos:</h4>
                    <div className="efe-footer-contact" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {contactPhone && <div>Teléfono: {contactPhone}</div>}
                        {contactEmail && <div>Email: <a href={`mailto:${contactEmail}`}>{contactEmail}</a></div>}
                        {!contactPhone && !contactEmail && <div>Datos de contacto por confirmar.</div>}
                        {globalConfig?.contact_hours && <div>{globalConfig.contact_hours}</div>}

                        {contactPhone && (
                            <a
                                href={`https://wa.me/${contactPhone.replace(/\D/g, '')}`}
                                target="_blank"
                                rel="noreferrer"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', color: 'white', textDecoration: 'none', marginTop: '8px', fontWeight: '600', borderBottom: '1px solid transparent', transition: 'border 0.3s' }}
                                onMouseOver={e => (e.currentTarget.style.borderBottom = '1px solid white')}
                                onMouseOut={e => (e.currentTarget.style.borderBottom = '1px solid transparent')}
                            >
                                Comprar por WhatsApp
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                            </a>
                        )}
                    </div>
                </div>
            </div>

            <div className="efe-footer-divider" style={{ textAlign: 'center', color: 'rgba(255,255,255,0.75)', fontSize: '13px', paddingTop: '24px', marginTop: '40px', borderTop: '1px solid rgba(255, 255, 255, 0.15)' }}>
                © 2026 {tradeName} · {legalName} (RUC {ruc}) | Todos los derechos reservados
            </div>
        </footer>
    );
}

import '../../../css/home/footer.css';
import { Link, usePage } from '@inertiajs/react';
import { LOGO_WHITE } from './constants';

/* Pie de página corporativo sincronizado con la identidad comercial y canal WhatsApp. */
export default function Footer() {
    const { globalConfig } = usePage().props;
    const rawFooterLogo = globalConfig?.logo_blanco_url;
    const footerLogo =
        !rawFooterLogo || rawFooterLogo.includes('logo-kimura-blanco.png')
            ? LOGO_WHITE
            : rawFooterLogo;

    const legalName = globalConfig?.business_legal_name || 'INVERSIONES KIMORA E.I.R.L.';
    const tradeName = globalConfig?.business_trade_name || 'KIMORA Ferretería';
    const ruc = globalConfig?.business_ruc || '20547867352';
    const rawAddress = globalConfig?.business_fiscal_address || '';
    const fiscalAddress = rawAddress.replace(/,\s*Lima,\s*Lima,/i, ', Lima,');
    const contactEmail =
        globalConfig?.email_contacto && !/novape/i.test(globalConfig.email_contacto)
            ? globalConfig.email_contacto
            : null;
    const contactPhone =
        globalConfig?.telefono_contacto &&
        !['+51 987 654 321', '+51 999 888 777'].includes(globalConfig.telefono_contacto)
            ? globalConfig.telefono_contacto
            : null;

    const phoneDigits = contactPhone ? contactPhone.replace(/\D/g, '') : '';
    const whatsappHref =
        globalConfig?.whatsapp_url ||
        (phoneDigits ? `https://wa.me/${phoneDigits}` : null);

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
        { label: 'Libro de Reclamaciones', href: '/ayuda#reclamaciones' },
    ];

    const socials = [
        {
            label: 'Facebook',
            icon: (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
            ),
            url: globalConfig?.facebook_url,
        },
        {
            label: 'Instagram',
            icon: (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
            ),
            url: globalConfig?.instagram_url,
        },
    ].filter((social) => social.url && !/novape/i.test(social.url));

    return (
        <footer className="efe-footer">
            <div className="efe-footer-inner">
                <div className="efe-footer-grid">
                    {/* Columna 1: Identidad Corporativa y Redes */}
                    <div className="efe-footer-col efe-footer-col--brand">
                        <Link href="/" className="efe-footer-brand" aria-label="Ir al inicio">
                            <img
                                src={footerLogo}
                                alt={tradeName}
                                className="efe-footer-logo"
                                onError={(e) => {
                                    if (!e.currentTarget.src.endsWith(LOGO_WHITE)) {
                                        e.currentTarget.src = LOGO_WHITE;
                                    }
                                }}
                            />
                        </Link>

                        <div className="efe-footer-identity">
                            <div className="efe-footer-legal-row">
                                <strong className="efe-footer-legal-name">{legalName}</strong>
                                <span className="efe-footer-ruc-badge">RUC {ruc}</span>
                            </div>
                            {fiscalAddress && (
                                <p className="efe-footer-address">
                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                                        <circle cx="12" cy="10" r="3" />
                                    </svg>
                                    <span>{fiscalAddress}</span>
                                </p>
                            )}
                        </div>

                        {socials.length > 0 && (
                            <div className="efe-footer-socials-wrap">
                                <span className="efe-footer-socials-label">Síguenos</span>
                                <div className="efe-footer-socials">
                                    {socials.map((social) => (
                                        <a
                                            key={social.label}
                                            href={social.url}
                                            className="efe-footer-social"
                                            target="_blank"
                                            rel="noreferrer"
                                            aria-label={social.label}
                                            title={social.label}
                                        >
                                            {social.icon}
                                        </a>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Columna 2: Sobre Nosotros */}
                    <div className="efe-footer-col">
                        <h4 className="efe-footer-title">Sobre nosotros</h4>
                        <nav className="efe-footer-nav" aria-label="Sobre nosotros">
                            {aboutLinks.map((item) => (
                                <Link key={item.href} href={item.href} className="efe-footer-link">
                                    {item.label}
                                </Link>
                            ))}
                        </nav>
                    </div>

                    {/* Columna 3: Servicio al Cliente */}
                    <div className="efe-footer-col">
                        <h4 className="efe-footer-title">Servicio al cliente</h4>
                        <nav className="efe-footer-nav" aria-label="Servicio al cliente">
                            {helpLinks.map((item) => (
                                <Link key={item.href} href={item.href} className="efe-footer-link">
                                    {item.label}
                                </Link>
                            ))}
                        </nav>
                    </div>

                    {/* Columna 4: Ventas y Contacto Directo */}
                    <div className="efe-footer-col">
                        <h4 className="efe-footer-title">Ventas y contacto</h4>
                        <ul className="efe-footer-contact-list">
                            {contactPhone && (
                                <li>
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                                    </svg>
                                    <div>
                                        <span className="efe-footer-contact-caption">Teléfono / WhatsApp</span>
                                        <a href={`tel:+${phoneDigits}`} className="efe-footer-contact-value">
                                            {contactPhone}
                                        </a>
                                    </div>
                                </li>
                            )}
                            {contactEmail && (
                                <li>
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <rect x="2" y="4" width="20" height="16" rx="2" />
                                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                                    </svg>
                                    <div>
                                        <span className="efe-footer-contact-caption">Correo comercial</span>
                                        <a href={`mailto:${contactEmail}`} className="efe-footer-contact-value">
                                            {contactEmail}
                                        </a>
                                    </div>
                                </li>
                            )}
                            {globalConfig?.contact_hours && (
                                <li>
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <circle cx="12" cy="12" r="10" />
                                        <polyline points="12 6 12 12 16 14" />
                                    </svg>
                                    <div>
                                        <span className="efe-footer-contact-caption">Horario de atención</span>
                                        <span className="efe-footer-contact-value">{globalConfig.contact_hours}</span>
                                    </div>
                                </li>
                            )}
                            {!contactPhone && !contactEmail && (
                                <li>
                                    <span className="efe-footer-contact-value">Datos de contacto por confirmar.</span>
                                </li>
                            )}
                        </ul>

                        {whatsappHref && (
                            <a
                                href={whatsappHref}
                                target="_blank"
                                rel="noreferrer"
                                className="efe-footer-wa-btn"
                            >
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
                                    <path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
                                </svg>
                                <span>Comprar por WhatsApp</span>
                            </a>
                        )}
                    </div>
                </div>

                <div className="efe-footer-bottom">
                    <p className="efe-footer-copyright">
                        © {new Date().getFullYear()} {tradeName}
                    </p>
                </div>
            </div>
        </footer>
    );
}

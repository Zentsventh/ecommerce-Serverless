import { useEffect, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import Header from '../Components/Home/Header';
import Footer from '../Components/Home/Footer';
import CartDrawer from '../Components/Home/CartDrawer';

import '../../css/home/base.css';
import '../../css/home/header.css';
import '../../css/home/info-pages.css';
import '../../css/home/cart-drawer.css';
import '../../css/home/footer.css';

const slugifyHeading = (heading = '', index = 0) => {
    const text = String(heading || '').toLowerCase();
    if (/reclamaci/i.test(text)) {
        return 'reclamaciones';
    }
    const clean = text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return clean || `seccion-${index + 1}`;
};

export default function InfoPage({ title, sections = [], logoUrl }) {
    const { cart, globalConfig } = usePage().props;
    const [isCartOpen, setIsCartOpen] = useState(false);

    useEffect(() => {
        const handleOpenCart = () => setIsCartOpen(true);
        window.addEventListener('open-cart', handleOpenCart);
        return () => window.removeEventListener('open-cart', handleOpenCart);
    }, []);

    const normalizedSections = (Array.isArray(sections) ? sections : []).map((sec, idx) => ({
        ...sec,
        anchorId: slugifyHeading(sec?.heading, idx),
        isClaimsBook: /reclamaci/i.test(String(sec?.heading || '')),
    }));

    const legalName = globalConfig?.business_legal_name || 'INVERSIONES KIMORA E.I.R.L.';
    const ruc = globalConfig?.business_ruc || '20547867352';
    const rawAddress =
        globalConfig?.business_fiscal_address ||
        'Av. La Industrial N.º 313 Int. 15, Asc. Girasoles de Vitarte (Mz. B Lt. 26), Ate, Lima, Perú';
    const cleanAddress = rawAddress.replace(/,\s*Lima,\s*Lima,/i, ', Lima,');
    const contactPhone = globalConfig?.telefono_contacto || '+51 988 262 351';
    const contactEmail = globalConfig?.email_contacto || 'ventas@kimora.pe';
    const whatsappHref = (globalConfig?.whatsapp_url || 'https://wa.me/51988262351').split('?')[0];

    return (
        <div className="efe-home">
            <Head title={`${title} | KIMORA Ferretería`} />

            <Header
                minimal={false}
                cartCount={cart?.count || 0}
                onOpenCart={() => setIsCartOpen(true)}
                logoUrl={logoUrl}
            />

            <main className="kimora-info-main">
                <header className="kimora-info-hero">
                    <div className="kimora-info-hero-inner">
                        <nav className="kimora-info-breadcrumb" aria-label="Ruta de navegación">
                            <Link href="/">Inicio</Link>
                            <span aria-hidden="true">/</span>
                            <span>{title}</span>
                        </nav>
                        <h1 className="kimora-info-page-title">{title}</h1>
                        <p className="kimora-info-page-meta">
                            {legalName} · RUC {ruc}
                        </p>
                    </div>
                </header>

                <div className="kimora-info-shell kimora-info-layout">
                    <div className="kimora-info-content-card">
                        {normalizedSections.length === 0 ? (
                            <div className="kimora-info-empty">
                                <p>Información en actualización. Para consultas inmediatas escríbenos por WhatsApp.</p>
                            </div>
                        ) : (
                            normalizedSections.map((section, index) => (
                                <section
                                    key={section.anchorId + '-' + index}
                                    id={section.anchorId}
                                    className={`kimora-info-article ${section.isClaimsBook ? 'is-claims-book' : ''}`}
                                >
                                    <h2 className="kimora-info-article-title">{section.heading}</h2>
                                    <div
                                        className="kimora-cms-prose"
                                        dangerouslySetInnerHTML={{ __html: section.body }}
                                    />
                                </section>
                            ))
                        )}
                    </div>

                    <aside className="kimora-info-sidebar" aria-label="Información corporativa y navegación">
                        {normalizedSections.length > 2 && (
                            <div className="kimora-info-side-box">
                                <h3 className="kimora-info-side-title">En esta página</h3>
                                <ul className="kimora-info-toc">
                                    {normalizedSections.map((sec, idx) => (
                                        <li key={sec.anchorId + '-' + idx}>
                                            <a href={`#${sec.anchorId}`}>{sec.heading}</a>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <div className="kimora-info-side-box">
                            <h3 className="kimora-info-side-title">Atención al cliente</h3>
                            <ul className="kimora-info-contact-list">
                                <li>
                                    <span>Razón social</span>
                                    <strong>{legalName} (RUC {ruc})</strong>
                                </li>
                                <li>
                                    <span>Sede Ate</span>
                                    <strong>{cleanAddress}</strong>
                                </li>
                                <li>
                                    <span>Teléfono / WhatsApp</span>
                                    <strong>{contactPhone}</strong>
                                </li>
                                <li>
                                    <span>Correo electrónico</span>
                                    <strong>{contactEmail}</strong>
                                </li>
                            </ul>
                            <a
                                href={whatsappHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="kimora-info-wa-btn"
                            >
                                Escribir por WhatsApp
                            </a>
                        </div>
                    </aside>
                </div>
            </main>

            <Footer />

            <CartDrawer
                isOpen={isCartOpen}
                onClose={() => setIsCartOpen(false)}
                cart={cart}
            />
        </div>
    );
}

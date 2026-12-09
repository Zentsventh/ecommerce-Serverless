import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, CircleAlert, MessageCircle, ShieldAlert } from 'lucide-react';
import PurchaseHeader from '../Components/Home/PurchaseHeader';

export default function CheckoutError({ message }) {
    const { globalConfig } = usePage().props;
    const whatsappBase = String(globalConfig?.whatsapp_url || 'https://wa.me/51988262351').split('?')[0];

    return (
        <div className="purchase-page">
            <Head title="Revisar pago | KIMORA Ferretería">
                <meta name="robots" content="noindex,nofollow" />
            </Head>
            <PurchaseHeader stage={3} />

            <main className="purchase-container">
                <section
                    className="purchase-card purchase-status purchase-status-rich is-error"
                    aria-labelledby="purchase-error"
                >
                    <span className="purchase-status-icon">
                        <CircleAlert size={32} aria-hidden="true" />
                    </span>
                    <h1 id="purchase-error">No pudimos completar el cobro</h1>
                    <p role="alert" className="purchase-error-detail">
                        {message ||
                            'La entidad bancaria o la pasarela rechazó la operación. Verifica los datos de tu tarjeta, compras por internet habilitadas o saldo disponible.'}
                    </p>

                    <div className="purchase-error-advice">
                        <ShieldAlert size={18} aria-hidden="true" />
                        <p>
                            <strong>Importante:</strong> Tus productos siguen guardados en tu carrito. Si visualizas un movimiento pendiente en tu banca móvil, escríbenos por WhatsApp antes de intentar un nuevo cobro.
                        </p>
                    </div>

                    <div className="purchase-status-actions">
                        <Link className="purchase-primary" href="/checkout">
                            <ArrowLeft size={17} />
                            Volver al pago e intentar de nuevo
                        </Link>
                        <a
                            className="purchase-outline"
                            href={`${whatsappBase}?text=${encodeURIComponent(
                                'Hola KIMORA, tuve un inconveniente al procesar mi pago en la tienda online y quisiera asistencia.'
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <MessageCircle size={16} />
                            Soporte directo por WhatsApp
                        </a>
                        <Link className="purchase-outline" href="/carrito">
                            Revisar mi carrito
                        </Link>
                    </div>
                </section>
            </main>
        </div>
    );
}

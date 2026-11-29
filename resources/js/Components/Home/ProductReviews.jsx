import { Link, useForm, usePage } from '@inertiajs/react';

export default function ProductReviews({ productId }) {
    const { reviews, promedioEstrellas, totalReviews, canReview, ownReview, auth, flash } =
        usePage().props;
    const { data, setData, post, processing, errors } = useForm({
        calificacion: ownReview?.calificacion || 5,
        comentario: ownReview?.comentario || '',
    });

    const hasReviews = Number(totalReviews || 0) > 0;
    const roundedStars = hasReviews ? Math.round(Number(promedioEstrellas || 5)) : 5;

    return (
        <section
            aria-labelledby="product-reviews-title"
            className="kimura-pdp-shell kimura-section-block"
        >
            <div className="kimura-section-head">
                <div>
                    <span className="kimura-section-eyebrow">Experiencia verificada</span>
                    <h2 id="product-reviews-title" className="kimura-section-title">
                        Opiniones de compradores
                    </h2>
                </div>
            </div>

            <div className="kimura-reviews-card">
                <div className="kimura-reviews-layout">
                    {/* Columna Resumen */}
                    <div className="kimura-reviews-scorebox">
                        <div className="kimura-score-big">
                            {hasReviews ? promedioEstrellas : '—'}
                        </div>
                        <div className="kimura-score-stars" aria-hidden="true">
                            {'★'.repeat(roundedStars)}
                            {'☆'.repeat(5 - roundedStars)}
                        </div>
                        <p style={{ margin: '0 0 14px 0', fontSize: '13px', color: '#64748b' }}>
                            {hasReviews
                                ? `Basado en ${totalReviews} ${totalReviews === 1 ? 'compra verificada' : 'compras verificadas'}`
                                : 'Sé el primero en calificar este equipo'}
                        </p>

                        {!canReview && !auth?.user && (
                            <Link
                                href="/login"
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '100%',
                                    padding: '10px 16px',
                                    backgroundColor: '#004797',
                                    color: '#ffffff',
                                    borderRadius: '10px',
                                    textDecoration: 'none',
                                    fontSize: '13.5px',
                                    fontWeight: 700,
                                    boxSizing: 'border-box',
                                }}
                            >
                                Iniciar sesión para opinar
                            </Link>
                        )}
                    </div>

                    {/* Columna Listado + Formulario */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', minWidth: 0 }}>
                        {hasReviews ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                {reviews?.data?.map((review) => (
                                    <article
                                        key={review.id}
                                        style={{
                                            padding: '18px 20px',
                                            backgroundColor: '#f8fafc',
                                            borderRadius: '14px',
                                            border: '1px solid #e2e8f0',
                                        }}
                                    >
                                        <div
                                            style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                gap: '12px',
                                                marginBottom: '8px',
                                                flexWrap: 'wrap',
                                            }}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                <div
                                                    style={{
                                                        width: '34px',
                                                        height: '34px',
                                                        borderRadius: '50%',
                                                        backgroundColor: '#004797',
                                                        color: '#ffffff',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        fontWeight: 700,
                                                        fontSize: '13px',
                                                    }}
                                                >
                                                    {review.nombre?.charAt(0)?.toUpperCase() || 'C'}
                                                </div>
                                                <div>
                                                    <strong style={{ color: '#0f172a', fontSize: '14px', display: 'block' }}>
                                                        {review.nombre}
                                                    </strong>
                                                    <small style={{ color: '#94a3b8', fontSize: '12px' }}>
                                                        {review.fecha}
                                                    </small>
                                                </div>
                                            </div>
                                            <span
                                                aria-label={`${review.calificacion} de 5 estrellas`}
                                                style={{ color: '#f59e0b', letterSpacing: '1.5px', fontSize: '14px' }}
                                            >
                                                {'★'.repeat(review.calificacion)}
                                                {'☆'.repeat(5 - review.calificacion)}
                                            </span>
                                        </div>
                                        <p
                                            style={{
                                                whiteSpace: 'pre-wrap',
                                                color: '#334155',
                                                fontSize: '14px',
                                                lineHeight: 1.6,
                                                margin: 0,
                                            }}
                                        >
                                            {review.comentario}
                                        </p>
                                    </article>
                                ))}
                            </div>
                        ) : (
                            <div
                                style={{
                                    padding: '24px',
                                    backgroundColor: '#f8fafc',
                                    borderRadius: '14px',
                                    border: '1px dashed #cbd5e1',
                                }}
                            >
                                <strong style={{ display: 'block', color: '#1e293b', fontSize: '15px', marginBottom: '4px' }}>
                                    Aún no hay reseñas publicadas para este producto
                                </strong>
                                <p style={{ color: '#64748b', fontSize: '13.5px', margin: 0, lineHeight: 1.55 }}>
                                    {auth?.user
                                        ? 'Una vez completada tu compra de este equipo podrás compartir tu valoración técnica aquí.'
                                        : 'Las reseñas corresponden únicamente a clientes con compras confirmadas en Inversiones Kimora.'}
                                </p>
                            </div>
                        )}

                        {reviews?.links && reviews.links.length > 3 && (
                            <nav
                                aria-label="Páginas de opiniones"
                                style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}
                            >
                                {reviews.links
                                    .filter((link) => link.url)
                                    .map((link, i) => (
                                        <Link
                                            key={i}
                                            href={link.url}
                                            preserveScroll
                                            style={{
                                                padding: '7px 14px',
                                                borderRadius: '8px',
                                                backgroundColor: link.active ? '#004797' : '#f1f5f9',
                                                color: link.active ? '#ffffff' : '#475569',
                                                textDecoration: 'none',
                                                fontSize: '13px',
                                                fontWeight: link.active ? 700 : 500,
                                            }}
                                            dangerouslySetInnerHTML={{ __html: link.label }}
                                        />
                                    ))}
                            </nav>
                        )}

                        {canReview && (
                            <form
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    post(`/producto/${productId}/resenas`, { preserveScroll: true });
                                }}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '14px',
                                    paddingTop: hasReviews ? '16px' : '0',
                                    borderTop: hasReviews ? '1px solid #e2e8f0' : 'none',
                                }}
                            >
                                <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                                    {ownReview ? 'Actualizar tu opinión' : 'Comparte tu experiencia con este equipo'}
                                </h3>

                                {ownReview && !ownReview.aprobado && (
                                    <div
                                        style={{
                                            backgroundColor: '#fffbeb',
                                            border: '1px solid #fef3c7',
                                            color: '#b45309',
                                            padding: '10px 14px',
                                            borderRadius: '10px',
                                            fontSize: '13px',
                                        }}
                                    >
                                        Tu opinión está pendiente de moderación.
                                    </div>
                                )}

                                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 220px)', gap: '6px' }}>
                                    <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569' }}>
                                        Calificación
                                    </label>
                                    <select
                                        value={data.calificacion}
                                        onChange={(e) => setData('calificacion', Number(e.target.value))}
                                        style={{
                                            padding: '10px 12px',
                                            borderRadius: '10px',
                                            border: '1px solid #cbd5e1',
                                            backgroundColor: '#ffffff',
                                            color: '#0f172a',
                                            fontSize: '14px',
                                            fontWeight: 600,
                                        }}
                                    >
                                        {[5, 4, 3, 2, 1].map((n) => (
                                            <option key={n} value={n}>
                                                {n} de 5 estrellas
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <label style={{ fontSize: '13px', fontWeight: 600, color: '#475569' }}>
                                        Comentario
                                    </label>
                                    <textarea
                                        value={data.comentario}
                                        minLength={10}
                                        maxLength={2000}
                                        required
                                        onChange={(e) => setData('comentario', e.target.value)}
                                        style={{
                                            padding: '12px 14px',
                                            borderRadius: '10px',
                                            border: '1px solid #cbd5e1',
                                            backgroundColor: '#ffffff',
                                            color: '#0f172a',
                                            fontSize: '14px',
                                            minHeight: '96px',
                                            resize: 'vertical',
                                        }}
                                        placeholder="Cuéntanos cómo te funcionó el equipo en tu trabajo o proyecto..."
                                    />
                                </div>

                                {(errors.comentario || errors.calificacion) && (
                                    <div role="alert" style={{ color: '#dc2626', fontSize: '13px' }}>
                                        {errors.comentario || errors.calificacion}
                                    </div>
                                )}

                                <button
                                    disabled={processing}
                                    style={{
                                        alignSelf: 'flex-start',
                                        padding: '11px 22px',
                                        backgroundColor: processing ? '#94a3b8' : '#004797',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: '10px',
                                        fontSize: '14px',
                                        fontWeight: 700,
                                        cursor: processing ? 'not-allowed' : 'pointer',
                                    }}
                                >
                                    {processing ? 'Enviando...' : 'Publicar opinión'}
                                </button>
                            </form>
                        )}

                        {flash?.success && (
                            <div
                                role="status"
                                style={{
                                    padding: '12px 16px',
                                    backgroundColor: '#f0fdf4',
                                    border: '1px solid #bbf7d0',
                                    color: '#166534',
                                    borderRadius: '10px',
                                    fontSize: '13.5px',
                                    fontWeight: 600,
                                }}
                            >
                                {flash.success}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}

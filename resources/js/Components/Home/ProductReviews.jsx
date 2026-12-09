import { Link, useForm, usePage } from '@inertiajs/react';

function StarRow({ filledCount = 0, active = false, size = 16 }) {
    return (
        <span
            className={`kimura-stars-svg ${active ? 'is-rated' : 'is-empty'}`}
            aria-hidden="true"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}
        >
            {[1, 2, 3, 4, 5].map((idx) => {
                const isFilled = active && idx <= filledCount;
                return (
                    <svg
                        key={idx}
                        width={size}
                        height={size}
                        viewBox="0 0 24 24"
                        fill={isFilled ? '#f59e0b' : 'none'}
                        stroke={isFilled ? '#f59e0b' : '#cbd5e1'}
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                    </svg>
                );
            })}
        </span>
    );
}

export default function ProductReviews({ productId }) {
    const { reviews, promedioEstrellas, totalReviews, canReview, ownReview, auth, flash } =
        usePage().props;
    const { data, setData, post, processing, errors } = useForm({
        calificacion: ownReview?.calificacion || 5,
        comentario: ownReview?.comentario || '',
    });

    const hasReviews = Number(totalReviews || 0) > 0;
    const roundedStars = hasReviews
        ? Math.max(0, Math.min(5, Math.round(Number(promedioEstrellas) || 0)))
        : 0;

    return (
        <section
            aria-labelledby="product-reviews-title"
            className="kimura-pdp-shell kimura-section-block"
        >
            <div className="kimura-section-head">
                <div>
                    <span className="kimura-section-eyebrow">Compras verificadas</span>
                    <h2 id="product-reviews-title" className="kimura-section-title">
                        Opiniones de compradores
                    </h2>
                </div>
            </div>

            <div className="kimura-reviews-card">
                <div className="kimura-reviews-layout">
                    {/* Columna Resumen */}
                    <div className="kimura-reviews-scorebox">
                        {hasReviews ? (
                            <>
                                <div className="kimura-score-big">{promedioEstrellas}</div>
                                <div style={{ marginBottom: 8 }}>
                                    <StarRow filledCount={roundedStars} active={true} size={18} />
                                </div>
                                <p style={{ margin: '0 0 14px 0', fontSize: '13px', color: '#64748b' }}>
                                    Basado en {totalReviews}{' '}
                                    {totalReviews === 1 ? 'compra verificada' : 'compras verificadas'}
                                </p>
                            </>
                        ) : (
                            <>
                                <div
                                    style={{
                                        fontSize: '17px',
                                        fontWeight: 700,
                                        color: '#334155',
                                        marginBottom: '8px',
                                    }}
                                >
                                    Sin opiniones
                                </div>
                                <div style={{ marginBottom: 10 }}>
                                    <StarRow filledCount={0} active={false} size={18} />
                                </div>
                                <p style={{ margin: '0 0 14px 0', fontSize: '12.5px', color: '#64748b', lineHeight: 1.45 }}>
                                    Este producto aún no cuenta con calificaciones verificadas.
                                </p>
                            </>
                        )}

                        {!canReview && !auth?.user && (
                            <Link
                                href="/login"
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: '100%',
                                    minHeight: '40px',
                                    padding: '8px 14px',
                                    backgroundColor: '#004797',
                                    color: '#ffffff',
                                    borderRadius: '8px',
                                    textDecoration: 'none',
                                    fontSize: '13px',
                                    fontWeight: 650,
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
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                {reviews?.data?.map((review) => (
                                    <article
                                        key={review.id}
                                        style={{
                                            padding: '16px 18px',
                                            backgroundColor: '#f8fafc',
                                            borderRadius: '12px',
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
                                                        width: '32px',
                                                        height: '32px',
                                                        borderRadius: '50%',
                                                        backgroundColor: '#004797',
                                                        color: '#ffffff',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        fontWeight: 700,
                                                        fontSize: '12.5px',
                                                    }}
                                                >
                                                    {review.nombre?.charAt(0)?.toUpperCase() || 'C'}
                                                </div>
                                                <div>
                                                    <strong style={{ color: '#0f172a', fontSize: '13.5px', display: 'block' }}>
                                                        {review.nombre}
                                                    </strong>
                                                    <small style={{ color: '#94a3b8', fontSize: '12px' }}>
                                                        {review.fecha}
                                                    </small>
                                                </div>
                                            </div>
                                            <div aria-label={`${review.calificacion} de 5 estrellas`}>
                                                <StarRow
                                                    filledCount={Number(review.calificacion || 0)}
                                                    active={true}
                                                    size={15}
                                                />
                                            </div>
                                        </div>
                                        <p
                                            style={{
                                                whiteSpace: 'pre-wrap',
                                                color: '#334155',
                                                fontSize: '13.5px',
                                                lineHeight: 1.55,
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
                                    padding: '20px',
                                    backgroundColor: '#f8fafc',
                                    borderRadius: '12px',
                                    border: '1px solid #e2e8f0',
                                }}
                            >
                                <strong style={{ display: 'block', color: '#0f172a', fontSize: '14px', marginBottom: '4px' }}>
                                    Todavía no hay opiniones publicadas
                                </strong>
                                <p style={{ color: '#64748b', fontSize: '13px', margin: 0, lineHeight: 1.5 }}>
                                    {auth?.user
                                        ? 'Cuando completes la compra de este equipo podrás registrar tu calificación aquí.'
                                        : 'Solo los clientes con compras confirmadas pueden publicar calificaciones.'}
                                </p>
                            </div>
                        )}

                        {reviews?.links && reviews.links.length > 3 && (
                            <nav aria-label="Páginas de reseñas" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                {reviews.links.map((link, index) =>
                                    link.url ? (
                                        <Link
                                            key={index}
                                            href={link.url}
                                            preserveScroll
                                            style={{
                                                padding: '7px 12px',
                                                borderRadius: '8px',
                                                border: '1px solid #cbd5e1',
                                                textDecoration: 'none',
                                                fontSize: '13px',
                                                fontWeight: 600,
                                                backgroundColor: link.active ? '#004797' : '#ffffff',
                                                color: link.active ? '#ffffff' : '#0f172a',
                                            }}
                                        >
                                            {index === 0
                                                ? 'Anterior'
                                                : index === reviews.links.length - 1
                                                  ? 'Siguiente'
                                                  : link.label}
                                        </Link>
                                    ) : null
                                )}
                            </nav>
                        )}

                        {flash?.review_notice && (
                            <p
                                role="status"
                                style={{
                                    padding: '12px 16px',
                                    backgroundColor: 'rgba(0, 71, 151, 0.08)',
                                    color: '#004797',
                                    borderRadius: '10px',
                                    margin: 0,
                                    fontSize: '13px',
                                    fontWeight: 600,
                                }}
                            >
                                {flash.review_notice}
                            </p>
                        )}

                        {canReview && (
                            <form
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    post(`/producto/${productId}/resenas`, { preserveScroll: true });
                                }}
                                style={{
                                    padding: '20px',
                                    backgroundColor: '#f8fafc',
                                    borderRadius: '12px',
                                    border: '1px solid #e2e8f0',
                                }}
                            >
                                <h3 style={{ margin: '0 0 14px 0', fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                                    {ownReview ? 'Actualizar tu opinión' : 'Calificar este producto'}
                                </h3>

                                <div style={{ marginBottom: '14px' }}>
                                    <label
                                        htmlFor="review-rating"
                                        style={{
                                            display: 'block',
                                            fontWeight: 600,
                                            fontSize: '13px',
                                            color: '#334155',
                                            marginBottom: '6px',
                                        }}
                                    >
                                        Calificación
                                    </label>
                                    <select
                                        id="review-rating"
                                        value={data.calificacion}
                                        onChange={(event) => setData('calificacion', Number(event.target.value))}
                                        style={{
                                            padding: '9px 12px',
                                            borderRadius: '8px',
                                            border: '1px solid #cbd5e1',
                                            backgroundColor: '#ffffff',
                                            fontSize: '13.5px',
                                            fontWeight: 600,
                                            color: '#0f172a',
                                        }}
                                    >
                                        {[5, 4, 3, 2, 1].map((value) => (
                                            <option key={value} value={value}>
                                                {value} {value === 1 ? 'estrella' : 'estrellas'}
                                            </option>
                                        ))}
                                    </select>
                                    {errors.calificacion && (
                                        <p style={{ color: '#b91c1c', fontSize: '12.5px', marginTop: '4px' }}>
                                            {errors.calificacion}
                                        </p>
                                    )}
                                </div>

                                <div style={{ marginBottom: '14px' }}>
                                    <label
                                        htmlFor="review-comment"
                                        style={{
                                            display: 'block',
                                            fontWeight: 600,
                                            fontSize: '13px',
                                            color: '#334155',
                                            marginBottom: '6px',
                                        }}
                                    >
                                        Comentario
                                    </label>
                                    <textarea
                                        id="review-comment"
                                        rows={4}
                                        value={data.comentario}
                                        onChange={(event) => setData('comentario', event.target.value)}
                                        placeholder="Comparte tu experiencia de uso con este equipo..."
                                        style={{
                                            width: '100%',
                                            padding: '10px 12px',
                                            borderRadius: '8px',
                                            border: '1px solid #cbd5e1',
                                            fontSize: '13.5px',
                                            fontFamily: 'inherit',
                                            boxSizing: 'border-box',
                                            resize: 'vertical',
                                        }}
                                    />
                                    {errors.comentario && (
                                        <p style={{ color: '#b91c1c', fontSize: '12.5px', marginTop: '4px' }}>
                                            {errors.comentario}
                                        </p>
                                    )}
                                </div>

                                <button
                                    type="submit"
                                    disabled={processing}
                                    style={{
                                        minHeight: '40px',
                                        padding: '0 18px',
                                        backgroundColor: '#004797',
                                        color: '#ffffff',
                                        border: 'none',
                                        borderRadius: '8px',
                                        fontWeight: 650,
                                        fontSize: '13.5px',
                                        cursor: processing ? 'not-allowed' : 'pointer',
                                        opacity: processing ? 0.7 : 1,
                                    }}
                                >
                                    {processing ? 'Guardando...' : 'Publicar opinión'}
                                </button>
                            </form>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}

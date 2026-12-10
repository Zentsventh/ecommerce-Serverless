import { Head } from "@inertiajs/react";
import {
  ArrowDownToLine, ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown,
  CircleHelp, FileText, LibraryBig, Search, ShieldCheck, Store, Users, X,
} from "lucide-react";
import AdminLayout from "../../../Layouts/AdminLayout";
import ScreenGuide from "./ScreenGuide";

const normalize = (value) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const groupFor = (book) => book.category === "funciones" ? "equipo" : book.category;
const imageFor = (book) => book.chapters.find((item) => item.screens?.length)?.screens[0];

export default function ManualsView({
  library, book, chapter, chapterIndex, selected, query, setQuery, filter, setFilter,
  saved, saveBookmark, progressKey, downloading, downloadingId, error, direction, reader,
  turn, openBook, openJourney, download, screen, setScreen, dialog,
}) {
  const queryText = normalize(query.trim());
  const roleBooks = library.books.filter((item) => item.category === "funciones");
  const generalBooks = library.books.filter((item) => item.category !== "funciones");
  const allChapters = library.books.flatMap((item) => item.chapters.map((entry, index) => ({
    book: item,
    chapter: entry,
    index,
  })));
  const searchResults = queryText ? allChapters.filter(({ book: item, chapter: entry }) =>
    normalize([item.title, item.description, entry.title, entry.intro, entry.location, entry.sections?.map((section) => `${section.title} ${section.steps.join(" ")}`).join(" ")].join(" ")).includes(queryText)
  ).slice(0, 12) : [];
  const visibleGeneral = generalBooks.filter((item) => filter === "todos" || filter === groupFor(item));
  const visibleRoles = roleBooks.filter((item) => filter === "todos" || filter === "equipo");
  const totalProcesses = library.books.reduce((total, item) => total + item.chapters.length, 0);
  const filters = [
    { id: "todos", title: "Todos" },
    { id: "tienda", title: "Tienda" },
    { id: "panel", title: "Panel" },
    { id: "equipo", title: "Por rol" },
    { id: "control", title: "Operación" },
  ];

  return <AdminLayout title="Manuales" section="Administración">
    <Head title="Centro de ayuda · Ferretería Kimora" />
    <main className="manuals-shell">
      <header className="guide-header">
        <div className="guide-brand">
          <img src={library.logo} alt="Ferretería Kimora" />
          <span className="guide-brand-divider" />
          <span>Centro de ayuda</span>
        </div>
        <div className="guide-header-actions">
          <span className="guide-version"><span /> Edición {library.version}</span>
          {library.fullLibrary && <button type="button" className="guide-button guide-button--primary" onClick={() => download("completo")} disabled={downloading}>
            <ArrowDownToLine size={16} />{downloadingId === "completo" ? "Preparando compendio…" : "Descargar compendio PDF"}
          </button>}
        </div>
      </header>

      <section className="guide-hero">
        <div className="guide-hero-copy">
          <span className="guide-kicker"><LibraryBig size={15} /> GUÍAS DE LA PLATAFORMA</span>
          <h1>Todo el negocio,<br /><em>paso a paso.</em></h1>
          <p>Procedimientos actualizados para atender clientes, vender, preparar pedidos y administrar la tienda. El contenido disponible respeta los permisos de tu cuenta.</p>
          <label className="guide-global-search">
            <Search size={19} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Busca un proceso, módulo o tarea…" aria-label="Buscar en todos los manuales" />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Limpiar búsqueda"><X size={16} /></button>}
            <kbd>Buscar</kbd>
          </label>
          <div className="guide-hero-meta"><ShieldCheck size={15} /> Guías disponibles según tu rol y permisos</div>
        </div>
        <div className="guide-hero-panel" aria-label="Resumen del centro de ayuda">
          <div className="guide-hero-mark"><BookOpen size={27} /></div>
          <strong>Una sola referencia<br />para trabajar mejor.</strong>
          <span>Desde la primera visita del cliente hasta el cierre de la operación.</span>
          <div className="guide-stats">
            <div><b>{library.books.length}</b><span>guías</span></div>
            <div><b>{totalProcesses}</b><span>procesos</span></div>
            <div><b>{roleBooks.length}</b><span>roles</span></div>
          </div>
          <span className="guide-reviewed">Revisión documental · {library.reviewed}</span>
        </div>
        <div className="guide-hero-orb guide-hero-orb--one" />
        <div className="guide-hero-orb guide-hero-orb--two" />
      </section>

      {error && <p className="guide-error" role="alert"><CircleHelp size={17} />{error}</p>}

      {!queryText && library.journey.length > 0 && <section className="guide-journey" aria-label="Proceso de compra">
        <div className="guide-section-heading">
          <div><span className="guide-kicker">DEL MOSTRADOR A LA ENTREGA</span><h2>El ciclo de una compra</h2></div>
          <p>Recorre las etapas del cliente y del equipo.</p>
        </div>
        <div className="guide-journey-track">{library.journey.map((item, index) => <button type="button" key={`${item.book}-${item.chapter}`} onClick={() => openJourney(item)}>
          <span className="guide-journey-index">{String(index + 1).padStart(2, "0")}</span>
          <span className="guide-journey-label">{item.label}</span>
          {index < library.journey.length - 1 && <ArrowRight size={15} aria-hidden="true" />}
        </button>)}</div>
      </section>}

      <section className="guide-library" aria-label="Biblioteca de procesos">
        <div className="guide-section-heading guide-library-heading">
          <div><span className="guide-kicker">BIBLIOTECA DE PROCESOS</span><h2>{queryText ? "Resultados de búsqueda" : "Encuentra la guía correcta"}</h2></div>
          {!queryText && <span className="guide-count">{library.books.length} guías disponibles</span>}
        </div>

        {!queryText && <div className="guide-filters" role="tablist" aria-label="Filtrar guías">
          {filters.map((item) => <button type="button" key={item.id} role="tab" aria-selected={filter === item.id} className={filter === item.id ? "active" : ""} onClick={() => setFilter(item.id)}>{item.title}</button>)}
        </div>}

        {queryText ? (searchResults.length ? <div className="guide-results" role="list">
          {searchResults.map(({ book: item, chapter: entry, index }) => <button type="button" role="listitem" className="guide-result" key={`${item.id}-${entry.id}`} onClick={() => openJourney({ book: item.id, chapter: entry.id })}>
            <span className="guide-result-icon">{item.category === "tienda" ? <Store size={17} /> : item.category === "funciones" ? <Users size={17} /> : <BookOpen size={17} />}</span>
            <span className="guide-result-copy"><small>{item.title} · Proceso {String(index + 1).padStart(2, "0")}</small><strong>{entry.title}</strong><span>{entry.intro}</span></span>
            <ArrowRight size={17} />
          </button>)}
        </div> : <div className="guide-empty"><Search size={20} /><strong>No encontramos ese proceso</strong><span>Prueba con palabras como inventario, pago, cliente o entrega.</span></div>) : <>
          {visibleRoles.length > 0 && <section className="guide-subsection">
            <div className="guide-subheading"><div><span className="guide-sub-icon"><Users size={17} /></span><div><h3>Guías por rol</h3><p>Responsabilidades y procesos de cada función.</p></div></div><span>El acceso efectivo depende de los permisos asignados</span></div>
            <div className="guide-role-grid">{visibleRoles.map((item) => <article className={`guide-role-card ${selected === item.id ? "selected" : ""}`} key={item.id}>
              <button type="button" className="guide-role-open" onClick={() => openBook(item)} aria-pressed={selected === item.id}>
                <span className="guide-role-badge">{item.assigned ? <Check size={15} /> : <Users size={16} />}</span>
                <span className="guide-role-title">{item.title}</span>
                <span className="guide-role-description">{item.description}</span>
                <span className="guide-role-meta">{item.assigned ? "TU ROL" : "GUÍA DE REFERENCIA"} · {item.chapters.length} procesos</span>
              </button>
              <button type="button" className="guide-role-pdf" onClick={() => download(item.id)} disabled={downloading} aria-label={`Descargar guía PDF: ${item.title}`} title={`Descargar ${item.title} en PDF`}>
                <ArrowDownToLine size={15} />{downloadingId === item.id ? "PDF…" : "PDF"}
              </button>
            </article>)}</div>
          </section>}

          {visibleGeneral.length > 0 && <section className="guide-subsection">
            <div className="guide-subheading"><div><span className="guide-sub-icon guide-sub-icon--blue"><BookOpen size={17} /></span><div><h3>Manuales por área</h3><p>Procesos de la tienda, panel de control y operación diaria.</p></div></div><span>Guías completas en pantalla y PDF</span></div>
            <div className="guide-book-grid">{visibleGeneral.map((item) => {
              const visual = imageFor(item);
              const category = library.categories.find((entry) => entry.id === item.category);
              return <article className={`guide-book-card ${selected === item.id ? "selected" : ""}`} key={item.id}>
                <button type="button" className="guide-book-open" onClick={() => openBook(item)} aria-pressed={selected === item.id}>
                  <span className={`guide-book-image guide-book-image--${item.color || "ink"}`}>{visual && <img src={`/admin/manuales/imagen/${encodeURIComponent(visual.src.split("/").pop())}?v=${encodeURIComponent(visual.version || "")}`} alt="" loading="lazy" />}<span>{item.category === "tienda" ? <Store size={19} /> : <BookOpen size={19} />}</span></span>
                  <span className="guide-book-content"><small>{category?.title || "PROCESO"} · {item.chapters.length} procesos</small><strong>{item.title}</strong><span>{item.description}</span><span className="guide-book-link">{selected === item.id ? "Abierta para lectura" : "Abrir manual"}<ArrowRight size={15} /></span></span>
                </button>
                <button type="button" className="guide-book-download" onClick={() => download(item.id)} disabled={downloading}><ArrowDownToLine size={14} />{downloadingId === item.id ? "Preparando PDF…" : "Descargar PDF"}</button>
              </article>;
            })}</div>
          </section>}
        </>}
      </section>

      {chapter && <section id="manual-reader" className="guide-reader" aria-label={`Lector: ${book.title}`}>
        <header className="guide-reader-header">
          <div><span className="guide-kicker">LECTOR DE PROCEDIMIENTOS</span><h2>{book.title}</h2><p>{book.description}</p></div>
          <div className="guide-reader-actions">
            <span className="guide-reader-progress">{chapterIndex + 1} / {book.chapters.length}</span>
            <button type="button" className="guide-button guide-button--light" onClick={() => download(book.id)} disabled={downloading}><FileText size={15} />{downloadingId === book.id ? "Preparando…" : "PDF de esta guía"}</button>
            {library.fullLibrary && <button type="button" className="guide-button guide-button--outline" onClick={() => download("completo")} disabled={downloading}><ArrowDownToLine size={15} />Compendio completo</button>}
          </div>
        </header>
        <div className="guide-reader-layout">
          <aside className="guide-index">
            <div className="guide-index-title"><span>CONTENIDO</span><b>{book.chapters.length} procesos</b></div>
            <label className="guide-index-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar en la biblioteca" aria-label="Buscar en la biblioteca" /></label>
            <nav aria-label="Procesos de esta guía">{book.chapters.map((item, index) => <button type="button" key={`${book.id}-${item.id}`} onClick={() => turn(index)} className={index === chapterIndex ? "active" : ""} aria-current={index === chapterIndex ? "page" : undefined}><span>{String(index + 1).padStart(2, "0")}</span>{item.title}</button>)}</nav>
          </aside>
          <article className="guide-reading">
            {error && <p className="guide-error" role="alert"><CircleHelp size={17} />{error}</p>}
            <div ref={reader} className={`guide-chapter ${direction}`} tabIndex={0} aria-label="Contenido del proceso; usa las flechas izquierda y derecha para navegar" onKeyDown={(event) => {
              if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
              if (event.key === "ArrowRight") { event.preventDefault(); turn(chapterIndex + 1); }
              if (event.key === "ArrowLeft") { event.preventDefault(); turn(chapterIndex - 1); }
            }}>
              <div className="guide-chapter-heading"><span className="guide-kicker">PROCESO {String(chapterIndex + 1).padStart(2, "0")} · {chapter.tag}</span><h3>{chapter.title}</h3><p>{chapter.intro}</p><span className="guide-location">{chapter.location}</span></div>
              {(chapter.permission || chapter.adminOnly) && <div className={`guide-permission ${chapter.permissionGranted ? "granted" : "required"}`}><ShieldCheck size={17} /><span>{chapter.permissionGranted ? "Tu cuenta tiene acceso a este proceso." : "Este proceso requiere permisos adicionales."} {chapter.permission && <b>{chapter.permission}</b>}{chapter.adminOnly ? " · rol admin" : ""}</span></div>}
              {chapter.screens?.length > 0 && <section className="guide-visuals" aria-label="Referencias visuales">{chapter.screens.map((item) => <ScreenGuide key={`${chapter.id}-${item.src}`} screen={item} onExpand={setScreen} />)}</section>}
              <details className="guide-process-details" open><summary><span><BookOpen size={17} /> Procedimiento</span><ChevronDown size={17} /></summary><div className="guide-process-body">
                {chapter.before?.length > 0 && <div className="guide-prerequisites"><strong>Antes de empezar</strong><ul>{chapter.before.map((item) => <li key={item}>{item}</li>)}</ul></div>}
                {chapter.sections?.map((section) => <section className="guide-process-section" key={section.title}><h4>{section.title}</h4><ol>{section.steps.map((step) => <li key={step}>{step}</li>)}</ol></section>)}
                {chapter.outcome && <div className="guide-result"><strong>Resultado esperado</strong><p>{chapter.outcome}</p></div>}
                {chapter.note && <div className="guide-control"><strong>Control y seguridad</strong><p>{chapter.note}</p></div>}
              </div></details>
              <footer className="guide-chapter-footer"><button type="button" onClick={() => saveBookmark(book.id, chapterIndex)}><Check size={15} /> Guardar como referencia</button><span>{saved ? "Referencia guardada en este dispositivo" : "Puedes volver a este procedimiento cuando lo necesites"}</span></footer>
            </div>
            <div className="guide-pagination"><button type="button" onClick={() => turn(chapterIndex - 1)} disabled={chapterIndex === 0}><ArrowLeft size={16} /> Anterior</button><div><span>{chapterIndex + 1} de {book.chapters.length}</span><div><i style={{ width: `${((chapterIndex + 1) / book.chapters.length) * 100}%` }} /></div></div><button type="button" onClick={() => turn(chapterIndex + 1)} disabled={chapterIndex === book.chapters.length - 1}>Siguiente <ArrowRight size={16} /></button></div>
          </article>
        </div>
      </section>}

      <footer className="guide-footer"><div><ShieldCheck size={18} /><p>{library.scope}</p></div><span>Documento de trabajo · v{library.version}</span></footer>
      {screen && <dialog ref={dialog} className="guide-dialog" onClose={() => setScreen(null)} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }} aria-label={`Imagen ampliada: ${screen.title}`}><div className="guide-dialog-heading"><div><span className="guide-kicker">REFERENCIA VISUAL</span><h2>{screen.title}</h2></div><button type="button" onClick={() => dialog.current?.close()} aria-label="Cerrar imagen"><X size={19} /></button></div><ScreenGuide screen={screen} /></dialog>}
    </main>
  </AdminLayout>;
}

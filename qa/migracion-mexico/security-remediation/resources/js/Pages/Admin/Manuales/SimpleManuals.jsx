import { useEffect, useRef, useState } from "react";
import { Head } from "@inertiajs/react";
import { ArrowDownToLine, ArrowLeft, ArrowRight, BookOpen, ChevronLeft, ChevronRight, Download, LoaderCircle, Search, Users } from "lucide-react";
import AdminLayout from "../../../Layouts/AdminLayout";

const pdfOptions = async () => {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
};

function PdfBook({ manualId, title, version }) {
  const canvasRef = useRef(null);
  const [pdf, setPdf] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [turnDirection, setTurnDirection] = useState("");
  const [blobUrl, setBlobUrl] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    setPdf(null);
    setPageNumber(1);

    (async () => {
      try {
        const response = await fetch(`/admin/manuales/${manualId}/pdf`, { headers: { Accept: "application/pdf" } });
        if (!response.ok) throw new Error("No se pudo abrir el manual.");
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }
        setBlobUrl(url);
        const pdfjs = await pdfOptions();
        const task = pdfjs.getDocument({ data: await blob.arrayBuffer() });
        const document = await task.promise;
        if (!cancelled) {
          setPdf(document);
          setPages(document.numPages);
        }
      } catch (reason) {
        if (!cancelled) setError(reason?.message || "No se pudo abrir el manual.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [manualId]);

  useEffect(() => {
    if (!pdf || !canvasRef.current) return;
    let cancelled = false;

    (async () => {
      const page = await pdf.getPage(pageNumber);
      if (cancelled) return;
      const canvas = canvasRef.current;
      const context = canvas.getContext("2d");
      const viewport = page.getViewport({ scale: 1.15 });
      const deviceScale = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewport.width * deviceScale);
      canvas.height = Math.floor(viewport.height * deviceScale);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;
      context.setTransform(deviceScale, 0, 0, deviceScale, 0, 0);
      await page.render({ canvasContext: context, viewport }).promise;
    })();

    return () => { cancelled = true; };
  }, [pdf, pageNumber]);

  useEffect(() => () => {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
  }, [blobUrl]);

  const turn = (next) => {
    if (next < 1 || next > pages || next === pageNumber) return;
    setTurnDirection(next > pageNumber ? "manual-page-next" : "manual-page-prev");
    window.setTimeout(() => {
      setPageNumber(next);
      window.setTimeout(() => setTurnDirection(""), 330);
    }, 110);
  };

  const download = () => {
    if (!blobUrl) return;
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = `${manualId}-kimora-v${version}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return <section className="simple-book" aria-label={`Libro: ${title}`}>
    <header className="simple-book-header">
      <div><span className="simple-eyebrow">MANUAL POR PUESTO</span><h2>{title}</h2></div>
      <button type="button" className="simple-download" onClick={download} disabled={!blobUrl}><Download size={17} /> Descargar PDF</button>
    </header>

    <div className="simple-book-stage">
      {loading && <div className="simple-book-loading"><LoaderCircle size={24} /> Abriendo páginas…</div>}
      {!loading && error && <div className="simple-book-empty"><BookOpen size={28} /><strong>No se pudo abrir el manual</strong><span>{error}</span></div>}
      {!loading && !error && <>
        <button type="button" className="simple-page-button simple-page-button--left" onClick={() => turn(pageNumber - 1)} disabled={pageNumber === 1} aria-label="Página anterior"><ChevronLeft size={22} /></button>
        <div className={`simple-page ${turnDirection}`}><canvas ref={canvasRef} aria-label={`Página ${pageNumber} de ${pages}`} /></div>
        <button type="button" className="simple-page-button simple-page-button--right" onClick={() => turn(pageNumber + 1)} disabled={pageNumber === pages} aria-label="Página siguiente"><ChevronRight size={22} /></button>
      </>}
    </div>

    {!loading && !error && <footer className="simple-book-footer">
      <button type="button" onClick={() => turn(pageNumber - 1)} disabled={pageNumber === 1}><ArrowLeft size={16} /> Anterior</button>
      <span>Página {pageNumber} de {pages}</span>
      <button type="button" onClick={() => turn(pageNumber + 1)} disabled={pageNumber === pages}>Siguiente <ArrowRight size={16} /></button>
    </footer>}
  </section>;
}

export default function SimpleManuals({ library }) {
  const roleBooks = library.books.filter((book) => book.category === "funciones");
  const initial = roleBooks.find((book) => book.assigned) || roleBooks[0];
  const [selected, setSelected] = useState(initial?.id || "completo");
  const [query, setQuery] = useState("");
  const selectedBook = roleBooks.find((book) => book.id === selected);
  const title = selectedBook?.title || "Manual completo";
  const normalized = query.trim().toLowerCase();
  const visible = roleBooks.filter((book) => !normalized || `${book.title} ${book.description}`.toLowerCase().includes(normalized));

  return <AdminLayout title="Manuales" section="Administración">
    <Head title="Manuales por puesto · Ferretería Kimora" />
    <main className="simple-manuals">
      <header className="simple-manuals-header">
        <div className="simple-brand"><img src={library.logo} alt="Ferretería Kimora" /><span /><strong>Manuales por puesto</strong></div>
        {library.fullLibrary && <button type="button" className="simple-download simple-download--light" onClick={() => setSelected("completo")}>Manual completo</button>}
      </header>

      <section className="simple-intro">
        <div>
          <span className="simple-eyebrow"><BookOpen size={14} /> GUÍA REAL DEL TRABAJO</span>
          <h1>El manual de tu puesto,<br /><em>página por página.</em></h1>
          <p>Procesos concretos según el rol asignado. Abre el manual, pasa las páginas y descárgalo como PDF.</p>
        </div>
        <label className="simple-search"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar un puesto" /></label>
      </section>

      <section className="simple-role-list" aria-label="Manuales por rol">
        <div className="simple-role-list-title"><div><span className="simple-eyebrow">PUESTOS DEL EQUIPO</span><h2>Elige tu manual</h2></div><span>{visible.length} disponibles</span></div>
        <div className="simple-role-grid">
          {visible.map((book) => <button type="button" key={book.id} className={`simple-role-card ${selected === book.id ? "active" : ""}`} onClick={() => setSelected(book.id)}>
            <span className="simple-role-icon"><Users size={20} /></span>
            <span><small>{book.assigned ? "TU ROL ACTIVO" : "GUÍA DE REFERENCIA"}</small><strong>{book.title}</strong><em>{book.description}</em></span>
            <ArrowRight size={18} />
          </button>)}
        </div>
      </section>

      <PdfBook manualId={selected} title={title} version={library.version} />
    </main>
  </AdminLayout>;
}

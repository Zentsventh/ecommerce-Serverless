import { useEffect, useRef, useState } from "react";
import ManualsView from "./ManualsView";
import "../../../../css/admin/manuals.css";

const preference = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };

export default function Manuals({ library }) {
  const [selected, setSelected] = useState(library.books[0].id);
  const book = library.books.find((item) => item.id === selected) || library.books[0];
  const [chapterIndex, setChapterIndex] = useState(0);
  const [query, setQuery] = useState("");
  const [sound, setSound] = useState(() => preference("manuals.sound", true));
  const [direction, setDirection] = useState("forward");
  const [downloadingId, setDownloadingId] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [screen, setScreen] = useState(null);
  const dialog = useRef(null);
  const audio = useRef(null);
  const reader = useRef(null);
  const chapter = book.chapters[chapterIndex];
  const downloading = Boolean(downloadingId);
  const progressKey = (id) => `manuals.${library.version}.${id}.bookmark`;

  useEffect(() => () => { audio.current?.close().catch(() => {}); }, []);
  useEffect(() => { if (screen && dialog.current && !dialog.current.open) dialog.current.showModal(); }, [screen]);
  useEffect(() => { setSaved(preference(progressKey(book.id), -1) === chapterIndex); }, [book.id, chapterIndex]);

  const playPage = () => {
    if (!sound) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const context = audio.current || (audio.current = new AudioContext());
      context.resume().catch(() => {});
      const length = Math.floor(context.sampleRate * 0.24);
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1);
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1600, context.currentTime);
      filter.frequency.exponentialRampToValueAtTime(650, context.currentTime + 0.24);
      filter.Q.value = 0.7;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(0.13, context.currentTime + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.24);
      source.connect(filter); filter.connect(gain); gain.connect(context.destination);
      source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
      source.start(); source.stop(context.currentTime + 0.25);
    } catch { /* Reading remains available without audio support. */ }
  };

  const turn = (next) => {
    if (next < 0 || next >= book.chapters.length || next === chapterIndex) return;
    setDirection(next > chapterIndex ? "forward" : "backward");
    setChapterIndex(next);
    playPage();
  };
  const openBook = (item) => {
    const bookmark = preference(progressKey(item.id), 0);
    setChapterIndex(Number.isInteger(bookmark) ? Math.max(0, Math.min(bookmark, item.chapters.length - 1)) : 0);
    setSelected(item.id);
    setQuery(""); setError("");
    setDirection("forward");
    playPage();
    document.getElementById("manual-reader")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const openJourney = (item) => {
    const target = library.books.find((entry) => entry.id === item.book);
    if (!target) return;
    const index = target.chapters.findIndex((entry) => entry.id === item.chapter);
    setSelected(target.id); setChapterIndex(Math.max(index, 0)); setQuery(""); setError("");
    setDirection("forward"); playPage();
    document.getElementById("manual-reader")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const download = async (targetId = book.id) => {
    const manualId = typeof targetId === "string" && targetId ? targetId : book.id;
    setDownloadingId(manualId); setError("");
    try {
      const response = await fetch(`/admin/manuales/${manualId}/pdf`, { headers: { Accept: "application/pdf" } });
      if (!response.ok || !response.headers.get("content-type")?.includes("application/pdf")) throw new Error();
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = manualId === "completo"
        ? `manual-completo-kimora-v${library.version}.pdf`
        : `manual-${manualId}-v${library.version}.pdf`;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      setError("No se pudo generar o descargar el PDF. Verifica tu conexión y sesión activa e inténtalo nuevamente.");
    } finally {
      setDownloadingId("");
    }
  };

  return <ManualsView {...{ library, book, chapter, chapterIndex, selected, query, setQuery, sound, setSound, saved, setSaved, save, progressKey, downloading, downloadingId, error, direction, reader, turn, openBook, openJourney, download, screen, setScreen, dialog }} />;
}

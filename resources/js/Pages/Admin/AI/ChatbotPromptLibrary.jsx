import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { BookOpen, Plus, Save } from 'lucide-react';

const endpoint = '/admin/api/chatbot-knowledge/prompts';
const blank = { title: '', content: '', enabled: false };
const errorMessage = error => Object.values(error.response?.data?.errors || {}).flat().join(' ') || error.response?.data?.message || 'No se pudo completar la solicitud.';

export default function ChatbotPromptLibrary() {
    const [page, setPage] = useState(1), [revision, setRevision] = useState(0), [list, setList] = useState(null);
    const [form, setForm] = useState(blank), [busy, setBusy] = useState(false), [notice, setNotice] = useState(''), [error, setError] = useState(''), [deleting, setDeleting] = useState(null);
    useEffect(() => { const controller = new AbortController(); axios.get(endpoint, { params: { page }, signal: controller.signal }).then(({ data }) => setList(data)).catch(e => { if (!controller.signal.aborted) setError(errorMessage(e)); }); return () => controller.abort(); }, [page, revision]);
    const edit = async id => { setBusy(true); setError(''); try { const { data } = await axios.get(`${endpoint}/${id}`); setForm({ ...data, enabled: Boolean(data.enabled) }); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); } };
    const save = async event => { event.preventDefault(); setBusy(true); setError(''); setNotice(''); try { if (form.id) await axios.put(`${endpoint}/${form.id}`, form); else await axios.post(endpoint, form); setForm(blank); setRevision(v => v + 1); setNotice('Instrucción guardada. Las activas se aplican en las próximas respuestas.'); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); } };
    const remove = async id => { setBusy(true); setError(''); try { await axios.delete(`${endpoint}/${id}`); if (form.id === id) setForm(blank); setDeleting(null); setRevision(v => v + 1); setNotice('Instrucción eliminada.'); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); } };
    return <section className="knowledge-card"><h2><BookOpen size={20} />Instrucciones del chatbot</h2><p>Guarda reglas específicas del negocio y activa solo las que quieras usar. Las reglas principales de seguridad y precisión se mantienen protegidas.</p>
        {error && <div className="knowledge-notice is-error" role="alert">{error}</div>}{notice && <div className="knowledge-notice" role="status">{notice}</div>}
        <div className="knowledge-grid"><form onSubmit={save}>
            <label>Título<input required maxLength={160} value={form.title} onChange={e => setForm(v => ({ ...v, title: e.target.value }))} placeholder="Estilo de atención y tono" /></label>
            <label>Instrucciones<textarea required minLength={10} maxLength={8000} rows={8} value={form.content} onChange={e => setForm(v => ({ ...v, content: e.target.value }))} placeholder="Escribe cómo debe responder el asistente en este tema…" /><small>{form.content.length.toLocaleString('es-PE')} / 8.000 caracteres</small></label>
            <label className="knowledge-check"><input type="checkbox" checked={Boolean(form.enabled)} onChange={e => setForm(v => ({ ...v, enabled: e.target.checked }))} />Activa para las respuestas</label>
            <div className="knowledge-actions"><button className="is-primary" disabled={busy}><Save size={16} />{form.id ? 'Guardar cambios' : 'Crear instrucción'}</button>{form.id && <button type="button" disabled={busy} onClick={() => setForm(blank)}>Cancelar edición</button>}</div>
        </form><div><h3>Biblioteca</h3>{!list ? <p>Cargando…</p> : !list.data.length ? <div className="knowledge-empty"><Plus size={28} /><p>Aún no hay instrucciones guardadas.</p></div> : list.data.map(item => <article className="knowledge-source" key={item.id}><strong>{item.title}</strong><small>{item.enabled ? 'Activa' : 'Inactiva'} · Actualizada {new Date(item.updated_at).toLocaleDateString('es-PE')}</small><p className="knowledge-prompt-preview">{item.content}</p><div className="knowledge-actions"><button disabled={busy} onClick={() => edit(item.id)}>Editar</button>{deleting === item.id ? <><button disabled={busy} onClick={() => remove(item.id)}>Confirmar eliminación</button><button onClick={() => setDeleting(null)}>Cancelar</button></> : <button disabled={busy} onClick={() => setDeleting(item.id)}>Eliminar</button>}</div></article>)}
            {list?.last_page > 1 && <div className="knowledge-actions"><button disabled={page <= 1 || busy} onClick={() => setPage(v => v - 1)}>Anterior</button><span>{page} / {list.last_page}</span><button disabled={page >= list.last_page || busy} onClick={() => setPage(v => v + 1)}>Siguiente</button></div>}</div></div>
    </section>;
}

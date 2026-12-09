import { Link } from '@inertiajs/react';
import { ArrowUpRight, Bot, CheckCheck, ChevronRight, CircleHelp, Clock3, Inbox, LifeBuoy, MessageSquare, PanelRightClose, PanelRightOpen, ShieldCheck, UserRound, Users, Zap } from 'lucide-react';

export const inboxViews = [
    { id: 'all', label: 'Todas las abiertas', icon: Inbox, stat: 'open' },
    { id: 'mine', label: 'Asignadas a mí', icon: UserRound, stat: 'mine' },
    { id: 'unassigned', label: 'Sin asignar', icon: Users, stat: 'unassigned', supervisor: true },
    { id: 'waiting', label: 'En espera', icon: Clock3, stat: 'waiting' },
    { id: 'unread', label: 'Por leer', icon: MessageSquare, stat: 'unread' },
    { id: 'priority', label: 'Alta prioridad', icon: Zap, stat: 'priority' },
    { id: 'bot', label: 'Con asistente IA', icon: Bot, stat: 'bot' },
    { id: 'closed', label: 'Resueltas y cerradas', icon: CheckCheck, stat: 'closed' },
];

export function InboxRail({ selected, onSelect, summary, channels, supervisor, onSupervisor, user }) {
    return <aside className="omni-rail" aria-label="Bandejas de atención">
        <div className="omni-brand"><div className="omni-brand-mark"><Inbox size={17} /></div><div><strong>Bandeja omnicanal</strong><span>Atención al cliente</span></div></div>
        <div className="omni-rail-label">ESPACIO DE ATENCIÓN</div>
        <nav>{inboxViews.filter(view => !view.supervisor || supervisor).map(({ id, label, icon: Icon, stat }) =>
            <button key={id} type="button" className={`omni-view ${selected === id ? 'is-active' : ''}`} onClick={() => onSelect(id)} aria-current={selected === id ? 'page' : undefined}><Icon size={16}/><span>{label}</span><small>{summary?.[stat] ?? '—'}</small></button>)}</nav>
        <div className="omni-rail-label">CANALES · CONVERSACIONES ABIERTAS</div>
        <div className="omni-channel-overview">{[['whatsapp','WhatsApp'],['messenger','Messenger'],['instagram','Instagram'],['web','Chat de la tienda']].map(([id,label])=><div key={id}><i className={`omni-channel-dot ${id}`}/><span>{label}</span><small>{channels ? channels[id] ?? 0 : '—'}</small></div>)}</div>
        {supervisor && <>
            <div className="omni-rail-label">GESTIÓN</div>
            <button type="button" className="omni-view" onClick={onSupervisor}><ShieldCheck size={16}/><span>Supervisión del equipo</span><ChevronRight size={14}/></button>
        </>}
        <div className="omni-rail-footer"><div className="omni-mini-avatar">{user?.nombres?.slice(0,1) || 'A'}</div><div><strong>{user?.nombres || 'Mi espacio'}</strong><span>Atención al cliente</span></div></div>
    </aside>;
}

export function InboxTopbar({ summary, showProfile, onProfile, showHelp, onHelp, realtime }) {
    return <header className="omni-topbar"><div><div className="omni-eyebrow">OPERACIÓN OMNICANAL</div><h1>Centro de conversaciones<span className="omni-workspace-badge">En vivo</span></h1><p>Supervisa, prioriza y resuelve con contexto completo.</p></div>
        <div className="omni-topbar-actions"><span className={`omni-sync ${realtime ? 'is-live' : ''}`}><i/>{realtime ? 'En tiempo real' : 'Actualización periódica'}</span><button type="button" className="omni-icon-button" onClick={onHelp} aria-label="Ayuda y atajos" aria-expanded={showHelp}><CircleHelp size={18}/></button><button type="button" className="omni-icon-button" onClick={onProfile} aria-label={showProfile ? 'Ocultar perfil del cliente' : 'Mostrar perfil del cliente'} aria-pressed={showProfile}>{showProfile ? <PanelRightClose size={18}/> : <PanelRightOpen size={18}/>}</button></div>
        <div className="omni-metrics">{[['open','Conversaciones abiertas',Inbox,'blue'],['waiting','Clientes en espera',Clock3,'amber'],['unread','Conversaciones por leer',MessageSquare,'purple'],['priority','Alta prioridad',Zap,'rose']].map(([key,label,Icon,color])=><div className={`omni-metric ${color}`} key={key}><span className="omni-metric-icon"><Icon size={17}/></span><div><strong>{summary?.[key] ?? '—'}</strong><span>{label}</span></div></div>)}</div>
        {showHelp && <div className="omni-help" role="region" aria-label="Ayuda de la bandeja"><strong>Trabaja con más fluidez</strong><p><kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>F</kbd> Buscar conversaciones</p><p><kbd>Enter</kbd> Enviar · <kbd>Shift</kbd> + <kbd>Enter</kbd> Nueva línea</p><p><kbd>/</kbd> Respuestas rápidas · <kbd>Esc</kbd> Cerrar menús</p><span>Las notas internas solo las ve tu equipo. Los borradores se conservan en esta sesión del navegador.</span></div>}
    </header>;
}

export function InboxWelcome({ summary, onView }) {
    return <div className="omni-welcome">
        <div className="omni-welcome-inner">
            <span className="omni-eyebrow">CENTRO OPERATIVO</span>
            <h2>Convierte cada consulta en una experiencia excepcional.</h2>
            <p>Selecciona una conversación para responder con contexto y acompañar a cada cliente hasta resolver su necesidad.</p>
            <div className="omni-welcome-shortcuts">
                <button type="button" onClick={()=>onView('all')}><Inbox size={18}/><strong>Conversaciones abiertas</strong><span>{summary?.open ?? '—'} disponibles</span><ArrowUpRight size={15}/></button>
                <button type="button" onClick={()=>onView('waiting')}><Clock3 size={18}/><strong>Priorizar espera</strong><span>{summary?.waiting ?? '—'} clientes esperando</span><ArrowUpRight size={15}/></button>
                <button type="button" onClick={()=>onView('mine')}><UserRound size={18}/><strong>Mi bandeja</strong><span>{summary?.mine ?? '—'} asignadas a mí</span><ArrowUpRight size={15}/></button>
            </div>
            <div className="omni-welcome-foot"><LifeBuoy size={15}/> Mantén respuestas, notas y seguimiento en el mismo contexto.</div>
        </div>
    </div>;
}

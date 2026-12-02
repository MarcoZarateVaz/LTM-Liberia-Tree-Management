import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  Bell, Building2, ChartNoAxesCombined, Check, ChevronDown, ChevronRight, ChevronsUpDown, CircleHelp,
  ClipboardCheck, ClipboardList, Command, Globe2, Home, LayoutGrid, Map, Menu, Moon, QrCode,
  ScanLine, Search, Settings, ShieldCheck, Sun, Trees, Users, Wifi, WifiOff, X,
} from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { version } from '../../package.json'
import { useWorkspace } from '../hooks/useData'
import { getLabel } from '../i18n'
import { MAIN_ORG_ID } from '../models'
import type { Role } from '../models'
import { repository } from '../repository/db'
import { Brand } from './Brand'
import { InstallOptions } from './Install'
import { useApp } from './context'

const links = [
  { to: '/dashboard', icon: LayoutGrid, en: 'Overview', es: 'Resumen' },
  { to: '/trees', icon: Trees, en: 'Tree inventory', es: 'Inventario de árboles' },
  { to: '/map', icon: Map, en: 'Plantation map', es: 'Mapa de plantación' },
  { to: '/verification', icon: ShieldCheck, en: 'Verification', es: 'Verificación' },
  { to: '/qr', icon: QrCode, en: 'QR labels', es: 'Etiquetas QR' },
  { to: '/workers', icon: Users, en: 'Field workers', es: 'Personal de campo' },
  { to: '/tasks', icon: ClipboardList, en: 'Tasks', es: 'Tareas' },
  { to: '/alerts', icon: Bell, en: 'Alerts', es: 'Alertas' },
  { to: '/reports', icon: ChartNoAxesCombined, en: 'Reports', es: 'Reportes' },
] as const
const ownerLink = { to: '/owner', icon: Building2, en: 'Organizations', es: 'Organizaciones' } as const

function Dialog({ title, description, onClose, children }: { title: string; description?: string; onClose: () => void; children: ReactNode }) {
  const { t } = useApp()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} className="app-dialog" onCancel={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div>
        <header><div><h2>{title}</h2>{description && <p>{description}</p>}</div><button className="icon-button" aria-label={t('Close', 'Cerrar')} onClick={onClose}><X size={19} /></button></header>
        {children}
      </div>
    </dialog>
  )
}

function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { language, setLanguage, theme, toggleTheme, switchRole, setWorker, t } = useApp()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const navigate = useNavigate()

  async function reset() {
    setBusy(true)
    setFeedback('')
    try {
      await repository.reset()
      switchRole('investor', MAIN_ORG_ID)
      setWorker('')
      setConfirm(false)
      navigate('/dashboard')
      setFeedback(t('Demo data restored.', 'Datos de demostración restaurados.'))
    } catch {
      setFeedback(t('The demo could not be restored. Try again.', 'No se pudo restaurar la demo. Inténtalo de nuevo.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title={t('Settings', 'Configuración')} onClose={onClose}>
      <div className="settings-block">
        <label className="settings-row"><Globe2 size={20} /><strong>{t('Language', 'Idioma')}</strong>
          <select className="input settings-select" value={language} onChange={(event) => setLanguage(event.target.value === 'es' ? 'es' : 'en')}><option value="en">English</option><option value="es">Español</option></select>
        </label>
        <div className="settings-row">{theme === 'dark' ? <Moon size={20} /> : <Sun size={20} />}<strong>{t('Appearance', 'Apariencia')}</strong>
          <button className="btn btn-secondary settings-select" onClick={toggleTheme}>{theme === 'dark' ? t('Dark mode', 'Modo oscuro') : t('Light mode', 'Modo claro')}</button>
        </div>
      </div>
      <InstallOptions />
      <div className="settings-block">
        <strong>{t('Demo data', 'Datos de demostración')}</strong>
        <p>{t('Restore the original inventory and remove local changes.', 'Restaura el inventario original y elimina los cambios locales.')}</p>
        {confirm ? <div className="settings-actions">
          <button className="btn btn-danger" disabled={busy} onClick={() => void reset()}>{busy ? t('Restoring…', 'Restaurando…') : t('Delete changes and restore', 'Eliminar cambios y restaurar')}</button>
          <button className="btn btn-secondary" disabled={busy} onClick={() => setConfirm(false)}>{t('Cancel', 'Cancelar')}</button>
        </div> : <button className="btn btn-secondary" onClick={() => setConfirm(true)}>{t('Reset demo data', 'Restablecer datos de demo')}</button>}
        {feedback && <p role="status">{feedback}</p>}
      </div>
      <p className="settings-version">LTM {t('version', 'versión')} {version}</p>
    </Dialog>
  )
}

export function Shell() {
  const { role, orgId, switchRole, t, online } = useApp()
  const workspaceData = useWorkspace(orgId)
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const [openNav, setOpenNav] = useState(false)
  const [modal, setModal] = useState<'search' | 'settings' | 'profiles' | null>(null)
  const [query, setQuery] = useState('')
  const alertCount = workspaceData?.alertCount ?? 0
  const workspace = workspaceData?.organization?.name ?? (orgId === MAIN_ORG_ID ? 'Liberia Plantation' : t('Organization', 'Organización'))
  const isField = role === 'worker' && ['/field', '/scan', '/inspection', '/trees'].some(path => pathname === path || pathname.startsWith(`${path}/`))
  const current = [ownerLink, ...links].find(link => pathname === link.to || pathname.startsWith(`${link.to}/`))
  const isTreeDetail = pathname.startsWith('/trees/')
  const fieldView = new URLSearchParams(search).get('view')
  const fieldNav = [
    { to: '/field', label: t('Home', 'Inicio'), icon: Home, active: pathname === '/field' && !fieldView },
    { to: '/scan', label: t('Scan', 'Escanear'), icon: ScanLine, active: pathname === '/scan' },
    { to: '/field?view=tasks', label: t('Tasks', 'Tareas'), icon: ClipboardCheck, active: pathname === '/field' && fieldView === 'tasks' },
    { to: '/field?view=activity', label: t('Activity', 'Actividad'), icon: ChartNoAxesCombined, active: pathname === '/field' && fieldView === 'activity' },
  ]

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setModal('search') }
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  function changeProfile(next: Role) {
    if (next !== 'owner') switchRole(next)
    navigate(next === 'owner' ? '/owner' : next === 'worker' ? '/field' : '/dashboard')
    setModal(null)
    setOpenNav(false)
  }

  async function searchTrees(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const term = query.trim()
    const found = term ? await repository.readTree(term.toUpperCase()) : null
    navigate(found?.orgId === orgId ? `/trees/${encodeURIComponent(found.id)}` : `/trees?q=${encodeURIComponent(term)}`)
    setModal(null)
    setQuery('')
  }

  const connection = online ? t('Online · Local data', 'En línea · Datos locales') : t('Offline · Available locally', 'Sin conexión · Disponible localmente')
  const ConnectionIcon = online ? Wifi : WifiOff
  const roleShort = role === 'investor' ? t('Investor', 'Inversionista') : role === 'owner' ? t('Platform owner', 'Propietario') : t('Field worker', 'Trabajador')

  return (
    <div className={`app-shell${isField ? ' field-shell' : ''}`}>
      {!isField && <>
        {openNav && <button className="nav-scrim" onClick={() => setOpenNav(false)} aria-label={t('Close navigation', 'Cerrar navegación')} />}
        <aside className={`sidebar${openNav ? ' sidebar-open' : ''}`}>
          <Link className="sidebar-brand" to="/" onClick={() => setOpenNav(false)}><Brand expanded /></Link>
          <button className="workspace-switch" onClick={() => setModal('profiles')} title={t('Switch demo profile', 'Cambiar perfil de demo')}>
            <span className="workspace-icon"><Trees size={18} /></span>
            <span className="workspace-name"><strong>{role === 'owner' ? t('Platform workspace', 'Espacio global') : workspace}</strong><small>{t('Demo workspace', 'Espacio de demo')}</small></span>
            <ChevronsUpDown size={15} />
          </button>
          <nav aria-label={t('Main navigation', 'Navegación principal')}>
            {role === 'owner' && <>
              <div className="nav-label">{t('Platform', 'Plataforma')}</div>
              <NavLink className="nav-link" to={ownerLink.to} onClick={() => setOpenNav(false)}><ownerLink.icon size={18} />{t(ownerLink.en, ownerLink.es)}</NavLink>
            </>}
            <div className="nav-label">{t('Plantation', 'Plantación')}</div>
            {links.slice(0, 5).map(({ to, icon: Icon, en, es }) => <NavLink className="nav-link" to={to} key={to} onClick={() => setOpenNav(false)}><Icon size={18} />{t(en, es)}</NavLink>)}
            <div className="nav-label">{t('Operations', 'Operaciones')}</div>
            {links.slice(5).map(({ to, icon: Icon, en, es }) => <NavLink className="nav-link" to={to} key={to} onClick={() => setOpenNav(false)}><Icon size={18} />{t(en, es)}{to === '/alerts' && alertCount > 0 && <span className="nav-count">{alertCount}</span>}</NavLink>)}
          </nav>
          <div className="sidebar-bottom">
            <button className="nav-link nav-settings" onClick={() => setModal('settings')}><Settings size={18} />{t('Settings', 'Configuración')}</button>
            <div className="local-indicator"><span className={online ? 'online-dot' : 'offline-dot'} /><span>{connection}</span></div>
          </div>
        </aside>
      </>}
      <div className="shell-main">
        <header className="topbar">
          <div className="topbar-context">
            {isField ? <Link to="/field" className="field-brand-link"><Brand expanded /></Link> : <>
              <button className="icon-button mobile-menu" onClick={() => setOpenNav(true)} aria-label={t('Open navigation', 'Abrir navegación')}><Menu size={22} /></button>
              <span className="breadcrumb-root">{role === 'owner' && pathname === '/owner' ? 'LTM' : workspace}</span>
              <ChevronRight size={14} className="breadcrumb-chevron" />
              <span className="breadcrumb-page">{current ? t(current.en, current.es) : t('Inspection', 'Inspección')}</span>
              {isTreeDetail && <><ChevronRight size={14} className="breadcrumb-chevron" /><span className="breadcrumb-page">{pathname.split('/').at(-1)}</span></>}
            </>}
          </div>
          <div className="topbar-actions">
            {isField ? <button className="icon-button" onClick={() => setModal('settings')} aria-label={t('Settings', 'Configuración')} title={connection}><ConnectionIcon size={20} /></button> : <>
              <button className="topbar-search" aria-label={t('Search trees', 'Buscar árboles')} onClick={() => setModal('search')}><Search size={17} /><span>{t('Search trees…', 'Buscar árboles…')}</span><kbd><Command size={12} /> K</kbd></button>
              <Link className="icon-button topbar-bell" to="/alerts" aria-label={t('Alerts', 'Alertas')}><Bell size={19} />{alertCount > 0 && <span />}</Link>
              <span className="topbar-divider" />
            </>}
            <button className="profile-button" onClick={() => setModal('profiles')} aria-label={t('Switch demo profile', 'Cambiar perfil de demo')}><span className="profile-avatar">{role === 'owner' ? 'PO' : role === 'worker' ? 'FW' : 'IA'}</span><span className="profile-text"><strong>{roleShort}</strong><small>{t('Demo profile', 'Perfil de demo')}</small></span><ChevronDown size={14} /></button>
          </div>
        </header>
        <main className="content"><Outlet /></main>
        {isField && <nav className="field-bottom-nav" aria-label={t('Field navigation', 'Navegación de campo')}>{fieldNav.map(({ to, label, icon: Icon, active }) => <Link to={to} key={to} className={active ? 'active' : ''}><Icon size={21} /><span>{label}</span></Link>)}</nav>}
      </div>
      {modal === 'settings' && <SettingsDialog onClose={() => setModal(null)} />}
      {modal === 'profiles' && <Dialog title={t('Switch demo profile', 'Cambiar perfil de demo')} description={t('Explore LTM from a different role.', 'Explora LTM desde otro perfil.')} onClose={() => setModal(null)}>
        <div className="profile-options">
          {([['owner', Building2], ['investor', Trees], ['worker', Users]] as const).map(([next, Icon]) => <button key={next} onClick={() => changeProfile(next)}><Icon size={19} /><span>{getLabel(next, t)}</span>{role === next && <Check size={17} />}</button>)}
          <button onClick={() => setModal('settings')}><Settings size={19} /><span>{t('Language and settings', 'Idioma y configuración')}</span></button>
          <Link to="/" onClick={() => setModal(null)}><CircleHelp size={19} /><span>{t('Demo welcome', 'Bienvenida de la demo')}</span></Link>
        </div>
      </Dialog>}
      {modal === 'search' && <Dialog title={t('Search trees', 'Buscar árboles')} onClose={() => setModal(null)}>
        <form className="search-form" onSubmit={searchTrees}><input autoFocus className="input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="LIB-0001" aria-label={t('Tree identifier', 'Identificador del árbol')} /><button className="btn btn-primary"><Search size={17} />{t('Search', 'Buscar')}</button></form>
      </Dialog>}
    </div>
  )
}

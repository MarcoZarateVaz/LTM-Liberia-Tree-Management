import { lazy, Suspense, useEffect, useState } from 'react'
import { HashRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { repository } from '../repository/db'
import { AppProvider } from './AppProvider'
import { BrandMark } from './Brand'
import { OwnerAccess } from './OwnerAccess'
import { Shell } from './Shell'
import { Welcome } from './Welcome'
import { useApp } from './context'

const Dashboard = lazy(() => import('../pages/Dashboard').then(module => ({ default: module.Dashboard })))
const InventoryPage = lazy(() => import('../pages/Trees').then(module => ({ default: module.InventoryPage })))
const TreePage = lazy(() => import('../pages/Trees').then(module => ({ default: module.TreePage })))
const QrLabelsPage = lazy(() => import('../pages/Trees').then(module => ({ default: module.QrLabelsPage })))
const MapPage = lazy(() => import('../pages/MapPage').then(module => ({ default: module.MapPage })))
const FieldPage = lazy(() => import('../pages/Field').then(module => ({ default: module.FieldPage })))
const ScanPage = lazy(() => import('../pages/Field').then(module => ({ default: module.ScanPage })))
const InspectionPage = lazy(() => import('../pages/Field').then(module => ({ default: module.InspectionPage })))
const OwnerPage = lazy(() => import('../pages/admin/index').then(module => ({ default: module.OwnerPage })))
const WorkersPage = lazy(() => import('../pages/admin/index').then(module => ({ default: module.WorkersPage })))
const TasksPage = lazy(() => import('../pages/admin/index').then(module => ({ default: module.TasksPage })))
const VerificationPage = lazy(() => import('../pages/admin/index').then(module => ({ default: module.VerificationPage })))
const AlertsPage = lazy(() => import('../pages/admin/index').then(module => ({ default: module.AlertsPage })))
const ReportsPage = lazy(() => import('../pages/admin/index').then(module => ({ default: module.ReportsPage })))

function ScrollToPage() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

function NotFound() {
  const { t } = useApp()
  return <div className="empty-state"><h1>{t('Page unavailable', 'Página no disponible')}</h1><Link className="btn btn-secondary mt-4" to="/">{t('Return to demo welcome', 'Volver a la bienvenida')}</Link></div>
}

function Demo() {
  const { t } = useApp()
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    let active = true
    void repository.initialize().then(
      () => { if (active) setState('ready') },
      () => { if (active) setState('error') },
    )
    return () => { active = false }
  }, [])

  if (state === 'loading') return <div className="boot-message" role="status"><BrandMark size={48} /><p>{t('Opening your local workspace…', 'Abriendo tu espacio local…')}</p></div>
  if (state === 'error') return <div className="boot-message" role="alert"><BrandMark size={48} /><h1>{t('Local storage is unavailable', 'El almacenamiento local no está disponible')}</h1><p>{t('Allow this site to use IndexedDB, then reload.', 'Permite que este sitio utilice IndexedDB y vuelve a cargarlo.')}</p><button className="btn btn-secondary" onClick={() => window.location.reload()}>{t('Reload', 'Recargar')}</button></div>

  return (
    <HashRouter>
      <ScrollToPage />
      <Suspense fallback={<div className="route-loading" role="status">{t('Loading workspace…', 'Cargando espacio de trabajo…')}</div>}>
        <Routes>
          <Route index element={<Welcome />} />
          <Route element={<Shell />}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="owner" element={<OwnerAccess><OwnerPage /></OwnerAccess>} />
            <Route path="trees" element={<InventoryPage />} />
            <Route path="trees/:id" element={<TreePage />} />
            <Route path="map" element={<MapPage />} />
            <Route path="qr" element={<QrLabelsPage />} />
            <Route path="verification" element={<VerificationPage />} />
            <Route path="workers" element={<WorkersPage />} />
            <Route path="tasks" element={<TasksPage />} />
            <Route path="alerts" element={<AlertsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="field" element={<FieldPage />} />
            <Route path="scan" element={<ScanPage />} />
            <Route path="inspection" element={<InspectionPage />} />
            <Route path="welcome" element={<Navigate to="/" replace />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </HashRouter>
  )
}

export function App() {
  return <AppProvider><Demo /></AppProvider>
}

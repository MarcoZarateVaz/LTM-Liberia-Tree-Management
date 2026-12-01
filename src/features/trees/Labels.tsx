import { ChevronLeft, ChevronRight, Download, Printer, QrCode } from 'lucide-react'
import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { useApp } from '../../app/context'
import { useOrganization } from '../../hooks/useData'
import type { Tree } from '../../models'
import { downloadQr } from './qr'
import { Empty, QrImage, SearchBox, sectorLabel, speciesLabel, useQrImages } from './support'

type QrResult = ReturnType<typeof useQrImages>

function TreeLabel({ tree, images }: { tree: Tree; images: QrResult }) {
  const { t } = useApp()
  return <article className="tree-label">
    <small>LTM · {t('Demo label', 'Etiqueta demo')}</small>
    <QrImage title={tree.id} dataUrl={images?.images.get(tree.id)} failed={images?.failed} />
    <strong className="tree-code">{tree.id}</strong>
    <small>{speciesLabel(tree.species, t)} · {sectorLabel(tree.sector, t)}</small>
  </article>
}

function PrintSheet({ trees, images }: { trees: Tree[]; images: QrResult }) {
  if (!images || images.failed || !trees.length) return null
  return createPortal(<div className="tree-page tree-print-root" aria-hidden="true">
    <section className="tree-labels tree-print-sheet">
      {trees.map((tree) => <TreeLabel tree={tree} images={images} key={tree.id} />)}
    </section>
  </div>, document.body)
}

export function TreeLabelPanel({ tree }: { tree: Tree }) {
  const { t } = useApp()
  const images = useQrImages([tree.id])
  const image = images?.images.get(tree.id)
  return <section className="tree-card">
    <header className="tree-card-hd"><div><h2>{t('Tree QR code', 'Código QR del árbol')}</h2><p className="tree-muted tree-small">{t('Scan to open the tree record.', 'Escanea para abrir el expediente.')}</p></div><QrCode size={20} className="tree-muted" /></header>
    <div className="tree-label-card">
      <QrImage title={tree.id} dataUrl={image} failed={images?.failed} />
      <strong className="tree-code">{tree.id}</strong>
      {images?.failed && <p className="tree-small tree-muted" role="status">{t('The QR code could not be generated.', 'No se pudo generar el código QR.')}</p>}
      <div className="tree-actions">
        <button type="button" className="tree-btn" disabled={!image} onClick={() => { if (image) downloadQr(tree.id, image) }}><Download size={15} />{t('Download PNG', 'Descargar PNG')}</button>
        <button type="button" className="tree-btn" disabled={!image} onClick={() => window.print()}><Printer size={15} />{t('Print label', 'Imprimir etiqueta')}</button>
      </div>
    </div>
    <PrintSheet trees={[tree]} images={images} />
  </section>
}

const PAGE_SIZE = 12

export function QrLabelsPage() {
  const { t, orgId } = useApp()
  const data = useOrganization(orgId)
  const location = useLocation()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<string>>(() => {
    const ids = (location.state as { treeIds?: unknown } | null)?.treeIds
    return new Set(Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [])
  })
  const trees = data?.trees ?? []
  const matches = useMemo(() => trees.filter((tree) => tree.id.toUpperCase().includes(query.trim().toUpperCase())), [trees, query])
  const pages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const pageTrees = matches.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const labels = trees.filter((tree) => selected.has(tree.id))
  const images = useQrImages(labels.map((tree) => tree.id))
  const allPageSelected = pageTrees.length > 0 && pageTrees.every((tree) => selected.has(tree.id))

  function toggle(ids: string[], remove: boolean) {
    setSelected((previous) => {
      const next = new Set(previous)
      for (const id of ids) {
        if (remove) next.delete(id)
        else next.add(id)
      }
      return next
    })
  }

  return <div className="tree-page">
    <header className="page-heading">
      <div><h1>{t('QR labels', 'Etiquetas QR')}</h1><p>{t('Create scannable, printable labels for your trees.', 'Crea etiquetas escaneables e imprimibles para tus árboles.')}</p></div>
      <div className="tree-actions"><Link className="tree-btn" to="/trees">{t('Tree inventory', 'Inventario de árboles')}</Link><button type="button" className="tree-btn is-primary" disabled={!images || images.failed || !labels.length} onClick={() => window.print()}><Printer size={16} />{t('Print labels', 'Imprimir etiquetas')}{labels.length ? ` (${labels.length})` : ''}</button></div>
    </header>
    <div className="tree-main-grid tree-qr-layout">
      <section className="tree-card">
        <header className="tree-card-hd"><div><h2>{t('Select trees', 'Seleccionar árboles')}</h2><p className="tree-muted tree-small">{t('Choose one or more trees for label printing.', 'Elige uno o más árboles para imprimir sus etiquetas.')}</p></div></header>
        <div className="tree-toolbar"><SearchBox value={query} onChange={(value) => { setQuery(value); setPage(1) }} label={t('Search tree ID…', 'Buscar ID de árbol…')} /></div>
        {pageTrees.length ? <div className="tree-table-wrap"><table>
          <thead><tr><th scope="col" className="tree-check-cell"><input type="checkbox" aria-label={t('Select all trees on this page', 'Seleccionar todos los árboles de esta página')} checked={allPageSelected} onChange={() => toggle(pageTrees.map((tree) => tree.id), allPageSelected)} /></th><th scope="col">{t('Tree', 'Árbol')}</th><th scope="col">Sector</th></tr></thead>
          <tbody>{pageTrees.map((tree) => <tr key={tree.id}><td><input type="checkbox" aria-label={`${t('Select', 'Seleccionar')} ${tree.id}`} checked={selected.has(tree.id)} onChange={(event) => toggle([tree.id], !event.target.checked)} /></td><td><Link className="tree-link tree-code" to={`/trees/${encodeURIComponent(tree.id)}`}>{tree.id}</Link><p className="tree-small tree-muted">{speciesLabel(tree.species, t)}</p></td><td>{sectorLabel(tree.sector, t)}</td></tr>)}</tbody>
        </table></div> : <Empty title={data ? t('No matching trees', 'No se encontraron árboles') : t('Loading trees…', 'Cargando árboles…')} />}
        <footer className="tree-pagination">
          <span className="tree-small tree-muted">{t('Page', 'Página')} {current} / {pages}</span>
          <div className="tree-actions"><button type="button" className="tree-btn" aria-label={t('Previous page', 'Página anterior')} disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft size={16} /></button><button type="button" className="tree-btn" aria-label={t('Next page', 'Página siguiente')} disabled={current === pages} onClick={() => setPage(current + 1)}><ChevronRight size={16} /></button></div>
        </footer>
      </section>
      <section className="tree-card">
        <header className="tree-card-hd"><div><h2>{t('Label preview', 'Vista previa de etiquetas')} {labels.length > 0 && <span className="tree-count">{labels.length}</span>}</h2><p className="tree-muted tree-small">{t('Labels link to the tree record at this site address.', 'Las etiquetas enlazan al expediente en la dirección de este sitio.')}</p></div>{labels.length > 0 && <button className="tree-btn is-text" type="button" onClick={() => setSelected(new Set())}>{t('Clear', 'Quitar')}</button>}</header>
        {labels.length ? <div className="tree-labels">{labels.map((tree) => <div className="tree-label-preview" key={tree.id}><TreeLabel tree={tree} images={images} /><button type="button" className="tree-btn is-text" disabled={!images?.images.has(tree.id)} onClick={() => { const qr = images?.images.get(tree.id); if (qr) downloadQr(tree.id, qr) }}><Download size={15} />{t('Download PNG', 'Descargar PNG')}</button></div>)}</div> : <Empty title={t('Choose trees to preview labels', 'Selecciona árboles para ver sus etiquetas')} />}
        {images?.failed && <p className="tree-feedback is-error" role="alert">{t('QR generation failed. Change the selection and try again.', 'Falló la generación de QR. Cambia la selección e inténtalo de nuevo.')}</p>}
      </section>
    </div>
    <PrintSheet trees={labels} images={images} />
  </div>
}

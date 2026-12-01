import { ArrowDown, ArrowDownUp, ArrowUp, ChevronLeft, ChevronRight, Download, Pencil, Plus, QrCode, SlidersHorizontal, TreePine, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useApp } from '../../app/context'
import { useOrganization } from '../../hooks/useData'
import { HEALTH_STATES, VERIFICATION_STATES, type Tree } from '../../models'
import { TreeForm } from './TreeForm'
import { dateLabel, Empty, exportInventory, healthLabel, HealthPill, numberLabel, SearchBox, sectorLabel, Select, speciesLabel, verificationLabel, VerificationPill } from './support'

type SortField = 'id' | 'species' | 'sector' | 'health' | 'verification' | 'lastInspection'
const sortedFields: SortField[] = ['id', 'species', 'sector', 'health', 'verification', 'lastInspection']
const defaultFilters = { species: '', sector: '', health: '', verification: '' }

export function InventoryPage() {
  const { orgId, language, t, role } = useApp()
  const data = useOrganization(orgId)
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const [filters, setFilters] = useState(defaultFilters)
  const [sort, setSort] = useState<{ key: SortField; ascending: boolean }>({ key: 'id', ascending: true })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(15)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [form, setForm] = useState<{ tree?: Tree }>()
  const [saved, setSaved] = useState<string>()
  const headerCheckbox = useRef<HTMLInputElement>(null)
  const selectedIds = useMemo(() => (data?.trees ?? []).filter((tree) => selected.has(tree.id)).map((tree) => tree.id), [data, selected])
  const selectedCount = selectedIds.length
  const species = useMemo(() => [...new Set(data?.trees.map((tree) => tree.species))].sort(), [data])
  const sectors = useMemo(() => [...new Set(data?.trees.map((tree) => tree.sector))].sort(), [data])
  const filtered = useMemo(() => {
    const term = query.trim().toUpperCase()
    const collator = new Intl.Collator(language, { numeric: true, sensitivity: 'base' })
    const filterValue = (tree: Tree, key: SortField) => {
      if (key === 'species') return speciesLabel(tree.species, t)
      if (key === 'health') return healthLabel(tree.health, t)
      if (key === 'verification') return verificationLabel(tree.verification, t)
      return tree[key] ?? ''
    }
    return (data?.trees ?? []).filter((tree) =>
      (!term || tree.id.toUpperCase().includes(term)) &&
      (!filters.species || tree.species === filters.species) &&
      (!filters.sector || tree.sector === filters.sector) &&
      (!filters.health || tree.health === filters.health) &&
      (!filters.verification || tree.verification === filters.verification),
    ).sort((left, right) => collator.compare(filterValue(left, sort.key), filterValue(right, sort.key)) * (sort.ascending ? 1 : -1) || collator.compare(left.id, right.id))
  }, [data, filters, language, query, sort, t])
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const currentPage = Math.min(page, pages)
  const offset = (currentPage - 1) * pageSize
  const rows = filtered.slice(offset, offset + pageSize)
  const rowSelectionCount = rows.filter((tree) => selected.has(tree.id)).length
  const allPageSelected = rows.length > 0 && rowSelectionCount === rows.length
  const hasFilters = query || Object.values(filters).some(Boolean)
  const canManage = role !== 'worker'
  const columnLabels = [t('Tree ID', 'ID del árbol'), t('Species', 'Especie'), 'Sector', t('Health', 'Salud'), t('Verification', 'Verificación'), t('Last inspection', 'Última inspección')]

  useEffect(() => {
    if (headerCheckbox.current) headerCheckbox.current.indeterminate = rowSelectionCount > 0 && !allPageSelected
  }, [rowSelectionCount, allPageSelected])

  function updateQuery(value: string) {
    setPage(1)
    setParams((current) => {
      const next = new URLSearchParams(current)
      if (value) next.set('q', value)
      else next.delete('q')
      return next
    }, { replace: true })
  }

  function updateFilter(key: keyof typeof defaultFilters, value: string) {
    setFilters((previous) => ({ ...previous, [key]: value }))
    setPage(1)
  }

  function toggleSelection(ids: string[], remove: boolean) {
    setSelected((previous) => {
      const next = new Set(previous)
      for (const id of ids) {
        if (remove) next.delete(id)
        else next.add(id)
      }
      return next
    })
  }

  function downloadInventory() {
    const records = data?.trees ?? []
    exportInventory(selectedCount ? records.filter((tree) => selected.has(tree.id)) : filtered, t)
  }

  return <div className="tree-page">
    <header className="page-heading">
      <div><h1>{t('Tree inventory', 'Inventario de árboles')}</h1><p>{t('Browse, filter and manage the trees in your plantation.', 'Consulta, filtra y administra los árboles de tu plantación.')}</p></div>
      <div className="tree-actions">
        <button className="tree-btn" type="button" disabled={!selectedCount && !filtered.length} onClick={downloadInventory}><Download size={16} />{t('Export CSV', 'Exportar CSV')}</button>
        {canManage && <button className="tree-btn is-primary" type="button" disabled={!data?.plantations.length} onClick={() => setForm({})}><Plus size={17} />{t('Add tree', 'Agregar árbol')}</button>}
      </div>
    </header>

    {saved && <div className="tree-feedback tree-feedback-row" role="status"><span>{saved} · {t('Saved on this device', 'Guardado en este dispositivo')}</span><button type="button" className="tree-btn is-text" aria-label={t('Dismiss', 'Cerrar aviso')} onClick={() => setSaved(undefined)}><X size={16} /></button></div>}

    <section className="tree-card" aria-label={t('Tree inventory records', 'Registros del inventario')}>
      <div className="tree-card-hd tree-inventory-title">
        <div><h2>{t('All trees', 'Todos los árboles')} <span className="tree-count">{data ? numberLabel(data.trees.length, language, 0) : '—'}</span></h2><p className="tree-small tree-muted">{t('Illustrative records and simulated locations', 'Registros ilustrativos y ubicaciones simuladas')}</p></div>
        {selectedCount > 0 && <div className="tree-actions"><span className="tree-small tree-muted">{selectedCount} {t('selected', 'seleccionados')}</span><Link className="tree-btn" to="/qr" state={{ treeIds: selectedIds }}><QrCode size={16} />{t('Create QR labels', 'Crear etiquetas QR')}</Link><button type="button" className="tree-btn is-text" onClick={() => setSelected(new Set())}>{t('Clear selection', 'Quitar selección')}</button></div>}
      </div>
      <div className="tree-toolbar">
        <SearchBox value={query} onChange={updateQuery} label={t('Search tree ID…', 'Buscar ID de árbol…')} />
        <Select aria-label={t('Filter by species', 'Filtrar por especie')} value={filters.species} onChange={(event) => updateFilter('species', event.target.value)}><option value="">{t('All species', 'Todas las especies')}</option>{species.map((value) => <option key={value} value={value}>{speciesLabel(value, t)}</option>)}</Select>
        <Select aria-label={t('Filter by sector', 'Filtrar por sector')} value={filters.sector} onChange={(event) => updateFilter('sector', event.target.value)}><option value="">{t('All sectors', 'Todos los sectores')}</option>{sectors.map((value) => <option key={value} value={value}>{sectorLabel(value, t)}</option>)}</Select>
        <Select aria-label={t('Filter by health', 'Filtrar por salud')} value={filters.health} onChange={(event) => updateFilter('health', event.target.value)}><option value="">{t('All health states', 'Todos los estados de salud')}</option>{HEALTH_STATES.map((value) => <option key={value} value={value}>{healthLabel(value, t)}</option>)}</Select>
        <Select aria-label={t('Filter by verification', 'Filtrar por verificación')} value={filters.verification} onChange={(event) => updateFilter('verification', event.target.value)}><option value="">{t('All verification states', 'Todos los estados de verificación')}</option>{VERIFICATION_STATES.map((value) => <option key={value} value={value}>{verificationLabel(value, t)}</option>)}</Select>
        {hasFilters && <button className="tree-btn is-text" type="button" onClick={() => { setFilters(defaultFilters); updateQuery('') }}><SlidersHorizontal size={14} />{t('Reset', 'Restablecer')}</button>}
      </div>
      {!data ? <Empty title={t('Loading inventory…', 'Cargando inventario…')} /> : !rows.length ? <Empty title={t('No matching trees', 'No se encontraron árboles')} description={t('Change the search or filters to see more records.', 'Cambia la búsqueda o los filtros para ver más registros.')} /> :
        <div className="tree-table-wrap">
          <table>
            <thead><tr><th className="tree-check-cell" scope="col"><input type="checkbox" ref={headerCheckbox} aria-label={t('Select all trees on this page', 'Seleccionar todos los árboles de esta página')} checked={allPageSelected} onChange={() => toggleSelection(rows.map((tree) => tree.id), allPageSelected)} /></th>
              {sortedFields.map((key, index) => {
                const current = sort.key === key
                const Icon = current ? sort.ascending ? ArrowUp : ArrowDown : ArrowDownUp
                return <th key={key} scope="col" aria-sort={current ? sort.ascending ? 'ascending' : 'descending' : 'none'}>
                  <button type="button" onClick={() => { setPage(1); setSort({ key, ascending: !current || !sort.ascending }) }}>{columnLabels[index]} <Icon size={12} className={current ? undefined : 'tree-order-inactive'} aria-hidden="true" /></button>
                </th>
              })}
              {canManage && <th scope="col">{t('Actions', 'Acciones')}</th>}
            </tr></thead>
            <tbody>{rows.map((tree) => <tr key={tree.id}>
              <td><input type="checkbox" aria-label={`${t('Select', 'Seleccionar')} ${tree.id}`} checked={selected.has(tree.id)} onChange={(event) => toggleSelection([tree.id], !event.target.checked)} /></td>
              <td className="tree-id-cell"><div className="tree-row-id"><span className="tree-row-icon"><TreePine size={15} /></span><Link className="tree-code tree-link" to={`/trees/${encodeURIComponent(tree.id)}`}>{tree.id}</Link></div></td>
              <td>{speciesLabel(tree.species, t)}</td>
              <td>{sectorLabel(tree.sector, t)}</td>
              <td><HealthPill value={tree.health} /></td>
              <td><VerificationPill value={tree.verification} /></td>
              <td>{dateLabel(tree.lastInspection, language)}</td>
              {canManage && <td><button type="button" className="tree-btn is-text" aria-label={`${t('Edit', 'Editar')} ${tree.id}`} onClick={() => setForm({ tree })}><Pencil size={15} /></button></td>}
            </tr>)}</tbody>
          </table>
        </div>}
      <footer className="tree-pagination">
        <span className="tree-small tree-muted">{filtered.length > 0 ? `${numberLabel(offset + 1, language, 0)}–${numberLabel(offset + rows.length, language, 0)} ${t('of', 'de')} ${numberLabel(filtered.length, language, 0)}` : t('0 records', '0 registros')}</span>
        <div className="tree-actions">
          <Select aria-label={t('Rows per page', 'Filas por página')} value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1) }}><option value={15}>15 / {t('page', 'página')}</option><option value={30}>30 / {t('page', 'página')}</option><option value={50}>50 / {t('page', 'página')}</option></Select>
          <button type="button" className="tree-btn" aria-label={t('Previous page', 'Página anterior')} disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={16} /></button>
          <span className="tree-small">{currentPage} / {pages}</span>
          <button type="button" className="tree-btn" aria-label={t('Next page', 'Página siguiente')} disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}><ChevronRight size={16} /></button>
        </div>
      </footer>
    </section>
    {form && data && <TreeForm data={data} tree={form.tree} onClose={() => setForm(undefined)} onSaved={(tree) => setSaved(tree.id)} />}
  </div>
}

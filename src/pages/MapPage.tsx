import { useCallback, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Layers3, Map, MapPin, MapPinned, Search, Trees, WifiOff, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { useApp } from '../app/context'
import { useOrganization } from '../hooks/useData'
import type { Tree } from '../models'
import { MapCanvas } from '../features/map/MapCanvas'
import type { MapMode } from '../features/map/MapCanvas'
import { MAP_STATUSES, markerStatus } from '../features/map/colors'
import type { MapStatus } from '../features/map/colors'
import { isMappable } from '../features/map/geometry'
import '../styles/map.css'

const NO_TREES: Tree[] = []

export function PlantMapPreview({ trees = NO_TREES }: { trees?: Tree[] }) {
  return <MapCanvas trees={trees} compact />
}

export function MapPage() {
  const { t, orgId, language, online } = useApp()
  const data = useOrganization(orgId)
  const [params, setParams] = useSearchParams()
  const requestedTree = params.get('tree')?.trim().toUpperCase() ?? ''
  const [status, setStatus] = useState<MapStatus | ''>('')
  const [query, setQuery] = useState(requestedTree)
  const [focusedTree, setFocusedTree] = useState<{ id: string } | undefined>(() => requestedTree ? { id: requestedTree } : undefined)
  const [missing, setMissing] = useState(false)
  const [view, setView] = useState<MapMode>('schematic')
  const [basemapUnavailable, setBasemapUnavailable] = useState(false)

  const trees = useMemo(() => data?.trees.filter(isMappable) ?? NO_TREES, [data?.trees])
  const sectors = useMemo(() => [...new Set(trees.map(tree => tree.sector))].sort(), [trees])
  const requestedSector = params.get('sector') ?? ''
  const sector = sectors.includes(requestedSector) ? requestedSector : ''
  const visibleTrees = useMemo(() => trees.filter(tree =>
    (!sector || tree.sector === sector) && (!status || markerStatus(tree) === status)
  ), [sector, status, trees])
  const number = useMemo(() => new Intl.NumberFormat(language), [language])
  const actualView = online ? view : 'schematic'

  const handleBasemapUnavailable = useCallback(() => {
    setBasemapUnavailable(true)
    setView('schematic')
  }, [])

  function selectView(mode: MapMode) {
    setBasemapUnavailable(false)
    setView(mode)
  }

  function selectSector(value: string) {
    setFocusedTree(undefined)
    setMissing(false)
    setParams(value ? { sector: value } : {}, { replace: true })
  }

  function selectStatus(value: MapStatus | '') {
    setFocusedTree(undefined)
    setMissing(false)
    setStatus(value)
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const key = query.trim().toUpperCase()
    if (!key) return
    const id = /^\d{1,4}$/.test(key) ? `LIB-${key.padStart(4, '0')}` : key
    const tree = trees.find(candidate => candidate.id.toUpperCase() === id)
    setMissing(!tree)
    if (!tree) {
      setFocusedTree(undefined)
      return
    }
    if (sector && tree.sector !== sector) selectSector('')
    if (status && status !== markerStatus(tree)) setStatus('')
    setQuery(tree.id)
    setFocusedTree({ id: tree.id })
  }

  function clearFilters() {
    setQuery('')
    selectSector('')
    selectStatus('')
  }

  return (
    <div className="ltm-map-page">
      <div className="page-heading ltm-map-heading">
        <div>
          <h1>{t('Plantation map', 'Mapa de la plantación')}</h1>
          <p>{t('Explore tree locations, health and verification by sector.', 'Explora la ubicación, la salud y la verificación de los árboles por sector.')}</p>
        </div>
        <span className="ltm-map-demo"><MapPin size={15} />{t('Simulated coordinates', 'Coordenadas simuladas')}</span>
      </div>

      <section className="panel ltm-map-panel">
        <div className="ltm-map-panel-header">
          <div className="ltm-map-panel-title">
            <span className="ltm-map-title-icon"><MapPinned size={21} /></span>
            <div>
              <h2>{data?.plantations[0]?.name ?? t('Tree locations', 'Ubicaciones de árboles')}</h2>
              {data?.organization?.location && <p>{data.organization.location}</p>}
            </div>
          </div>
          <div className="ltm-map-mode" role="group" aria-label={t('Map background', 'Fondo del mapa')}>
            <button type="button" aria-pressed={actualView === 'schematic'} onClick={() => selectView('schematic')}>
              <Layers3 size={15} />{t('Terrain', 'Terreno')}
            </button>
            <button type="button" aria-pressed={actualView === 'street'} onClick={() => selectView('street')} disabled={!online} title={!online ? t('Requires an internet connection', 'Requiere conexión a internet') : undefined}>
              <Map size={15} />{t('OpenStreetMap', 'OpenStreetMap')}
            </button>
          </div>
        </div>

        {(!online || basemapUnavailable) && <div className="ltm-map-notice" role="status">
          <WifiOff size={15} />
          {!online ? t('Offline · Showing the locally available terrain.', 'Sin conexión · Se muestra el terreno disponible localmente.') : t('OpenStreetMap is unavailable. Showing the local terrain.', 'OpenStreetMap no está disponible. Se muestra el terreno local.')}
        </div>}

        <div className="ltm-map-toolbar">
          <form className="ltm-map-search" onSubmit={submitSearch}>
            <label className="ltm-map-search-input">
              <Search size={17} aria-hidden="true" />
              <input
                aria-label={t('Tree ID', 'ID del árbol')}
                placeholder={t('Find tree ID, e.g. LIB-0001', 'Busca por ID, p. ej. LIB-0001')}
                value={query}
                onChange={event => {
                  setQuery(event.target.value)
                  setMissing(false)
                  setFocusedTree(undefined)
                }}
              />
              {query && <button type="button" aria-label={t('Clear tree ID', 'Borrar ID del árbol')} onClick={() => { setQuery(''); setMissing(false); setFocusedTree(undefined) }}><X size={16} /></button>}
            </label>
            <button type="submit" className="btn btn-secondary">{t('Find tree', 'Buscar árbol')}</button>
          </form>
          <div className="ltm-map-filters">
            <select aria-label={t('Filter by sector', 'Filtrar por sector')} value={sector} onChange={event => selectSector(event.target.value)}>
              <option value="">{t('All sectors', 'Todos los sectores')}</option>
              {sectors.map(name => <option key={name} value={name}>{name}</option>)}
            </select>
            <select aria-label={t('Filter by marker status', 'Filtrar por estado del marcador')} value={status} onChange={event => selectStatus(event.target.value as MapStatus | '')}>
              <option value="">{t('All statuses', 'Todos los estados')}</option>
              {MAP_STATUSES.map(item => <option key={item.value} value={item.value}>{t(item.label, item.es)}</option>)}
            </select>
            {(sector || status) && <button type="button" className="btn btn-ghost" onClick={clearFilters}>{t('Clear filters', 'Quitar filtros')}</button>}
          </div>
        </div>

        {missing && <p className="ltm-map-message" role="status">{t('No tree matches that identifier in this plantation.', 'Ningún árbol de esta plantación coincide con ese identificador.')}</p>}
        {!missing && trees.length > 0 && visibleTrees.length === 0 && <p className="ltm-map-message" role="status">{t('No trees match the selected filters.', 'Ningún árbol coincide con los filtros seleccionados.')}</p>}

        {data ? <MapCanvas
          trees={trees}
          visibleTrees={visibleTrees}
          mode={actualView}
          sector={sector}
          focusedTree={focusedTree}
          onBasemapUnavailable={handleBasemapUnavailable}
        /> : <div className="ltm-map-loading" role="status">{t('Loading tree locations…', 'Cargando ubicaciones de árboles…')}</div>}

        <div className="ltm-map-panel-footer">
          <div className="ltm-map-legend" aria-label={t('Map legend', 'Leyenda del mapa')}>
            {MAP_STATUSES.map(item => (
              <button key={item.value} type="button" aria-pressed={status === item.value} onClick={() => selectStatus(status === item.value ? '' : item.value)}>
                <span className="map-legend-dot" style={{ background: item.color }} />
                {t(item.label, item.es)}
              </button>
            ))}
          </div>
          <div className="ltm-map-count" role="status"><Trees size={16} />{t(`${number.format(visibleTrees.length)} of ${number.format(trees.length)} trees shown`, `${number.format(visibleTrees.length)} de ${number.format(trees.length)} árboles visibles`)}</div>
        </div>
      </section>

      <p className="ltm-map-footnote"><MapPin size={16} />{t('Tree coordinates and plantation boundaries are simulated for this demo.', 'Las coordenadas de los árboles y los límites de la plantación son simulados para esta demostración.')}</p>
    </div>
  )
}

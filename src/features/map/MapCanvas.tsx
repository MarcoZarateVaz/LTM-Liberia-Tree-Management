import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet.markercluster'
import 'leaflet/dist/leaflet.css'
import { Link, useNavigate } from 'react-router-dom'
import { LocateFixed, MapPin, Minus, Plus } from 'lucide-react'
import { useApp } from '../../app/context'
import { getLabel } from '../../i18n'
import type { Tree } from '../../models'
import { expandBounds, isMappable, sectorGroups, treeBounds } from './geometry'
import { MAP_STATUSES, markerColor, markerStatus } from './colors'
import { getTerrainImage } from './terrain'

export type MapMode = 'schematic' | 'street'

interface MapCanvasProps {
  trees: readonly Tree[]
  visibleTrees?: readonly Tree[]
  mode?: MapMode
  compact?: boolean
  sector?: string
  focusedTree?: { id: string }
  onBasemapUnavailable?: () => void
}

const FALLBACK_CENTER: L.LatLngTuple = [7.0082, -9.5903]
const EMPTY_BOUNDS = L.latLngBounds([])
const NO_TREES: readonly Tree[] = []

function makePopup(tree: Tree, t: (en: string, es: string) => string) {
  const body = document.createElement('div')
  body.className = 'map-popup'

  const title = document.createElement('strong')
  title.textContent = tree.id

  const species = document.createElement('div')
  species.textContent = [tree.species, tree.sector].join(' · ')

  const status = document.createElement('div')
  status.className = 'map-popup-status'
  const healthStatus = MAP_STATUSES.find((item) => item.value === tree.health)
  if (healthStatus) {
    const dot = document.createElement('span')
    dot.className = 'map-legend-dot'
    dot.style.background = healthStatus.color
    status.append(dot)
    status.append(t(healthStatus.label, healthStatus.es))
  }
  status.append(` · ${getLabel(tree.verification, t)}`)

  const link = document.createElement('a')
  link.href = `#/trees/${encodeURIComponent(tree.id)}`
  link.textContent = t('Open tree record', 'Abrir expediente')
  body.append(title, species, status, link)
  return body
}

function makeCountIcon(count: number, className: string) {
  const diameter = count >= 100 ? 39 : count >= 10 ? 32 : 27
  return L.divIcon({
    className,
    html: `<span>${count.toLocaleString('en-US')}</span>`,
    iconSize: [diameter, diameter],
  })
}

export function MapCanvas({
  trees = NO_TREES,
  visibleTrees = trees,
  mode = 'schematic',
  compact = false,
  sector,
  focusedTree,
  onBasemapUnavailable,
}: MapCanvasProps) {
  const { t } = useApp()
  const navigate = useNavigate()
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<L.Map>()
  const markerLayer = useRef<L.MarkerClusterGroup | null>(null)
  const markers = useRef(new Map<string, L.Marker>())
  const mappableTrees = useMemo(() => trees.filter(isMappable), [trees])
  const bounds = useMemo(() => treeBounds(mappableTrees), [mappableTrees])
  const groups = useMemo(() => sectorGroups(mappableTrees), [mappableTrees])

  useEffect(() => {
    if (!container.current) return
    const element = container.current
    const instance = L.map(element, {
      zoomControl: false,
      scrollWheelZoom: !compact,
      attributionControl: !compact,
      zoomSnap: 0.25,
      zoomDelta: 0.75,
      maxZoom: 20,
      minZoom: 2,
      maxBoundsViscosity: 0.8,
      preferCanvas: true,
    }).setView(FALLBACK_CENTER, 14)

    if (!compact) instance.attributionControl.setPrefix(false)
    const observer = new ResizeObserver(() => instance.invalidateSize({ pan: false }))
    observer.observe(element)
    setMap(instance)

    return () => {
      observer.disconnect()
      instance.remove()
    }
  }, [compact])

  useEffect(() => {
    if (!map) return
    if (mode === 'street') {
      map.setMinZoom(2).setMaxBounds(EMPTY_BOUNDS)
      let tileFailures = 0
      let tileLoaded = false
      const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
        maxNativeZoom: 19,
        maxZoom: 20,
      })
      tiles.on('tileload', () => {
        tileLoaded = true
        tileFailures = 0
      })
      tiles.on('tileerror', () => {
        tileFailures += 1
        if (tileFailures >= 3) onBasemapUnavailable?.()
      })
      tiles.addTo(map)
      const rescue = window.setTimeout(() => {
        if (!tileLoaded) onBasemapUnavailable?.()
      }, 8000)
      return () => {
        window.clearTimeout(rescue)
        tiles.remove()
      }
    }

    const siteBounds = bounds.isValid() ? bounds : L.latLngBounds(FALLBACK_CENTER, FALLBACK_CENTER)
    const terrainBounds = expandBounds(siteBounds, 0.022, 3.4)
    const terrain = getTerrainImage()
    const backdrop = terrain ? L.imageOverlay(terrain, terrainBounds, { interactive: false }).addTo(map) : undefined

    map.setMinZoom(2).setMaxBounds(terrainBounds)
    map.setMinZoom(Math.min(19, map.getBoundsZoom(terrainBounds, true)))
    return () => {
      backdrop?.remove()
    }
  }, [bounds, map, mode, onBasemapUnavailable])

  useEffect(() => {
    if (!map) return
    const outlines = L.layerGroup().addTo(map)
    if (bounds.isValid()) {
      L.rectangle(expandBounds(bounds, 0.0006, 1.16), {
        color: mode === 'street' ? '#246444' : '#d3dfaa',
        fillOpacity: 0,
        opacity: 0.8,
        weight: 1.5,
        dashArray: '7 5',
        interactive: false,
      }).addTo(outlines)
    }

    for (const [name, group] of groups) {
      if (!group.length) continue
      const sectorBounds = expandBounds(treeBounds(group), 0.00025, 1.03)
      L.rectangle(sectorBounds, {
        color: mode === 'street' ? '#4f8a67' : '#b3ce8f',
        fillColor: mode === 'street' ? '#6eb586' : '#c0dca1',
        fillOpacity: name === sector ? 0.23 : 0.07,
        opacity: name === sector ? 1 : 0.45,
        weight: name === sector ? 2 : 1,
        interactive: false,
      }).addTo(outlines)

      const label = document.createElement('span')
      label.textContent = name
      const icon = L.divIcon({
        className: 'map-sector-label',
        html: label,
        iconSize: [0, 0],
        iconAnchor: [-5, -5],
      })
      L.marker(sectorBounds.getNorthWest(), { icon, interactive: false, keyboard: false, zIndexOffset: -500 }).addTo(outlines)
    }

    return () => {
      outlines.remove()
    }
  }, [bounds, groups, map, mode, sector])

  useEffect(() => {
    if (!map || !bounds.isValid()) return
    const selectedSector = !compact && sector ? groups.get(sector) : undefined
    if (selectedSector?.length) {
      map.fitBounds(treeBounds(selectedSector), { animate: false, padding: [54, 54], maxZoom: 16.5 })
      return
    }
    map.fitBounds(bounds, { animate: false, padding: compact ? [26, 26] : [42, 42], maxZoom: 16 })
  }, [bounds, compact, groups, map, mode, sector])

  useEffect(() => {
    if (!map || compact) return
    const layer = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: (zoom) => zoom >= 17 ? 19 : 37,
      removeOutsideVisibleBounds: true,
      disableClusteringAtZoom: 20,
      iconCreateFunction: (cluster) => makeCountIcon(cluster.getChildCount(), 'map-tree-cluster'),
    })
    const treeMarkers = visibleTrees.filter(isMappable).map((tree) => {
      const marker = L.marker([tree.coords.lat, tree.coords.lng], {
        icon: L.divIcon({
          className: 'map-tree-dot',
          html: `<span style="--tree-dot:${markerColor(markerStatus(tree))}"></span>`,
          iconSize: [15, 15],
        }),
        title: tree.id,
      }).bindPopup(() => makePopup(tree, t), { className: 'ltm-leaflet-popup' })
      markers.current.set(tree.id, marker)
      return marker
    })
    layer.addLayers(treeMarkers)
    layer.addTo(map)
    markerLayer.current = layer

    return () => {
      markerLayer.current = null
      markers.current.clear()
      layer.remove()
    }
  }, [bounds, compact, map, mode, t, visibleTrees])

  useEffect(() => {
    if (!map || !compact) return
    const sectorLayer = L.layerGroup().addTo(map)
    for (const [name, group] of groups) {
      if (!group.length) continue
      const center = treeBounds(group).getCenter()
      L.marker(center, { icon: makeCountIcon(group.length, 'map-tree-cluster map-preview-cluster'), title: name })
        .on('click', () => navigate(`/map?sector=${encodeURIComponent(name)}`))
        .addTo(sectorLayer)
    }
    return () => {
      sectorLayer.remove()
    }
  }, [compact, groups, map, navigate])

  useEffect(() => {
    if (!map || !focusedTree || compact) return
    const marker = markers.current.get(focusedTree.id)
    if (marker) markerLayer.current?.zoomToShowLayer(marker, () => marker.openPopup())
  }, [compact, focusedTree, map, mode, visibleTrees])

  function resetView() {
    if (!map) return
    if (!bounds.isValid()) {
      map.setView(FALLBACK_CENTER, 14)
      return
    }
    map.fitBounds(bounds, { padding: compact ? [26, 26] : [42, 42], maxZoom: 16 })
  }

  const mapLabel = t('Map of simulated tree locations', 'Mapa de ubicaciones simuladas')
  return (
    <div className={`ltm-map-canvas ${compact ? 'ltm-map-canvas--compact' : ''}`}>
      <div className={`ltm-map-leaflet ltm-map-leaflet--${mode}`} ref={container} role="region" aria-label={mapLabel} />
      <div className="ltm-map-controls">
        <button type="button" onClick={() => map?.zoomIn()} title={t('Zoom in', 'Acercar')} aria-label={t('Zoom in', 'Acercar')}><Plus size={17} /></button>
        <button type="button" onClick={() => map?.zoomOut()} title={t('Zoom out', 'Alejar')} aria-label={t('Zoom out', 'Alejar')}><Minus size={17} /></button>
        <button type="button" onClick={resetView} title={t('Center plantation', 'Centrar plantación')} aria-label={t('Center plantation', 'Centrar plantación')}><LocateFixed size={16} /></button>
      </div>
      <div className="ltm-map-stamp">
        <MapPin size={13} />
        {mode === 'schematic' ? t('Simulated terrain', 'Terreno simulado') : t('Simulated tree locations', 'Ubicaciones simuladas')}
      </div>
      {!mappableTrees.length && (
        <div className="ltm-map-empty">
          <MapPin size={20} />
          <p>{t('No tree locations yet', 'Aún no hay ubicaciones de árboles')}</p>
          {!compact && <Link to="/trees">{t('Open inventory', 'Abrir inventario')}</Link>}
        </div>
      )}
    </div>
  )
}

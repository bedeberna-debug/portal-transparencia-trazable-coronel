import { lazy, Suspense, useMemo, useState } from 'react'
import { CalendarClock, GitBranch, ListTree, Network, RotateCcw, Search, ShieldCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { Loading, Notice } from '../components/Common'
import { useNormativa } from './data'
import type { GraphDescriptor, GraphEdgeDescriptor, GraphNodeCategory } from './Graph'
import Inspector from './Inspector'
import NormativeTree from './Tree'
import { VersionSelector } from './components'
import { formatDate, normalize, relationLabels } from './utils'
import { getUnitPresentation, isPresentationHistorical } from './unitPresentation'
import type { Disposicion, ModoEstructura, Relacion, Unidad, VersionDocumental } from './types'

const NormativeGraph = lazy(() => import('./Graph'))
const ROOT_ID = 'uni_municipalidad_coronel'
const VISUAL_ROOT_IDS = new Set(['uni_alcaldia'])
const initialExpanded = [ROOT_ID]
const validVersions: VersionDocumental[] = ['2014', '2018', '2025']
const validModes: ModoEstructura[] = ['estructura', 'respaldo', 'cronologia']

function categoryFor(unit: Unidad): GraphNodeCategory {
  const presentation = getUnitPresentation(unit)
  if (presentation.context === 'root') return 'root'
  if (presentation.context === 'transversal') return 'transversal'
  if (['special-administrative', 'special-included', 'historical-special'].includes(presentation.context)) return 'special'
  const text = normalize(`${unit.tipo || ''} ${unit.nombre}`)
  if (text.includes('autoridad')) return 'authority'
  if (text.includes('direccion')) return 'direction'
  if (text.includes('departamento')) return 'department'
  if (text.includes('oficina')) return 'office'
  if (text.includes('seccion')) return 'section'
  return 'other'
}

export default function Structure() {
  const data = useNormativa()
  const [params, setParams] = useSearchParams()
  const versionParam = params.get('version') as VersionDocumental
  const modeParam = params.get('modo') as ModoEstructura
  const version = validVersions.includes(versionParam) ? versionParam : '2025'
  const mode = validModes.includes(modeParam) ? modeParam : 'estructura'
  const selectedId = data.estructura.unidades.some(unit => unit.id === params.get('unidad')) ? params.get('unidad')! : ROOT_ID
  const [view, setView] = useState<'tree' | 'map'>(() => modeParam === 'respaldo' || !window.matchMedia('(min-width: 900px)').matches ? 'tree' : 'map')
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(initialExpanded))
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [includeHistorical, setIncludeHistorical] = useState(false)
  const [backing, setBacking] = useState({ unitId: selectedId, visible: modeParam === 'respaldo' })
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null)
  const [centerRequest, setCenterRequest] = useState(0)
  const [inspectorClosed, setInspectorClosed] = useState(false)
  const [versionNotice, setVersionNotice] = useState<string | null>(null)

  const unitById = useMemo(() => new Map(data.estructura.unidades.map(unit => [unit.id, unit])), [data.estructura.unidades])
  const dispositionById = useMemo(() => new Map(data.documentos.disposiciones.map(item => [item.id, item])), [data.documentos.disposiciones])
  const documentById = useMemo(() => new Map(data.documentos.documentos.map(item => [item.id, item])), [data.documentos.documentos])
  const selected = unitById.get(selectedId)
  const versionData = data.estructura.versiones.find(item => item.id === version)!
  const dependencyIds = new Set(versionData.dependencia_ids)
  const inclusionIds = new Set(versionData.inclusion_ids)
  const dependencies = data.estructura.relaciones.filter(relation => dependencyIds.has(relation.id))
  const inclusions = data.estructura.relaciones.filter(relation => inclusionIds.has(relation.id))
  const navigationRelations = [...dependencies, ...inclusions]
  const types = useMemo(() => [...new Set(data.estructura.unidades.map(unit => unit.tipo).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, 'es')), [data.estructura.unidades])
  const historicalEnabled = includeHistorical || Boolean(selected && isPresentationHistorical(selected))

  function updateParams(entries: Record<string, string>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(entries)) {
      if ((key === 'version' && value === '2025') || (key === 'modo' && value === 'estructura')) next.delete(key)
      else next.set(key, value)
    }
    setParams(next, { replace: true })
  }
  function navigationParent(id: string, relations = navigationRelations) {
    const relation = relations.find(item => item.origen_id === id)
    if (relation) return relation.destino_id
    const unit = unitById.get(id)
    if (id !== ROOT_ID && (VISUAL_ROOT_IDS.has(id) || (unit && isPresentationHistorical(unit)))) return ROOT_ID
    return null
  }
  function ancestorsFor(id: string) {
    const ancestors: string[] = []
    const visited = new Set<string>()
    let currentId: string | null = id
    while (currentId && !visited.has(currentId)) {
      visited.add(currentId)
      currentId = navigationParent(currentId)
      if (currentId) ancestors.push(currentId)
    }
    return ancestors
  }
  function revealSelection(id: string) {
    const ancestors = ancestorsFor(id)
    setExpanded(current => {
      const next = new Set(current)
      ancestors.forEach(ancestor => next.add(ancestor))
      return next
    })
  }
  function updateParam(key: string, value: string) { updateParams({ [key]: value }) }
  function selectUnit(id: string, center = false) {
    revealSelection(id)
    const unit = unitById.get(id)
    if (unit && isPresentationHistorical(unit)) setIncludeHistorical(true)
    setBacking(current => current.unitId === id ? current : { unitId: id, visible: mode === 'respaldo' })
    setSelectedEdgeId(null)
    setInspectorClosed(false)
    setVersionNotice(null)
    if (center) setCenterRequest(current => current + 1)
    updateParam('unidad', id)
  }
  function toggleUnit(id: string) {
    setExpanded(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  function reset() {
    setQuery('')
    setType('')
    setIncludeHistorical(false)
    setExpanded(new Set(initialExpanded))
    setBacking({ unitId: ROOT_ID, visible: false })
    setSelectedEdgeId(null)
    setCenterRequest(current => current + 1)
    setInspectorClosed(false)
    setVersionNotice(null)
    setView(window.matchMedia('(min-width: 900px)').matches ? 'map' : 'tree')
    setParams({ unidad: ROOT_ID }, { replace: true })
  }
  function changeVersion(value: VersionDocumental) {
    const nextVersion = data.estructura.versiones.find(item => item.id === value)!
    const nextIds = new Set([...nextVersion.unidad_ids, ...(historicalEnabled ? nextVersion.unidades_solo_historicas_ids : [])])
    const available = selected && nextIds.has(selected.id) && (historicalEnabled || !isPresentationHistorical(selected))
    setSelectedEdgeId(null)
    if (available) {
      revealSelection(selectedId)
      updateParam('version', value)
      return
    }
    const name = selected?.nombre || 'La unidad seleccionada'
    setVersionNotice(`${name} no está disponible en la representación ${value}. Se seleccionó Municipalidad de Coronel; puede consultar otra versión o activar la capa histórica cuando corresponda.`)
    setInspectorClosed(false)
    updateParams({ version: value, unidad: ROOT_ID })
  }

  const versionUnitIds = new Set([...versionData.unidad_ids, ...(historicalEnabled ? versionData.unidades_solo_historicas_ids : [])])
  const eligibleUnits = data.estructura.unidades.filter(unit => versionUnitIds.has(unit.id) && (historicalEnabled || !isPresentationHistorical(unit)))
  const selectedUnavailable = selected && !eligibleUnits.some(unit => unit.id === selected.id)
  const normalizedQuery = normalize(query.trim())
  const matching = eligibleUnits.filter(unit => (!normalizedQuery || normalize(`${unit.nombre} ${unit.id} ${unit.tipo || ''}`).includes(normalizedQuery)) && (!type || unit.tipo === type))
  const filteredIds = new Set(matching.map(unit => unit.id))
  if (query || type) {
    for (const unit of matching) ancestorsFor(unit.id).forEach(id => filteredIds.add(id))
  }
  const visibleUnits = eligibleUnits.filter(unit => filteredIds.has(unit.id))
  const navigationChildrenByParent = new Map<string, string[]>()
  const dependencyChildrenByParent = new Map<string, string[]>()
  function addChild(map: Map<string, string[]>, parent: string, child: string) {
    if (!filteredIds.has(parent) || !filteredIds.has(child)) return
    const children = map.get(parent) || []
    children.push(child)
    map.set(parent, children)
  }
  for (const relation of dependencies) addChild(dependencyChildrenByParent, relation.destino_id, relation.origen_id)
  for (const relation of navigationRelations) addChild(navigationChildrenByParent, relation.destino_id, relation.origen_id)
  for (const unit of visibleUnits) {
    const parent = navigationParent(unit.id)
    if (parent && !navigationRelations.some(relation => relation.origen_id === unit.id)) addChild(navigationChildrenByParent, parent, unit.id)
  }
  for (const children of navigationChildrenByParent.values()) children.sort((a, b) => (unitById.get(a)?.nombre || a).localeCompare(unitById.get(b)?.nombre || b, 'es'))
  const effectiveExpanded = new Set(expanded)
  ancestorsFor(selectedId).forEach(id => effectiveExpanded.add(id))
  if (query || type) for (const unit of matching) ancestorsFor(unit.id).forEach(id => effectiveExpanded.add(id))

  const descriptor: GraphDescriptor = (() => {
    const included = new Set(visibleUnits.map(unit => unit.id))
    const nodes: GraphDescriptor['nodes'] = visibleUnits.map(unit => {
      const parentRelation = navigationRelations.find(relation => relation.origen_id === unit.id)
      const presentation = getUnitPresentation(unit, Boolean(parentRelation))
      return {
        id: unit.id,
        data: {
          title: unit.nombre,
          subtitle: unit.tipo || 'Tipo no individualizado',
          kind: 'unit' as const,
          category: categoryFor(unit),
          selected: unit.id === selectedId,
          context: presentation.context,
          contextLabel: presentation.shortLabel,
          note: presentation.note || unit.observaciones,
          historical: isPresentationHistorical(unit),
          onSelect: () => selectUnit(unit.id),
        },
      }
    })
    const edges: GraphEdgeDescriptor[] = []
    function relationLabel(relation: Relacion) {
      return relation.origen_id === 'uni_juzgado_policia_local' && relation.tipo === 'depende_de' ? 'Dependencia exclusivamente administrativa' : relationLabels[relation.tipo] || relation.tipo.replaceAll('_', ' ')
    }
    function addRelationEdge(relation: Relacion) {
      if (relation.origen_tipo !== 'unidad' || relation.destino_tipo !== 'unidad') return
      if (!included.has(relation.origen_id) || !included.has(relation.destino_id)) return
      const disposition = dispositionById.get(relation.disposicion_respaldo_id)
      const document = disposition ? documentById.get(disposition.documento_id) : undefined
      const administrative = relation.origen_id === 'uni_juzgado_policia_local' && relation.tipo === 'depende_de'
      edges.push({
        id: relation.id,
        source: relation.destino_id,
        target: relation.origen_id,
        label: relationLabel(relation),
        kind: relation.tipo === 'integra_universo_municipal' ? 'inclusion' : administrative ? 'administrative' : 'dependency',
        relation,
        sourceLabel: unitById.get(relation.destino_id)?.nombre || relation.destino_id,
        targetLabel: unitById.get(relation.origen_id)?.nombre || relation.origen_id,
        direction: `${unitById.get(relation.destino_id)?.nombre || relation.destino_id} → ${unitById.get(relation.origen_id)?.nombre || relation.origen_id}`,
        version,
        document,
        disposition,
        observations: relation.observaciones,
        historical: Boolean(isPresentationHistorical(unitById.get(relation.origen_id)!) || isPresentationHistorical(unitById.get(relation.destino_id)!)),
      })
    }
    navigationRelations.forEach(addRelationEdge)
    if (included.has(ROOT_ID) && included.has('uni_alcaldia')) {
      edges.push({
        id: 'visual_autoridad_direccion_administrativa',
        source: ROOT_ID,
        target: 'uni_alcaldia',
        label: 'Autoridad y dirección administrativa',
        kind: 'authority',
        sourceLabel: unitById.get(ROOT_ID)?.nombre || ROOT_ID,
        targetLabel: unitById.get('uni_alcaldia')?.nombre || 'uni_alcaldia',
        direction: `${unitById.get(ROOT_ID)?.nombre || ROOT_ID} → ${unitById.get('uni_alcaldia')?.nombre || 'uni_alcaldia'}`,
        version,
        observations: 'Conexión visual para orientar la lectura institucional entre el ente municipal y su autoridad. No constituye una relación canónica depende_de ni modifica el respaldo documental.',
        presentationOnly: true,
      })
    }
    return { nodes, edges, selectedUnitId: selectedId, selectedEdgeId, centerRequest }
  })()

  const showSatellites = backing.visible && backing.unitId === selectedId
  const selectedEdge = descriptor.edges.find(edge => edge.id === selectedEdgeId)
  const events = data.estructura.eventos
  const searchResults = normalizedQuery ? matching.slice(0, 8) : []

  return <div className="container page norm-structure-page">
    <header className="page-heading norm-structure-heading"><div className="page-lead"><span className="overline">Estructura organizacional · {data.manifest.conteos.publicados.unidades} unidades publicables</span><h1>Relaciones documentadas, historia y respaldo en una misma consulta</h1><p>Explore una versión documental, seleccione una unidad o una arista y siga cada afirmación hasta su disposición y archivo.</p></div><ShieldCheck size={44} aria-hidden="true" /></header>

    <div className="norm-mode-tabs" role="group" aria-label="Modo de exploración">
      <button aria-pressed={mode !== 'cronologia'} onClick={() => updateParam('modo', 'estructura')}><GitBranch size={17} />Estructura</button>
      <button aria-pressed={mode === 'cronologia'} onClick={() => updateParam('modo', 'cronologia')}><CalendarClock size={17} />Cronología <span>{events.length}</span></button>
    </div>

    <section className="norm-controls" aria-label="Controles de estructura">
      <VersionSelector value={version} onChange={changeVersion} />
      {mode !== 'cronologia' && <>
        <div className="norm-field norm-search">
          <label htmlFor="structure-unit-search">Buscar unidad</label>
          <div><Search size={17} aria-hidden="true" /><input id="structure-unit-search" type="search" value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && searchResults[0]) { event.preventDefault(); selectUnit(searchResults[0].id, true) } }} placeholder="Nombre, tipo o identificador" aria-describedby="structure-search-hint" /></div>
          <small id="structure-search-hint">Enter selecciona el primer resultado y lo centra.</small>
          {normalizedQuery && <div className="norm-search-results" aria-label="Resultados de unidades">{searchResults.length ? searchResults.map(unit => <button key={unit.id} onClick={() => selectUnit(unit.id, true)}><strong>{unit.nombre}</strong><small>{unit.tipo || 'Tipo no individualizado'}</small></button>) : <span>Sin coincidencias en el alcance actual.</span>}</div>}
        </div>
        <label className="norm-field">Tipo de unidad<select value={type} onChange={event => setType(event.target.value)}><option value="">Todos los tipos</option>{types.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
        <label className="norm-check"><input type="checkbox" checked={historicalEnabled} onChange={event => setIncludeHistorical(event.target.checked)} />Incluir históricas o suprimidas</label>
      </>}
      <button className="button secondary norm-reset" onClick={reset}><RotateCcw size={16} />Reiniciar vista</button>
    </section>

    <details className="data-disclosure norm-structure-help norm-scope-disclosure">
      <summary>Cómo interpretar esta representación</summary>
      <div className="disclosure-content">
        <p><strong>Municipalidad de Coronel es la raíz visual única.</strong> Las versiones describen documentos localizados; no certifican vigencia actual ni fechas de inicio orgánico.</p>
        <ul>
          <li>Las líneas continuas dirigidas representan <code>depende_de</code>. El Juzgado conserva una dependencia exclusivamente administrativa.</li>
          <li>Salud y Emergencias se conectan mediante <code>integra_universo_municipal</code>: inclusión documental, no dependencia superior. La coordinación de Emergencias es general y no se inventan destinatarios.</li>
          <li>Municipalidad y Alcaldía se conectan mediante una <strong>relación visual de autoridad y dirección administrativa</strong> para orientar la lectura institucional. No crea una relación canónica <code>depende_de</code>. Educación y otras unidades históricas permanecen ocultas hasta activar su capa o abrir un enlace directo.</li>
          <li>El grafo contiene exclusivamente unidades y relaciones unidad–unidad. Documentos, disposiciones, funciones y respaldos permanecen en las fichas; el árbol conserva su consulta de respaldo.</li>
        </ul>
      </div>
    </details>

    {mode === 'cronologia' ? <section className="norm-chronology" aria-labelledby="cronologia-title">
      <div className="section-heading"><div><h2 id="cronologia-title">{events.length} eventos estructurales documentados</h2><p>La fecha indicada es documental. El inicio orgánico no se presume ni se confunde con ella.</p></div><span className="norm-result-count">{events.length} eventos</span></div>
      <div className="norm-timeline">{events.map(event => <article key={event.id}>
        <div className="norm-timeline-date"><time>{formatDate(event.fecha_referencia_documental)}</time><span>{event.tipo.replaceAll('_', ' ')}</span></div>
        <div><h3>{event.descripcion}</h3><p>{event.observaciones}</p><div className="norm-event-actions"><Link to={`/normativa/documento/${event.documento_id}?disposicion=${event.disposicion_id}`}>Abrir {event.disposicion_id}</Link>{event.unidades_ids.map(id => unitById.get(id)).filter((unit): unit is Unidad => Boolean(unit)).map(unit => <button key={unit.id} className="text-link" onClick={() => { selectUnit(unit.id); updateParams({ modo: 'estructura', unidad: unit.id }) }}>Seleccionar {unit.nombre}</button>)}</div></div>
      </article>)}</div>
    </section> : <>
      <div className="norm-structure-toolbar"><div><strong>Vista documental {version}</strong><span>{visibleUnits.length} unidades en el alcance actual · {descriptor.nodes.length} nodos y {descriptor.edges.length} aristas dibujadas</span></div><div className="norm-view-toggle" role="group" aria-label="Representación"><button aria-pressed={view === 'tree'} onClick={() => setView('tree')}><ListTree size={17} />Árbol</button><button aria-pressed={view === 'map'} onClick={() => setView('map')}><Network size={17} />Mapa</button></div></div>
      {(versionNotice || selectedUnavailable) && <Notice title="Unidad no disponible en esta versión" tone="warning"><p>{versionNotice || `${selected?.nombre} no está disponible en la representación ${version} con la capa histórica actual. Seleccione otra unidad o cambie la versión documental.`}</p></Notice>}
      {view === 'tree' && <section className="norm-backing-control"><div><h2>Respaldo de la unidad seleccionada</h2><p>{selected ? selected.nombre : 'Seleccione una unidad'}. Los documentos y disposiciones se agregan solo al activar esta capa del árbol.</p></div><button className="button primary" disabled={!selected} aria-pressed={showSatellites} onClick={() => { const visible = !showSatellites; setBacking({ unitId: selectedId, visible }); if (!visible && mode === 'respaldo') updateParam('modo', 'estructura') }}>{showSatellites ? 'Ocultar' : 'Mostrar'} respaldo en esta vista</button></section>}
      <div className={`norm-structure-layout${inspectorClosed ? ' inspector-closed' : ''}`}>
        <section className="norm-visualization" aria-label={view === 'map' ? 'Grafo dinámico de unidades municipales' : 'Árbol de relaciones documentales'}>
          {view === 'map' ? descriptor.nodes.length ? <Suspense fallback={<Loading label="Cargando el grafo dinámico…" />}><NormativeGraph descriptor={descriptor} onSelectEdge={setSelectedEdgeId} /></Suspense> : <div className="empty-state"><h3>Sin unidades para representar</h3><p>Limpie la búsqueda o cambie los filtros.</p></div> : <NormativeTree units={visibleUnits} dependencies={dependencies} inclusions={inclusions} expanded={effectiveExpanded} selectedId={selectedId} onSelect={selectUnit} onToggle={toggleUnit} />}
          {view === 'tree' && showSatellites && selected && <div className="norm-tree-backing"><h2>Respaldo activado para {selected.nombre}</h2>{selected.disposiciones_respaldo.map(id => dispositionById.get(id)).filter((item): item is Disposicion => Boolean(item)).map(disposition => <Link key={disposition.id} to={`/normativa/documento/${disposition.documento_id}?disposicion=${disposition.id}&unidad=${selected.id}&version=${version}`}><strong>{disposition.etiqueta}</strong><span>{disposition.id}{disposition.pagina_inicio ? ` · página ${disposition.pagina_inicio}` : ''}</span></Link>)}</div>}
        </section>
        {!inspectorClosed && <Inspector unit={selected} data={data} version={version} edges={descriptor.edges} selectedEdge={selectedEdge} onSelectEdge={setSelectedEdgeId} onSelectUnit={selectUnit} onClose={() => { setInspectorClosed(true); setSelectedEdgeId(null) }} />}
      </div>
    </>}
    <details className="data-disclosure norm-structure-help"><summary>Cómo operar la estructura con teclado</summary><div className="disclosure-content"><p>Use Tab para llegar a una unidad y Enter o Espacio para seleccionarla. En el árbol, el botón «Expandir» o «Contraer» cambia la rama sin cambiar la selección. En el grafo puede arrastrar puntos y usar los controles de zoom, ajuste, centrado y restablecimiento. El inspector ofrece una lista textual de conexiones, navegación entre unidades, acceso a la ficha completa y un botón de cierre.</p></div></details>
  </div>
}

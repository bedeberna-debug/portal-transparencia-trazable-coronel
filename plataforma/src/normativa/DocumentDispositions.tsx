import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { Notice } from '../components/Common'
import { DispositionCard, FunctionCard } from './components'
import { formatNumber } from './data'
import { normalize } from './utils'
import type { Disposicion, DocumentoNormativa, FuncionVerificada, Unidad, UnidadFuncional } from './types'

interface DispositionGroup {
  id: string
  root: Disposicion
  items: Disposicion[]
  reference: string
}

function excerpt(value: string | null, length = 145) {
  const text = (value || '').replace(/\s+/g, ' ').trim()
  return text.length > length ? `${text.slice(0, length).trimEnd()}…` : text
}

export function groupDispositions(dispositions: Disposicion[]): DispositionGroup[] {
  const byId = new Map(dispositions.map(disposition => [disposition.id, disposition]))
  const rootFor = (disposition: Disposicion) => {
    let current = disposition
    const visited = new Set<string>()
    while (current.disposicion_padre_id && byId.has(current.disposicion_padre_id) && !visited.has(current.id)) {
      visited.add(current.id)
      current = byId.get(current.disposicion_padre_id)!
    }
    return current
  }
  return dispositions.filter(disposition => rootFor(disposition).id === disposition.id).map(root => {
    const items = dispositions.filter(disposition => rootFor(disposition).id === root.id)
    const reference = excerpt(items.find(item => item.id !== root.id && item.texto_original)?.texto_original || root.texto_original || items.find(item => item.id !== root.id)?.etiqueta || '')
    return { id: root.id, root, items, reference }
  })
}

function scrollToTarget(id: string) {
  window.requestAnimationFrame(() => {
    document.getElementById(`disposicion-${id}`)?.scrollIntoView({ block: 'start', behavior: 'instant' })
  })
}

interface Props {
  document: DocumentoNormativa
  dispositions: Disposicion[]
  functions: FuncionVerificada[]
  functionalUnits: UnidadFuncional[]
  structuralUnits: Unidad[]
  selectedDisposition: string | null
}

export default function DocumentDispositions({ document, dispositions, functions, functionalUnits, structuralUnits, selectedDisposition }: Props) {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const groups = useMemo(() => groupDispositions(dispositions), [dispositions])
  const groupByDisposition = useMemo(() => new Map(groups.flatMap(group => group.items.map(item => [item.id, group.id] as const))), [groups])
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null)
  const [expandedUnit, setExpandedUnit] = useState<string | null>(null)
  const selectedExists = !selectedDisposition || groupByDisposition.has(selectedDisposition)
  const matchingDispositions = useMemo(() => {
    const normalizedQuery = normalize(query.trim())
    if (!normalizedQuery) return []
    return dispositions.filter(disposition => normalize(`${disposition.etiqueta} ${disposition.texto_original || ''} ${disposition.resumen_tecnico || ''} ${disposition.id}`).includes(normalizedQuery))
  }, [dispositions, query])
  const functionGroups = useMemo(() => {
    const byUnit = new Map<string, FuncionVerificada[]>()
    functions.forEach(funcion => byUnit.set(funcion.unidad_id, [...(byUnit.get(funcion.unidad_id) || []), funcion]))
    return [...byUnit.entries()].map(([unitId, items]) => ({
      unitId,
      items,
      unit: functionalUnits.find(unit => unit.id === unitId),
    })).sort((a, b) => (a.unit?.nombre || a.unitId).localeCompare(b.unit?.nombre || b.unitId, 'es'))
  }, [functions, functionalUnits])

  useEffect(() => {
    if (!selectedDisposition) return
    const container = groupByDisposition.get(selectedDisposition)
    if (container) setExpandedGroup(container)
  }, [groupByDisposition, selectedDisposition])

  useEffect(() => {
    if (selectedDisposition && expandedGroup === groupByDisposition.get(selectedDisposition)) scrollToTarget(selectedDisposition)
  }, [expandedGroup, groupByDisposition, selectedDisposition])

  function openDisposition(id: string) {
    setExpandedGroup(groupByDisposition.get(id) || null)
    setQuery('')
    const next = new URLSearchParams(params)
    next.set('disposicion', id)
    setParams(next)
    scrollToTarget(id)
  }

  return <>
    <section className="norm-detail-section norm-disposition-browser" aria-labelledby="disposiciones-title">
      <div className="section-heading"><div><span className="overline">Lectura por estructura documental</span><h2 id="disposiciones-title">Disposiciones y articulado</h2><p>{formatNumber.format(dispositions.length)} disposiciones distribuidas en {formatNumber.format(groups.length)} grupos según su jerarquía registrada. El contenido se carga al expandir cada grupo.</p></div></div>
      <label className="norm-field norm-document-search">Buscar dentro del documento<div><Search size={17} aria-hidden="true" /><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Número de artículo, texto o identificador" /></div><small>Los resultados abren directamente su artículo o agrupación contenedora.</small></label>
      {query.trim() && <div className="norm-document-search-results" aria-live="polite">
        <strong>{formatNumber.format(matchingDispositions.length)} resultado{matchingDispositions.length === 1 ? '' : 's'} dentro del documento</strong>
        {matchingDispositions.length ? <ul>{matchingDispositions.map(disposition => <li key={disposition.id}><button type="button" onClick={() => openDisposition(disposition.id)}><span><strong>{disposition.etiqueta}</strong><small>{disposition.id}</small></span><p>{excerpt(disposition.texto_original || disposition.resumen_tecnico || 'Contenido literal no publicado; consulte la trazabilidad registrada.')}</p></button></li>)}</ul> : <p>No hay coincidencias para esta búsqueda. El vacío pertenece a la consulta y no demuestra ausencia de contenido.</p>}
      </div>}
      {selectedDisposition && !selectedExists && <Notice title="Disposición no localizada" tone="warning"><p>El identificador «{selectedDisposition}» no pertenece a las disposiciones publicables de este documento. La URL se conserva para facilitar su revisión.</p></Notice>}
      <nav className="norm-article-index" aria-label={document.id === 'doc_reg_001_2014' ? 'Índice de los 50 artículos del Reglamento 001/2014' : 'Índice de disposiciones del documento'}>
        {groups.map(group => {
          const expanded = expandedGroup === group.id
          const panelId = `grupo-panel-${group.id}`
          const toggleId = `grupo-toggle-${group.id}`
          return <section className="norm-article-group" data-article-id={group.id} key={group.id}>
            <button id={toggleId} type="button" className="norm-article-toggle" aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpandedGroup(expanded ? null : group.id)}>
              <span className="norm-article-heading"><strong>{group.root.etiqueta}</strong>{group.reference && <small>{group.reference}</small>}</span>
              <span className="norm-article-count">{formatNumber.format(group.items.length)} disposición{group.items.length === 1 ? '' : 'es'}<ChevronDown size={20} aria-hidden="true" /></span>
            </button>
            {expanded && <div className="norm-article-content" id={panelId} aria-labelledby={toggleId}>
              {group.items.map(disposition => <div className={selectedDisposition === disposition.id ? 'norm-targeted' : ''} key={disposition.id}><DispositionCard disposition={disposition} document={document} expanded /></div>)}
            </div>}
          </section>
        })}
      </nav>
    </section>

    {functionGroups.length > 0 && <section className="norm-detail-section norm-document-functions" aria-labelledby="funciones-vinculadas-title">
      <div className="section-heading"><div><span className="overline">Relaciones funcionales verificadas</span><h2 id="funciones-vinculadas-title">Funciones vinculadas por unidad</h2><p>{formatNumber.format(functions.length)} funciones en {formatNumber.format(functionGroups.length)} unidades. Las funciones permanecen desmontadas hasta expandir su unidad.</p></div></div>
      <div className="norm-function-unit-index">
        {functionGroups.map(group => {
          const expanded = expandedUnit === group.unitId
          const panelId = `documento-funciones-${group.unitId}`
          const toggleId = `documento-unidad-${group.unitId}`
          return <section className="norm-function-unit-group" data-function-unit={group.unitId} key={group.unitId}>
            <button id={toggleId} type="button" aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpandedUnit(expanded ? null : group.unitId)}><span><strong>{group.unit?.nombre || group.unitId}</strong><small>{group.unit?.tipo || 'Unidad referenciada en el inventario funcional'}</small></span><span>{formatNumber.format(group.items.length)} función{group.items.length === 1 ? '' : 'es'}<ChevronDown size={19} aria-hidden="true" /></span></button>
            {expanded && <div className="norm-function-unit-content" id={panelId} aria-labelledby={toggleId}><div className="norm-function-list">{group.items.map(funcion => <FunctionCard key={funcion.id} funcion={funcion} unidad={structuralUnits.find(unit => unit.id === funcion.unidad_id)} documento={document} />)}</div></div>}
          </section>
        })}
      </div>
    </section>}
  </>
}

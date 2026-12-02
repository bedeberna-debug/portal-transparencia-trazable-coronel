import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, RotateCcw, Search, SearchCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { Notice } from '../components/Common'
import { FunctionListItem } from './components'
import { formatNumber, useNormativa } from './data'
import { presentFunctions } from './functionPresentation'
import { documentTitle, normalize } from './utils'
import type { UnidadFuncional } from './types'

function unitTone(unit: UnidadFuncional) {
  if (unit.tipo === 'dirección') return 'tone-panel'
  if (unit.tipo === 'departamento') return 'tone-estamental'
  if (unit.tipo === 'oficina') return 'tone-method'
  if (unit.tipo === 'órgano de régimen especial') return 'tone-changes'
  return 'tone-explorer'
}

export default function Functions() {
  const data = useNormativa()
  const [params, setParams] = useSearchParams()
  const [unitQuery, setUnitQuery] = useState('')
  const [unitType, setUnitType] = useState('')
  const query = params.get('q') || ''
  const unitId = params.get('unidad') || ''
  const version = params.get('version') || ''
  const documentById = new Map(data.documentos.documentos.map(document => [document.id, document]))
  const dispositionById = new Map(data.documentos.disposiciones.map(disposition => [disposition.id, disposition]))
  const unitById = new Map(data.funciones.unidades.map(unit => [unit.id, unit]))
  const pending = data.funciones.inventario_pendiente

  const verifiedByUnit = useMemo(() => {
    const counts = new Map<string, number>()
    data.funciones.funciones.forEach(funcion => counts.set(funcion.unidad_id, (counts.get(funcion.unidad_id) || 0) + 1))
    return counts
  }, [data.funciones.funciones])
  const pendingByUnit = useMemo(() => new Map(pending.por_unidad.map(item => [item.unidad_id, item.total])), [pending.por_unidad])
  const unitOptions = useMemo(() => data.funciones.unidades
    .filter(unit => verifiedByUnit.has(unit.id))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), [data.funciones.unidades, verifiedByUnit])
  const unitTypes = useMemo(() => [...new Set(unitOptions.map(unit => unit.tipo || 'Unidad municipal'))].sort((a, b) => a.localeCompare(b, 'es')), [unitOptions])
  const visibleUnits = unitOptions.filter(unit => {
    const type = unit.tipo || 'Unidad municipal'
    return (!unitQuery || normalize(unit.nombre).includes(normalize(unitQuery))) && (!unitType || type === unitType)
  })

  const functions = unitId ? data.funciones.funciones.filter(funcion => {
    const unit = unitById.get(funcion.unidad_id)
    const disposition = dispositionById.get(funcion.disposicion_id)
    const haystack = normalize(`${funcion.texto_original} ${funcion.id} ${funcion.disposicion_id} ${disposition?.etiqueta || ''} ${unit?.nombre || ''}`)
    return funcion.unidad_id === unitId && (!query || haystack.includes(normalize(query))) && (!version || (funcion.fecha_asignacion || '').startsWith(version))
  }) : []
  const functionGroups = presentFunctions(functions, dispositionById)
  const selectedPending = unitId ? pendingByUnit.get(unitId) || 0 : pending.total
  const selectedUnit = unitById.get(unitId)

  useEffect(() => {
    if (!unitId) return
    const frame = requestAnimationFrame(() => {
      document.getElementById(`unit-row-${unitId}`)?.scrollIntoView({ block: 'start', behavior: 'auto' })
    })
    return () => cancelAnimationFrame(frame)
  }, [unitId])

  function update(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  function toggleUnit(id: string) {
    const next = new URLSearchParams(params)
    if (unitId === id) next.delete('unidad')
    else next.set('unidad', id)
    next.delete('q')
    next.delete('version')
    setParams(next, { replace: true })
  }
  function clearFunctionFilters() {
    const next = new URLSearchParams(params)
    next.delete('q')
    next.delete('version')
    setParams(next, { replace: true })
  }
  function clearUnitFilters() {
    setUnitQuery('')
    setUnitType('')
  }

  return <div className="container page norm-functions-page">
    <header className="page-heading"><div className="page-lead"><span className="overline">Unidades y funciones · texto verificado separado del inventario</span><h1>Funciones y Atribuciones</h1><p>Seleccione una unidad para desplegar sus funciones verificadas en la propia fila. Los {formatNumber.format(pending.total)} registros pendientes se informan aparte, nunca como texto legal contrastado.</p></div><SearchCheck size={44} aria-hidden="true" /></header>

    <section className="norm-unit-picker" aria-labelledby="norm-unit-picker-title">
      <div className="section-heading"><div><span className="overline">Unidades · consulta desplegable</span><h2 id="norm-unit-picker-title">¿Qué unidad desea consultar?</h2><p>La lista está ordenada alfabéticamente. Los colores distinguen el tipo de unidad sin mezclar funciones verificadas y pendientes.</p></div><span className="norm-result-count">{formatNumber.format(data.funciones.funciones.length)} funciones verificadas en {formatNumber.format(unitOptions.length)} unidades</span></div>
      <div className="norm-unit-list-tools" aria-label="Búsqueda y filtro de unidades">
        <label className="norm-field norm-unit-search">Buscar unidad por nombre<div><Search size={17} aria-hidden="true" /><input type="search" value={unitQuery} onChange={event => setUnitQuery(event.target.value)} placeholder="Nombre de la unidad" /></div></label>
        <label className="norm-field">Tipo de unidad<select value={unitType} onChange={event => setUnitType(event.target.value)}><option value="">Todos los tipos</option>{unitTypes.map(type => <option key={type} value={type}>{type}</option>)}</select></label>
        <button className="button secondary" type="button" onClick={clearUnitFilters} disabled={!unitQuery && !unitType}><RotateCcw size={16} aria-hidden="true" />Limpiar filtros de unidades</button>
        <span className="norm-unit-filter-count" role="status">{formatNumber.format(visibleUnits.length)} de {formatNumber.format(unitOptions.length)} unidades</span>
      </div>
      {!selectedUnit && <p className="norm-unit-list-hint" id="norm-unit-list-hint">Seleccione una fila para desplegar sus funciones. Solo se renderizan las funciones de la unidad expandida.</p>}
      {visibleUnits.length ? <ul className="norm-unit-list" aria-label="Unidades con funciones verificadas" aria-describedby={!selectedUnit ? 'norm-unit-list-hint' : undefined}>
        {visibleUnits.map(unit => {
          const expanded = unit.id === unitId
          const panelId = `unit-panel-${unit.id}`
          const buttonId = `unit-toggle-${unit.id}`
          return <li className={`norm-unit-row ${unitTone(unit)}${expanded ? ' selected' : ''}`} id={`unit-row-${unit.id}`} key={unit.id} data-unit-id={unit.id}>
            <button id={buttonId} type="button" className="norm-unit-row-toggle" aria-expanded={expanded} aria-controls={panelId} onClick={() => toggleUnit(unit.id)}>
              <span className="norm-unit-row-main"><strong>{unit.nombre}</strong><span className="norm-unit-type">{unit.tipo || 'Unidad municipal'}</span></span>
              <span className="norm-unit-row-counts"><span>{formatNumber.format(verifiedByUnit.get(unit.id) || 0)} verificadas</span>{pendingByUnit.get(unit.id) ? <span className="norm-unit-pending-count">{formatNumber.format(pendingByUnit.get(unit.id)!)} pendientes</span> : null}</span>
              <ChevronDown className="norm-unit-chevron" size={21} aria-hidden="true" />
            </button>
            {expanded && <section className="norm-unit-function-disclosure" id={panelId} aria-labelledby={buttonId}>
              <div className="norm-function-filters" aria-label={`Filtros de funciones de ${unit.nombre}`}>
                <label className="norm-field norm-function-search">Buscar en esta unidad<div><Search size={17} aria-hidden="true" /><input type="search" value={query} onChange={event => update('q', event.target.value)} placeholder="Texto, disposición o identificador" /></div></label>
                <label className="norm-field">Versión de asignación<select value={version} onChange={event => update('version', event.target.value)}><option value="">Todas las versiones de esta unidad</option>{unit.versiones.map(year => <option key={year} value={year}>{year} · asignación documental</option>)}</select><small>Es la fecha documental de asignación, no una vigencia certificada.</small></label>
                <button className="button secondary" type="button" onClick={() => toggleUnit(unit.id)}><ChevronDown size={16} aria-hidden="true" />Contraer y cambiar de unidad</button>
              </div>
              <div className="norm-function-inline-results">
                <header className="norm-function-results-header"><div><span className="overline">Resultados verificados</span><h3>{unit.nombre}</h3><p>{formatNumber.format(functions.length)} funciones verificadas · {version ? `versión documental ${version}` : 'todas las versiones de esta unidad'}</p></div>{unit.tiene_ficha_estructural ? <Link className="text-link" to={`/normativa/unidad/${unit.id}?version=${version || unit.versiones.at(-1) || '2025'}&origen=funciones`}>Abrir ficha de la unidad</Link> : <span className="norm-functional-unit-note">Funciones contrastadas; sin ficha estructural publicable.</span>}</header>
                {functions.length ? <div className="norm-function-list norm-function-results-list">{functionGroups.map(group => {
                  const introductionId = `${group.id}-text`
                  const items = group.items.map(({ funcion, text }) => <FunctionListItem key={funcion.id} funcion={funcion} documento={documentById.get(funcion.documento_id)!} disposicion={dispositionById.get(funcion.disposicion_id)!} text={text} describedBy={group.introduction ? introductionId : undefined} />)
                  return group.introduction ? <div className="norm-function-shared-group" role="group" aria-labelledby={introductionId} key={group.id}><p className="norm-function-introduction" id={introductionId}>{group.introduction}</p><div className="norm-function-group-items">{items}</div></div> : items
                })}</div> : <Notice title="Sin funciones verificadas para estos filtros" tone="warning"><p>Este vacío pertenece a la consulta actual. No implica que la unidad carezca de funciones ni convierte el inventario pendiente en texto verificado.</p><button className="button secondary" type="button" onClick={clearFunctionFilters}>Limpiar búsqueda y versión</button></Notice>}
              </div>
            </section>}
          </li>
        })}
      </ul> : <Notice title="Ninguna unidad coincide con la búsqueda" tone="warning"><p>El resultado vacío corresponde a los filtros de unidades aplicados; no demuestra que la unidad o sus funciones no existan.</p><button className="button secondary" type="button" onClick={clearUnitFilters}>Limpiar búsqueda y tipo</button></Notice>}
    </section>

    <section className="norm-pending-inventory" aria-labelledby="inventario-pendiente-title">
      <div className="section-heading"><div><span className="overline">Inventario pendiente · sin textos públicos</span><h2 id="inventario-pendiente-title">{formatNumber.format(selectedPending)} registro{selectedPending === 1 ? '' : 's'} pendiente{selectedPending === 1 ? '' : 's'} en el alcance seleccionado</h2><p>{unitId ? 'Cantidad correspondiente a la unidad seleccionada.' : 'Total canónico pendiente, separado de las funciones verificadas.'} No se reproduce contenido pendiente ni se suma al total verificado.</p></div><strong className="norm-pending-total">{formatNumber.format(pending.total)} total</strong></div>
      <div className="norm-pending-grid">
        <details className="data-disclosure"><summary>Por estado de verificación</summary><div className="disclosure-content"><div className="table-scroll"><table><thead><tr><th>Estado</th><th className="numeric">Registros</th></tr></thead><tbody>{Object.entries(pending.por_estado).map(([status, total]) => <tr key={status}><td>{status.replaceAll('_', ' ')}</td><td className="numeric">{formatNumber.format(total)}</td></tr>)}</tbody></table></div></div></details>
        <details className="data-disclosure"><summary>Por documento de procedencia</summary><div className="disclosure-content"><div className="table-scroll tall"><table><thead><tr><th>Documento</th><th className="numeric">Registros</th></tr></thead><tbody>{pending.por_documento.map(item => <tr key={item.documento_id}><td><Link to={`/normativa/documento/${item.documento_id}`}>{documentTitle(documentById.get(item.documento_id)!)}</Link></td><td className="numeric">{formatNumber.format(item.total)}</td></tr>)}</tbody></table></div></div></details>
        <details className="data-disclosure"><summary>Por unidad referenciada</summary><div className="disclosure-content"><div className="table-scroll tall"><table><thead><tr><th>Unidad</th><th className="numeric">Registros</th></tr></thead><tbody>{pending.por_unidad.map(item => { const unit = unitById.get(item.unidad_id); return <tr key={item.unidad_id}><td>{unit ? <><span>{unit.nombre}</span>{unit.tiene_ficha_estructural ? <Link className="norm-table-subline" to={`/normativa/unidad/${unit.id}?origen=funciones`}>Abrir ficha estructural</Link> : <small className="norm-table-subline">Sin ficha estructural publicable</small>}</> : <code>{item.unidad_id}</code>}</td><td className="numeric">{formatNumber.format(item.total)}</td></tr> })}</tbody></table></div></div></details>
      </div>
    </section>
  </div>
}

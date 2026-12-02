import { ChevronDown, ChevronRight } from 'lucide-react'
import type { Relacion, Unidad } from './types'
import { getUnitPresentation, isPresentationHistorical } from './unitPresentation'
import { relationLabels } from './utils'

const ROOT_ID = 'uni_municipalidad_coronel'

interface TreeProps {
  units: Unidad[]
  dependencies: Relacion[]
  inclusions: Relacion[]
  expanded: Set<string>
  selectedId: string
  onSelect: (id: string) => void
  onToggle: (id: string) => void
}

export default function NormativeTree({ units, dependencies, inclusions, expanded, selectedId, onSelect, onToggle }: TreeProps) {
  const unitById = new Map(units.map(unit => [unit.id, unit]))
  const visible = new Set(unitById.keys())
  const activeDependencies = dependencies.filter(relation => visible.has(relation.origen_id) && visible.has(relation.destino_id))
  const activeInclusions = inclusions.filter(relation => visible.has(relation.origen_id) && visible.has(relation.destino_id))
  const childrenByParent = new Map<string, { unit: Unidad; relation: Relacion }[]>()
  for (const relation of activeDependencies) {
    const child = unitById.get(relation.origen_id)!
    if (isPresentationHistorical(child)) continue
    const children = childrenByParent.get(relation.destino_id) || []
    children.push({ unit: child, relation })
    childrenByParent.set(relation.destino_id, children)
  }
  for (const children of childrenByParent.values()) children.sort((a, b) => a.unit.nombre.localeCompare(b.unit.nombre, 'es'))
  const root = unitById.get(ROOT_ID)
  const connected = new Set([...activeDependencies, ...activeInclusions].map(relation => relation.origen_id))
  const rootDependencies = activeDependencies.filter(relation => relation.destino_id === ROOT_ID)
  const rootInclusions = activeInclusions.filter(relation => relation.destino_id === ROOT_ID)
  const historical = units.filter(unit => unit.id !== ROOT_ID && isPresentationHistorical(unit))
  const special = [
    ...rootDependencies.filter(relation => getUnitPresentation(unitById.get(relation.origen_id)!).context === 'special-administrative').map(relation => ({ unit: unitById.get(relation.origen_id)!, relation })),
    ...rootInclusions.filter(relation => relation.origen_id === 'uni_departamento_salud').map(relation => ({ unit: unitById.get(relation.origen_id)!, relation })),
  ]
  const transversal = rootInclusions.filter(relation => relation.origen_id === 'uni_emergencias_comunales').map(relation => ({ unit: unitById.get(relation.origen_id)!, relation }))
  const grouped = new Set([...special, ...transversal, ...historical.map(unit => ({ unit }))].map(item => item.unit.id))
  const structure = [
    ...rootDependencies.filter(relation => !grouped.has(relation.origen_id)).map(relation => ({ unit: unitById.get(relation.origen_id)!, relation })),
    ...units.filter(unit => unit.id !== ROOT_ID && !connected.has(unit.id) && !grouped.has(unit.id)).map(unit => ({ unit, relation: undefined })),
  ].filter((item, index, all) => all.findIndex(candidate => candidate.unit.id === item.unit.id) === index)

  function relationText(unit: Unidad, relation?: Relacion) {
    const presentation = getUnitPresentation(unit, Boolean(relation))
    if (presentation.shortLabel) return presentation.shortLabel
    if (relation) return `${relationLabels[relation.tipo] || relation.tipo.replaceAll('_', ' ')} · ${unitById.get(relation.destino_id)?.nombre || relation.destino_id}`
    if (unit.id === 'uni_alcaldia') return 'Agrupación de consulta · sin relación jurídica raíz–Alcaldía'
    return 'Agrupación visual bajo la raíz · no crea dependencia'
  }

  function renderUnit(unit: Unidad, relation?: Relacion): React.ReactNode {
    const children = childrenByParent.get(unit.id) || []
    const isExpanded = expanded.has(unit.id)
    const presentation = getUnitPresentation(unit, Boolean(relation))
    return <li key={unit.id} data-unit-id={unit.id}>
      <div className={`norm-tree-node ${presentation.context}${selectedId === unit.id ? ' selected' : ''}`}>
        {children.length > 0 ? <button className="norm-expand" aria-label={`${isExpanded ? 'Contraer' : 'Expandir'} ${unit.nombre}`} aria-expanded={isExpanded} onClick={() => onToggle(unit.id)}>{isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}</button> : <span className="norm-leaf" aria-hidden="true" />}
        <button className="norm-select" aria-pressed={selectedId === unit.id} onClick={() => onSelect(unit.id)}><strong>{unit.nombre}</strong><small>{unit.tipo || 'Tipo no individualizado'}{isPresentationHistorical(unit) ? ' · capa histórica' : ''}</small><span className="norm-tree-context">{relationText(unit, relation)}</span></button>
      </div>
      {children.length > 0 && isExpanded && <ul>{children.map(child => renderUnit(child.unit, child.relation))}</ul>}
    </li>
  }

  function renderGroup(id: string, title: string, description: string, items: { unit: Unidad; relation?: Relacion }[]) {
    if (!items.length) return null
    return <li className={`norm-tree-group norm-tree-group-${id}`} key={id}>
      <section aria-labelledby={`norm-tree-group-${id}-title`}>
        <h2 id={`norm-tree-group-${id}-title`}>{title}</h2>
        <p>{description}</p>
        <ul>{items.map(item => renderUnit(item.unit, item.relation))}</ul>
      </section>
    </li>
  }

  if (!root) return <div className="empty-state"><h3>Sin resultados en esta consulta</h3><p>Ajuste la búsqueda o el filtro de tipo para recuperar la raíz y sus rutas documentales.</p></div>
  const groupCount = [structure, special, transversal, historical].filter(group => group.length).length
  const rootExpanded = expanded.has(ROOT_ID)
  return <div className="norm-tree-sections">
    <section className="norm-tree-root-section" aria-label="Raíz municipal única y agrupaciones de consulta">
      <div><span className="overline">Raíz institucional única</span><p>Los grupos ordenan la consulta; solo las etiquetas de cada unidad describen sus relaciones documentadas.</p></div>
      <ul className="norm-tree norm-tree-root">
        <li data-unit-id={ROOT_ID}>
          <div className={`norm-tree-node root${selectedId === ROOT_ID ? ' selected' : ''}`}>
            {groupCount ? <button className="norm-expand" aria-label={`${rootExpanded ? 'Contraer' : 'Expandir'} Municipalidad de Coronel`} aria-expanded={rootExpanded} onClick={() => onToggle(ROOT_ID)}>{rootExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}</button> : <span className="norm-leaf" aria-hidden="true" />}
            <button className="norm-select" aria-pressed={selectedId === ROOT_ID} onClick={() => onSelect(ROOT_ID)}><strong>{root.nombre}</strong><small>{root.tipo || 'Ente municipal'}</small><span className="norm-tree-context">Raíz visual única · no es una unidad de línea</span></button>
          </div>
          {rootExpanded && <ul className="norm-tree-root-groups">
            {renderGroup('structure', 'Estructura documentada', 'Dependencias canónicas y agrupación expresa de Alcaldía para consulta. La agrupación raíz–Alcaldía no es una relación jurídica.', structure)}
            {renderGroup('special', 'Órganos de régimen especial', 'La dependencia administrativa del Juzgado y la inclusión documental de Salud se mantienen diferenciadas.', special)}
            {renderGroup('transversal', 'Coordinación transversal', 'Emergencias integra el universo municipal. La coordinación general no se expande a destinatarios no individualizados.', transversal)}
            {renderGroup('historical', 'Históricas y suprimidas', 'Antecedentes visibles solo al activar esta capa. Educación conserva su nota de traspaso al SLEP sin afirmar operación municipal actual.', historical.map(unit => ({ unit, relation: undefined })))}
          </ul>}
        </li>
      </ul>
    </section>
  </div>
}

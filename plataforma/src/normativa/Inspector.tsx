import { ArrowRight, X } from 'lucide-react'
import { Link } from 'react-router'
import { formatNumber, publicUrl } from './data'
import type { GraphEdgeDescriptor } from './Graph'
import type { NormativaData, Unidad, VersionDocumental } from './types'
import { StatusBadge, UnitContextNote } from './components'
import { relationLabels, verificationLabel } from './utils'

interface InspectorProps {
  unit?: Unidad
  data: NormativaData
  version: VersionDocumental
  edges?: GraphEdgeDescriptor[]
  selectedEdge?: GraphEdgeDescriptor
  onSelectEdge?: (id: string | null) => void
  onSelectUnit?: (id: string) => void
  onClose?: () => void
}

export default function UnitInspector({ unit, data, version, edges = [], selectedEdge, onSelectEdge = () => undefined, onSelectUnit = () => undefined, onClose = () => undefined }: InspectorProps) {
  if (!unit) return <aside className="norm-inspector empty"><h2>Seleccione una unidad</h2><p>La selección abre este inspector sin cambiar la expansión de la rama.</p></aside>
  const inspectedUnit = unit
  const versionData = data.estructura.versiones.find(item => item.id === version)!
  const dependencyIds = new Set(versionData.dependencia_ids)
  const inclusionIds = new Set(versionData.inclusion_ids)
  const dependencies = data.estructura.relaciones.filter(item => item.tipo === 'depende_de' && dependencyIds.has(item.id))
  const inclusions = data.estructura.relaciones.filter(item => item.tipo === 'integra_universo_municipal' && inclusionIds.has(item.id))
  const parent = dependencies.find(item => item.origen_id === unit.id)
  const inclusion = inclusions.find(item => item.origen_id === unit.id)
  const children = dependencies.filter(item => item.destino_id === unit.id)
  const functions = data.funciones.funciones.filter(item => item.unidad_id === unit.id)
  const pending = data.funciones.inventario_pendiente.por_unidad.find(item => item.unidad_id === unit.id)?.total || 0
  const documents = unit.documentos_respaldo.map(id => data.documentos.documentos.find(item => item.id === id)).filter(Boolean)
  const dispositions = unit.disposiciones_respaldo.map(id => data.documentos.disposiciones.find(item => item.id === id)).filter(Boolean)
  const unitName = (id: string) => data.estructura.unidades.find(item => item.id === id)?.nombre || id
  const structuralEdges = edges.filter(edge => ['dependency', 'authority', 'administrative', 'inclusion'].includes(edge.kind))
  const incoming = structuralEdges.filter(edge => edge.target === unit.id)
  const outgoing = structuralEdges.filter(edge => edge.source === unit.id)
  const presentedType = unit.id === 'uni_municipalidad_coronel' ? 'Ente municipal' : unit.id === 'uni_emergencias_comunales' ? 'Unidad de coordinación transversal' : unit.tipo?.replaceAll('_', ' ') || 'Otra unidad municipal documentada'

  function connectionGroup(title: string, connections: GraphEdgeDescriptor[]) {
    return <div className="norm-connection-group"><h4>{title} <span>{connections.length}</span></h4>{connections.length ? <ul>{connections.map(edge => {
      const otherId = edge.source === inspectedUnit.id ? edge.target : edge.source
      const otherName = edge.source === inspectedUnit.id ? edge.targetLabel : edge.sourceLabel
      return <li key={edge.id}><div><strong>{edge.label}</strong><span>{edge.sourceLabel} → {edge.targetLabel}</span><code>{edge.id}</code></div><div className="norm-connection-actions"><button className="button secondary" aria-label={`Seleccionar ${otherName}`} onClick={() => onSelectUnit(otherId)}>Seleccionar unidad</button><button className="button secondary" aria-pressed={selectedEdge?.id === edge.id} aria-label={`Consultar arista ${edge.id}`} onClick={() => onSelectEdge(edge.id)}>Consultar arista</button></div></li>
    })}</ul> : <p>Sin conexiones en la vista actual.</p>}</div>
  }

  const edgeDisposition = selectedEdge?.disposition
  const edgeDocument = selectedEdge?.document
  const edgeStatus = selectedEdge?.relation?.estado_verificacion || edgeDisposition?.estado_contraste || edgeDocument?.estado_verificacion
  const edgeDispositionId = selectedEdge?.relation?.disposicion_respaldo_id || edgeDisposition?.id
  const edgePage = edgeDisposition?.pagina_inicio
  const edgeDeepLink = edgeDocument ? `/normativa/documento/${edgeDocument.id}?${edgeDispositionId ? `disposicion=${edgeDispositionId}&` : ''}unidad=${unit.id}&version=${version}` : null

  return <aside className="norm-inspector" aria-label={`Ficha de ${unit.nombre}`}>
    <div className="norm-inspector-heading"><div><span className="overline">Unidad seleccionada</span><h2>{unit.nombre}</h2><p>{presentedType}</p></div><button className="norm-inspector-close" aria-label="Cerrar panel de unidad" onClick={onClose}><X size={19} /></button></div>
    <nav className="norm-inspector-primary-actions" aria-label="Accesos principales de la unidad">
      <Link className="button norm-action-functions" to={`/normativa/funciones?unidad=${unit.id}`}><span>Abrir explorador de funciones</span><ArrowRight size={17} /></Link>
      <Link className="button norm-action-unit" to={`/normativa/unidad/${unit.id}?version=${version}`}><span>Abrir ficha completa de la unidad</span><ArrowRight size={17} /></Link>
    </nav>
    <StatusBadge value="contrastado_pagina_original" />
    <UnitContextNote unit={unit} hasParent={Boolean(parent)} />
    <dl className="norm-definition-list">
      <div><dt>Versión consultada</dt><dd>{version} · {unit.versiones.includes(version) ? 'representada documentalmente' : 'solo referencia histórica'}</dd></div>
      <div><dt>Depende de</dt><dd>{parent ? <Link to={`/normativa/unidad/${parent.destino_id}?version=${version}`}>{unitName(parent.destino_id)}</Link> : 'Sin dependencia superior documentada en esta vista'}</dd></div>
      {inclusion && <div><dt>Inclusión municipal</dt><dd><Link to={`/normativa/unidad/${inclusion.destino_id}?version=${version}`}>{unitName(inclusion.destino_id)}</Link><small>No equivale a dependencia jerárquica ni administrativa.</small></dd></div>}
      {unit.id === 'uni_emergencias_comunales' && <div><dt>Coordinación</dt><dd>Con las distintas unidades comunales, en general. Sin destinatarios individualizados por la fuente.</dd></div>}
      {unit.observaciones && <div><dt>Observaciones de la unidad</dt><dd>{unit.observaciones}</dd></div>}
      <div><dt>Dependientes directos</dt><dd>{children.length ? <ul>{children.map(item => <li key={item.id}><Link to={`/normativa/unidad/${item.origen_id}?version=${version}`}>{unitName(item.origen_id)}</Link></li>)}</ul> : 'Sin dependientes directos en esta vista'}</dd></div>
    </dl>

    <section className="norm-connections"><h3>Conexiones textuales</h3><p>Las direcciones siguen la lectura visual de la representación. Puede seleccionar otra unidad o consultar el origen y destino canónicos de cada arista.</p>{connectionGroup('Entrantes', incoming)}{connectionGroup('Salientes', outgoing)}</section>

    {selectedEdge && <section className="norm-edge-inspector" aria-live="polite"><div className="norm-edge-inspector-heading"><h3>Relación seleccionada</h3><button className="text-link" onClick={() => onSelectEdge(null)}>Cerrar detalle</button></div><strong>{selectedEdge.label}</strong><dl className="norm-definition-list">
      <div><dt>Tipo técnico</dt><dd><code>{selectedEdge.relation?.tipo || `representacion_${selectedEdge.kind}`}</code><small>{relationLabels[selectedEdge.relation?.tipo || ''] || selectedEdge.label}</small></dd></div>
      {selectedEdge.presentationOnly && <div><dt>Naturaleza</dt><dd>Vínculo visual de lectura institucional; no es una relación canónica de dependencia.</dd></div>}
      <div><dt>Dirección visual</dt><dd>{selectedEdge.direction}</dd></div>
      <div><dt>Origen {selectedEdge.relation ? 'canónico' : 'visual'}</dt><dd>{selectedEdge.relation ? `${unitName(selectedEdge.relation.origen_id)} · ${selectedEdge.relation.origen_id}` : selectedEdge.sourceLabel}</dd></div>
      <div><dt>Destino {selectedEdge.relation ? 'canónico' : 'visual'}</dt><dd>{selectedEdge.relation ? `${unitName(selectedEdge.relation.destino_id)} · ${selectedEdge.relation.destino_id}` : selectedEdge.targetLabel}</dd></div>
      <div><dt>Versión</dt><dd>{selectedEdge.version} · documental, sin certificación de vigencia actual</dd></div>
      {edgeStatus && <div><dt>Contraste</dt><dd>{verificationLabel(edgeStatus)}</dd></div>}
      {edgeDispositionId && <div><dt>Disposición</dt><dd><code>{edgeDispositionId}</code></dd></div>}
      <div><dt>Página</dt><dd>{edgePage ? `${edgePage}${edgeDisposition?.pagina_fin && edgeDisposition.pagina_fin !== edgePage ? `–${edgeDisposition.pagina_fin}` : ''}` : 'No registrada o no aplicable a esta arista visual'}</dd></div>
    </dl>{selectedEdge.observations && <p className="norm-edge-observations">{selectedEdge.observations}</p>}{edgeDeepLink && <div className="norm-edge-actions"><Link className="text-link" to={edgeDeepLink}>Abrir documento y disposición <ArrowRight size={14} /></Link>{edgeDisposition?.fuente.ruta_publica && <a className="text-link" href={`${publicUrl(edgeDisposition.fuente.ruta_publica)}${edgePage ? `#page=${edgePage}` : ''}`} target="_blank" rel="noreferrer">Abrir archivo{edgePage ? ` en página ${edgePage}` : ''}</a>}</div>}</section>}

    <section><h3>Funciones y atribuciones</h3>{functions.length ? <p><strong>{formatNumber.format(functions.length)}</strong> funciones verificadas publicables.</p> : <p>Sin funciones verificadas publicables.</p>}{pending > 0 && <p className="norm-pending-note">{formatNumber.format(pending)} registros adicionales permanecen en inventario pendiente, sin texto público verificado.</p>}</section>
    <section><h3>Respaldo normativo</h3>{dispositions.length ? <ul className="norm-compact-list">{dispositions.map(disposition => disposition && <li key={disposition.id}><Link to={`/normativa/documento/${disposition.documento_id}?disposicion=${disposition.id}&unidad=${unit.id}&version=${version}`}>{disposition.etiqueta}<small>{disposition.id}{disposition.pagina_inicio ? ` · pág. ${disposition.pagina_inicio}` : ''}</small></Link></li>)}</ul> : <p>Sin disposiciones estructurales elegibles.</p>}{documents.length > 0 && <p className="norm-doc-count">{documents.length} documento(s) relacionado(s), sin duplicar identidades.</p>}</section>
  </aside>
}

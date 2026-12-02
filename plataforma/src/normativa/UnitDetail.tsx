import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Notice } from '../components/Common'
import { useNormativa } from './data'
import { DispositionCard, FunctionCard, StatusBadge, UnitContextNote } from './components'
import { formatDate, versiones } from './utils'
import { isPresentationHistorical } from './unitPresentation'
import type { VersionDocumental } from './types'

export default function UnitDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const data = useNormativa()
  const unit = data.estructura.unidades.find(item => item.id === id)
  if (!unit) return <div className="container page"><Notice title="Unidad no publicable o inexistente" tone="warning"><p>El identificador «{id}» no pertenece a la estructura pública elegible. Las referencias OCR y unidades sin relación verificada no se incorporan.</p><Link className="button secondary" to="/normativa/estructura">Volver a estructura</Link></Notice></div>
  const selectedVersion = versiones.includes(params.get('version') as VersionDocumental) ? params.get('version') as VersionDocumental : unit.versiones.at(-1) || '2025'
  const functions = data.funciones.funciones.filter(item => item.unidad_id === unit.id)
  const pending = data.funciones.inventario_pendiente.por_unidad.find(item => item.unidad_id === unit.id)?.total || 0
  const dispositions = unit.disposiciones_respaldo.map(dispId => data.documentos.disposiciones.find(item => item.id === dispId)).filter(Boolean)
  const events = data.estructura.eventos.filter(item => item.unidades_ids.includes(unit.id))
  const anomalies = data.anomalias.anomalias.filter(item => item.referencias.includes(unit.id))
  const presentationHistorical = isPresentationHistorical(unit)
  const unitName = (unitId: string) => data.estructura.unidades.find(item => item.id === unitId)?.nombre || unitId

  return <div className="container page norm-unit-page">
    <Link className="back-link" to={`/normativa/estructura?version=${selectedVersion}&unidad=${unit.id}`}><ArrowLeft size={16} />Volver a estructura con esta selección</Link>
    <header className="norm-detail-header"><div><span className="overline">Ficha de unidad · {unit.id}</span><h1>{unit.nombre}</h1><p>{unit.tipo || 'Tipo no individualizado'} · Identidad orgánica conservadora, sin personas ni cargos individuales.</p></div><StatusBadge value="contrastado_pagina_original" /></header>
    <UnitContextNote unit={unit} hasParent={data.estructura.relaciones.some(relation => relation.tipo === 'depende_de' && relation.origen_id === unit.id)} />
    <dl className="norm-detail-facts"><div><dt>Estado documental</dt><dd>{unit.estado_documental.replaceAll('_', ' ')}</dd></div><div><dt>Fecha de referencia documental</dt><dd>{formatDate(unit.fecha_referencia_documental)}</dd></div><div><dt>Inicio orgánico demostrado</dt><dd>No determinado; no se equipara a la fecha documental.</dd></div></dl>

    <section className="norm-detail-section"><h2>Versiones documentales</h2><div className="norm-version-grid">{versiones.map(version => {
      const versionData = data.estructura.versiones.find(item => item.id === version)!
      const active = unit.versiones.includes(version)
      const historical = presentationHistorical || unit.versiones_solo_historicas.includes(version)
      const deps = data.estructura.relaciones.filter(item => versionData.dependencia_ids.includes(item.id))
      const inclusion = data.estructura.relaciones.find(item => versionData.inclusion_ids.includes(item.id) && item.origen_id === unit.id)
      const parent = deps.find(item => item.origen_id === unit.id)
      const children = deps.filter(item => item.destino_id === unit.id)
      return <article key={version} className={historical || !active ? 'historical' : ''}>
        <h3>Versión documental {version}</h3>
        <p>{presentationHistorical && active ? 'Unidad histórica en la presentación; su representación canónica en esta versión se conserva como antecedente.' : active ? 'Unidad representada en esta versión.' : historical ? 'Solo como antecedente histórico/suprimido.' : 'No incorporada en esta versión.'}</p>
        {parent && <p>Depende de: <Link to={`/normativa/unidad/${parent.destino_id}?version=${version}`}>{unitName(parent.destino_id)}</Link></p>}
        {inclusion && <p>Integra el universo municipal documentado de: <Link to={`/normativa/unidad/${inclusion.destino_id}?version=${version}`}>{unitName(inclusion.destino_id)}</Link>. <strong>No es una dependencia superior.</strong></p>}
        {unit.id === 'uni_emergencias_comunales' && <p>Coordinación general con las distintas unidades comunales; la fuente no individualiza destinatarios.</p>}
        {children.length > 0 && <details><summary>{children.length} dependiente(s) directo(s)</summary><ul>{children.map(item => <li key={item.id}><Link to={`/normativa/unidad/${item.origen_id}?version=${version}`}>{unitName(item.origen_id)}</Link></li>)}</ul></details>}
        <Link className="text-link" to={`/normativa/estructura?version=${version}&unidad=${unit.id}`}>Abrir en estructura <ArrowRight size={14} /></Link>
      </article>
    })}</div></section>

    {unit.denominaciones_historicas.length > 0 && <section className="norm-detail-section"><h2>Denominaciones y trayectoria documental</h2><ul>{unit.denominaciones_historicas.map((item, index) => <li key={`${item.disposicion_id}-${index}`}><strong>{item.nombre}</strong> · {formatDate(item.fecha)} · <Link to={`/normativa/documento/${item.documento_id}?disposicion=${item.disposicion_id}`}>{item.disposicion_id}</Link><p>{item.observacion}</p></li>)}</ul></section>}
    {events.length > 0 && <section className="norm-detail-section"><h2>Eventos estructurales</h2><div className="norm-event-list">{events.map(event => <article key={event.id}><time>{formatDate(event.fecha_referencia_documental)}</time><h3>{event.tipo.replaceAll('_', ' ')}</h3><p>{event.descripcion}</p><Link to={`/normativa/documento/${event.documento_id}?disposicion=${event.disposicion_id}&unidad=${unit.id}`}>Abrir respaldo {event.disposicion_id} <ArrowRight size={14} /></Link></article>)}</div></section>}
    <section className="norm-detail-section"><div className="section-heading"><div><h2>Funciones y atribuciones verificadas</h2><p>Solo texto con contraste de página original. El inventario pendiente se informa aparte.</p></div><Link className="button secondary" to={`/normativa/funciones?unidad=${unit.id}`}>Abrir explorador</Link></div>{functions.length ? <div className="norm-function-list">{functions.map(funcion => <FunctionCard key={funcion.id} funcion={funcion} unidad={unit} documento={data.documentos.documentos.find(doc => doc.id === funcion.documento_id)!} />)}</div> : <Notice title="Sin funciones verificadas publicables"><p>Esto no significa que la unidad carezca de funciones.</p></Notice>}{pending > 0 && <p className="norm-pending-note">Inventario pendiente separado: {pending} registro(s), sin reproducir su texto como legal verificado.</p>}</section>
    <section className="norm-detail-section"><h2>Disposiciones y fuentes</h2><p>Cada respaldo enlaza al documento, la disposición, la página cuando existe, el archivo preservado y su SHA-256.</p>{dispositions.map(disposition => disposition && <DispositionCard key={disposition.id} disposition={disposition} document={data.documentos.documentos.find(doc => doc.id === disposition.documento_id)!} />)}</section>
    {anomalies.length > 0 && <section className="norm-detail-section"><h2>Vacíos o anomalías asociados</h2>{anomalies.map(anomaly => <article className="norm-anomaly" key={anomaly.id}><span className="norm-id">{anomaly.id}</span><h3>{anomaly.tipo.replaceAll('_', ' ')}</h3><p>{anomaly.descripcion}</p><strong>Impacto:</strong><p>{anomaly.impacto}</p></article>)}</section>}
  </div>
}

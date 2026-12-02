import { useMemo } from 'react'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Notice } from '../components/Common'
import { publicUrl, useNormativa } from './data'
import { StatusBadge } from './components'
import DocumentDispositions from './DocumentDispositions'
import DocumentSummary from './DocumentSummary'
import { categoryLabels, documentTitle, formatDate, verificationLabel } from './utils'
import { formatNumber } from './data'

function countValue(value: number | null, singular: string, plural: string) {
  if (value === null) return 'No desagregado'
  return `${formatNumber.format(value)} ${value === 1 ? singular : plural}`
}

export default function DocumentDetail() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const data = useNormativa()
  const document = data.documentos.documentos.find(item => item.id === id)
  const dispositions = useMemo(() => data.documentos.disposiciones.filter(item => item.documento_id === id), [data.documentos.disposiciones, id])
  const functions = useMemo(() => data.funciones.funciones.filter(item => item.documento_id === id), [data.funciones.funciones, id])
  const relations = useMemo(() => {
    const dispositionIds = new Set(dispositions.map(disposition => disposition.id))
    return data.estructura.relaciones.filter(item => item.destino_id === id || dispositionIds.has(item.disposicion_respaldo_id))
  }, [data.estructura.relaciones, dispositions, id])
  const anomalies = useMemo(() => {
    const dispositionIds = new Set(dispositions.map(disposition => disposition.id))
    return data.anomalias.anomalias.filter(item => item.referencias.includes(id || '') || item.referencias.some(ref => dispositionIds.has(ref)))
  }, [data.anomalias.anomalias, dispositions, id])
  if (!document) return <div className="container page"><Notice title="Documento inexistente" tone="warning"><p>No existe una identidad documental pública con el identificador «{id}».</p><Link className="button secondary" to="/normativa/documentos">Volver al catálogo</Link></Notice></div>

  const selectedDisposition = params.get('disposicion')
  const backUnit = params.get('unidad')
  const scope = document.categorias.includes('normativa_municipal') ? 'Municipal' : document.categorias.includes('marco_nacional_relacionado') ? 'Nacional relacionado' : 'Otro ámbito documentado'
  const coverageLabels: Record<string, string> = { completa: 'Completa', parcial: 'Parcial', no_realizada: 'No desagregado' }
  const uniqueRelations = [...new Map(relations.map(item => [item.origen_id, item])).values()]
  const description = document.descripcion_documental
  const officialUrl = document.enlaces_oficiales.find(url => url.includes('bcn.cl/leychile')) || document.enlaces_oficiales[0] || description?.fuentes.find(source => source.url)?.url
  const preservedFile = document.archivos[0]
  const additionalUrls = document.enlaces_oficiales.filter(url => url !== officialUrl)

  return <div className="container page norm-document-page">
    <Link className="back-link" to={backUnit ? `/normativa/unidad/${backUnit}` : '/normativa/documentos'}><ArrowLeft size={16} />{backUnit ? 'Volver a la unidad de origen' : 'Volver al catálogo documental'}</Link>

    <header className="norm-detail-header">
      <div><span className="overline">Ficha documental</span><h1>{documentTitle(document)}</h1><p>{document.organismo_emisor}</p></div>
      <div className="norm-detail-statuses"><StatusBadge value={document.estado_verificacion} /></div>
    </header>

    <section className="norm-document-access" aria-label="Accesos y verificación documental">
      <div className="norm-document-access-actions">
        {officialUrl && <a className="button primary" href={officialUrl} target="_blank" rel="noreferrer">Consultar fuente oficial <ExternalLink size={15} /></a>}
        {preservedFile && <a className="button secondary" href={publicUrl(preservedFile.ruta_publica)} target="_blank" rel="noreferrer">Abrir copia preservada <ExternalLink size={15} /></a>}
      </div>
      <p>Última verificación documental: {document.fecha_ultima_verificacion_documental ? <time dateTime={document.fecha_ultima_verificacion_documental}>{formatDate(document.fecha_ultima_verificacion_documental)}</time> : 'sin verificación registrada'}.</p>
    </section>

    <details className="data-disclosure norm-document-indicators">
      <summary>Ver indicadores y metadatos documentales</summary>
      <div className="disclosure-content">
        <dl className="norm-detail-facts" aria-label="Indicadores documentales">
          <div><dt>Tipo y número</dt><dd>{document.tipo}{document.numero ? ` ${document.numero}` : ''}</dd></div>
          <div><dt>Fecha de dictación</dt><dd>{formatDate(document.fecha_dictacion)}</dd></div>
          <div><dt>Fecha de promulgación</dt><dd>{formatDate(document.fecha_promulgacion)}</dd></div>
          <div><dt>Fecha de publicación</dt><dd>{formatDate(document.fecha_publicacion)}</dd></div>
          <div><dt>Fecha mixta declarada</dt><dd>{document.fecha_publicacion_o_dictacion_declarada || 'No registrada'}{document.tipo_fecha_publicacion_o_dictacion === 'indeterminado' ? ' · tipo indeterminado' : ''}</dd></div>
          {description?.version_informada && <div><dt>Versión informada por BCN</dt><dd><time dateTime={description.version_informada}>{formatDate(description.version_informada)}</time></dd></div>}
          {description?.materias_informadas.length > 0 && <div><dt>Materias informadas por la fuente</dt><dd>{description.materias_informadas.join(' · ')}</dd></div>}
          <div><dt>Ámbito</dt><dd>{scope}</dd></div>
          <div><dt>Publicación en Diario Oficial</dt><dd>{document.categorias.includes('actos_diario_oficial') ? 'Registrada' : 'No registrada'}</dd></div>
          <div><dt>Nivel de tratamiento</dt><dd>{document.nivel_tratamiento} · clasificación de procesamiento, no de importancia jurídica</dd></div>
          <div><dt>Preservación</dt><dd>{document.preservado_localmente ? 'Archivo local preservado' : 'Referencia externa'}</dd></div>
          <div><dt>Estado de contraste</dt><dd>{verificationLabel(document.estado_verificacion)}</dd></div>
          <div><dt>Cobertura de desagregación</dt><dd>{coverageLabels[document.cobertura_desagregacion.estado] || document.cobertura_desagregacion.estado.replaceAll('_', ' ')}</dd></div>
          <div><dt>Disposiciones</dt><dd>{countValue(document.conteos.disposiciones_canonicas, 'canónica', 'canónicas')} · {countValue(document.conteos.disposiciones_elegibles, 'elegible', 'elegibles')}</dd></div>
          {(functions.length > 0 || document.nivel_tratamiento !== 'C') && <div><dt>Funciones asociadas</dt><dd>{formatNumber.format(document.conteos.funciones_verificadas)} verificadas · {formatNumber.format(document.conteos.funciones_pendientes)} pendientes</dd></div>}
          {document.conteos.unidades_vinculadas > 0 && <div><dt>Unidades vinculadas</dt><dd>{formatNumber.format(document.conteos.unidades_vinculadas)}</dd></div>}
        </dl>
      </div>
    </details>

    <section className="norm-detail-section norm-document-synthesis" aria-labelledby="registro-ficha-title" data-synthesis-state={document.estado_sintesis}>
      <span className="overline">Tratamiento de la plataforma</span><h2 id="registro-ficha-title">Qué registra esta ficha</h2>
      <p className="norm-synthesis-text">{document.tratamiento_realizado}</p>
      <p><strong>Alcance de revisión:</strong> {document.alcance_revision}</p>
      <p><strong>Cobertura de desagregación:</strong> {document.cobertura_desagregacion.descripcion}</p>
      {document.estructura_interna && <details className="data-disclosure"><summary>Ver estructura interna identificada</summary><div className="disclosure-content"><dl className="norm-synthesis-structure">{Object.entries(document.estructura_interna).map(([key, value]) => <div key={key}><dt>{key.replaceAll('_', ' ')}</dt><dd>{value}</dd></div>)}</dl></div></details>}
    </section>

    <DocumentSummary description={description} documentId={document.id} />

    <section className="norm-detail-section norm-document-context" aria-labelledby="categorias-alcance-title">
      <h2 id="categorias-alcance-title">Categorías, alcance y advertencias</h2>
      <details className="data-disclosure norm-document-categories"><summary>Categorías y observaciones documentales</summary><div className="disclosure-content"><div className="norm-chips">{document.categorias.map(category => <span key={category}>{categoryLabels[category]}</span>)}</div><p><strong>Justificación del nivel {document.nivel_tratamiento}:</strong> {document.justificacion_nivel}</p><p><strong>Observaciones:</strong> {document.observaciones || 'No registradas'}</p></div></details>
      <div className="norm-document-advisories" aria-label="Advertencias documentales separadas">
        {!document.preservado_localmente && <details className="norm-document-advisory"><summary>Preservación: referencia externa no preservada</summary><p>La ficha pertenece al inventario y no ofrece descarga local, páginas ni huellas inexistentes. El acceso oficial disponible se presenta al inicio de esta ficha.</p></details>}
        {document.estado_sintesis === 'basada_en_metadatos_inventariados' && <details className="norm-document-advisory"><summary>Contraste: contenido íntegro no revisado</summary><p>La descripción temática no equivale al contraste del contenido íntegro. El estado de contraste del documento es «{verificationLabel(document.estado_verificacion)}» y no se eleva por haber incorporado esta descripción.</p></details>}
        {document.cobertura_desagregacion.estado === 'no_realizada' && <details className="norm-document-advisory"><summary>Cobertura: disposiciones no desagregadas</summary><p>La ausencia de procesamiento no equivale a cero disposiciones ni a ausencia de contenido. Los conteos no desagregados permanecen no determinados.</p></details>}
        {document.id === 'doc_reg_002_2018' && <details className="norm-document-advisory"><summary>Cobertura: copia fragmentaria</summary><p>La copia conserva únicamente las páginas 110–113 del PDF compuesto. Esta limitación material no se oculta ni se presenta como revisión integral del acto.</p></details>}
      </div>
    </section>

    <section className="norm-detail-section norm-document-provenance" aria-labelledby="archivo-procedencia-title">
      <h2 id="archivo-procedencia-title">Archivo, procedencia y acceso externo</h2>
      {document.archivos.length ? document.archivos.map(file => <details className="data-disclosure norm-file-disclosure" key={file.ruta_publica}><summary>Ver datos del archivo preservado: {file.nombre}</summary><article className="norm-file"><div><strong>{file.nombre}</strong><p>{file.paginas ? `${file.paginas} páginas` : 'Paginación no registrada'} · {file.bytes.toLocaleString('es-CL')} bytes · obtención: {formatDate(file.fecha_obtencion)}</p><p>{file.estado_verificacion}</p><code className="hash">SHA-256: {file.sha256}</code><code className="hash">Ruta de origen: {file.ruta_origen}</code></div></article></details>) : <p>No hay archivo local preservado. No se generan botones de descarga vacíos.</p>}
      {(additionalUrls.length > 0 || document.fuente_inventario_ids.length > 0) && <details className="data-disclosure"><summary>Ver identificadores técnicos y otros enlaces</summary><div className="disclosure-content"><code>{document.fuente_inventario_ids.join(' · ') || 'Sin fila de inventario asociada'}</code>{additionalUrls.length > 0 && <div className="norm-external-links"><strong>Otros enlaces oficiales registrados</strong>{additionalUrls.map(url => <a key={url} href={url} target="_blank" rel="noreferrer">Abrir enlace de origen <ExternalLink size={14} /></a>)}</div>}</div></details>}
    </section>

    {dispositions.length > 0 && <DocumentDispositions document={document} dispositions={dispositions} functions={functions} functionalUnits={data.funciones.unidades} structuralUnits={data.estructura.unidades} selectedDisposition={selectedDisposition} />}

    {(uniqueRelations.length > 0 || document.relaciones_versiones_modificaciones) && <section className="norm-detail-section"><h2>Relaciones documentales y estructurales</h2>{document.relaciones_versiones_modificaciones && <p>{document.relaciones_versiones_modificaciones}</p>}{uniqueRelations.length > 0 && <ul className="norm-related-list">{uniqueRelations.map(relation => <li key={relation.id}><Link to={`/normativa/unidad/${relation.origen_id}`}>{data.estructura.unidades.find(unit => unit.id === relation.origen_id)?.nombre || relation.origen_id}</Link><span>{relation.tipo.replaceAll('_', ' ')}</span></li>)}</ul>}</section>}

    {anomalies.length > 0 && <section className="norm-detail-section"><h2>Ausencias y anomalías asociadas</h2>{anomalies.map(anomaly => <article className="norm-anomaly" id={anomaly.id} key={anomaly.id}><span className="norm-id">{anomaly.id}</span><p>{anomaly.descripcion}</p><strong>Impacto:</strong><p>{anomaly.impacto}</p><strong>Acción pendiente:</strong><p>{anomaly.accion_pendiente}</p></article>)}</section>}

    {document.pendientes_restantes.length > 0 && <details className="data-disclosure norm-document-pending"><summary>Pendientes y límites de revisión ({document.pendientes_restantes.length})</summary><div className="disclosure-content"><ul>{document.pendientes_restantes.map(pending => <li key={pending}>{pending}</li>)}</ul></div></details>}
  </div>
}

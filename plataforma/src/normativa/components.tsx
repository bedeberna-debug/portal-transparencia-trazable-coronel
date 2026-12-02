import { ArrowRight, FileText, Link2, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import type { Disposicion, DocumentoNormativa, FuncionVerificada, Unidad, VersionDocumental } from './types'
import { formatDate, relationLabels, verificationLabel } from './utils'
import { formatNumber, publicUrl } from './data'
import { getUnitPresentation } from './unitPresentation'

export function VersionSelector({ value, onChange }: { value: VersionDocumental; onChange: (version: VersionDocumental) => void }) {
  return <label className="norm-field">Versión documental<select value={value} onChange={event => onChange(event.target.value as VersionDocumental)}><option value="2014">2014 · Reglamento 001/2014</option><option value="2018">2018 · Modificación 002/2018</option><option value="2025">2025 · Reglamento 0015/2025</option></select><small>No certifica vigencia actual</small></label>
}

export function StatusBadge({ value }: { value: string }) {
  const pending = value.includes('pendiente') || value.includes('no_verificado') || value.includes('no_contrastado')
  return <span className={`norm-status${pending ? ' pending' : ''}`}>{pending ? <FileText size={13} aria-hidden="true" /> : <ShieldCheck size={13} aria-hidden="true" />}{verificationLabel(value)}</span>
}

export function UnitContextNote({ unit, hasParent = false }: { unit: Unidad; hasParent?: boolean }) {
  const presentation = getUnitPresentation(unit, hasParent)
  if (!presentation.note) return null
  return <p className={`norm-unit-context ${presentation.context}`}>{presentation.note}</p>
}

export function TraceBlock({ disposition, document, compact = false }: { disposition: Disposicion; document: DocumentoNormativa; compact?: boolean }) {
  const file = document.archivos[0]
  const page = disposition.pagina_inicio
  return <div className={`norm-trace${compact ? ' compact' : ''}`}>
    <span><Link2 size={14} aria-hidden="true" />Trazabilidad documental</span>
    <div className="norm-trace-actions">
      <Link className="text-link" to={`/normativa/documento/${document.id}?disposicion=${disposition.id}`}>Documento y disposición <ArrowRight size={14} /></Link>
      {file && <a className="text-link" href={`${publicUrl(file.ruta_publica)}${page ? `#page=${page}` : ''}`} target="_blank" rel="noreferrer">Abrir PDF{page ? ` en página ${page}` : ''}</a>}
    </div>
    <small>{disposition.id}{page ? ` · página ${page}${disposition.pagina_fin && disposition.pagina_fin !== page ? `–${disposition.pagina_fin}` : ''}` : ' · página no registrada'}</small>
    {file ? <code className="hash">SHA-256: {file.sha256}</code> : <small>Sin archivo local preservado; no se ofrece descarga.</small>}
  </div>
}

export function DispositionCard({ disposition, document, expanded = false }: { disposition: Disposicion; document: DocumentoNormativa; expanded?: boolean }) {
  return <article className="norm-disposition" id={`disposicion-${disposition.id}`}>
    <div className="norm-disposition-head"><div><span className="norm-id">{disposition.id}</span><h3>{disposition.etiqueta}</h3></div><StatusBadge value={disposition.estado_contraste} /></div>
    {disposition.texto_original ? <div className="norm-literal"><strong>Texto literal contrastado</strong><p>{disposition.texto_original}</p></div> : <p className="norm-pending-text">El artículo OCR completo permanece fuera del texto público verificado. Solo se usan sus fragmentos estructurales contrastados.</p>}
    {disposition.resumen_tecnico && <p className="norm-summary"><strong>Resumen técnico, no transcripción:</strong> {disposition.resumen_tecnico}</p>}
    <TraceBlock disposition={disposition} document={document} />
    {!expanded && <Link className="text-link" to={`/normativa/documento/${document.id}?disposicion=${disposition.id}`}>Abrir en la ficha documental <ArrowRight size={14} /></Link>}
  </article>
}

export function FunctionCard({ funcion, unidad, documento }: { funcion: FuncionVerificada; unidad?: Unidad; documento: DocumentoNormativa }) {
  return <article className="norm-function">
    <span className="norm-id">{funcion.id} · {funcion.tipo === 'objetivo' ? 'Objetivo' : 'Función o atribución'}</span>
    <p className="norm-function-text">{funcion.texto_original}</p>
    {unidad && <div className="norm-function-links"><Link to={`/normativa/unidad/${unidad.id}`}>{unidad.nombre}</Link></div>}
    <div className="norm-function-reference" aria-label="Referencia documental secundaria">
      <span><strong>Documento</strong>{documentTitleForRow(documento)}</span>
      <span><strong>Disposición</strong>{funcion.disposicion_id}</span>
      <span><strong>Página</strong>{funcion.pagina_inicio || 'No registrada'}</span>
      <StatusBadge value={funcion.estado_verificacion} />
    </div>
    <Link className="text-link norm-open-backing" to={`/normativa/documento/${documento.id}?disposicion=${funcion.disposicion_id}`}>Abrir respaldo <ArrowRight size={14} /></Link>
    <details className="norm-function-technical"><summary>Detalles técnicos y huella</summary><div><a className="text-link" href={`${publicUrl(funcion.fuente.ruta_publica)}${funcion.pagina_inicio ? `#page=${funcion.pagina_inicio}` : ''}`} target="_blank" rel="noreferrer">Abrir archivo fuente</a><code className="hash">SHA-256: {funcion.fuente.sha256}</code></div></details>
  </article>
}

function briefDispositionLabel(disposition: Disposicion, document: DocumentoNormativa) {
  const label = disposition.etiqueta.trim()
  const escapedType = document.tipo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const documentSuffix = new RegExp(`\\s+del\\s+${escapedType}\\b`, 'i').exec(label)
  return documentSuffix?.index ? label.slice(0, documentSuffix.index) : label || 'Disposición sin denominación registrada'
}

export function FunctionListItem({ funcion, documento, disposicion, text, describedBy }: { funcion: FuncionVerificada; documento: DocumentoNormativa; disposicion: Disposicion; text: string; describedBy?: string }) {
  const dispositionLabel = briefDispositionLabel(disposicion, documento)
  const citation = `${documentTitleForRow(documento)} · ${dispositionLabel}${funcion.pagina_inicio ? ` · página ${funcion.pagina_inicio}` : ''}`
  return <article className="norm-function norm-function-list-item" data-function-id={funcion.id} aria-describedby={describedBy}>
    <p className="norm-function-text">{text}</p>
    <div className="norm-function-foot">
      <p className="norm-function-reference" aria-label="Referencia documental secundaria">{citation}</p>
      <Link className="text-link norm-open-backing" aria-label={`Abrir respaldo: ${dispositionLabel}`} to={`/normativa/documento/${documento.id}?disposicion=${funcion.disposicion_id}`}>Abrir respaldo <ArrowRight size={14} aria-hidden="true" /></Link>
    </div>
  </article>
}

export function DocumentListItem({ document }: { document: DocumentoNormativa }) {
  const scope = document.categorias.includes('normativa_municipal') ? 'municipal' : document.categorias.includes('marco_nacional_relacionado') ? 'nacional' : 'otro'
  const scopeLabel = scope === 'municipal' ? 'Municipal' : scope === 'nacional' ? 'Nacional relacionado' : 'Otro ámbito documentado'
  return <article className={`norm-document-row scope-${scope}`}>
    <div className="norm-document-main"><div className="norm-document-identifiers"><span className="norm-id">{document.id}</span><span className={`norm-document-scope ${scope}`}>{scopeLabel}</span>{document.categorias.includes('actos_diario_oficial') && <span className="norm-publication-tag">Publicado en Diario Oficial</span>}</div><h3><Link to={`/normativa/documento/${document.id}`}>{documentTitleForRow(document)}</Link></h3><p>{document.denominacion}</p></div>
    <div className="norm-document-meta"><span>{formatDate(documentDateForRow(document))}</span><StatusBadge value={document.estado_verificacion} /><span>{document.preservado_localmente ? 'Preservado localmente' : 'Solo referencia externa'}</span><span>{document.conteos.disposiciones_elegibles === null ? 'Disposiciones no desagregadas' : `${formatNumber.format(document.conteos.disposiciones_elegibles)} disposiciones elegibles`}</span></div>
    <Link className="button secondary" to={`/normativa/documento/${document.id}`}>Abrir ficha <ArrowRight size={15} /></Link>
  </article>
}
function documentTitleForRow(document: DocumentoNormativa) { return `${document.tipo}${document.numero ? ` ${document.numero}` : ''}` }
function documentDateForRow(document: DocumentoNormativa) { return document.fecha_dictacion || document.fecha_publicacion || document.fecha_publicacion_o_dictacion_declarada }
export function RelationText({ type }: { type: string }) { return <>{relationLabels[type] || type.replaceAll('_', ' ')}</> }

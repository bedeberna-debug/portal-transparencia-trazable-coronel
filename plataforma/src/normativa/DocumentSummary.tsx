import { useEffect, useId, useState } from 'react'
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react'
import type { DescripcionDocumental, FuenteResumenDocumental } from './types'
import { formatDate } from './utils'

function SourceLink({ source }: { source: FuenteResumenDocumental }) {
  return source.url
    ? <a href={source.url} target="_blank" rel="noreferrer">{source.nombre}<ExternalLink size={12} aria-hidden="true" /></a>
    : <span>{source.nombre}</span>
}

export default function DocumentSummary({ description, documentId }: { description: DescripcionDocumental; documentId: string }) {
  const [expanded, setExpanded] = useState(false)
  const summaryId = useId()
  useEffect(() => setExpanded(false), [documentId])
  const paragraphs = description.texto?.split(/\n+/).map(item => item.trim()).filter(Boolean) || []
  const isPending = description.tipo_resumen === 'pendiente'
  const typeLabel = description.tipo_resumen === 'oficial'
    ? 'Resumen procedente de fuente oficial'
    : description.tipo_resumen === 'proyecto'
      ? 'Resumen elaborado por el proyecto con base en las fuentes citadas'
      : 'Resumen pendiente por antecedentes insuficientes'

  return <section className="norm-detail-section norm-document-description" aria-labelledby="descripcion-documento-title" data-summary-type={description.tipo_resumen}>
    <span className="overline">Contenido y alcance temático</span>
    <h2 id="descripcion-documento-title">Descripción del documento</h2>
    {!isPending && description.texto && <>
      <div
        id={summaryId}
        className={`norm-description-text norm-summary-text ${expanded ? 'is-expanded' : 'is-collapsed'}`}
        data-summary-text
        data-collapsed={!expanded}
      >
        {paragraphs.map((paragraph, index) => <p key={`${documentId}-${index}`}>{paragraph}</p>)}
      </div>
      <button
        className="norm-summary-toggle"
        type="button"
        aria-expanded={expanded}
        aria-controls={summaryId}
        onClick={() => setExpanded(value => !value)}
      >
        {expanded ? <>Ver menos <ChevronUp size={16} aria-hidden="true" /></> : <>Ver más <ChevronDown size={16} aria-hidden="true" /></>}
      </button>
    </>}
    <div className="norm-summary-attribution">
      <strong>{typeLabel}</strong>
      {description.fuentes.length > 0 && <span>{isPending ? 'Fuentes consultadas: ' : 'Fuente: '}{description.fuentes.map((source, index) => <span key={`${source.nombre}-${source.url || 'local'}-${index}`}><SourceLink source={source} />{index < description.fuentes.length - 1 ? '; ' : ''}</span>)}</span>}
      <span>Consulta: <time dateTime={description.fecha_consulta}>{formatDate(description.fecha_consulta)}</time></span>
    </div>
    {isPending && <p className="norm-summary-pending">No se publica un resumen sustantivo porque las fuentes disponibles no entregaron contenido suficiente. El documento permanece registrado como pendiente de resumen, sin completar su contenido por inferencia.</p>}
    {description.observaciones_limitaciones.length > 0 && <div className="norm-summary-limitations">{description.observaciones_limitaciones.map(item => <p key={item}>{item}</p>)}</div>}
    {description.discrepancias.length > 0 && <details className="data-disclosure norm-description-discrepancies">
      <summary>Cambios y discrepancias de metadatos ({description.discrepancias.length})</summary>
      <div className="disclosure-content"><ul>{description.discrepancias.map(item => <li key={`${item.campo}-${item.valor_fuente}-${item.estado}`}><strong>{item.estado === 'resuelta' ? 'Resuelta: ' : 'Pendiente: '}</strong>{item.detalle}</li>)}</ul></div>
    </details>}
  </section>
}

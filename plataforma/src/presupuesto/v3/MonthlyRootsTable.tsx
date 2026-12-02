import { useState } from 'react'
import { AlertTriangle, ArrowDownToLine, ArrowUpRight, ChevronDown, Info } from 'lucide-react'
import type { BudgetDetail, MonthlyPoint } from './types'
import { formatClp } from './data'
import { evidenceUrl, findDetailNode, itemsOf } from './detailUtils'

type MonthDetail = BudgetDetail['monthly'][number] | undefined

export function MonthlyRootsTable({ point, detail }: { point: MonthlyPoint; detail: MonthDetail }) {
  const [expandedCode, setExpandedCode] = useState<string | null>(null)

  return <div className="table-scroll ip3-month-roots-table"><table><caption>Detalle del período seleccionado. Use el código de una raíz para mostrar los ítems que la componen.</caption><thead><tr><th scope="col">Código</th><th scope="col">Denominación oficial</th><th scope="col" className="numeric">Variación respecto del corte anterior</th><th scope="col" className="numeric">Acumulado disponible</th></tr></thead><tbody>{point.categories.map(category => {
    const root = detail?.roots.find(node => node.code === category.code)
    const items = itemsOf(root)
    const expanded = expandedCode === category.code
    const rowId = `items-${point.period}-${category.code}`
    return [
      <tr key={category.code} className={expanded ? 'expanded-root' : ''}>
        <td>{items.length ? <button type="button" className="ip3-root-expand" aria-expanded={expanded} aria-controls={rowId} aria-label={`${expanded ? 'Ocultar' : 'Ver'} ítems de ${category.code} ${category.name}`} onClick={() => setExpandedCode(expanded ? null : category.code)}><ChevronDown size={15} aria-hidden="true" />{category.code}</button> : category.code}</td>
        <th scope="row">{category.name}{category.pendingAdjustment && <span className="ip3-partial-note">Oficial · ajuste pendiente</span>}{category.negative && <span className="ip3-negative-note"><AlertTriangle size={13} aria-hidden="true" /> Disminución del acumulado</span>}</th>
        <td className={`numeric${category.negative ? ' negative-value' : ''}`}>{formatClp(category.valueClp)}</td>
        <td className="numeric">{formatClp(category.accumulatedClp)}</td>
      </tr>,
      expanded && <tr key={`${category.code}-items`} className="ip3-root-items-row"><td colSpan={4} id={rowId}><div className="ip3-month-item-groups">{root?.children.map(subtitle => {
        const subtitleItems = subtitle.level === 3 ? [subtitle] : subtitle.children.filter(item => item.level === 3)
        return <section key={subtitle.code}>
          {subtitle.level === 2 && <h4><span>Subtítulo {subtitle.code} · {subtitle.name}</span><strong>{formatClp(subtitle.valueClp)}</strong></h4>}
          <ul>{subtitleItems.map(item => <li key={item.code}><span><b>{item.code}</b>{item.name}{item.pendingAdjustment && <small>Ajuste pendiente</small>}</span><strong className={(item.valueClp ?? 0) < 0 ? 'negative-value' : ''}>{formatClp(item.valueClp)}</strong><small>Acumulado: {formatClp(item.accumulatedClp)}</small></li>)}</ul>
        </section>
      })}</div></td></tr>,
    ]
  })}</tbody><tfoot><tr><th colSpan={2}>Total del corte{point.pendingAdjustment && <span className="ip3-partial-note">Ajuste pendiente</span>}</th><td className="numeric">{formatClp(point.totalClp)}</td><td className="numeric">{formatClp(point.accumulatedClp)}</td></tr></tfoot></table></div>
}

export function MonthTraceControls({ point, detail }: { point: MonthlyPoint; detail: MonthDetail }) {
  const [documentChoice, setDocumentChoice] = useState(point.documentUrl ? 'actual' : 'anterior')
  const [locationCode, setLocationCode] = useState('')
  const current = point.documentUrl ? { id: point.documentId ?? point.period, url: point.documentUrl, sha: point.sha256 } : null
  const previous = point.previousDocumentUrl ? { id: point.previousDocumentId ?? 'Corte anterior', url: point.previousDocumentUrl, sha: point.previousSha256 } : null
  const document = documentChoice === 'anterior' ? previous : current
  const locationNode = documentChoice === 'actual' && locationCode && detail ? findDetailNode(detail.roots, locationCode) : undefined

  if (!current && !previous) return <div className="ip3-month-trace-controls"><span className="ip3-no-document"><Info size={16} aria-hidden="true" /> No hay documento propio disponible para este período.</span></div>

  return <section className="ip3-month-trace-controls" aria-label="Selectores de evidencia del período">
    <div className="ip3-month-trace-selectors">
      <label>Documento de evidencia<select aria-label="Documento de evidencia mensual" value={documentChoice} onChange={event => { setDocumentChoice(event.target.value); setLocationCode('') }}>{current && <option value="actual">Corte actual · {current.id}</option>}{previous && <option value="anterior">Corte anterior · {previous.id}</option>}</select></label>
      <label>Ubicación dentro del documento<select aria-label="Ubicación de evidencia mensual" value={locationCode} disabled={documentChoice !== 'actual' || !detail} onChange={event => setLocationCode(event.target.value)}><option value="">Documento completo</option>{detail?.roots.map(root => <optgroup key={root.code} label={`Raíz ${root.code} · ${root.name}`}><option value={root.code}>Raíz {root.code} · página {root.page ?? 'no informada'}</option>{itemsOf(root).map(item => <option key={item.code} value={item.code}>Ítem {item.code} · {item.name}</option>)}</optgroup>)}</select></label>
      {document && <><a className="button primary small" href={evidenceUrl(document.url, locationNode)} target="_blank" rel="noreferrer">Abrir evidencia <ArrowUpRight size={14} aria-hidden="true" /></a><a className="button secondary small" href={document.url} download={`${document.id}.pdf`}><ArrowDownToLine size={14} aria-hidden="true" /> Descargar</a></>}
    </div>
    <details className="ip3-trace-disclosure"><summary>Ver fuente, métrica y huellas del corte</summary><dl className="ip3-trace-grid"><div><dt>Fuente</dt><dd>{point.family} · {point.family === 'BEP' ? 'Balance de Ejecución Presupuestaria' : 'Estado Presupuestario'}</dd></div><div><dt>Período</dt><dd>{point.period}</dd></div><div><dt>Métrica</dt><dd>{point.metric}</dd></div><div><dt>Unidad</dt><dd>CLP{point.family === 'BEP' ? ' · agregado convertido desde miles de CLP' : ''}</dd></div></dl>{point.sha256 && <code className="ip3-hash">SHA-256 actual: {point.sha256}</code>}{point.previousSha256 && <code className="ip3-hash">SHA-256 anterior: {point.previousSha256}</code>}</details>
  </section>
}

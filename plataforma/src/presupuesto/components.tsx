import { useState, type ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Download, FileSearch, Info, Link2 } from 'lucide-react'
import { Link } from 'react-router'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { ChartPoint, DeltaRecord, ModificationEvent, Observation } from './types'
import { downloadCsv, formatCompact, formatValue, periodLabel, sourceInfo, stateLabel } from './utils'

export function BudgetHeading({ eyebrow, title, children, actions }: { eyebrow: string; title: string; children: ReactNode; actions?: ReactNode }) {
  return <header className="ip-heading"><div><span className="overline">{eyebrow}</span><h1>{title}</h1><div className="ip-lead">{children}</div></div>{actions && <div className="ip-heading-actions">{actions}</div>}</header>
}

export function BudgetNotice({ title, children, warning = false }: { title: string; children: ReactNode; warning?: boolean }) {
  return <div className={`ip-notice${warning ? ' warning' : ''}`} role={warning ? 'alert' : 'note'}>{warning ? <AlertTriangle aria-hidden="true" /> : <Info aria-hidden="true" />}<div><strong>{title}</strong><div>{children}</div></div></div>
}

export function StatusPill({ value }: { value: string }) {
  const warning = value.includes('sin_') || value.includes('cuarentena') || value.includes('no_computable') || value.includes('ausencia')
  return <span className={`ip-status${warning ? ' warning' : ''}`}>{warning ? <AlertTriangle size={14} aria-hidden="true" /> : <CheckCircle2 size={14} aria-hidden="true" />}{stateLabel(value)}</span>
}

export function MetricCard({ label, value, note }: { label: string; value: string; note: string }) {
  return <article className="ip-metric"><span>{label}</span><strong>{value}</strong><small>{note}</small></article>
}

export function SourceTrace({ row }: { row: Observation | DeltaRecord | ModificationEvent }) {
  const source = sourceInfo(row)
  return <details className="ip-trace"><summary><Link2 size={14} aria-hidden="true" />Ver respaldo documental</summary><div>
    <dl><div><dt>Documento</dt><dd>{source.documento}</dd></div><div><dt>Archivo</dt><dd>{source.archivo}</dd></div><div><dt>Ubicación</dt><dd>Página {source.pagina ?? 'no registrada'} · línea {source.linea ?? 'no registrada'}</dd></div><div><dt>Ruta local preservada</dt><dd>{source.ruta}</dd></div></dl>
    <code>SHA-256: {source.sha}</code>
    <Link className="text-link" to={`/informacion-presupuestaria/documentos?documento=${encodeURIComponent(source.documento)}`}>Abrir ficha documental</Link>
    <p>No se ofrece un enlace al PDF porque este artefacto no declara una ruta pública habilitada.</p>
  </div></details>
}

export function SeriesPanel({ title, unit, points, source, presentation = 'millones' }: { title: string; unit: string; points: ChartPoint[]; source: string; presentation?: 'exacto' | 'millones' }) {
  return <figure className="ip-series"><figcaption><strong>{title}</strong><span>Unidad: {unit === 'miles_de_CLP' ? 'miles de CLP' : 'CLP'} · Fuente: {source}</span></figcaption>
    {points.some(point => point.valor !== null) ? <div className="ip-chart" role="img" aria-label={`${title}. La alternativa tabular sigue al gráfico.`}><ResponsiveContainer width="100%" height="100%"><LineChart data={points} margin={{ top: 12, right: 16, bottom: 4, left: 8 }}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="periodo" tick={{ fontSize: 11 }} tickFormatter={value => String(value).slice(5)} /><YAxis tick={{ fontSize: 11 }} tickFormatter={value => formatCompact(Number(value), unit)} width={82} /><Tooltip formatter={value => formatValue(typeof value === 'number' ? value : null, unit, presentation)} labelFormatter={value => periodLabel(String(value))} /><Line type="monotone" dataKey="valor" stroke="var(--accent)" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div> : <EmptyState title="No hay una serie computable para esta selección" text="Los cortes sin dato o no computables no se convierten en cero ni se interpolan." />}
    <details className="ip-table-alternative"><summary>Ver alternativa tabular y estados de cobertura</summary><div className="table-scroll"><table><thead><tr><th>Período</th><th>Estado</th><th>Valor</th><th>Observaciones</th></tr></thead><tbody>{points.map(point => <tr key={point.periodo}><td>{periodLabel(point.periodo)}</td><td>{stateLabel(point.estado)}</td><td className="numeric">{formatValue(point.valor, unit)}</td><td className="numeric">{point.conteo}</td></tr>)}</tbody></table></div></details>
  </figure>
}

export function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="ip-empty"><FileSearch aria-hidden="true" /><strong>{title}</strong><p>{text}</p></div>
}

export function ExportButton({ filename, rows, label = 'Exportar selección CSV' }: { filename: string; rows: Record<string, unknown>[]; label?: string }) {
  const [message, setMessage] = useState('')
  const exportRows = () => {
    const ok = downloadCsv(filename, rows)
    setMessage(ok ? `${rows.length} filas exportadas con trazabilidad.` : 'No hay filas para exportar con los filtros actuales.')
  }
  return <div className="ip-export"><button type="button" className="button secondary" onClick={exportRows} disabled={!rows.length}><Download size={16} aria-hidden="true" />{label}</button><span role="status" aria-live="polite">{message}</span></div>
}

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  if (pages <= 1) return null
  return <nav className="ip-pagination" aria-label="Paginación de resultados"><button className="button secondary" onClick={() => onChange(page - 1)} disabled={page <= 1}><ChevronLeft size={16} aria-hidden="true" />Anterior</button><span>Página {page} de {pages}</span><button className="button secondary" onClick={() => onChange(page + 1)} disabled={page >= pages}>Siguiente<ChevronRight size={16} aria-hidden="true" /></button></nav>
}

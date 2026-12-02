import type { ReactNode } from 'react'
import { AlertTriangle, ArrowLeft, ArrowUpRight, CheckCircle2, ChevronDown, Download, FileText, Info, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import type { AnnualPoint, MonthlyPoint } from './types'
import { compactClp, formatClp } from './data'

export function ModuleHomeLink() {
  return <Link className="ip3-back" to="/informacion-presupuestaria"><ArrowLeft size={16} aria-hidden="true" /> Inicio de Información Presupuestaria</Link>
}

export function YearSelector({ years, value, onChange, label = 'Año de análisis', compact = false }: { years: number[]; value: number; onChange: (year: number) => void; label?: string; compact?: boolean }) {
  return <fieldset className={`ip3-year-selector${compact ? ' compact' : ''}`}><legend>{label}</legend><div>{years.map(year => <button key={year} type="button" aria-pressed={value === year} onClick={() => onChange(year)}>{year}</button>)}</div></fieldset>
}

export function AnnualEvidence({ point, compact = false }: { point: AnnualPoint; compact?: boolean }) {
  return <details className={`ip3-evidence${compact ? ' compact' : ''}`}>
    <summary><ShieldCheck size={16} aria-hidden="true" /> Ver evidencia de esta cifra</summary>
    <div>
      <dl>
        <div><dt>Fuente</dt><dd>ESP · Estado Presupuestario</dd></div>
        <div><dt>Período</dt><dd>Diciembre de {point.year} · {point.period}</dd></div>
        <div><dt>Métrica</dt><dd>{point.metric}</dd></div>
        <div><dt>Unidad</dt><dd>Pesos chilenos (CLP)</dd></div>
      </dl>
      <p className="ip3-reconcile"><CheckCircle2 size={15} aria-hidden="true" /> La suma de raíces reconcilia con el total oficial: diferencia {formatClp(point.reconciliationClp)}.</p>
      <a className="button secondary small" href={point.documentUrl} target="_blank" rel="noreferrer"><FileText size={15} aria-hidden="true" /> Abrir documento original <ArrowUpRight size={14} aria-hidden="true" /></a>
      <a className="ip3-download-link" href={point.documentUrl} download={`${point.documentId}.pdf`}><Download size={14} aria-hidden="true" /> Descargar PDF</a>
      <code>SHA-256: {point.sha256}</code>
    </div>
  </details>
}

export function MonthEvidence({ point }: { point: MonthlyPoint }) {
  return <div className="ip3-month-evidence" id="ficha-mensual">
    <div className="ip3-month-evidence-head">
      <div><span className="overline">Ficha del período seleccionado</span><h3>{point.monthLabel} de {point.year}</h3></div>
      <MonthStatus point={point} />
    </div>
    <p className={`ip3-gap-reason ${point.state !== 'disponible' ? 'warning' : ''}`}>{point.state !== 'disponible' && <AlertTriangle size={17} aria-hidden="true" />}{point.reason}</p>
    <div className="ip3-period-values">
      <div><span>Variación respecto del corte anterior</span><strong>{formatClp(point.totalClp)}</strong><small>{point.family} · {point.metric}</small></div>
      <div><span>Acumulado al corte, si está entregado</span><strong>{formatClp(point.accumulatedClp)}</strong><small>Dato separado: no reemplaza ni completa la variación. Si el agregado no lo entrega, consulte el PDF.</small></div>
    </div>
  </div>
}

export function MonthStatus({ point }: { point: MonthlyPoint }) {
  if (point.pendingAdjustment) return <span className={`ip3-status ${point.state} pending-adjustment`}><AlertTriangle size={14} aria-hidden="true" />Oficial · ajuste pendiente</span>
  const labels = {
    disponible: 'Variación disponible',
    ausencia_declarada: 'Ausencia declarada',
    cuarentena: 'Documento en cuarentena',
    sin_variacion_definitiva: 'Sin variación definitiva',
  }
  return <span className={`ip3-status ${point.state}`}>{point.state === 'disponible' ? <CheckCircle2 size={14} aria-hidden="true" /> : <AlertTriangle size={14} aria-hidden="true" />}{labels[point.state]}</span>
}

export function DataNotice({ title, children, warning = false, collapsible = false }: { title: string; children: ReactNode; warning?: boolean; collapsible?: boolean }) {
  const icon = warning ? <AlertTriangle size={20} aria-hidden="true" /> : <Info size={20} aria-hidden="true" />
  if (collapsible) return <details className={`ip3-notice ip3-notice-disclosure${warning ? ' warning' : ''}`}><summary>{icon}<strong>{title}</strong><ChevronDown size={17} aria-hidden="true" /></summary><div className="ip3-notice-body">{children}</div></details>
  return <div className={`ip3-notice${warning ? ' warning' : ''}`} role="note">{icon}<div><strong>{title}</strong><div>{children}</div></div></div>
}

export function ChartValue({ value }: { value: number | null | undefined }) {
  return <span title={formatClp(value)}>{compactClp(value)}</span>
}

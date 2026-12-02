import type { AnnualPoint, Composition, CompositionAccount, Coverage, Family, Flow, MovementRecord, MovementSet, PanoramaDetailArtifact, PanoramaSummary, PanoramaSummaryArtifact } from './types'
import { periodLabel, stateLabel } from './utils'

export function defaultPanoramaMetric(family: Family, flow: Flow) {
  if (family === 'BEP') return flow === 'gastos' ? 'obligacion_devengada_miles_clp' : 'ingresos_percibidos_miles_clp'
  return flow === 'gastos' ? 'obligacion_devengada_clp' : 'ingreso_percibido_clp'
}

export function panoramaDetailKey(metric: string, level: number) {
  return `${metric}|${level}`
}

export function findPanoramaSummary(artifact: PanoramaSummaryArtifact | null, year: number, period: string, metric: string, level: number) {
  return artifact?.resumenes.find(item => item.anio === year && item.periodo === period && item.metrica === metric && item.nivel === level) || null
}

export function compatiblePeriod(coverage: Coverage[], family: Family, flow: Flow, year: number, preferredMonth = '12') {
  const periods = coverage.filter(item => item.familia === family && item.tipo === flow && item.anio === year).map(item => item.periodo).sort()
  return periods.find(item => item === `${year}-${preferredMonth}`) || periods.find(item => item === `${year}-12`) || periods.at(-1) || `${year}-12`
}

export function hydrateComposition(detail: PanoramaDetailArtifact, composition: Composition | null): CompositionAccount[] {
  if (!composition) return []
  return composition.cuentas.map(entry => {
    const observation = detail.observaciones[entry.observacion]
    if (!observation || observation.nivel_jerarquico !== composition.nivel) throw new Error(`La composición ${composition.resumen_id} contiene una referencia de nivel incompatible.`)
    return { ...observation, ...entry, metrica: composition.metrica }
  })
}

export function safeRatio(numerator: number | null, denominator: number | null) {
  if (numerator === null || denominator === null || denominator === 0) return null
  return numerator / denominator * 100
}

export function buildAnnualPoints(artifact: PanoramaSummaryArtifact | null, years: number[], month: string, metric: string, level: number): AnnualPoint[] {
  const points = years.map(year => {
    const period = `${year}-${month}`
    const summary = findPanoramaSummary(artifact, year, period, metric, level)
    const comparable = Boolean(summary && summary.estado_corte === 'aceptado' && summary.total !== null)
    let causa: string | null = null
    if (!summary) causa = 'El corte no está incluido en la cobertura de esta selección.'
    else if (summary.estado_corte !== 'aceptado') causa = `${stateLabel(summary.estado_corte)}${summary.motivo_estado ? `: ${summary.motivo_estado.replaceAll('_', ' ')}` : ''}.`
    else if (summary.total === null) causa = 'Sin observaciones con valor para esta métrica y nivel.'
    return { anio: year, periodo: period, valor: comparable ? summary!.total : null, comparable, causa, variacion_absoluta: null, variacion_porcentual: null, resumen: summary }
  })
  return points.map((point, index) => {
    const previous = index > 0 ? points[index - 1] : null
    if (!point.comparable || !previous?.comparable || point.valor === null || previous.valor === null) return point
    const delta = point.valor - previous.valor
    return { ...point, variacion_absoluta: delta, variacion_porcentual: previous.valor === 0 ? null : delta / Math.abs(previous.valor) * 100 }
  })
}

export interface CompositionSlice {
  key: string
  label: string
  value: number
  account: CompositionAccount | null
  members: CompositionAccount[]
}

export function buildCompositionSlices(accounts: CompositionAccount[], total: number | null, maximum = 7): CompositionSlice[] {
  if (total === null || total <= 0 || accounts.some(account => account.valor < 0)) return []
  const sorted = [...accounts].sort((a, b) => b.valor - a.valor || a.codigo_cuenta_pdf.localeCompare(b.codigo_cuenta_pdf, 'es-CL', { numeric: true }))
  const main = sorted.slice(0, maximum).map(account => ({ key: account.cuenta_id, label: `${account.codigo_cuenta_pdf} · ${account.denominacion_pdf}`, value: account.valor, account, members: [account] }))
  const rest = sorted.slice(maximum)
  if (!rest.length) return main
  return [...main, { key: 'otras-cuentas', label: `Otras cuentas (${rest.length})`, value: rest.reduce((sum, account) => sum + account.valor, 0), account: null, members: rest }]
}

export function movementRows(movements: MovementSet | null): (MovementRecord & { nombre: string })[] {
  if (!movements) return []
  return [...movements.alzas, ...movements.caidas].map(row => ({ ...row, nombre: `${row.codigo_cuenta_pdf} · ${row.denominacion_pdf}` }))
}

export function movementBaseLabel(movements: MovementSet | null) {
  if (!movements) return 'Sin corte base'
  return movements.periodo_base ? periodLabel(movements.periodo_base) : movements.base_descripcion || 'No declarada'
}

export function summaryForMetric(summaries: PanoramaSummary[], year: number, period: string, metric: string, level: number) {
  return summaries.find(item => item.anio === year && item.periodo === period && item.metrica === metric && item.nivel === level) || null
}

import type { Account, Coverage, DeltaRecord, Family, Flow, ModificationEvent, Observation, Series } from './types'
import { safeRatio } from './analytics'

export type BudgetRecord = Observation | DeltaRecord

export interface RecordConfiguration {
  initial: string
  current: string
  reference: string
  execution: string
  balance: string
  secondary?: string
  ratio?: { numerator: string; denominator: string; label: string; interpretation: string }
  defaultColumns: string[]
}

export interface CompositePoint {
  periodo: string
  estado: string
  conteo: number
  [key: string]: string | number | null
}

export interface CutAccountRow {
  key: string
  codigo: string
  denominacion: string
  nivel: number
  cuenta_id: string
  values: Record<string, number | null>
  compareValues: Record<string, number | null>
  raws: Record<string, string | null>
  sources: Record<string, BudgetRecord>
  registro_ids: string[]
}

export function recordConfiguration(family: Family, flow: Flow): RecordConfiguration {
  const suffix = family === 'BEP' ? '_miles_clp' : '_clp'
  if (family === 'BEP' && flow === 'gastos') return {
    initial: `presupuesto_inicial${suffix}`, current: `presupuesto_vigente${suffix}`, reference: `presupuesto_vigente${suffix}`,
    execution: `obligacion_devengada${suffix}`, balance: `saldo_presupuestario${suffix}`,
    ratio: { numerator: `obligacion_devengada${suffix}`, denominator: `presupuesto_vigente${suffix}`, label: 'Porcentaje de ejecución', interpretation: 'Obligación devengada acumulada dividida por presupuesto vigente del mismo corte, cuenta o nivel y unidad.' },
    defaultColumns: [`obligacion_devengada${suffix}`, `deuda_exigible${suffix}`],
  }
  if (family === 'BEP') return {
    initial: `presupuesto_inicial${suffix}`, current: `presupuesto_vigente${suffix}`, reference: `presupuesto_vigente${suffix}`,
    execution: `ingresos_percibidos${suffix}`, balance: `ingresos_por_percibir${suffix}`,
    ratio: { numerator: `ingresos_percibidos${suffix}`, denominator: `presupuesto_vigente${suffix}`, label: 'Porcentaje de percepción', interpretation: 'Ingresos percibidos acumulados divididos por presupuesto vigente del mismo corte, cuenta o nivel y unidad.' },
    defaultColumns: [`ingresos_percibidos${suffix}`, `ingresos_por_percibir${suffix}`],
  }
  if (flow === 'gastos') return {
    initial: 'presupuesto_inicial_clp', current: 'presupuesto_vigente_clp', reference: 'presupuesto_vigente_mes_clp',
    execution: 'obligacion_devengada_clp', secondary: 'pago_clp', balance: 'saldo_por_pagar_clp',
    ratio: { numerator: 'pago_clp', denominator: 'obligacion_devengada_clp', label: 'Razón de pago', interpretation: 'Pago acumulado dividido por obligación devengada acumulada del mismo documento ESP, corte, cuenta o nivel y unidad. Es una razón descriptiva, no una etapa ni una relación causal.' },
    defaultColumns: ['obligacion_clp', 'obligacion_devengada_clp', 'pago_clp', 'deuda_exigible_clp'],
  }
  return {
    initial: 'presupuesto_inicial_clp', current: 'presupuesto_vigente_clp', reference: 'presupuesto_vigente_mes_clp',
    execution: 'ingreso_percibido_clp', secondary: 'ingreso_devengado_clp', balance: 'ingreso_por_percibir_clp',
    defaultColumns: ['ingreso_devengado_clp', 'ingreso_percibido_clp', 'ingreso_por_percibir_clp'],
  }
}

export function defaultChartMetrics(family: Family, flow: Flow) {
  const config = recordConfiguration(family, flow)
  return [...new Set([config.reference, config.execution, ...(config.secondary ? [config.secondary] : [])])]
}

export function columnPresets(family: Family, flow: Flow, available: string[]) {
  const suffix = family === 'BEP' ? '_miles_clp' : '_clp'
  const config = recordConfiguration(family, flow)
  const filter = (items: string[]) => items.filter(item => available.includes(item))
  const presets: Record<string, string[]> = {
    presupuesto: filter([config.initial, ...(family === 'ESP' ? ['modificacion_presupuestaria_clp'] : []), config.current, ...(family === 'ESP' ? ['presupuesto_vigente_mes_clp'] : [])]),
    ejecucion: filter(config.defaultColumns),
    saldos: filter(family === 'BEP'
      ? flow === 'gastos' ? [`saldo_presupuestario${suffix}`] : [`ingresos_por_percibir${suffix}`, `saldo_presupuestario${suffix}`]
      : flow === 'gastos' ? ['saldo_por_comprometer_clp', 'saldo_por_devengar_clp', 'saldo_por_pagar_clp'] : ['saldo_por_devengar_clp', 'ingreso_por_percibir_clp', 'saldo_por_percibir_clp']),
  }
  return presets
}

export function metricNumber(row: BudgetRecord, metric: string, series: Series) {
  if (series === 'delta') {
    const delta = row as DeltaRecord
    if (delta.metrica !== metric) return null
    return delta.delta_mensual_miles_clp ?? delta.delta_mensual_clp ?? null
  }
  const value = (row as Observation)[metric]
  return typeof value === 'number' ? value : null
}

export function metricRaw(row: BudgetRecord, metric: string, series: Series) {
  if (series === 'delta') return (row as DeltaRecord).valor_actual_raw ?? null
  const value = (row as Observation)[`${metric}_raw`]
  return typeof value === 'string' ? value : null
}

export function sumMetric(rows: BudgetRecord[], metric: string, series: Series) {
  const values = rows.map(row => metricNumber(row, metric, series)).filter((value): value is number => value !== null)
  return values.length ? values.reduce((total, value) => total + value, 0) : null
}

export function buildCompositePoints(
  periods: string[],
  observations: Observation[],
  metrics: string[],
  coverage: Coverage[],
  family: Family,
  flow: Flow,
  selectedCode: string,
  level: number,
): CompositePoint[] {
  return periods.map(period => {
    const matching = observations.filter(row => row.periodo === period && (selectedCode ? row.codigo_cuenta_pdf === selectedCode : row.nivel_jerarquico === level))
    const coverageItem = coverage.find(item => item.familia === family && item.tipo === flow && item.periodo === period)
    const point: CompositePoint = { periodo: period, estado: coverageItem?.estado_corte || 'sin_dato', conteo: matching.length }
    for (const metric of metrics) point[metric] = sumMetric(matching, metric, 'acumulado')
    return point
  })
}

export function varyingMetrics(points: CompositePoint[], metrics: string[], minimumPoints = 2) {
  return metrics.filter(metric => {
    const values = points.map(point => point[metric]).filter((value): value is number => typeof value === 'number')
    return values.length >= minimumPoints && new Set(values).size > 1
  })
}

function eventLevelMatches(row: BudgetRecord, selectedCode: string, level: number) {
  return selectedCode ? row.codigo_cuenta_pdf === selectedCode : row.nivel_jerarquico === level
}

export function buildModificationEvents(
  family: Family,
  observations: Observation[],
  deltas: DeltaRecord[],
  selectedCode: string,
  level: number,
  accounts: Account[],
): ModificationEvent[] {
  const sourceRows = family === 'BEP'
    ? deltas.filter(row => row.metrica === 'presupuesto_vigente_miles_clp' && eventLevelMatches(row, selectedCode, level) && (row.delta_mensual_miles_clp ?? null) !== null && row.delta_mensual_miles_clp !== 0)
    : observations.filter(row => eventLevelMatches(row, selectedCode, level) && typeof row.modificacion_presupuestaria_clp === 'number' && row.modificacion_presupuestaria_clp !== 0)
  const groups = new Map<string, BudgetRecord[]>()
  for (const row of sourceRows) {
    const key = `${row.periodo}|${row.codigo_cuenta_pdf}`
    groups.set(key, [...(groups.get(key) || []), row])
  }
  return [...groups.entries()].map(([key, rows]) => {
    const first = rows[0]
    const deltaRows = rows as DeltaRecord[]
    const observationRows = rows as Observation[]
    const account = accounts.find(item => item.familia === family && item.flujo === first.tipo && item.codigo === first.codigo_cuenta_pdf)
    const variation = family === 'BEP'
      ? deltaRows.reduce((sum, row) => sum + (row.delta_mensual_miles_clp || 0), 0)
      : observationRows.reduce((sum, row) => sum + Number(row.modificacion_presupuestaria_clp || 0), 0)
    const previousValues = family === 'BEP' ? deltaRows.map(row => row.valor_acumulado_previo_miles_clp).filter((value): value is number => typeof value === 'number') : []
    const newValues = family === 'BEP'
      ? deltaRows.map(row => row.valor_acumulado_actual_miles_clp).filter((value): value is number => typeof value === 'number')
      : observationRows.map(row => row.presupuesto_vigente_clp).filter((value): value is number => typeof value === 'number')
    return {
      ...first,
      evento_id: `${family}|${key}`,
      documento_id: family === 'BEP' ? (first as DeltaRecord).documento_actual_id : (first as Observation).documento_id,
      cuenta_id: account?.id || '',
      periodo: first.periodo,
      variacion: variation,
      valor_anterior: previousValues.length === rows.length ? previousValues.reduce((sum, value) => sum + value, 0) : null,
      valor_nuevo: newValues.length === rows.length ? newValues.reduce((sum, value) => sum + value, 0) : null,
      respaldo_tipo: family === 'BEP' ? 'delta_existente_presupuesto_vigente' : 'modificacion_presupuestaria_impresa',
      registro_ids: rows.map(row => (row as Observation).registro_id || (row as DeltaRecord).registro_derivado_id).join('|'),
    } as ModificationEvent
  }).sort((a, b) => a.periodo.localeCompare(b.periodo) || a.codigo_cuenta_pdf.localeCompare(b.codigo_cuenta_pdf, 'es-CL', { numeric: true }))
}

export function buildCutAccountRows(
  currentRows: BudgetRecord[],
  compareRows: BudgetRecord[],
  columns: string[],
  series: Series,
  accounts: Account[],
  family: Family,
  flow: Flow,
): CutAccountRow[] {
  const codes = [...new Set(currentRows.map(row => row.codigo_cuenta_pdf))]
  return codes.map(code => {
    const items = currentRows.filter(row => row.codigo_cuenta_pdf === code)
    const compareItems = compareRows.filter(row => row.codigo_cuenta_pdf === code)
    const first = items[0]
    const account = accounts.find(item => item.familia === family && item.flujo === flow && item.codigo === code)
    const values: Record<string, number | null> = {}
    const compareValues: Record<string, number | null> = {}
    const raws: Record<string, string | null> = {}
    const sources: Record<string, BudgetRecord> = {}
    for (const metric of columns) {
      const source = items.find(row => metricNumber(row, metric, series) !== null) || (series === 'acumulado' ? items[0] : undefined)
      const compareSource = compareItems.find(row => metricNumber(row, metric, series) !== null)
      values[metric] = source ? metricNumber(source, metric, series) : null
      compareValues[metric] = compareSource ? metricNumber(compareSource, metric, series) : null
      raws[metric] = source ? metricRaw(source, metric, series) : null
      if (source) sources[metric] = source
    }
    return {
      key: `${first.periodo}|${code}`,
      codigo: code,
      denominacion: first.denominacion_pdf,
      nivel: first.nivel_jerarquico,
      cuenta_id: account?.id || '',
      values, compareValues, raws, sources,
      registro_ids: items.map(row => (row as Observation).registro_id || (row as DeltaRecord).registro_derivado_id),
    }
  }).filter(row => columns.some(metric => row.values[metric] !== null))
    .sort((a, b) => a.codigo.localeCompare(b.codigo, 'es-CL', { numeric: true }))
}

export function ratioFor(rows: BudgetRecord[], config: RecordConfiguration) {
  if (!config.ratio) return null
  return safeRatio(sumMetric(rows, config.ratio.numerator, 'acumulado'), sumMetric(rows, config.ratio.denominator, 'acumulado'))
}

export function netBudgetVariation(rows: BudgetRecord[], config: RecordConfiguration) {
  const current = sumMetric(rows, config.current, 'acumulado')
  const initial = sumMetric(rows, config.initial, 'acumulado')
  return current === null || initial === null ? null : current - initial
}

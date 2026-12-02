import type { CompositePoint } from './records'
import { metricNumber, metricRaw, type BudgetRecord } from './records'
import type { Coverage, Profile, Series } from './types'
import { stateLabel } from './utils'

export interface ProfileDetailRow {
  periodo: string
  estado: string
  values: Record<string, number | null>
  raws: Record<string, string | null>
  sources: Record<string, BudgetRecord>
  registro_ids: string[]
}

export interface AnnualAccountComparison {
  anio: number
  periodo: string
  values: Record<string, number | null>
  comparable: Record<string, boolean>
  causes: Record<string, string | null>
}

export function profilePeriods(coverage: Coverage[], profile: Profile, year: number) {
  return coverage.filter(item => item.familia === profile.familia && item.tipo === profile.flujo && item.anio === year).sort((a, b) => a.periodo.localeCompare(b.periodo))
}

export function buildProfileDeltaPoints(profile: Profile, year: number, metrics: string[], coverage: Coverage[]): CompositePoint[] {
  return profilePeriods(coverage, profile, year).map(item => {
    const rows = profile.deltas.filter(row => row.anio === year && row.periodo === item.periodo)
    const point: CompositePoint = { periodo: item.periodo, estado: item.estado_delta_mensual, conteo: rows.length }
    for (const metric of metrics) {
      const source = rows.find(row => row.metrica === metric && metricNumber(row, metric, 'delta') !== null)
      point[metric] = source ? metricNumber(source, metric, 'delta') : null
    }
    return point
  })
}

export function buildProfileDetailRows(profile: Profile, year: number, metrics: string[], series: Series, coverage: Coverage[]): ProfileDetailRow[] {
  const records = (series === 'acumulado' ? profile.observaciones : profile.deltas) as BudgetRecord[]
  return profilePeriods(coverage, profile, year).map(item => {
    const rows = records.filter(row => row.anio === year && row.periodo === item.periodo)
    const values: Record<string, number | null> = {}
    const raws: Record<string, string | null> = {}
    const sources: Record<string, BudgetRecord> = {}
    for (const metric of metrics) {
      const source = rows.find(row => metricNumber(row, metric, series) !== null) || (series === 'acumulado' ? rows[0] : undefined)
      values[metric] = source ? metricNumber(source, metric, series) : null
      raws[metric] = source ? metricRaw(source, metric, series) : null
      if (source) sources[metric] = source
    }
    return {
      periodo: item.periodo,
      estado: series === 'acumulado' ? item.estado_corte : item.estado_delta_mensual,
      values,
      raws,
      sources,
      registro_ids: [...new Set(Object.values(sources).map(row => String(row.registro_id || row.registro_derivado_id || '')).filter(Boolean))],
    }
  })
}

export function metricNature(points: CompositePoint[], metric: string) {
  const values = points.map(point => point[metric]).filter((value): value is number => typeof value === 'number')
  if (!values.length) return 'sin_valor' as const
  if (values.length === 1) return 'valor_unico' as const
  if (new Set(values).size === 1) return 'constante' as const
  if (values.length < 3) return 'cobertura_insuficiente' as const
  return 'variable' as const
}

export function buildAnnualAccountComparison(profile: Profile, coverage: Coverage[], years: number[], month: string, metrics: string[], series: Series): AnnualAccountComparison[] {
  const records = (series === 'acumulado' ? profile.observaciones : profile.deltas) as BudgetRecord[]
  return years.map(year => {
    const period = `${year}-${month}`
    const coverageItem = coverage.find(item => item.familia === profile.familia && item.tipo === profile.flujo && item.periodo === period)
    const rows = records.filter(row => row.anio === year && row.periodo === period)
    const values: Record<string, number | null> = {}
    const comparable: Record<string, boolean> = {}
    const causes: Record<string, string | null> = {}
    for (const metric of metrics) {
      const source = rows.find(row => metricNumber(row, metric, series) !== null)
      const value = source ? metricNumber(source, metric, series) : null
      const state = series === 'acumulado' ? coverageItem?.estado_corte : coverageItem?.estado_delta_mensual
      const accepted = series === 'acumulado' ? state === 'aceptado' : state === 'computable'
      values[metric] = accepted ? value : null
      comparable[metric] = accepted && value !== null
      if (!coverageItem) causes[metric] = 'El mismo mes no está incluido en la cobertura de este año.'
      else if (!accepted) causes[metric] = `${stateLabel(state || 'sin_dato')}${coverageItem.motivo_estado ? `: ${coverageItem.motivo_estado.replaceAll('_', ' ')}` : ''}.`
      else if (value === null) causes[metric] = 'La cuenta no tiene valor para este indicador en el mismo mes y serie.'
      else causes[metric] = null
    }
    return { anio: year, periodo: period, values, comparable, causes }
  })
}

import type { Account, DeltaRecord, Flow, Observation } from './types'

const integer = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 })
export const monthNames = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export function periodLabel(period: string) {
  const [year, month] = period.split('-')
  return `${monthNames[Number(month) - 1] || month} de ${year}`
}

export function metricValue(row: Observation | DeltaRecord, metric: string, series: 'acumulado' | 'delta') {
  if (series === 'delta') {
    const delta = row as DeltaRecord
    return delta.delta_mensual_miles_clp ?? delta.delta_mensual_clp ?? null
  }
  const value = (row as Observation)[metric]
  return typeof value === 'number' ? value : null
}

export function rawValue(row: Observation | DeltaRecord, metric: string, series: 'acumulado' | 'delta') {
  if (series === 'delta') return (row as DeltaRecord).valor_actual_raw ?? null
  const value = (row as Observation)[`${metric}_raw`]
  return typeof value === 'string' ? value : null
}

export function formatValue(value: number | null | undefined, unit: string, presentation: 'exacto' | 'millones' = 'exacto') {
  if (value === null || value === undefined) return 'Sin dato'
  if (presentation === 'millones') {
    const divisor = unit === 'miles_de_CLP' ? 1000 : 1_000_000
    return `${decimal.format(value / divisor)} millones de CLP`
  }
  return `${integer.format(value)} ${unit === 'miles_de_CLP' ? 'miles de CLP' : 'CLP'}`
}

export function formatCompact(value: number | null, unit: string) {
  if (value === null) return 'Sin dato'
  const divisor = unit === 'miles_de_CLP' ? 1000 : 1_000_000
  return `${decimal.format(value / divisor)} MM$`
}

export function formatPercent(value: number | null | undefined) {
  return value === null || value === undefined || !Number.isFinite(value) ? 'No calculable' : `${decimal.format(value)} %`
}

export function sourceInfo(row: Observation | DeltaRecord | import('./types').ModificationEvent) {
  const observation = row as Observation
  const delta = row as DeltaRecord
  return {
    documento: observation.documento_id || delta.documento_actual_id,
    archivo: observation.fuente_archivo || delta.fuente_actual_archivo || delta.fuente_archivo_actual || 'No registrado',
    ruta: observation.fuente_ruta_relativa || delta.fuente_actual_ruta_relativa || delta.fuente_ruta_relativa_actual || 'No registrada',
    pagina: observation.fuente_pagina || delta.fuente_actual_pagina || delta.fuente_pagina_actual || null,
    linea: observation.fuente_linea || delta.fuente_actual_linea || delta.fuente_linea_actual || null,
    sha: observation.fuente_sha256 || delta.fuente_actual_sha256 || delta.fuente_sha256_actual || 'No registrada',
  }
}

export function accountLink(account: Pick<Account, 'id'>, params?: Record<string, string>) {
  const search = params ? `?${new URLSearchParams(params).toString()}` : ''
  return `/informacion-presupuestaria/cuentas/${account.id}${search}`
}

export function accountIdFor(family: string, flow: Flow, code: string, accounts: Account[]) {
  return accounts.find(account => account.familia === family && account.flujo === flow && account.codigo === code)?.id
}

function csvCell(value: unknown) {
  if (value === null || value === undefined) return ''
  const text = Array.isArray(value) ? value.join('|') : typeof value === 'object' ? JSON.stringify(value) : String(value)
  return `"${text.replaceAll('"', '""')}"`
}

export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return false
  const columns = [...new Set(rows.flatMap(row => Object.keys(row)))]
  const content = [columns.map(csvCell).join(','), ...rows.map(row => columns.map(column => csvCell(row[column])).join(','))].join('\r\n')
  const blob = new Blob([`\ufeff${content}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
  return true
}

export function updateParam(current: URLSearchParams, key: string, value: string) {
  const next = new URLSearchParams(current)
  if (value) next.set(key, value)
  else next.delete(key)
  return next
}

export function normalized(text: string) {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-CL')
}

export function stateLabel(value: string) {
  const labels: Record<string, string> = {
    aceptado: 'Aceptado',
    cuarentena: 'En cuarentena',
    ausencia_declarada: 'Ausencia declarada',
    sin_dato: 'Sin dato',
  }
  return labels[value] || value.replaceAll('_', ' ')
}

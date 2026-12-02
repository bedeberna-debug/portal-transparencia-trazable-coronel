import type { Account, DeltaRecord, Family, Flow, Observation, Series } from './types'
import { metricNumber, metricRaw, type BudgetRecord } from './records'
import { normalized, sourceInfo } from './utils'

export interface DirectoryFilters {
  query: string
  family: string
  flow: string
  year: string
  period: string
  series: Series
  level: string
}

export interface DirectoryEntry {
  account: Account
  contextOnly: boolean
}

export interface DirectoryGroup {
  key: string
  parent: Account | null
  entries: DirectoryEntry[]
  matchCount: number
}

export interface DirectoryAccountRow {
  account: Account
  values: Record<string, number | null>
  raws: Record<string, string | null>
  sources: Record<string, BudgetRecord>
  registro_ids: string[]
}

const accountOrder = (a: Account, b: Account) => a.familia.localeCompare(b.familia) || a.flujo.localeCompare(b.flujo) || a.codigo.localeCompare(b.codigo, 'es-CL', { numeric: true }) || a.id.localeCompare(b.id)

export function findRelatedAccount(accounts: Account[], account: Account, code: string | null) {
  if (!code) return null
  return accounts.find(item => item.familia === account.familia && item.flujo === account.flujo && item.codigo === code) || null
}

export function filterAccountUniverse(accounts: Account[], filters: DirectoryFilters) {
  const query = normalized(filters.query.trim())
  return accounts.filter(account => {
    if (filters.family !== 'todas' && account.familia !== filters.family) return false
    if (filters.flow !== 'todos' && account.flujo !== filters.flow) return false
    if (filters.year !== 'todos' && !account.anios_presente.includes(Number(filters.year))) return false
    if (filters.period !== 'todos' && filters.series === 'acumulado' && !account.periodos_presente.includes(filters.period)) return false
    if (filters.series === 'delta' && account.conteos.deltas === 0) return false
    if (filters.level !== 'todos' && String(account.nivel) !== filters.level) return false
    return !query || normalized(`${account.codigo} ${account.denominacion_pdf}`).includes(query)
  }).sort(accountOrder)
}

export function buildAccountGroups(matches: Account[], universe: Account[]): DirectoryGroup[] {
  const matchedIds = new Set(matches.map(account => account.id))
  const groups = new Map<string, { parent: Account | null; matches: Account[] }>()
  for (const account of matches) {
    const parent = findRelatedAccount(universe, account, account.codigo_padre)
    const key = parent?.id || account.id
    const group = groups.get(key) || { parent, matches: [] }
    group.matches.push(account)
    groups.set(key, group)
  }
  return [...groups.entries()].map(([key, group]) => {
    const matches = [...group.matches].sort(accountOrder)
    const entries: DirectoryEntry[] = matches.map(account => ({ account, contextOnly: false }))
    if (group.parent && !matchedIds.has(group.parent.id)) entries.unshift({ account: group.parent, contextOnly: true })
    return { key, parent: group.parent, entries, matchCount: matches.length }
  }).sort((a, b) => accountOrder(a.parent || a.entries[0].account, b.parent || b.entries[0].account))
}

export function compatibleColumns(requested: string | null, available: string[], fallback: string[]) {
  const selected = (requested || '').split(',').filter(item => available.includes(item))
  return selected.length ? [...new Set(selected)] : fallback.filter(item => available.includes(item))
}

export function normalizeDirectoryPage(value: string | null, pages: number) {
  if (value === null || value.trim() === '') return 1
  const raw = Number(value)
  if (!Number.isFinite(raw) || raw < 1) return 1
  return Math.min(Math.floor(raw), Math.max(1, pages))
}

export function buildDirectoryRows(accounts: Account[], records: BudgetRecord[], columns: string[], series: Series): DirectoryAccountRow[] {
  const byCode = new Map<string, BudgetRecord[]>()
  for (const record of records) byCode.set(record.codigo_cuenta_pdf, [...(byCode.get(record.codigo_cuenta_pdf) || []), record])
  return accounts.map(account => {
    const items = byCode.get(account.codigo) || []
    const values: Record<string, number | null> = {}
    const raws: Record<string, string | null> = {}
    const sources: Record<string, BudgetRecord> = {}
    for (const metric of columns) {
      const source = items.find(row => metricNumber(row, metric, series) !== null) || (series === 'acumulado' ? items[0] : undefined)
      values[metric] = source ? metricNumber(source, metric, series) : null
      raws[metric] = source ? metricRaw(source, metric, series) : null
      if (source) sources[metric] = source
    }
    return {
      account,
      values,
      raws,
      sources,
      registro_ids: items.map(row => (row as Observation).registro_id || (row as DeltaRecord).registro_derivado_id),
    }
  })
}

export function exportDirectoryRow(
  row: DirectoryAccountRow,
  columns: string[],
  family: Family | 'todas',
  flow: Flow | 'todos',
  year: string,
  period: string,
  series: Series,
  coverage: string,
  parentId: string,
) {
  const account = row.account
  const output: Record<string, unknown> = {
    cuenta_id: account.id,
    clave_canonica: account.clave_canonica,
    codigo_cuenta_pdf: account.codigo,
    denominacion_pdf: account.denominacion_pdf,
    familia: account.familia,
    flujo: account.flujo,
    nivel_jerarquico: account.nivel,
    unidad_monetaria: account.unidad_monetaria,
    filtro_familia: family,
    filtro_flujo: flow,
    filtro_anio: year,
    filtro_corte: period,
    serie_consultada: series,
    estado_corte: period === 'todos' ? 'no_aplica' : coverage,
    codigo_padre: account.codigo_padre || '',
    cuenta_padre_id: parentId,
    codigos_hijas: account.codigos_hijas.join('|'),
    periodo_primero: account.periodo_primero,
    periodo_ultimo: account.periodo_ultimo,
    periodos_presente: account.periodos_presente.join('|'),
    conteo_observaciones: account.conteos.observaciones,
    conteo_deltas: account.conteos.deltas,
    registro_ids: row.registro_ids.join('|'),
    documentos_cuenta: account.fuentes.map(source => source.documento_id).join('|'),
    fuentes_cuenta: JSON.stringify(account.fuentes),
    columnas_exportadas: columns.join('|'),
  }
  for (const column of columns) {
    const source = row.sources[column]
    const trace = source ? sourceInfo(source) : null
    output[column] = row.values[column]
    output[`${column}_raw`] = row.raws[column]
    output[`${column}_registro_id`] = source ? (source as Observation).registro_id || (source as DeltaRecord).registro_derivado_id : ''
    output[`${column}_documento`] = trace?.documento || ''
    output[`${column}_archivo`] = trace?.archivo || ''
    output[`${column}_pagina`] = trace?.pagina ?? ''
    output[`${column}_linea`] = trace?.linea ?? ''
    output[`${column}_sha256`] = trace?.sha || ''
  }
  return output
}

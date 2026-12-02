import { ChevronDown, ChevronRight, RotateCcw, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { compatiblePeriod } from './analytics'
import { buildAccountGroups, buildDirectoryRows, compatibleColumns, exportDirectoryRow, filterAccountUniverse, findRelatedAccount, normalizeDirectoryPage, type DirectoryGroup } from './accountDirectory'
import { BudgetHeading, BudgetNotice, EmptyState, ExportButton, Pagination, SourceTrace } from './components'
import { asDeltas, asObservations, loadPartition, useArtifact, useBudget } from './data'
import { columnPresets, recordConfiguration, type BudgetRecord } from './records'
import { ColumnSelector } from './RecordsView'
import type { Account, Family, Flow, Series } from './types'
import { accountLink, formatValue, periodLabel, updateParam } from './utils'

const pageSize = 8
const groupPreviewSize = 25

export default function Accounts() {
  const { accounts, manifest, coverage } = useBudget()
  const [params, setParams] = useSearchParams()
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [fullyExpanded, setFullyExpanded] = useState<Set<string>>(new Set())
  const [adjustment, setAdjustment] = useState('')
  const query = params.get('q') || ''
  const requestedFamily = params.get('familia') || 'todas'
  const family: Family | 'todas' = requestedFamily === 'BEP' || requestedFamily === 'ESP' ? requestedFamily : 'todas'
  const requestedFlow = params.get('flujo') || 'todos'
  const flow: Flow | 'todos' = requestedFlow === 'gastos' || requestedFlow === 'ingresos' ? requestedFlow : 'todos'
  const requestedYear = params.get('anio') || 'todos'
  const year = requestedYear === 'todos' || manifest.anios.includes(Number(requestedYear)) ? requestedYear : 'todos'
  const requestedLevel = params.get('nivel') || 'todos'
  const level = ['todos', '1', '2', '3', '4', '5'].includes(requestedLevel) ? requestedLevel : 'todos'
  const canLoadValues = family !== 'todas' && flow !== 'todos' && year !== 'todos'
  const availablePeriods = year === 'todos' ? [] : [...new Set(coverage.filter(item => item.anio === Number(year) && (family === 'todas' || item.familia === family) && (flow === 'todos' || item.tipo === flow)).map(item => item.periodo))].sort()
  const fallbackPeriod = canLoadValues ? compatiblePeriod(coverage, family, flow, Number(year)) : availablePeriods.at(-1) || `${year}-12`
  const requestedPeriod = params.get('corte') || ''
  const period = year === 'todos' ? 'todos' : availablePeriods.includes(requestedPeriod) ? requestedPeriod : fallbackPeriod
  const series: Series = params.get('serie') === 'delta' && !(family === 'ESP' && flow === 'gastos') ? 'delta' : 'acumulado'
  const metrics = canLoadValues ? manifest.metricas[family][flow] : []
  const config = canLoadValues ? recordConfiguration(family, flow) : null
  const presets = canLoadValues ? columnPresets(family, flow, metrics) : {}
  const requestedPreset = params.get('preset') || 'ejecucion'
  const preset = ['presupuesto', 'ejecucion', 'saldos', 'personalizado'].includes(requestedPreset) ? requestedPreset : 'ejecucion'
  const fallbackColumns = preset === 'personalizado' ? config?.defaultColumns || [] : presets[preset] || config?.defaultColumns || []
  const columns = canLoadValues ? compatibleColumns(params.get('columnas'), metrics, fallbackColumns) : []
  const partitionState = useArtifact(canLoadValues ? `directorio-${family}-${year}-${flow}-${series}` : null, () => loadPartition(family as Family, Number(year), flow as Flow, series))
  const records = (series === 'acumulado' ? asObservations(partitionState.data) : asDeltas(partitionState.data)) as BudgetRecord[]
  const filtered = filterAccountUniverse(accounts, { query, family, flow, year, period, series, level })
  const groups = buildAccountGroups(filtered, accounts)
  const pages = Math.max(1, Math.ceil(groups.length / pageSize))
  const currentPage = normalizeDirectoryPage(params.get('pagina'), pages)
  const visibleGroups = groups.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const directoryRows = buildDirectoryRows(filtered, records, columns, series)
  const rowMap = new Map(directoryRows.map(row => [row.account.id, row]))
  const coverageItem = coverage.find(item => item.periodo === period && (family === 'todas' || item.familia === family) && (flow === 'todos' || item.tipo === flow))
  const returnTo = `/informacion-presupuestaria/cuentas${params.size ? `?${params.toString()}` : ''}`
  const exportRows = directoryRows.map(row => exportDirectoryRow(row, columns, family, flow, year, period, series, series === 'delta' ? coverageItem?.estado_delta_mensual || 'sin_dato' : coverageItem?.estado_corte || 'sin_dato', findRelatedAccount(accounts, row.account, row.account.codigo_padre)?.id || ''))

  const setFilterParam = (key: string, value: string) => {
    const next = updateParam(params, key, value)
    next.delete('pagina')
    setParams(next)
  }
  const setDisplayParams = (updates: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next)
  }
  const changeScope = (nextFamily: Family | 'todas', nextFlow: Flow | 'todos') => {
    const next = new URLSearchParams(params)
    next.set('familia', nextFamily)
    next.set('flujo', nextFlow)
    next.delete('pagina')
    next.delete('columnas')
    next.set('preset', 'ejecucion')
    if (nextFamily === 'ESP' && nextFlow === 'gastos') next.set('serie', 'acumulado')
    if (year === 'todos') next.delete('corte')
    else if (nextFamily !== 'todas' && nextFlow !== 'todos') next.set('corte', compatiblePeriod(coverage, nextFamily, nextFlow, Number(year)))
    else next.delete('corte')
    setAdjustment('Se actualizaron el corte y las columnas para mantener solo indicadores compatibles con la familia y el flujo elegidos.')
    setParams(next)
  }
  const changeYear = (nextYear: string) => {
    const next = new URLSearchParams(params)
    next.set('anio', nextYear)
    next.delete('pagina')
    if (nextYear === 'todos') next.delete('corte')
    else if (family !== 'todas' && flow !== 'todos') next.set('corte', compatiblePeriod(coverage, family, flow, Number(nextYear)))
    else next.delete('corte')
    setParams(next)
  }
  const toggleGroup = (key: string) => setExpandedGroups(current => {
    const next = new Set(current)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    return next
  })
  const profileHref = (account: Account) => accountLink(account, {
    ...(year !== 'todos' ? { anio: String(year) } : {}),
    ...(period !== 'todos' ? { corte: period } : {}),
    metrica: columns[0] || recordConfiguration(account.familia, account.flujo).execution,
    serie: series,
    ...(columns.length ? { columnas: columns.join(',') } : {}),
    retorno: returnTo,
  })

  return <div className="container page ip-accounts-page">
    <BudgetHeading eyebrow="BEP y ESP · directorio global 2023–2025" title="Explorador de cuentas"><p>Busque en las {accounts.length.toLocaleString('es-CL')} identidades, revise su jerarquía respaldada y abra un perfil con indicadores, valores exactos y trazabilidad.</p></BudgetHeading>
    <BudgetNotice title="Índice técnico, no un catálogo nuevo"><p>La búsqueda se aplica al universo completo antes de agrupar y paginar. Las relaciones padre/hija provienen de la proyección aceptada; las cuentas sin padre se presentan en su propio nivel, sin relaciones inventadas.</p></BudgetNotice>
    <section className="ip-filters ip-account-filters" aria-label="Filtros del explorador de cuentas">
      <label className="ip-search-field">Código o denominación<div><Search size={16} aria-hidden="true" /><input autoFocus type="search" value={query} onChange={event => setFilterParam('q', event.target.value)} placeholder="Ej.: 21.01.001 o Sueldos Base" /></div></label>
      <label>Familia<select value={family} onChange={event => changeScope(event.target.value as Family | 'todas', flow)}><option value="todas">Todas</option><option value="BEP">BEP</option><option value="ESP">ESP</option></select></label>
      <label>Flujo<select value={flow} onChange={event => changeScope(family, event.target.value as Flow | 'todos')}><option value="todos">Todos</option><option value="gastos">Gastos</option><option value="ingresos">Ingresos</option></select></label>
      <label>Año de presencia<select value={year} onChange={event => changeYear(event.target.value)}><option value="todos">2023–2025</option>{manifest.anios.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
      <label>Corte<select value={period} disabled={year === 'todos'} onChange={event => setFilterParam('corte', event.target.value)}><option value="todos">Todos los cortes</option>{availablePeriods.map(item => <option key={item} value={item}>{periodLabel(item)}</option>)}</select></label>
      <label>Serie<select value={series} onChange={event => setFilterParam('serie', event.target.value)}><option value="acumulado">Acumulado</option><option value="delta" disabled={family === 'ESP' && flow === 'gastos'}>Delta existente</option></select></label>
      <label>Nivel<select value={level} onChange={event => setFilterParam('nivel', event.target.value)}><option value="todos">Todos los niveles</option>{[1, 2, 3, 4, 5].map(item => <option key={item} value={item}>Nivel {item}</option>)}</select></label>
      <button className="button ghost" type="button" onClick={() => { setAdjustment(''); setParams(new URLSearchParams()) }}><RotateCcw size={16} aria-hidden="true" />Restablecer</button>
    </section>
    {adjustment && <BudgetNotice title="Selección ajustada por compatibilidad"><p>{adjustment}</p></BudgetNotice>}
    {family === 'ESP' && flow === 'gastos' && <BudgetNotice title="Sin deltas nuevos de ESP de gastos"><p>Esta selección utiliza acumulados aceptados; no se derivan variaciones mensuales.</p></BudgetNotice>}
    {!canLoadValues && <BudgetNotice title="Directorio global sin mezclar unidades"><p>Para incorporar valores a la tabla y al CSV, seleccione una familia, un flujo y un año. El buscador, la jerarquía, los perfiles y la exportación de identidades ya comprenden todo el subconjunto filtrado.</p></BudgetNotice>}
    {partitionState.error && <BudgetNotice title="No fue posible cargar los indicadores" warning><p>{partitionState.error}</p><button className="button secondary" onClick={partitionState.retry}>Reintentar</button></BudgetNotice>}
    <div className="ip-result-toolbar"><p role="status"><strong>{filtered.length}</strong> identidades coincidentes · {groups.length} grupos completos · página {currentPage} de {pages}</p><ExportButton filename="cuentas-filtradas-trazabilidad.csv" rows={exportRows} label="Exportar cuentas filtradas" /></div>
    {canLoadValues && <ColumnSelector available={metrics} selected={columns} labels={manifest.rotulos_metricas} preset={preset} flow={flow} onPreset={nextPreset => setDisplayParams({ preset: nextPreset, columnas: (presets[nextPreset] || []).join(',') })} onChange={next => setDisplayParams({ preset: 'personalizado', columnas: next.join(',') })} />}
    <p className="ip-export-declaration">La descarga contiene las {filtered.length} identidades filtradas, no solo la página visible{columns.length ? `, los indicadores ${columns.map(column => manifest.rotulos_metricas[column] || column).join(', ')}, sus valores exactos, _raw y fuentes` : ', sus relaciones y fuentes documentales'}. {canLoadValues ? `Unidad: ${family === 'BEP' ? 'miles de CLP' : 'CLP'}; corte: ${periodLabel(period)}; serie: ${series}.` : 'No se mezclan indicadores de unidades distintas.'}</p>
    {partitionState.loading && <p role="status" className="ip-secondary-data">Cargando los indicadores del corte seleccionado…</p>}
    {!filtered.length ? <EmptyState title="Sin resultados por los filtros actuales" text="La búsqueda cubre las 1.787 identidades antes de paginar. Modifique la búsqueda o restablezca los filtros." /> : <div className="ip-search-results ip-directory-groups">{visibleGroups.map(group => <DirectoryGroupPanel key={group.key} group={group} open={expandedGroups.has(group.key)} showAll={fullyExpanded.has(group.key)} onToggle={() => toggleGroup(group.key)} onShowAll={() => setFullyExpanded(current => new Set(current).add(group.key))} columns={columns} labels={manifest.rotulos_metricas} unit={group.parent?.unidad_monetaria || group.entries[0].account.unidad_monetaria} rowMap={rowMap} profileHref={profileHref} />)}</div>}
    <Pagination page={currentPage} pages={pages} onChange={value => setParams(updateParam(params, 'pagina', String(value)))} />
  </div>
}

function DirectoryGroupPanel({ group, open, showAll, onToggle, onShowAll, columns, labels, unit, rowMap, profileHref }: { group: DirectoryGroup; open: boolean; showAll: boolean; onToggle: () => void; onShowAll: () => void; columns: string[]; labels: Record<string, string>; unit: string; rowMap: Map<string, ReturnType<typeof buildDirectoryRows>[number]>; profileHref: (account: Account) => string }) {
  const title = group.parent || group.entries[0].account
  const visibleEntries = showAll ? group.entries : group.entries.slice(0, groupPreviewSize)
  const remaining = group.entries.length - visibleEntries.length
  const regionId = `grupo-${group.key.replace(/[^a-zA-Z0-9_-]/g, '-')}`
  return <section className="ip-directory-group">
    <button type="button" className="ip-directory-group-toggle" aria-expanded={open} aria-controls={regionId} onClick={onToggle}>{open ? <ChevronDown size={18} aria-hidden="true" /> : <ChevronRight size={18} aria-hidden="true" />}<span><strong>{title.codigo} · {title.denominacion_pdf}</strong><small>{group.matchCount} {group.matchCount === 1 ? 'coincidencia' : 'coincidencias'} · {group.entries.length} filas con contexto · {title.familia} · {title.flujo}</small></span></button>
    {open && <div id={regionId} className="ip-directory-group-content"><div className="table-scroll"><table className="ip-directory-table"><thead><tr><th>Código y denominación PDF</th><th>Nivel y cobertura</th>{columns.map((column, index) => <th key={column} className={index >= 2 ? 'ip-optional-metric' : undefined}>{labels[column] || column}<small>{unit === 'miles_de_CLP' ? 'Miles de CLP' : 'CLP'}</small></th>)}<th>Detalle y perfil</th></tr></thead><tbody>{visibleEntries.map(({ account, contextOnly }) => {
      const row = contextOnly ? null : rowMap.get(account.id)
      return <tr key={account.id} className={contextOnly ? 'ip-context-row' : undefined}><td><strong>{account.codigo}</strong> · {account.denominacion_pdf}<small><code>{account.id}</code></small>{contextOnly && <span className="ip-context-label">Padre mostrado solo como contexto; no es una coincidencia adicional</span>}</td><td>Nivel {account.nivel}<small>{periodLabel(account.periodo_primero)} — {periodLabel(account.periodo_ultimo)}</small></td>{columns.map((column, index) => <td key={column} className={`numeric nowrap${index >= 2 ? ' ip-optional-metric' : ''}`}>{contextOnly ? 'Contexto' : formatValue(row?.values[column], unit)}</td>)}<td>{!contextOnly && row && columns.length > 0 && <details className="ip-row-detail"><summary>Valores y fuentes</summary><div><table><thead><tr><th>Indicador</th><th>Valor exacto</th><th>Valor `_raw`</th><th>Respaldo</th></tr></thead><tbody>{columns.map(column => <tr key={column}><td>{labels[column] || column}</td><td className="numeric nowrap">{formatValue(row.values[column], unit)}</td><td><code>{row.raws[column] ?? 'No aplica'}</code></td><td>{row.sources[column] ? <SourceTrace row={row.sources[column]} /> : 'Sin respaldo para este indicador y corte'}</td></tr>)}</tbody></table><p>IDs de registros: <code>{row.registro_ids.join(' | ') || 'Sin registros en este corte'}</code></p></div></details>}<Link className="button secondary" to={profileHref(account)}>Abrir perfil</Link></td></tr>
    })}</tbody></table></div>{remaining > 0 && <button type="button" className="button ghost ip-show-group" onClick={onShowAll}>Mostrar las {remaining} filas restantes del grupo completo</button>}</div>}
  </section>
}

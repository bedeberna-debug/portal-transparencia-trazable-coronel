import { RotateCcw, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { Loading } from '../components/Common'
import { buildAnnualPoints, compatiblePeriod } from './analytics'
import { BudgetHeading, BudgetNotice, EmptyState, ExportButton, MetricCard, Pagination, SeriesPanel, SourceTrace } from './components'
import { asDeltas, asObservations, loadPanoramaSummary, loadPartition, loadTotals, useArtifact, useBudget } from './data'
import { AnnualComparisonChart } from './PanoramaCharts'
import { CompositeSeriesPanel, DeltaRanking, ModificationRegistry } from './RecordsCharts'
import { buildCompositePoints, buildCutAccountRows, buildModificationEvents, columnPresets, defaultChartMetrics, metricNumber, netBudgetVariation, ratioFor, recordConfiguration, sumMetric, type BudgetRecord, type CutAccountRow } from './records'
import type { ChartPoint, Family, Flow, Series, TotalsPartition } from './types'
import { accountLink, formatPercent, formatValue, normalized, periodLabel, sourceInfo, stateLabel, updateParam } from './utils'

const sectionPath = (family: Family) => family === 'BEP' ? 'ejecucion' : 'estado'
const previousPeriod = (period: string) => {
  const [year, month] = period.split('-').map(Number)
  return `${month === 1 ? year - 1 : year}-${String(month === 1 ? 12 : month - 1).padStart(2, '0')}`
}
const validMetrics = (value: string | null, available: string[], fallback: string[]) => {
  const selected = (value || '').split(',').filter(item => available.includes(item))
  return selected.length ? [...new Set(selected)] : fallback.filter(item => available.includes(item))
}
const numericTotal = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export default function RecordsView({ family }: { family: Family }) {
  const { manifest, accounts, coverage } = useBudget()
  const [params, setParams] = useSearchParams()
  const requestedYear = Number(params.get('anio') || 2025)
  const year = manifest.anios.includes(requestedYear) ? requestedYear : 2025
  const flow: Flow = params.get('flujo') === 'ingresos' ? 'ingresos' : 'gastos'
  const metrics = manifest.metricas[family][flow]
  const config = recordConfiguration(family, flow)
  const requestedMetric = params.get('metrica') || ''
  const metric = metrics.includes(requestedMetric) ? requestedMetric : config.execution
  const requestedSeries = params.get('serie') === 'delta' ? 'delta' : 'acumulado'
  const series: Series = family === 'ESP' && flow === 'gastos' ? 'acumulado' : requestedSeries
  const periods = coverage.filter(item => item.familia === family && item.tipo === flow && item.anio === year).map(item => item.periodo).sort()
  const fallbackPeriod = compatiblePeriod(coverage, family, flow, year)
  const requestedPeriod = params.get('periodo') || ''
  const period = periods.includes(requestedPeriod) ? requestedPeriod : fallbackPeriod
  const requestedCompare = params.get('comparar') || ''
  const compare = periods.includes(requestedCompare) ? requestedCompare : previousPeriod(period)
  const requestedLevel = params.get('nivel') || 'todos'
  const level = ['todos', '1', '2', '3', '4', '5'].includes(requestedLevel) ? requestedLevel : 'todos'
  const chartLevel = level === 'todos' ? 1 : Number(level)
  const query = params.get('q') || ''
  const selectedCode = params.get('cuenta') || ''
  const presentation = params.get('presentacion') === 'exacto' ? 'exacto' : 'millones'
  const presets = columnPresets(family, flow, metrics)
  const requestedPreset = params.get('preset') || 'ejecucion'
  const preset = ['presupuesto', 'ejecucion', 'saldos', 'personalizado'].includes(requestedPreset) ? requestedPreset : 'ejecucion'
  const defaultColumns = preset === 'personalizado' ? config.defaultColumns.filter(item => metrics.includes(item)) : presets[preset] || config.defaultColumns
  const columns = validMetrics(params.get('columnas'), metrics, defaultColumns)
  const chartMetrics = series === 'acumulado' ? validMetrics(params.get('grafico'), metrics, defaultChartMetrics(family, flow)).filter(item => item !== config.initial) : [metric]

  const setFilterParam = (key: string, value: string) => { const next = updateParam(params, key, value); next.delete('pagina'); setParams(next) }
  const setDisplayParams = (updates: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next)
  }
  const setPageParam = (value: number) => setParams(updateParam(params, 'pagina', String(value)))
  const changeFlow = (nextFlow: Flow) => {
    const next = new URLSearchParams(params)
    next.set('flujo', nextFlow)
    next.set('metrica', recordConfiguration(family, nextFlow).execution)
    next.delete('cuenta')
    next.delete('pagina')
    next.delete('grafico')
    next.delete('columnas')
    next.set('preset', 'ejecucion')
    if (family === 'ESP' && nextFlow === 'gastos') next.set('serie', 'acumulado')
    setParams(next)
  }

  const accumState = useArtifact(`${family}-${year}-${flow}-acumulado`, () => loadPartition(family, year, flow, 'acumulado'))
  const deltasAvailable = !(family === 'ESP' && flow === 'gastos')
  const deltaState = useArtifact(deltasAvailable ? `${family}-${year}-${flow}-delta` : null, () => loadPartition(family, year, flow, 'delta'))
  const totalsState = useArtifact(family === 'ESP' && flow === 'ingresos' ? `totales-${series}` : null, () => loadTotals(series))
  const panoramaState = useArtifact(series === 'acumulado' && !selectedCode ? `panorama-${family}-${flow}` : null, () => loadPanoramaSummary(family, flow))
  const activeState = series === 'delta' ? deltaState : accumState
  const observations = asObservations(accumState.data)
  const deltas = asDeltas(deltaState.data)
  const rows = (series === 'acumulado' ? observations : deltas) as BudgetRecord[]
  const accountMap = new Map(accounts.filter(account => account.familia === family && account.flujo === flow).map(account => [account.codigo, account]))
  const selectedAccount = accountMap.get(selectedCode)
  const unit = family === 'BEP' ? 'miles_de_CLP' : 'CLP'
  const metricLabel = manifest.rotulos_metricas[metric] || metric

  const matches = (row: BudgetRecord, targetPeriod?: string, forChart = false) => {
    const code = row.codigo_cuenta_pdf
    if (targetPeriod && row.periodo !== targetPeriod) return false
    if (selectedCode && code !== selectedCode) return false
    if (!forChart && !selectedCode && level !== 'todos' && String(row.nivel_jerarquico) !== level) return false
    if (forChart && !selectedCode && row.nivel_jerarquico !== chartLevel) return false
    if (!forChart && query && !normalized(`${code} ${row.denominacion_pdf}`).includes(normalized(query))) return false
    return true
  }
  const periodRows = rows.filter(row => matches(row, period))
  const compareRows = rows.filter(row => matches(row, compare))
  const summaryRows = periodRows.filter(row => selectedCode || row.nivel_jerarquico === chartLevel)
  const summary = sumMetric(summaryRows, metric, series)
  const comparison = sumMetric(compareRows.filter(row => selectedCode || row.nivel_jerarquico === chartLevel), metric, series)
  const chartPoints: ChartPoint[] = periods.map(item => {
    const matching = rows.filter(row => matches(row, item, true))
    const coverageItem = coverage.find(entry => entry.familia === family && entry.tipo === flow && entry.periodo === item)
    return { periodo: item, valor: sumMetric(matching, metric, series), estado: series === 'delta' ? coverageItem?.estado_delta_mensual || 'sin_dato' : coverageItem?.estado_corte || 'sin_dato', conteo: matching.filter(row => metricNumber(row, metric, series) !== null).length }
  })
  const compositePoints = series === 'acumulado' ? buildCompositePoints(periods, observations, chartMetrics, coverage, family, flow, selectedCode, chartLevel) : []
  const events = buildModificationEvents(family, observations, deltas, selectedCode, chartLevel, accounts)
  const cutRows = buildCutAccountRows(periodRows, compareRows, columns, series, accounts, family, flow)
  const groupMap = new Map<string, CutAccountRow[]>()
  for (const row of cutRows) {
    const root = row.codigo.split('.')[0]
    groupMap.set(root, [...(groupMap.get(root) || []), row])
  }
  const groups = [...groupMap.entries()].sort(([a], [b]) => a.localeCompare(b, 'es-CL', { numeric: true }))
  const pages = Math.max(1, Math.ceil(groups.length / 6))
  const rawPage = Number(params.get('pagina'))
  const currentPage = !Number.isFinite(rawPage) || rawPage < 1 ? 1 : Math.min(Math.floor(rawPage), pages)
  const visibleGroups = groups.slice((currentPage - 1) * 6, currentPage * 6)
  const coverageItem = coverage.find(item => item.familia === family && item.tipo === flow && item.periodo === period)
  const exportRows = cutRows.map(row => exportAccountRow(row, columns, metric, series, family, flow, year, period, compare, unit, coverageItem?.estado_corte || 'sin_dato'))
  const annualPoints = buildAnnualPoints(panoramaState.data, manifest.anios, period.slice(5), metric, chartLevel)
  const title = family === 'BEP' ? 'Ejecución presupuestaria' : 'Estado presupuestario'
  const description = family === 'BEP' ? 'Balances de Ejecución Presupuestaria, formularios 0101/0102. Acumulados y deltas existentes se consultan por separado.' : 'Estados Presupuestarios en CLP. Ingresos y gastos son selecciones excluyentes; las métricas cambian según el flujo.'
  const annualHref = (targetYear: number) => {
    const next = new URLSearchParams(params)
    const targetPeriod = `${targetYear}-${period.slice(5)}`
    next.set('anio', String(targetYear))
    next.set('periodo', targetPeriod)
    next.set('comparar', previousPeriod(targetPeriod))
    next.set('serie', 'acumulado')
    next.set('nivel', String(chartLevel))
    next.delete('pagina')
    next.delete('cuenta')
    return `/informacion-presupuestaria/${sectionPath(family)}?${next.toString()}`
  }

  return <div className="container page ip-records-page">
    <BudgetHeading eyebrow={`${family} · 2023–2025`} title={title}><p>{description}</p></BudgetHeading>
    <section className="ip-filters" aria-label="Filtros de consulta">
      <fieldset className="ip-flow-selector"><legend>Flujo</legend><div>{(['gastos', 'ingresos'] as Flow[]).map(item => <button key={item} type="button" aria-pressed={flow === item} onClick={() => changeFlow(item)}>{item === 'gastos' ? 'Gastos' : 'Ingresos'}</button>)}</div></fieldset>
      <label>Año<select aria-label="Año" value={year} onChange={event => {
        const nextYear = Number(event.target.value)
        const nextPeriod = compatiblePeriod(coverage, family, flow, nextYear)
        const next = new URLSearchParams(params)
        next.set('anio', event.target.value)
        next.set('periodo', nextPeriod)
        next.set('comparar', previousPeriod(nextPeriod))
        next.delete('pagina')
        setParams(next)
      }}>{manifest.anios.map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Corte<select aria-label="Corte" value={period} onChange={event => setFilterParam('periodo', event.target.value)}>{periods.map(item => <option key={item} value={item}>{periodLabel(item)}</option>)}</select></label>
      <label>Comparar con<select aria-label="Comparar con" value={compare} onChange={event => setFilterParam('comparar', event.target.value)}>{periods.map(item => <option key={item} value={item}>{periodLabel(item)}</option>)}</select></label>
      <label>Métrica o versión<select aria-label="Métrica o versión" value={metric} onChange={event => setDisplayParams({ metrica: event.target.value })}>{metrics.map(item => <option key={item} value={item}>{manifest.rotulos_metricas[item] || item}</option>)}</select></label>
      <label>Serie<select aria-label="Serie" value={series} onChange={event => setFilterParam('serie', event.target.value)}><option value="acumulado">Acumulado al corte</option><option value="delta" disabled={family === 'ESP' && flow === 'gastos'}>Delta mensual existente</option></select></label>
      <label>Nivel<select aria-label="Nivel" value={level} onChange={event => setFilterParam('nivel', event.target.value)}><option value="todos">Todos los niveles en tabla; nivel 1 en series</option>{[1, 2, 3, 4, 5].map(item => <option key={item} value={item}>Nivel {item}</option>)}</select></label>
      <label>Presentación<select aria-label="Presentación" value={presentation} onChange={event => setDisplayParams({ presentacion: event.target.value })}><option value="millones">Millones de CLP (visual)</option><option value="exacto">Valor exacto en unidad original</option></select></label>
      <label className="ip-search-field">Código o denominación<div><Search size={16} aria-hidden="true" /><input type="search" value={query} onChange={event => setFilterParam('q', event.target.value)} placeholder="Ej.: 21 o Personal" /></div></label>
      <button className="button ghost" type="button" onClick={() => setParams(new URLSearchParams())}><RotateCcw size={16} aria-hidden="true" />Restablecer</button>
    </section>
    {family === 'ESP' && flow === 'gastos' && <BudgetNotice title="Variación mensual no derivada en esta versión"><p>Solo se muestran acumulados aceptados. No se calculan deltas nuevos de ESP de gastos en el generador ni en el navegador.</p></BudgetNotice>}
    {period === '2025-07' && <BudgetNotice title="Corte no acreditado" warning><p>Corte de julio de 2025 no acreditado: la publicación localizada repite el contenido de junio. Julio no aporta datos propios.</p></BudgetNotice>}
    {activeState.error && <BudgetNotice title="No fue posible cargar la partición" warning><p>{activeState.error}</p><button className="button secondary" onClick={activeState.retry}>Reintentar</button></BudgetNotice>}
    {series === 'acumulado' && deltaState.error && <BudgetNotice title="No fue posible cargar los deltas existentes" warning><p>{deltaState.error}</p><button className="button secondary" onClick={deltaState.retry}>Reintentar</button></BudgetNotice>}
    {activeState.loading && <Loading label="Cargando la partición seleccionada…" />}
    {activeState.data && <>
      <section className="ip-section" aria-labelledby="ip-summary-title"><div className="ip-section-title"><div><h2 id="ip-summary-title">{series === 'acumulado' ? 'Indicadores principales del corte' : 'Resumen compatible del corte'}</h2><p>{family} · {flow} · {periodLabel(period)} · {unit === 'miles_de_CLP' ? 'miles de CLP' : 'CLP'} · {selectedAccount ? `cuenta ${selectedAccount.codigo}` : `nivel ${chartLevel}`}.</p></div></div>
        {series === 'acumulado' ? <SummaryIndicators rows={summaryRows} config={config} labels={manifest.rotulos_metricas} unit={unit} presentation={presentation} /> : <div className="ip-metrics three"><MetricCard label={`${metricLabel} · ${periodLabel(period)}`} value={formatValue(summary, unit, presentation)} note={selectedAccount ? `Cuenta ${selectedAccount.codigo}; delta existente` : `Suma de cuentas de nivel ${chartLevel}; delta existente`} /><MetricCard label={`Comparación: ${periodLabel(compare)}`} value={formatValue(comparison, unit, presentation)} note="Misma familia, flujo, cuenta o nivel, métrica y unidad; no es un delta nuevo" /><MetricCard label="Cobertura de la selección" value={`${cutRows.length} cuentas`} note="Los valores ausentes no se transforman en cero" /></div>}
      </section>
      {series === 'acumulado' && <DescriptiveSignals rows={periodRows} config={config} summaryRows={summaryRows} unit={unit} />}
      {family === 'ESP' && flow === 'ingresos' && <D13Panel metric={metric} period={period} data={totalsState.data} series={series} onShow={() => setDisplayParams({ metrica: 'saldo_por_percibir_clp' })} />}
      <section className="ip-section" aria-labelledby="ip-series-title"><div className="ip-section-title"><div><h2 id="ip-series-title">Serie temporal {series === 'delta' ? 'de deltas existentes' : 'acumulada compuesta'}</h2><p>{selectedAccount ? `Cuenta ${selectedAccount.codigo} · ${selectedAccount.denominacion_pdf}` : `Suma de cuentas de nivel ${chartLevel}, sin mezclar jerarquías`}. La búsqueda textual y las columnas de la tabla no alteran esta serie.</p></div>{selectedAccount && <button className="button secondary" onClick={() => setFilterParam('cuenta', '')}>Quitar selección de cuenta</button>}</div>
        {series === 'acumulado' && <SeriesSelector available={metrics.filter(item => item !== config.initial)} selected={chartMetrics} labels={manifest.rotulos_metricas} onChange={next => setDisplayParams({ grafico: next.join(',') })} />}
        {series === 'acumulado' ? <CompositeSeriesPanel title={`${year} · ${flow}`} unit={unit} points={compositePoints} metrics={chartMetrics} metricLabels={manifest.rotulos_metricas} referenceMetric={config.reference} initialMetric={config.initial} areaMetrics={[config.execution, ...(config.secondary ? [config.secondary] : [])]} events={events} family={family} source={`${family}; documentos aceptados y cobertura canónica`} presentation={presentation} /> : <SeriesPanel title={`${metricLabel} · ${year} · ${flow}`} unit={unit} points={chartPoints} source={`${family}; deltas existentes y cobertura canónica`} presentation={presentation} />}
        <ModificationRegistry events={events} unit={unit} family={family} />
        {deltasAvailable && <DeltaRanking deltas={deltas} metric={metric} period={period} selectedCode={selectedCode} level={chartLevel} unit={unit} metricLabel={metricLabel} />}
      </section>
      {series === 'acumulado' && !selectedCode && panoramaState.data && <section className="ip-section" aria-labelledby="ip-annual-title"><div className="ip-section-title"><div><h2 id="ip-annual-title">Comparación interanual compatible</h2><p>Mismo mes de corte, indicador y nivel; solo cortes aceptados. Las diferencias anuales no son deltas mensuales.</p></div></div><AnnualComparisonChart points={annualPoints} unit={unit} metricLabel={metricLabel} family={family} flow={flow} detailHref={annualHref} /></section>}
      <section className="ip-section" aria-labelledby="ip-detail-title"><div className="ip-section-title"><div><h2 id="ip-detail-title">Cuentas del corte, agrupadas por jerarquía</h2><p>{groups.length} grupos de nivel superior · {cutRows.length} cuentas filtradas. Abra cada grupo y luego el detalle de una cuenta para revisar `_raw`, comparación y respaldo.</p></div><ExportButton filename={`${family.toLowerCase()}-${flow}-${period}-${series}.csv`} rows={exportRows} /></div>
        <ColumnSelector available={metrics} selected={columns} labels={manifest.rotulos_metricas} preset={preset} flow={flow} onPreset={nextPreset => setDisplayParams({ preset: nextPreset, columnas: (presets[nextPreset] || []).join(',') })} onChange={next => setDisplayParams({ preset: 'personalizado', columnas: next.join(',') })} />
        <p className="ip-export-declaration">La exportación incluye las {cutRows.length} cuentas filtradas —no solo la página visible—, las columnas elegidas, valores exactos, `_raw`, comparación y fuentes por indicador.</p>
        {!cutRows.length ? <EmptyState title={period === '2025-07' ? 'Corte no acreditado: sin datos propios' : 'No hay resultados con estos filtros'} text={period === '2025-07' ? 'La ausencia declarada no se representa como cero. Agosto no salta julio para derivar un delta.' : 'Pruebe otro código, nivel, indicador o corte. Los campos no aplicables permanecen vacíos.'} /> : <div className="ip-account-groups">{visibleGroups.map(([root, items]) => {
          const rootRow = items.find(row => row.codigo === root) || items[0]
          return <details key={root} className="ip-account-group"><summary><span><strong>{root} · {rootRow.denominacion}</strong><small>{items.length} cuentas visibles en este grupo</small></span></summary><CutAccountTable rows={items} columns={columns} labels={manifest.rotulos_metricas} unit={unit} year={year} metric={metric} series={series} coverage={coverageItem?.estado_corte || 'sin_dato'} /></details>
        })}</div>}
        <Pagination page={currentPage} pages={pages} onChange={setPageParam} />
      </section>
    </>}
  </div>
}

function SummaryIndicators({ rows, config, labels, unit, presentation }: { rows: BudgetRecord[]; config: ReturnType<typeof recordConfiguration>; labels: Record<string, string>; unit: string; presentation: 'exacto' | 'millones' }) {
  const initial = sumMetric(rows, config.initial, 'acumulado')
  const current = sumMetric(rows, config.current, 'acumulado')
  const reference = sumMetric(rows, config.reference, 'acumulado')
  const execution = sumMetric(rows, config.execution, 'acumulado')
  const secondary = config.secondary ? sumMetric(rows, config.secondary, 'acumulado') : null
  const balance = sumMetric(rows, config.balance, 'acumulado')
  const ratio = ratioFor(rows, config)
  const net = netBudgetVariation(rows, config)
  const numerator = config.ratio ? sumMetric(rows, config.ratio.numerator, 'acumulado') : null
  const denominator = config.ratio ? sumMetric(rows, config.ratio.denominator, 'acumulado') : null
  const uniqueSources = [...new Map(rows.map(row => [row.registro_id || row.registro_derivado_id, row])).values()]
  return <>
    <div className="ip-metrics ip-record-metrics">
      <MetricCard label={labels[config.initial] || config.initial} value={formatValue(initial, unit, presentation)} note="Referencia inicial; no se dibuja como una serie artificial" />
      <MetricCard label={labels[config.reference] || config.reference} value={formatValue(reference, unit, presentation)} note="Referencia escalonada en el gráfico acumulado" />
      <MetricCard label={labels[config.execution] || config.execution} value={formatValue(execution, unit, presentation)} note="Valor acumulado al corte; área superpuesta cuando varía" />
      {config.secondary && <MetricCard label={labels[config.secondary] || config.secondary} value={formatValue(secondary, unit, presentation)} note="Indicador independiente; no se suma visualmente a la ejecución" />}
      <MetricCard label={labels[config.balance] || config.balance} value={formatValue(balance, unit, presentation)} note="Saldo informado en la misma unidad y selección" />
      {config.ratio && <MetricCard label={config.ratio.label} value={formatPercent(ratio)} note={`Numerador: ${formatValue(numerator, unit)}; denominador: ${formatValue(denominator, unit)}. Denominador cero o ausente: no calculable.`} />}
      <MetricCard label="Variación neta del vigente" value={formatValue(net, unit, presentation)} note={`Vigente ${formatValue(current, unit)} − inicial ${formatValue(initial, unit)}; operandos del mismo corte y unidad`} />
    </div>
    <details className="ip-derived-evidence"><summary>Ver fórmulas, operandos y fuentes de los indicadores</summary>
      <p>{config.ratio ? `${config.ratio.interpretation} ` : ''}La variación neta es presupuesto vigente menos presupuesto inicial. Las agregaciones suman únicamente observaciones del nivel o cuenta mostrados, sin combinar familias ni flujos.</p>
      <dl><div><dt>Período</dt><dd>{rows[0]?.periodo ? periodLabel(rows[0].periodo) : 'Sin observaciones'}</dd></div><div><dt>Unidad</dt><dd>{unit === 'miles_de_CLP' ? 'miles de CLP' : 'CLP'}</dd></div><div><dt>Observaciones fuente</dt><dd>{uniqueSources.length}</dd></div></dl>
      <div className="ip-derived-sources">{uniqueSources.map(row => <SourceTrace key={row.registro_id || row.registro_derivado_id} row={row} />)}</div>
    </details>
  </>
}

function DescriptiveSignals({ rows, config, summaryRows, unit }: { rows: BudgetRecord[]; config: ReturnType<typeof recordConfiguration>; summaryRows: BudgetRecord[]; unit: string }) {
  const negative = rows.filter(row => Number(metricNumber(row, config.balance, 'acumulado')) < 0).length
  const execution = sumMetric(summaryRows, config.execution, 'acumulado')
  const reference = sumMetric(summaryRows, config.reference, 'acumulado')
  const over = execution !== null && reference !== null && execution > reference
  if (!negative && !over) return null
  return <BudgetNotice title="Señales descriptivas del corte"><p>{negative ? `${negative} observaciones presentan ${config.balance.includes('saldo') ? 'saldo' : 'ingreso por percibir'} negativo. ` : ''}{over ? `La ejecución o percepción agregada (${formatValue(execution, unit)}) supera la referencia vigente (${formatValue(reference, unit)}). ` : ''}Son señales para revisión contextual, no determinaciones de irregularidad.</p></BudgetNotice>
}

function SeriesSelector({ available, selected, labels, onChange }: { available: string[]; selected: string[]; labels: Record<string, string>; onChange: (metrics: string[]) => void }) {
  return <details className="ip-series-selector"><summary>Configurar series superpuestas</summary><fieldset><legend>Indicadores del gráfico</legend><p>La selección inicial es deliberadamente breve. Agregue o retire series sin cambiar las columnas de la tabla ni la página.</p><div>{available.map(item => <label key={item}><input type="checkbox" checked={selected.includes(item)} onChange={() => onChange(selected.includes(item) ? selected.filter(metric => metric !== item) : [...selected, item])} />{labels[item] || item}</label>)}</div></fieldset></details>
}

export function ColumnSelector({ available, selected, labels, preset, flow, onPreset, onChange }: { available: string[]; selected: string[]; labels: Record<string, string>; preset: string; flow: Flow; onPreset: (preset: string) => void; onChange: (columns: string[]) => void }) {
  return <div className="ip-column-controls">
    <fieldset className="ip-column-presets"><legend>Preset de columnas</legend><div>{[['presupuesto', 'Presupuesto'], ['ejecucion', flow === 'gastos' ? 'Ejecución' : 'Percepción'], ['saldos', 'Saldos'], ['personalizado', 'Personalizado']].map(([value, label]) => <button key={value} type="button" aria-pressed={preset === value} onClick={() => onPreset(value)}>{label}</button>)}</div></fieldset>
    <details className="ip-column-selector"><summary>Agregar o quitar indicadores</summary><fieldset><legend>Columnas seleccionadas</legend><div>{available.map(item => <label key={item}><input type="checkbox" checked={selected.includes(item)} onChange={() => onChange(selected.includes(item) ? selected.filter(column => column !== item) : [...selected, item])} />{labels[item] || item}</label>)}</div></fieldset></details>
  </div>
}

function CutAccountTable({ rows, columns, labels, unit, year, metric, series, coverage }: { rows: CutAccountRow[]; columns: string[]; labels: Record<string, string>; unit: string; year: number; metric: string; series: Series; coverage: string }) {
  return <div className="table-scroll"><table className="ip-cut-table"><thead><tr><th>Cuenta</th><th>Nivel</th><th>Cobertura</th>{columns.map(column => <th key={column}>{labels[column] || column}</th>)}<th>Detalle</th></tr></thead><tbody>{rows.map(row => {
    const account = row.cuenta_id ? { id: row.cuenta_id } : null
    return <tr key={row.key}><td>{account ? <Link to={accountLink(account, { anio: String(year), metrica: metric, serie: series })}><strong>{row.codigo}</strong> · {row.denominacion}</Link> : <span><strong>{row.codigo}</strong> · {row.denominacion}</span>}</td><td>{row.nivel}</td><td>{stateLabel(coverage)}</td>{columns.map(column => <td key={column} className="numeric nowrap">{formatValue(row.values[column], unit)}</td>)}<td><details className="ip-row-detail"><summary>Valores y fuentes</summary><div><table><thead><tr><th>Indicador</th><th>Valor exacto</th><th>Valor `_raw`</th><th>Comparación</th><th>Respaldo</th></tr></thead><tbody>{columns.map(column => <tr key={column}><td>{labels[column] || column}</td><td className="numeric nowrap">{formatValue(row.values[column], unit)}</td><td><code>{row.raws[column] ?? 'No aplica'}</code></td><td className="numeric nowrap">{formatValue(row.compareValues[column], unit)}</td><td>{row.sources[column] ? <SourceTrace row={row.sources[column]} /> : 'Sin respaldo para este indicador'}</td></tr>)}</tbody></table><p>IDs de registros: <code>{row.registro_ids.join(' | ')}</code></p></div></details></td></tr>
  })}</tbody></table></div>
}

function exportAccountRow(row: CutAccountRow, columns: string[], principalMetric: string, series: Series, family: Family, flow: Flow, year: number, period: string, compare: string, unit: string, coverage: string) {
  const primary = row.sources[principalMetric] || Object.values(row.sources)[0]
  const primarySource = primary ? sourceInfo(primary) : null
  const output: Record<string, unknown> = {
    familia: family,
    flujo: flow,
    anio: year,
    periodo: period,
    periodo_comparacion: compare,
    serie_consultada: series,
    metrica_principal: principalMetric,
    unidad_monetaria: unit,
    estado_corte: coverage,
    cuenta_id: row.cuenta_id,
    codigo_cuenta_pdf: row.codigo,
    denominacion_pdf: row.denominacion,
    nivel_jerarquico: row.nivel,
    registro_ids: row.registro_ids.join('|'),
    documento_id: primary && 'documento_id' in primary ? primary.documento_id : '',
    documento_actual_id: primary && 'documento_actual_id' in primary ? primary.documento_actual_id : '',
    fuente_actual_sha256: primarySource?.sha || '',
    columnas_exportadas: columns.join('|'),
  }
  for (const column of columns) {
    const source = row.sources[column]
    const trace = source ? sourceInfo(source) : null
    output[column] = row.values[column]
    output[`${column}_raw`] = row.raws[column]
    output[`${column}_comparacion`] = row.compareValues[column]
    output[`${column}_registro_id`] = source ? source.registro_id || source.registro_derivado_id : ''
    output[`${column}_documento`] = trace?.documento || ''
    output[`${column}_archivo`] = trace?.archivo || ''
    output[`${column}_pagina`] = trace?.pagina || ''
    output[`${column}_linea`] = trace?.linea || ''
    output[`${column}_sha256`] = trace?.sha || ''
  }
  return output
}

function D13Panel({ metric, period, data, series, onShow }: { metric: string; period: string; data: TotalsPartition | null; series: Series; onShow: () => void }) {
  if (metric !== 'saldo_por_percibir_clp') return <BudgetNotice title="Regla D-13 disponible en ingresos"><p>El total oficial y la suma del detalle del saldo por percibir se mantienen separados.</p><button className="button secondary" onClick={onShow}>Revisar saldo por percibir</button></BudgetNotice>
  const row = data?.registros.find(item => item.periodo === period)
  const deltaRows = data?.registros.filter(item => item.periodo === period && item.metrica === 'saldo_por_percibir_clp') || []
  return <section className="ip-d13" aria-labelledby="d13-title"><div><span className="overline">Decisión D-13 · ESP de ingresos · CLP</span><h2 id="d13-title">Dos totales legítimos, sin sustituirlos ni sumarlos</h2><p>{data?.nota_d13 || 'Cargando la nota metodológica D-13…'}</p></div>{series === 'acumulado' && row ? <div className="ip-metrics three"><MetricCard label="Total oficial" value={formatValue(numericTotal(row.total_saldo_por_percibir_oficial_clp), 'CLP')} note="total_saldo_por_percibir_oficial_clp" /><MetricCard label="Suma del detalle" value={formatValue(numericTotal(row.saldo_por_percibir_suma_detalle_clp), 'CLP')} note="saldo_por_percibir_suma_detalle_clp" /><MetricCard label="Diferencia oficial menos detalle" value={formatValue(numericTotal(row.diferencia_oficial_menos_detalle_clp), 'CLP')} note="Se explica por la cuenta 15; sus ceros impresos permanecen intactos" /></div> : series === 'delta' ? <div className="table-scroll"><table><thead><tr><th>Ámbito del total</th><th>Delta existente</th><th>Control</th></tr></thead><tbody>{deltaRows.map(item => <tr key={String(item.registro_derivado_id)}><td>{String(item.ambito_total)}</td><td className="numeric">{formatValue(numericTotal(item.delta_mensual_clp), 'CLP')}</td><td>{String(item.control_consistencia)}</td></tr>)}</tbody></table></div> : <p>No existe un corte D-13 acumulado para este período; no se reemplaza por cero.</p>}</section>
}

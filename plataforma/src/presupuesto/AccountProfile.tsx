import { ArrowLeft, GitBranch } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router'
import { ErrorState, Loading } from '../components/Common'
import { findRelatedAccount, compatibleColumns } from './accountDirectory'
import { compatiblePeriod } from './analytics'
import { BudgetNotice, EmptyState, ExportButton, MetricCard, SourceTrace } from './components'
import { loadProfile, loadTotals, useArtifact, useBudget } from './data'
import { buildAnnualAccountComparison, buildProfileDeltaPoints, buildProfileDetailRows, metricNature, profilePeriods, type ProfileDetailRow } from './profileAnalytics'
import { buildCompositePoints, buildModificationEvents, columnPresets, defaultChartMetrics, netBudgetVariation, ratioFor, recordConfiguration } from './records'
import { CompositeSeriesPanel, ModificationRegistry } from './RecordsCharts'
import { ColumnSelector } from './RecordsView'
import type { DeltaRecord, Profile, Series } from './types'
import { accountLink, formatPercent, formatValue, periodLabel, sourceInfo, stateLabel, updateParam } from './utils'

export default function AccountProfile() {
  const { id = '' } = useParams()
  const { accounts, coverage, manifest } = useBudget()
  const account = accounts.find(item => item.id === id)
  const profileState = useArtifact(account?.id || null, () => loadProfile(account!))
  const [params, setParams] = useSearchParams()
  const requestedReturn = params.get('retorno') || ''
  const returnTo = /^\/informacion-presupuestaria\/cuentas(?:\?|$)/.test(requestedReturn) ? requestedReturn : '/informacion-presupuestaria/cuentas'
  const setParam = (key: string, value: string) => setParams(updateParam(params, key, value))
  const setDisplayParams = (updates: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next)
  }
  if (!account) return <ErrorState message="La cuenta solicitada no existe en el índice canónico 2023–2025." />
  if (profileState.error) return <ErrorState message={profileState.error} retry={profileState.retry} />
  if (!profileState.data) return <div className="container page"><Loading label="Cargando perfil y trazabilidad de la cuenta…" /></div>
  const profile = profileState.data
  const requestedYear = Number(params.get('anio') || profile.anios_presente.at(-1) || 2025)
  const year = profile.anios_presente.includes(requestedYear) ? requestedYear : profile.anios_presente.at(-1) || 2025
  const coveragePeriods = profilePeriods(coverage, profile, year)
  const defaultPeriod = compatiblePeriod(coverage, profile.familia, profile.flujo, year)
  const requestedPeriod = params.get('corte') || ''
  const period = new RegExp(`^${year}-(0[1-9]|1[0-2])$`).test(requestedPeriod) ? requestedPeriod : defaultPeriod
  const periodOptions = coveragePeriods.map(item => item.periodo)
  if (!periodOptions.includes(period)) periodOptions.push(period)
  periodOptions.sort()
  const canUseDelta = (profile.flujo === 'ingresos' || profile.familia === 'BEP') && profile.deltas.length > 0
  const series: Series = params.get('serie') === 'delta' && canUseDelta ? 'delta' : 'acumulado'
  const config = recordConfiguration(profile.familia, profile.flujo)
  const presets = columnPresets(profile.familia, profile.flujo, profile.metricas)
  const presetParam = params.get('preset') || 'personalizado'
  const preset = ['presupuesto', 'ejecucion', 'saldos', 'personalizado'].includes(presetParam) ? presetParam : 'personalizado'
  const legacyMetric = params.get('metrica') || ''
  const initialDefaults = [...new Set([...(profile.metricas.includes(legacyMetric) ? [legacyMetric] : []), ...defaultChartMetrics(profile.familia, profile.flujo)])].filter(item => profile.metricas.includes(item)).slice(0, 3)
  const fallbackColumns = preset === 'personalizado' ? initialDefaults : presets[preset] || initialDefaults
  const columns = compatibleColumns(params.get('columnas'), profile.metricas, fallbackColumns)
  const unit = profile.unidad_monetaria
  const periods = coveragePeriods.map(item => item.periodo)
  const yearObservations = profile.observaciones.filter(row => row.anio === year)
  const yearDeltas = profile.deltas.filter(row => row.anio === year)
  const points = series === 'acumulado'
    ? buildCompositePoints(periods, yearObservations, columns, coverage, profile.familia, profile.flujo, profile.codigo, profile.nivel)
    : buildProfileDeltaPoints(profile, year, columns, coverage)
  const events = buildModificationEvents(profile.familia, yearObservations, yearDeltas, profile.codigo, profile.nivel, accounts)
  const detailRows = buildProfileDetailRows(profile, year, columns, series, coverage)
  const annualRows = buildAnnualAccountComparison(profile, coverage, manifest.anios, period.slice(5), columns, series)
  const currentRows = yearObservations.filter(row => row.periodo === period)
  const indicatorMetrics = [...new Set([...(series === 'acumulado' ? [config.initial] : []), ...columns])]
  const ratio = series === 'acumulado' ? ratioFor(currentRows, config) : null
  const net = series === 'acumulado' ? netBudgetVariation(currentRows, config) : null
  const coverageItem = coveragePeriods.find(item => item.periodo === period)
  const chartMetrics = series === 'acumulado' ? columns.filter(metric => metric !== config.initial) : columns
  const natures = chartMetrics.map(metric => metricNature(points, metric))
  const emptyTitle = natures.length > 0 && natures.every(nature => nature === 'valor_unico')
    ? 'Un solo valor: indicador sin gráfico temporal'
    : natures.length > 0 && natures.every(nature => nature === 'constante')
      ? 'Sin variación registrada en los cortes disponibles'
      : 'Cobertura insuficiente para una trayectoria'
  const exportRows = detailRows.map(row => exportProfileRow(row, profile, year, columns, series))
  const relatedLink = (code: string) => {
    const target = findRelatedAccount(accounts, profile, code)
    return target ? <Link key={target.id} to={accountLink(target, { retorno: returnTo })}>{target.codigo} · {target.denominacion_pdf}<small><code>{target.id}</code></small></Link> : null
  }
  const selectPeriod = (nextPeriod: string) => {
    setParam('corte', nextPeriod)
    window.requestAnimationFrame(() => document.getElementById('detalle-cuenta')?.scrollIntoView({ block: 'start' }))
  }

  return <div className="container page ip-profile-page">
    <Link className="back-link" to={returnTo}><ArrowLeft size={16} aria-hidden="true" />Volver al explorador conservando el contexto</Link>
    <header className="ip-profile-header"><div><span className="overline">{profile.familia} · {profile.flujo} · {profile.codigo}</span><h1>{profile.denominacion_pdf}</h1><p>ID estable: <code>{profile.id}</code><br />Clave canónica: <code>{profile.clave_canonica}</code></p></div></header>
    <section className="ip-profile-facts" aria-label="Identidad y cobertura de la cuenta"><dl><div><dt>Nivel</dt><dd>{profile.nivel} · {profile.nivel_origen.replaceAll('_', ' ')}</dd></div><div><dt>Unidad original</dt><dd>{unit === 'miles_de_CLP' ? 'Miles de CLP' : 'CLP'}</dd></div><div><dt>Presencia documental</dt><dd>{periodLabel(profile.periodo_primero)} — {periodLabel(profile.periodo_ultimo)}</dd></div><div><dt>Observaciones</dt><dd>{profile.conteos.observaciones} acumulados · {profile.conteos.deltas} deltas existentes</dd></div></dl><p className="ip-profile-availability">Años: {profile.anios_presente.join(', ')} · {profile.periodos_presente.length} cortes con presencia · {profile.metricas.length} indicadores disponibles. Las variantes de denominación no fusionan identidades.</p></section>
    <section className="ip-section"><div className="ip-section-title"><div><h2>Seguimiento temporal</h2><p>La selección inicial contiene dos o tres series útiles. Agregar o quitar indicadores actualiza el gráfico, los indicadores, la tabla y la descarga sin cambiar de vista.</p></div></div>
      <div className="ip-filters ip-profile-filters"><label>Año<select value={year} onChange={event => setDisplayParams({ anio: event.target.value, corte: `${event.target.value}-${period.slice(5)}` })}>{profile.anios_presente.map(item => <option key={item}>{item}</option>)}</select></label><label>Corte<select value={period} onChange={event => setParam('corte', event.target.value)}>{periodOptions.map(item => <option key={item} value={item}>{periodLabel(item)}{!periods.includes(item) ? ' · sin cobertura' : ''}</option>)}</select></label><label>Serie<select value={series} onChange={event => setParam('serie', event.target.value)}><option value="acumulado">Acumulado</option><option value="delta" disabled={!canUseDelta}>Delta existente</option></select></label></div>
      {profile.familia === 'ESP' && profile.flujo === 'gastos' && <BudgetNotice title="Variación mensual no derivada en esta versión"><p>El perfil conserva acumulados aceptados; no presenta deltas nuevos de ESP de gastos.</p></BudgetNotice>}
      {coverageItem && coverageItem.estado_corte !== 'aceptado' && series === 'acumulado' && <BudgetNotice title={stateLabel(coverageItem.estado_corte)} warning><p>{coverageItem.motivo_estado?.replaceAll('_', ' ') || 'El corte no está aceptado para comparación homogénea.'} No se interpolan ni se imputan valores.</p></BudgetNotice>}
      <ColumnSelector available={profile.metricas} selected={columns} labels={manifest.rotulos_metricas} preset={preset} flow={profile.flujo} onPreset={nextPreset => setDisplayParams({ preset: nextPreset, columnas: (presets[nextPreset] || []).join(',') })} onChange={next => setDisplayParams({ preset: 'personalizado', columnas: next.join(',') })} />
      <div className="ip-metrics ip-record-metrics ip-profile-metrics">{indicatorMetrics.map(metric => {
        const value = detailRows.find(row => row.periodo === period)?.values[metric] ?? null
        const nature = metricNature(points, metric)
        const note = metric === config.initial && series === 'acumulado' ? 'Presupuesto inicial: referencia, nunca una línea constante artificial' : nature === 'valor_unico' ? 'Un solo valor; se presenta como indicador' : nature === 'constante' ? 'Sin variación registrada en los cortes disponibles' : nature === 'cobertura_insuficiente' ? 'Pocos puntos: priorizar tabla e indicadores' : `${periodLabel(period)} · ${series}`
        return <MetricCard key={metric} label={manifest.rotulos_metricas[metric] || metric} value={formatValue(value, unit)} note={note} />
      })}{series === 'acumulado' && config.ratio && <MetricCard label={config.ratio.label} value={formatPercent(ratio)} note="Denominador cero o ausente: No calculable" />}{series === 'acumulado' && <MetricCard label="Variación neta del vigente" value={formatValue(net, unit)} note="Presupuesto vigente menos inicial, mismo corte y unidad" />}</div>
      {series === 'acumulado' && <details className="ip-derived-evidence"><summary>Ver fórmulas, operandos, período, unidad y fuentes</summary><p>{config.ratio ? `${config.ratio.interpretation} Numerador: ${formatValue(currentRows[0]?.[config.ratio.numerator] as number | null, unit)}; denominador: ${formatValue(currentRows[0]?.[config.ratio.denominator] as number | null, unit)}. ` : ''}La variación neta es presupuesto vigente menos presupuesto inicial. Denominador cero o ausente produce No calculable.</p><dl><div><dt>Período</dt><dd>{periodLabel(period)}</dd></div><div><dt>Unidad</dt><dd>{unit === 'miles_de_CLP' ? 'miles de CLP' : 'CLP'}</dd></div><div><dt>Observaciones fuente</dt><dd>{currentRows.length}</dd></div></dl><div className="ip-derived-sources">{currentRows.map(row => <SourceTrace key={row.registro_id} row={row} />)}</div></details>}
      <CompositeSeriesPanel title={`${profile.codigo} · ${year} · ${series}`} unit={unit} points={points} metrics={columns} metricLabels={manifest.rotulos_metricas} referenceMetric={series === 'acumulado' ? config.reference : ''} initialMetric={series === 'acumulado' ? config.initial : ''} areaMetrics={series === 'acumulado' ? [config.execution, ...(config.secondary ? [config.secondary] : [])] : []} events={series === 'acumulado' ? events : []} family={profile.familia} source={`${profile.familia}; observaciones aceptadas del perfil y cobertura canónica`} presentation="exacto" minimumPoints={3} emptyTitle={emptyTitle} emptyText="Los valores permanecen en los indicadores y en la alternativa tabular; no se interpolan huecos ni se dibuja una trayectoria engañosa." onPeriodSelect={selectPeriod} />
      <ModificationRegistry events={events} unit={unit} family={profile.familia} />
    </section>
    <section className="ip-section" aria-labelledby="comparacion-anual"><div className="ip-section-title"><div><h2 id="comparacion-anual">Comparación interanual homogénea</h2><p>Misma cuenta, nivel, unidad, métrica, serie y mes ({period.slice(5)}). Si falta cobertura homogénea se declara No comparable; nunca se elige otro mes silenciosamente.</p></div></div><div className="table-scroll"><table><thead><tr><th>Año y corte</th>{columns.map(metric => <th key={metric}>{manifest.rotulos_metricas[metric] || metric}<small>{unit === 'miles_de_CLP' ? 'Miles de CLP' : 'CLP'}</small></th>)}<th>Consulta</th></tr></thead><tbody>{annualRows.map(row => <tr key={row.anio}><td>{row.anio} · {periodLabel(row.periodo)}</td>{columns.map(metric => <td key={metric} className="numeric nowrap">{row.comparable[metric] ? formatValue(row.values[metric], unit) : <><strong>No comparable</strong><small>{row.causes[metric]}</small></>}</td>)}<td><button type="button" className="button secondary" onClick={() => setDisplayParams({ anio: String(row.anio), corte: row.periodo })}>Abrir año</button></td></tr>)}</tbody></table></div></section>
    {profile.familia === 'ESP' && profile.flujo === 'ingresos' && columns.includes('saldo_por_percibir_clp') && <D13ProfilePanel profile={profile} period={period} series={series} />}
    <section className="ip-section ip-two-col"><article><GitBranch aria-hidden="true" /><h2>Jerarquía estructural</h2><div className="ip-related"><strong>Padre</strong>{profile.codigo_padre ? relatedLink(profile.codigo_padre) : <p>No tiene padre proyectado; se presenta como cuenta de nivel {profile.nivel}, sin inventar una agrupación.</p>}<strong>Hijas presentes en canónicos</strong>{profile.codigos_hijas.length ? profile.codigos_hijas.map(relatedLink) : <p>No hay hijas en este índice.</p>}</div></article><article><h2>Variantes de denominación</h2><div className="ip-variants">{profile.variantes_denominacion.map(variant => <details key={variant.denominacion}><summary>{variant.denominacion}</summary><p>Documentos: {variant.documentos.join(' · ')}</p></details>)}</div></article></section>
    <section className="ip-section" id="detalle-cuenta"><div className="ip-section-title"><div><h2>Detalle por período y respaldo</h2><p>{detailRows.length} cortes de {year}; {columns.length} indicadores seleccionados. Los valores ausentes permanecen Sin dato y los campos no aplicables quedan vacíos.</p></div><ExportButton filename={`cuenta-${profile.codigo}-${year}-${series}.csv`} rows={exportRows} label="Exportar detalle seleccionado" /></div>
      <p className="ip-export-declaration">La descarga contiene todos los cortes de {year}, los indicadores elegidos, valores exactos, `_raw`, unidad {unit === 'miles_de_CLP' ? 'miles de CLP' : 'CLP'} y fuentes por indicador.</p>
      {!detailRows.length ? <EmptyState title="Sin cobertura para esta selección" text="No se imputan ceros. Seleccione otro año o la serie acumulada cuando corresponda." /> : <div className="table-scroll"><table className="ip-profile-detail-table"><thead><tr><th>Período y estado</th>{columns.map((metric, index) => <th key={metric} className={index >= 2 ? 'ip-optional-metric' : undefined}>{manifest.rotulos_metricas[metric] || metric}<small>{unit === 'miles_de_CLP' ? 'Miles de CLP' : 'CLP'}</small></th>)}<th>Valores y fuentes</th></tr></thead><tbody>{detailRows.map(row => <tr key={row.periodo}><td>{periodLabel(row.periodo)}<small>{stateLabel(row.estado)}</small></td>{columns.map((metric, index) => <td key={metric} className={`numeric nowrap${index >= 2 ? ' ip-optional-metric' : ''}`}>{formatValue(row.values[metric], unit)}</td>)}<td><details className="ip-row-detail" open={row.periodo === period}><summary>Valores exactos y respaldo</summary><div><table><thead><tr><th>Indicador</th><th>Valor exacto</th><th>`_raw`</th><th>Fuente</th></tr></thead><tbody>{columns.map(metric => <tr key={metric}><td>{manifest.rotulos_metricas[metric] || metric}</td><td className="numeric nowrap">{formatValue(row.values[metric], unit)}</td><td><code>{row.raws[metric] ?? 'No aplica'}</code></td><td>{row.sources[metric] ? <SourceTrace row={row.sources[metric]} /> : 'Sin respaldo para este indicador'}</td></tr>)}</tbody></table><p>IDs de registros: <code>{row.registro_ids.join(' | ') || 'Sin registros'}</code></p></div></details></td></tr>)}</tbody></table></div>}
    </section>
    <section className="ip-section"><h2>Fuentes relacionadas</h2><p>Las cuarentenas no alimentan este perfil. Las ausencias, cortes no acreditados y no computables se muestran en la cobertura y en la alternativa tabular.</p><div className="ip-source-links">{profile.fuentes.map(source => <Link key={source.documento_id} to={`/informacion-presupuestaria/documentos?documento=${encodeURIComponent(source.documento_id)}`}>{source.documento_id}</Link>)}</div></section>
  </div>
}

function exportProfileRow(row: ProfileDetailRow, profile: Profile, year: number, columns: string[], series: Series) {
  const output: Record<string, unknown> = { cuenta_id: profile.id, clave_canonica: profile.clave_canonica, codigo_cuenta_pdf: profile.codigo, denominacion_pdf: profile.denominacion_pdf, familia: profile.familia, flujo: profile.flujo, nivel_jerarquico: profile.nivel, anio: year, periodo: row.periodo, serie_consultada: series, unidad_monetaria: profile.unidad_monetaria, estado_corte: row.estado, registro_ids: row.registro_ids.join('|'), columnas_exportadas: columns.join('|') }
  for (const metric of columns) {
    const source = row.sources[metric]
    const trace = source ? sourceInfo(source) : null
    output[metric] = row.values[metric]
    output[`${metric}_raw`] = row.raws[metric]
    output[`${metric}_registro_id`] = source ? source.registro_id || source.registro_derivado_id : ''
    output[`${metric}_documento`] = trace?.documento || ''
    output[`${metric}_archivo`] = trace?.archivo || ''
    output[`${metric}_pagina`] = trace?.pagina ?? ''
    output[`${metric}_linea`] = trace?.linea ?? ''
    output[`${metric}_sha256`] = trace?.sha || ''
  }
  return output
}

function D13ProfilePanel({ profile, period, series }: { profile: Profile; period: string; series: Series }) {
  const state = useArtifact(`perfil-d13-${profile.id}-${series}`, () => loadTotals(series))
  const numeric = (value: string | number | null | undefined) => value === null || value === undefined || value === '' ? null : Number(value)
  const total = state.data?.registros.find(row => row.periodo === period)
  const deltas = (state.data?.registros.filter(row => row.periodo === period && row.metrica === 'saldo_por_percibir_clp') || []) as DeltaRecord[]
  return <section className="ip-d13" aria-labelledby="d13-perfil-title"><div><span className="overline">Decisión D-13 · ESP de ingresos · CLP</span><h2 id="d13-perfil-title">Total oficial y detalle permanecen separados</h2><p>{state.data?.nota_d13 || 'Cargando la nota metodológica D-13…'}</p></div>{series === 'acumulado' && total ? <div className="ip-metrics three"><MetricCard label="Total oficial" value={formatValue(numeric(total.total_saldo_por_percibir_oficial_clp), 'CLP')} note="total_saldo_por_percibir_oficial_clp" /><MetricCard label="Suma del detalle" value={formatValue(numeric(total.saldo_por_percibir_suma_detalle_clp), 'CLP')} note="saldo_por_percibir_suma_detalle_clp" /><MetricCard label="Diferencia oficial menos detalle" value={formatValue(numeric(total.diferencia_oficial_menos_detalle_clp), 'CLP')} note="Sin combinar ni sustituir los totales" /></div> : series === 'delta' ? <div className="table-scroll"><table><thead><tr><th>Ámbito</th><th>Delta existente</th><th>Control</th></tr></thead><tbody>{deltas.map(row => <tr key={row.registro_derivado_id}><td>{String(row.ambito_total)}</td><td className="numeric">{formatValue(row.delta_mensual_clp, 'CLP')}</td><td>{String(row.control_consistencia)}</td></tr>)}</tbody></table></div> : <p>No existe un corte D-13 acumulado para este período; no se reemplaza por cero.</p>}</section>
}

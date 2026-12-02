import { useEffect } from 'react'
import { ArrowRight, BookOpenCheck, FileStack, RotateCcw, Search } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { Loading } from '../components/Common'
import { buildAnnualPoints, compatiblePeriod, defaultPanoramaMetric, findPanoramaSummary, hydrateComposition, safeRatio, summaryForMetric } from './analytics'
import { BudgetNotice, ExportButton, SourceTrace, StatusPill } from './components'
import { loadPanoramaDetail, loadPanoramaSummary, useArtifact, useBudget } from './data'
import { AnnualComparisonChart, CompositionChart, FinancialMetricCard, MovementsChart } from './PanoramaCharts'
import type { Family, Flow, MovementSet } from './types'
import { accountLink, formatCompact, formatPercent, formatValue, periodLabel, stateLabel } from './utils'

const number = new Intl.NumberFormat('es-CL')
const emptyMovements: MovementSet = { estado: 'no_disponible', causa: 'No hay deltas existentes para esta selección.', periodo_base: null, conteo: 0, alzas: [], caidas: [] }

export default function BudgetHome() {
  const { manifest, coverage, methodology } = useBudget()
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const requestedFamily = params.get('familia')?.toUpperCase()
  const family: Family = requestedFamily === 'ESP' || requestedFamily === 'BEP' ? requestedFamily : 'BEP'
  const requestedFlow = params.get('flujo')
  const flow: Flow = requestedFlow === 'ingresos' || requestedFlow === 'gastos' ? requestedFlow : 'gastos'
  const requestedYear = Number(params.get('anio'))
  const year = manifest.anios.includes(requestedYear) ? requestedYear : 2025
  const summaryState = useArtifact(`${family}-${flow}-panorama`, () => loadPanoramaSummary(family, flow))
  const artifact = summaryState.data
  const defaultMetric = defaultPanoramaMetric(family, flow)
  const requestedMetric = params.get('metrica') || ''
  const metric = artifact?.metricas.includes(requestedMetric) ? requestedMetric : defaultMetric
  const periods = coverage.filter(item => item.familia === family && item.tipo === flow && item.anio === year).map(item => item.periodo).sort()
  const requestedPeriod = params.get('periodo') || ''
  const period = periods.includes(requestedPeriod) ? requestedPeriod : compatiblePeriod(coverage, family, flow, year)
  const requestedLevel = Number(params.get('nivel'))
  const level = artifact?.niveles.includes(requestedLevel) ? requestedLevel : 1
  const summary = findPanoramaSummary(artifact, year, period, metric, level)
  const detailState = useArtifact(summary?.resumen_id || null, () => loadPanoramaDetail(summary!))
  const detail = detailState.data
  const composition = summary && detail ? detail.composiciones[summary.clave_detalle] : null
  const accounts = detail && composition ? hydrateComposition(detail, composition) : []
  const annualPoints = buildAnnualPoints(artifact, manifest.anios, period.slice(5), metric, level)
  const metricLabel = manifest.rotulos_metricas[metric] || metric.replaceAll('_', ' ')
  const unit = artifact?.unidad_monetaria || (family === 'BEP' ? 'miles_de_CLP' : 'CLP')
  const context = `${family} · ${flow === 'gastos' ? 'Gastos' : 'Ingresos'} · ${periodLabel(period)} · ${metricLabel} · Nivel ${level}`
  const movements = detail && summary ? detail.movimientos[summary.clave_detalle] || emptyMovements : emptyMovements
  const modifications = detail?.modificaciones.filter(event => event.nivel_jerarquico === level) || []

  useEffect(() => {
    if (!artifact) return
    const next = new URLSearchParams(params)
    next.set('familia', family)
    next.set('flujo', flow)
    next.set('anio', String(year))
    next.set('periodo', period)
    next.set('metrica', metric)
    next.set('nivel', String(level))
    if (next.toString() !== params.toString()) setParams(next, { replace: true })
  }, [artifact, family, flow, year, period, metric, level, params, setParams])

  useEffect(() => {
    if (location.hash !== '#ip-detalle' || !detail) return
    const frame = requestAnimationFrame(() => document.getElementById('ip-detalle')?.scrollIntoView({ block: 'start' }))
    return () => cancelAnimationFrame(frame)
  }, [location.hash, detail])

  const hrefFor = (changes: Record<string, string>, hash = '') => {
    const next = new URLSearchParams(params)
    next.set('familia', family)
    next.set('flujo', flow)
    next.set('anio', String(year))
    next.set('periodo', period)
    next.set('metrica', metric)
    next.set('nivel', String(level))
    Object.entries(changes).forEach(([key, value]) => next.set(key, value))
    return `?${next.toString()}${hash}`
  }
  const changeContext = (nextFamily: Family, nextFlow: Flow) => {
    const nextPeriod = compatiblePeriod(coverage, nextFamily, nextFlow, year, period.slice(5))
    setParams(new URLSearchParams({ familia: nextFamily, flujo: nextFlow, anio: String(year), periodo: nextPeriod, metrica: defaultPanoramaMetric(nextFamily, nextFlow), nivel: '1' }))
  }
  const changeYear = (nextYear: number) => {
    const nextPeriod = compatiblePeriod(coverage, family, flow, nextYear, period.slice(5))
    setParams(new URLSearchParams({ familia: family, flujo: flow, anio: String(nextYear), periodo: nextPeriod, metrica: metric, nivel: String(level) }))
  }
  const reset = () => setParams(new URLSearchParams({ familia: 'BEP', flujo: 'gastos', anio: '2025', periodo: '2025-12', metrica: 'obligacion_devengada_miles_clp', nivel: '1' }))
  const totalFor = (name: string) => summaryForMetric(artifact?.resumenes || [], year, period, name, level)?.total ?? null
  const initialMetric = family === 'BEP' ? 'presupuesto_inicial_miles_clp' : 'presupuesto_inicial_clp'
  const currentMetric = family === 'BEP' ? 'presupuesto_vigente_miles_clp' : 'presupuesto_vigente_clp'
  const executionMetric = family === 'BEP' ? (flow === 'gastos' ? 'obligacion_devengada_miles_clp' : 'ingresos_percibidos_miles_clp') : (flow === 'gastos' ? 'obligacion_devengada_clp' : 'ingreso_percibido_clp')
  const balanceMetric = family === 'BEP' ? (flow === 'gastos' ? 'saldo_presupuestario_miles_clp' : 'ingresos_por_percibir_miles_clp') : (flow === 'gastos' ? 'saldo_por_pagar_clp' : 'ingreso_por_percibir_clp')
  const cardMetrics = [initialMetric, currentMetric, executionMetric, balanceMetric]
  const execution = totalFor(executionMetric)
  const current = totalFor(currentMetric)
  const executionRatio = safeRatio(execution, current)
  const exportRows = accounts.map(account => ({
    ...account,
    contexto_consulta: context,
    familia_consultada: family,
    flujo_consultado: flow,
    indicador_consultado: metric,
    nivel_consultado: level,
    valor_exacto: account.valor,
    valor_raw: account.valor_raw,
    participacion_porcentaje: composition?.total && composition.total > 0 && account.valor >= 0 ? safeRatio(account.valor, composition.total) : null,
    fuente_particion: detail?.particion_fuente.archivo,
    sha256_particion: detail?.particion_fuente.sha256,
  })) as Record<string, unknown>[]

  return <>
    <section className="ip-home-hero ip-panorama-hero"><div className="container"><span className="overline">Información presupuestaria · Municipalidad de Coronel · 2023–2025</span><h1>Panorama financiero municipal</h1><p>Comprenda la situación al corte, compare años en condiciones homogéneas y revise qué cuentas explican cada cifra. BEP y ESP permanecen separados.</p><div className="hero-actions"><Link className="button primary" to="/informacion-presupuestaria/cuentas">Explorar cuentas <Search size={17} aria-hidden="true" /></Link><Link className="button secondary" to="/informacion-presupuestaria/documentos">Datos y documentos <FileStack size={17} aria-hidden="true" /></Link></div></div></section>
    <div className="container ip-home-content ip-panorama-content">
      <section className="ip-panorama-filter-section" aria-labelledby="ip-panorama-filter-title">
        <div className="ip-section-title"><div><span className="overline">Contexto de lectura</span><h2 id="ip-panorama-filter-title">Configure el corte financiero</h2><p>Los controles solo ofrecen combinaciones disponibles. La selección queda en la URL para recargarla o compartirla.</p></div><button className="button ghost" type="button" onClick={reset}><RotateCcw size={16} aria-hidden="true" />Restablecer</button></div>
        <div className="ip-filters ip-panorama-filters" aria-label="Filtros del panorama financiero">
          <label>Familia<select aria-label="Familia" value={family} onChange={event => changeContext(event.target.value as Family, flow)}><option value="BEP">BEP · Ejecución presupuestaria</option><option value="ESP">ESP · Estado presupuestario</option></select></label>
          <label>Flujo<select aria-label="Flujo" value={flow} onChange={event => changeContext(family, event.target.value as Flow)}><option value="gastos">Gastos</option><option value="ingresos">Ingresos</option></select></label>
          <label>Año<select aria-label="Año" value={year} onChange={event => changeYear(Number(event.target.value))}>{manifest.anios.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
          <label>Corte<select aria-label="Corte" value={period} onChange={event => setParams(new URLSearchParams({ ...Object.fromEntries(params), familia: family, flujo: flow, anio: String(year), periodo: event.target.value, metrica: metric, nivel: String(level) }))}>{periods.map(item => <option key={item} value={item}>{periodLabel(item)}</option>)}</select></label>
          <label>Indicador<select aria-label="Indicador" value={metric} onChange={event => setParams(new URLSearchParams({ ...Object.fromEntries(params), familia: family, flujo: flow, anio: String(year), periodo: period, metrica: event.target.value, nivel: String(level) }))}>{(artifact?.metricas || [defaultMetric]).map(item => <option key={item} value={item}>{manifest.rotulos_metricas[item] || item.replaceAll('_', ' ')}</option>)}</select></label>
          <label>Nivel jerárquico<select aria-label="Nivel jerárquico" value={level} onChange={event => setParams(new URLSearchParams({ ...Object.fromEntries(params), familia: family, flujo: flow, anio: String(year), periodo: period, metrica: metric, nivel: event.target.value }))}>{(artifact?.niveles || [1]).map(item => <option key={item} value={item}>Nivel {item}</option>)}</select></label>
        </div>
        <div className="ip-reading-context" aria-live="polite"><span><strong>Lectura actual</strong>{context} · {unit === 'miles_de_CLP' ? 'miles de CLP' : 'CLP'}</span>{summary && <StatusPill value={summary.estado_corte} />}</div>
      </section>

      {period === '2025-07' && <BudgetNotice title="Julio de 2025 no aporta datos propios" warning><p>{methodology.julio_2025.rotulo} No se sustituye por otro mes ni se transforma la ausencia en cero.</p></BudgetNotice>}
      {summaryState.error && <BudgetNotice title="No fue posible cargar el resumen financiero" warning><p>{summaryState.error}</p><button className="button secondary" onClick={summaryState.retry}>Reintentar</button></BudgetNotice>}
      {summaryState.loading && <Loading label="Cargando resúmenes financieros verificados…" />}
      {artifact && !summary && <BudgetNotice title="No existe una selección compatible" warning><p>El corte, indicador y nivel solicitados no forman un agregado disponible. Los filtros se normalizarán sin sustituir silenciosamente el mes de una comparación.</p></BudgetNotice>}
      {artifact && summary && <>
        <section className="ip-section ip-indicator-section" aria-labelledby="ip-cut-title"><div className="ip-section-title"><div><span className="overline">Situación al corte</span><h2 id="ip-cut-title">Indicadores de {periodLabel(period)}</h2><p>{family} · {flow} · nivel {level}. Los valores compactos usan millones de CLP con un decimal; el detalle conserva los importes exactos.</p></div></div>
          <div className="ip-metrics ip-financial-metrics">{cardMetrics.map(cardMetric => <FinancialMetricCard key={cardMetric} label={manifest.rotulos_metricas[cardMetric] || cardMetric.replaceAll('_', ' ')} value={formatCompact(totalFor(cardMetric), unit)} period={period} unit={unit} note={`${summaryForMetric(artifact.resumenes, year, period, cardMetric, level)?.conteo_observaciones || 0} cuentas del nivel ${level}; enlace al detalle de este indicador.`} href={hrefFor({ metrica: cardMetric }, '#ip-detalle')} />)}
            {family === 'BEP' ? <FinancialMetricCard label={flow === 'gastos' ? 'Razón de ejecución' : 'Razón de percepción'} value={formatPercent(executionRatio)} period={period} unit="porcentaje" note={`${manifest.rotulos_metricas[executionMetric]}: ${formatValue(execution, unit)} ÷ presupuesto vigente: ${formatValue(current, unit)}. Denominador cero o ausente: no calculable.`} href={hrefFor({ metrica: executionMetric }, '#ip-detalle')} /> : <FinancialMetricCard label="Modificación presupuestaria impresa" value={formatCompact(totalFor('modificacion_presupuestaria_clp'), unit)} period={period} unit={unit} note="Evento directo del documento ESP; no es un delta calculado entre cortes." href={hrefFor({ metrica: 'modificacion_presupuestaria_clp' }, '#ip-detalle')} />}
          </div>
        </section>
        <section className="ip-section" aria-labelledby="ip-annual-title"><div className="ip-section-title"><div><span className="overline">Comparación interanual homogénea</span><h2 id="ip-annual-title">El mismo mes, indicador y nivel</h2><p>Se compara {period.slice(5) === '12' ? 'diciembre' : periodLabel(period).split(' de ')[0]} de 2023, 2024 y 2025. Ningún año faltante se reemplaza por otro corte.</p></div></div><AnnualComparisonChart points={annualPoints} unit={unit} metricLabel={metricLabel} family={family} flow={flow} detailHref={targetYear => hrefFor({ anio: String(targetYear), periodo: `${targetYear}-${period.slice(5)}` }, '#ip-detalle')} /></section>

        {detailState.error && <BudgetNotice title="No fue posible cargar el detalle del corte" warning><p>{detailState.error}</p><button className="button secondary" onClick={detailState.retry}>Reintentar</button></BudgetNotice>}
        {detailState.loading && <Loading label="Cargando composición y respaldo del corte…" />}
        {detail && composition && <>
          <section className="ip-section" aria-labelledby="ip-composition-title"><div className="ip-section-title"><div><span className="overline">Composición por cuentas</span><h2 id="ip-composition-title">Qué integra el total seleccionado</h2><p>Un solo nivel jerárquico evita doble conteo. La participación solo se muestra cuando el total y los signos permiten interpretarla.</p></div></div><CompositionChart composition={composition} accounts={accounts} metricLabel={metricLabel} period={period} /></section>
          <section className="ip-section" aria-labelledby="ip-movements-title"><div className="ip-section-title"><div><span className="overline">Principales movimientos</span><h2 id="ip-movements-title">Alzas y caídas con delta existente</h2><p>{movements.estado === 'computable' ? `Corte actual: ${periodLabel(period)}. El ranking conserva la base y el respaldo de cada registro.` : movements.causa}</p></div></div><MovementsChart movements={movements} unit={unit} metricLabel={metricLabel} period={period} accounts={accounts} metric={metric} /></section>
          {modifications.length > 0 && <section className="ip-section" aria-labelledby="ip-modifications-title"><div className="ip-section-title"><div><span className="overline">Eventos discretos · no una línea continua</span><h2 id="ip-modifications-title">Modificaciones respaldadas del corte</h2><p>{family === 'BEP' ? 'Proceden de deltas existentes del presupuesto vigente y declaran valor anterior y nuevo.' : 'Proceden del campo impreso de modificación presupuestaria. El valor nuevo es el presupuesto vigente; no se inventa un valor anterior.'} Unidad: {unit === 'miles_de_CLP' ? 'miles de CLP' : 'CLP'}.</p></div></div><div className="table-scroll"><table><thead><tr><th>Corte y cuenta</th><th>Valor anterior</th><th>Valor nuevo</th><th>Variación</th><th>Fuente</th></tr></thead><tbody>{modifications.map(event => <tr key={event.evento_id}><td>{periodLabel(event.periodo)}<br /><Link to={accountLink({ id: event.cuenta_id }, { anio: String(year), metrica: currentMetric, serie: family === 'BEP' ? 'delta' : 'acumulado' })}><strong>{event.codigo_cuenta_pdf}</strong> · {event.denominacion_pdf}</Link></td><td className="numeric nowrap">{event.valor_anterior === null ? 'No disponible' : formatValue(event.valor_anterior, unit)}</td><td className="numeric nowrap">{formatValue(event.valor_nuevo, unit)}</td><td className="numeric nowrap">{formatValue(event.variacion, unit)}</td><td><SourceTrace row={event} /></td></tr>)}</tbody></table></div></section>}
          <section className="ip-section" id="ip-detalle" aria-labelledby="ip-detail-title"><div className="ip-section-title"><div><span className="overline">Comprobación y descarga</span><h2 id="ip-detail-title">Tabla completa del corte seleccionado</h2><p>{context} · {accounts.length} cuentas. Valores exactos, texto `_raw`, participación cuando aplica, perfil y documento de origen.</p></div><ExportButton filename={`panorama-${family.toLowerCase()}-${flow}-${period}-${metric}-nivel-${level}.csv`} rows={exportRows} /></div>
            <div className="table-scroll ip-panorama-detail-table"><table><thead><tr><th>Cuenta</th><th>Valor exacto</th><th>Valor `_raw`</th><th>Participación</th><th>Respaldo documental</th></tr></thead><tbody>{[...accounts].sort((a, b) => a.codigo_cuenta_pdf.localeCompare(b.codigo_cuenta_pdf, 'es-CL', { numeric: true })).map(account => <tr key={account.registro_id}><td><Link to={accountLink({ id: account.cuenta_id }, { anio: String(year), metrica: metric })}><strong>{account.codigo_cuenta_pdf}</strong> · {account.denominacion_pdf}</Link><small className="ip-cell-note">Nivel {account.nivel_jerarquico} · {account.registro_id}</small></td><td className="numeric nowrap">{formatValue(account.valor, unit)}</td><td><code>{account.valor_raw ?? 'No aplica'}</code></td><td className="numeric">{composition.total !== null && composition.total > 0 && account.valor >= 0 ? formatPercent(safeRatio(account.valor, composition.total)) : 'No aplica'}</td><td><SourceTrace row={account} /></td></tr>)}</tbody></table></div>
            <p className="ip-partition-note">Partición derivada: <code>{detail.particion_fuente.archivo}</code> · {detail.particion_fuente.conteo} registros · SHA-256 <code>{detail.particion_fuente.sha256}</code></p>
          </section>
        </>}
      </>}

      <BudgetNotice title="Discontinuidad declarada: julio de 2025"><p><strong>{methodology.julio_2025.rotulo}</strong> {methodology.julio_2025.regla} Las comparaciones y movimientos no saltan este corte.</p></BudgetNotice>
      <section className="ip-section" aria-labelledby="ip-access-title"><div className="ip-section-title"><div><h2 id="ip-access-title">Continuar la revisión</h2><p>El panorama resume; el explorador y los documentos permiten comprobar cada cuenta.</p></div></div><div className="ip-access-list"><Link to="/informacion-presupuestaria/cuentas"><Search aria-hidden="true" /><span><strong>Explorador de cuentas</strong><small>Busque por código o denominación y abra perfiles con series, ausencias y trazabilidad.</small></span><ArrowRight aria-hidden="true" /></Link><Link to="/informacion-presupuestaria/documentos"><FileStack aria-hidden="true" /><span><strong>Datos y documentos</strong><small>Revise inventario, cobertura, huellas, cuarentenas y cortes declarados.</small></span><ArrowRight aria-hidden="true" /></Link><Link to="/informacion-presupuestaria/metodologia"><BookOpenCheck aria-hidden="true" /><span><strong>Metodología y cobertura</strong><small>Consulte unidades, agregación por nivel, límites y licencias.</small></span><ArrowRight aria-hidden="true" /></Link></div></section>
      <section className="ip-section ip-two-col ip-secondary-data"><article><FileStack aria-hidden="true" /><h2>Inventario y versión</h2><p>{number.format(manifest.conteos.pdf)} PDF inventariados y {number.format(manifest.conteos.registros_total)} registros canónicos forman la base técnica; no son indicadores financieros.</p><p>Canónico {manifest.version_canonica} · Proyección {manifest.version_proyeccion}. Generada el {new Date(manifest.generado_en).toLocaleString('es-CL')}.</p></article><article><BookOpenCheck aria-hidden="true" /><h2>Cobertura y licencias</h2><p>Estado del corte: {summary ? stateLabel(summary.estado_corte) : 'en carga'}. {summary?.motivo_estado ? summary.motivo_estado.replaceAll('_', ' ') : 'La cobertura se limita a los documentos y cortes declarados.'}</p><p>Código MIT · Datos derivados CC-BY 4.0. No se generan pronósticos ni combinaciones BEP/ESP.</p></article></section>
    </div>
  </>
}

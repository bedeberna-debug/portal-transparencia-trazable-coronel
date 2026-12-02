import { Area, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState, SourceTrace } from './components'
import { metricNumber, varyingMetrics, type CompositePoint } from './records'
import type { DeltaRecord, Family, ModificationEvent } from './types'
import { formatCompact, formatValue, periodLabel, stateLabel } from './utils'

const seriesColors = ['#216a73', '#b36b3c', '#53785d', '#81633f', '#56718d', '#a04f54', '#658b8d', '#7c7168']

export function CompositeSeriesPanel({
  title,
  unit,
  points,
  metrics,
  metricLabels,
  referenceMetric,
  initialMetric,
  areaMetrics,
  events,
  family,
  source,
  presentation = 'millones',
  minimumPoints = 2,
  emptyTitle = 'No hay una trayectoria dibujable para esta selección',
  emptyText = 'Un valor único o invariante se mantiene como indicador y en la tabla; no se convierte en una línea artificial.',
  onPeriodSelect,
}: {
  title: string
  unit: string
  points: CompositePoint[]
  metrics: string[]
  metricLabels: Record<string, string>
  referenceMetric: string
  initialMetric: string
  areaMetrics: string[]
  events: ModificationEvent[]
  family: Family
  source: string
  presentation?: 'exacto' | 'millones'
  minimumPoints?: number
  emptyTitle?: string
  emptyText?: string
  onPeriodSelect?: (period: string) => void
}) {
  const requested = metrics.filter(metric => metric !== initialMetric)
  const drawable = varyingMetrics(points, requested, minimumPoints)
  const omitted = requested.filter(metric => !drawable.includes(metric))
  const eventPeriods = new Set(events.map(event => event.periodo))
  const eventPoints = family === 'BEP' && drawable.includes(referenceMetric)
    ? points.filter(point => eventPeriods.has(point.periodo) && typeof point[referenceMetric] === 'number')
    : []

  return <figure className="ip-series ip-composite-series">
    <figcaption><strong>{title}</strong><span>Unidad: {unit === 'miles_de_CLP' ? 'miles de CLP' : 'CLP'} · Fuente: {source}. Series superpuestas, nunca apiladas; los huecos permanecen abiertos.</span></figcaption>
    {drawable.length ? <div className="ip-chart ip-composite-chart" role="img" aria-label={`${title}. La alternativa tabular contiene todos los indicadores seleccionados, incluso los omitidos del gráfico por constancia o valor único.`}>
      <ResponsiveContainer width="100%" height="100%"><ComposedChart data={points} margin={{ top: 18, right: 18, bottom: 4, left: 8 }} onClick={(state: { activeLabel?: string | number }) => { if (onPeriodSelect && state?.activeLabel !== undefined) onPeriodSelect(String(state.activeLabel)) }}>
        <XAxis dataKey="periodo" tick={{ fontSize: 11 }} tickFormatter={value => String(value).slice(5)} />
        <YAxis tick={{ fontSize: 11 }} tickFormatter={value => formatCompact(Number(value), unit)} width={88} domain={[(dataMin: number) => Math.min(0, dataMin), (dataMax: number) => Math.max(0, dataMax)]} />
        <ReferenceLine y={0} stroke="var(--border)" />
        <Tooltip formatter={(value, name) => [formatValue(typeof value === 'number' ? value : null, unit, presentation), metricLabels[String(name)] || String(name)]} labelFormatter={value => periodLabel(String(value))} />
        {drawable.map((metric, index) => {
          const common = {
            key: metric,
            dataKey: metric,
            name: metric,
            stroke: seriesColors[index % seriesColors.length],
            strokeWidth: metric === referenceMetric ? 2.8 : 2,
            connectNulls: false,
            isAnimationActive: false,
          }
          return metric === referenceMetric || !areaMetrics.includes(metric)
            ? <Line {...common} type={metric === referenceMetric ? 'stepAfter' : 'monotone'} dot={{ r: 2.5 }} activeDot={{ r: 5 }} />
            : <Area {...common} type="monotone" fill={seriesColors[index % seriesColors.length]} fillOpacity={0.13} dot={{ r: 2 }} activeDot={{ r: 5 }} />
        })}
        {eventPoints.map(point => <ReferenceDot key={`evento-${point.periodo}`} x={point.periodo} y={Number(point[referenceMetric])} r={6} fill="var(--surface)" stroke="var(--trace-ink)" strokeWidth={3} />)}
      </ComposedChart></ResponsiveContainer>
    </div> : <EmptyState title={emptyTitle} text={emptyText} />}
    <div className="ip-chart-legend">{drawable.map((metric, index) => <span key={metric}><i style={{ background: seriesColors[index % seriesColors.length] }} />{metricLabels[metric] || metric}{metric === referenceMetric ? ' · escalones' : areaMetrics.includes(metric) ? ' · área superpuesta' : ''}</span>)}{eventPoints.length > 0 && <span><i className="ip-event-key" />Modificación del vigente · evento discreto</span>}</div>
    {omitted.length > 0 && <p className="ip-chart-footnote"><strong>Fuera del gráfico por valor único o constancia:</strong> {omitted.map(metric => metricLabels[metric] || metric).join(', ')}. Sus valores permanecen en los indicadores y en la alternativa tabular.</p>}
    {family === 'BEP' && eventPeriods.size > 0 && <p className="ip-chart-footnote">Los puntos destacados señalan cortes con deltas existentes de presupuesto vigente. El registro inferior conserva cuenta, valores y respaldo.</p>}
    <details className="ip-table-alternative"><summary>Ver alternativa tabular completa y estados de cobertura</summary><div className="table-scroll"><table><thead><tr><th>Período</th><th>Estado</th>{metrics.map(metric => <th key={metric}>{metricLabels[metric] || metric}</th>)}<th>Observaciones</th></tr></thead><tbody>{points.map(point => <tr key={point.periodo}><td>{periodLabel(point.periodo)}</td><td>{stateLabel(point.estado)}</td>{metrics.map(metric => <td key={metric} className="numeric nowrap">{formatValue(typeof point[metric] === 'number' ? point[metric] : null, unit)}</td>)}<td className="numeric">{point.conteo}</td></tr>)}</tbody></table></div></details>
  </figure>
}

export function ModificationRegistry({ events, unit, family }: { events: ModificationEvent[]; unit: string; family: Family }) {
  return <section className="ip-modifications" aria-labelledby="ip-modifications-title">
    <div className="ip-section-title"><div><h3 id="ip-modifications-title">Registro de modificaciones respaldadas</h3><p>{family === 'BEP' ? 'Eventos construidos únicamente con deltas existentes de presupuesto vigente.' : 'Campo modificación presupuestaria impreso en ESP; no es un delta mensual nuevo ni equivale a vigente al mes.'}</p></div></div>
    {events.length ? <div className="table-scroll"><table><thead><tr><th>Corte</th><th>Cuenta</th><th>Valor anterior</th><th>Valor nuevo</th><th>Variación</th><th>Respaldo</th></tr></thead><tbody>{events.map(event => <tr key={event.evento_id}><td>{periodLabel(event.periodo)}</td><td><strong>{event.codigo_cuenta_pdf}</strong> · {event.denominacion_pdf}</td><td className="numeric nowrap">{event.valor_anterior === null ? 'No disponible' : formatValue(event.valor_anterior, unit)}</td><td className="numeric nowrap">{formatValue(event.valor_nuevo, unit)}</td><td className="numeric nowrap">{formatValue(event.variacion, unit)}</td><td><SourceTrace row={event} /></td></tr>)}</tbody></table></div> : <p className="ip-secondary-data">No hay modificaciones distintas de cero para esta selección. La ausencia de eventos no se interpreta como ausencia de cambios fuera del respaldo disponible.</p>}
  </section>
}

export function DeltaRanking({ deltas, metric, period, selectedCode, level, unit, metricLabel }: { deltas: DeltaRecord[]; metric: string; period: string; selectedCode: string; level: number; unit: string; metricLabel: string }) {
  const matches = deltas.filter(row => row.periodo === period && row.metrica === metric && (selectedCode ? row.codigo_cuenta_pdf === selectedCode : row.nivel_jerarquico === level) && metricNumber(row, metric, 'delta') !== null)
  const increases = matches.filter(row => Number(metricNumber(row, metric, 'delta')) > 0).sort((a, b) => Number(metricNumber(b, metric, 'delta')) - Number(metricNumber(a, metric, 'delta'))).slice(0, 5)
  const decreases = matches.filter(row => Number(metricNumber(row, metric, 'delta')) < 0).sort((a, b) => Number(metricNumber(a, metric, 'delta')) - Number(metricNumber(b, metric, 'delta'))).slice(0, 5)
  const rows = [...increases, ...decreases]
  return <section className="ip-delta-ranking" aria-labelledby="ip-ranking-title">
    <div className="ip-section-title"><div><h3 id="ip-ranking-title">Ranking de variaciones con deltas existentes</h3><p>{metricLabel} · {periodLabel(period)} · hasta cinco alzas y cinco caídas. No se deriva ningún delta ausente.</p></div></div>
    {rows.length ? <div className="table-scroll"><table><thead><tr><th>Cuenta</th><th>Delta existente</th><th>Corte base declarado</th><th>Respaldo</th></tr></thead><tbody>{rows.map(row => <tr key={row.registro_derivado_id}><td><strong>{row.codigo_cuenta_pdf}</strong> · {row.denominacion_pdf}</td><td className="numeric nowrap">{formatValue(metricNumber(row, metric, 'delta'), unit)}</td><td>{typeof row.periodo_previo === 'string' ? periodLabel(row.periodo_previo) : 'No declarado'}</td><td><SourceTrace row={row} /></td></tr>)}</tbody></table></div> : <p className="ip-secondary-data">No hay deltas existentes compatibles con esta selección; no se sustituyen por diferencias calculadas entre acumulados.</p>}
  </section>
}

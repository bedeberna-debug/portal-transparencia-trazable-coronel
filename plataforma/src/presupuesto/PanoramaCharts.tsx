import { ArrowRight, ExternalLink } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { buildCompositionSlices, movementBaseLabel, movementRows, safeRatio, type CompositionSlice } from './analytics'
import { SourceTrace } from './components'
import type { AnnualPoint, Composition, CompositionAccount, Family, Flow, MovementSet } from './types'
import { accountLink, formatCompact, formatPercent, formatValue, periodLabel } from './utils'

const chartColors = ['#216a73', '#b36b3c', '#53785d', '#81633f', '#56718d', '#a04f54', '#658b8d', '#7c7168']

export function FinancialMetricCard({ label, value, period, unit, note, href }: { label: string; value: string; period: string; unit: string; note: string; href: string }) {
  return <article className="ip-metric ip-financial-metric">
    <span>{label}</span>
    <strong>{value}</strong>
    <small>{periodLabel(period)} · {unit === 'miles_de_CLP' ? 'miles de CLP' : unit === 'porcentaje' ? 'porcentaje' : 'CLP'}</small>
    <p>{note}</p>
    <Link className="text-link" to={href}>Revisar detalle <ArrowRight size={14} aria-hidden="true" /></Link>
  </article>
}

export function AnnualComparisonChart({ points, unit, metricLabel, family, flow, detailHref }: { points: AnnualPoint[]; unit: string; metricLabel: string; family: Family; flow: Flow; detailHref: (year: number) => string }) {
  const navigate = useNavigate()
  const data = points.map(point => ({ ...point, etiqueta: String(point.anio) }))
  const selectPoint = (entry: unknown) => {
    const candidate = (entry as { payload?: AnnualPoint } | null)?.payload || entry as AnnualPoint | null
    if (candidate?.resumen) navigate(detailHref(candidate.anio))
  }
  return <figure className="ip-series ip-panorama-chart">
    <figcaption><strong>{metricLabel} · mismo mes de corte</strong><span>Unidad: {unit === 'miles_de_CLP' ? 'miles de CLP' : 'CLP'} · Fuente: particiones acumuladas {family} de {flow}. Barras aisladas; no representan una trayectoria mensual.</span></figcaption>
    <div className="ip-chart ip-annual-chart" role="img" aria-label={`Comparación de ${metricLabel} entre 2023, 2024 y 2025. La tabla siguiente contiene valores exactos, variaciones y causas de no comparabilidad.`}>
      <ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 18, right: 16, bottom: 4, left: 8 }}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="etiqueta" tick={{ fontSize: 12 }} />
        <YAxis tick={{ fontSize: 11 }} tickFormatter={value => formatCompact(Number(value), unit)} width={88} />
        <Tooltip formatter={value => formatValue(typeof value === 'number' ? value : null, unit)} labelFormatter={value => `Año ${value}`} />
        <Bar dataKey="valor" name={metricLabel} fill="var(--accent)" isAnimationActive={false} onClick={selectPoint} cursor="pointer" />
      </BarChart></ResponsiveContainer>
    </div>
    <div className="ip-chart-legend"><span><i style={{ background: 'var(--accent)' }} />{metricLabel}</span><span>Seleccione una barra para abrir ese corte.</span></div>
    {points.some(point => !point.comparable) && <ul className="ip-comparison-notes">{points.filter(point => !point.comparable).map(point => <li key={point.anio}><strong>{point.anio}: No comparable.</strong> {point.causa}</li>)}</ul>}
    <details className="ip-table-alternative" open><summary>Ver valores, variaciones y acceso al detalle</summary><div className="table-scroll"><table><thead><tr><th>Año y corte</th><th>Valor exacto</th><th>Variación absoluta</th><th>Variación porcentual</th><th>Detalle</th></tr></thead><tbody>{points.map(point => <tr key={point.anio}><td>{point.anio} · {periodLabel(point.periodo)}{!point.comparable && <small className="ip-cell-note">No comparable: {point.causa}</small>}</td><td className="numeric nowrap">{point.comparable ? formatValue(point.valor, unit) : 'No comparable'}</td><td className="numeric nowrap">{formatValue(point.variacion_absoluta, unit)}</td><td className="numeric">{formatPercent(point.variacion_porcentual)}</td><td>{point.resumen ? <Link className="text-link" to={detailHref(point.anio)}>Abrir corte <ArrowRight size={14} aria-hidden="true" /></Link> : 'Sin detalle compatible'}</td></tr>)}</tbody></table></div><p className="ip-chart-footnote">La variación se calcula únicamente contra el año inmediatamente anterior cuando ambos cortes son aceptados y comparables. Denominador cero: porcentaje no calculable.</p></details>
  </figure>
}

export function CompositionChart({ composition, accounts, metricLabel, period }: { composition: Composition; accounts: CompositionAccount[]; metricLabel: string; period: string }) {
  const navigate = useNavigate()
  const circular = composition.modo === 'circular'
  const slices = circular ? buildCompositionSlices(accounts, composition.total) : []
  const signedAccounts = [...accounts].sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor)).slice(0, 12).map(account => ({ ...account, nombre: `${account.codigo_cuenta_pdf} · ${account.denominacion_pdf}` }))
  const selectSlice = (entry: unknown) => {
    const candidate = (entry as { payload?: CompositionSlice } | null)?.payload || entry as CompositionSlice | null
    if (candidate?.account) navigate(accountLink({ id: candidate.account.cuenta_id }, { anio: period.slice(0, 4), metrica: composition.metrica }))
  }
  const selectAccount = (entry: unknown) => {
    const candidate = (entry as { payload?: CompositionAccount } | null)?.payload || entry as CompositionAccount | null
    if (candidate?.cuenta_id) navigate(accountLink({ id: candidate.cuenta_id }, { anio: period.slice(0, 4), metrica: composition.metrica }))
  }
  return <figure className="ip-series ip-panorama-chart">
    <figcaption><strong>{metricLabel} por cuenta · nivel {composition.nivel}</strong><span>{periodLabel(period)} · Unidad: {composition.unidad_monetaria === 'miles_de_CLP' ? 'miles de CLP' : 'CLP'} · Fuente: observaciones aceptadas del documento de corte. Total declarado: {formatValue(composition.total, composition.unidad_monetaria)}.</span></figcaption>
    <p className="ip-chart-explanation">{composition.motivo} No se suman padres e hijas: todas las cuentas pertenecen al nivel {composition.nivel}.</p>
    {composition.modo === 'sin_datos' || !accounts.length ? <div className="ip-empty"><strong>Sin composición computable</strong><p>{composition.motivo}</p></div> : circular ? <div className="ip-composition-layout">
      <div className="ip-chart ip-pie-chart" role="img" aria-label={`Composición circular de ${metricLabel}. Los enlaces equivalentes y la tabla completa acompañan al gráfico.`}><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={slices} dataKey="value" nameKey="label" innerRadius="38%" outerRadius="78%" paddingAngle={1} isAnimationActive={false} onClick={selectSlice} cursor="pointer">{slices.map((slice, index) => <Cell key={slice.key} fill={chartColors[index % chartColors.length]} />)}</Pie><Tooltip formatter={(_value, _name, item) => { const slice = item.payload as CompositionSlice; return [`${formatValue(slice.value, composition.unidad_monetaria)} · ${formatPercent(safeRatio(slice.value, composition.total))}`, slice.label] }} /></PieChart></ResponsiveContainer></div>
      <div className="ip-composition-legend" aria-label="Cuentas de la composición">{slices.map((slice, index) => <div key={slice.key}><i style={{ background: chartColors[index % chartColors.length] }} /><span>{slice.account ? <Link to={accountLink({ id: slice.account.cuenta_id }, { anio: period.slice(0, 4), metrica: composition.metrica })}>{slice.label}</Link> : <strong>{slice.label}</strong>}<small>{formatValue(slice.value, composition.unidad_monetaria)} · {formatPercent(safeRatio(slice.value, composition.total))}</small></span>{slice.account ? <ArrowRight size={14} aria-hidden="true" /> : null}</div>)}</div>
    </div> : <div className="ip-horizontal-scroll"><div className="ip-chart ip-signed-chart" style={{ height: Math.max(280, signedAccounts.length * 38) }} role="img" aria-label={`Barras con signo para ${metricLabel}. Se muestran hasta doce cuentas por magnitud absoluta; la tabla contiene todas.`}><ResponsiveContainer width="100%" height="100%"><BarChart data={signedAccounts} layout="vertical" margin={{ top: 8, right: 28, bottom: 8, left: 12 }}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} /><XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={value => formatCompact(Number(value), composition.unidad_monetaria)} /><YAxis type="category" dataKey="nombre" width={190} tick={{ fontSize: 11 }} tickFormatter={value => String(value).length > 30 ? `${String(value).slice(0, 29)}…` : String(value)} /><ReferenceLine x={0} stroke="var(--p-ink)" /><Tooltip formatter={value => formatValue(typeof value === 'number' ? value : null, composition.unidad_monetaria)} /><Bar dataKey="valor" name={metricLabel} isAnimationActive={false} onClick={selectAccount} cursor="pointer">{signedAccounts.map(account => <Cell key={account.registro_id} fill={account.valor < 0 ? 'var(--trace-ink)' : 'var(--accent)'} />)}</Bar></BarChart></ResponsiveContainer></div></div>}
    {!circular && accounts.length > 0 && <div className="ip-chart-legend"><span><i style={{ background: 'var(--accent)' }} />Valor no negativo</span><span><i style={{ background: 'var(--trace-ink)' }} />Valor negativo</span><span>Hasta 12 barras; tabla completa abajo.</span></div>}
    {slices.find(slice => slice.key === 'otras-cuentas') && <details className="ip-other-accounts"><summary>Desplegar Otras cuentas</summary><ul>{slices.find(slice => slice.key === 'otras-cuentas')!.members.map(account => <li key={account.registro_id}><Link to={accountLink({ id: account.cuenta_id }, { anio: period.slice(0, 4), metrica: composition.metrica })}>{account.codigo_cuenta_pdf} · {account.denominacion_pdf}</Link><span>{formatValue(account.valor, composition.unidad_monetaria)}</span></li>)}</ul></details>}
    <CompositionTable accounts={accounts} total={composition.total} unit={composition.unidad_monetaria} metric={composition.metrica} period={period} />
  </figure>
}

export function CompositionTable({ accounts, total, unit, metric, period }: { accounts: CompositionAccount[]; total: number | null; unit: string; metric: string; period: string }) {
  return <details className="ip-table-alternative"><summary>Ver tabla completa de cuentas y participaciones</summary><div className="table-scroll"><table><thead><tr><th>Cuenta</th><th>Monto exacto</th><th>Participación</th><th>Perfil</th></tr></thead><tbody>{[...accounts].sort((a, b) => b.valor - a.valor || a.codigo_cuenta_pdf.localeCompare(b.codigo_cuenta_pdf, 'es-CL', { numeric: true })).map(account => <tr key={account.registro_id}><td><strong>{account.codigo_cuenta_pdf}</strong> · {account.denominacion_pdf}</td><td className="numeric nowrap">{formatValue(account.valor, unit)}</td><td className="numeric">{total !== null && total > 0 && account.valor >= 0 ? formatPercent(safeRatio(account.valor, total)) : 'No aplica'}</td><td><Link className="text-link" to={accountLink({ id: account.cuenta_id }, { anio: period.slice(0, 4), metrica: metric })}>Abrir perfil <ExternalLink size={13} aria-hidden="true" /></Link></td></tr>)}</tbody></table></div></details>
}

export function MovementsChart({ movements, unit, metricLabel, period, accounts, metric }: { movements: MovementSet; unit: string; metricLabel: string; period: string; accounts: CompositionAccount[]; metric: string }) {
  const navigate = useNavigate()
  const rows = movementRows(movements)
  const data = rows.map(row => ({ ...row, nombre: `${row.codigo_cuenta_pdf} · ${row.denominacion_pdf}` }))
  const selectMovement = (entry: unknown) => {
    const candidate = (entry as { payload?: (typeof rows)[number] } | null)?.payload || entry as (typeof rows)[number] | null
    if (candidate?.cuenta_id) navigate(accountLink({ id: candidate.cuenta_id }, { anio: period.slice(0, 4), metrica: metric, serie: 'delta' }))
  }
  if (!rows.length) return <section className="ip-movement-fallback" aria-labelledby="ip-main-accounts"><div><span className="overline">Análisis alternativo del corte</span><h3 id="ip-main-accounts">Mayores montos por cuenta</h3><p>{movements.causa || 'No existen deltas compatibles para este indicador y corte.'} Se presentan montos del corte, no variaciones mensuales.</p></div><div className="table-scroll"><table><thead><tr><th>Cuenta</th><th>Monto exacto</th><th>Perfil</th></tr></thead><tbody>{[...accounts].sort((a, b) => Math.abs(b.valor) - Math.abs(a.valor)).slice(0, 5).map(account => <tr key={account.registro_id}><td>{account.codigo_cuenta_pdf} · {account.denominacion_pdf}</td><td className="numeric nowrap">{formatValue(account.valor, unit)}</td><td><Link className="text-link" to={accountLink({ id: account.cuenta_id }, { anio: period.slice(0, 4), metrica: metric })}>Abrir perfil <ArrowRight size={14} aria-hidden="true" /></Link></td></tr>)}</tbody></table></div></section>
  return <figure className="ip-series ip-panorama-chart">
    <figcaption><strong>Principales alzas y caídas · {metricLabel}</strong><span>Corte actual: {periodLabel(period)} · Corte base: {movementBaseLabel(movements)} · Unidad: {unit === 'miles_de_CLP' ? 'miles de CLP' : 'CLP'} · Fuente: deltas mensuales existentes, sin recalcular series ausentes.</span></figcaption>
    <div className="ip-horizontal-scroll"><div className="ip-chart ip-movement-chart" style={{ height: Math.max(280, data.length * 42) }} role="img" aria-label={`Ranking divergente de movimientos de ${metricLabel}. La alternativa tabular contiene valores y respaldo.`}><ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout="vertical" margin={{ top: 8, right: 28, bottom: 8, left: 12 }}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} /><XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={value => formatCompact(Number(value), unit)} /><YAxis type="category" dataKey="nombre" width={190} tick={{ fontSize: 11 }} tickFormatter={value => String(value).length > 30 ? `${String(value).slice(0, 29)}…` : String(value)} /><ReferenceLine x={0} stroke="var(--p-ink)" /><Tooltip formatter={value => formatValue(typeof value === 'number' ? value : null, unit)} /><Bar dataKey="delta" name="Delta mensual existente" isAnimationActive={false} onClick={selectMovement} cursor="pointer">{data.map(row => <Cell key={row.registro_derivado_id} fill={row.delta < 0 ? 'var(--trace-ink)' : 'var(--accent)'} />)}</Bar></BarChart></ResponsiveContainer></div></div>
    <div className="ip-chart-legend"><span><i style={{ background: 'var(--accent)' }} />Alzas</span><span><i style={{ background: 'var(--trace-ink)' }} />Caídas</span><span>Hasta cinco por signo; seleccione una barra para abrir el perfil.</span></div>
    <details className="ip-table-alternative"><summary>Ver ranking tabular y respaldo documental</summary><div className="table-scroll"><table><thead><tr><th>Cuenta</th><th>Delta existente</th><th>Corte base</th><th>Respaldo</th></tr></thead><tbody>{rows.map(row => <tr key={row.registro_derivado_id}><td><Link to={accountLink({ id: row.cuenta_id }, { anio: period.slice(0, 4), metrica: metric, serie: 'delta' })}>{row.codigo_cuenta_pdf} · {row.denominacion_pdf}</Link></td><td className="numeric nowrap">{formatValue(row.delta, unit)}</td><td>{row.periodo_previo ? periodLabel(String(row.periodo_previo)) : movementBaseLabel(movements)}</td><td><SourceTrace row={row} /></td></tr>)}</tbody></table></div></details>
  </figure>
}

import { useEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { X } from 'lucide-react'
import type { CategoryValue, MonthlyPoint } from './types'
import { compactClp, formatClp } from './data'
import { MonthStatus } from './components'
import { CATEGORY_COLORS } from './chartColors'

interface MonthlyChartDatum {
  [key: string]: string | number | null
  period: string
  label: string
  total: number | null
}

interface ChartPointerState {
  activeLabel?: string | number
  activeTooltipIndex?: number
}

interface TooltipState {
  point: MonthlyPoint
  code: string | null
}

function chartData(months: MonthlyPoint[]): MonthlyChartDatum[] {
  return months.map(month => {
    const datum: MonthlyChartDatum = { period: month.period, label: month.monthLabel, total: month.totalClp }
    for (const category of month.categories) datum[category.code] = category.valueClp
    return datum
  })
}

function useChartTooltip(months: MonthlyPoint[]) {
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)
  const [pinned, setPinned] = useState(false)
  const cancelHide = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current)
    hideTimer.current = null
  }
  const close = () => {
    cancelHide()
    setTooltip(null)
    setPinned(false)
  }
  const scheduleHide = () => {
    if (pinned) return
    cancelHide()
    hideTimer.current = setTimeout(() => setTooltip(null), 650)
  }
  const locate = (state: ChartPointerState, event: ReactMouseEvent<SVGElement>) => {
    const index = Number(state.activeTooltipIndex ?? -1)
    const target = event.target instanceof Element ? event.target : null
    const axisLabel = target?.closest('.recharts-cartesian-axis-tick')?.textContent?.trim()
    const label = state.activeLabel ?? axisLabel
    const point = months.find(item => item.monthLabel === String(label)) ?? months[index]
    if (!point) return
    const area = target?.closest('[id^="ip3-area-"]')
    const code = area?.id.replace('ip3-area-', '') ?? null
    cancelHide()
    setTooltip({ point, code })
  }
  const move = (state: ChartPointerState, event: ReactMouseEvent<SVGElement>) => { if (!pinned) locate(state, event) }
  const click = (state: ChartPointerState, event: ReactMouseEvent<SVGElement>) => { locate(state, event); setPinned(true) }

  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setTooltip(null); setPinned(false) } }
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('keydown', escape)
      if (hideTimer.current) clearTimeout(hideTimer.current)
    }
  }, [])
  return { tooltip, pinned, move, click, scheduleHide, cancelHide, close }
}

function FixedTooltip({ tooltip, pinned, onEnter, onLeave, onClose }: { tooltip: TooltipState; pinned: boolean; onEnter: () => void; onLeave: () => void; onClose: () => void }) {
  const { point, code } = tooltip
  const category = code ? point.categories.find(item => item.code === code) : null
  return <div className={`ip3-chart-tooltip ip3-chart-detail-panel${category ? ' category' : ''}`} role="region" aria-label={`Detalle de ${point.monthLabel} de ${point.year}`} onMouseEnter={onEnter} onMouseLeave={onLeave}>
    <div className="ip3-tooltip-heading"><div><strong>{point.monthLabel} de {point.year}</strong>{category && <span>{category.code} · {category.name}</span>}</div><button type="button" onClick={onClose} aria-label="Cerrar detalle mensual"><X size={16} aria-hidden="true" /></button></div>
    <MonthStatus point={point} />
    {category ? <div className="ip3-tooltip-category-value"><span>{(category.valueClp ?? 0) < 0 ? 'Disminución que descuenta dentro de la composición neta' : 'Variación mensual de esta raíz'}</span><strong className={category.negative ? 'negative-value' : ''}>{formatClp(category.valueClp)}</strong>{category.pendingAdjustment && <small>Dato oficial con ajuste pendiente; no es validación conforme.</small>}</div> : <>
      <span className="ip3-tooltip-total">Variación total: {formatClp(point.totalClp)}</span>
      <div className="ip3-tooltip-series" aria-label="Valores mensuales por raíz oficial">{point.categories.map((item, index) => <span key={item.code}><i style={{ background: CATEGORY_COLORS[index] }} aria-hidden="true" />{item.code} · {item.name}{item.pendingAdjustment && <em>Ajuste pendiente</em>}<b className={item.negative ? 'negative-value' : ''}>{formatClp(item.valueClp)}</b></span>)}</div>
    </>}
    <small>{point.family} · {point.metric}</small>
    {(point.state !== 'disponible' || point.pendingAdjustment) && <p>{point.pendingNote ?? point.reason}</p>}
    <small className="ip3-tooltip-hint">{pinned ? 'Detalle fijado. Use Esc o el botón de cierre para salir.' : 'Puede desplazarse dentro de este panel. Haga clic en el gráfico para fijarlo.'}</small>
  </div>
}

export function MonthlyCompositionChart({ months, categories, totalColor, mode }: { months: MonthlyPoint[]; categories: CategoryValue[]; totalColor: string; mode: 'areas' | 'trayectoria' }) {
  const data = chartData(months)
  const { tooltip, pinned, move, click, scheduleHide, cancelHide, close } = useChartTooltip(months)
  const [selectedCode, setSelectedCode] = useState<string | null>(null)
  const [hoveredCode, setHoveredCode] = useState<string | null>(null)
  const activeCode = hoveredCode ?? selectedCode
  const categoryColor = (index: number) => CATEGORY_COLORS[index % CATEGORY_COLORS.length]
  const select = (code: string) => setSelectedCode(code)

  return <div className="ip3-chart-shell">
    <div className={`ip3-recharts ip3-area-chart${mode === 'trayectoria' ? ' ip3-trajectory-chart' : ''}`} role="group" aria-label={mode === 'areas' ? 'Composición mensual neta por raíz oficial con variación total destacada.' : 'Trayectoria mensual de variación total. Los vacíos interrumpen la línea.'}>
      {selectedCode && mode === 'areas' && <button type="button" className="ip3-show-all" onClick={() => { setSelectedCode(null); setHoveredCode(null); close() }}>Mostrar todas</button>}
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 24, right: 20, left: 12, bottom: 4 }} stackOffset="none" onMouseMove={move} onMouseLeave={scheduleHide} onClick={click}>
          <CartesianGrid stroke="#dfe4e1" strokeDasharray="3 5" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 12 }} tickLine={false} axisLine={{ stroke: '#b8c4c1' }} />
          <YAxis tickFormatter={compactClp} tick={{ fontSize: 11 }} width={74} tickLine={false} axisLine={false} />
          {mode === 'areas' && categories.map((category, index) => {
            const emphasized = activeCode === category.code
            return <Area id={`ip3-area-${category.code}`} className={`ip3-area-series${emphasized ? ' selected' : ''}`} key={category.code} type="linear" dataKey={category.code} name={`${category.code} · ${category.name}`} stackId="raices" stroke={categoryColor(index)} strokeWidth={emphasized ? 3 : 1.3} fill={categoryColor(index)} fillOpacity={activeCode ? emphasized ? 0.94 : 0.15 : 0.76} connectNulls={false} isAnimationActive={false} onMouseEnter={() => setHoveredCode(category.code)} onMouseLeave={() => setHoveredCode(null)} onClick={() => select(category.code)} />
          })}
          <Line className="ip3-total-overlay" type="linear" dataKey="total" name="Variación total" stroke={totalColor} strokeWidth={mode === 'trayectoria' ? 3 : 4} dot={{ r: mode === 'trayectoria' ? 4 : 3, fill: totalColor, stroke: '#fbfcf9', strokeWidth: 1.5 }} activeDot={{ r: 6 }} connectNulls={false} isAnimationActive={false} pointerEvents={mode === 'areas' ? 'none' : 'auto'} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
    {tooltip && <FixedTooltip tooltip={tooltip} pinned={pinned} onEnter={cancelHide} onLeave={scheduleHide} onClose={close} />}
    {mode === 'areas' && <><p className="ip3-legend-help" id="ip3-legend-instructions">Pase el cursor sobre un área para ver solo esa raíz; use el eje de meses para abrir la lista completa. El detalle se fija al hacer clic.</p><div className="ip3-area-legend" aria-label="Leyenda interactiva de raíces oficiales" aria-describedby="ip3-legend-instructions">{categories.map((category, index) => <button type="button" key={category.code} className={activeCode === category.code ? 'active' : ''} aria-pressed={selectedCode === category.code} aria-label={`Destacar ${category.code} ${category.name}`} onClick={() => select(category.code)} onMouseEnter={() => setHoveredCode(category.code)} onMouseLeave={() => setHoveredCode(null)} onFocus={() => setHoveredCode(category.code)} onBlur={() => setHoveredCode(null)}><i style={{ backgroundColor: categoryColor(index) }} aria-hidden="true" /><b>{category.code}</b><span>{category.name}</span></button>)}</div></>}
  </div>
}

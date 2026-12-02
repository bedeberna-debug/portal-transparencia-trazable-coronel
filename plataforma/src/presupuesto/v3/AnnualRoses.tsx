import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import type { AnnualPoint, BudgetDetail, DetailNode } from './types'
import { compactClp, formatClp, formatShare } from './data'
import { evidenceUrl, itemsOf } from './detailUtils'
import { CATEGORY_COLORS } from './chartColors'
const CENTER_X = 270
const CENTER_Y = 250
const INNER_RADIUS = 47
const OUTER_RADIUS = 178
const LABEL_RADIUS = 218
const SCALE_LABEL_X = 548

interface RoseCategory {
  code: string
  label: string
  name: string
  valueClp: number | null
  support?: string
  inactive?: boolean
  node?: DetailNode
}

interface FlowerProps {
  annual: AnnualPoint
  detail: BudgetDetail | null
  selectedCode: string
  selectedItemCode: string
  onSelect: (code: string) => void
  onSelectItem: (code: string) => void
}

function polarPoint(radius: number, angle: number) {
  const radians = angle * Math.PI / 180
  return { x: CENTER_X + Math.cos(radians) * radius, y: CENTER_Y + Math.sin(radians) * radius }
}

function pointText(point: { x: number; y: number }) {
  return `${point.x.toFixed(2)} ${point.y.toFixed(2)}`
}

function roseSegmentPath(startAngle: number, endAngle: number, radius: number) {
  const innerStart = polarPoint(INNER_RADIUS, startAngle)
  const outerStart = polarPoint(radius, startAngle)
  const outerEnd = polarPoint(radius, endAngle)
  const innerEnd = polarPoint(INNER_RADIUS, endAngle)
  return `M ${pointText(innerStart)} L ${pointText(outerStart)} A ${radius} ${radius} 0 0 1 ${pointText(outerEnd)} L ${pointText(innerEnd)} A ${INNER_RADIUS} ${INNER_RADIUS} 0 0 0 ${pointText(innerStart)} Z`
}

function largestVisible(categories: RoseCategory[]): RoseCategory | null {
  return categories.reduce<RoseCategory | null>((largest, item) => (item.valueClp ?? -1) > (largest?.valueClp ?? -1) ? item : largest, null)
}

function RosePanel({ annual, mode, categories, centerValue, selectedCode, rootCode, onSelect }: { annual: AnnualPoint; mode: 'raices' | 'items'; categories: RoseCategory[]; centerValue: number | null; selectedCode: string; rootCode: string; onSelect: (code: string) => void }) {
  const max = Math.max(...categories.map(item => Math.abs(item.valueClp ?? 0)), 1)
  const step = categories.length ? 360 / categories.length : 360
  const selected = categories.find(item => item.code === selectedCode) ?? largestVisible(categories)
  const selectedIndex = Math.max(0, categories.findIndex(item => item.code === selected?.code))
  const selectedColor = CATEGORY_COLORS[selectedIndex % CATEGORY_COLORS.length]
  const centerLabel = compactClp(centerValue)
  const scales = [0.25, 0.5, 1].map(share => ({
    share,
    radius: INNER_RADIUS + 18 + (OUTER_RADIUS - INNER_RADIUS - 18) * Math.sqrt(share),
  }))

  return <section className={`ip3-rose-canvas ip3-rose-${mode}`} aria-labelledby={`ip3-rose-${mode}-title`}>
    <div className="ip3-rose-panel-heading"><span>{mode === 'raices' ? 'Primera rosa · nivel 1' : `Segunda rosa · raíz ${rootCode}`}</span><h3 id={`ip3-rose-${mode}-title`}>{mode === 'raices' ? 'Raíces oficiales' : 'Ítems que componen la raíz'}</h3><p>{mode === 'raices' ? 'Seleccione una raíz para actualizar la segunda rosa y la ficha compartida.' : 'Seleccione un ítem para destacarlo y llevarlo al selector de evidencia.'}</p>{selected && <p className="ip3-rose-selection" style={{ color: selectedColor }} aria-live="polite"><span>Seleccionado</span><b>{selected.code} · {selected.name}</b><strong>{formatClp(selected.valueClp)}</strong></p>}</div>
    {categories.length ? <svg viewBox="0 0 620 500" role="group" aria-label={mode === 'raices' ? `Rosa de distribución anual ${annual.year} por raíces.` : `Rosa de ítems de la raíz ${rootCode} en ${annual.year}.`}>
      <g aria-hidden="true">
        {scales.map(({ radius }) => <circle key={radius} cx={CENTER_X} cy={CENTER_Y} r={radius} className="ip3-rose-guide" />)}
        {categories.map((category, index) => {
          const angle = -90 + index * step
          const start = polarPoint(INNER_RADIUS, angle)
          const end = polarPoint(OUTER_RADIUS, angle)
          return <line key={category.code} x1={start.x} y1={start.y} x2={end.x} y2={end.y} className="ip3-rose-radial-guide" />
        })}
      </g>
      {categories.map((category, index) => {
        const value = category.valueClp
        const radius = value === null ? INNER_RADIUS + 8 : value === 0 ? INNER_RADIUS + 3 : INNER_RADIUS + 18 + (OUTER_RADIUS - INNER_RADIUS - 18) * Math.sqrt(Math.abs(value) / max)
        const startAngle = -90 + index * step + Math.min(1.6, step / 5)
        const endAngle = -90 + (index + 1) * step - Math.min(1.6, step / 5)
        const middleAngle = (startAngle + endAngle) / 2
        const label = polarPoint(LABEL_RADIUS, middleAngle)
        const leaderStart = polarPoint(Math.min(radius + 7, OUTER_RADIUS + 3), middleAngle)
        const leaderEnd = polarPoint(LABEL_RADIUS - 14, middleAngle)
        const isSelected = selected?.code === category.code
        const title = `${category.code} ${category.name}: ${formatClp(value)}; ${formatShare(value, centerValue ?? 0)}`
        const anchor = Math.abs(label.x - CENTER_X) < 12 ? 'middle' : label.x > CENTER_X ? 'start' : 'end'
        const showLabel = categories.length <= 24 || isSelected || index % 2 === 0
        return <g key={category.code} className={`ip3-rose-segment${isSelected ? ' selected' : ''}${value === null ? ' empty' : ''}${(value ?? 0) < 0 ? ' negative' : ''}`} role="button" tabIndex={0} aria-label={title} aria-pressed={isSelected} onClick={() => onSelect(category.code)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(category.code) } }}>
          <title>{title}</title>
          <path className="ip3-rose-segment-path" d={roseSegmentPath(startAngle, endAngle, radius)} fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]} />
          {showLabel && <><line x1={leaderStart.x} y1={leaderStart.y} x2={leaderEnd.x} y2={leaderEnd.y} className="ip3-rose-label-leader" /><text x={label.x} y={label.y} textAnchor={anchor} dominantBaseline="central" className="ip3-rose-code">{category.label}</text></>}
        </g>
      })}
      <g className="ip3-rose-scale-overlay" aria-hidden="true">
        {scales.map(({ share, radius }) => {
          const y = CENTER_Y - radius
          return <g key={share}><line x1={CENTER_X} y1={y} x2={SCALE_LABEL_X - 12} y2={y} className="ip3-rose-scale-connector" /><text x={SCALE_LABEL_X} y={y - 2} className="ip3-rose-scale-label">{compactClp(max * share)}</text><text x={SCALE_LABEL_X} y={y + 11} className="ip3-rose-scale-share">{share * 100} %</text></g>
        })}
      </g>
      <circle cx={CENTER_X} cy={CENTER_Y} r={INNER_RADIUS - 2} className="ip3-rose-center" />
      <text x={CENTER_X} y={CENTER_Y + 4} textAnchor="middle" className="ip3-rose-total" textLength={centerLabel.length > 10 ? 74 : undefined} lengthAdjust="spacingAndGlyphs">{centerLabel}</text>
    </svg> : <p className="ip3-rose-empty">{mode === 'items' ? 'La desagregación por ítems estará disponible al cargar el detalle anual. Si la raíz no tiene actividad visible, active el criterio superior.' : 'No hay raíces con actividad bajo el criterio actual.'}</p>}
  </section>
}

function AnnualRootDetail({ annual, detail, roots, items, selectedCode, activeItemCode, onSelect, onSelectItem }: { annual: AnnualPoint; detail: BudgetDetail | null; roots: RoseCategory[]; items: RoseCategory[]; selectedCode: string; activeItemCode: string; onSelect: (code: string) => void; onSelectItem: (code: string) => void }) {
  const root = roots.find(item => item.code === selectedCode) ?? roots[0]
  const rootNode = detail?.annual.roots.find(item => item.code === selectedCode)
  const [evidenceCode, setEvidenceCode] = useState(activeItemCode || selectedCode)
  const breakdownRef = useRef<HTMLDivElement | null>(null)
  const selectedItemRef = useRef<HTMLLIElement | null>(null)
  useEffect(() => {
    const breakdown = breakdownRef.current
    const selectedItem = selectedItemRef.current
    if (!breakdown || !selectedItem) return
    const breakdownBounds = breakdown.getBoundingClientRect()
    const itemBounds = selectedItem.getBoundingClientRect()
    const breakdownStyle = window.getComputedStyle(breakdown)
    const paddingTop = Number.parseFloat(breakdownStyle.paddingTop) || 0
    const paddingBottom = Number.parseFloat(breakdownStyle.paddingBottom) || 0
    const contentOffset = itemBounds.top - breakdownBounds.top + breakdown.scrollTop
    const innerHeight = breakdown.clientHeight - paddingTop - paddingBottom
    const targetOffset = paddingTop + (innerHeight - selectedItem.offsetHeight) / 2
    const maxScroll = Math.max(0, breakdown.scrollHeight - breakdown.clientHeight)
    const nextTop = Math.min(maxScroll, Math.max(0, contentOffset - targetOffset))
    breakdown.scrollTo({ top: nextTop, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [activeItemCode])
  const evidenceNode = evidenceCode === selectedCode ? rootNode : items.find(item => item.code === evidenceCode)?.node
  const rootColor = CATEGORY_COLORS[Math.max(0, roots.findIndex(item => item.code === selectedCode)) % CATEGORY_COLORS.length]
  if (!root) return null

  return <aside className="ip3-category-detail ip3-shared-root-detail" aria-live="polite" aria-label={`Ficha de la raíz ${root.code}`}>
    <div className="ip3-shared-root-summary">
      <span className="overline">Ficha compartida · raíz seleccionada</span>
      <div className="ip3-category-title"><span style={{ backgroundColor: rootColor }}>{root.code}</span><h3>{root.name}</h3></div>
      <strong className="ip3-category-value">{formatClp(root.valueClp)}</strong>
      <span className="ip3-category-share">{formatShare(root.valueClp, annual.totalClp)}</span>
      {root.support && <p>{root.support}</p>}
    </div>
    {rootNode && <div className="ip3-subtitle-breakdown" ref={breakdownRef}>{rootNode.children.map(subtitle => {
      const subtitleItems = subtitle.level === 3 ? [subtitle] : subtitle.children.filter(item => item.level === 3)
      return <section key={subtitle.code}>
        {subtitle.level === 2 && <h4><span>Subtítulo {subtitle.code} · {subtitle.name}</span><strong>{formatClp(subtitle.valueClp)}</strong></h4>}
        <ul>{subtitleItems.map(item => <li key={item.code} ref={item.code === activeItemCode ? selectedItemRef : undefined}><button type="button" className={item.code === activeItemCode ? 'active' : ''} aria-pressed={item.code === activeItemCode} onClick={() => onSelectItem(item.code)}><span><b>{item.code}</b>{item.name}</span><strong>{formatClp(item.valueClp)}</strong></button></li>)}</ul>
      </section>
    })}</div>}
    <div className="ip3-evidence-selectors">
      <label>Raíz que se está explorando<select aria-label="Raíz que se está explorando" value={selectedCode} onChange={event => onSelect(event.target.value)}>{roots.map(item => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}</select></label>
      <label>Ubicación de evidencia anual<select aria-label="Ubicación de evidencia anual" value={evidenceCode} onChange={event => setEvidenceCode(event.target.value)}><option value={selectedCode}>Raíz {selectedCode} · {root.name}</option>{items.length > 0 && <optgroup label="Ítems de la raíz">{items.map(item => <option key={item.code} value={item.code}>{item.code} · {item.name}</option>)}</optgroup>}</select></label>
      <a className="button secondary small" href={evidenceUrl(annual.documentUrl, evidenceNode)} target="_blank" rel="noreferrer">Abrir evidencia de diciembre de {annual.year} <ArrowUpRight size={14} aria-hidden="true" /></a>
    </div>
  </aside>
}

export function AnnualFlower({ annual, detail, selectedCode, selectedItemCode, onSelect, onSelectItem }: FlowerProps) {
  const [showInactive, setShowInactive] = useState(false)
  const rootNode = detail?.annual.roots.find(item => item.code === selectedCode)
  const roots: RoseCategory[] = detail ? detail.annual.roots.map(node => ({
    code: node.code, label: node.code, name: node.name, valueClp: node.valueClp,
    support: annual.categories.find(category => category.code === node.code)?.support,
    inactive: node.inactive, node,
  })) : annual.categories.map(category => ({ ...category, label: category.code }))
  const items: RoseCategory[] = itemsOf(rootNode).map(node => ({ code: node.code, label: node.code.split('.').at(-1) ?? node.code, name: node.name, valueClp: node.valueClp, inactive: node.inactive, node }))
  const visibleRoots = roots.filter(category => showInactive || !category.inactive)
  const visibleItems = items.filter(category => showInactive || !category.inactive)
  const activeItemCode = visibleItems.some(item => item.code === selectedItemCode) ? selectedItemCode : largestVisible(visibleItems)?.code ?? ''
  const root = roots.find(item => item.code === selectedCode)

  return <div className="ip3-annual-explorer">
    <div className="ip3-rose-toolbar">
      <label><input type="checkbox" checked={showInactive} onChange={event => setShowInactive(event.target.checked)} /> Mostrar partidas sin actividad histórica</label>
      <details className="ip3-rose-legend-toggle">
        <summary>Leyendas y criterio <ChevronDown size={14} aria-hidden="true" /></summary>
        <div className="ip3-rose-legend-panel">
          <article><strong>Total anual ESP</strong><p>Radio con escala de raíz cuadrada. Las líneas horizontales punteadas llevan las referencias de 25 %, 50 % y 100 % fuera de los sectores.</p></article>
          <article><strong>Raíz {selectedCode} · ESP</strong><p>La segunda rosa expresa sus ítems con el mismo criterio de escala y referencias de cuantía.</p></article>
          <article><strong>Partidas sin actividad histórica</strong><p>Se ocultan solo los acumulados y variaciones disponibles que son siempre cero. Los montos positivos constantes permanecen visibles.</p></article>
        </div>
      </details>
    </div>
    <div className="ip3-dual-roses">
      <RosePanel annual={annual} mode="raices" categories={visibleRoots} centerValue={annual.totalClp} selectedCode={selectedCode} rootCode={selectedCode} onSelect={onSelect} />
      <RosePanel annual={annual} mode="items" categories={visibleItems} centerValue={root?.valueClp ?? null} selectedCode={activeItemCode} rootCode={selectedCode} onSelect={onSelectItem} />
    </div>
    <AnnualRootDetail key={`${selectedCode}:${activeItemCode}`} annual={annual} detail={detail} roots={roots} items={items} selectedCode={selectedCode} activeItemCode={activeItemCode} onSelect={onSelect} onSelectItem={onSelectItem} />
  </div>
}

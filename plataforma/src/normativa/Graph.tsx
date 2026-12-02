import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { drag } from 'd3-drag'
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'
import type { Simulation, SimulationLinkDatum, SimulationNodeDatum } from 'd3-force'
import { select } from 'd3-selection'
import { zoom, zoomIdentity, zoomTransform } from 'd3-zoom'
import type { ZoomBehavior } from 'd3-zoom'
import { Crosshair, Maximize2, Minus, Plus, RotateCcw } from 'lucide-react'
import type { UnitPresentationContext } from './unitPresentation'
import type { Disposicion, DocumentoNormativa, Relacion, VersionDocumental } from './types'

export type GraphNodeCategory = 'root' | 'authority' | 'direction' | 'department' | 'office' | 'section' | 'other' | 'special' | 'transversal'
export type GraphRelationKind = 'dependency' | 'authority' | 'administrative' | 'inclusion'
export type GraphNodeData = {
  title: string
  subtitle: string
  kind: 'unit'
  category: GraphNodeCategory
  selected: boolean
  context?: UnitPresentationContext
  contextLabel?: string
  note?: string
  historical?: boolean
  onSelect: () => void
}
export interface GraphEdgeDescriptor {
  id: string
  source: string
  target: string
  label: string
  kind: GraphRelationKind
  relation?: Relacion
  sourceLabel: string
  targetLabel: string
  direction: string
  version: VersionDocumental
  document?: DocumentoNormativa
  disposition?: Disposicion
  observations?: string
  historical?: boolean
  presentationOnly?: boolean
}
type DescriptorNode = { id: string; data: GraphNodeData }
export interface GraphDescriptor {
  nodes: DescriptorNode[]
  edges: GraphEdgeDescriptor[]
  selectedUnitId: string
  selectedEdgeId: string | null
  centerRequest: number
}
interface ForceNode extends SimulationNodeDatum {
  id: string
  data: GraphNodeData
  component: number
}
interface ForceLink extends SimulationLinkDatum<ForceNode> {
  id: string
  kind: GraphRelationKind
  label: string
}

const ROOT_ID = 'uni_municipalidad_coronel'
export const graphCategoryLabels: Record<GraphNodeCategory, string> = {
  root: 'Ente municipal',
  authority: 'Autoridad municipal',
  direction: 'Dirección',
  department: 'Departamento',
  office: 'Oficina',
  section: 'Sección',
  special: 'Órgano de régimen especial',
  transversal: 'Coordinación transversal',
  other: 'Otra unidad documentada',
}
const categoryOrder: GraphNodeCategory[] = ['root', 'authority', 'direction', 'department', 'office', 'section', 'special', 'transversal', 'other']
const categoryColors: Record<GraphNodeCategory, string> = {
  root: '#143d6d',
  authority: '#9a4f12',
  direction: '#176b87',
  department: '#2d7b63',
  office: '#74539b',
  section: '#a05b78',
  special: '#b07a16',
  transversal: '#247a78',
  other: '#5f6f7d',
}
const categoryRadii: Record<GraphNodeCategory, number> = { root: 11, authority: 9, direction: 8.5, department: 7.5, office: 7, section: 6.5, special: 8.5, transversal: 8.5, other: 7 }
const relationLabels: Record<GraphRelationKind, string> = { dependency: 'Dependencia jerárquica', authority: 'Autoridad y dirección administrativa', administrative: 'Dependencia administrativa', inclusion: 'Inclusión en el universo municipal' }
const relationOrder: GraphRelationKind[] = ['dependency', 'authority', 'administrative', 'inclusion']
const relationColors: Record<GraphRelationKind, string> = { dependency: '#143d6d', authority: '#9a4f12', administrative: '#8a5514', inclusion: '#247a78' }
const allCategories = new Set<GraphNodeCategory>(categoryOrder)
const allRelations = new Set<GraphRelationKind>(relationOrder)

function hash(value: string) {
  let result = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index)
    result = Math.imul(result, 16777619)
  }
  return (result >>> 0) / 4294967295
}
const LABEL_LINE_LENGTH = 26
function labelLines(value: string) {
  const words = value.trim().split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''
  let index = 0
  while (index < words.length && lines.length < 2) {
    const word = words[index]
    const candidate = current ? `${current} ${word}` : word
    if (candidate.length <= LABEL_LINE_LENGTH) {
      current = candidate
      index += 1
      continue
    }
    if (current) {
      lines.push(current)
      current = ''
      continue
    }
    lines.push(word.slice(0, LABEL_LINE_LENGTH))
    words[index] = word.slice(LABEL_LINE_LENGTH)
  }
  if (current && lines.length < 2) {
    lines.push(current)
    current = ''
  }
  if (index < words.length || current) {
    lines[1] = `${(lines[1] || '').slice(0, LABEL_LINE_LENGTH - 1).trimEnd()}…`
  }
  return lines.length ? lines : ['']
}

export default function NormativeGraph({ descriptor, onSelectEdge }: { descriptor: GraphDescriptor; onSelectEdge: (id: string | null) => void }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const simulationRef = useRef<Simulation<ForceNode, ForceLink> | null>(null)
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null)
  const forceNodesRef = useRef<ForceNode[]>([])
  const positionCache = useRef(new Map<string, { x: number; y: number }>())
  const fitViewRef = useRef<() => void>(() => undefined)
  const centerSelectionRef = useRef<() => void>(() => undefined)
  const dragMovedRef = useRef(false)
  const [activeCategories, setActiveCategories] = useState<Set<GraphNodeCategory>>(() => new Set(allCategories))
  const [activeRelations, setActiveRelations] = useState<Set<GraphRelationKind>>(() => new Set(allRelations))
  const [showLabels, setShowLabels] = useState(false)
  const [dimmingDisabled, setDimmingDisabled] = useState(true)
  const [resetKey, setResetKey] = useState(0)
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 })
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [graphStatus, setGraphStatus] = useState<'estabilizando' | 'estabilizado' | 'estático'>('estabilizando')
  const [stabilizationMs, setStabilizationMs] = useState<number | null>(null)

  const visibleDescriptorNodes = useMemo(() => descriptor.nodes.filter(node => activeCategories.has(node.data.category)), [descriptor.nodes, activeCategories])
  const visibleNodeIds = useMemo(() => new Set(visibleDescriptorNodes.map(node => node.id)), [visibleDescriptorNodes])
  const visibleDescriptorEdges = useMemo(() => descriptor.edges.filter(edge => activeRelations.has(edge.kind) && visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target)), [descriptor.edges, activeRelations, visibleNodeIds])
  const selectedExcluded = !visibleNodeIds.has(descriptor.selectedUnitId)
  const layoutKey = useMemo(() => `${resetKey}:${canvasSize.width}x${canvasSize.height}:${visibleDescriptorNodes.map(node => node.id).join('|')}:${visibleDescriptorEdges.map(edge => edge.id).join('|')}`, [resetKey, canvasSize, visibleDescriptorNodes, visibleDescriptorEdges])
  const layoutRef = useRef({ nodes: visibleDescriptorNodes, edges: visibleDescriptorEdges })
  const selectEdgeRef = useRef(onSelectEdge)
  const selectedUnitRef = useRef(descriptor.selectedUnitId)
  const selectNodeRef = useRef<(node: ForceNode) => void>(() => undefined)

  useEffect(() => { selectEdgeRef.current = onSelectEdge }, [onSelectEdge])
  useEffect(() => { selectedUnitRef.current = descriptor.selectedUnitId }, [descriptor.selectedUnitId])
  useEffect(() => { layoutRef.current = { nodes: visibleDescriptorNodes, edges: visibleDescriptorEdges } }, [visibleDescriptorNodes, visibleDescriptorEdges])
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const update = () => {
      const bounds = container.getBoundingClientRect()
      setCanvasSize({ width: Math.max(1, Math.round(bounds.width)), height: Math.max(1, Math.round(bounds.height)) })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  const focusId = descriptor.selectedEdgeId || descriptor.selectedUnitId
  const focusActive = Boolean(focusId) && !dimmingDisabled
  const neighbors = useMemo(() => {
    const result = new Set<string>()
    if (!focusId) return result
    if (descriptor.selectedEdgeId) {
      const edge = descriptor.edges.find(item => item.id === descriptor.selectedEdgeId)
      if (edge) { result.add(edge.source); result.add(edge.target) }
      return result
    }
    result.add(descriptor.selectedUnitId)
    for (const edge of visibleDescriptorEdges) {
      if (edge.source === descriptor.selectedUnitId) result.add(edge.target)
      if (edge.target === descriptor.selectedUnitId) result.add(edge.source)
    }
    return result
  }, [descriptor.edges, descriptor.selectedEdgeId, descriptor.selectedUnitId, focusId, visibleDescriptorEdges])

  const selectNode = useCallback((node: ForceNode) => {
    if (node.id === descriptor.selectedUnitId) setDimmingDisabled(current => !current)
    else setDimmingDisabled(false)
    selectEdgeRef.current(null)
    node.data.onSelect()
  }, [descriptor.selectedUnitId])
  useEffect(() => { selectNodeRef.current = selectNode }, [selectNode])

  useEffect(() => {
    const svgElement = svgRef.current
    const { width, height } = canvasSize
    if (!svgElement || !width || !height) return
    const started = performance.now()
    const current = layoutRef.current
    const svg = select(svgElement)
    svg.selectAll('*').remove()
    svg.attr('viewBox', `0 0 ${width} ${height}`)
    setGraphStatus(reducedMotion ? 'estático' : 'estabilizando')
    setStabilizationMs(null)

    const viewport = svg.append('g').attr('class', 'norm-graph-viewport')
    let currentScale = 0.55
    let labelsReady = false
    let renderPositions: () => void = () => undefined
    const zoomBehavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.12, 4])
      .on('zoom', event => {
        currentScale = event.transform.k
        viewport.attr('transform', event.transform)
        renderPositions()
        if (labelsReady) resolveLabelVisibility()
      })
    zoomRef.current = zoomBehavior
    svg.call(zoomBehavior)
    svg.call(zoomBehavior.transform, zoomIdentity.translate(width / 2, height / 2).scale(0.55).translate(-width / 2, -height / 2))
    svg.on('click.graph', (event: MouseEvent) => {
      if (event.defaultPrevented) return
      setDimmingDisabled(true)
      selectEdgeRef.current(null)
    })

    const defs = svg.append('defs')
    defs.selectAll('marker').data(relationOrder).join('marker')
      .attr('id', kind => `municipal-arrow-${kind}`)
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 17)
      .attr('refY', 0)
      .attr('markerWidth', 5)
      .attr('markerHeight', 5)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', kind => relationColors[kind])

    const adjacency = new Map<string, string[]>()
    current.nodes.forEach(node => adjacency.set(node.id, []))
    current.edges.forEach(edge => {
      adjacency.get(edge.source)?.push(edge.target)
      adjacency.get(edge.target)?.push(edge.source)
    })
    const componentById = new Map<string, number>()
    const componentSizes = new Map<number, number>()
    let component = 0
    for (const node of current.nodes) {
      if (componentById.has(node.id)) continue
      const stack = [node.id]
      let size = 0
      while (stack.length) {
        const id = stack.pop()!
        if (componentById.has(id)) continue
        componentById.set(id, component)
        size += 1
        adjacency.get(id)?.forEach(neighbor => stack.push(neighbor))
      }
      componentSizes.set(component, size)
      component += 1
    }
    const mainComponent = [...componentSizes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0
    const forceNodes: ForceNode[] = current.nodes.map((node, index) => {
      const cached = positionCache.current.get(node.id)
      const angle = hash(node.id) * Math.PI * 2
      const radius = node.id === ROOT_ID ? 0 : 70 + Math.sqrt(index + 1) * 95
      const initial = cached || { x: width / 2 + Math.cos(angle) * radius, y: height / 2 + Math.sin(angle) * radius }
      return { id: node.id, data: node.data, component: componentById.get(node.id) ?? 0, ...initial }
    })
    const links: ForceLink[] = current.edges.map(edge => ({ id: edge.id, source: edge.source, target: edge.target, kind: edge.kind, label: edge.label }))
    forceNodesRef.current = forceNodes
    const simulation = forceSimulation<ForceNode>(forceNodes).stop()
      .force('link', forceLink<ForceNode, ForceLink>(links).id(node => node.id).distance(150).strength(0.38))
      .force('charge', forceManyBody<ForceNode>().strength(-650).distanceMax(1700))
      .force('center', forceCenter(width / 2, height / 2))
      .force('collision', forceCollide<ForceNode>(26).iterations(2))
      .force('satellite-x', forceX<ForceNode>(width / 2).strength(node => node.component === mainComponent ? 0 : 0.06))
      .force('satellite-y', forceY<ForceNode>(height / 2).strength(node => node.component === mainComponent ? 0 : 0.06))
      .alpha(0.9)
      .alphaDecay(0.035)
      .velocityDecay(0.46)
    simulationRef.current = simulation

    const link = viewport.append('g').attr('class', 'norm-graph-links').selectAll<SVGGElement, ForceLink>('g').data(links, edge => edge.id).join('g')
      .attr('class', edge => `norm-graph-edge norm-edge-${edge.kind}`)
      .attr('data-id', edge => edge.id)
      .attr('data-relation-kind', edge => edge.kind)
    link.append('line').attr('class', 'norm-edge-visible')
      .attr('stroke', edge => relationColors[edge.kind])
      .attr('marker-end', edge => `url(#municipal-arrow-${edge.kind})`)
    link.append('line').attr('class', 'norm-edge-interaction')
      .attr('stroke', 'transparent')
      .attr('stroke-width', 18)
      .on('click', (event: MouseEvent, edge: ForceLink) => {
        event.stopPropagation()
        setDimmingDisabled(false)
        selectEdgeRef.current(edge.id)
      })
    link.append('text').attr('class', 'norm-edge-label').attr('text-anchor', 'middle').text(edge => edge.label)
    link.on('mouseenter', function () { select(this).classed('hovered', true) })
      .on('mouseleave', function () { select(this).classed('hovered', false) })

    const node = viewport.append('g').attr('class', 'norm-graph-nodes').selectAll<SVGGElement, ForceNode>('g').data(forceNodes, forceNode => forceNode.id).join('g')
      .attr('class', forceNode => `norm-graph-node norm-graph-select category-${forceNode.data.category} ${forceNode.data.context || 'standard'}${forceNode.data.historical ? ' historical' : ''}`)
      .attr('data-id', forceNode => forceNode.id)
      .attr('data-category', forceNode => forceNode.data.category)
      .attr('role', 'button')
      .attr('tabindex', 0)
      .attr('aria-pressed', false)
      .attr('aria-label', forceNode => `${forceNode.data.title}. ${graphCategoryLabels[forceNode.data.category]}${forceNode.data.historical ? '. Unidad histórica' : ''}`)
    node.append('circle').attr('class', 'norm-graph-hit-area').attr('r', 22).attr('fill', 'transparent')
    node.append('circle').attr('class', 'norm-graph-selection-ring')
      .attr('r', forceNode => categoryRadii[forceNode.data.category] + 5)
      .attr('fill', 'none')
    node.append('circle').attr('class', 'norm-graph-point')
      .attr('r', forceNode => categoryRadii[forceNode.data.category])
      .attr('fill', forceNode => categoryColors[forceNode.data.category])
    const label = node.append('text').attr('class', 'norm-graph-label')
      .attr('x', forceNode => categoryRadii[forceNode.data.category] + 7)
      .attr('y', forceNode => labelLines(forceNode.data.title).length > 1 ? -4 : 4)
    label.each(function (forceNode) {
      select(this).selectAll('tspan').data(labelLines(forceNode.data.title)).join('tspan')
        .attr('class', 'norm-graph-label-line')
        .attr('x', categoryRadii[forceNode.data.category] + 7)
        .attr('dy', (_, index) => index === 0 ? 0 : '1.15em')
        .text(line => line)
    })
    node.append('title').text(forceNode => `${forceNode.data.title}\n${graphCategoryLabels[forceNode.data.category]}${forceNode.data.historical ? '\nUnidad histórica' : ''}${forceNode.data.note ? `\n${forceNode.data.note}` : ''}`)
    node.on('click', (event: MouseEvent, forceNode: ForceNode) => {
      event.stopPropagation()
      if (dragMovedRef.current) { dragMovedRef.current = false; return }
      selectNodeRef.current(forceNode)
    }).on('keydown', (event: KeyboardEvent, forceNode: ForceNode) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      event.stopPropagation()
      selectNodeRef.current(forceNode)
    })
    node.call(drag<SVGGElement, ForceNode>()
      .clickDistance(5)
      .on('start', (event, forceNode) => {
        dragMovedRef.current = false
        if (!event.active && !reducedMotion) simulation.alphaTarget(0.25).restart()
        forceNode.fx = forceNode.x
        forceNode.fy = forceNode.y
      })
      .on('drag', (event, forceNode) => {
        dragMovedRef.current = true
        forceNode.fx = event.x
        forceNode.fy = event.y
        if (reducedMotion) {
          simulation.tick()
          updatePositions()
        }
      })
      .on('end', (event, forceNode) => {
        if (!event.active) simulation.alphaTarget(0)
        forceNode.fx = null
        forceNode.fy = null
        if (!reducedMotion) simulation.alpha(0.12).restart()
        resolveLabelVisibility()
      }))

    function edgeCoordinates(edge: ForceLink) {
      const source = edge.source as ForceNode
      const target = edge.target as ForceNode
      const sourceX = source.x || 0
      const sourceY = source.y || 0
      const targetX = target.x || 0
      const targetY = target.y || 0
      const dx = targetX - sourceX
      const dy = targetY - sourceY
      const distance = Math.max(1, Math.hypot(dx, dy))
      const sourcePadding = (categoryRadii[source.data.category] + 2) / currentScale
      const targetPadding = (categoryRadii[target.data.category] + 12) / currentScale
      return {
        x1: sourceX + dx / distance * sourcePadding,
        y1: sourceY + dy / distance * sourcePadding,
        x2: targetX - dx / distance * targetPadding,
        y2: targetY - dy / distance * targetPadding,
      }
    }
    function updatePositions() {
      link.selectAll<SVGLineElement, ForceLink>('line')
        .attr('x1', edge => edgeCoordinates(edge).x1)
        .attr('y1', edge => edgeCoordinates(edge).y1)
        .attr('x2', edge => edgeCoordinates(edge).x2)
        .attr('y2', edge => edgeCoordinates(edge).y2)
      link.selectAll<SVGTextElement, ForceLink>('text')
        .attr('x', edge => (((edge.source as ForceNode).x || 0) + ((edge.target as ForceNode).x || 0)) / 2)
        .attr('y', edge => ((((edge.source as ForceNode).y || 0) + ((edge.target as ForceNode).y || 0)) / 2) - 5)
      node.attr('transform', forceNode => `translate(${forceNode.x || 0},${forceNode.y || 0})`)
      node.selectAll<SVGCircleElement, ForceNode>('.norm-graph-hit-area').attr('r', 22 / currentScale)
      node.selectAll<SVGCircleElement, ForceNode>('.norm-graph-selection-ring').attr('r', forceNode => (categoryRadii[forceNode.data.category] + 5) / currentScale)
      node.selectAll<SVGCircleElement, ForceNode>('.norm-graph-point').attr('r', forceNode => categoryRadii[forceNode.data.category] / currentScale)
      const labelOffset = (forceNode: ForceNode) => ((forceNode.x || 0) < width / 2 ? -1 : 1) * (categoryRadii[forceNode.data.category] + 7) / currentScale
      const labels = node.selectAll<SVGTextElement, ForceNode>('.norm-graph-label')
        .attr('x', labelOffset)
        .attr('y', forceNode => (labelLines(forceNode.data.title).length > 1 ? -4 : 4) / currentScale)
        .attr('text-anchor', forceNode => (forceNode.x || 0) < width / 2 ? 'end' : 'start')
        .style('font-size', `${12 / currentScale}px`)
      labels.each(function (forceNode) {
        select(this).selectAll('tspan').attr('x', labelOffset(forceNode))
      })
      forceNodes.forEach(forceNode => positionCache.current.set(forceNode.id, { x: forceNode.x || 0, y: forceNode.y || 0 }))
    }
    function resolveLabelVisibility() {
      const canvasBounds = svgRef.current?.getBoundingClientRect()
      if (!canvasBounds) return
      const placed: { left: number; right: number; top: number; bottom: number }[] = []
      const elements = node.selectAll<SVGTextElement, ForceNode>('.norm-graph-label').nodes()
      const priority = (element: SVGTextElement) => {
        const datum = select<SVGTextElement, ForceNode>(element).datum()
        if (datum.id === selectedUnitRef.current) return 0
        if (datum.id === ROOT_ID) return 1
        return datum.data.category === 'direction' ? 2 : 3
      }
      elements.sort((a, b) => priority(a) - priority(b)).forEach(element => {
        const bounds = element.getBoundingClientRect()
        const outside = bounds.left < canvasBounds.left + 3 || bounds.right > canvasBounds.right - 3 || bounds.top < canvasBounds.top + 3 || bounds.bottom > canvasBounds.bottom - 3
        const collides = placed.some(other => bounds.left < other.right + 3 && bounds.right > other.left - 3 && bounds.top < other.bottom + 3 && bounds.bottom > other.top - 3)
        const visible = select<SVGTextElement, ForceNode>(element).datum().id === selectedUnitRef.current || (!outside && !collides)
        element.setAttribute('data-label-visible', String(visible))
        if (visible) placed.push(bounds)
      })
    }
    renderPositions = updatePositions
    function fitView() {
      if (!forceNodes.length) return
      const xs = forceNodes.map(forceNode => forceNode.x || 0)
      const ys = forceNodes.map(forceNode => forceNode.y || 0)
      const minX = Math.min(...xs) - 240
      const maxX = Math.max(...xs) + 240
      const minY = Math.min(...ys) - 60
      const maxY = Math.max(...ys) + 60
      const scale = Math.max(0.12, Math.min(0.95, Math.min(width / Math.max(1, maxX - minX), height / Math.max(1, maxY - minY))))
      const centerX = (minX + maxX) / 2
      const centerY = (minY + maxY) / 2
      svg.call(zoomBehavior.transform, zoomIdentity.translate(width / 2, height / 2).scale(scale).translate(-centerX, -centerY))
    }
    fitViewRef.current = fitView
    centerSelectionRef.current = () => {
      const selected = forceNodesRef.current.find(forceNode => forceNode.id === selectedUnitRef.current)
      if (!selected) return
      const currentZoom = zoomTransform(svgElement)
      const scale = Math.max(0.85, currentZoom.k)
      svg.call(zoomBehavior.transform, zoomIdentity.translate(width / 2, height / 2).scale(scale).translate(-(selected.x || 0), -(selected.y || 0)))
    }
    labelsReady = true
    const finish = () => {
      updatePositions()
      setGraphStatus(reducedMotion ? 'estático' : 'estabilizado')
      setStabilizationMs(Math.round(performance.now() - started))
      fitView()
    }
    simulation.on('tick', updatePositions)
    if (reducedMotion) {
      for (let tick = 0; tick < 300; tick += 1) simulation.tick()
      finish()
    } else {
      simulation.on('end', finish)
      simulation.restart()
    }
    return () => {
      simulation.stop()
      simulation.on('tick', null)
      simulation.on('end', null)
      svg.on('click.graph', null)
      svg.on('.zoom', null)
      zoomRef.current = null
      simulationRef.current = null
    }
  }, [layoutKey, canvasSize, reducedMotion])

  useEffect(() => {
    if (!svgRef.current) return
    const svg = select(svgRef.current)
    svg.selectAll<SVGGElement, ForceNode>('.norm-graph-node')
      .classed('selected', node => node.id === descriptor.selectedUnitId)
      .classed('related', node => focusActive && neighbors.has(node.id))
      .classed('dimmed', node => focusActive && !neighbors.has(node.id))
      .attr('aria-pressed', node => node.id === descriptor.selectedUnitId)
    svg.selectAll<SVGGElement, ForceLink>('.norm-graph-edge')
      .classed('selected', edge => edge.id === descriptor.selectedEdgeId)
      .classed('related', edge => {
        if (!focusActive) return false
        const source = (edge.source as ForceNode).id
        const target = (edge.target as ForceNode).id
        return edge.id === descriptor.selectedEdgeId || (!descriptor.selectedEdgeId && (source === descriptor.selectedUnitId || target === descriptor.selectedUnitId))
      })
      .classed('dimmed', edge => {
        if (!focusActive) return false
        const source = (edge.source as ForceNode).id
        const target = (edge.target as ForceNode).id
        const related = edge.id === descriptor.selectedEdgeId || (!descriptor.selectedEdgeId && (source === descriptor.selectedUnitId || target === descriptor.selectedUnitId))
        return !related
      })
  }, [descriptor.selectedUnitId, descriptor.selectedEdgeId, focusActive, neighbors, graphStatus])
  useEffect(() => {
    select(containerRef.current).classed('show-edge-labels', showLabels)
  }, [showLabels])
  useEffect(() => {
    if (!descriptor.centerRequest) return
    const frame = window.requestAnimationFrame(() => centerSelectionRef.current())
    return () => window.cancelAnimationFrame(frame)
  }, [descriptor.centerRequest])

  function toggleCategory(category: GraphNodeCategory) {
    setActiveCategories(current => {
      const next = new Set(current)
      if (next.has(category)) next.delete(category)
      else next.add(category)
      return next
    })
  }
  function toggleRelation(kind: GraphRelationKind) {
    setActiveRelations(current => {
      const next = new Set(current)
      if (next.has(kind)) next.delete(kind)
      else next.add(kind)
      return next
    })
  }
  function resetPositions() {
    positionCache.current.clear()
    setDimmingDisabled(true)
    selectEdgeRef.current(null)
    setResetKey(current => current + 1)
  }
  const filtersModified = activeCategories.size !== allCategories.size || activeRelations.size !== allRelations.size

  return <div className="norm-map-explorer">
    <div className="norm-map-legend" aria-label="Leyenda y filtros del grafo">
      <fieldset><legend>Tipos de nodo</legend><div className="norm-legend-options">{categoryOrder.map(category => {
        const count = descriptor.nodes.filter(node => node.data.category === category).length
        return <button key={category} className={`norm-legend-node category-${category}`} data-category={category} data-count={count} disabled={!count} aria-pressed={activeCategories.has(category)} onClick={() => toggleCategory(category)}><i aria-hidden="true" style={{ background: categoryColors[category], borderColor: categoryColors[category] }} />{graphCategoryLabels[category]}<span>{count}</span></button>
      })}</div></fieldset>
      <fieldset><legend>Tipos de relación</legend><div className="norm-legend-options">{relationOrder.map(kind => {
        const count = descriptor.edges.filter(edge => edge.kind === kind).length
        return <button key={kind} className={`norm-legend-relation relation-${kind}`} data-relation-kind={kind} data-count={count} disabled={!count} aria-pressed={activeRelations.has(kind)} onClick={() => toggleRelation(kind)}><i aria-hidden="true" />{relationLabels[kind]}<span>{count}</span></button>
      })}</div></fieldset>
      <div className="norm-legend-tools"><button className="button secondary" aria-pressed={showLabels} onClick={() => setShowLabels(current => !current)}>{showLabels ? 'Ocultar' : 'Mostrar'} etiquetas de aristas</button><button className="button secondary" disabled={!filtersModified} onClick={() => { setActiveCategories(new Set(allCategories)); setActiveRelations(new Set(allRelations)) }}><RotateCcw size={15} />Restablecer filtros</button></div>
      <p>Cada punto es una unidad municipal. Arrastre los nodos, use la rueda o la pinza para acercar y desplace el lienzo. Seleccione una unidad para destacar sus conexiones inmediatas y abrir su ficha. Para evitar solapamientos, algunas etiquetas se ocultan al alejar; acerque, enfoque o seleccione el punto para leerlas.</p>
      <p><strong>La posición no expresa jerarquía.</strong> Las líneas continuas muestran dependencia; la conexión Municipalidad–Alcaldía representa autoridad y dirección administrativa sin crear una dependencia canónica. El trazo administrativo y la inclusión municipal se distinguen por su estilo y etiqueta. Las unidades históricas conservan su color y añaden un contorno punteado.</p>
      {selectedExcluded && <p className="norm-filter-warning" role="status">La unidad seleccionada queda fuera del grafo por los filtros de nodo. Su ficha y sus conexiones permanecen disponibles.</p>}
    </div>
    <div className="norm-graph-canvas" ref={containerRef} data-graph-state={graphStatus} data-stabilization-ms={stabilizationMs ?? undefined} data-node-count={visibleDescriptorNodes.length} data-edge-count={visibleDescriptorEdges.length}>
      <svg ref={svgRef} className="norm-force-svg" role="group" aria-label="Grafo dinámico de unidades municipales">
        <desc>Red de unidades municipales basada en fuerzas. Los nodos son puntos de colores operables con Enter o Espacio. La lista textual de conexiones del inspector ofrece una alternativa accesible.</desc>
      </svg>
      <div className="norm-zoom-controls" aria-label="Controles del grafo">
        <button aria-label="Acercar grafo" onClick={() => { if (svgRef.current && zoomRef.current) select(svgRef.current).call(zoomRef.current.scaleBy, 1.3) }}><Plus size={18} /></button>
        <button aria-label="Alejar grafo" onClick={() => { if (svgRef.current && zoomRef.current) select(svgRef.current).call(zoomRef.current.scaleBy, 1 / 1.3) }}><Minus size={18} /></button>
        <button aria-label="Ajustar vista del grafo" onClick={() => fitViewRef.current()}><Maximize2 size={18} /></button>
        <button aria-label="Centrar unidad seleccionada" disabled={selectedExcluded} onClick={() => centerSelectionRef.current()}><Crosshair size={18} /></button>
        <button aria-label="Restablecer posiciones" onClick={resetPositions}><RotateCcw size={18} /></button>
      </div>
    </div>
    <output className="norm-graph-performance" aria-live="polite">{visibleDescriptorNodes.length} nodos y {visibleDescriptorEdges.length} aristas visibles · {graphStatus === 'estabilizando' ? 'estabilizando posiciones' : graphStatus === 'estático' ? 'posiciones calculadas sin animación' : 'simulación detenida tras estabilizarse'}{stabilizationMs !== null ? ` · ${stabilizationMs} ms de ${reducedMotion ? 'cálculo estático' : 'montaje y estabilización'}` : ''}.</output>
  </div>
}

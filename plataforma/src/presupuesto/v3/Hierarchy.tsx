import { useMemo, useState } from 'react'
import { ArrowUpRight, ChevronDown, FileText } from 'lucide-react'
import { formatClp } from './data'
import type { DetailNode } from './types'

function hasVisibleActivity(node: DetailNode, showInactive: boolean): boolean {
  return showInactive || !node.inactive || node.children.some(child => hasVisibleActivity(child, showInactive))
}

function countInactive(nodes: DetailNode[]): number {
  return nodes.reduce((total, node) => total + (node.inactive ? 1 : 0) + countInactive(node.children), 0)
}

function NodeValue({ node, monthly }: { node: DetailNode; monthly: boolean }) {
  const negative = (node.valueClp ?? 0) < 0
  return <span className="ip3-node-values">
    <strong className={negative ? 'negative-value' : ''}>{formatClp(node.valueClp)}</strong>
    {monthly && <small>Acumulado: {formatClp(node.accumulatedClp)}</small>}
    {node.pendingAdjustment && <small>Dato oficial con ajuste pendiente; no es validación conforme.</small>}
    {negative && <small>Disminución del acumulado; no es un monto anual negativo.</small>}
  </span>
}

function EvidenceLink({ node, documentUrl }: { node: DetailNode; documentUrl: string }) {
  if (node.page === null) return null
  return <a className="ip3-node-evidence" href={`${documentUrl}#page=${node.page}`} target="_blank" rel="noreferrer" title={`Abrir PDF en página ${node.page}; línea ${node.line ?? 'no informada'}`}><FileText size={13} aria-hidden="true" /> p. {node.page}{node.line !== null && ` · l. ${node.line}`}<ArrowUpRight size={12} aria-hidden="true" /></a>
}

function NodeLabel({ node, monthly, documentUrl }: { node: DetailNode; monthly: boolean; documentUrl: string }) {
  return <span className="ip3-node-label"><span className="ip3-node-identity"><b>{node.code}</b><span>{node.name}</span></span><NodeValue node={node} monthly={monthly} /><EvidenceLink node={node} documentUrl={documentUrl} /></span>
}

function HierarchyNode({ node, monthly, documentUrl, showInactive }: { node: DetailNode; monthly: boolean; documentUrl: string; showInactive: boolean }) {
  const children = node.children.filter(child => hasVisibleActivity(child, showInactive))
  if (node.level <= 2) {
    return <section className={`ip3-hierarchy-group level-${node.level}`}>
      <NodeLabel node={node} monthly={monthly} documentUrl={documentUrl} />
      {children.length > 0 && <div className="ip3-hierarchy-children">{children.map(child => <HierarchyNode key={child.code} node={child} monthly={monthly} documentUrl={documentUrl} showInactive={showInactive} />)}</div>}
    </section>
  }
  if (children.length) {
    return <details className={`ip3-hierarchy-item level-${node.level}`}>
      <summary><ChevronDown size={16} aria-hidden="true" /><NodeLabel node={node} monthly={monthly} documentUrl={documentUrl} /><span className="ip3-node-count">{children.length} {node.level === 3 ? 'asignaciones' : 'subasignaciones'}</span></summary>
      <div className="ip3-hierarchy-children">{children.map(child => <HierarchyNode key={child.code} node={child} monthly={monthly} documentUrl={documentUrl} showInactive={showInactive} />)}</div>
    </details>
  }
  return <div className={`ip3-hierarchy-leaf level-${node.level}`}><NodeLabel node={node} monthly={monthly} documentUrl={documentUrl} /></div>
}

export function HierarchyTree({ roots, documentUrl, monthly = false, selectedRootCode }: { roots: DetailNode[]; documentUrl: string; monthly?: boolean; selectedRootCode?: string }) {
  const [showInactive, setShowInactive] = useState(false)
  const selectedRoots = useMemo(() => selectedRootCode ? roots.filter(node => node.code === selectedRootCode) : roots, [roots, selectedRootCode])
  const inactiveCount = useMemo(() => countInactive(selectedRoots), [selectedRoots])
  const visibleRoots = selectedRoots.filter(node => hasVisibleActivity(node, showInactive))
  return <div className="ip3-hierarchy">
    <div className="ip3-hierarchy-toolbar"><div><strong>Lectura jerárquica sin doble suma</strong><p>Los montos de cada nivel son los impresos en el documento; no se suman nuevamente sus descendientes.</p></div><label><input type="checkbox" checked={showInactive} onChange={event => setShowInactive(event.target.checked)} /> Mostrar partidas sin actividad histórica ({inactiveCount})</label></div>
    <details className="ip3-filter-explanation"><summary>Criterio de visualización inicial</summary><p>Se omiten las partidas cuyos acumulados anuales y variaciones mensuales disponibles son todos cero o ausentes, siempre que no tengan descendientes activos. Una partida con un monto positivo constante se mantiene visible. Active el control superior para revisar el universo completo.</p></details>
    {visibleRoots.length ? <div className="ip3-hierarchy-tree">{visibleRoots.map(node => <HierarchyNode key={node.code} node={node} monthly={monthly} documentUrl={documentUrl} showInactive={showInactive} />)}</div> : <p className="ip3-hierarchy-empty">No hay partidas con actividad bajo este criterio. Active “Mostrar partidas sin actividad histórica” para revisar los ceros declarados.</p>}
  </div>
}

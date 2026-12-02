import type { DetailNode } from './types'

export function itemsOf(root: DetailNode | undefined): DetailNode[] {
  if (!root) return []
  return root.children.flatMap(subtitle => subtitle.level === 3 ? [subtitle] : subtitle.children.filter(item => item.level === 3))
}

export function findDetailNode(roots: DetailNode[], code: string): DetailNode | undefined {
  for (const root of roots) {
    if (root.code === code) return root
    for (const subtitle of root.children) {
      if (subtitle.code === code) return subtitle
      const item = subtitle.children.find(node => node.code === code)
      if (item) return item
    }
  }
  return undefined
}

export function evidenceUrl(documentUrl: string, node?: DetailNode): string {
  return `${documentUrl}${node?.page ? `#page=${node.page}` : ''}`
}

import { Database, Gauge, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react'

export interface BudgetNavItem {
  to: string
  label: string
  icon: LucideIcon
  end: boolean
  tone: string
}

export const MODULE_PREFIX = '/informacion-presupuestaria'

export const budgetNavigation: BudgetNavItem[] = [
  { to: MODULE_PREFIX, label: 'Inicio', icon: Gauge, end: true, tone: 'tone-home' },
  { to: `${MODULE_PREFIX}/gastos`, label: 'Gastos del municipio', icon: TrendingDown, end: false, tone: 'tone-panel' },
  { to: `${MODULE_PREFIX}/ingresos`, label: 'Ingresos del municipio', icon: TrendingUp, end: false, tone: 'tone-explorer' },
  { to: `${MODULE_PREFIX}/documentos`, label: 'Documentos y datos', icon: Database, end: false, tone: 'tone-changes' },
]

export function isBudgetPath(pathname: string) {
  return pathname === MODULE_PREFIX || pathname.startsWith(`${MODULE_PREFIX}/`)
}

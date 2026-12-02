import { BookOpenCheck, FileClock, Files, Home, Network, SearchCheck } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type NormativaSection = 'inicio' | 'estructura' | 'funciones' | 'documentos' | 'cambios' | 'metodologia'
export interface NormativaNavigationItem {
  id: NormativaSection
  to: string
  label: string
  description: string
  icon: LucideIcon
  tone: string
}

export const normativaNavigation: NormativaNavigationItem[] = [
  { id: 'inicio', to: '/normativa', label: 'Inicio', description: 'Conozca la cobertura, las versiones documentales y los criterios de lectura del módulo.', icon: Home, tone: 'tone-home' },
  { id: 'estructura', to: '/normativa/estructura', label: 'Estructura organizacional', description: 'Recorra dependencias verificadas por versión documental, en árbol o mapa.', icon: Network, tone: 'tone-panel' },
  { id: 'funciones', to: '/normativa/funciones', label: 'Funciones y atribuciones', description: 'Seleccione una unidad y consulte sus funciones contrastadas, con el respaldo en segundo plano.', icon: SearchCheck, tone: 'tone-explorer' },
  { id: 'documentos', to: '/normativa/documentos', label: 'Documentos y normas', description: 'Explore el catálogo único por ámbito, contraste, preservación y relación estructural.', icon: Files, tone: 'tone-estamental' },
  { id: 'cambios', to: '/normativa/estructura?modo=cronologia', label: 'Cambios entre versiones', description: 'Localice la división de 2018 y las cinco incorporaciones de 2025.', icon: FileClock, tone: 'tone-changes' },
  { id: 'metodologia', to: '/normativa/metodologia', label: 'Metodología y vacíos', description: 'Revise exclusiones, anomalías y antecedentes candidatos a solicitud.', icon: BookOpenCheck, tone: 'tone-method' },
]

export function isNormativaSectionActive(section: NormativaSection, pathname: string, search: string) {
  const params = new URLSearchParams(search)
  const chronology = params.get('modo') === 'cronologia'
  const unitRoute = pathname.startsWith('/normativa/unidad/')
  const requestedOrigin = params.get('origen')
  const unitOrigin = ['funciones', 'documentos', 'cambios', 'metodologia'].includes(requestedOrigin || '') ? requestedOrigin : null
  if (section === 'inicio') return pathname === '/normativa' || pathname === '/normativa/'
  if (section === 'estructura') return (pathname === '/normativa/estructura' && !chronology) || (unitRoute && !unitOrigin)
  if (section === 'cambios') return (pathname === '/normativa/estructura' && chronology) || unitOrigin === 'cambios'
  if (section === 'funciones') return pathname === '/normativa/funciones' || unitOrigin === 'funciones'
  if (section === 'documentos') return pathname === '/normativa/documentos' || pathname.startsWith('/normativa/documento/') || unitOrigin === 'documentos'
  return pathname === '/normativa/metodologia' || unitOrigin === 'metodologia'
}

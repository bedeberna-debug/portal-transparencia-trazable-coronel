import type { Unidad } from './types'

export type UnitPresentationContext = 'standard' | 'root' | 'special-administrative' | 'special-included' | 'transversal' | 'historical-special'

export interface UnitPresentation {
  context: UnitPresentationContext
  shortLabel?: string
  note?: string
}

export function isPresentationHistorical(unit: Unidad) {
  return unit.id === 'uni_departamento_educacion' || !unit.versiones.length || unit.estado_documental === 'historico'
}

export function getUnitPresentation(unit: Unidad, hasParent = false): UnitPresentation {
  void hasParent
  if (unit.id === 'uni_municipalidad_coronel') return {
    context: 'root',
    shortLabel: 'Raíz institucional de la representación',
    note: 'Raíz visual única. Las agrupaciones de consulta no equivalen a nuevas dependencias orgánicas.',
  }
  if (unit.id === 'uni_juzgado_policia_local') return {
    context: 'special-administrative',
    shortLabel: 'Órgano de régimen especial · dependencia exclusivamente administrativa',
    note: 'Órgano de régimen especial. Su dependencia de Municipalidad de Coronel es exclusivamente administrativa; se conserva además la supervigilancia de la Corte de Apelaciones documentada en el artículo 44.',
  }
  if (unit.id === 'uni_departamento_educacion') return {
    context: 'historical-special',
    shortLabel: 'Órgano de régimen especial histórico · traspaso al SLEP',
    note: 'Órgano de régimen especial histórico. La educación fue traspasada al SLEP correspondiente; esta presentación conserva el antecedente documental sin afirmar operación municipal actual.',
  }
  if (unit.id === 'uni_departamento_salud') return {
    context: 'special-included',
    shortLabel: 'Régimen especial · inclusión documental, sin superior identificado',
    note: 'El artículo 8 incluye Salud en el universo organizacional y señala que se rige por normas especiales. No identifica una dirección superior: la arista de inclusión no es una dependencia jerárquica ni administrativa.',
  }
  if (unit.id === 'uni_emergencias_comunales') return {
    context: 'transversal',
    shortLabel: 'Coordinación transversal · sin superior ni destinatarios individualizados',
    note: 'El artículo 8 declara una unidad que actúa en coordinación con las distintas unidades comunales. La inclusión municipal se representa sin crear depende_de ni aristas coordina_con con destinatarios no individualizados.',
  }
  return { context: 'standard' }
}

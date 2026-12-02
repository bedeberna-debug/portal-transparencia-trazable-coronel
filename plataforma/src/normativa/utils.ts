import type { DocumentoNormativa, Relacion, Unidad, VersionDocumental } from './types'

export const versiones: VersionDocumental[] = ['2014', '2018', '2025']
export const categoryLabels: Record<string, string> = {
  normativa_municipal: 'Normativa municipal',
  marco_nacional_relacionado: 'Marco nacional relacionado',
  actos_diario_oficial: 'Actos y documentos en el Diario Oficial',
  potestades_atribuciones: 'Potestades y atribuciones',
}
export const relationLabels: Record<string, string> = {
  depende_de: 'Depende de',
  integra_universo_municipal: 'Integra el universo municipal documentado',
  documentada_en_version_base: 'Documentada en la versión base',
  incorporada_a_estructura_por: 'Incorporada a la estructura por',
  se_rige_por: 'Se rige por',
  renombrada_por: 'Renombrada por',
  modificada_por: 'Modificada por',
  derogada_o_suprimida_por: 'Suprimida por',
}
export function normalize(value: string) { return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-CL') }
export function formatDate(value: string | null) {
  if (!value) return 'No registrada'
  const [year, month, day] = value.split('-')
  return `${day}-${month}-${year}`
}
export function documentTitle(doc: DocumentoNormativa) { return `${doc.tipo}${doc.numero ? ` ${doc.numero}` : ''} · ${doc.denominacion}` }
export function documentDate(doc: DocumentoNormativa) { return doc.fecha_dictacion || doc.fecha_publicacion || doc.fecha_publicacion_o_dictacion_declarada }
export function verificationLabel(value: string) {
  const labels: Record<string, string> = {
    contrastado_pagina_original: 'Contrastado con la página original',
    ocr_con_contraste_estructural_puntual: 'Contraste estructural puntual',
    texto_preservado_y_contrastado_visualmente: 'Texto preservado y contrastado',
    texto_preservado_y_contraste_estructural: 'Texto preservado; contraste estructural',
    copia_fragmentaria_contrastada_visualmente: 'Copia fragmentaria contrastada',
    pendiente_texto_oficial: 'Pendiente de texto oficial',
    pendiente_contraste_visual: 'Pendiente de contraste visual',
    complemento_no_verificado_como_evidencia_organica: 'Complemento no verificado como evidencia orgánica',
    inventario_no_contrastado: 'Inventario no contrastado',
  }
  return labels[value] || value.replaceAll('_', ' ')
}
export function versionOfRelation(relation: Relacion, documentById: Map<string, DocumentoNormativa>, dispositionDoc: Map<string, string>): VersionDocumental {
  const doc = documentById.get(dispositionDoc.get(relation.disposicion_respaldo_id) || '')
  const year = doc?.fecha_dictacion?.slice(0, 4)
  return year === '2018' || year === '2025' ? year : '2014'
}
export function directRelations(unit: Unidad, relations: Relacion[], dependencyIds: string[]) {
  const allowed = new Set(dependencyIds)
  const dependencies = relations.filter(item => allowed.has(item.id))
  return {
    parent: dependencies.find(item => item.origen_id === unit.id),
    children: dependencies.filter(item => item.destino_id === unit.id),
  }
}
export function scrollToDisposition(id: string | null) {
  if (!id) return
  window.requestAnimationFrame(() => document.getElementById(`disposicion-${id}`)?.scrollIntoView({ block: 'start', behavior: 'instant' }))
}

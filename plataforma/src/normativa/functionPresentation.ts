import type { Disposicion, FuncionVerificada } from './types'

export interface PresentedFunction {
  funcion: FuncionVerificada
  text: string
}

export interface FunctionPresentationGroup {
  id: string
  introduction: string | null
  items: PresentedFunction[]
}

function commonPrefix(values: string[]) {
  let prefix = values[0]
  for (const value of values.slice(1)) {
    let length = 0
    while (length < prefix.length && length < value.length && prefix[length] === value[length]) length += 1
    prefix = prefix.slice(0, length)
  }
  return prefix
}

function dispositionFamily(disposition: Disposicion | undefined) {
  if (!disposition) return ''
  return disposition.etiqueta.trim()
    .replace(/,?\s+letra\s+[a-z]\)(?=,|\s+del\s|$)/i, '')
    .replace(/,?\s+numeral\s+\d+(?=,|\s+del\s|$)/i, '')
    .trim()
}

function enumerationValues(items: FuncionVerificada[], prefixLength: number) {
  const values = items.map(item => item.texto_original.slice(prefixLength).trimStart())
  const letters = values.map(value => /^([a-z])\)(?:\s+|$)/i.exec(value)?.[1].toLocaleLowerCase('es-CL'))
  if (letters.every(Boolean)) return letters.map(letter => letter!.charCodeAt(0))
  const numbers = values.map(value => /^(\d+)[.)](?:\s+|$)/.exec(value)?.[1])
  if (numbers.every(Boolean)) return numbers.map(Number)
  return null
}

function deduplicateGroup(items: FuncionVerificada[]) {
  if (items.length < 2) return null
  const prefix = commonPrefix(items.map(item => item.texto_original))
  const colon = prefix.lastIndexOf(':')
  if (colon < 0 || prefix.slice(colon + 1).trim()) return null
  const sequence = enumerationValues(items, colon + 1)
  if (!sequence || sequence.some((value, index) => index > 0 && value !== sequence[index - 1] + 1)) return null
  return {
    introduction: items[0].texto_original.slice(0, colon + 1),
    items: items.map(funcion => ({ funcion, text: funcion.texto_original.slice(colon + 1).trimStart() })),
  }
}

/**
 * Solo agrupa registros consecutivos de la misma unidad, documento y familia
 * literal de disposición. La deduplicación exige prefijo exacto terminado en
 * dos puntos y una secuencia consecutiva de incisos; en cualquier otro caso
 * conserva el texto completo sin alterar los registros originales.
 */
export function presentFunctions(functions: FuncionVerificada[], dispositionById: Map<string, Disposicion>) {
  const groups: FunctionPresentationGroup[] = []
  let start = 0
  while (start < functions.length) {
    const first = functions[start]
    const family = dispositionFamily(dispositionById.get(first.disposicion_id))
    let end = start + 1
    if (family) {
      while (end < functions.length) {
        const candidate = functions[end]
        if (candidate.unidad_id !== first.unidad_id || candidate.documento_id !== first.documento_id || dispositionFamily(dispositionById.get(candidate.disposicion_id)) !== family) break
        end += 1
      }
    }
    const candidates = functions.slice(start, end)
    const deduplicated = deduplicateGroup(candidates)
    groups.push({
      id: deduplicated ? `intro-${first.id}` : first.id,
      introduction: deduplicated?.introduction || null,
      items: deduplicated?.items || candidates.map(funcion => ({ funcion, text: funcion.texto_original })),
    })
    start = end
  }
  return groups
}

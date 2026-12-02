import { useEffect, useState } from 'react'
import type { BudgetDetail, Flow, PresentationData } from './types'

const base = import.meta.env.BASE_URL || './'

interface DetailState {
  key: string
  detail: BudgetDetail | null
  error: string
}

export function useBudgetDetail(data: PresentationData, flow: Flow, year: number) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<DetailState>({ key: '', detail: null, error: '' })
  const key = `${flow}-${year}-${attempt}`
  const file = data.detailFiles.find(item => item.flow === flow && item.year === year)

  useEffect(() => {
    const controller = new AbortController()
    if (!file) return () => controller.abort()
    fetch(`${base}${file.url.replace(/^\//, '')}`, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error(`No fue posible cargar el detalle (${response.status}).`)
        return response.json() as Promise<BudgetDetail>
      })
      .then(result => {
        if (result.schema !== 'detalle-presupuestario-v3.1.0') throw new Error('El detalle tiene una versión incompatible.')
        setState({ key, detail: result, error: '' })
      })
      .catch(reason => {
        if (controller.signal.aborted) return
        setState({ key, detail: null, error: reason instanceof Error ? reason.message : String(reason) })
      })
    return () => controller.abort()
  }, [file, key])

  const current = state.key === key ? state : null
  return {
    detail: current?.detail ?? null,
    loading: Boolean(file) && !current,
    error: file ? current?.error ?? '' : 'No existe el archivo de detalle para este año.',
    retry: () => setAttempt(value => value + 1),
  }
}

import { useEffect, useState } from 'react'
import { Outlet } from 'react-router'
import { ErrorState, Loading } from '../components/Common'
import { loadPresentation } from './v3/data'
import type { PresentationData } from './v3/types'
import './v3/presupuesto-v3.css'

export default function BudgetApp() {
  const [data, setData] = useState<PresentationData | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    loadPresentation().then(result => { if (active) setData(result) }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : String(reason)) })
    return () => { active = false }
  }, [attempt])
  return <div className="presupuesto-module-v3">
    {error ? <ErrorState message={error} retry={() => { setError(''); setData(null); setAttempt(value => value + 1) }} /> : !data ? <div className="container page"><Loading label="Cargando Información Presupuestaria 2023–2025…" /></div> : <Outlet context={data} />}
  </div>
}

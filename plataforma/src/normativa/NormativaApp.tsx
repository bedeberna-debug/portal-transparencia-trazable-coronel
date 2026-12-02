import { useEffect, useState } from 'react'
import { Outlet } from 'react-router'
import { AlertTriangle } from 'lucide-react'
import { ErrorState, Loading, Notice } from '../components/Common'
import { loadNormativa } from './data'
import type { NormativaData } from './types'
import './normativa.css'

export default function NormativaApp() {
  const [data, setData] = useState<NormativaData | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    loadNormativa().then(result => { if (active) setData(result) }).catch(reason => { if (active) setError(reason.message) })
    return () => { active = false }
  }, [attempt])
  if (error) return <div className="container page"><ErrorState message={error} retry={() => { setError(''); setData(null); setAttempt(value => value + 1) }} /></div>
  if (!data) return <div className="container page"><Loading label="Cargando Normativa y Estructura Organizacional…" /></div>
  return <div className="normativa-module">
    <Outlet context={data} />
    <div className="container normativa-vigencia">
      <details className="norm-vigencia-disclosure">
        <summary aria-label="Versiones documentales, no certificación de vigencia">
          <AlertTriangle size={21} aria-hidden="true" />
          <span className="norm-vigencia-title">Versiones documentales, no certificación de vigencia</span>
        </summary>
        <Notice title="Versiones documentales, no certificación de vigencia">
          <p>La última versión localizada es 0015/2025, de 03-11-2025. No se ha realizado una determinación exhaustiva de la estructura vigente actual.</p>
        </Notice>
      </details>
    </div>
  </div>
}

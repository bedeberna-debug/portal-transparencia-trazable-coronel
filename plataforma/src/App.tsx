import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import type { CommonData } from './types'
import { loadCommonData } from './lib/data'
import { SourceProvider } from './components/Source'
import { ErrorState, Loading } from './components/Common'
import Layout from './components/Layout'
import Home from './pages/Home'
import Panel from './pages/Panel'
import Explorador from './pages/Explorador'
import Estamental from './pages/Estamental'
import Ficha from './pages/Ficha'
import Metodologia from './pages/Metodologia'
import PortalHome from './pages/PortalHome'
import Actualizaciones from './pages/Actualizaciones'

const NormativaApp = lazy(() => import('./normativa/NormativaApp'))
const NormativaHome = lazy(() => import('./normativa/Home'))
const NormativaStructure = lazy(() => import('./normativa/Structure'))
const NormativaUnit = lazy(() => import('./normativa/UnitDetail'))
const NormativaDocument = lazy(() => import('./normativa/DocumentDetail'))
const NormativaDocuments = lazy(() => import('./normativa/Documents'))
const NormativaFunctions = lazy(() => import('./normativa/Functions'))
const NormativaMethodology = lazy(() => import('./normativa/Methodology'))
const PresupuestoApp = lazy(() => import('./presupuesto/BudgetApp'))
const PresupuestoHome = lazy(() => import('./presupuesto/v3/Home'))
const PresupuestoFlow = lazy(() => import('./presupuesto/v3/FlowView'))
const PresupuestoDocuments = lazy(() => import('./presupuesto/v3/Documents'))

export default function App() {
  const [data, setData] = useState<CommonData | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const location = useLocation()
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }) }, [location.pathname])
  useEffect(() => {
    let active = true
    loadCommonData().then(result => { if (active) setData(result) }).catch(reason => { if (active) setError(reason.message) })
    return () => { active = false }
  }, [attempt])
  const retry = () => { setError(''); setData(null); setAttempt(value => value + 1) }
  return <SourceProvider>
    {error ? <ErrorState message={error} retry={retry} /> : !data ? <Loading /> : <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<PortalHome />} />
        <Route path="/personal" element={<Home data={data} />} />
        <Route path="/panel" element={<Panel data={data} />} />
        <Route path="/explorador" element={<Explorador data={data} />} />
        <Route path="/estamento/:categoria" element={<Estamental data={data} />} />
        <Route path="/ficha/:id" element={<Ficha data={data} />} />
        <Route path="/metodologia" element={<Metodologia data={data} />} />
        <Route path="/actualizaciones" element={<Actualizaciones />} />
        <Route path="/normativa" element={<Suspense fallback={<Loading label="Cargando el módulo de Normativa…" />}><NormativaApp /></Suspense>}>
          <Route index element={<NormativaHome />} />
          <Route path="estructura" element={<NormativaStructure />} />
          <Route path="unidad/:id" element={<NormativaUnit />} />
          <Route path="documento/:id" element={<NormativaDocument />} />
          <Route path="documentos" element={<NormativaDocuments />} />
          <Route path="funciones" element={<NormativaFunctions />} />
          <Route path="metodologia" element={<NormativaMethodology />} />
        </Route>
        <Route path="/informacion-presupuestaria" element={<Suspense fallback={<Loading label="Cargando Información Presupuestaria…" />}><PresupuestoApp /></Suspense>}>
          <Route index element={<PresupuestoHome />} />
          <Route path="gastos" element={<PresupuestoFlow key="gastos" flow="gastos" />} />
          <Route path="ingresos" element={<PresupuestoFlow key="ingresos" flow="ingresos" />} />
          <Route path="documentos" element={<PresupuestoDocuments />} />
          <Route path="ejecucion" element={<Navigate to="/informacion-presupuestaria/gastos" replace />} />
          <Route path="estado" element={<Navigate to="/informacion-presupuestaria/ingresos" replace />} />
          <Route path="cuentas" element={<Navigate to="/informacion-presupuestaria/documentos" replace />} />
          <Route path="cuentas/:id" element={<Navigate to="/informacion-presupuestaria/documentos" replace />} />
          <Route path="metodologia" element={<Navigate to="/informacion-presupuestaria/documentos" replace />} />
        </Route>
        <Route path="*" element={<PortalHome />} />
      </Route>
    </Routes>}
  </SourceProvider>
}

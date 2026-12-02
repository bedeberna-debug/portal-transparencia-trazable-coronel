import { useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router'
import type { Account, BudgetCore, Coverage, DeltaRecord, Family, Flow, Manifest, Methodology, Observation, PanoramaDetailArtifact, PanoramaSummaryArtifact, Partition, Profile, Series, SourceDocument, TotalsPartition } from './types'

const base = import.meta.env.BASE_URL || './'
const root = `${base}data/informacion-presupuestaria/`
const cache = new Map<string, Promise<unknown>>()

export function fetchArtifact<T>(file: string): Promise<T> {
  if (!cache.has(file)) {
    cache.set(file, fetch(`${root}${file}`).then(response => {
      if (!response.ok) throw new Error(`No se pudo cargar ${file}: HTTP ${response.status}`)
      return response.json() as Promise<T>
    }).catch(error => { cache.delete(file); throw error }))
  }
  return cache.get(file) as Promise<T>
}

export async function loadBudgetCore(): Promise<BudgetCore> {
  const [manifest, accountData, coverageData, sourceData, methodology] = await Promise.all([
    fetchArtifact<Manifest>('manifest.json'),
    fetchArtifact<{ conteo: number; cuentas: Account[] }>('cuentas.json'),
    fetchArtifact<{ conteo: number; cobertura: Coverage[] }>('cobertura.json'),
    fetchArtifact<{ conteo: number; fuentes: SourceDocument[] }>('fuentes.json'),
    fetchArtifact<Methodology>('metodologia.json'),
  ])
  if (accountData.conteo !== accountData.cuentas.length || coverageData.conteo !== coverageData.cobertura.length || sourceData.conteo !== sourceData.fuentes.length) throw new Error('Los conteos de la proyección no coinciden con los artefactos cargados.')
  if (manifest.conteos.pdf !== sourceData.conteo || manifest.conteos.cuentas_indice !== accountData.conteo) throw new Error('El manifiesto no reconcilia con cuentas y fuentes.')
  return { manifest, accounts: accountData.cuentas, coverage: coverageData.cobertura, sources: sourceData.fuentes, methodology }
}

export function useBudget() { return useOutletContext<BudgetCore>() }

export function useArtifact<T>(key: string | null, loader: () => Promise<T>) {
  const loaderRef = useRef(loader)
  const [attempt, setAttempt] = useState(0)
  const requestKey = key ? `${key}:${attempt}` : null
  const [state, setState] = useState<{ key: string | null; data: T | null; error: string }>({ key: null, data: null, error: '' })
  useEffect(() => { loaderRef.current = loader }, [loader])
  useEffect(() => {
    let active = true
    if (!requestKey) return () => { active = false }
    const currentKey = requestKey
    loaderRef.current()
      .then(result => { if (active) setState({ key: currentKey, data: result, error: '' }) })
      .catch(reason => { if (active) setState({ key: currentKey, data: null, error: reason instanceof Error ? reason.message : String(reason) }) })
    return () => { active = false }
  }, [requestKey])
  const current = state.key === requestKey
  const data = current ? state.data : null
  const error = current ? state.error : ''
  return { data, error, loading: Boolean(requestKey) && !data && !error, retry: () => setAttempt(value => value + 1) }
}

export function loadPartition(family: Family, year: number, flow: Flow, series: Series) {
  const file = `${family.toLowerCase()}/${year}/${flow}/${series}.json`
  return fetchArtifact<Partition>(file).then(partition => {
    if (partition.familia !== family || partition.anio !== year || partition.flujo !== flow || partition.serie !== series || partition.conteo !== partition.registros.length) throw new Error(`La partición ${file} no superó sus controles.`)
    return partition
  })
}

export function loadProfile(account: Account) {
  return fetchArtifact<Profile>(account.perfil).then(profile => {
    if (profile.id !== account.id || profile.clave_canonica !== account.clave_canonica) throw new Error('El perfil no coincide con la clave canónica seleccionada.')
    return profile
  })
}

export function loadTotals(series: Series) {
  return fetchArtifact<TotalsPartition>(`totales/esp-ingresos-${series === 'acumulado' ? 'acumulado' : 'delta'}.json`)
}

export function asObservations(partition: Partition | null) { return (partition?.registros || []) as Observation[] }
export function asDeltas(partition: Partition | null) { return (partition?.registros || []) as DeltaRecord[] }

export function loadPanoramaSummary(family: Family, flow: Flow) {
  const file = `panorama/${family.toLowerCase()}/${flow}.json`
  return fetchArtifact<PanoramaSummaryArtifact>(file).then(artifact => {
    if (artifact.familia !== family || artifact.flujo !== flow || artifact.conteo !== artifact.resumenes.length) throw new Error(`El resumen ${file} no superó sus controles.`)
    return artifact
  })
}

export function loadPanoramaDetail(summary: PanoramaSummaryArtifact['resumenes'][number]) {
  return fetchArtifact<PanoramaDetailArtifact>(summary.detalle).then(artifact => {
    const selected = artifact.seleccion
    const composition = artifact.composiciones[summary.clave_detalle]
    if (selected.familia !== summary.familia || selected.flujo !== summary.flujo || selected.anio !== summary.anio || selected.periodo !== summary.periodo || !composition || composition.resumen_id !== summary.resumen_id) throw new Error(`El detalle ${summary.detalle} no coincide con el contexto solicitado.`)
    const sum = composition.cuentas.reduce((total, entry) => total + entry.valor, 0)
    if (composition.nivel !== summary.nivel || composition.metrica !== summary.metrica || composition.unidad_monetaria !== summary.unidad_monetaria || composition.conteo_observaciones !== composition.cuentas.length || composition.conteo_observaciones !== summary.conteo_observaciones || composition.total !== summary.total || (composition.cuentas.length > 0 && sum !== composition.total)) throw new Error(`La composición ${summary.resumen_id} no reconcilia con su resumen y detalle.`)
    return artifact
  })
}

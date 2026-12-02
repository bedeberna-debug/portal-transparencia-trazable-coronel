import { useOutletContext } from 'react-router'
import type { AnomaliasData, DocumentosData, EstructuraData, FuncionesData, Manifest, NormativaData } from './types'

const base = import.meta.env.BASE_URL || './'
async function fetchArtifact<T>(file: string): Promise<T> {
  const response = await fetch(`${base}data/normativa/${file}`)
  if (!response.ok) throw new Error(`No se pudo cargar ${file}: HTTP ${response.status}`)
  return response.json() as Promise<T>
}

export async function loadNormativa(): Promise<NormativaData> {
  const [manifest, estructura, documentos, funciones, anomalias] = await Promise.all([
    fetchArtifact<Manifest>('manifest.json'),
    fetchArtifact<EstructuraData>('estructura.json'),
    fetchArtifact<DocumentosData>('documentos.json'),
    fetchArtifact<FuncionesData>('funciones_verificadas.json'),
    fetchArtifact<AnomaliasData>('anomalias.json'),
  ])
  if (manifest.conteos.publicados.unidades !== estructura.unidades.length || manifest.conteos.publicados.documentos !== documentos.documentos.length || manifest.conteos.publicados.funciones_verificadas !== funciones.funciones.length) throw new Error('Los conteos del manifiesto no coinciden con los artefactos cargados.')
  return { manifest, estructura, documentos, funciones, anomalias }
}

export function useNormativa() { return useOutletContext<NormativaData>() }
export function publicUrl(path: string) { return `${base}${path.split('/').map(encodeURIComponent).join('/')}` }
export const formatNumber = new Intl.NumberFormat('es-CL')

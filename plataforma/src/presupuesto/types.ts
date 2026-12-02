export type Family = 'BEP' | 'ESP'
export type Flow = 'gastos' | 'ingresos'
export type Series = 'acumulado' | 'delta'

export interface Manifest {
  producto: string
  modulo: string
  version_canonica: string
  version_proyeccion: string
  generado_en: string
  anios: number[]
  conteos: Record<string, number>
  huellas_insumos: Record<string, string>
  huellas_pdf_verificadas: number
  metricas: Record<Family, Record<Flow, string[]>>
  rotulos_metricas: Record<string, string>
  licencias: { codigo: string; datos_derivados: string; atribucion: string }
}

export interface Observation {
  registro_id: string
  documento_id: string
  tipo: Flow
  anio: number
  periodo: string
  fecha_corte: string | null
  codigo_cuenta_pdf: string
  nivel_jerarquico: number
  denominacion_pdf: string
  unidad_monetaria: string
  estado_documento: string
  fuente_archivo: string
  fuente_ruta_relativa: string
  fuente_pagina: number
  fuente_linea: number
  fuente_sha256: string
  texto_linea_raw: string | null
  [key: string]: string | number | null
}

export interface DeltaRecord {
  registro_derivado_id: string
  documento_actual_id: string
  periodo: string
  anio: number
  tipo: Flow
  codigo_cuenta_pdf: string
  nivel_jerarquico: number
  denominacion_pdf: string
  metrica: string
  unidad_monetaria: string
  delta_mensual_miles_clp?: number | null
  delta_mensual_clp?: number | null
  valor_actual_raw?: string | null
  fuente_actual_archivo?: string
  fuente_actual_ruta_relativa?: string
  fuente_actual_pagina?: number
  fuente_actual_linea?: number
  fuente_actual_sha256?: string
  fuente_archivo_actual?: string
  fuente_ruta_relativa_actual?: string
  fuente_pagina_actual?: number
  fuente_linea_actual?: number
  fuente_sha256_actual?: string
  [key: string]: string | number | null | undefined
}

export interface Account {
  id: string
  clave_canonica: string
  codigo: string
  denominacion_pdf: string
  familia: Family
  flujo: Flow
  nivel: number
  nivel_origen: string
  unidad_monetaria: string
  metricas: string[]
  periodo_primero: string
  periodo_ultimo: string
  periodos_presente: string[]
  anios_presente: number[]
  codigo_padre: string | null
  codigos_hijas: string[]
  estado_jerarquia: string
  variantes_denominacion: { denominacion: string; documentos: string[] }[]
  fuentes: { documento_id: string; sha256: string }[]
  perfil: string
  conteos: { observaciones: number; deltas: number }
}

export interface Profile extends Account {
  observaciones: Observation[]
  deltas: DeltaRecord[]
}

export interface Coverage {
  familia: Family
  periodo: string
  anio: number
  mes_numero: number
  tipo: Flow
  estado_corte: string
  motivo_estado: string | null
  documentos_inventariados: number
  documentos_aceptados: number
  documentos_cuarentena: number
  estado_delta_mensual: string
  regla: string
  rotulo_publico: string | null
  evidencia_julio: string | null
  nota_julio: string | null
  [key: string]: string | number | null
}

export interface SourceDocument {
  documento_id: string
  familia: Family
  anio_carpeta: string
  periodo_contenido: string
  tipo: Flow
  version_fuente: string
  archivo: string
  ruta_relativa: string
  bytes: number
  sha256: string
  formulario_cgr: string | null
  formulario_estado: string
  tipo_documental: string
  unidad_monetaria: string
  estado_publico: string
  causa: string | null
  url_oficial: string | null
  fecha_consulta: string | null
  ruta_publica: string | null
  nota_consulta: string
}

export interface Methodology {
  alcance: string
  procedencia: string
  pipeline: string[]
  unidades: Record<Family, string>
  series: string
  d13: { nota: string; campos: string[]; decision: string }
  julio_2025: { rotulo: string; regla: string; evidencia: string; transparencia_pasiva: string }
  relaciones_estructurales: string
  cuarentenas: { documento_id: string; causa: string }[]
  limites: string[]
  licencias: { codigo: string; datos_derivados: string; atribucion: string }
  documentos_metodologicos: string[]
}

export interface BudgetCore {
  manifest: Manifest
  accounts: Account[]
  coverage: Coverage[]
  sources: SourceDocument[]
  methodology: Methodology
}

export interface Partition<T = Observation | DeltaRecord> {
  familia: Family
  anio: number
  flujo: Flow
  serie: Series
  unidad_monetaria: string
  conteo: number
  registros: T[]
}

export interface TotalsPartition {
  conteo: number
  nota_d13: string
  registros: Record<string, string | number | null>[]
}

export interface ChartPoint {
  periodo: string
  valor: number | null
  estado: string
  conteo: number
}

export interface PanoramaSummary {
  resumen_id: string
  familia: Family
  flujo: Flow
  anio: number
  periodo: string
  metrica: string
  nivel: number
  unidad_monetaria: string
  total: number | null
  conteo_observaciones: number
  documentos_ids: string[]
  estado_corte: string
  motivo_estado: string | null
  detalle: string
  clave_detalle: string
}

export interface PartitionSource {
  archivo: string
  sha256: string
  conteo: number
}

export interface PanoramaSummaryArtifact {
  version: string
  familia: Family
  flujo: Flow
  unidad_monetaria: string
  metricas: string[]
  niveles: number[]
  particiones_fuente: PartitionSource[]
  conteo: number
  resumenes: PanoramaSummary[]
}

export interface PanoramaObservation extends Observation {
  cuenta_id: string
}

export interface CompositionEntry {
  observacion: number
  valor: number
  valor_raw: string | null
}

export interface Composition {
  resumen_id: string
  metrica: string
  nivel: number
  total: number | null
  conteo_observaciones: number
  modo: 'circular' | 'barras_signo' | 'sin_datos'
  motivo: string
  unidad_monetaria: string
  cuentas: CompositionEntry[]
}

export type CompositionAccount = PanoramaObservation & CompositionEntry & { metrica: string }

export interface MovementRecord extends DeltaRecord {
  cuenta_id: string
  delta: number
}

export interface MovementSet {
  estado: 'computable' | 'no_computable' | 'no_disponible' | 'sin_datos'
  causa: string | null
  periodo_base: string | null
  base_descripcion?: string
  conteo: number
  alzas: MovementRecord[]
  caidas: MovementRecord[]
}

export interface ModificationEvent {
  evento_id: string
  documento_id?: string
  documento_actual_id?: string
  cuenta_id: string
  codigo_cuenta_pdf: string
  denominacion_pdf: string
  nivel_jerarquico: number
  periodo: string
  variacion: number
  valor_anterior: number | null
  valor_nuevo: number | null
  respaldo_tipo: 'delta_existente_presupuesto_vigente' | 'modificacion_presupuestaria_impresa'
  [key: string]: string | number | null | undefined
}

export interface PanoramaDetailArtifact {
  version: string
  seleccion: { familia: Family; flujo: Flow; anio: number; periodo: string; unidad_monetaria: string }
  cobertura: Coverage
  particion_fuente: PartitionSource
  observaciones: PanoramaObservation[]
  composiciones: Record<string, Composition>
  movimientos: Record<string, MovementSet>
  modificaciones: ModificationEvent[]
}

export interface AnnualPoint {
  anio: number
  periodo: string
  valor: number | null
  comparable: boolean
  causa: string | null
  variacion_absoluta: number | null
  variacion_porcentual: number | null
  resumen: PanoramaSummary | null
}

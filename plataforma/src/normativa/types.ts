export type VersionDocumental = '2014' | '2018' | '2025'
export type ModoEstructura = 'estructura' | 'respaldo' | 'cronologia'

export interface ArchivoNormativa {
  nombre: string
  ruta_publica: string
  sha256: string
  bytes: number
  paginas: number | null
  fecha_obtencion: string | null
  estado_verificacion: string
  ruta_origen: string
}

export interface Disposicion {
  id: string
  documento_id: string
  etiqueta: string
  texto_original: string | null
  resumen_tecnico: string | null
  pagina_inicio: number | null
  pagina_fin: number | null
  metodo_extraccion: string
  estado_contraste: string
  disposicion_padre_id: string | null
  clase_segmento: string | null
  observaciones: string
  fuente: { ruta_publica: string | null; sha256: string | null; pagina: number | null }
}

export interface SintesisDocumental {
  rotulo: string
  texto: string
}

export interface DiscrepanciaDocumental {
  campo: 'fecha_promulgacion' | 'fecha_publicacion' | 'denominacion' | 'organismo_emisor'
  valor_anterior: string | null
  valor_canonico: string | null
  valor_fuente: string
  tipo: 'completado_desde_fuente' | 'actualizado_desde_fuente' | 'valor_discordante'
  estado: 'resuelta' | 'pendiente'
  fuente: string
  detalle: string
}

export interface FuenteResumenDocumental {
  nombre: string
  url: string | null
  fecha_consulta: string
  uso: 'resumen_oficial' | 'lectura_documental'
  estado: 'consultada' | 'sin_contenido_suficiente'
  metodo_extraccion?: 'texto_pdf' | 'ocr_local'
  paginas_ocr?: number[]
  limitacion?: string
}

export interface DescripcionDocumental {
  texto: string | null
  tipo_resumen: 'oficial' | 'proyecto' | 'pendiente'
  fuentes: FuenteResumenDocumental[]
  fecha_consulta: string
  estado_verificacion: 'verificado_con_fuente_oficial' | 'verificado_con_lectura_documental' | 'verificado_con_lectura_documental_acotada' | 'pendiente_antecedentes_insuficientes'
  observaciones_limitaciones: string[]
  materias_informadas: string[]
  version_informada: string | null
  discrepancias: DiscrepanciaDocumental[]
}

export interface DocumentoNormativa {
  id: string
  tipo: string
  numero: string | null
  denominacion: string
  organismo_emisor: string
  fecha_dictacion: string | null
  fecha_promulgacion: string | null
  fecha_publicacion: string | null
  fecha_publicacion_o_dictacion_declarada: string | null
  tipo_fecha_publicacion_o_dictacion: string | null
  anio: string | null
  categorias: string[]
  enlaces_oficiales: string[]
  archivos: ArchivoNormativa[]
  preservado_localmente: boolean
  estado_verificacion: string
  estado_vigencia: string
  fuente_inventario_ids: string[]
  observaciones: string
  nivel_tratamiento: 'A' | 'B' | 'C'
  justificacion_nivel: string
  uso_en_portal: Record<string, unknown>
  cobertura_desagregacion: { estado: string; descripcion: string; paginas_apartados: string | null }
  sintesis_proyecto: SintesisDocumental | null
  descripcion_documental: DescripcionDocumental
  fecha_ultima_verificacion_documental: string | null
  estado_sintesis: 'generada_con_respaldo' | 'basada_en_metadatos_inventariados' | 'excepcion_metadatos_insuficientes'
  estructura_interna: Record<string, string> | null
  alcance_revision: string
  relaciones_versiones_modificaciones: string | null
  tratamiento_realizado: string
  pendientes_restantes: string[]
  conteos: { disposiciones_canonicas: number | null; disposiciones_elegibles: number | null; unidades_vinculadas: number; funciones_verificadas: number; funciones_pendientes: number }
  relacion_estructura: boolean
  unidades_ids: string[]
}

export interface Unidad {
  id: string
  nombre: string
  nombre_normalizado: string
  tipo: string | null
  estado_documental: string
  fecha_referencia_documental: string | null
  fecha_inicio_organico: null
  denominaciones_historicas: { nombre: string; documento_id: string; disposicion_id: string; fecha: string; observacion: string }[]
  versiones: VersionDocumental[]
  versiones_solo_historicas: VersionDocumental[]
  fuentes_alta: string[]
  fuentes_modificacion: string[]
  fuentes_supresion: string[]
  disposiciones_respaldo: string[]
  documentos_respaldo: string[]
  observaciones: string
}

export interface Relacion {
  id: string
  origen_id: string
  origen_tipo: string
  tipo: string
  destino_id: string
  destino_tipo: string
  disposicion_respaldo_id: string
  valida_desde: string | null
  valida_hasta: string | null
  fecha_referencia_documental: string | null
  estado_verificacion: string
  inferida: false
  observaciones: string
}

export interface EventoEstructural {
  id: string
  fecha: string
  fecha_referencia_documental: string
  fecha_inicio_organico: null
  tipo: string
  documento_id: string
  disposicion_id: string
  disposicion_ids: string[]
  unidades_ids: string[]
  descripcion: string
  estado_verificacion: string
  observaciones: string
}

export interface EstructuraData {
  schema_version: string
  unidades: Unidad[]
  relaciones: Relacion[]
  eventos: EventoEstructural[]
  versiones: { id: VersionDocumental; documento_id: string; fecha_documental: string; unidad_ids: string[]; dependencia_ids: string[]; inclusion_ids: string[]; unidades_solo_historicas_ids: string[]; advertencia: string }[]
}

export interface DocumentosData { schema_version: string; documentos: DocumentoNormativa[]; disposiciones: Disposicion[] }

export interface FuncionVerificada {
  id: string
  tipo: string
  unidad_id: string
  documento_id: string
  disposicion_id: string
  texto_original: string
  fecha_asignacion: string
  fecha_termino_conocido: string | null
  estado_verificacion: string
  pagina_inicio: number | null
  pagina_fin: number | null
  fuente: { ruta_publica: string; sha256: string }
}

export interface UnidadFuncional {
  id: string
  nombre: string
  tipo: string | null
  tiene_ficha_estructural: boolean
  versiones: string[]
}

export interface FuncionesData {
  schema_version: string
  unidades: UnidadFuncional[]
  funciones: FuncionVerificada[]
  inventario_pendiente: { total: number; por_estado: Record<string, number>; por_documento: { documento_id: string; total: number }[]; por_unidad: { unidad_id: string; total: number }[] }
}

export interface Anomalia {
  id: string
  tipo: string
  descripcion: string
  referencias: string[]
  impacto: string
  accion_pendiente: string
  estado: string
}

export interface AnomaliasData {
  schema_version: string
  anomalias: Anomalia[]
  antecedentes_referidos: { id: string; documento_referente_id: string; tipo: string; numero: string; fecha: string; materia: string; disposicion_referente_id: string; estado_obtencion: string; preservado: false; estado_verificacion: string }[]
  candidatos_transparencia_pasiva: { id: string; anomalia_id: string; materia: string; estado: string }[]
}

export interface Manifest {
  schema_version: string
  module: string
  source_snapshot: string
  generated_at: string
  fecha_corte: string
  ultima_version_localizada: { documento_id: string; numero: string; fecha: string }
  fuentes_canonicas: Record<string, { sha256: string; bytes: number }>
  fuentes_documentales: { id: string; ruta: string; sha256: string; bytes: number; fecha_obtencion_original: string | null }[]
  conteos: {
    canonicos: Record<string, number>
    elegibles: Record<string, number>
    publicados: Record<string, number>
    excluidos: Record<string, number>
  }
  versiones: Record<VersionDocumental, { documento_id: string; fecha_documental: string; nodos_unidades: number; aristas_dependencia: number; aristas_inclusion: number }>
  inventario_pendiente: { funciones: number; disposiciones_ocr: number; referencias_texto_oficial: number; antecedentes_referidos: number }
  exclusiones: { regla: string; conteo: number; efecto: string }[]
  limitaciones: string[]
  artefactos: Record<string, { sha256: string; bytes: number }>
  documentos_preservados: { documento_id: string; ruta_publica: string; sha256: string; bytes: number }[]
}

export interface NormativaData { manifest: Manifest; estructura: EstructuraData; documentos: DocumentosData; funciones: FuncionesData; anomalias: AnomaliasData }

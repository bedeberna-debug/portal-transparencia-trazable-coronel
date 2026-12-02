export type Flow = 'gastos' | 'ingresos'
export type Family = 'BEP' | 'ESP'
export type MonthState = 'disponible' | 'ausencia_declarada' | 'cuarentena' | 'sin_variacion_definitiva'

export interface CategoryValue {
  code: string
  name: string
  valueClp: number | null
  support?: string
  accumulatedClp?: number | null
  negative?: boolean
  partial?: boolean
  pendingAdjustment?: boolean
  valueState?: 'agregado_aceptado' | 'lectura_parcial_no_canonica' | 'oficial_con_ajuste_pendiente' | 'no_disponible'
}

export interface AnnualPoint {
  flow: Flow
  year: number
  period: string
  family: 'ESP'
  metric: string
  totalClp: number
  categories: CategoryValue[]
  documentId: string
  sha256: string
  documentUrl: string
  reconciliationClp: number
}

export interface MonthlyPoint {
  flow: Flow
  year: number
  month: number
  period: string
  monthLabel: string
  family: Family
  metric: string
  totalClp: number | null
  accumulatedClp: number | null
  state: MonthState
  reason: string
  cutState: string
  deltaState: string
  coverageState: string
  documentId: string | null
  previousDocumentId: string | null
  sha256: string | null
  previousSha256: string | null
  documentUrl: string | null
  previousDocumentUrl: string | null
  categories: CategoryValue[]
  partial?: boolean
  partialCount?: number
  affectedRoots?: string[]
  partialNote?: string
  pendingAdjustment?: boolean
  pendingCount?: number
  pendingNote?: string
}

export interface DetailNode {
  code: string
  name: string
  level: 1 | 2 | 3 | 4 | 5
  valueClp: number | null
  accumulatedClp?: number | null
  valueKind: 'acumulado' | 'variacion'
  page: number | null
  line: number | null
  inactive: boolean
  partial?: boolean
  pendingAdjustment?: boolean
  affected?: boolean
  children: DetailNode[]
}

export interface BudgetDetail {
  schema: 'detalle-presupuestario-v3.1.0'
  flow: Flow
  year: number
  annual: {
    period: string
    documentId: string
    documentUrl: string
    sha256: string
    roots: DetailNode[]
  }
  monthly: {
    period: string
    state: MonthState
    partial: boolean
    pendingAdjustment?: boolean
    roots: DetailNode[]
  }[]
}

export interface BudgetDocument {
  id: string
  year: number
  period: string
  month: number
  monthLabel: string
  family: Family
  flow: Flow
  fileName: string
  form: string
  state: 'aceptado' | 'cuarentena'
  reason: string
  sha256: string
  url: string
  arithmeticRate: number | null
}

export interface BudgetDownload {
  flow: Flow
  year: number
  kind: 'anual' | 'mensual'
  format: 'CSV'
  fileName: string
  url: string
  sha256: string
}

export interface DetailFile {
  flow: Flow
  year: number
  fileName: string
  url: string
  sha256: string
}

export interface QuarantineAnalysis {
  documentId: string
  period: string
  affectedRoots: string[]
  readableRoots: string[]
  issueCount: number
  issues: { code: string; kind: 'jerarquia' | 'aritmetica'; differenceClp: number }[]
  totalReconciled: boolean
  totalClp: number
  totalVariationClp: number
  integratedRoots: string[]
  dependentPeriod?: string
  dependentVariationClp?: number
  note: string
}

export interface PresentationData {
  schema: string
  title: string
  years: number[]
  annual: AnnualPoint[]
  monthly: MonthlyPoint[]
  documents: BudgetDocument[]
  downloads: BudgetDownload[]
  detailFiles: DetailFile[]
  quarantineAnalysis: QuarantineAnalysis[]
  validation: {
    annualControls: number
    annualDifferencesClp: number
    monthlyCuts: number
    sourceDocuments: number
    integratedPendingValues: number
    integratedPendingCuts: number
    negativeValuesPreserved: { period: string; code: string; flow: Flow }[]
    recovery: string
    sourceValidation: string
  }
  methodology: {
    annual: string
    monthly: string
    reconciliation: string
    missing: string
    detail: string
  }
}

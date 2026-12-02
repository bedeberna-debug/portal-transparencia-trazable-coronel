import type { AnnualPoint, Flow, MonthlyPoint, PresentationData } from './types'

const base = import.meta.env.BASE_URL || './'
const DATA_URL = `${base}data/informacion-presupuestaria/v3/presentacion.json`

export async function loadPresentation(): Promise<PresentationData> {
  const response = await fetch(DATA_URL)
  if (!response.ok) throw new Error(`No fue posible cargar los datos presupuestarios (${response.status}).`)
  const data = await response.json() as PresentationData
  if (data.schema !== 'presentacion-presupuestaria-v3.0.0') throw new Error('La versión de los datos de presentación no es compatible.')
  return data
}

export function annualFor(data: PresentationData, flow: Flow, year: number): AnnualPoint {
  const point = data.annual.find(item => item.flow === flow && item.year === year)
  if (!point) throw new Error(`No existe el agregado anual ${flow} ${year}.`)
  return point
}

export function monthlyFor(data: PresentationData, flow: Flow, year: number): MonthlyPoint[] {
  return data.monthly.filter(item => item.flow === flow && item.year === year).sort((a, b) => a.month - b.month)
}

const fullNumber = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 })
const compactNumber = new Intl.NumberFormat('es-CL', { notation: 'compact', maximumFractionDigits: 1 })

export function formatClp(value: number | null | undefined): string {
  return value === null || value === undefined ? 'No disponible' : `$${fullNumber.format(value)} CLP`
}

export function compactClp(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : `$${compactNumber.format(value)}`
}

export function formatShare(value: number | null, total: number): string {
  if (value === null) return 'Sin valor informado'
  if (total === 0) return '0 %'
  return `${new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(value * 100 / total)} % del total`
}

export const FLOW_COPY = {
  gastos: {
    title: 'Gastos del municipio',
    short: 'Gastos',
    annual: 'Obligación devengada acumulada a diciembre',
    monthly: 'Variación de obligación devengada respecto del corte anterior',
    description: 'Explore la obligación devengada anual y la variación entre cortes mensuales, siempre con su documento de respaldo.',
  },
  ingresos: {
    title: 'Ingresos del municipio',
    short: 'Ingresos',
    annual: 'Ingreso percibido acumulado a diciembre',
    monthly: 'Ingreso percibido del período',
    description: 'Explore los ingresos percibidos al cierre anual y su variación entre cortes mensuales, sin ocultar ausencias ni ajustes.',
  },
} as const

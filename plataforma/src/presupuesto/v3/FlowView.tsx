import { useState } from 'react'
import { ArrowDownToLine, ArrowRight, FileText, Info, ListTree } from 'lucide-react'
import { Link, useOutletContext } from 'react-router'
import { AnnualFlower } from './AnnualRoses'
import { MonthlyCompositionChart } from './Charts'
import { AnnualEvidence, DataNotice, ModuleHomeLink, MonthEvidence, YearSelector } from './components'
import { annualFor, FLOW_COPY, formatClp, formatShare, monthlyFor } from './data'
import { HierarchyTree } from './Hierarchy'
import { MonthlyRootsTable, MonthTraceControls } from './MonthlyRootsTable'
import { useBudgetDetail } from './useBudgetDetail'
import type { Flow, PresentationData } from './types'

function defaultRoot(flow: Flow) {
  return flow === 'gastos' ? '24' : '03'
}

export default function FlowView({ flow }: { flow: Flow }) {
  const data = useOutletContext<PresentationData>()
  const [year, setYear] = useState(2025)
  const [selectedCode, setSelectedCode] = useState(() => defaultRoot(flow))
  const [selectedItemCode, setSelectedItemCode] = useState('')
  const [monthlyMode, setMonthlyMode] = useState<'areas' | 'trayectoria'>('areas')
  const [selectedMonth, setSelectedMonth] = useState(12)
  const copy = FLOW_COPY[flow]
  const annual = annualFor(data, flow, year)
  const months = monthlyFor(data, flow, year)
  const selectedPeriod = months[selectedMonth - 1]
  const { detail, loading, error, retry } = useBudgetDetail(data, flow, year)
  const monthDetail = detail?.monthly.find(item => item.period === selectedPeriod.period)
  const annualDownload = data.downloads.find(item => item.flow === flow && item.year === year && item.kind === 'anual')
  const monthlyDownload = data.downloads.find(item => item.flow === flow && item.year === year && item.kind === 'mensual')
  const color = flow === 'gastos' ? '#a44e37' : '#357a52'
  const negatives = months.flatMap(month => month.categories.filter(category => category.negative).map(category => ({ month, category })))
  const pendingCuts = months.filter(month => month.pendingAdjustment).length
  const pendingValues = months.reduce((total, month) => total + (month.pendingCount ?? 0), 0)

  const changeYear = (nextYear: number) => {
    setYear(nextYear)
    setSelectedCode(defaultRoot(flow))
    setSelectedItemCode('')
    setSelectedMonth(12)
  }
  const changeRoot = (code: string) => {
    setSelectedCode(code)
    setSelectedItemCode('')
  }
  const yearControl = (label: string) => <YearSelector years={data.years} value={year} onChange={changeYear} label={label} compact />
  const detailError = error && <DataNotice title="No se pudo cargar el detalle" warning><p>{error}</p><button type="button" className="button secondary small" onClick={retry}>Reintentar</button></DataNotice>

  return <div className={`container page ip3-flow-page ${flow}`}>
    <ModuleHomeLink />
    <header className="ip3-flow-heading">
      <div><span className="overline">Información Presupuestaria · {year}</span><h1>{copy.title}</h1><p>{copy.description}</p></div>
      <YearSelector years={data.years} value={year} onChange={changeYear} />
    </header>

    <section className="ip3-annual-total" aria-labelledby="ip3-total-title">
      <div><span id="ip3-total-title">{copy.annual}</span><strong>{formatClp(annual.totalClp)}</strong><p>ESP · diciembre de {year} · pesos chilenos</p></div>
      <div className="ip3-total-proof"><span>Reconciliación de raíces</span><strong>Diferencia 0 CLP</strong><a href={annualDownload?.url} download={annualDownload?.fileName}><ArrowDownToLine size={15} aria-hidden="true" /> CSV anual {year}</a></div>
      <AnnualEvidence point={annual} />
    </section>

    <DataNotice title="Anual y mensual responden a preguntas distintas" collapsible><p>{data.methodology.reconciliation} Las rosas usan <strong>ESP</strong>; el gráfico mensual usa <strong>{flow === 'gastos' ? 'BEP' : 'ESP'}</strong>. Nunca se combinan para formar una cifra.</p></DataNotice>

    <section className="ip3-section" aria-labelledby="ip3-flower-title">
      <div className="ip3-section-heading"><div><span className="overline">01 · Distribución anual</span><h2 id="ip3-flower-title">Del total a cada ítem</h2><p>{copy.annual}. La primera rosa selecciona la raíz; la segunda muestra sus ítems y ambas comparten una ficha de detalle.</p></div><div className="ip3-section-controls">{yearControl('Año de las rosas')}<span className="ip3-source-badge">ESP · CLP</span></div></div>
      {detailError}
      <AnnualFlower annual={annual} detail={detail} selectedCode={selectedCode} selectedItemCode={selectedItemCode} onSelect={changeRoot} onSelectItem={setSelectedItemCode} />
      {loading && <p className="ip3-detail-loading">Cargando subtítulos, ítems y asignaciones…</p>}
      <details className="ip3-data-disclosure ip3-hierarchy-disclosure"><summary><ListTree size={16} aria-hidden="true" /> Revisar asignaciones de la raíz {selectedCode}</summary>{detail ? <HierarchyTree roots={detail.annual.roots} selectedRootCode={selectedCode} documentUrl={annual.documentUrl} /> : <p className="ip3-detail-loading">El detalle estará disponible al terminar la carga.</p>}</details>
      <details className="ip3-data-disclosure"><summary>Ver tabla anual completa y participación</summary><div className="table-scroll"><table><caption>Distribución anual {year} por raíz oficial, ESP</caption><thead><tr><th scope="col">Código</th><th scope="col">Denominación oficial</th><th scope="col" className="numeric">Monto</th><th scope="col" className="numeric">Participación</th></tr></thead><tbody>{annual.categories.map(category => <tr key={category.code} className={category.code === selectedCode ? 'selected-row' : ''}><td><button className="ip3-code-button" onClick={() => changeRoot(category.code)} aria-label={`Seleccionar ${category.code} ${category.name}`}>{category.code}</button></td><th scope="row">{category.name}</th><td className="numeric">{formatClp(category.valueClp)}</td><td className="numeric">{formatShare(category.valueClp, annual.totalClp)}</td></tr>)}</tbody><tfoot><tr><th colSpan={2}>Total oficial reconciliado</th><td className="numeric">{formatClp(annual.totalClp)}</td><td className="numeric">100,0 %</td></tr></tfoot></table></div></details>
    </section>

    <section className="ip3-section" aria-labelledby="ip3-monthly-title">
      <div className="ip3-section-heading"><div><span className="overline">02 · Lectura mensual</span><h2 id="ip3-monthly-title">Composición o Trayectoria</h2><p>{copy.monthly}. Alterne la composición neta por raíz con su línea total; los vacíos nunca se conectan.</p></div><div className="ip3-section-controls">{yearControl('Año del gráfico mensual')}<div className="ip3-view-switch" role="group" aria-label="Modo del gráfico mensual"><button type="button" aria-pressed={monthlyMode === 'areas'} onClick={() => setMonthlyMode('areas')}>Áreas</button><button type="button" aria-pressed={monthlyMode === 'trayectoria'} onClick={() => setMonthlyMode('trayectoria')}>Trayectoria</button></div>{monthlyDownload && <a className="button secondary small" href={monthlyDownload.url} download={monthlyDownload.fileName}><ArrowDownToLine size={15} aria-hidden="true" /> CSV mensual</a>}</div></div>
      {pendingCuts > 0 && <DataNotice title="Integración oficial con ajuste pendiente" warning><p>En {year} se integran <strong>{pendingValues} variaciones por raíz y {pendingCuts} totales mensuales</strong> desde informes oficiales con discrepancias o cortes siguientes que dependen de ellos. Las observaciones permanecen visibles y estas cifras no representan una validación conforme.</p></DataNotice>}
      <figure className="ip3-chart-figure"><MonthlyCompositionChart key={`monthly-${year}-${monthlyMode}`} months={months} categories={annual.categories} totalColor={color} mode={monthlyMode} /><figcaption>{monthlyMode === 'areas' ? 'Las disminuciones descuentan dentro de la composición neta: el borde superior coincide con la trayectoria total, sin abrir un segundo bloque bajo cero. El signo y el monto de cada raíz se conservan en el detalle.' : 'Solo se visualiza la trayectoria total. Un punto aislado conserva su valor sin inventar conexiones con meses no computables.'}</figcaption></figure>
      {negatives.length > 0 && <DataNotice title={`${negatives.length} ${negatives.length === 1 ? 'disminución conservada' : 'disminuciones conservadas'} en ${year}`}><p>{negatives.map(({ month, category }) => `${month.monthLabel}: ${category.code} ${category.name}`).join(' · ')}. Un valor negativo indica que el <strong>acumulado disminuyó respecto del corte anterior</strong>; no es un monto anual negativo ni un error de escala. En la composición se representa como un descuento y conserva su signo en tablas y tarjetas.</p></DataNotice>}
      <details className="ip3-data-disclosure"><summary>Ver matriz mensual por raíz oficial</summary><div className="table-scroll ip3-matrix"><table><caption>Variación mensual {year} por raíz oficial, en CLP</caption><thead><tr><th scope="col">Mes</th>{annual.categories.map(category => <th scope="col" key={category.code} className="numeric">{category.code}<span className="ip3-sr-only"> {category.name}</span></th>)}</tr></thead><tbody>{months.map(month => <tr key={month.period}><th scope="row">{month.monthLabel}</th>{month.categories.map(category => <td key={category.code} className={`numeric${category.negative ? ' negative-value' : ''}`} title={`${category.code} ${category.name}. ${month.reason}`}>{formatClp(category.valueClp)}{category.pendingAdjustment && <span className="ip3-partial-mark">Ajuste pendiente</span>}{category.negative && <span className="ip3-sr-only"> Disminución del acumulado conservada.</span>}</td>)}</tr>)}</tbody></table></div></details>
    </section>

    <section className="ip3-section ip3-period-section" aria-labelledby="ip3-period-title">
      <div className="ip3-section-heading"><div><span className="overline">03 · Detalle y evidencia</span><h2 id="ip3-period-title">Una ficha para cada mes, incluido el vacío</h2><p>Seleccione un período, compare sus dos cifras y despliegue los ítems desde cada raíz.</p></div>{yearControl('Año de la ficha mensual')}</div>
      <div className="ip3-month-selector" role="group" aria-label={`Seleccionar mes de ${year}`}>{months.map(month => <button key={month.period} className={`${month.state}${month.pendingAdjustment ? ' pending-adjustment' : ''}`} aria-pressed={month.month === selectedMonth} onClick={() => setSelectedMonth(month.month)} title={month.reason}><span>{month.monthLabel.slice(0, 3)}</span><small>{month.pendingAdjustment ? 'Ajuste pendiente' : month.totalClp === null ? 'Sin variación' : 'Disponible'}</small></button>)}</div>
      <MonthEvidence point={selectedPeriod} />
      <div className="ip3-selected-table-heading"><h3>Raíces oficiales en {selectedPeriod.monthLabel.toLowerCase()}</h3><span>{selectedPeriod.family} · {selectedPeriod.period}</span></div>
      <MonthlyRootsTable key={selectedPeriod.period} point={selectedPeriod} detail={monthDetail} />
      <MonthTraceControls key={`trace-${selectedPeriod.period}`} point={selectedPeriod} detail={monthDetail} />
    </section>

    <section className="ip3-next-step"><FileText aria-hidden="true" /><div><h2>¿Necesita revisar el documento completo?</h2><p>Acceda al inventario por año, filtre por fuente o estado y descargue las series estructuradas con sus huellas.</p></div><Link className="button primary" to="/informacion-presupuestaria/documentos">Documentos y datos <ArrowRight size={16} aria-hidden="true" /></Link></section>
    <p className="ip3-method-footnote"><Info size={15} aria-hidden="true" /> La cuenta 34 representa servicio de la deuda como categoría documental; su desagregación no calcula ni representa deuda vigente.</p>
  </div>
}

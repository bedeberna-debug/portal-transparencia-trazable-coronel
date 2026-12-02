import { useMemo, useState } from 'react'

const base = import.meta.env.BASE_URL || './'
const withBase = (url: string) => url.startsWith('/') ? `${base}${url.slice(1)}` : url
import { AlertTriangle, ArrowDownToLine, ArrowUpRight, CheckCircle2, ChevronDown, Database, FileJson, FileText, Filter, Search, ShieldCheck } from 'lucide-react'
import { useOutletContext } from 'react-router'
import { DataNotice, ModuleHomeLink } from './components'
import { formatClp } from './data'
import type { PresentationData } from './types'

const MONTH_LABELS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

export default function Documents() {
  const data = useOutletContext<PresentationData>()
  const [year, setYear] = useState('todos')
  const [family, setFamily] = useState('todas')
  const [flow, setFlow] = useState('todos')
  const [state, setState] = useState('todos')
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => data.documents.filter(document => {
    const haystack = `${document.id} ${document.fileName} ${document.form} ${document.monthLabel} ${document.sha256}`.toLocaleLowerCase('es-CL')
    return (year === 'todos' || document.year === Number(year))
      && (family === 'todas' || document.family === family)
      && (flow === 'todos' || document.flow === flow)
      && (state === 'todos' || document.state === state)
      && (!query.trim() || haystack.includes(query.trim().toLocaleLowerCase('es-CL')))
  }), [data.documents, year, family, flow, state, query])
  const reset = () => { setYear('todos'); setFamily('todas'); setFlow('todos'); setState('todos'); setQuery('') }
  const quarantineCount = data.documents.filter(document => document.state === 'cuarentena').length

  return <div className="container page ip3-documents-page">
    <ModuleHomeLink />
    <header className="ip3-documents-heading"><div><span className="overline">Repositorio verificable · 2023—2025</span><h1>Documentos y datos</h1><p>Consulte el original, compruebe su estado y descargue los agregados sin perder la relación con la fuente.</p></div><Database size={38} aria-hidden="true" /></header>

    <section className="ip3-repository-stats" aria-label="Resumen del repositorio">
      <article><FileText aria-hidden="true" /><strong>{data.documents.length}</strong><span>PDF con SHA-256 verificado</span></article>
      <article><CheckCircle2 aria-hidden="true" /><strong>{data.documents.length - quarantineCount}</strong><span>Documentos aceptados</span></article>
      <article><AlertTriangle aria-hidden="true" /><strong>{quarantineCount}</strong><span>Versiones en cuarentena</span></article>
      <article><ShieldCheck aria-hidden="true" /><strong>6 / 6</strong><span>Totales anuales reconciliados</span></article>
    </section>

    <DataNotice title="Integración oficial con ajuste pendiente"><p>Los cuatro informes BEP en cuarentena y tres cortes siguientes integran <strong>75 variaciones por raíz y 7 totales mensuales</strong> desde acumulados oficiales consecutivos. Las cifras quedan marcadas como ajuste pendiente, sin cambiar el estado documental ni ocultar las discordancias. Julio y agosto de 2025 conservan su ausencia de variación.</p></DataNotice>

    <section className="ip3-section" aria-labelledby="ip3-official-title">
      <div className="ip3-section-heading"><div><span className="overline">01 · Documentos oficiales</span><h2 id="ip3-official-title">Originales por período</h2><p>Filtre por año, fuente, flujo o estado. Cada entrada permite abrir y descargar el mismo archivo verificado.</p></div><span className="ip3-source-badge">PDF · SHA-256</span></div>
      <div className="ip3-document-filters">
        <label>Año<select aria-label="Año" value={year} onChange={event => setYear(event.target.value)}><option value="todos">Todos los años</option>{data.years.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
        <label>Fuente<select aria-label="Fuente" value={family} onChange={event => setFamily(event.target.value)}><option value="todas">BEP y ESP</option><option value="BEP">BEP</option><option value="ESP">ESP</option></select></label>
        <label>Flujo<select aria-label="Flujo" value={flow} onChange={event => setFlow(event.target.value)}><option value="todos">Gastos e ingresos</option><option value="gastos">Gastos</option><option value="ingresos">Ingresos</option></select></label>
        <label>Estado<select aria-label="Estado" value={state} onChange={event => setState(event.target.value)}><option value="todos">Todos los estados</option><option value="aceptado">Aceptado</option><option value="cuarentena">Cuarentena</option></select></label>
        <label className="ip3-document-search">Buscar documento o SHA-256<div><Search size={16} aria-hidden="true" /><input aria-label="Buscar documento o SHA-256" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Ej.: 2025-08 o ESP ingresos" /></div></label>
        <button type="button" className="button secondary" onClick={reset}><Filter size={15} aria-hidden="true" /> Limpiar filtros</button>
      </div>
      <div className="ip3-results-line" aria-live="polite"><strong>{filtered.length} documentos</strong><span>{filtered.length === data.documents.length ? 'Inventario completo' : 'Resultado de los filtros aplicados'}</span></div>
      {data.years.map(itemYear => {
        const documents = filtered.filter(document => document.year === itemYear)
        if (!documents.length) return null
        return <details className="ip3-year-documents" key={itemYear} open={year !== 'todos' || Boolean(query) || state !== 'todos'}>
          <summary><span><ChevronDown size={18} aria-hidden="true" /><strong>{itemYear}</strong><small>BEP y ESP · gastos e ingresos</small></span><b>{documents.length} archivos</b></summary>
          <div className="ip3-document-list">{documents.map(document => <article id={`documento-${document.id}`} key={document.id} className={document.state === 'cuarentena' ? 'quarantine' : ''}>
            <div className="ip3-document-period"><span>{document.monthLabel}</span><strong>{document.family}</strong><small>{document.flow}</small></div>
            <div className="ip3-document-main"><div><h3>{document.fileName}</h3><span className={`ip3-doc-state ${document.state}`}>{document.state === 'aceptado' ? <CheckCircle2 size={13} aria-hidden="true" /> : <AlertTriangle size={13} aria-hidden="true" />}{document.state}</span></div><p>{document.form} · corte {document.period}</p><p className="ip3-document-reason">{document.reason}</p><details className="ip3-hash-disclosure"><summary>Ver identificador y huella</summary><code>{document.id}</code><code>SHA-256: {document.sha256}</code></details></div>
            <div className="ip3-document-buttons"><a className="button primary small" href={withBase(document.url)} target="_blank" rel="noreferrer">Abrir PDF <ArrowUpRight size={14} aria-hidden="true" /></a><a className="button secondary small" href={withBase(document.url)} download={`${document.id}.pdf`}><ArrowDownToLine size={14} aria-hidden="true" /> Descargar</a></div>
          </article>)}</div>
        </details>
      })}
      {!filtered.length && <div className="ip3-empty-results"><Search aria-hidden="true" /><h3>No hay documentos con estos filtros</h3><p>Pruebe otro período o restablezca el inventario completo.</p><button className="button secondary" onClick={reset}>Restablecer filtros</button></div>}
    </section>

    <section className="ip3-section" aria-labelledby="ip3-data-title">
      <div className="ip3-section-heading"><div><span className="overline">02 · Datos codificados</span><h2 id="ip3-data-title">Trayectorias y jerarquía listas para análisis</h2><p>CSV de raíces y JSON bajo demanda con subtítulos, ítems, asignaciones, página y línea de origen.</p></div><FileJson aria-hidden="true" /></div>
      <div className="ip3-download-years">{data.years.map(itemYear => <details key={itemYear}><summary><span><ChevronDown size={17} aria-hidden="true" /><strong>Descargas {itemYear}</strong></span><small>Anual, mensual y detalle jerárquico</small></summary><div className="ip3-download-grid">{data.downloads.filter(item => item.year === itemYear).map(item => <a key={item.fileName} href={withBase(item.url)} download={item.fileName}><ArrowDownToLine size={20} aria-hidden="true" /><span><strong>{item.flow === 'gastos' ? 'Gastos' : 'Ingresos'} · {item.kind}</strong><small>CSV · {item.kind === 'anual' ? 'ESP, acumulado a diciembre' : item.flow === 'gastos' ? 'BEP, variación entre cortes y ajuste pendiente marcado' : 'ESP, ingreso percibido del período'}</small></span><b>{item.fileName}</b></a>)}{data.detailFiles.filter(item => item.year === itemYear).map(item => <a key={item.fileName} href={withBase(item.url)} download={item.fileName}><FileJson size={20} aria-hidden="true" /><span><strong>{item.flow === 'gastos' ? 'Gastos' : 'Ingresos'} · detalle</strong><small>JSON · raíz, subtítulo, ítem y asignación</small></span><b>{item.fileName}</b></a>)}</div></details>)}</div>
      <a className="ip3-json-download" href={`${base}data/informacion-presupuestaria/v3/presentacion.json`} download="presentacion-presupuestaria-v3.json"><FileJson size={26} aria-hidden="true" /><span><strong>Presentación general 2023–2025</strong><small>JSON · 72 cortes mensuales, 6 cierres anuales, inventario documental y análisis de cuarentenas</small></span><ArrowDownToLine size={20} aria-hidden="true" /></a>
    </section>

    <section className="ip3-section" aria-labelledby="ip3-coverage-title">
      <div className="ip3-section-heading"><div><span className="overline">03 · Cobertura vigente</span><h2 id="ip3-coverage-title">Qué queda integrado y qué sigue pendiente</h2><p>Los vacíos no se transforman en ceros. La integración oficial conserva las discrepancias y no cambia el estado documental.</p></div></div>
      <div className="ip3-coverage-table table-scroll"><table><thead><tr><th scope="col">Serie</th><th scope="col">Documentos aceptados</th><th scope="col">Totales de variación</th><th scope="col">Cobertura y límites</th></tr></thead><tbody>
        <tr><th scope="row">BEP gastos 2023</th><td>9 / 12</td><td>12 / 12</td><td>Agosto–diciembre integrados con ajuste pendiente. Cada corte presenta 11 raíces comparables; la raíz 25 no se inventa.</td></tr>
        <tr><th scope="row">BEP gastos 2024</th><td>11 / 12</td><td>12 / 12</td><td>Febrero y marzo integrados con ajuste pendiente. Presentan 10 raíces comparables; las raíces 25 y 32 permanecen no disponibles.</td></tr>
        <tr><th scope="row">BEP gastos 2025</th><td>11 / 12</td><td>10 / 12</td><td>Julio ausente; agosto sin variación. No se habilita una integración que salte julio.</td></tr>
        <tr><th scope="row">ESP ingresos 2023</th><td>12 / 12</td><td>12 / 12</td><td>Serie anual completa.</td></tr>
        <tr><th scope="row">ESP ingresos 2024</th><td>12 / 12</td><td>12 / 12</td><td>Serie completa; la disminución de noviembre, cuenta 13, se conserva.</td></tr>
        <tr><th scope="row">ESP ingresos 2025</th><td>11 / 12</td><td>10 / 12</td><td>Julio ausente; agosto sin variación definitiva.</td></tr>
        <tr><th scope="row">ESP gastos 2025</th><td>11 / 12</td><td>No aplica</td><td>La vista mensual de gastos usa BEP; ESP entrega el detalle anual.</td></tr>
      </tbody></table></div>
      <div className="ip3-quarantine-grid">{data.quarantineAnalysis.map(item => {
        const document = data.documents.find(entry => entry.id === item.documentId)
        const label = `${MONTH_LABELS[Number(item.period.slice(-2)) - 1]} de ${item.period.slice(0, 4)}`
        return <article key={item.documentId}><AlertTriangle size={19} aria-hidden="true" /><span>Cuarentena · integrado con ajuste pendiente</span><h3>{label}</h3><p><strong>{item.integratedRoots.length} raíces integradas.</strong> Discordancias declaradas en {item.affectedRoots.join(', ')}. El acumulado impreso reconcilia con las raíces y su variación ya se muestra con advertencia.</p><details><summary>Ver unidades afectadas y cifras</summary><p>{item.issueCount} controles localizados. Variación del corte: <strong>{formatClp(item.totalVariationClp)}</strong>. {item.dependentPeriod && `También se integró ${item.dependentPeriod} por depender de este antecedente.`} {item.note}</p></details>{document && <a href={document.url} target="_blank" rel="noreferrer">Abrir documento en cuarentena <ArrowUpRight size={13} aria-hidden="true" /></a>}</article>
      })}</div>
    </section>

    <section className="ip3-section ip3-methodology" aria-labelledby="ip3-method-title">
      <div className="ip3-section-heading"><div><span className="overline">04 · Método de lectura</span><h2 id="ip3-method-title">Reglas que la interfaz no altera</h2></div></div>
      <div className="ip3-method-grid"><article><span>01</span><h3>Una fuente por cifra</h3><p>Gastos anuales e ingresos anuales usan ESP. Gastos mensuales usan BEP; ingresos mensuales usan ESP. No se combinan fuentes para rellenar una observación.</p></article><article><span>02</span><h3>Jerarquía, no doble suma</h3><p>La raíz se desagrega en subtítulos, ítems y asignaciones con sus valores impresos. Ningún nivel se vuelve a sumar a su padre.</p></article><article><span>03</span><h3>Acumulado no es variación</h3><p>El cierre anual no se obtiene sumando deltas. Un negativo mensual comunica una disminución del acumulado, no un total anual negativo.</p></article><article><span>04</span><h3>Integración observada</h3><p>Las cifras de cuarentenas y cortes dependientes provienen de acumulados oficiales consecutivos. Se muestran con ajuste pendiente, conservando las observaciones y los vacíos sin par comparable.</p></article></div>
      <DataNotice title="Validación e integración"><p>La construcción v3 reporta 34/34 controles conformes y la evaluación documental 28/28. Los agregados fuente permanecen intactos; la presentación distingue los datos oficiales con ajuste pendiente. Los seis cierres anuales tienen diferencia de reconciliación 0 CLP.</p></DataNotice>
    </section>
  </div>
}

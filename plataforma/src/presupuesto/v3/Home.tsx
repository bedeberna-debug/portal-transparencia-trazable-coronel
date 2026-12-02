import { useState } from 'react'
import { ArrowRight, BookOpenCheck, Database, FileCheck2, Landmark, TrendingDown, TrendingUp } from 'lucide-react'
import { Link, useOutletContext } from 'react-router'
import { AnnualEvidence, DataNotice, YearSelector } from './components'
import { annualFor, formatClp } from './data'
import type { PresentationData } from './types'

export default function Home() {
  const data = useOutletContext<PresentationData>()
  const [year, setYear] = useState(2025)
  const gastos = annualFor(data, 'gastos', year)
  const ingresos = annualFor(data, 'ingresos', year)
  return <div className="ip3-home">
    <section className="ip3-home-hero">
      <div className="container ip3-hero-grid">
        <div>
          <span className="overline">Municipalidad de Coronel · 2023—2025</span>
          <h1><Link to="/" title="Volver al portal general">Información Presupuestaria</Link></h1>
          <p>Gastos e ingresos municipales con su métrica, período y documento oficial de respaldo.</p>
          <div className="hero-actions"><Link className="button primary" to="/informacion-presupuestaria/gastos">Explorar gastos <ArrowRight size={17} aria-hidden="true" /></Link><Link className="button secondary" to="/informacion-presupuestaria/documentos">Ir a documentos y datos</Link></div>
        </div>
        <aside className="ip3-hero-proof"><Landmark size={23} aria-hidden="true" /><strong>Trazabilidad de origen</strong><p>De la raíz oficial al ítem y sus asignaciones. Sin imputaciones ni interpolaciones.</p><span>3 años · 141 documentos verificados</span></aside>
      </div>
    </section>

    <div className="container ip3-home-content">
      <section className="ip3-home-section" aria-labelledby="ip3-explore-title">
        <div className="ip3-section-heading"><div><span className="overline">Explore por necesidad</span><h2 id="ip3-explore-title">Del panorama a la evidencia</h2></div><span className="ip3-section-index">01 / Recorridos</span></div>
        <div className="ip3-access-grid">
          <Link to="/informacion-presupuestaria/gastos" className="gastos"><TrendingDown aria-hidden="true" /><span className="overline">Ejecución anual y mensual</span><h3>Gastos del municipio</h3><p>Distribución anual ESP, detalle por ítems y variación mensual BEP con todos los huecos explicados.</p><span className="ip3-card-link">Explorar gastos <ArrowRight size={16} aria-hidden="true" /></span></Link>
          <Link to="/informacion-presupuestaria/ingresos" className="ingresos"><TrendingUp aria-hidden="true" /><span className="overline">Percibido y composición</span><h3>Ingresos del municipio</h3><p>Distribución anual y trayectoria mensual ESP, con ajustes negativos conservados y trazables.</p><span className="ip3-card-link">Explorar ingresos <ArrowRight size={16} aria-hidden="true" /></span></Link>
          <Link to="/informacion-presupuestaria/documentos" className="documentos"><Database aria-hidden="true" /><span className="overline">Fiscalización y análisis</span><h3>Documentos y datos</h3><p>PDF originales, estados de aceptación, huellas SHA-256 y descargas estructuradas por año.</p><span className="ip3-card-link">Abrir repositorio <ArrowRight size={16} aria-hidden="true" /></span></Link>
        </div>
      </section>

      <section className="ip3-home-section" aria-labelledby="ip3-cierre-title">
        <div className="ip3-section-heading"><div><span className="overline">Cierre anual {year}</span><h2 id="ip3-cierre-title">Dos cifras, dos contratos de medición</h2><p>Ambos indicadores usan ESP y el acumulado a diciembre del año seleccionado. Abra la evidencia para revisar fuente, métrica y PDF.</p></div><YearSelector years={data.years} value={year} onChange={setYear} label="Año del cierre anual" compact /></div>
        <div className="ip3-home-metrics" aria-live="polite">
          <article className="ip3-home-metric gastos"><div className="ip3-metric-heading"><TrendingDown size={22} aria-hidden="true" /><span>Gastos · obligación devengada</span></div><strong>{formatClp(gastos.totalClp)}</strong><p>Acumulado a diciembre de {year}. No representa pagos ni una suma de variaciones mensuales.</p><AnnualEvidence point={gastos} compact /></article>
          <article className="ip3-home-metric ingresos"><div className="ip3-metric-heading"><TrendingUp size={22} aria-hidden="true" /><span>Ingresos · ingreso percibido</span></div><strong>{formatClp(ingresos.totalClp)}</strong><p>Acumulado a diciembre de {year}. Incluye las raíces oficiales informadas en el documento.</p><AnnualEvidence point={ingresos} compact /></article>
        </div>
      </section>

      <section className="ip3-home-section ip3-reading-guide" aria-labelledby="ip3-reading-title">
        <div><FileCheck2 aria-hidden="true" /><h2 id="ip3-reading-title">Cómo leer sin confundir las cifras</h2></div>
        <div className="ip3-reading-columns"><article><span>ESP</span><h3>Cierre anual</h3><p>La distribución anual corresponde al acumulado a diciembre. Puede bajar de la raíz al subtítulo, ítem y asignación sin volver a sumar los niveles.</p></article><article><span>BEP / ESP</span><h3>Variación mensual</h3><p>Gastos utiliza BEP e ingresos utiliza ESP. El selector alterna áreas por raíz y trayectoria total sobre la misma variación entre cortes.</p></article><article><span>Vacíos</span><h3>Ausencia visible</h3><p>Julio de 2025 no tiene documento propio. Las cuarentenas BEP integran sus cifras oficiales con ajuste pendiente; las raíces sin par comparable permanecen vacías.</p></article></div>
      </section>
      <DataNotice title="Cobertura e integración con ajuste pendiente"><p>Los cuatro informes BEP en cuarentena y tres cortes dependientes integran sus cifras oficiales con advertencia de ajuste pendiente, sin modificar los agregados fuente ni ocultar las discordancias. Julio y agosto de 2025 conservan su ausencia de variación. La metodología y las causas están en <Link to="/informacion-presupuestaria/documentos">Documentos y datos</Link>.</p></DataNotice>
      <div className="ip3-bottom-note"><BookOpenCheck size={18} aria-hidden="true" /><span>Los seis totales anuales reconcilian con sus raíces oficiales: diferencia 0 CLP.</span></div>
    </div>
  </div>
}

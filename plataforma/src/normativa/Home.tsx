import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { Notice } from '../components/Common'
import { formatNumber, useNormativa } from './data'
import { normativaNavigation } from './navigation'

export default function NormativaHome() {
  const { manifest } = useNormativa()
  const count = manifest.conteos.publicados
  const metrics = [
    ['Documentos en catálogo', count.documentos, 'Incluye inventario no contrastado, claramente rotulado.'],
    ['Unidades estructurales', count.unidades, 'Con relación y respaldo elegibles.'],
    ['Funciones verificadas', count.funciones_verificadas, `${formatNumber.format(manifest.inventario_pendiente.funciones)} registros quedan solo como inventario pendiente.`],
    ['Relaciones estructurales', count.relaciones_estructurales, 'Ninguna arista se infiere por similitud.'],
    ['Ausencias y anomalías', count.anomalias, 'Con impacto y acción pendiente.'],
  ]
  const accesses = normativaNavigation.filter(item => item.id !== 'inicio')
  return <>
    <section className="normativa-hero"><div className="container normativa-hero-grid"><div><span className="overline">Normativa y estructura · versiones 2014 / 2018 / 2025</span><h1>Normativa y Estructura Organizacional</h1><p>Una lectura navegable de los documentos, disposiciones, unidades y funciones preservados. Cada relación estructural puede perseguirse hasta su fuente.</p><div className="hero-actions"><Link className="button primary" to="/normativa/estructura">Explorar la estructura <ArrowRight size={17} /></Link><Link className="button secondary" to="/normativa/metodologia">Revisar alcance y vacíos</Link></div></div><aside><strong>Última versión localizada</strong><span>0015/2025</span><p>03-11-2025 · Reglamento Municipal</p><Link to={`/normativa/documento/${manifest.ultima_version_localizada.documento_id}`}>Abrir documento y respaldo <ArrowRight size={15} /></Link></aside></div></section>
    <div className="container normativa-home">
      <section className="page-section" aria-labelledby="normativa-accesos"><div className="section-heading"><div><h2 id="normativa-accesos">Comprender antes que explorar</h2><p>Empiece por una pregunta. La trazabilidad completa permanece disponible en cada ficha.</p></div></div><div className="normativa-access-grid">{accesses.map(({ to, label, description, icon: Icon, tone }) => <Link to={to} key={label} className={tone}><Icon size={23} aria-hidden="true" /><h3>{label}</h3><p>{description}</p><span>Entrar <ArrowRight size={15} /></span></Link>)}</div></section>
      <Notice title="Qué significa seleccionar una versión"><p>Las versiones documentales 2014, 2018 y 2025 describen respaldos localizados. No certifican la estructura vigente actual ni la práctica administrativa real.</p></Notice>
      <section className="normativa-metrics" aria-label="Cobertura publicada">{metrics.map(([label, value, note]) => <article key={label}><span>{label}</span><strong>{formatNumber.format(Number(value))}</strong><p>{note}</p></article>)}</section>
      <section className="page-section normativa-how"><div><h2>Cómo leer el módulo</h2><p>Seleccionar una unidad abre su inspector sin expandirla. El control independiente de expansión muestra sus dependientes. El respaldo normativo conecta la unidad con disposiciones, páginas, archivos y huellas.</p></div><div><h2>Qué no se completa por supuestos</h2><p>Las {formatNumber.format(manifest.conteos.excluidos.unidades_uni_ref)} referencias <code>uni_ref_*</code> y {formatNumber.format(manifest.inventario_pendiente.referencias_texto_oficial)} referencias sin texto oficial no se elevan a contenido estructural verificado. Quedan {formatNumber.format(manifest.inventario_pendiente.disposiciones_ocr)} disposiciones OCR pendientes. Los documentos inventariados sí aparecen en el catálogo con su estado explícito.</p><Link className="text-link" to="/normativa/metodologia">Ver exclusiones y anomalías <ArrowRight size={15} /></Link></div></section>
    </div>
  </>
}

import { ArrowLeftRight, ArrowRight, BookOpenCheck, ClipboardList, Database, ExternalLink, FileSearch, Landmark, Network, UsersRound, Vote, WalletCards } from 'lucide-react'
import { Link } from 'react-router'
import CoronelTexture from '../components/CoronelTexture'

interface PortalModule {
  title: string
  status: 'Disponible' | 'En desarrollo'
  tone: string
  icon: typeof UsersRound
  to?: string
  summary: string
  meta: string
}

const modules: PortalModule[] = [
  {
    title: 'Personal y Remuneraciones',
    status: 'Disponible',
    tone: 'tone-panel',
    icon: UsersRound,
    to: '/personal',
    summary: 'Dotación, remuneraciones y horas extra mes a mes, con búsqueda de personas y fichas con trayectoria individual.',
    meta: 'Período 2023—2025 · 22.940 registros · CSV MU068 con SHA-256',
  },
  {
    title: 'Normativa y Estructura Organizacional',
    status: 'Disponible',
    tone: 'tone-method',
    icon: BookOpenCheck,
    to: '/normativa',
    summary: 'Documentos, disposiciones, unidades y funciones verificadas, navegables por versión documental con respaldo por página.',
    meta: 'Versiones 2014 / 2018 / 2025 · Relaciones trazadas a su fuente',
  },
  {
    title: 'Información Presupuestaria',
    status: 'Disponible',
    tone: 'tone-budget',
    icon: WalletCards,
    to: '/informacion-presupuestaria',
    summary: 'Gastos e ingresos con su métrica, período y documento oficial de respaldo; distribución anual y variación mensual.',
    meta: 'Período 2023—2025 · 141 documentos verificados',
  },
  {
    title: 'Transferencias de fondos',
    status: 'En desarrollo',
    tone: 'tone-transfer',
    icon: ArrowLeftRight,
    summary: '¿Qué fondos transfiere el municipio, a qué destinatarios y mediante qué instrumentos? Rendiciones incluidas.',
    meta: 'Fuente prevista: convenios y actos publicados en MU068',
  },
  {
    title: 'Trámites ante el organismo',
    status: 'En desarrollo',
    tone: 'tone-tramites',
    icon: ClipboardList,
    summary: 'Trámites, requisitos, plazos y canales declarados por el municipio, con vigencia y enlaces verificados.',
    meta: 'Fuente prevista: nómina de trámites municipal',
  },
  {
    title: 'Juntas de Vecinos y Organizaciones Comunitarias · Ley 21.146',
    status: 'En desarrollo',
    tone: 'tone-community',
    icon: Network,
    summary: 'Información municipal sobre juntas de vecinos y organizaciones comunitarias y su relación con el organismo.',
    meta: 'Fuente prevista: registros municipales · Ley 21.146',
  },
  {
    title: 'Autoridades e Historia de la Comuna',
    status: 'En desarrollo',
    tone: 'tone-authority',
    icon: Landmark,
    summary: 'Autoridades municipales del período y línea de tiempo de la historia de la comuna de Coronel.',
    meta: 'Fuente prevista: actas, resoluciones y archivo histórico',
  },
  {
    title: 'Resultados Electorales Históricos',
    status: 'En desarrollo',
    tone: 'tone-electoral',
    icon: Vote,
    summary: 'Resultados de elecciones municipales y otras votaciones celebradas en la comuna, en series históricas comparables.',
    meta: 'Fuente prevista: resultados oficiales SERVEL',
  },
]

export default function PortalHome() {
  return <>
    <section className="portal-home-hero">
      <div className="container">
        <div className="portal-home-card">
          <CoronelTexture variant="mar" />
          <div className="portal-home-card-content">
            <span className="overline">Municipalidad de Coronel · información pública verificable</span>
            <h1>Portal de Transparencia Trazable</h1>
            <p className="portal-home-welcome">Bienvenido y bienvenida. Este portal organiza la información que la Municipalidad de Coronel publica en cumplimiento de la Ley 20.285, para que pueda consultarla, compararla y comprobarla con facilidad.</p>
            <p className="portal-home-intro">Cada módulo estructura datos de transparencia activa del portal municipal (MU068) declarando su fuente, su cobertura y sus ausencias. Toda cifra es perseguible hasta su documento, archivo y huella digital de origen; todo lo que aún no puede mostrarse se declara como tal.</p>
            <div className="hero-actions portal-external-actions">
              <a className="button small secondary" href="https://www.portaltransparencia.cl/PortalPdT/directorio-de-organismos-regulados/?org=MU068" target="_blank" rel="noreferrer">Portal municipal MU068 <ExternalLink size={14} /></a>
              <a className="button small secondary" href="https://www.bcn.cl/leychile/navegar?idNorma=276363" target="_blank" rel="noreferrer">Ley 20.285 en LeyChile <ExternalLink size={14} /></a>
              <Link className="button small secondary" to="/actualizaciones">Actualizaciones del portal</Link>
            </div>
          </div>
        </div>
        <div className="portal-source-note">
          <Database size={16} aria-hidden="true" />
          <p><strong>Fuente:</strong> datos de transparencia activa del portal municipal (MU068), Ley 20.285 e IGTA.</p>
        </div>
      </div>
    </section>

    <section className="container page-section" aria-labelledby="modulos-portal">
      <div className="section-heading">
        <div><h2 id="modulos-portal">Módulos del portal</h2><p>Tres módulos disponibles y una hoja de ruta declarada: cada tarjeta indica su estado, lo que permite responder hoy y la fuente que lo respaldará.</p></div>
      </div>
      <div className="portal-module-grid">
        {modules.map(({ title, status, tone, icon: Icon, to, summary, meta }) => {
          const available = status === 'Disponible'
          return <article className={`portal-module ${tone}${available ? ' available' : ''}`} key={title}>
            <div className="portal-module-head">
              <Icon className="portal-module-icon" size={21} aria-hidden="true" />
              <span className="module-status">{status}</span>
            </div>
            <h3>{title}</h3>
            <p className="portal-module-summary">{summary}</p>
            <p className="portal-module-meta">{meta}</p>
            {to && <Link className="text-link module-entry" to={to}>Entrar al módulo <ArrowRight size={15} /></Link>}
          </article>
        })}
      </div>
    </section>

    <section className="container page-section portal-principles" aria-labelledby="como-leer">
      <div className="section-heading"><div><h2 id="como-leer">Cómo leer esta plataforma</h2><p>Producto, fuente y método se presentan como elementos distintos y comprobables.</p></div></div>
      <div className="portal-principle-grid">
        <article><FileSearch size={22} aria-hidden="true" /><h3>La fuente sigue abierta</h3><p>El portal municipal es el origen de los datos. Esta plataforma los estructura y enlaza para facilitar su revisión, sin sustituir los documentos oficiales.</p></article>
        <article><Database size={22} aria-hidden="true" /><h3>Los datos se pueden reutilizar</h3><p>Los módulos disponibles ofrecen datos estructurados y exportaciones con sus columnas de trazabilidad. La metodología documenta las transformaciones.</p></article>
        <article><ArrowRight size={22} aria-hidden="true" /><h3>Los límites son parte del resultado</h3><p>Una ausencia, una discrepancia o una comparación no calculable se muestran como tales. Ningún módulo futuro se presenta como si ya estuviera disponible.</p></article>
      </div>
    </section>
  </>
}

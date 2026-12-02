import { useEffect, useRef, useState } from 'react'
import { BarChart3, BookOpen, BookOpenCheck, ChevronDown, ExternalLink, Home, LayoutGrid, Menu, Search, UsersRound, WalletCards, X } from 'lucide-react'
import { NavLink, Outlet, Link, useLocation } from 'react-router'
import CoronelTexture from './CoronelTexture'
import escudoCoronel from '../assets/escudo-coronel-marca.png'
import { isNormativaSectionActive, normativaNavigation } from '../normativa/navigation'
import { budgetNavigation, isBudgetPath } from '../presupuesto/navigation'

const personalNav = [
  { to: '/personal', label: 'Inicio', icon: Home, tone: 'tone-home' },
  { to: '/panel', label: 'Panel general', icon: BarChart3, tone: 'tone-panel' },
  { to: '/explorador', label: 'Explorador del personal', icon: Search, tone: 'tone-explorer' },
  { to: '/estamento/Planta', label: 'Vistas estamentales', icon: UsersRound, tone: 'tone-estamental' },
  { to: '/metodologia', label: 'Metodología y fuentes', icon: BookOpen, tone: 'tone-method' },
]
const generalNav = [
  { to: '/personal', label: 'Personal y Remuneraciones', icon: UsersRound, tone: 'tone-panel' },
  { to: '/normativa', label: 'Normativa y Estructura', icon: BookOpenCheck, tone: 'tone-method' },
  { to: '/informacion-presupuestaria', label: 'Información Presupuestaria', icon: WalletCards, tone: 'tone-budget' },
]
const personalPrefixes = ['/personal', '/panel', '/explorador', '/estamento/', '/ficha/', '/metodologia']

export default function Layout() {
  const [open, setOpen] = useState(false)
  const [modulesOpen, setModulesOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement | null>(null)
  const modulesButtonRef = useRef<HTMLButtonElement | null>(null)
  const modulesPanelRef = useRef<HTMLDivElement | null>(null)
  const location = useLocation()
  const isPersonal = personalPrefixes.some(prefix => location.pathname.startsWith(prefix))
  const isNormativa = location.pathname.startsWith('/normativa')
  const isBudget = isBudgetPath(location.pathname)
  const insideModule = isPersonal || isNormativa || isBudget
  const nav = isPersonal ? personalNav : isNormativa ? normativaNavigation : isBudget ? budgetNavigation : generalNav
  const gridNav = isNormativa || isBudget
  const navAria = isPersonal ? 'Navegación del módulo Personal y Remuneraciones' : isNormativa ? 'Navegación principal de Normativa y Estructura Organizacional' : isBudget ? 'Navegación principal de Información Presupuestaria' : 'Navegación principal'
  const closeModules = () => setModulesOpen(false)
  useEffect(() => { setOpen(false); setModulesOpen(false) }, [location.pathname])
  useEffect(() => {
    if (!modulesOpen) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (dropdownRef.current?.contains(target)) return
      if (modulesButtonRef.current?.contains(target)) return
      if (modulesPanelRef.current?.contains(target)) return
      setModulesOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [modulesOpen])

  return <div className="site-shell">
    <a className="skip-link" href="#contenido">Saltar al contenido</a>
    <div className="institution-bar"><div className="container institution-inner"><span>Municipalidad de Coronel</span><span>Fuente: transparencia activa · MU068 · Ley 20.285 e IGTA</span></div></div>
    <header className="main-header">
      <CoronelTexture variant="mar" />
      <div className={`container header-inner${gridNav ? ' normativa-header-inner' : ''}`}>
        <Link to="/" className="brand" aria-label="Portal de Transparencia Trazable, portada" onClick={() => setOpen(false)}>
          <span className="brand-mark"><img src={escudoCoronel} alt="" width={22} height={30} decoding="async" /></span>
          <span><strong>Portal de Transparencia Trazable</strong><small>Municipalidad de Coronel</small></span>
        </Link>
        <button className="menu-button" aria-label={open ? 'Cerrar navegación' : 'Abrir navegación'} aria-expanded={open} onClick={() => { setOpen(!open); setModulesOpen(false) }}>{open ? <X /> : <Menu />}</button>
        {insideModule && <button ref={modulesButtonRef} className="menu-button modules-menu-button" aria-label={modulesOpen ? 'Cerrar acceso a módulos' : 'Abrir acceso a módulos'} aria-expanded={modulesOpen} onClick={() => { setModulesOpen(!modulesOpen); setOpen(false) }}>{modulesOpen ? <X /> : <LayoutGrid />}</button>}
        <nav className={`${open ? 'main-nav open' : 'main-nav'}${gridNav ? ' normativa-top-nav' : ''}${isBudget ? ' budget-top-nav' : ''}`} aria-label={navAria}>
          {nav.map(item => {
            const { to, label, icon: Icon } = item
            const tone = 'tone' in item ? item.tone : ''
            if (isNormativa) {
              const normItem = item as (typeof normativaNavigation)[number]
              const active = isNormativaSectionActive(normItem.id, location.pathname, location.search)
              return <Link key={normItem.id} to={to} onClick={() => setOpen(false)} aria-current={active ? 'page' : undefined} className={`nav-link norm-nav-link ${tone}${active ? ' active' : ''}`}><Icon size={16} aria-hidden="true" />{label}</Link>
            }
            if (isBudget) {
              const budgetItem = item as (typeof budgetNavigation)[number]
              return <NavLink key={budgetItem.to} to={budgetItem.to} end={budgetItem.end} onClick={() => setOpen(false)} className={({ isActive }) => `nav-link ip-nav-link ${budgetItem.tone}${isActive ? ' active' : ''}`}><Icon size={16} aria-hidden="true" />{label}</NavLink>
            }
            return <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => `nav-link ${tone}${isActive ? ' active' : ''}`}><Icon size={16} aria-hidden="true" />{label}</NavLink>
          })}
          {insideModule && <div className="nav-dropdown" ref={dropdownRef}>
            <button type="button" className="nav-link nav-modules-toggle" aria-expanded={modulesOpen} aria-haspopup="true" onClick={() => setModulesOpen(value => !value)}><LayoutGrid size={16} aria-hidden="true" />Módulos <ChevronDown size={14} aria-hidden="true" className={modulesOpen ? 'rotate' : ''} /></button>
            {modulesOpen && <div className="nav-dropdown-panel" role="menu" aria-label="Módulos del portal">
              <Link to="/" role="menuitem" onClick={closeModules} className={`nav-dropdown-link${location.pathname === '/' ? ' active' : ''}`}><Home size={16} aria-hidden="true" />Inicio del portal</Link>
              {generalNav.map(item => <Link key={item.to} to={item.to} role="menuitem" onClick={closeModules} className={`nav-dropdown-link ${item.tone}${location.pathname.startsWith(item.to) ? ' active' : ''}`}><item.icon size={16} aria-hidden="true" />{item.label}</Link>)}
            </div>}
          </div>}
        </nav>
        {insideModule && modulesOpen && <div className="modules-panel" ref={modulesPanelRef} aria-label="Módulos del portal">
          <div className="container modules-panel-inner">
            <Link to="/" onClick={closeModules} className={`nav-dropdown-link${location.pathname === '/' ? ' active' : ''}`}><Home size={16} aria-hidden="true" />Inicio del portal</Link>
            {generalNav.map(item => <Link key={item.to} to={item.to} onClick={closeModules} className={`nav-dropdown-link ${item.tone}${location.pathname.startsWith(item.to) ? ' active' : ''}`}><item.icon size={16} aria-hidden="true" />{item.label}</Link>)}
          </div>
        </div>}
      </div>
    </header>
    <main id="contenido"><Outlet /></main>
    <footer className="site-footer">
      <CoronelTexture variant="industria" />
      <div className="container footer-mainline">
        <strong>Portal de Transparencia Trazable</strong>
        <span className="footer-compass">Toda cifra perseguible hasta su fuente · Toda ausencia declarada.</span>
        <nav className="footer-links" aria-label="Origen y método">
          <a href="https://www.portaltransparencia.cl/PortalPdT/directorio-de-organismos-regulados/?org=MU068" target="_blank" rel="noreferrer">Portal municipal MU068 <ExternalLink size={13} aria-hidden="true" /></a>
          <Link to="/actualizaciones">Actualizaciones</Link>
          <Link to={isNormativa ? '/normativa/metodologia' : isBudget ? '/informacion-presupuestaria/documentos' : '/metodologia'}>{isNormativa ? 'Metodología y vacíos de Normativa' : isBudget ? 'Documentos, datos y cobertura presupuestaria' : 'Metodología y ausencias de Personal'}</Link>
        </nav>
      </div>
      <div className="container footer-license">
        <p>Código: <a href="https://opensource.org/license/mit" target="_blank" rel="noreferrer">MIT</a> · Datos agregados y artefactos derivados: <a href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noreferrer">CC-BY 4.0</a> · Atribución: Portal de Transparencia Trazable — Municipalidad de Coronel.</p>
        <p className="footer-author">Bernardo Alfredo Silva Quezada — Estudiante de pregrado, Departamento de Administración Pública y Ciencia Política, Facultad de Ciencias Jurídicas y Sociales, Universidad de Concepción (Chile).</p>
        <p className="footer-feedback"><a href="https://forms.gle/DX51tAEs1SyJ6Ty18" target="_blank" rel="noreferrer">Formulario de comentarios y consultas <ExternalLink size={12} aria-hidden="true" /></a></p>
        <p className="footer-version">Versión beta 0.3.4 · <Link to="/actualizaciones">registro de actualizaciones</Link></p>
        {isPersonal && <p className="glossary-global-note"><span aria-hidden="true">¡</span> El símbolo ¡ abre una tarjeta con la definición del término y su fuente normativa.</p>}
      </div>
    </footer>
  </div>
}

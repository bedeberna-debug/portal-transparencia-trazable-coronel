import { Files, RotateCcw, Search } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { Notice } from '../components/Common'
import { DocumentListItem } from './components'
import { formatNumber, useNormativa } from './data'
import { categoryLabels, documentDate, documentTitle, normalize, verificationLabel } from './utils'

export default function Documents() {
  const { documentos, estructura } = useNormativa()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') || ''
  const category = params.get('categoria') || ''
  const year = params.get('anio') || ''
  const type = params.get('tipo') || ''
  const verification = params.get('contraste') || ''
  const preserved = params.get('preservacion') || ''
  const structural = params.get('estructura') || ''
  const order = params.get('orden') || 'recientes'
  const documents = documentos.documentos
  const categories = [...new Set(documents.flatMap(document => document.categorias))].sort()
  const years = [...new Set(documents.map(document => document.anio).filter((value): value is string => Boolean(value)))].sort((a, b) => b.localeCompare(a))
  const types = [...new Set(documents.map(document => document.tipo))].sort((a, b) => a.localeCompare(b, 'es'))
  const verifications = [...new Set(documents.map(document => document.estado_verificacion))].sort()
  const filtered = documents.filter(document => {
    const haystack = normalize(`${documentTitle(document)} ${document.id} ${document.organismo_emisor} ${document.observaciones}`)
    return (!query || haystack.includes(normalize(query))) &&
      (!category || document.categorias.includes(category)) &&
      (!year || document.anio === year) &&
      (!type || document.tipo === type) &&
      (!verification || document.estado_verificacion === verification) &&
      (!preserved || (preserved === 'local' ? document.preservado_localmente : !document.preservado_localmente)) &&
      (!structural || (structural === 'si' ? document.relacion_estructura : !document.relacion_estructura))
  }).sort((a, b) => {
    if (order === 'denominacion') return a.denominacion.localeCompare(b.denominacion, 'es')
    const dates = (documentDate(a) || '').localeCompare(documentDate(b) || '')
    return order === 'antiguos' ? dates : -dates
  })
  function update(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  function clear() { setParams({}, { replace: true }) }
  const activeFilters = [query, category, year, type, verification, preserved, structural].filter(Boolean).length
  const preservedCount = documents.filter(document => document.preservado_localmente).length
  const structuralCount = documents.filter(document => document.relacion_estructura).length

  return <div className="container page norm-documents-page">
    <header className="page-heading"><div className="page-lead"><span className="overline">Catálogo único · identidades no duplicadas</span><h1>Documentos y normas</h1><p>El inventario completo convive con los documentos contrastados sin confundir sus estados. Una ficha puede ser solo una referencia externa y aun así ser útil para declarar el vacío.</p></div><Files size={44} aria-hidden="true" /></header>
    <section className="norm-catalog-metrics" aria-label="Resumen del catálogo">
      <article><strong>{formatNumber.format(documents.length)}</strong><span>documentos en catálogo</span></article>
      <article><strong>{preservedCount}</strong><span>con archivo local · 3 PDF físicos únicos</span></article>
      <article><strong>{structuralCount}</strong><span>con relación estructural publicable</span></article>
      <article><strong>{documentos.disposiciones.length}</strong><span>disposiciones elegibles</span></article>
    </section>
    <div className="norm-category-views" role="group" aria-label="Vistas por categoría">
      <button aria-pressed={!category} onClick={() => update('categoria', '')}>Todo el catálogo <span>{documents.length}</span></button>
      {categories.map(item => <button key={item} aria-pressed={category === item} onClick={() => update('categoria', category === item ? '' : item)}>{categoryLabels[item]} <span>{documents.filter(document => document.categorias.includes(item)).length}</span></button>)}
    </div>
    <section className="norm-catalog-filters" aria-label="Filtros del catálogo">
      <label className="norm-field norm-catalog-search">Buscar en el catálogo<div><Search size={17} aria-hidden="true" /><input type="search" value={query} onChange={event => update('q', event.target.value)} placeholder="Título, número, emisor o identificador" /></div></label>
      <label className="norm-field">Año<select value={year} onChange={event => update('anio', event.target.value)}><option value="">Todos los años</option>{years.map(item => <option key={item}>{item}</option>)}</select></label>
      <label className="norm-field">Tipo de documento<select value={type} onChange={event => update('tipo', event.target.value)}><option value="">Todos los tipos</option>{types.map(item => <option key={item}>{item}</option>)}</select></label>
      <label className="norm-field">Estado de contraste<select value={verification} onChange={event => update('contraste', event.target.value)}><option value="">Todos los estados</option>{verifications.map(item => <option key={item} value={item}>{verificationLabel(item)}</option>)}</select></label>
      <label className="norm-field">Preservación<select value={preserved} onChange={event => update('preservacion', event.target.value)}><option value="">Cualquier preservación</option><option value="local">Archivo local preservado</option><option value="externa">Solo referencia externa</option></select></label>
      <label className="norm-field">Relación estructural<select value={structural} onChange={event => update('estructura', event.target.value)}><option value="">Con o sin relación</option><option value="si">Con relación estructural</option><option value="no">Sin relación estructural</option></select></label>
      <label className="norm-field">Orden<select value={order} onChange={event => update('orden', event.target.value)}><option value="recientes">Fecha: más recientes</option><option value="antiguos">Fecha: más antiguos</option><option value="denominacion">Denominación A–Z</option></select></label>
      <button className="button secondary" onClick={clear} disabled={!activeFilters && order === 'recientes'}><RotateCcw size={16} />Limpiar filtros{activeFilters ? ` (${activeFilters})` : ''}</button>
    </section>
    <div className="norm-catalog-explanations">
      <details className="data-disclosure"><summary>Cómo interpretar ámbito, contraste y preservación</summary><div className="disclosure-content"><p>El tinte y la etiqueta <strong>Municipal</strong> o <strong>Nacional relacionado</strong> describen el ámbito documental. <strong>Contraste</strong> describe el cotejo con la fuente y <strong>preservación</strong> indica si existe una copia local con huella. Son ejes independientes y ninguno certifica vigencia.</p></div></details>
      <details className="data-disclosure"><summary>Qué significa «relación estructural»</summary><div className="disclosure-content"><p>El documento respalda al menos una relación publicable entre las {estructura.unidades.length} unidades de la estructura. La ausencia de esta marca no elimina el documento del inventario ni prueba que sea irrelevante.</p></div></details>
      <details className="data-disclosure"><summary>Diario Oficial como dato complementario</summary><div className="disclosure-content"><p>La etiqueta de Diario Oficial informa una vía de publicación. No reemplaza el ámbito municipal o nacional ni modifica los estados de contraste y preservación.</p></div></details>
    </div>
    <div className="section-heading norm-catalog-results"><div><h2>{formatNumber.format(filtered.length)} resultado{filtered.length === 1 ? '' : 's'}</h2><p>{activeFilters ? `${activeFilters} filtro${activeFilters === 1 ? '' : 's'} activo${activeFilters === 1 ? '' : 's'}; los criterios se combinan.` : 'Catálogo completo, sin filtros aplicados.'}</p></div></div>
    {filtered.length ? <div className="norm-document-list">{filtered.map(document => <DocumentListItem key={document.id} document={document} />)}</div> : <Notice title="No hay documentos con esta combinación" tone="warning"><p>No se trata de una ausencia documental demostrada: los filtros pueden ser demasiado restrictivos. Límpielos para recuperar las 133 identidades del catálogo.</p><button className="button secondary" onClick={clear}>Limpiar filtros</button></Notice>}
  </div>
}

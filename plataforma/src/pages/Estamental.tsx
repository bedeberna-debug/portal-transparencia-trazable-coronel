import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import type { Categoria, CommonData } from '../types'
import { CATEGORIAS } from '../types'
import { combineTraces, compactMoney, decimal, money, number, periodLabel } from '../lib/data'
import { COLORS, EstamentoStackedChart, SimpleBars } from '../components/Charts'
import type { DimensionEstamento, MetricaBarra } from '../components/Charts'
import { DataDisclosure, GenderLegend, Metric, Notice, PageHeading, SectionHeading, ZeroNote } from '../components/Common'
import { GlossaryCard } from '../components/Glossary'
import { SourceButton } from '../components/Source'
import { estadoInforme } from '../lib/format'

export default function Estamental({ data }: { data: CommonData }) {
  const { categoria: raw } = useParams()
  const categoria = decodeURIComponent(raw || '') as Categoria
  const [metric, setMetric] = useState<MetricaBarra>('dotacion_registros')
  const [dimension, setDimension] = useState<DimensionEstamento>(categoria === 'Honorarios' ? 'estamento_estimado' : 'estamento')
  useEffect(() => { setDimension(categoria === 'Honorarios' ? 'estamento_estimado' : 'estamento') }, [categoria])
  if (!CATEGORIAS.includes(categoria)) return <Navigate to="/estamento/Planta" replace />
  const supportsEstimated = data.meta.estamento_estimado.categorias_cubiertas.includes(categoria)
  const effectiveDimension: DimensionEstamento = supportsEstimated ? dimension : 'estamento'
  const dimensionHoras = effectiveDimension === 'estamento' ? 'estamento_publicado' : 'estamento_estimado'
  const rows = data.panel.filter(row => row.categoria === categoria)
  const latest = rows.find(row => row.periodo === data.meta.ultimo_periodo)!
  const allSegments = (effectiveDimension === 'estamento' ? data.estamentos : data.estamentosEstimados).filter(row => row.categoria === categoria)
  const latestEstamento = allSegments.filter(row => row.periodo === latest.periodo)
  const allHours = data.horasEstamento.filter(row => row.categoria === categoria && row.dimension === dimensionHoras && row.tipo === 'Total')
  const latestHours = allHours.filter(row => row.periodo === latest.periodo)
  const segmentLabel = (row: (typeof allSegments)[number]) => 'estamento' in row ? row.estamento : row.estamento_estimado
  const genderRows = data.genero.filter(row => row.categoria === categoria && row.periodo === latest.periodo)
  const femenino = genderRows.reduce((s, r) => s + r.femenino, 0)
  const masculino = genderRows.reduce((s, r) => s + r.masculino, 0)
  const totalGenero = femenino + masculino + genderRows.reduce((s, r) => s + r.no_clasificado, 0)
  const resumen = data.resumen[categoria]
  const horasTotal = latestHours.reduce((s, r) => s + (r.horas || 0), 0)
  const montoHoras = latestHours.reduce((s, r) => s + (r.monto_clp || 0), 0)
  const horasNoInforma = latestHours.reduce((s, r) => s + r.registros_no_informa, 0)
  const horasNoAplica = latestHours.reduce((s, r) => s + r.registros_no_aplica, 0)
  const horasCeros = latestHours.reduce((s, r) => s + r.registros_cero_informado, 0)
  const desvinculacion = data.desvinculacion.filter(row => row.periodo.startsWith('2025'))
  const controls = <div className="chart-controls">
    <label className="select-inline">Métrica<select data-testid="estamental-metric" value={metric} onChange={event => setMetric(event.target.value as MetricaBarra)}><option value="dotacion_registros">Dotación</option><option value="gasto_bruto_clp">Remuneración bruta</option><option value="horas_extra_horas">Horas extra (horas)</option></select></label>
    {supportsEstimated && <label className="select-inline">Clasificación<select data-testid="estamental-dimension" value={effectiveDimension} onChange={event => setDimension(event.target.value as DimensionEstamento)}><option value="estamento">Estamento publicado</option><option value="estamento_estimado">Estamento estimado</option></select></label>}
  </div>
  const estimatedLegend = effectiveDimension === 'estamento_estimado' && <div className="estimated-block"><p className="estimated-legend">{data.meta.estamento_estimado.leyenda_fija}</p><GlossaryCard entries={data.glosario} term="Estamento estimado" label="Sobre la estimación" /></div>
  const metricLabel = metric === 'dotacion_registros' ? 'Registros' : metric === 'gasto_bruto_clp' ? 'Remuneración bruta' : 'Horas extra'
  return <div className="container page">
    <PageHeading eyebrow="Vista estamental" title={categoria}><p>Serie mensual, remuneraciones y campos efectivamente publicados por la fuente.</p><div className="glossary-inline"><GlossaryCard entries={data.glosario} term={categoria} /><GlossaryCard entries={data.glosario} term="Persona-mes" label="Unidad de conteo" /></div></PageHeading>
    <nav className="category-tabs" aria-label="Seleccionar categoría">{CATEGORIAS.map(item => <Link key={item} data-category={item} className={item === categoria ? 'active' : ''} style={{ '--category-color': COLORS[item] } as import('react').CSSProperties} to={`/estamento/${encodeURIComponent(item)}`}>{item}</Link>)}</nav>

    <section className="data-section"><div className="metrics-grid four">
      <Metric label={`Registros, ${periodLabel(latest.periodo)}`} value={number.format(latest.dotacion_registros)} note="persona-mes publicados" source={<SourceButton trace={latest.trazabilidad} title={`${categoria}, dotación ${latest.periodo}`} compact />} />
      <Metric label="Bruto del último mes" value={compactMoney(latest.gasto_bruto_clp)} note={`${latest.registros_bruta_no_informa} ceros canónicos`} source={<SourceButton trace={latest.trazabilidad} title={`${categoria}, bruto ${latest.periodo}`} compact />} />
      <Metric label={`Horas extra, ${periodLabel(latest.periodo)}`} value={categoria === 'Honorarios' ? 'No aplica' : decimal.format(horasTotal)} note={categoria === 'Honorarios' ? 'La fuente no publica horas extra' : `${money.format(montoHoras)} · ${horasCeros} ceros informados · ${horasNoInforma} No informa · ${horasNoAplica} No aplica`} source={<SourceButton trace={combineTraces(latestHours.map(r => r.trazabilidad))} title={`${categoria}, horas extra ${latest.periodo}`} compact />} />
      <Metric label="Identificadores heredados" value={number.format(data.meta.conteos.trabajadores_id_por_categoria[categoria])} note="No equivalen a identidad global validada" source={<SourceButton trace={combineTraces(rows.map(r => r.trazabilidad))} title={`${categoria}, identificadores heredados 2023-2025`} compact />} />
    </div><ZeroNote count={latest.registros_bruta_no_informa} entries={data.glosario} /></section>

    <section className="data-section"><SectionHeading title="Evolución mensual por estamento" description="Barras apiladas absolutas; el tooltip informa solo el segmento bajo el cursor y su participación en la barra." action={controls} />
      {metric === 'horas_extra_horas' && categoria === 'Honorarios' ? <Notice title="Horas extra: No aplica"><p>La fuente de Honorarios no publica horas extra. Los segmentos permanecen declarados como «No aplica», sin convertirlos en cero.</p></Notice> : <EstamentoStackedChart rows={metric === 'horas_extra_horas' ? allHours : allSegments} metric={metric} dimension={effectiveDimension} glossary={data.glosario} />}
      {estimatedLegend}
      {metric === 'gasto_bruto_clp' && <ZeroNote count={allSegments.reduce((sum, row) => sum + row.registros_bruta_no_informa, 0)} entries={data.glosario} />}
      {metric === 'horas_extra_horas' && <p className="zero-note">La composición usa solo horas efectivamente informadas. Los ceros informados no agregan horas; «No informa» y «No aplica» no se transforman en cero.</p>}
      <DataDisclosure title="Datos mensuales por segmento, estados y fuentes"><div className="table-scroll tall readable-table">{metric === 'horas_extra_horas' ? <table><thead><tr><th>Período</th><th>{effectiveDimension === 'estamento' ? 'Estamento publicado' : 'Estamento estimado'}</th><th>Horas</th><th>Cero informado</th><th>No informa</th><th>No aplica</th><th>Fuente</th></tr></thead><tbody>{allHours.map(row => <tr key={`${row.periodo}-${row.estamento}`}><td>{row.periodo}</td><td>{row.estamento}</td><td className="numeric">{row.horas === null ? 'No aplica' : decimal.format(row.horas)}</td><td>{number.format(row.registros_cero_informado)}</td><td>{number.format(row.registros_no_informa)}</td><td>{number.format(row.registros_no_aplica)}</td><td><SourceButton trace={row.trazabilidad} title={`${row.estamento}, ${categoria}, ${row.periodo}`} compact /></td></tr>)}</tbody></table> : <table><thead><tr><th>Período</th><th>{effectiveDimension === 'estamento' ? 'Estamento publicado' : 'Estamento estimado'}</th><th>{metric === 'dotacion_registros' ? 'Registros' : 'Bruto CLP'}</th>{metric === 'gasto_bruto_clp' && <th>No informa</th>}<th>Fuente</th></tr></thead><tbody>{allSegments.map(row => <tr key={`${row.periodo}-${segmentLabel(row)}`}><td>{row.periodo}</td><td>{segmentLabel(row)}</td><td>{metric === 'dotacion_registros' ? number.format(row.dotacion_registros) : money.format(row.gasto_bruto_clp)}</td>{metric === 'gasto_bruto_clp' && <td>{number.format(row.registros_bruta_no_informa)}</td>}<td><SourceButton trace={row.trazabilidad} title={`${segmentLabel(row)}, ${categoria}, ${row.periodo}`} compact /></td></tr>)}</tbody></table>}</div></DataDisclosure>
    </section>

    <section className="data-section two-columns"><div><SectionHeading title={effectiveDimension === 'estamento' ? 'Estamento publicado' : 'Estamento estimado'} description={`${metricLabel} de ${periodLabel(latest.periodo)}.`} />{metric === 'horas_extra_horas' && categoria === 'Honorarios' ? <Notice title="No aplica"><p>Honorarios no publica horas extra.</p></Notice> : <SimpleBars items={metric === 'horas_extra_horas' ? latestHours.map(row => ({ label: row.estamento, value: row.horas || 0, color: COLORS[categoria] })) : latestEstamento.map(row => ({ label: segmentLabel(row), value: row[metric], color: COLORS[categoria] }))} valueLabel={metric === 'dotacion_registros' ? 'registros' : metric === 'horas_extra_horas' ? 'horas' : 'CLP'} formatValue={metric === 'gasto_bruto_clp' ? (value => money.format(value)) : metric === 'horas_extra_horas' ? (value => decimal.format(value)) : undefined} />}{estimatedLegend}<DataDisclosure title="Fuentes por estamento">{metric === 'horas_extra_horas' ? latestHours.map(row => <div className="source-line" key={row.estamento}><span>{row.estamento}: {row.registros_cero_informado} ceros · {row.registros_no_informa} No informa · {row.registros_no_aplica} No aplica</span><SourceButton trace={row.trazabilidad} title={`${row.estamento}, ${latest.periodo}`} compact /></div>) : latestEstamento.map(row => <div className="source-line" key={segmentLabel(row)}><span>{segmentLabel(row)}{metric === 'gasto_bruto_clp' ? `: ${number.format(row.registros_bruta_no_informa)} No informa` : ''}</span><SourceButton trace={row.trazabilidad} title={`${segmentLabel(row)}, ${latest.periodo}`} compact /></div>)}</DataDisclosure></div>
      <div><SectionHeading title="Género agregado" /><GenderLegend text={data.meta.privacidad.leyenda} /><div className="gender-item"><div className="gender-title"><h3>{categoria}</h3><SourceButton trace={combineTraces(genderRows.map(r => r.trazabilidad))} title={`Género agregado ${categoria}, ${latest.periodo}`} compact /></div><div className="gender-bar"><span style={{ width: `${femenino / totalGenero * 100}%` }} /><span style={{ width: `${masculino / totalGenero * 100}%` }} /></div><div className="gender-values"><span>Femenino <strong>{decimal.format(femenino / totalGenero * 100)}%</strong></span><span>Masculino <strong>{decimal.format(masculino / totalGenero * 100)}%</strong></span></div></div></div></section>

    <section className="data-section two-columns"><div><SectionHeading title="Distribución de remuneraciones" description={`Rangos de bruto en ${periodLabel(latest.periodo)}.`} /><SimpleBars items={resumen.distribucion_remuneraciones.map(row => ({ label: row.rango, value: row.registros }))} /><DataDisclosure title="Fuentes por rango">{resumen.distribucion_remuneraciones.map(row => <div className="source-line" key={row.rango}><span>{row.rango}</span><SourceButton trace={row.trazabilidad} title={`${row.rango}, ${categoria}`} compact /></div>)}</DataDisclosure></div>
      <div><SectionHeading title="Antigüedad: año de inicio" description="Seis años iniciales visibles; el resto se despliega. No se imputan fechas ausentes." /><SimpleBars items={resumen.antiguedad_por_anio_inicio.slice(0, 6).map(row => ({ label: row.anio_inicio, value: row.registros }))} />{resumen.antiguedad_por_anio_inicio.length > 6 && <DataDisclosure title={`Mostrar ${resumen.antiguedad_por_anio_inicio.length - 6} años restantes`}><SimpleBars items={resumen.antiguedad_por_anio_inicio.slice(6).map(row => ({ label: row.anio_inicio, value: row.registros }))} /></DataDisclosure>}<DataDisclosure title="Fuentes por año de inicio">{resumen.antiguedad_por_anio_inicio.map(row => <div className="source-line" key={row.anio_inicio}><span>{row.anio_inicio}</span><SourceButton trace={row.trazabilidad} title={`Inicio ${row.anio_inicio}, ${categoria}`} compact /></div>)}</DataDisclosure></div></section>

    {categoria === 'Honorarios' ? <HonorariosEspecifico data={data} /> : categoria === 'Código del Trabajo' ? <section className="data-section"><SectionHeading title="Monto de desvinculación, 2025" description="Suma mensual publicada fuera de la remuneración bruta." /><div className="metrics-grid three">{desvinculacion.map(row => <Metric key={row.periodo} label={periodLabel(row.periodo)} value={compactMoney(row.monto_desvinculacion_clp)} note={`${row.registros_cero_canonico} ceros canónicos`} source={<SourceButton trace={row.trazabilidad} title={`Desvinculación ${row.periodo}`} compact />} />)}</div></section> : null}
    <HorasEspecifico key={`${categoria}-${effectiveDimension}`} data={data} categoria={categoria} dimension={effectiveDimension} />

    <section className="data-section explorer-cta"><div><h2>Registros de {categoria}</h2><p>Abra el Explorador del personal con esta categoría ya aplicada. Podrá buscar por nombre o cargo y combinar período, estamento, bruto, horas y tipo de término.</p></div><Link className="button primary" to={`/explorador?categoria=${encodeURIComponent(categoria)}`}>Filtrar {categoria} <ArrowRight size={17} /></Link></section>
  </div>
}

function HorasEspecifico({ data, categoria, dimension }: { data: CommonData; categoria: Categoria; dimension: DimensionEstamento }) {
  const [modo, setModo] = useState<'mes' | 'anio'>('mes')
  const [mes, setMes] = useState(data.meta.ultimo_periodo)
  const [anio, setAnio] = useState(data.meta.ultimo_periodo.slice(0, 4))
  const [estamento, setEstamento] = useState('Todos')
  const dimensionHoras = dimension === 'estamento' ? 'estamento_publicado' : 'estamento_estimado'
  const disponibles = data.horasEstamento.filter(row => row.categoria === categoria && row.dimension === dimensionHoras)
  const estamentos = [...new Set(disponibles.map(row => row.estamento))].sort((a, b) => a.localeCompare(b, 'es'))
  if (categoria === 'Honorarios') return <section className="data-section hours-analysis"><SectionHeading title="Horas extra por tipo y estamento" description="Estado de la fuente para Honorarios." /><Notice title="No aplica: la fuente no publica horas extra"><p>No se calculan totales, promedios ni umbrales para esta categoría. La ausencia del campo no equivale a cero horas.</p></Notice></section>
  const enPeriodo = (periodo: string) => modo === 'mes' ? periodo === mes : periodo.startsWith(anio)
  const rows = disponibles.filter(row => enPeriodo(row.periodo) && (estamento === 'Todos' || row.estamento === estamento))
  const periodos = [...new Set(rows.filter(row => row.tipo === 'Total').map(row => row.periodo))].sort()
  const mesesIncluidos = periodos.map(periodLabel).join(', ')
  const alcance = modo === 'mes' ? periodLabel(mes) : `${anio}; meses incluidos: ${mesesIncluidos || 'ninguno'}`
  const tipos = categoria === 'Código del Trabajo' ? ['Sin desagregar'] : ['Diurnas', 'Nocturnas', 'Festivas']
  const totales = rows.filter(row => row.tipo === 'Total')
  const porEstamento = estamentos.filter(item => estamento === 'Todos' || item === estamento).map(item => {
    const subset = totales.filter(row => row.estamento === item)
    return { estamento: item, horas: subset.reduce((sum, row) => sum + (row.horas || 0), 0), monto: subset.reduce((sum, row) => sum + (row.monto_clp || 0), 0), positivos: subset.reduce((sum, row) => sum + row.registros_positivo_informado, 0), ceros: subset.reduce((sum, row) => sum + row.registros_cero_informado, 0), noInforma: subset.reduce((sum, row) => sum + row.registros_no_informa, 0), noAplica: subset.reduce((sum, row) => sum + row.registros_no_aplica, 0), trace: combineTraces(subset.map(row => row.trazabilidad)) }
  }).filter(row => row.positivos + row.ceros + row.noInforma + row.noAplica > 0)
  const casos = data.horasUmbral.registros.filter(row => row.categoria === categoria && row.dimension === dimensionHoras && enPeriodo(row.periodo) && (estamento === 'Todos' || row.estamento === estamento))
  const grupos = data.horasUmbral.grupos.filter(row => row.categoria === categoria && row.dimension === dimensionHoras && enPeriodo(row.periodo) && (estamento === 'Todos' || row.estamento === estamento))
  const insuficientes = grupos.filter(row => row.estado === 'grupo_insuficiente')
  return <section className="data-section hours-analysis" aria-label="Análisis de horas extra">
    <SectionHeading title="Horas extra por tipo y estamento" description="Seleccione un mes o una suma anual. Toda suma anual declara los meses efectivamente incluidos." />
    <div className="hours-filter-bar">
      <label className="select-inline">Período<select data-testid="hours-period-mode" value={modo} onChange={event => setModo(event.target.value as 'mes' | 'anio')}><option value="mes">Mensual</option><option value="anio">Anual</option></select></label>
      {modo === 'mes' ? <label className="select-inline">Mes<input type="month" data-testid="hours-month" min="2023-01" max="2025-12" value={mes} onChange={event => setMes(event.target.value)} /></label> : <label className="select-inline">Año<select data-testid="hours-year" value={anio} onChange={event => setAnio(event.target.value)}><option>2023</option><option>2024</option><option>2025</option></select></label>}
      <label className="select-inline">Estamento<select data-testid="hours-estamento" value={estamento} onChange={event => setEstamento(event.target.value)}><option>Todos</option>{estamentos.map(item => <option key={item}>{item}</option>)}</select></label>
    </div>
    {dimension === 'estamento_estimado' && <p className="estimated-legend">{data.meta.estamento_estimado.leyenda_fija}</p>}
    <p className="period-scope" data-testid="hours-period-scope"><strong>Período seleccionado:</strong> {alcance}. Los estados se contabilizan por separado; ninguna ausencia se convierte en cero.</p>
    <div className="metrics-grid three hours-type-metrics">{tipos.map(tipo => { const subset = rows.filter(row => row.tipo === tipo); return <Metric key={tipo} label={tipo} value={decimal.format(subset.reduce((sum, row) => sum + (row.horas || 0), 0))} note={`${money.format(subset.reduce((sum, row) => sum + (row.monto_clp || 0), 0))} · ${subset.reduce((sum, row) => sum + row.registros_cero_informado, 0)} ceros informados · ${subset.reduce((sum, row) => sum + row.registros_no_informa, 0)} No informa · ${subset.reduce((sum, row) => sum + row.registros_no_aplica, 0)} No aplica`} source={<SourceButton trace={combineTraces(subset.map(row => row.trazabilidad))} title={`${tipo}, ${categoria}, ${alcance}`} compact />} /> })}</div>
    <DataDisclosure title="Detalle por período, tipo, estamento y fuente"><div className="table-scroll tall readable-table"><table><thead><tr><th>Período</th><th>Tipo</th><th>Estamento</th><th>Horas</th><th>Monto</th><th>Positivas</th><th>Cero informado</th><th>No informa</th><th>No aplica</th><th>Fuente</th></tr></thead><tbody>{rows.map(row => <tr key={`${row.periodo}-${row.tipo}-${row.estamento}`}><td>{row.periodo}</td><td>{row.tipo}</td><td>{row.estamento}</td><td className="numeric">{row.horas === null ? 'No aplica' : decimal.format(row.horas)}</td><td className="numeric">{row.monto_clp === null ? 'No aplica' : money.format(row.monto_clp)}</td><td>{row.registros_positivo_informado}</td><td>{row.registros_cero_informado}</td><td>{row.registros_no_informa}</td><td>{row.registros_no_aplica}</td><td><SourceButton trace={row.trazabilidad} title={`${row.tipo}, ${row.estamento}, ${row.periodo}`} compact /></td></tr>)}</tbody></table></div></DataDisclosure>

    <SectionHeading title="Total de horas extra por estamento" description={alcance} />
    <div className="table-scroll readable-table" data-testid="hours-estamento-totals"><table><thead><tr><th>Estamento</th><th>Horas</th><th>Monto</th><th>Registros positivos</th><th>Cero informado</th><th>No informa</th><th>No aplica</th><th>Fuente</th></tr></thead><tbody>{porEstamento.map(row => <tr key={row.estamento}><td>{row.estamento}</td><td className="numeric">{decimal.format(row.horas)}</td><td className="numeric">{money.format(row.monto)}</td><td>{row.positivos}</td><td>{row.ceros}</td><td>{row.noInforma}</td><td>{row.noAplica}</td><td><SourceButton trace={row.trace} title={`${row.estamento}, ${alcance}`} compact /></td></tr>)}</tbody></table></div>

    <section className="threshold-section" aria-label="Casos sobre el umbral estadístico de revisión">
      <SectionHeading title="Casos sobre el umbral estadístico de revisión" description="Q3 + 1,5 × IQR por mes, categoría y estamento; solo horas informadas mayores que cero. Se exige un mínimo de cuatro valores positivos." />
      <Notice title="Interpretación y límites"><p>{data.horasUmbral.leyenda}</p><p>El umbral orienta revisión dentro del grupo comparable; no es un límite legal ni una conclusión sobre conductas.</p></Notice>
      <div className="table-scroll tall readable-table threshold-table" data-testid="hours-threshold-table"><table><thead><tr><th>Persona</th><th>Período</th><th>Categoría</th><th>Estamento</th><th>Horas</th><th>Umbral del grupo</th><th>Diferencia</th><th>Fuente</th></tr></thead><tbody>{casos.map(row => <tr key={`${row.registro_id}-${row.dimension}`} data-record={row.registro_id}><td className="person-cell"><Link to={`/ficha/${encodeURIComponent(row.id_trabajador)}`}>{row.nombre_original}</Link><small>{row.id_trabajador}</small></td><td>{row.periodo}</td><td>{row.categoria}</td><td>{row.estamento}</td><td className="numeric">{decimal.format(row.horas)}</td><td className="numeric">{decimal.format(row.umbral_horas)}</td><td className="numeric">+{decimal.format(row.diferencia_horas)}</td><td><SourceButton trace={row.trazabilidad} title={`${row.nombre_original}, ${row.periodo}, umbral de horas`} compact /></td></tr>)}</tbody></table>{!casos.length && <div className="empty-state"><h3>No hay casos sobre el umbral para esta selección</h3><p>Esto no sustituye la revisión de grupos insuficientes ni demuestra ausencia de situaciones a revisar.</p></div>}</div>
      <p className="threshold-summary">{number.format(casos.length)} casos en la selección · {number.format(insuficientes.length)} grupos no calculados por grupo comparable insuficiente.</p>
      {insuficientes.length > 0 && <DataDisclosure title={`Grupos insuficientes declarados (${insuficientes.length})`}><div className="table-scroll tall readable-table"><table><thead><tr><th>Período</th><th>Estamento</th><th>Registros del grupo</th><th>Valores positivos</th><th>Estado</th><th>Fuente</th></tr></thead><tbody>{insuficientes.map(row => <tr key={`${row.periodo}-${row.estamento}`}><td>{row.periodo}</td><td>{row.estamento}</td><td>{row.registros_grupo}</td><td>{row.registros_positivos}</td><td>No se calcula: menos de {row.minimo_grupo} valores positivos</td><td><SourceButton trace={row.trazabilidad} title={`Grupo insuficiente ${row.estamento}, ${row.periodo}`} compact /></td></tr>)}</tbody></table></div></DataDisclosure>}
    </section>
  </section>
}
function HonorariosEspecifico({ data }: { data: CommonData }) {
  const especifico = data.resumen.Honorarios.especificos
  const estados = Object.entries(especifico.informes_estados || {})
  const ultimoMes = combineTraces(data.panel.filter(row => row.categoria === 'Honorarios' && row.periodo === data.meta.ultimo_periodo).map(row => row.trazabilidad))
  const serieCompleta = combineTraces(data.panel.filter(row => row.categoria === 'Honorarios').map(row => row.trazabilidad))
  return <section className="data-section"><SectionHeading title="Pagos e informes de funciones" description="Estado del respaldo verificado para los 9.464 registros de Honorarios." /><div className="two-columns"><div><div className="gender-title"><h3 className="chart-subtitle">Tipo de pago, último mes</h3><SourceButton trace={ultimoMes} title="Tipo de pago de Honorarios, último mes" compact /></div><SimpleBars items={(especifico.tipo_pago || []).map(row => ({ label: row.valor, value: row.registros }))} /><div className="gender-title"><h3 className="chart-subtitle spaced">Número de cuotas, último mes</h3><SourceButton trace={ultimoMes} title="Número de cuotas de Honorarios, último mes" compact /></div><SimpleBars items={(especifico.numero_cuotas || []).map(row => ({ label: row.valor, value: row.registros }))} /></div><div><div className="gender-title"><h3 className="chart-subtitle">Informes de funciones, serie completa</h3><SourceButton trace={serieCompleta} title="Estados de informes de Honorarios, 2023-2025" compact /></div><SimpleBars items={estados.map(([estado, value]) => ({ label: estadoInforme(estado), value }))} /><Notice title="Respaldo documental, no contenido republicado"><p>{especifico.nota_respaldo} El explorador muestra estado, ruta y SHA-256 por registro; no se presenta como enlace activo un archivo que no está incluido en esta distribución.</p></Notice></div></div></section>
}

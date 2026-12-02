import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, BriefcaseBusiness, CalendarX2, Clock3, FileLock2 } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { CartesianGrid, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { CommonData, FichaData, TrayectoriaEntry } from '../types'
import { combineTraces, compactMoney, decimal, loadFicha, money, number, periodLabel, publicUrl, recordTrace } from '../lib/data'
import { estadoHorasLabel } from '../lib/format'
import { useIsMobile } from '../hooks/use-mobile'
import { DataDisclosure, Loading, Metric, Notice, PageHeading, SectionHeading, ZeroNote } from '../components/Common'
import { GlossaryCard } from '../components/Glossary'
import { SourceButton } from '../components/Source'
import { RecordDetail } from './Explorador'

export default function Ficha({ data }: { data: CommonData }) {
  const { id = '' } = useParams()
  const [ficha, setFicha] = useState<FichaData | null>(null)
  const [error, setError] = useState('')
  const habilitada = data.meta.ficha_individual.habilitada
  useEffect(() => {
    let active = true
    setFicha(null)
    setError('')
    if (habilitada && id) loadFicha(id).then(result => { if (active) setFicha(result) }).catch(reason => { if (active) setError(reason.message) })
    return () => { active = false }
  }, [habilitada, id])

  if (!habilitada) return <div className="container page narrow-page">
    <Link className="back-link" to="/explorador"><ArrowLeft size={16} /> Volver al explorador</Link>
    <PageHeading eyebrow="Compuerta 1 · Ficha individual" title="Trayectoria individual deshabilitada"><p>La validación de unicidad persona-período no fue aprobada para esta publicación.</p></PageHeading>
    <div className="locked-record"><FileLock2 size={40} /><h2>No se publicó una ficha para este identificador</h2><p>La proyección conserva {data.meta.ficha_individual.colisiones_id_periodo} colisiones sin resolver. Ninguna versión se eligió por monto, orden de fila o posterioridad.</p></div>
    <a className="button secondary" href={publicUrl('docs/VALIDACION_UNICIDAD_PERSONA_PERIODO_v1.md')} target="_blank" rel="noreferrer">Abrir validación de unicidad</a>
  </div>
  if (error) return <div className="container page narrow-page"><Link className="back-link" to="/explorador"><ArrowLeft size={16} /> Volver al explorador</Link><Notice title="No existe una ficha para este identificador" tone="warning"><p>{error}</p></Notice></div>
  if (!ficha) return <Loading label="Cargando trayectoria individual y sus fuentes…" />
  return <FichaPublicada ficha={ficha} data={data} />
}

function FichaPublicada({ ficha, data }: { ficha: FichaData; data: CommonData }) {
  const isMobile = useIsMobile()
  const [metricaTrayectoria, setMetricaTrayectoria] = useState<'bruto' | 'horas'>('bruto')
  const publicadas = useMemo(() => ficha.trayectoria.filter((entry): entry is TrayectoriaEntry & { registro: NonNullable<TrayectoriaEntry['registro']> } => Boolean(entry.registro)), [ficha])
  const alternas = useMemo(() => ficha.trayectoria.flatMap(entry => entry.versiones_alternas), [ficha])
  const trazabilidad = useMemo(() => combineTraces([...publicadas.map(entry => recordTrace(entry.registro)), ...alternas.map(recordTrace)]), [publicadas, alternas])
  const cambiosCargo = useMemo(() => publicadas.filter(entry => entry.registro.analisis_cargo?.estado === 'cambio_cargo' && entry.registro.remuneracion_bruta_clp > 0), [publicadas])
  const conHoras = useMemo(() => publicadas.filter(entry => (entry.registro.horas_extra_horas_total || 0) > 0 && entry.registro.remuneracion_bruta_clp > 0), [publicadas])
  const chartRows = ficha.trayectoria.map(entry => {
    const row = entry.registro
    const horasInformadas = row && ['positivo_informado', 'cero_informado'].includes(row.horas_extra_estado_total || '')
    return {
      periodo: entry.periodo,
      label: periodLabel(entry.periodo),
      shortLabel: `${periodLabel(entry.periodo).slice(0, 3)} ${entry.periodo.slice(2, 4)}`,
      valor: metricaTrayectoria === 'bruto'
        ? row && row.remuneracion_bruta_clp > 0 ? row.remuneracion_bruta_clp : null
        : horasInformadas ? row.horas_extra_horas_total : null,
    }
  })
  const primerPeriodo = publicadas[0]?.periodo
  const ultimoPeriodo = publicadas.at(-1)?.periodo
  const ceros = publicadas.filter(entry => entry.registro.remuneracion_bruta_clp === 0).length
  const tieneEstimado = data.meta.estamento_estimado.categorias_cubiertas.includes(ficha.categoria)
  const estimados = [...new Set(publicadas.map(entry => entry.registro.estamento_estimado || 'No clasificable'))].sort()
  const chartX = (periodo: string) => isMobile ? `${periodLabel(periodo).slice(0, 3)} ${periodo.slice(2, 4)}` : periodLabel(periodo)

  return <div className="container page wide-page ficha-page">
    <Link className="back-link" to={`/explorador?categoria=${encodeURIComponent(ficha.categoria)}`}><ArrowLeft size={16} /> Volver a {ficha.categoria}</Link>
    <PageHeading eyebrow={`${ficha.categoria} · ${ficha.id_trabajador}`} title={ficha.nombre_original}>
      <p>Trayectoria mensual construida solo con publicaciones municipales. Los meses sin registro permanecen vacíos y toda versión alterna se conserva.</p>
      <div className="glossary-inline"><GlossaryCard entries={data.glosario} term="Asignaciones especiales" label="Sobre las asignaciones" /></div>
    </PageHeading>

    <section className="identity-strip" aria-label="Identidad y clasificación publicada">
      <div><span>Categoría</span><strong>{ficha.categoria}</strong></div>
      <div><span>Estamento publicado</span><strong>{ficha.estamentos.join(' · ')}</strong>{tieneEstimado && <small className="estimated-individual">Estimado: {estimados.join(' · ')}</small>}</div>
      <div className="identity-role"><span>Cargo(s) publicado(s)</span><strong>{ficha.cargos.join(' · ')}</strong></div>
    </section>
    <div className="glossary-inline"><GlossaryCard entries={data.glosario} term={ficha.categoria} /><GlossaryCard entries={data.glosario} term="Estamento" label="Qué es el estamento" />{tieneEstimado && <GlossaryCard entries={data.glosario} term="Estamento estimado" label="Sobre la estimación" />}</div>
    {tieneEstimado && <p className="estimated-legend">{data.meta.estamento_estimado.leyenda_fija}</p>}
    <details className="trajectory-convention"><summary>Convención de trayectoria D-15 — detalles</summary><div><GlossaryCard entries={data.glosario} term="Trayectoria (convención D-15)" /><p>{ficha.nota_reconciliacion}</p><p>La selección por coincidencia entre período de contenido y archivo nominal es una convención de visualización; no declara cuál versión es jurídicamente correcta.</p></div></details>

    <section className="data-section" aria-labelledby="resumen-ficha">
      <SectionHeading title="Cobertura de la trayectoria" description="36 meses considerados; el encabezado conserva el rango y los meses publicados." action={<a className="button secondary small" href={publicUrl(`data/fichas/${ficha.id_trabajador}.json`)} target="_blank" rel="noreferrer">JSON de la ficha</a>} />
      <details className="coverage-disclosure" id="resumen-ficha" data-testid="coverage-disclosure" open={!isMobile}>
        <summary><span>ene 2023 – dic 2025</span><strong>{number.format(ficha.conteos.periodos_publicados)} meses publicados</strong></summary>
        <div className="coverage-content">
          <div className="metrics-grid three">
            <Metric label="Períodos publicados" value={number.format(ficha.conteos.periodos_publicados)} note="una versión seleccionada por mes" source={<SourceButton trace={combineTraces(publicadas.map(entry => recordTrace(entry.registro)))} title={`Períodos publicados de ${ficha.id_trabajador}`} compact />} />
            <Metric label="Ausencias declaradas" value={number.format(ficha.conteos.ausencias)} note="sin imputación ni interpolación" source={<SourceButton trace={trazabilidad} title={`Cobertura y ausencias de ${ficha.id_trabajador}`} compact />} />
            <Metric label="Versiones alternas" value={number.format(ficha.conteos.versiones_alternas)} note="íntegras y fuera de la línea seleccionada" source={<SourceButton trace={combineTraces(alternas.map(recordTrace))} title={`Versiones alternas de ${ficha.id_trabajador}`} compact />} />
          </div>
          <ZeroNote count={ceros} entries={data.glosario} />
        </div>
      </details>
    </section>

    <section className="data-section" aria-labelledby="grafico-trayectoria">
      <SectionHeading title={metricaTrayectoria === 'bruto' ? 'Remuneración bruta por mes' : 'Horas extra realizadas por mes'} description={metricaTrayectoria === 'bruto' ? 'La línea se interrumpe donde no hay registro o donde el bruto es 0 canónico («No informa»).' : 'Solo se dibujan horas positivas y ceros informados. Ausencias, «No informa» y «No aplica» permanecen vacíos.'} action={<label className="select-inline">Métrica<select data-testid="trajectory-metric" value={metricaTrayectoria} onChange={event => setMetricaTrayectoria(event.target.value as 'bruto' | 'horas')}><option value="bruto">Remuneración bruta mensual (CLP)</option><option value="horas">Horas extra realizadas (horas)</option></select></label>} />
      <div className={`chart-wrap trajectory-chart${isMobile ? ' chart-mobile' : ''}`} id="grafico-trayectoria" data-chart="trajectory" data-metric={metricaTrayectoria}>
        <ResponsiveContainer width="100%" height={isMobile ? 420 : 340}>
          <LineChart data={chartRows} margin={isMobile ? { top: 12, right: 0, left: 0, bottom: 0 } : { top: 20, right: 18, left: 8, bottom: 4 }}>
            <CartesianGrid vertical={false} stroke="#dce4e5" />
            <XAxis dataKey={isMobile ? 'shortLabel' : 'label'} interval={isMobile ? 3 : 2} tick={{ fontSize: isMobile ? 10 : 11, fill: '#4c5c61' }} tickLine={false} axisLine={{ stroke: '#aab8bb' }} angle={isMobile ? -60 : 0} textAnchor={isMobile ? 'end' : 'middle'} height={isMobile ? 88 : 30} tickMargin={8} />
            <YAxis tickFormatter={value => metricaTrayectoria === 'bruto' ? compactMoney(Number(value)) : decimal.format(Number(value))} width={isMobile ? 56 : 88} tick={{ fontSize: isMobile ? 10 : 11, fill: '#4c5c61' }} axisLine={false} tickLine={false} />
            <Tooltip formatter={value => [metricaTrayectoria === 'bruto' ? money.format(Number(value)) : `${decimal.format(Number(value))} horas`, metricaTrayectoria === 'bruto' ? 'Bruto publicado' : 'Horas extra informadas']} labelFormatter={label => `Período: ${label}`} contentStyle={{ border: '1px solid #cbd7d9', borderRadius: 6, background: '#f8faf9' }} />
            <Line type="linear" dataKey="valor" stroke="#16756f" strokeWidth={2.5} connectNulls={false} dot={{ r: 3, fill: '#16756f' }} activeDot={{ r: 5 }} isAnimationActive={false} />
            {metricaTrayectoria === 'bruto' && cambiosCargo.map(entry => <ReferenceDot key={`cargo-${entry.periodo}`} x={chartX(entry.periodo)} y={entry.registro.remuneracion_bruta_clp} r={7} fill="#bd6b2e" stroke="#f8faf9" strokeWidth={2} />)}
            {metricaTrayectoria === 'bruto' && conHoras.map(entry => <ReferenceDot key={`horas-${entry.periodo}`} x={chartX(entry.periodo)} y={entry.registro.remuneracion_bruta_clp} r={9} fill="none" stroke="#123c4a" strokeWidth={1.5} />)}
          </LineChart>
        </ResponsiveContainer>
        <div className="chart-legend"><span><i style={{ background: '#16756f' }} />{metricaTrayectoria === 'bruto' ? 'Bruto seleccionado' : 'Horas informadas'}</span>{metricaTrayectoria === 'bruto' && <><span><i style={{ background: '#bd6b2e' }} />Cambio de cargo</span><span><i className="ring-legend" />Mes con horas extra</span></>}</div>
      </div>
      <DataDisclosure title="Ver los 36 meses, valores, estados y fuentes del gráfico"><div className="table-scroll tall readable-table"><table><thead><tr><th>Período</th><th>Estado del registro</th><th>{metricaTrayectoria === 'bruto' ? 'Bruto CLP' : 'Horas extra'}</th>{metricaTrayectoria === 'horas' && <th>Estado de horas</th>}<th>Cargo</th><th>Fuente</th></tr></thead><tbody>{ficha.trayectoria.map(entry => { const row = entry.registro; const horasInformadas = row && ['positivo_informado', 'cero_informado'].includes(row.horas_extra_estado_total || ''); return <tr key={entry.periodo}><td>{entry.periodo}</td><td>{row ? 'Publicado' : 'Sin registro; no imputado'}</td><td className="numeric">{!row ? '—' : metricaTrayectoria === 'bruto' ? row.remuneracion_bruta_clp === 0 ? 'No informa (0)' : money.format(row.remuneracion_bruta_clp) : horasInformadas ? decimal.format(row.horas_extra_horas_total || 0) : '—'}</td>{metricaTrayectoria === 'horas' && <td>{row ? estadoHorasLabel(row.horas_extra_estado_total) : 'Sin registro'}</td>}<td>{row?.cargo_funcion || '—'}</td><td>{row ? <SourceButton trace={recordTrace(row)} title={`${ficha.nombre_original}, ${entry.periodo}`} compact /> : 'Sin fila fuente para este ID'}</td></tr> })}</tbody></table></div></DataDisclosure>
    </section>

    <section className="data-section" aria-labelledby="detalle-trayectoria">
      <SectionHeading title="Trayectoria mensual y detalle publicado" description="Abra un mes para revisar los campos principales y su fuente. Los demás indicadores quedan plegados; toda otra publicación del período se conserva." />
      <div className="trajectory-years" id="detalle-trayectoria">{[2023, 2024, 2025].map(year => <section key={year} className="trajectory-year" aria-labelledby={`anio-${year}`}>
        <h2 id={`anio-${year}`}>{year}</h2>
        <div className="trajectory-list">{ficha.trayectoria.filter(entry => entry.periodo.startsWith(String(year))).map(entry => <MonthRecord key={entry.periodo} entry={entry} ficha={ficha} primero={entry.periodo === primerPeriodo} ultimo={entry.periodo === ultimoPeriodo} />)}</div>
      </section>)}</div>
    </section>
    <p className="privacy-note">Esta ficha reproduce campos publicados por el municipio. No contiene género ni variables individuales derivadas del nombre.</p>
  </div>
}

const monthlyBaseKeys = [
  'estamento', 'cargo_funcion', 'grado_eus_jornada', 'calificacion_profesional',
  'fecha_inicio', 'fecha_termino', 'asignaciones_especiales_raw', 'asignaciones_decodificadas',
  'remuneracion_bruta_clp', 'remuneracion_liquida_clp', 'viaticos_clp',
  'horas_extra_horas_total', 'horas_extra_monto_total', 'horas_extra_estado_total',
  'horas_extra_diurnas_raw', 'horas_extra_diurnas_horas', 'horas_extra_diurnas_clp',
  'horas_extra_nocturnas_raw', 'horas_extra_nocturnas_horas', 'horas_extra_nocturnas_clp',
  'horas_extra_festivas_raw', 'horas_extra_festivas_horas', 'horas_extra_festivas_clp',
  'horas_extra_raw', 'horas_extra_horas', 'horas_extra_clp',
]
const sourceKeys = ['fuente_archivo', 'fuente_fila_csv', 'fuente_sha256']

function MonthRecord({ entry, ficha, primero, ultimo }: { entry: TrayectoriaEntry; ficha: FichaData; primero: boolean; ultimo: boolean }) {
  if (!entry.registro) return <div className="trajectory-absence" data-period={entry.periodo}><CalendarX2 size={18} /><div><strong>{periodLabel(entry.periodo)}</strong><span>Sin registro publicado para este ID y categoría</span><small>{entry.causa_ausencia}</small></div></div>
  const row = entry.registro
  const analisis = row.analisis_cargo
  return <details className="month-record" data-period={entry.periodo}>
    <summary><span className="month-title">{periodLabel(entry.periodo)}</span><span className="month-amount">{row.remuneracion_bruta_clp === 0 ? 'No informa (0)' : money.format(row.remuneracion_bruta_clp)}</span><span className="month-role">{row.cargo_funcion}</span></summary>
    <div className="month-content">
      <div className="month-markers">
        {primero && <span>Primer registro de la secuencia publicada</span>}
        {ultimo && <span>Último registro en el período analizado</span>}
        {analisis?.estado === 'cambio_cargo' && <span className="cargo-change"><BriefcaseBusiness size={14} /> Cambio de cargo respecto del mes publicado anterior</span>}
        {analisis?.estado === 'posible_variante' && <span className="cargo-review">Posible variante, requiere verificación</span>}
        {(row.horas_extra_horas_total || 0) > 0 && <span><Clock3 size={14} /> {decimal.format(row.horas_extra_horas_total || 0)} horas extra</span>}
      </div>
      {analisis?.estado === 'variante_escritura' && <details className="writing-variant"><summary>Variante de escritura — detalles</summary><div><p>{analisis.explicacion}</p><p><strong>Publicación anterior ({analisis.periodo_anterior}):</strong> {analisis.cargo_anterior}</p><p><strong>Normalización usada solo para comparar:</strong> <code>{analisis.cargo_normalizado_proyecto}</code></p></div></details>}
      {analisis?.estado === 'posible_variante' && <div className="cargo-comparison"><p>{analisis.explicacion}</p><small>Publicación anterior ({analisis.periodo_anterior}): {analisis.cargo_anterior}. No se fusionaron ni sobrescribieron los cargos.</small></div>}
      <MonthFacts row={row} sourceTitle={`${ficha.nombre_original}, ${entry.periodo}`} />
      {entry.versiones_alternas.map(alterna => <section className="alternate-publication" key={alterna.registro_id} aria-label={`Otra publicación de ${entry.periodo}`}>
        <h3>Otra publicación del mismo período</h3>
        <p>Esta versión no alimenta la línea de trayectoria: su período de contenido ({alterna.periodo}) difiere del período nominal de su archivo ({alterna.periodo_nominal_archivo || 'no identificable'}). Se conserva íntegra conforme a D-15.</p>
        <dl className="alternate-facts"><div><dt>Registro alterno</dt><dd><code>{alterna.registro_id}</code></dd></div><div><dt>Rol</dt><dd><code>{alterna.rol_trayectoria}</code></dd></div><div><dt>Versión seleccionada</dt><dd><code>{alterna.version_alterna_de}</code></dd></div><div><dt>Motivo</dt><dd><code>{alterna.motivo_version_alterna}</code></dd></div><div><dt>Bruto / líquido de esta publicación</dt><dd>{money.format(alterna.remuneracion_bruta_clp)} / {money.format(alterna.remuneracion_liquida_clp)}</dd></div></dl>
        <MonthFacts row={alterna} sourceTitle={`Versión alterna de ${ficha.nombre_original}, ${entry.periodo}`} />
      </section>)}
    </div>
  </details>
}

function MonthFacts({ row, sourceTitle }: { row: NonNullable<TrayectoriaEntry['registro']>; sourceTitle: string }) {
  const primaryKeys = [
    ...monthlyBaseKeys.slice(0, 1),
    ...(['Código del Trabajo', 'Honorarios'].includes(row.categoria) ? ['estamento_estimado'] : []),
    ...monthlyBaseKeys.slice(1),
    ...(row.categoria === 'Honorarios' ? ['tipo_pago', 'descripcion_pago', 'numero_cuotas'] : []),
  ]
  const additionalKeys = Object.keys(row).filter(key => !primaryKeys.includes(key) && !sourceKeys.includes(key) && !['ficha_habilitada', 'analisis_cargo'].includes(key))
  return <div className="month-facts">
    <RecordDetail row={row} keys={primaryKeys} className="month-primary-facts" />
    <DataDisclosure title="+ indicadores"><RecordDetail row={row} keys={additionalKeys} className="month-additional-facts" /></DataDisclosure>
    <div className="month-source" data-testid="month-source">
      <dl><div><dt>Archivo fuente</dt><dd>{row.fuente_archivo}</dd></div><div><dt>Fila CSV</dt><dd>{row.fuente_fila_csv}</dd></div><div><dt>SHA-256</dt><dd className="hash break-anywhere">{row.fuente_sha256}</dd></div></dl>
      <SourceButton trace={recordTrace(row)} title={sourceTitle} />
    </div>
  </div>
}

import { ArrowRight, Clock3, Compass } from 'lucide-react'
import { Link } from 'react-router'

const updates = [
  {
    version: 'v0.3.4',
    label: 'Lectura móvil del gráfico de área',
    date: '2026-12-02',
    dateLabel: '2 de diciembre de 2026',
    summary: 'El gráfico de área de la lectura mensual (submódulos Gastos e Ingresos) aprovecha todo el ancho de pantalla en la versión móvil, apegándose a los laterales en vez de conservar los márgenes del contenido.',
    changes: [
      'En pantallas de hasta 650 px de ancho, la figura del gráfico mensual pasa a ancho completo: elimina sus bordes y márgenes laterales y la leyenda inferior recupera su sangría propia.',
      'Se ajustó el desbordamiento horizontal de la página para que el gráfico a ancho completo no genere desplazamiento lateral en ningún dispositivo.',
      'Se verificó en escritorio y móvil el funcionamiento del botón «Módulos»: despliega accesos directos al inicio y a los tres módulos, y cierra al elegir o al tocar fuera.',
    ],
    modules: ['Información Presupuestaria', 'Portada y navegación'],
  },
  {
    version: 'v0.3.3',
    label: 'Armonización y navegación',
    date: '2026-12-02',
    dateLabel: '2 de diciembre de 2026',
    summary: 'Los tres módulos disponibles comparten la misma gramática de inicio: tarjeta de bienvenida con indicador y enlaces, tarjetas selectoras de submódulos y, recién después, los indicadores generales.',
    changes: [
      'Los inicios de Personal, Normativa e Información Presupuestaria se componen igual: tarjeta de título y leyenda con tarjeta azul de indicador general y enlaces, seguida de las tarjetas selectoras de submódulos y luego los indicadores.',
      'La tarjeta azul de indicador de Información Presupuestaria se compactó a las mismas dimensiones de la de Normativa.',
      'En Normativa, las tarjetas selectoras y los indicadores pasan a mostrarse en dos columnas en la versión móvil.',
      'Dentro de cualquier módulo, un nuevo botón «Módulos» despliega accesos directos a los módulos principales y al inicio, sin tener que volver a la portada. En móvil existe como segundo botón junto al menú, en color diferenciado.',
      'Los gráficos en flor de Gastos e Ingresos comparten un solo título —«Raíces oficiales / Ítems que la componen»— y conservan solo la leyenda del polígono seleccionado, reduciendo el espacio vertical entre ambas rosas.',
      'Se inicia el versionamiento público de la beta: el primer decimal registra actualizaciones de módulos y el segundo, adecuaciones internas.',
    ],
    modules: ['Personal y Remuneraciones', 'Normativa y Estructura', 'Información Presupuestaria', 'Portada y navegación'],
  },
  {
    version: 'v0.3.2',
    label: 'Documentos fuente en línea',
    date: '2026-12-02',
    dateLabel: '2 de diciembre de 2026',
    summary: 'Se completó la publicación de los documentos oficiales que respaldan Información Presupuestaria y se corrigió la ruta de acceso a sus datos en el despliegue público.',
    changes: [
      'Las rutas de datos de Información Presupuestaria ahora funcionan en el subdirectorio de GitHub Pages; antes respondían 404 solo en el sitio público.',
      'Se incorporaron los 141 documentos fuente (BEP y ESP 2023–2025) para abrir y descargar desde el módulo.',
    ],
    modules: ['Información Presupuestaria'],
  },
  {
    version: 'v0.3.1',
    label: 'Datos completos verificados',
    date: '2026-12-02',
    dateLabel: '2 de diciembre de 2026',
    summary: 'El despliegue público quedó sincronizado con la totalidad de los datos verificados y los verificadores del pipeline de publicación.',
    changes: [
      'Se publicó el dataset completo de los tres módulos, incluidas las nuevas revisiones de horas extra y la evidencia de verificación actualizada.',
      'El paquete desplegado supera nuevamente la verificación integral de datos, fuentes e integridad del sitio.',
    ],
    modules: ['Personal y Remuneraciones', 'Normativa y Estructura', 'Información Presupuestaria'],
  },
  {
    version: 'v0.3',
    label: 'Módulo Información Presupuestaria',
    date: '2026-12-02',
    dateLabel: '2 de diciembre de 2026',
    summary: 'Segundo módulo nuevo en línea: gastos e ingresos municipales 2023–2025 con sus documentos oficiales, métricas declaradas y ausencias visibles.',
    changes: [
      'Nueva portada de módulo con panorama anual ESP, trayectorias mensuales BEP/ESP y gráficos en flor por raíces e ítems.',
      'Repositorio de 141 documentos con estado de aceptación, huellas SHA-256 y descargas estructuradas CSV y JSON.',
      'Las cuarentenas y vacíos (julio de 2025, raíces sin par comparable) se declaran sin convertirlos en ceros.',
    ],
    modules: ['Información Presupuestaria'],
  },
  {
    version: 'v0.2',
    label: 'Módulo Normativa y Estructura',
    date: '2026-12-02',
    dateLabel: '2 de diciembre de 2026',
    summary: 'Primer módulo nuevo en línea: una lectura navegable de los documentos, disposiciones, unidades y funciones preservadas del municipio.',
    changes: [
      'Catálogo documental con versiones 2014, 2018 y 2025, cada una con respaldo descargable y trazabilidad por página.',
      'Explorador de la estructura organizacional con inspector de unidades, funciones verificadas y relaciones con respaldo normativo.',
      'Metodología con exclusiones y anomalías declaradas; nada se eleva a contenido verificado por similitud o supuesto.',
    ],
    modules: ['Normativa y Estructura'],
  },
  {
    version: 'v0.1',
    label: 'Primera versión',
    date: '2026-11-18',
    dateLabel: '18 de noviembre de 2026',
    summary: 'Primera versión del portal. Incluye un módulo disponible y presenta de forma abierta qué se está construyendo y qué falta.',
    changes: [
      'Se habilitó Personal y Remuneraciones: evolución mensual de dotación y gasto, filtros sobre 22.940 registros públicos, vistas por categoría y fichas individuales con trayectoria y versiones alternas.',
      'Cada cifra clave ofrece su fuente: archivo mensual, fila y huella digital. También se pueden exportar subconjuntos y verificar los CSV públicos del municipio.',
      'Se publicaron 1.068 trayectorias individuales. Las versiones alternas quedaron visibles y los agregados conservan las 22.940 filas, sin sobrescribir discrepancias.',
      'Las asignaciones especiales se muestran con códigos y nombres descifrados, conservando el texto original cuando corresponde y declarando los casos que no pueden interpretarse.',
      'La portada presenta Personal como disponible y cinco módulos en desarrollo. Cada módulo declara qué preguntas responderá, qué fuente usará y qué trabajo falta.',
      'Se aplicó el Tema Coronel y una navegación consistente para escritorio y móvil, con acceso Inicio dentro del módulo.',
      'Antes de publicarse, las cifras agregadas pasaron 77 controles y la interfaz superó 132 pruebas automáticas de navegación, contraste, responsive e integridad del paquete.',
    ],
    modules: ['Personal y Remuneraciones', 'Portada y navegación', 'Presentación de módulos'],
  },
]

export default function Actualizaciones() {
  return <>
    <section className="updates-hero">
      <div className="container updates-hero-copy">
        <span className="overline">Qué cambió y cuándo</span>
        <h1>Actualizaciones de la plataforma</h1>
        <p>Registro público de las versiones del Portal de Transparencia Trazable. Las entradas resumen cambios sustantivos en lenguaje ciudadano, indican qué módulos afectan y no exponen rutas internas de trabajo.</p>
      </div>
    </section>

    <section className="container page-section updates-page" aria-labelledby="registro-actualizaciones">
      <div className="section-heading">
        <div><h2 id="registro-actualizaciones">Versiones publicadas</h2><p>Orden cronológico inverso: primero aparece la versión más reciente. El primer decimal registra actualizaciones de módulos; el segundo, adecuaciones internas de la plataforma. Versión actual: <strong>beta 0.3.4</strong>.</p></div>
      </div>

      <ol className="updates-timeline">
        {updates.map(update => <li key={update.version}>
          <article className="update-entry">
            <header>
              <div className="update-title"><span className="update-version">{update.version}</span><h3>{update.label}</h3></div>
              <time dateTime={update.date}><Clock3 size={15} aria-hidden="true" />{update.dateLabel}</time>
            </header>
            <p className="update-summary">{update.summary}</p>
            <div className="update-details">
              <section aria-labelledby={`cambios-${update.version}`}>
                <h4 id={`cambios-${update.version}`}>Qué cambió</h4>
                <ul>{update.changes.map(change => <li key={change}>{change}</li>)}</ul>
              </section>
              <section aria-labelledby={`modulos-${update.version}`}>
                <h4 id={`modulos-${update.version}`}>Módulos afectados</h4>
                <div className="update-modules">{update.modules.map(module => <span key={module}>{module}</span>)}</div>
              </section>
            </div>
          </article>
        </li>)}
      </ol>

      <div className="updates-method-link">
        <p><Compass size={17} aria-hidden="true" /> Las actualizaciones describen el producto; el origen y la metodología de los datos se mantienen en las vistas correspondientes.</p>
        <Link className="button secondary" to="/metodologia">Revisar metodología y fuentes de Personal <ArrowRight size={16} /></Link>
      </div>
    </section>
  </>
}

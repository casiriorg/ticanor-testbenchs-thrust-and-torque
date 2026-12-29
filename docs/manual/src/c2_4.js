// Chapters 11 to 13 (operation, sensor integration, future work), references and annexes.
module.exports = (h) => {
  h.H1('Operación', 'operacion');
  h.P('La operación se organiza en cuatro fases secuenciales (Figura {fig:fases}). La fase de verificación decide si los datos son aptos para el análisis o si el ensayo debe repetirse. Antes de la primera operación el banco debe estar ensamblado y verificado ({sec:verif-ensamblaje}) y calibrado ({sec:cal-empuje} y {sec:cal-torque}).');
  h.Fig('fases', 'dg_fases.png', 'Fases de operación de un ensayo.', 0.62);
  h.H2('Preparación y alistamiento del ensayo', 'alistamiento');
  h.N([
    '**Inspección.** Verificar el bastidor, el cabezal, la hélice, la tuerca y los cables según la Tabla {tab:verif-ens} y el Anexo B.',
    '**Condiciones.** Despejar la [[zona de exclusión|exclusion]], usar gafas de seguridad y comprobar el acceso al corte físico de batería.',
    '**Conexión.** Conectar el USB y abrir la aplicación. La placa se detecta de forma automática por su identificador USB y se confirma con un saludo de protocolo.',
    '**Modo de acelerador.** Elegir el [[modo de acelerador|def-modo]]: «Placa de adquisición (PWM)» para que la aplicación comande los ESC con el mismo reloj de las mediciones (recomendado, necesario para los perfiles de prueba), o «Manual» si el ESC se maneja con un probador de servos o un radio.',
    '**Calentamiento.** Mantener la electrónica encendida al menos 10 minutos.',
    '**Vigencia de la calibración.** En «Dispositivo», confirmar que ambos canales figuran como calibrados y con fecha. Un canal con la etiqueta «nominal» usa valores de catálogo y no es apto para resultados cuantitativos. Si desde la última calibración ocurrió alguno de los eventos de la Tabla {tab:cuando}, hacer primero la calibración base.',
    '**Verificación rápida y tara.** Montar el motor y la hélice del ensayo y verificar {ver:verif-rapida}. Este paso incluye el contacto del vástago, la precarga si hace falta, la tara y la tara final con la batería conectada.',
    '**Límites.** En «Ajustes», revisar el límite de acelerador, el límite de subida y los cortes por empuje, torque, corriente y tensión; en «Dispositivo», los cortes del firmware (sobrecorriente y tensión mínima). El corte por torque se fija por debajo del torque que correspondería a la corriente máxima del ESC según la ecuación {eq:Qm} ([[límite indirecto de corriente|def-limite-corriente]]).',
    '**Paro físico y módulo de potencia.** Comprobar que el paro físico está liberado y al alcance, y que con la batería conectada la aplicación muestra tensión y corriente.',
    '**Perfil.** Revisar o preparar el perfil de prueba en el panel «Perfil de prueba» ({sec:perfiles}).',
  ]);
  h.Fig('ui-settings', 'ui_settings.png', 'Vista «Ajustes»: idioma y tema de la interfaz, límites de seguridad de la aplicación y cortes por empuje, torque, corriente y tensión.', 0.7);
  h.H2('Adquisición de datos', 'adquisicion');
  h.P('Al pulsar «Iniciar grabación…» se abre el formulario del montaje (Figura {fig:ui-setup}). Se completa con la información disponible: motor, hélice, ESC, batería, operador, temperatura, altitud y notas. Ningún campo es obligatorio, pero la temperatura y la altitud son necesarias para normalizar por [[densidad|def-densidad]] y los datos de la hélice para calcular coeficientes. En «Notas» conviene indicar la posición de la celda de torque, la configuración de la hélice y los resultados de la verificación rápida. El formulario recuerda el último montaje.');
  h.Fig('ui-setup', 'ui_setup.png', 'Formulario del montaje del ensayo, guardado como *setup.json* junto con los datos.', 0.82, 260);
  h.P('Con la grabación en curso, el ensayo puede conducirse de dos maneras:');
  h.B([
    '**Perfil de prueba (recomendado).** Armar con «Armar…» y la confirmación correspondiente y pulsar «Ejecutar» en el panel «Perfil de prueba». La aplicación aplica el perfil a uno o dos ESC, registra el inicio de cada segmento y las ventanas de medición, y con el zumbador cableado emite una cuenta regresiva de tres pitidos ({sec:perfiles}).',
    '**Consigna manual.** Ajustar la consigna con el deslizador, útil para comprobaciones breves; el botón junto a él la vuelve a 0 % y aborta el perfil en curso si hay uno. El acelerador aplicado nunca supera el techo ni sube más rápido que el límite de subida ({sec:estados}).',
  ]);
  h.Fig('ui-monitor', 'ui_monitor.png', 'Vista «Monitor» con la salida armada al 30 %: lecturas de empuje, torque y acelerador con líneas de referencia del límite de seguridad y del máximo de la celda.', 0.7);
  h.P('Durante la grabación la barra superior muestra el tiempo transcurrido y el panel de grabación el número de filas escritas y la carpeta de destino. Las alarmas, las taras y los paros se registran como eventos dentro de la grabación. Al finalizar, se lleva el acelerador a cero, se desarma y se pulsa «Detener grabación», que pide confirmación y advierte si la salida sigue armada. Ante cualquier anomalía se sigue {ver:emergencia}.');
  h.P('Buenas prácticas de adquisición:');
  h.B([
    'Iniciar la grabación antes de armar y detenerla después de desarmar, para registrar el cero antes y después del ensayo ({sec:deriva}).',
    'Usar niveles con ventanas de medición de al menos 4 s. Las curvas usan las ventanas de medición del perfil; en grabaciones sin ellas, la función de curva descarta el primer 40 % de cada escalón como transitorio.',
    'Empezar cada sesión con la plantilla de calentamiento y dejar pausas en cero entre niveles altos para que el motor, el ESC y la batería se enfríen.',
    'Repetir cada ensayo al menos tres veces sin modificar el montaje para estimar la repetibilidad.',
    'Esperar entre ensayos a que el motor recupere una temperatura similar.',
    'En modo «Manual» la aplicación no registra el acelerador; la curva frente a acelerador requiere el modo PWM o anotar las consignas como eventos.',
  ]);
  h.H2('Perfiles de prueba con transiciones suavizadas', 'perfiles');
  h.P('Un ensayo de 0 a 100 % en un solo paso es una mala idea, e incluso un salto de 20 a 40 % exige al sistema más de lo necesario: la hélice recibe un escalón de torque, el cabezal y los rodamientos un impulso, el ESC y el motor un pico de corriente que los calienta sin tiempo para disipar, y las celdas oscilan. Un ensayo bien planteado calienta el sistema en escalones pequeños, vuelve a cero para que se enfríe y cambia de nivel de forma gradual. El **perfil de prueba** implementa esa forma de trabajo en el modo PWM: es una secuencia de segmentos que empieza y termina en 0 % y que la aplicación aplica a ESC1 y, si se habilita, a ESC2 (Figura {fig:perfil-ejemplo}).');
  h.Fig('perfil-ejemplo', 'dg_perfil_ejemplo.png', 'Perfil de calentamiento escalonado: transiciones suavizadas hasta 10, 20 y 30 %, niveles con ventana de medición, pausas de enfriamiento en cero y una rampa lineal final; ESC2 en proporción 0,5 y techo de acelerador de 60 %.', 1.0);
  h.Tab('segmentos', 'Segmentos de un perfil de prueba', ['Segmento', 'Parámetros', 'Comportamiento'], [
    ['Transición', 'Destino (0 a 100 %, entero), duración, suavizado (0 a 100 %)', 'Lleva el acelerador del valor actual al destino con pendiente nula al inicio y al final.'],
    ['Nivel', 'Duración; medir (sí o no); descarte (s)', 'Mantiene el valor actual. Si se marca «Medir», la ventana de medición es el nivel sin los primeros segundos de descarte (2 s por defecto).'],
    ['Pausa', 'Duración', 'Mantiene 0 % para enfriar. Solo es válida en cero; el editor agrega antes una transición a 0 % si hace falta.'],
    ['Rampa', 'Destino, duración', 'Cambio lineal con pendiente constante, útil para estudiar histéresis.'],
  ], [1600, 3300, 4460]);
  h.P('Una transición de duración T, de un valor a a un valor b, con suavizado s, sigue una curva de potencia simétrica. Con u = t / T y n = 1 + 3 · s / 100:');
  h.Eq('ease', 'e(u) = 0,5 · (2u)^{n}   si u < 0,5;     e(u) = 1 − 0,5 · (2(1 − u))^{n}   si u ≥ 0,5;     valor = a + (b − a) · e(u)');
  h.P('Con s = 0 la transición es lineal; con s = 100 % el exponente vale 4 (Figura {fig:suavizado}). La pendiente es nula en los extremos y máxima en el centro, donde vale n · |b − a| / T. Por eso la duración mínima que respeta un límite de pendiente R es T_{mín} = n · |b − a| / R. El perfil tiene un **límite suave de pendiente** propio (10 %/s por defecto), siempre menor que el límite de subida de seguridad; el editor muestra la pendiente máxima de cada transición y propone la duración mínima cuando no se cumple.');
  h.Fig('suavizado', 'dg_suavizado.png', 'Transiciones según el suavizado: a) fracción del cambio de nivel frente al tiempo; b) pendiente relativa, nula en los extremos y máxima en el centro.', 0.95);
  h.P('Un perfil solo puede guardarse y ejecutarse si cumple estas reglas, que aplican por igual el editor y el núcleo:');
  h.N([
    'Ningún destino supera el **techo de acelerador vigente** de su salida, que es el menor entre el límite de la aplicación y el *ThrottleMax* de la placa ({sec:reglas}). Si después se baja un techo, los perfiles que lo superan aparecen como no válidos hasta editarlos.',
    'Ninguna pendiente supera el límite suave del perfil, y este no supera el límite de subida de la aplicación ni el *SlewPerSec* de la placa.',
    'El perfil empieza y termina en 0 % y no tiene saltos: todo cambio de valor ocurre en una transición o una rampa.',
    'Las pausas están en cero y las duraciones entre 0,5 s y 3600 s.',
    'ESC2 solo se usa si está habilitado y la placa informa una segunda salida. Sus modos son «igual a ESC1», «proporción» (ESC1 × k, con k de 0 a 2) o «independiente» (destino propio en cada transición).',
  ]);
  h.P('En la vista «Monitor», el panel «Perfil de prueba» muestra el nombre del perfil, una gráfica del plan con ESC1, ESC2 y el techo vigente, la duración, el máximo, la pendiente máxima y el estado de validación (Figura {fig:perfil-ui}). Un clic en la gráfica o en «Editar…» abre el editor «Configurar perfil de prueba», con una gráfica grande, la tabla de segmentos editable, la plantilla de partida, el modo de ESC2, el límite suave y la lista de validación. «Ejecutar» se habilita con la salida armada en modo PWM y un perfil válido; durante la ejecución, un cursor recorre la gráfica, se indican el segmento actual, el tiempo restante y si la ventana de medición está activa, y el deslizador queda bloqueado. «Abortar», «PARO» o cualquier alarma llevan el acelerador a cero de inmediato, sin suavizado.');
  h.Fig('perfil-ui', 'dg_perfil_ui.png', 'Concepto de la interfaz de perfiles: panel «Perfil de prueba» en la vista «Monitor», en reposo y en ejecución, y editor «Configurar perfil de prueba» con la gráfica, la tabla de segmentos y la validación. Es un boceto de diseño, no una captura de la aplicación.', 1.0);
  h.Tab('perfiles', 'Plantillas de perfil', ['Plantilla', 'Parámetros', 'Uso'], [
    ['Escalera con retorno a cero (por defecto)', 'Inicio, fin y paso en %, suavizado, nivel, pausa y descarte en s', 'Curvas de empuje, torque y eficiencia frente a acelerador con enfriamiento entre niveles.'],
    ['Escalera continua', 'Inicio, fin y paso en %, transición y nivel en s', 'Curvas rápidas a bajo acelerador.'],
    ['Calentamiento', 'Máximo en %, número de niveles, nivel y pausa en s', 'Inicio de cada sesión; asentar rodamientos, cables y temperatura.'],
    ['Rampa lenta de subida y bajada', 'Máximo en %, tiempos de subida, nivel y bajada', 'Histéresis y continuidad de las curvas.'],
    ['Respuesta a escalón suavizada', 'Nivel bajo, nivel alto, transición', 'Respuesta dinámica con la transición más corta que permite el límite suave.'],
    ['Nivel de resistencia', 'Nivel en %, duración en minutos', 'Deriva del empuje con el calentamiento en un punto de operación.'],
  ], [2800, 3200, 3360]);
  h.P('Las plantillas generan segmentos comunes que luego pueden editarse. Los perfiles se guardan como archivos JSON en la carpeta *profiles* dentro de la carpeta de datos, y el perfil ejecutado se copia completo en *session.json*. Los perfiles de versiones anteriores, con escalones y rampas, se convierten al abrirlos: cada salto se reemplaza por una transición de la duración mínima que permite el límite suave.');
  h.H2('Verificación y validación de resultados', 'validacion');
  h.P('Antes de analizar un ensayo se verifica que los datos sean válidos. La vista «Grabaciones» ofrece la estadística por canal (media, desviación, mínimo, máximo y tasa en Hz) y los eventos registrados. La Tabla {tab:validacion} resume los criterios.');
  h.Tab('validacion', 'Criterios de validación de un ensayo', ['Verificación', 'Cómo se evalúa', 'Criterio'], [
    ['Tasa de muestreo', 'Columna «Tasa (Hz)» de la estadística', 'Cerca de 80 Hz por celda; 10 Hz indica RATE en bajo.'],
    ['Pérdida de tramas', 'Indicador de tramas perdidas y eventos', 'Sin pérdidas o pérdidas aisladas sin efecto en los promedios.'],
    ['Verificación rápida', 'Notas del montaje del ensayo', 'Realizada en la sesión y dentro del criterio de {sec:verif-rapida}.'],
    ['Deriva de cero', 'Lectura con motor detenido al final frente al inicio ({sec:deriva})', 'Pequeña frente a la resolución requerida; si no, repetir con mejor estabilización térmica.'],
    ['Repetibilidad', 'Curvas de tres ensayos superpuestas en la comparación', 'Diferencias dentro de la incertidumbre esperada ({sec:incertidumbre}).'],
    ['Coherencia T y Q', 'Gráfica de torque frente a empuje', 'Recta que pasa por el origen (ecuación {eq:QT}).'],
    ['Estado del montaje', 'Inspección posterior al ensayo', 'Sin tornillos flojos, deformaciones ni roces.'],
    ['Eventos', 'Lista de eventos de la grabación', 'Sin paros ni alarmas inesperadas; ningún evento de perfil limitado por la pendiente de seguridad.'],
    ['Ventanas de medición', 'Eventos de inicio y fin de ventana', 'Una por nivel marcado para medir, de al menos 4 s.'],
  ], [2200, 3500, 3660]);
  h.H2('Postprocesamiento y análisis', 'postproceso');
  h.H3('Herramientas de la aplicación', 'herr-app');
  h.P('La vista «Grabaciones» lista las grabaciones con filtro y permite reproducir una de ellas a distintas velocidades con todas sus gráficas (Figura {fig:ui-recording}). Desde ella se exporta un informe PDF, el CSV original, el CSV compatible con Tyto Robotics ({sec:tyto}) y cada gráfica en PNG, JPEG o BMP. Al marcar dos o más grabaciones se abre la comparación con las curvas de empuje y torque frente a acelerador y la curva de empuje por torque, inverso de la [[relación Q/T|relacion-qt]] (Figura {fig:ui-compare}).');
  h.Fig('ui-recording', 'ui_recording.png', 'Vista «Grabaciones»: lista, reproducción y series de empuje, torque y acelerador de un ensayo escalonado (grabaciones de demostración del simulador).', 0.65);
  h.Fig('ui-compare', 'ui_compare.png', 'Comparación de tres grabaciones de demostración del simulador: empuje y torque frente a acelerador y empuje por torque.', 1.0);
  h.P('La parte inferior de la vista presenta la estadística, los eventos, la curva de acelerador en forma de tabla (empuje, torque y empuje por torque por escalón) y el espectro del canal elegido, en forma de línea o de mapa de calor tiempo frecuencia. La interpretación del espectro está limitada por el [[muestreo de las celdas|muestreo]].');
  h.H3('Exportación compatible con Tyto Robotics', 'tyto');
  h.P('Tyto Robotics mantiene una base de datos pública con miles de ensayos de sistemas propulsores medidos con sus bancos, incluidos motores y hélices de tamaños similares a los de este banco [@tytodb]. Para comparar con esos datos, la aplicación exporta las grabaciones con el formato de columnas del software de esos bancos y puede importar un archivo en ese formato como serie externa en la comparación. La carga de ensayos en esa base de datos se hace con el software y los bancos de Tyto; esta función no sube datos, sino que los vuelve legibles por las mismas herramientas.');
  h.B([
    '**Tabla de régimen estable** (por defecto): una fila por ventana de medición del perfil (o por escalón detectado en grabaciones antiguas), con el promedio de la ventana.',
    '**Continua**: una fila por fila de *data.csv*, con las mismas columnas.',
    '**Columnas**: tiempo (s), señal del ESC (µs), acelerador (%), torque (N·m), empuje (kgf), tensión (V), corriente (A), velocidad óptica (rpm), potencia eléctrica (W), potencia mecánica (W), eficiencia del motor (%), eficiencia mecánica de la hélice (gf/W) y eficiencia total (gf/W). Las columnas sin fuente quedan vacías, no en cero. El empuje en kgf usa siempre la gravedad estándar, porque así se define esa unidad.',
    '**Metadatos**: un archivo de texto acompañante con motor, hélice, ESC, batería, temperatura, altitud, densidad del aire, posición de la celda de torque y fechas de calibración, que es la información que pide la base de datos al registrar un ensayo.',
  ]);
  h.H3('Análisis con Python', 'python');
  h.P('El paquete *thrustbench_analysis* lee las grabaciones con sus nombres, unidades y calibración desde *session.json*, por lo que los cuadernos no se editan entre ensayos: las grabaciones se eligen con diálogos. El cuaderno *01_single_recording.ipynb* analiza una grabación y *02_compare_recordings.ipynb* compara varias. Un uso típico desde un script es:');
  h.Code([
    'import thrustbench_analysis as tba',
    'rec = tba.pick_recording()   # diálogo de selección de carpeta',
    'tba.plot_overview(rec)   # series de tiempo',
    'curva = tba.throttle_curve(rec)   # empuje y torque por escalón',
    'tba.plot_spectrum(rec, key="thrust")   # espectro de Welch',
    'recs = tba.pick_recordings()   # varias grabaciones',
    'tba.plot_comparison(recs)',
  ]);
  h.P('La función *throttle_curve* usa las ventanas de medición del perfil (o, en grabaciones antiguas, detecta los escalones y descarta su transitorio inicial) y devuelve empuje medio, desviación, torque medio, empuje por torque y, cuando existen, velocidad, tensión, corriente y potencias. Sobre ese resultado se calculan las magnitudes derivadas de la Tabla {tab:derivadas}, definidas en {sec:coeficientes} a {sec:eficiencias}. La Figura {fig:ejemplo} ilustra el tipo de resultados esperados.');
  h.Tab('derivadas', 'Magnitudes derivadas y requisitos de medición', ['Magnitud', 'Expresión', 'Requiere'], [
    ['Relación Q/T (brazo equivalente)', 'k = Q / T  {eq:QT}', 'Empuje y torque'],
    ['Coeficiente de empuje', 'C_{T} = T / (ρ n^{2} D^{4})  {eq:CT}', 'Velocidad (sensor infrarrojo)'],
    ['Coeficiente de torque y potencia', 'C_{Q} = Q / (ρ n^{2} D^{5}),  C_{P} = 2π C_{Q}', 'Velocidad (sensor infrarrojo)'],
    ['Potencia mecánica', 'P_{mec} = Q · ω  {eq:CP}', 'Torque y velocidad'],
    ['Figura de mérito', 'FM = T^{3/2} / (√(2ρA) · P_{mec})  {eq:FM}', 'Empuje, torque y velocidad'],
    ['Empuje específico mecánico', 'T / P_{mec}  (gf/W)', 'Empuje, torque y velocidad'],
    ['Eficiencia de motor y ESC', 'η = P_{mec} / (V · I)  {eq:etam}', 'Velocidad, tensión y corriente (PM03D)'],
    ['Empuje específico eléctrico', 'T / (V · I)  (gf/W)  {eq:gW}', 'Tensión y corriente (PM03D)'],
    ['Amplitud de vibración en 1× y 2×', 'Espectro de aceleración a la frecuencia de giro', 'Acelerómetro y velocidad'],
  ], [3000, 3600, 2760]);
  h.Fig('ejemplo', 'plot_ejemplo.png', 'Ejemplo ilustrativo con datos sintéticos de los resultados del postprocesamiento: a) curva de acelerador, b) torque frente a empuje con su recta de ajuste, c) espectro de aceleración con los picos de 1× y de paso de pala, obtenido con el MPU6050.', 1.0);
  h.H2('Interpretación de los datos', 'interpretacion');
  h.H3('Lectura de las curvas', 'lectura-curvas');
  h.B([
    '**Empuje frente a acelerador.** La forma de la curva depende del ESC y del motor; no es una parábola exacta porque el acelerador no es proporcional a la velocidad. Sirve para ubicar el acelerador de vuelo estacionario y el margen disponible.',
    '**Torque frente a empuje.** Debe ser una recta por el origen cuya pendiente es k ({sec:relacion-qt}). Una ordenada en el origen distinta de cero indica una tara incorrecta ({sec:tara}) o un par parásito de los cables ({sec:cables}). Una curvatura indica efectos aerodinámicos o mecánicos que deben investigarse.',
    '**Empuje por torque.** Constante para una hélice dada; mayor valor significa más empuje por unidad de torque y, a igual velocidad, menor potencia.',
    '**Dispersión en un escalón.** La desviación estándar dentro de un escalón combina ruido de medición, turbulencia y vibración replegada. Si crece de forma anómala a cierto acelerador, puede existir una resonancia del bastidor en esa velocidad.',
    '**Respuesta a escalones.** El tiempo de subida del empuje caracteriza la respuesta del conjunto motor, ESC y hélice, pero a 80 SPS su resolución temporal es de 12,5 ms.',
  ]);
  h.H3('Fuentes de error e incertidumbre', 'incertidumbre');
  h.P('La Tabla {tab:incertidumbre} presenta un presupuesto de incertidumbre típico para el empuje, construido con valores de catálogo de la familia de celdas y de la cadena de medición. Los valores reales deben determinarse en la validación del banco y documentarse con la calibración [@gum].');
  h.Tab('incertidumbre', 'Presupuesto de incertidumbre típico del empuje (ejemplo a 3 kgf)', ['Fuente', 'Estimación', 'Mitigación'], [
    ['Masas de referencia', '±1 g con una balanza de resolución de 1 g', 'Balanza de referencia de al menos 10 kg; pesas calibradas si se dispone de ellas.'],
    ['Ajuste de calibración', '≤ 0,1 % del intervalo (≤ 3 gf)', 'Varios puntos, montaje sin fricción ({sec:cal-criterios}).'],
    ['Repetibilidad de la celda', '0,03 % FS (3 gf)', 'Promediar escalones y repetir ensayos.'],
    ['Deriva de cero', '0,05 % FS/°C (5 gf/°C)', 'Calentamiento, tara previa y cero final ({sec:deriva}).'],
    ['Ruido', '0,2 a 1 gf rms', 'Promedio sobre el escalón (reducción con √N).'],
    ['Gravedad local', 'Hasta 0,3 % si se usa la gravedad estándar', 'Calcular g con la ecuación {eq:grav}.'],
    ['Densidad del aire', 'Proporcional a ρ', 'Registrar temperatura y altitud; normalizar ({sec:coeficientes}).'],
    ['Instalación (bloqueo, suelo, cables)', 'Variable, puede superar el 1 %', 'Holguras de un diámetro, prueba de cables.'],
  ], [2800, 3000, 3560]);
  h.H3('Síntomas frecuentes', 'sintomas');
  h.Tab('sintomas', 'Síntomas, causas probables y acciones', ['Síntoma', 'Causa probable', 'Acción'], [
    ['La lectura cambia al mover cables', 'Cables tensos entre el conjunto móvil y el bastidor', 'Rehacer el recorrido ({sec:cables}).'],
    ['Torque nulo con el motor en marcha', 'La celda de torque está en la cara que mide el sentido contrario', 'Cambiar la celda de cara, comprobar ({sec:verif-sentido}) y calibrar ({sec:cal-torque}).'],
    ['Torque con recorrido muerto o cero inestable', 'El vástago no toca la celda en reposo', 'Precarga ({sec:verif-rapida}).'],
    ['El cero no vuelve tras el ensayo', 'Deriva térmica o fluencia de piezas', 'Más calentamiento, revisar apriete y temperatura del adaptador ({sec:deriva}).'],
    ['Tasa cercana a 10 Hz', 'Pin RATE del HX711 en bajo', 'Modificar el módulo a 80 SPS ({sec:software-inst}).'],
    ['Picos o saltos aislados', 'Interferencia en cables de señal', 'Separar de la potencia, trenzar, ferritas.'],
    ['Empuje menor que el catálogo', 'Densidad, bloqueo de estela o ESC distinto', 'Normalizar por densidad, revisar holguras y montaje ({sec:instalacion-efectos}).'],
    ['Q frente a T curvada o con ordenada', 'Tara incorrecta, par parásito o acoplamiento', 'Tarar, prueba de cables, revisar la diafonía ({sec:diafonia}).'],
    ['Corte por sobrecorriente inesperado', 'Límite bajo para el conjunto, perfil demasiado alto o cortocircuito', 'Revisar el límite y el perfil; inspeccionar el motor y el cableado antes de repetir.'],
    ['Tensión y corriente ausentes', 'Batería desconectada o cable del PM03D mal conectado', 'Conectar la batería; revisar SCL, SDA y GND en J7.'],
    ['Velocidad inestable a baja velocidad', 'Umbral del sensor o rebotes de la marca', 'Ajustar el umbral con la señal analógica y el período mínimo válido ({sec:cal-electrica}).'],
    ['El motor no responde tras usar el paro físico', 'El hongo sigue pulsado', 'Desarmar en la aplicación y girar el hongo para liberarlo ({sec:paro-fisico}).'],
  ], [2700, 3200, 3460]);
  h.H2('Aplicación al diseño de drones de levantamiento (surveying)', 'surveying');
  h.P('Los drones de levantamiento topográfico, fotogrametría y LiDAR priorizan la autonomía (área cubierta por vuelo), la estabilidad a baja velocidad y un nivel de vibración bajo en la carga útil, porque la nitidez de las imágenes y la calidad de la nube de puntos dependen de ello. El banco aporta datos para cada una de estas decisiones (Figura {fig:surveying}).');
  h.Fig('surveying', 'dg_surveying.png', 'Uso de los datos del banco en el diseño de un dron de levantamiento.', 0.5);
  h.B([
    '**Punto de vuelo estacionario.** El empuje por rotor en vuelo estacionario es T_{h} = m · g / N. Se recomienda que cada conjunto entregue al menos el doble de ese valor para disponer de margen de control frente a viento y maniobras.',
    '**Selección de combinaciones.** Entre varias combinaciones motor y hélice se elige la de mayor empuje específico (gf/W, {eq:gW}) en T_{h}, no en el máximo, porque el vuelo de levantamiento ocurre casi siempre cerca del estacionario o a baja velocidad.',
    '**Estimación de autonomía.** Con la potencia por rotor en T_{h}, la autonomía aproximada es t ≈ E_{útil} / (N · P_{e} + P_{aviónica}) [@bershadsky]. Por ejemplo, un cuadricóptero de 6 kg requiere 1,5 kgf por rotor; si el banco mide 180 W por rotor a ese empuje (8,3 gf/W) y la batería 6S de 16 Ah aporta unos 284 Wh útiles (80 % de 355 Wh), con 20 W de aviónica resulta t ≈ 284 / 740 ≈ 0,38 h, unos 23 minutos. El valor es una estimación conservadora porque el vuelo de avance a baja velocidad reduce la potencia inducida.',
    '**Vibración.** El espectro de aceleración permite verificar que los picos de 1× (desbalance) y de paso de pala no coincidan con resonancias del bastidor o del soporte de la cámara, y comparar el balanceo de distintas hélices antes de montarlas en el vehículo.',
    '**Ensayos de resistencia.** Un escalón sostenido en T_{h} durante el tiempo de una misión muestra la deriva del empuje con el calentamiento del motor y del ESC, que afecta el consumo al final del vuelo.',
    '**Densidad de operación.** Si el área de trabajo está a una altitud distinta a la del banco, los resultados se escalan con la densidad (ecuaciones {eq:CT} y {eq:CQ}) para estimar el desempeño en campo.',
  ]);

  h.H1('Ampliación del banco: integración de sensores', 'sensores');
  h.P('El banco está diseñado para incorporar sensores sin rediseñar el sistema. La placa transmite cualquier canal como un par identificador y valor crudo con un código de tipo de sensor, y el PC asigna nombre, unidad, gráficas y columnas CSV a partir del catálogo ({sec:protocolo}). La Figura {fig:integracion} resume el procedimiento y la Tabla {tab:sensores} su aplicación a cada sensor previsto.');
  h.Fig('integracion', 'dg_sensor_integracion.png', 'Procedimiento de integración de un sensor nuevo.', 0.72);
  h.N([
    '**Hardware.** Usar el pin reservado ({sec:conexiones}), fijar el sensor de forma rígida (en metal para acelerómetros) y añadir filtrado RC en entradas analógicas.',
    '**Firmware.** Crear una clase derivada de *Sensor* con un método *poll()* que nunca bloquee el bucle, y registrarla con una línea en *DeviceApp.cpp*. Medir después *loop_max_us* y las tramas descartadas en el estado de la placa.',
    '**Protocolo.** Asignar el código de tipo de sensor en *Protocol.h* y en *ids.rs* (deben coincidir) y documentarlo en *docs/protocol.md*.',
    '**Catálogo.** Añadir la entrada correspondiente en *sensor_catalog* de *defaults.json*; las gráficas, la grabación y el CSV la incorporan de forma automática.',
    '**Interfaz y análisis.** Añadir, si es necesario, la conversión de unidades en *app/src/utils/units.ts* y las magnitudes derivadas en el paquete de Python.',
    '**Calibración y validación.** Calibrar el canal con el mismo modelo de offset y escala ({sec:cal-conceptos}), comparar contra un instrumento de referencia y registrar el resultado en la documentación del repositorio.',
  ]);
  h.Tab('sensores', 'Sensores del banco y hoja de ruta', ['Sensor', 'Hardware y pin', 'Firmware', 'Resultado habilitado', 'Aceptación'], [
    ['MPU6050 (versión 1.3)', 'I2C A4/A5: motor en J5 (0x68), base opcional en J6 (0x69)', 'FIFO a 1 kHz leído por ráfagas; varias muestras por trama; códigos 0x10 a 0x12', 'Espectros hasta 500 Hz, picos de 1× y paso de pala, comparación de balanceo', 'Una cinta en una pala eleva el pico de 1× de forma repetible'],
    ['RPM infrarrojo (versión 1.3)', 'TCRT5000 o similar hacia una marca en la campana; D2 (INT0) y A3, J9', 'Interrupción con marca de tiempo; pulsos por vuelta configurables; código 0x30; diagnóstico analógico', 'C_{T}, C_{Q}, P_{mec}, FM, análisis de órdenes', 'Error < 1 % frente a tacómetro de 1000 a 10 000 rpm'],
    ['Tensión y corriente (versión 1.3)', 'PM03D por I2C, J7', 'Monitor INA22x no bloqueante; códigos 0x20 y 0x21; cortes eléctricos', 'P_{e}, gf/W eléctrico, η del motor, caída de tensión', 'Error < 1 % frente a multímetro y pinza'],
    ['Temperatura y presión (propuesto)', 'BME280 en I2C', 'Lectura lenta, 1 a 10 Hz', 'Densidad del aire para normalizar', 'Coherencia con estación de referencia'],
    ['Segunda unidad de medición (pendiente)', 'Dos celdas y dos HX711 más', 'Canales 3 y 4', 'Ensayos coaxiales completos', 'Igual que la primera unidad'],
  ], [1700, 2100, 2200, 1800, 1560]);
  h.P('El presupuesto del enlace serie admite dos acelerómetros de tres ejes a 1 kHz (unos 20 kB/s frente a 50 kB/s de capacidad). Si el ATmega328P no logra leerlos sin bloquear el bucle, el protocolo permite migrar a una placa más capaz (RP2040 o ESP32) sin cambios en la aplicación.');

  h.H1('Mejoras pendientes', 'futuro');
  h.P('Este capítulo reúne lo que falta por hacer. Las funciones de la versión 1.3 ya no figuran aquí; su comprobación en el banco está en el Anexo D. Las mejoras del banco se clasifican por importancia: las de prioridad crítica deben completarse antes de ensayos con hélice a carga alta, las de prioridad alta habilitan capacidades centrales y las de prioridad media y baja mejoran la productividad y el alcance. Las especificaciones detalladas de los puntos marcados con «docs/pending» están en esa carpeta del repositorio [@repo]. La placa de circuito impreso se trata aparte ({sec:pcb}).');
  h.H2('Banco y software', 'futuro-banco');
  h.Tab('futuro-critica', 'Mejoras de prioridad crítica', ['Mejora', 'Descripción'], [
    ['Validación del hardware (docs/pending)', 'Completar en orden la lista del Anexo D, sin hélice hasta donde se indica. Los resultados constituyen el registro de aceptación del banco.'],
    ['Corte físico de batería y fusible', 'Instalar la llave XT90-S o un interruptor de al menos 60 A al alcance del operador sin cruzar el plano del disco, y un fusible de 58 V DC o más cerca de la batería. La próxima versión de la placa prevé además su propia protección ({sec:pcb}).'],
    ['Jaula de la hélice (docs/pending)', 'Construir el túnel de PVC con malla hexagonal descrito en {sec:jaula} y medir el empuje a un acelerador fijo con y sin jaula.'],
    ['Calibración base documentada', 'Calibrar ambos canales sin motor ni hélice con el brazo real medido y registrar R², no linealidad, histéresis y diafonía en el Anexo C.'],
    ['Gestión de cables del motor', 'Clip impreso sobre C junto al eje y anclaje impreso con alivio de tensión en el brazo, según {sec:cables}, con la prueba de cables aprobada.'],
  ], [2800, 6560]);
  h.Tab('futuro-alta', 'Mejoras de prioridad alta', ['Mejora', 'Descripción'], [
    ['Fricción e histéresis del pivote', 'Los bancos profesionales miden sin partes móviles entre el motor y las celdas; los rodamientos de B agregan fricción, que aparece como histéresis y zona muerta en el torque. Cuantificarla en la validación (histéresis del torque con y sin motor montado y escalones pequeños con una palanca liviana) y, si limita los resultados, evaluar un pivote de flexión con láminas de acero para resortes en lugar de rodamientos.'],
    ['Piezas metálicas, empezando por el adaptador D', 'Sustituir progresivamente las piezas de ASA por aluminio mecanizado (por ejemplo 6061). El orden recomendado es D (adaptador del motor, más expuesto al calor y ya preparado para tornillos), luego C (define el brazo de torque), B y A. Se gana rigidez, se elevan las frecuencias de resonancia y se elimina la fluencia.'],
    ['Palanca de calibración de torque', 'Palanca dedicada, metálica, que se fije con los tornillos M3 de unión entre D y C sin desmontar el motor y que tenga puntos de cuelgue a distancias L conocidas, para que la calibración y la verificación rápida sean repetibles.'],
    ['Retención axial del eje', 'Collarines o arandelas de empuje para eliminar el juego axial; evaluar la capacidad axial de los rodamientos de 1/8 in para empujes superiores a 5 kgf o migrar a rodamientos mayores.'],
    ['Contacto bidireccional del vástago', 'Horquilla o precarga integrada que permita medir el torque en ambos sentidos de giro sin cambiar la celda de cara.'],
    ['Elevación del techo de acelerador', 'Tras la validación, elevar el techo en firmware y aplicación de forma escalonada hasta cubrir el empuje máximo de los ensayos previstos.'],
  ], [2800, 6560]);
  h.Tab('futuro-media', 'Mejoras de prioridad media', ['Mejora', 'Descripción'], [
    ['Calibración guiada del ESC (docs/pending)', 'Asistente con estado dedicado en el firmware para enseñar al ESC el rango de pulsos sin radio, con pasos de seguridad explícitos.'],
    ['Selector manual de puerto (docs/pending)', 'Pantalla para elegir el puerto cuando hay varios dispositivos serie conectados; el núcleo ya dispone de las funciones.'],
    ['Condiciones ambientales', 'Sensor de temperatura y presión para calcular la densidad y normalizar resultados de forma automática; temperatura del motor y del ESC.'],
    ['Extras de análisis (docs/pending)', 'Análisis de órdenes, gestión de la biblioteca (renombrar, papelera, editar montaje) y catálogo de componentes.'],
    ['Caracterización de la instalación', 'Medir el efecto del bastidor, de la mesa y de la jaula sobre el empuje y fijar distancias mínimas documentadas.'],
    ['Distribución (docs/pending)', 'Firma de instaladores, actualización automática y nota del controlador CH340 en el instalador.'],
  ], [2800, 6560]);
  h.Tab('futuro-baja', 'Mejoras de prioridad baja', ['Mejora', 'Descripción'], [
    ['Control en lazo cerrado (docs/pending)', 'Mantener un empuje o una velocidad objetivo para comparar motores a igual empuje y realizar ensayos de resistencia, con límites propios y condiciones de aborto.'],
    ['Segunda unidad de medición (docs/pending)', 'Configuración coaxial completa: la segunda salida de ESC ya existe; faltan las celdas y los canales de la segunda unidad.'],
    ['Formato de grabación de alta tasa', 'Archivos por grupo de tasa o formato binario cuando se registren acelerómetros a 1 kHz.'],
    ['Ensayos con velocidad de avance', 'Adaptación para túnel de viento u otro medio de flujo axial, para caracterizar el vuelo de crucero.'],
  ], [2800, 6560]);
  h.H2('Placa de circuito impreso', 'pcb');
  h.P('El circuito de la placa de interfaz ({sec:esquematico}) se está llevando a una placa de circuito impreso. Para el lector, tanto las características de la versión en preparación como las pendientes de la siguiente están por hacer: la Tabla {tab:pcb-actual} describe la placa tal como se viene diseñando y la Tabla {tab:pcb-siguiente}, lo que se agregará en la siguiente revisión.');
  h.Tab('pcb-actual', 'Placa de circuito impreso en preparación', ['Aspecto', 'Característica'], [
    ['Circuito', 'El de la Figura {fig:esquematico}, con todos los componentes de inserción y soldadura a mano.'],
    ['Formato', 'Una sola capa de cobre; unos 85 × 33 mm, con cuatro agujeros de esquina para tornillos M2,5 (27 mm entre centros en el lado corto).'],
    ['Arduino Nano', 'En tiras hembra a lo largo de la placa, con el puerto USB hacia un borde sin conectores enfrente; algunos componentes pueden ir debajo del Nano.'],
    ['Conectores', 'JST XH de 4 pines y KK254 hacia los bordes largos para conectar con facilidad; GND en el pin 1 de todos los JST XH.'],
    ['Puentes', 'Algunos cruces se resuelven con puentes de alambre en la cara de componentes, que se sueldan antes que las tiras del Nano.'],
  ], [2400, 6960]);
  h.Tab('pcb-siguiente', 'Pendientes para la siguiente versión de la placa', ['Mejora', 'Descripción'], [
    ['Sensado del paro físico', 'Línea del lazo de paro hacia D3 (INT1) que no cargue la señal del ESC, por ejemplo con un tercer contacto NC o una toma aislada; el firmware ya admite el parámetro *EStopSensePin*.'],
    ['Zumbador', 'Zumbador activo de 5 V en D12 con transistor NPN y resistencia de base; el firmware ya admite *BuzzerPin* y sus patrones.'],
    ['Protección de entrada de potencia', 'Fusible y portafusible para la línea de batería, especificados para 58 V DC o más, si la placa llega a manejar potencia; si no, fusible en línea cerca de la batería.'],
    ['Puntos de prueba', 'Pines accesibles para GND, 5 V, D9 y D10, para multímetro u osciloscopio.'],
    ['Tira de expansión', 'Pines libres del Nano (D8, D11, D13, A0 a A2) en una tira de pines.'],
    ['Protección de líneas', 'Resistencias de 100 Ω en serie en DT, SCK y D2, por si se cruza un cable.'],
    ['Condensador de reserva', 'Un electrolítico de 100 µF en la línea de 5 V.'],
    ['RATE del HX711', 'Conexión opcional a D8 para módulos que expongan el pin RATE.'],
    ['Fabricación', 'Serigrafía con la función de cada conector y su pin 1, revisión de reglas de diseño y archivos de fabricación.'],
  ], [2400, 6960]);

  h.RefsHere();

  h.Annex('A', 'Parámetros configurables de la placa', 'anexo-a');
  h.Tab('anexo-param', 'Parámetros globales del firmware (ámbito 0xFF)', ['Campo', 'Id', 'Rango', 'Por defecto'], [
    ['PwmMinUs', '1', '500 a PwmMax − 100', '1000'], ['PwmMaxUs', '2', 'PwmMin + 100 a 2500', '2000'], ['PwmFreqHz', '3', '50 a 490', '50'],
    ['WatchdogMs', '4', '100 a 2000', '300'], ['ThrottleMax', '5', '0 a 10 000', '6000'], ['SlewPerSec', '6', '0 a 65 535 (0 = sin límite)', '5000'],
    ['RatePin', '7', 'Pin digital libre; 255 = no cableado', '255'], ['RateSps', '8', '10 u 80', '80'], ['DisarmedOutput', '9', '0 pulso mínimo, 1 sin señal', '0'],
    ['DeviceUid', '10', 'Solo lectura', 'Aleatorio por placa'],
    ['CurrentMaxMa', '11', '0 a 200 000 mA (0 = sin corte)', '35 000'], ['CurrentTripMs', '12', '10 a 2000', '100'],
    ['VoltageMinMv', '13', '0 a 60 000 mV (0 = sin corte)', '0'], ['BuzzerPin', '14', 'Pin digital libre; 255 = no cableado', '255'],
    ['EStopSensePin', '15', 'Pin digital libre; 255 = no cableado', '255'], ['EStopSenseActive', '16', '0 o 1 (nivel que indica lazo abierto)', '0'],
    ['PmI2cAddr', '17', '0 = búsqueda; 0x40 a 0x4F', '0'], ['PmShuntMicroOhm', '18', 'Resistencia de medición del PM03D (µΩ)', 'Según el módulo'],
    ['RpmPulsesPerRev', '19', 'Marcas reflectivas por vuelta, 1 a 20', '1'], ['RpmMinPeriodUs', '20', 'Período mínimo válido (antirrebote), µs', '3000'],
    ['IrDiagnosticEnabled', '21', '0 o 1', '0'], ['Accel1Enabled', '22', '0 o 1 (MPU6050 en J5)', '1'], ['Accel2Enabled', '23', '0 o 1 (MPU6050 en J6)', '0'],
  ], [2400, 900, 3800, 2260]);
  h.P('Los identificadores 11 a 18 corresponden a la versión 1.3; si la implementación los cambia, prevalecen *docs/protocol.md* y la fe de erratas del manual.');
  h.Tab('anexo-canal', 'Parámetros por canal (ámbito 1 empuje, 2 torque; los canales nuevos usan el mismo modelo)', ['Campo', 'Id', 'Tipo', 'Significado'], [
    ['Enabled', '1', 'u32', '0 o 1'], ['Gain', '2', 'u32', '128 o 64'], ['Offset', '3', 'i32', 'Cuentas a carga nula ({sec:cal-conceptos})'],
    ['Scale', '4', 'f32', 'Cuentas por unidad (N o N·m)'], ['Invert', '5', 'u32', '0 o 1'], ['CalTime', '6', 'u32', 'Fecha Unix de calibración; 0 = nominal'],
    ['SensorType', '7', 'u32', '1 empuje, 2 torque, 3 genérico'],
  ], [2400, 900, 1400, 4660]);
  h.Annex('B', 'Lista de verificación previa al ensayo', 'anexo-b');
  h.Tab('anexo-check', 'Lista de verificación previa al ensayo', ['N.º', 'Verificación', 'OK'], [
    ['1', 'Zona de exclusión despejada; gafas de seguridad; acceso al corte de batería sin cruzar el plano del disco ({sec:exclusion}).', ''],
    ['2', 'Bastidor fijado; disco a más de un diámetro de superficies; estela libre.', ''],
    ['3', 'Hélice sin daños, tuerca apretada, sentido de giro identificado en la vista frontal.', ''],
    ['4', 'Celda de torque en la posición que corresponde al sentido de giro ({sec:orient-torque}).', ''],
    ['5', 'Tornillería del cabezal y del motor sin holgura; piezas sin grietas ni deformación.', ''],
    ['6', 'Giro libre del conjunto C, D y motor; vástago en contacto con la celda de torque en reposo, con precarga si hace falta.', ''],
    ['7', 'Cables sin tensión sobre el conjunto móvil; prueba de cables aprobada ({sec:cables}).', ''],
    ['8', 'Aplicación conectada; modo de acelerador elegido; canales calibrados con fecha y sin eventos de la Tabla {tab:cuando} pendientes.', ''],
    ['9', 'Verificación rápida aprobada con «Verificar punto» ({sec:verif-rapida}).', ''],
    ['10', 'Límites de acelerador, subida, empuje, torque, corriente y tensión revisados; cortes del firmware configurados.', ''],
    ['11', 'Paro físico al alcance, liberado y probado ({sec:paro-fisico}).', ''],
    ['12', 'Jaula instalada y sin contacto con el conjunto móvil ({sec:jaula}).', ''],
    ['13', 'Perfil de prueba revisado: válido, dentro del techo y con calentamiento al inicio ({sec:perfiles}).', ''],
    ['14', 'Batería cargada y en buen estado; tensión y corriente visibles; tara final con la batería conectada y la salida desarmada.', ''],
  ], [900, 7360, 1100]);
  h.Annex('C', 'Registro de calibración y verificación', 'anexo-c');
  h.Tab('anexo-cal', 'Plantilla de registro de calibración base', ['Campo', 'Canal de empuje', 'Canal de torque'], [
    ['Fecha y operador', '', ''], ['Temperatura ambiente (°C)', '', ''], ['Gravedad local (m/s²)', '', ''],
    ['Método (polea o eje vertical; palanca)', '', ''], ['Posición de la celda de torque (superior o inferior)', 'No aplica', ''],
    ['Brazo de torque r medido (mm) / brazo de calibración L (mm)', 'No aplica', ''],
    ['Masas usadas (g)', '', ''], ['Balanza de referencia (capacidad y resolución)', '', ''], ['R²', '', ''], ['No linealidad (%)', '', ''],
    ['Histéresis (%)', '', ''], ['Repetibilidad (desv. est.)', '', ''],
    ['Diafonía: coeficiente (c_{QT} en mN·m/N; c_{TQ} en N/(N·m))', '', ''], ['Diafonía (% FS) y corrección activada (sí o no)', '', ''],
    ['Masa de control: valor leído', '', ''], ['Observaciones', '', ''],
  ], [3600, 2880, 2880]);
  h.Tab('anexo-verif', 'Plantilla de registro de verificación rápida', ['Fecha', 'Motor y hélice', 'Canal', 'Masa (g)', 'Referencia', 'Lectura', 'Diferencia (%)'], [
    ['', '', 'Empuje', '', '', '', ''], ['', '', 'Torque', '', '', '', ''], ['', '', 'Empuje', '', '', '', ''], ['', '', 'Torque', '', '', '', ''],
  ], [1300, 2200, 1100, 1000, 1300, 1200, 1260]);
  h.Annex('D', 'Lista de validación del hardware', 'anexo-d');
  h.P('Esta lista se completa una vez, en orden, antes de confiar en los resultados del banco, y de nuevo tras cambios mayores de hardware o firmware. Hasta el paso 12 no se monta hélice. Es la misma lista del README y de *docs/pending/hardware-validation.md* del repositorio, donde se registran los resultados.');
  h.Tab('anexo-valid', 'Lista de validación del hardware', ['N.º', 'Verificación', 'OK'], [
    ['1', 'Placa de interfaz: continuidad comprobada, pin 2 de J7 libre, sin corto entre 5 V y GND; paro liberado = JP1 y JP2 cerrados, pulsado = abiertos.', ''],
    ['2', 'La aplicación encuentra la placa con firmware 1.3 y muestra empuje, torque, velocidad y aceleración.', ''],
    ['3', 'Tasa del HX711 cercana a 80 Hz por celda en una grabación de 10 s.', ''],
    ['4', 'Al presionar la celda de empuje solo cambia el empuje (DT en D5, SCK en D4) y al presionar la de torque solo el torque; ruido en reposo anotado.', ''],
    ['5', 'El MPU6050 reacciona a golpes suaves; sin batería, el PM03D figura como ausente sin afectar los demás canales.', ''],
    ['6', 'El canal de velocidad reacciona al pasar la marca a mano; la señal analógica muestra una variación clara.', ''],
    ['7', 'Tiempo máximo de bucle muy por debajo de 1000 µs con todos los sensores; cero tramas descartadas.', ''],
    ['8', 'Señal en J8 sin potencia del motor: 1000 µs desarmado, sigue al deslizador armado y vuelve a 1000 µs con «PARO», al desconectar el USB y al cerrar la aplicación.', ''],
    ['9', 'Armado al 10 %, el paro físico elimina los pulsos en J8; se desarma antes de liberarlo.', ''],
    ['10', 'Con batería: tensión dentro de 1 % de un multímetro y corriente cercana a cero en reposo.', ''],
    ['11', 'Motor sin hélice al 10 %: se detiene con «PARO», al desconectar el USB, al cerrar el proceso de la aplicación, con el paro físico y con un corte por sobrecorriente provocado con un límite bajo (luego se restaura).', ''],
    ['12', 'Plantilla de calentamiento hasta 20 %: el acelerador sigue el plan, sin eventos de pendiente limitada; «Abortar» lleva a cero de inmediato.', ''],
    ['13', 'Calibración base de ambas celdas con R², no linealidad, histéresis y diafonía registradas (Anexo C).', ''],
    ['14', 'Fricción del pivote: histéresis del torque con y sin motor montado.', ''],
    ['15', 'Resonancia: golpe suave en el soporte del motor y pico anotado en los espectros de empuje y aceleración.', ''],
    ['16', 'Prueba de cables aprobada ({sec:cables}).', ''],
    ['17', 'Jaula instalada y sin contacto con el conjunto móvil ({sec:jaula}).', ''],
    ['18', 'Con hélice, escalera con retorno a cero hasta 30 %: empuje comparado con los datos del fabricante, Q frente a T recta por el origen y velocidad comparada con un tacómetro.', ''],
  ], [900, 7360, 1100]);
};

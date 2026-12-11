// Chapters 1 to 3: introduction, objectives and conceptual framework.
module.exports = (h) => {
  h.H1('Introducción', 'intro');
  h.H2('Contexto y necesidad', 'contexto');
  h.P('La selección de motores y hélices es una de las decisiones que más condicionan el desempeño de un vehículo aéreo multirrotor. La autonomía, la carga útil admisible, el margen de control frente a ráfagas y el nivel de vibración que llega a los sensores de a bordo dependen directamente de cuánto empuje produce cada conjunto motor y hélice, de cuánta potencia consume para producirlo y de cómo se comporta en todo su rango de operación.');
  h.P('Los datos de catálogo de fabricantes suelen obtenerse con baterías, controladores electrónicos de velocidad (ESC), densidades de aire y montajes distintos a los del vehículo real, y rara vez incluyen el torque de reacción, la dispersión entre unidades o el contenido espectral de la vibración. Además, al reemplazar componentes o cambiar de proveedor es necesario verificar que las nuevas piezas reproducen el desempeño esperado. Esta necesidad de medir en condiciones controladas, repetibles y documentadas es el origen del banco descrito en este manual.');
  h.P('El banco **Ticanor Testbench** mide de forma simultánea el empuje y el torque de reacción de un conjunto motor y hélice, controla el acelerador del ESC con capas de seguridad redundantes, registra los datos con sus metadatos y facilita su análisis posterior. Existen plataformas abiertas de caracterización de rotores con objetivos similares [@coaxial]; este banco se construye con componentes de bajo costo y fácil adquisición: perfiles de aluminio 2020, piezas impresas, celdas de carga de barra de 10 kg, convertidores HX711 y un Arduino Nano.');
  h.H2('Descripción general del banco', 'descripcion');
  h.P('El banco se compone de un bastidor de perfil de aluminio 2020 con un brazo horizontal en voladizo, un cabezal de medición impreso en ASA que aloja dos celdas de carga, la electrónica de adquisición y actuación, y una aplicación de escritorio. El eje del motor es horizontal y paralelo al brazo. La Figura {fig:foto-general} muestra el montaje físico de referencia y su representación en el modelo CAD. La arquitectura completa se describe en el capítulo {sec:arquitectura}.');
  h.Fig('foto-general', 'banco_general.jpg', 'Banco de pruebas: a) montaje físico de referencia con motor y hélice instalados; b) representación del banco completo, con un bastidor de proporciones representativas (las longitudes reales de los perfiles dependen del montaje).', 1.0, 330);
  h.H2('Alcance del manual y ruta de lectura', 'alcance');
  h.P('Este manual cubre el concepto físico de la medición, las características técnicas, la arquitectura del sistema, el ensamblaje, la seguridad, los cuidados, la calibración, la operación y el postprocesamiento de los datos. Describe el diseño mecánico «BP1. Testbed Rig Parts» [@onshape], la placa de interfaz y la versión 1.3.2 del software publicado en el repositorio del proyecto [@repo]. Desde la versión 1.3, la aplicación Ticanor Testbench, el firmware ThrustBench y este manual comparten el mismo número. La versión 1.3 incorpora la lectura del acelerómetro, del sensor de velocidad y del módulo de potencia, la segunda salida de ESC, los perfiles de prueba suavizados, los cortes por corriente y tensión, la verificación de un punto, la medición de la diafonía y la exportación compatible con la base de datos de Tyto Robotics. Ninguna de estas funciones se ha validado aún en el banco físico: antes de confiar en sus resultados debe completarse la lista del Anexo D. Si una pantalla o un parámetro de la aplicación difiere de lo descrito aquí, prevalecen el registro de cambios del repositorio y la fe de erratas de *docs/manual/*. Lo que sigue pendiente se trata en el capítulo {sec:futuro}.');
  h.P('La numeración sirve de guía: los capítulos 1 a 3 explican el porqué de la medición, los capítulos 4 a 6 describen el banco, el capítulo 7 indica cómo construirlo, los capítulos 8 a 10 establecen las condiciones para usarlo de forma segura y con datos confiables, y el capítulo 11 describe la operación. Los términos enlazados remiten al lugar donde se definen, y las referencias del tipo {ver:tara} remiten al procedimiento que debe seguirse en ese punto. La Tabla {tab:ruta} indica el orden recomendado según el objetivo del lector.');
  h.Tab('ruta', 'Ruta de lectura según el objetivo', ['Objetivo', 'Secciones, en orden'], [
    ['Comprender el principio de medición', '{sec:marco} completo; en especial {sec:relacion-qt} y {sec:eficiencias}'],
    ['Construir el banco', '{sec:bom} a {sec:verif-ensamblaje}, y luego {sec:seguridad}'],
    ['Primera puesta en marcha', '{sec:software-inst}, {sec:verif-ensamblaje}, {sec:seguridad}, calibración base ({sec:cal-conceptos} a {sec:cal-criterios}) y {sec:operacion}'],
    ['Cada sesión de ensayo', '{sec:alistamiento} (incluye {sec:tara} y {sec:verif-rapida}), {sec:adquisicion} y {sec:validacion}'],
    ['Analizar resultados', '{sec:postproceso}, {sec:interpretacion} y, como respaldo teórico, {sec:relacion-qt} a {sec:punto-operacion}'],
    ['Preparar un ensayo con perfil de acelerador', '{sec:perfiles}, {sec:alistamiento} y {sec:adquisicion}'],
    ['Ampliar el banco', '{sec:sensores} y {sec:futuro}'],
  ], [3000, 6360]);
  h.H2('Convenciones y terminología', 'convenciones');
  h.P('Los valores numéricos usan coma decimal. Los nombres de archivos, funciones y parámetros de software se escriben en cursiva. Los textos de la interfaz se citan entre comillas angulares tal como aparecen en la aplicación configurada en español. La Tabla {tab:glosario} resume los términos de uso frecuente e indica la sección donde se definen con detalle.');
  h.Tab('glosario', 'Términos y abreviaturas', ['Término', 'Significado', 'Sección'], [
    ['T', 'Empuje axial producido por la hélice (N; también gf o kgf).', '{sec:momentum}'],
    ['Q', 'Torque o par de reacción del motor alrededor de su eje (N·m).', '{sec:relacion-qt}'],
    ['n, ω', 'Velocidad de rotación en revoluciones por segundo (n) o en radianes por segundo (ω = 2πn).', '{sec:coeficientes}'],
    ['D, A', 'Diámetro de la hélice (m) y área del disco, A = πD²/4 (m²).', '{sec:momentum}'],
    ['C_{T}, C_{Q}, C_{P}', 'Coeficientes adimensionales de empuje, torque y potencia.', '{sec:coeficientes}'],
    ['FM', 'Figura de mérito: cociente entre la potencia ideal y la potencia mecánica real.', '{sec:eficiencias}'],
    ['r', 'Brazo de torque: distancia entre el eje del motor y el vástago M4 (30,5 mm de diseño).', '{sec:trayectoria}'],
    ['Offset', 'Cuentas crudas que corresponden a carga nula en un canal.', '{sec:cal-conceptos}'],
    ['Escala', 'Cuentas crudas por unidad física (N o N·m) de un canal.', '{sec:cal-conceptos}'],
    ['Calibración', 'Determinación de la escala (y del offset) de un canal con masas conocidas.', '{sec:cal-conceptos}'],
    ['Tara', 'Operación que fija el offset con la carga presente; no modifica la escala.', '{sec:cal-conceptos}'],
    ['Verificación', 'Comprobación de la escala con una masa conocida, sin modificar la calibración.', '{sec:cal-conceptos}'],
    ['Precarga', 'Carga pequeña y constante que mantiene el vástago en contacto con la celda de torque.', '{sec:verif-rapida}'],
    ['Vista frontal', 'Vista del cabezal desde el lado de la hélice hacia el brazo; referencia de izquierda, derecha y sentidos de giro.', '{sec:vista-frontal}'],
    ['Diafonía', 'Lectura que aparece en un canal cuando solo se carga el otro; acoplamiento cruzado entre empuje y torque.', '{sec:diafonia}'],
    ['ESC', 'Controlador electrónico de velocidad que alimenta el motor sin escobillas.', '{sec:actuacion}'],
    ['PWM', 'Modulación por ancho de pulso; señal de mando del ESC de 1000 a 2000 µs.', '{sec:actuacion}'],
    ['HX711', 'Convertidor analógico digital de 24 bits con amplificador para puentes de galgas.', '{sec:galgas}'],
    ['I2C', 'Bus serie de dos hilos (SDA y SCL) que comparten el MPU6050 y el PM03D.', '{sec:conexiones}'],
    ['Paro físico', 'Pulsador de hongo con dos contactos normalmente cerrados (NC) que abre por hardware la señal de los ESC.', '{sec:paro-fisico}'],
    ['Perfil de prueba', 'Secuencia de transiciones suavizadas, niveles, pausas y rampas que la aplicación aplica al acelerador en modo PWM.', '{sec:perfiles}'],
    ['PM03D', 'Módulo de potencia de Holybro que mide la tensión y la corriente de la batería y las entrega por I2C.', '{sec:pm03d}'],
    ['SPS', 'Muestras por segundo (samples per second).', '{sec:muestreo}'],
    ['Suavizado', 'Forma de una transición entre niveles con pendiente nula al inicio y al final; de 0 % (lineal) a 100 %.', '{sec:perfiles}'],
    ['Techo de acelerador', 'Máximo acelerador admitido; el menor entre el de la aplicación y el de la placa.', '{sec:reglas}'],
    ['Ventana de medición', 'Parte de un nivel de un perfil que se promedia, sin el tiempo de asentamiento inicial.', '{sec:perfiles}'],
    ['FS', 'Fondo de escala o capacidad nominal de una celda de carga.', '{sec:cadena-medicion}'],
    ['gf, kgf', 'Gramo fuerza y kilogramo fuerza (1 kgf = 9,80665 N).', 'No aplica'],
    ['ASA', 'Acrilonitrilo estireno acrilato, termoplástico usado en las piezas impresas.', '{sec:impresion}'],
    ['Inserto MxHy', 'Inserto roscado de latón para termoplásticos, rosca métrica x y longitud y en mm.', '{sec:insertos}'],
  ], [1600, 6560, 1200]);

  h.H1('Objetivos', 'objetivos');
  h.H2('Objetivo general', 'obj-general');
  h.P('Disponer de un banco de pruebas preciso, robusto y ampliable que permita caracterizar conjuntos motor y hélice para drones multirrotor mediante la medición simultánea de empuje y torque, con control seguro del acelerador, registro trazable de los ensayos y herramientas de análisis que apoyen decisiones de diseño.');
  h.H2('Objetivos específicos', 'obj-especificos');
  h.N([
    'Medir el empuje estático con resolución inferior a 1 gf en el rango de la celda de 10 kg.',
    'Medir el torque de reacción del motor de forma desacoplada del empuje, con un [[brazo de torque|trayectoria]] conocido y parametrizable.',
    'Controlar el ESC desde la aplicación con límites de acelerador, de rapidez de subida y de magnitudes medidas, con cortes por corriente en el firmware y un paro de emergencia físico que no dependa del computador.',
    'Conducir los ensayos con perfiles de acelerador suavizados que eviten exigir el sistema de forma mecánica o térmica.',
    'Registrar cada ensayo con marcas de tiempo, datos crudos, calibración aplicada y descripción del montaje, de forma que pueda reproducirse y recalibrarse posteriormente.',
    'Ofrecer reproducción, comparación entre ensayos, curvas de acelerador, espectros y exportación de datos, incluida una exportación compatible con datos publicados de otros bancos, y un paquete de Python para análisis más profundos.',
    'Mantener una arquitectura modular en mecánica, firmware y software que ya integra acelerómetro, velocidad de rotación, tensión, corriente y una segunda salida de ESC, y que admite nuevos sensores sin rediseñar el sistema.',
  ]);
  h.H2('Requisitos de diseño', 'requisitos');
  h.P('Los requisitos de la Tabla {tab:requisitos} se derivan de la aplicación prevista: conjuntos motor y hélice de drones multirrotor con hélices de hasta 16 pulgadas, empujes de varios kilogramos fuerza y baterías de hasta 6S, con un banco construido con componentes de bajo costo.');
  h.Tab('requisitos', 'Requisitos de diseño y criterio de verificación', ['Requisito', 'Valor objetivo', 'Justificación o verificación'], [
    ['Rango de empuje', '0 a 10 kgf (capacidad de la celda); uso recomendado hasta 8 kgf', 'Celda de 10 kg; operar por debajo del 80 % de FS conserva margen de sobrecarga.'],
    ['Rango de torque', '0 a 3 N·m nominal', 'Celda de 10 kg con brazo de 30,5 mm.'],
    ['Resolución de empuje', '< 1 gf', 'ADC de 24 bits; ruido verificado en la validación.'],
    ['Tasa de muestreo', '80 SPS por celda', 'HX711 con el pin RATE en alto.'],
    ['Diámetro de hélice', 'Hasta 16 in; 20 in con verificación de holguras', 'Holgura del disco respecto al bastidor y a superficies.'],
    ['Alimentación del motor', 'Batería de hasta 6S (22,2 V nominal)', 'ESC de referencia MAD AMPX 40A de 2 a 6S; el PM03D admite hasta 6S.'],
    ['Medición eléctrica', 'Tensión y corriente de la batería', 'Módulo PM03D por I2C ({sec:pm03d}).'],
    ['Seguridad', 'Ningún fallo único deja el motor en marcha', 'Capas independientes: paro físico, ESC, firmware, núcleo e interfaz ({sec:capas}).'],
    ['Trazabilidad', 'CSV con datos crudos y metadatos JSON', 'Recalibración posterior posible ({sec:formato}).'],
    ['Huella', 'Aproximadamente 60 × 60 cm', 'Uso sobre mesa o piso de laboratorio.'],
    ['Ampliación', 'Pines y códigos de sensor reservados', 'Protocolo con tipos de sensor mapeables ({sec:sensores}).'],
  ], [2300, 2700, 4360]);

  h.H1('Marco conceptual', 'marco');
  h.P('Este capítulo establece las relaciones físicas que permiten interpretar los datos del banco. El énfasis está en la relación entre empuje y torque, porque es la que conecta lo que mide el banco con la eficiencia de la hélice, la del motor y la del sistema propulsor completo [@leishman, mccormick].');
  h.H2('Generación de empuje: teoría de cantidad de movimiento', 'momentum');
  h.P('Una hélice en condición estática acelera una masa de aire a través de su disco. La teoría de cantidad de movimiento modela la hélice como un disco actuador de área A que impone un salto de presión uniforme (Figura {fig:disco}). Si v_{i} es la velocidad inducida en el disco, la velocidad en la estela lejana es 2v_{i} y el flujo másico es q_{m} = ρAv_{i} [@leishman].');
  h.Fig('disco', 'dg_disco.png', 'Modelo de disco actuador: el aire se acelera a través del disco, el empuje T actúa sobre la hélice en sentido opuesto a la estela y el par Q se opone al giro.', 0.85);
  h.Eq('T-mom', 'T = q_{m} · 2v_{i} = 2ρAv_{i}^{2}');
  h.Eq('Pideal', 'P_{ideal} = T · v_{i} = T^{3/2} / √(2ρA)');
  h.P('La ecuación {eq:Pideal} indica que, para un empuje dado, la potencia mínima teórica disminuye al aumentar el área del disco. Esta es la razón física por la que las hélices de mayor diámetro y menor velocidad son más eficientes en vuelo estacionario, a cambio de mayor inercia, menor respuesta dinámica y mayor tamaño del vehículo.');
  h.H2('Coeficientes adimensionales', 'coeficientes');
  h.P('El análisis dimensional permite expresar el empuje, el torque y la potencia mecánica en función de la densidad del aire ρ, la velocidad de rotación n (rev/s) y el diámetro D [@mccormick, brandt]:');
  h.Eq('CT', 'T = C_{T} · ρ · n^{2} · D^{4}');
  h.Eq('CQ', 'Q = C_{Q} · ρ · n^{2} · D^{5}');
  h.Eq('CP', 'P_{mec} = Q · ω = 2πn · Q = C_{P} · ρ · n^{3} · D^{5},   con C_{P} = 2π · C_{Q}');
  h.P('En condición estática (sin velocidad de avance), C_{T} y C_{Q} dependen principalmente de la geometría de la hélice y, en menor medida, del número de Reynolds de las palas. Para hélices de drones de 10 a 20 pulgadas son habituales valores de C_{T} entre 0,08 y 0,14 y de C_{P} entre 0,03 y 0,07 [@brandt].');
  h.Warn('Efecto de la densidad', 'Las ecuaciones {eq:CT} y {eq:CQ} son proporcionales a ρ. En la atmósfera estándar, a 1750 m de altitud la presión es cercana a 82 kPa [@iso2533]; con 20 °C de temperatura la densidad resulta de unos 0,98 kg/m³, aproximadamente 20 % menor que el valor de referencia a nivel del mar (1,225 kg/m³). A igual velocidad, el empuje medido en esa altitud es del orden de 20 % menor. Por ello cada ensayo registra temperatura y altitud en *setup.json* ({sec:formato}), y las comparaciones entre lugares o días deben normalizarse por densidad.', { anchor: 'def-densidad', title: 'Efecto de la densidad' });
  h.H2('Relación entre empuje y torque', 'relacion-qt');
  h.P('Dividiendo {eq:CQ} entre {eq:CT} se obtiene una relación que no depende de la velocidad ni de la densidad:');
  h.Eq('QT', 'Q / T = D · C_{Q} / C_{T} = k');
  h.P('Para una hélice dada en condición estática, k es aproximadamente constante y tiene unidades de longitud: es el brazo equivalente al que actuaría el empuje para producir el torque observado. En consecuencia, la gráfica de Q frente a T de un ensayo escalonado debe ser una recta que pasa por el origen (Figura {fig:teoria}, panel c). La aplicación muestra su inverso, T/Q (1/m), como «Empuje por torque» en la curva de acelerador y en la vista de comparación ({sec:herr-app}).');
  h.Fig('teoria', 'plot_teoria.png', 'Relaciones teóricas para una hélice de 16 in con C_{T} = 0,11, C_{P} = 0,045 y ρ = 0,98 kg/m³: a) empuje y torque frente a la velocidad, b) potencia mecánica y potencia ideal frente al empuje, c) torque frente a empuje.', 1.0);
  h.P('Esta relación tiene tres usos prácticos en el postprocesamiento:');
  h.B([
    '**Comparación de hélices de igual diámetro.** Una hélice con menor k produce el mismo empuje con menor torque. A igual velocidad de rotación exige menos potencia mecánica; es, por tanto, aerodinámicamente más eficiente, siempre que se compare a velocidades similares.',
    '**Verificación de coherencia de la medición.** Una curva Q frente a T que no pasa por el origen indica una [[tara|cal-conceptos]] incorrecta o un par parásito (por ejemplo, cables que tiran del conjunto móvil). Una curvatura marcada puede indicar efectos de Reynolds, flexión de las palas, pérdida aerodinámica o acoplamiento cruzado entre canales.',
    '**Estimación de la potencia sin medir velocidad.** Combinando {eq:CT} con {eq:CP} se obtiene P_{mec} = 2π · k · T^{3/2} / √(C_{T} ρ D^{4}). Con C_{T} conocido (de catálogo o de un ensayo con medición de velocidad), el torque y el empuje bastan para estimar la potencia mecánica. Con el sensor de velocidad infrarrojo ({sec:sensores}) la potencia se obtiene de forma directa como Q · ω.',
  ]);
  h.H2('Cadena de potencia y eficiencias', 'eficiencias');
  h.P('La energía fluye de la batería al ESC, del ESC al motor, del motor a la hélice y de la hélice al aire (Figura {fig:energia}). Cada etapa tiene su propia eficiencia, y el banco permite separarlas a medida que se integran sensores.');
  h.Fig('energia', 'dg_energia.png', 'Cadena de potencia del sistema propulsor y magnitudes medidas en cada etapa.', 0.45, 320);
  h.Eq('FM', 'FM = P_{ideal} / P_{mec} = T^{3/2} / (√(2ρA) · Q · ω) = C_{T}^{3/2} / (√2 · C_{P})');
  h.Eq('etam', 'η_{m} = P_{mec} / P_{e} = Q · ω / (V · I)');
  h.Eq('gW', 'T / P_{e} = (T / P_{mec}) · η_{m}       [gf/W]');
  h.P('La figura de mérito {eq:FM} caracteriza la hélice independientemente del motor; valores entre 0,5 y 0,75 son típicos en hélices de drones. La eficiencia del motor {eq:etam} incluye pérdidas en el cobre, en el hierro y mecánicas; si V e I se miden a la entrada del ESC, la eficiencia calculada incluye también la del ESC. El empuje específico eléctrico {eq:gW}, expresado en gf/W, es la cifra que determina la autonomía del vehículo y la que se usa en la selección final de componentes. Su descomposición muestra que una mala cifra puede deberse a la hélice (bajo T/P_{mec}) o al motor (bajo η_{m}), y que solo midiendo torque y velocidad es posible distinguir ambos casos.');
  h.H2('Interacción entre motor y hélice: punto de operación', 'punto-operacion');
  h.P('Un motor sin escobillas puede modelarse en primer orden con su constante de velocidad K_{v}, su resistencia R y su corriente sin carga I_{0} [@drela]. La constante de torque es el inverso de la constante de velocidad expresada en unidades del SI:');
  h.Eq('Kt', 'K_{t} = 60 / (2π · K_{v})   [N·m/A, con K_{v} en rpm/V]');
  h.Eq('Qm', 'Q_{m} = K_{t} · (I − I_{0}),     I = (V_{ef} − ω / K_{v,rad}) / R');
  h.P('El motor impone una recta descendente de torque frente a velocidad para cada tensión efectiva que entrega el ESC, y la hélice impone una parábola de carga {eq:CQ}. El punto de operación es la intersección de ambas curvas (Figura {fig:operacion}). Esta construcción explica por qué el mismo motor puede ser eficiente con una hélice e ineficiente con otra: la eficiencia del motor es máxima a torques moderados y cae cuando la hélice exige un torque alto, porque las pérdidas resistivas crecen con I^{2}.');
  h.Fig('operacion', 'plot_operacion.png', 'Modelo ilustrativo de un motor de 400 KV (R = 0,08 Ω, I_{0} = 0,8 A) alimentado con 6S y una hélice de 16 in: a) intersección de las curvas del motor y de la hélice, con la corriente y la eficiencia en cada punto; b) eficiencia del motor según el torque exigido.', 1.0);
  h.P('La ecuación {eq:Qm} da además una relación directa entre torque y corriente: con K_{v} = 400 rpm/V, K_{t} ≈ 0,0239 N·m/A, de modo que un torque de 0,8 N·m exige del orden de 34 A. Con un motor de 650 KV (K_{t} ≈ 0,0147 N·m/A) el mismo torque requeriría unos 55 A, por encima de la capacidad de un ESC de 40 A. En consecuencia, el límite de torque configurable en la aplicación funciona también como un límite indirecto de corriente, útil como respaldo de la medición eléctrica del PM03D y del corte por sobrecorriente del firmware ({sec:capas}).', { anchor: 'def-limite-corriente', title: 'Límite de torque como límite de corriente' });
  h.H2('Medición de fuerza con galgas extensiométricas', 'galgas');
  h.P('Las celdas de carga de barra usadas en el banco son de flexión con perforación binocular. Cuatro galgas extensiométricas adheridas en las zonas delgadas forman un puente de Wheatstone completo: dos galgas se alargan y dos se acortan cuando se aplica una fuerza en el extremo libre, lo que maximiza la sensibilidad y compensa la temperatura [@hoffmann]. La geometría en paralelogramo hace que la salida dependa de la fuerza aplicada y muy poco de su punto de aplicación (Figura {fig:puente}). La flecha impresa en la celda indica el sentido de carga especificado por el fabricante; en sentido contrario la celda responde con signo opuesto, pero sin garantía de linealidad ({sec:orientacion}).');
  h.Fig('puente', 'dg_puente.png', 'Celda de flexión binocular con las cuatro galgas y su conexión en puente completo hacia el HX711, con la convención de colores de los cables.', 0.95);
  h.P('La salida del puente es proporcional a la tensión de excitación y a la sensibilidad nominal S (en mV/V). Para las celdas de 10 kg usadas, S ≈ 1,0 ± 0,15 mV/V. El HX711 amplifica con ganancia 128 y digitaliza con 24 bits [@hx711]; con una excitación cercana a 4,3 V (valor típico de los módulos comerciales, verificable con un multímetro entre E+ y E−) la salida a fondo de escala es de unos 4,3 mV:');
  h.Eq('res', 'Δm ≈ FS · V_{rango} / (2^{24} · S · V_{exc}) ≈ 4,7 mg por cuenta');
  h.P('donde FS = 10 kg, V_{rango} = 33,6 mV es el rango diferencial del convertidor con ganancia 128 y S · V_{exc} ≈ 4,3 mV es la salida de la celda a fondo de escala. La escala nominal que la aplicación escribe para la celda de empuje (21 898 cuentas por newton, es decir, unas 215 cuentas por gramo fuerza) es coherente con {eq:res}. La resolución efectiva no la fija el número de bits sino el ruido: el HX711 especifica 90 nV rms de ruido de entrada a 80 SPS, equivalentes a unos 0,2 g rms sobre esta celda, y en la práctica se suman vibraciones del entorno, interferencia y deriva térmica. La validación del banco debe registrar el ruido real en reposo.');
  h.H2('Muestreo, filtrado y vibraciones', 'muestreo');
  h.P('A 80 SPS la frecuencia de Nyquist de cada celda es 40 Hz. El HX711 incorpora un filtro digital, pero no garantiza un rechazo completo de componentes por encima de esa frecuencia, de modo que las vibraciones de rotación pueden aparecer replegadas (aliasing) en el espectro del empuje. Un rotor a 6000 rpm gira a 100 Hz y una hélice bipala produce su frecuencia de paso de pala en 200 Hz; ninguna de ellas puede medirse con las celdas. Por esta razón la caracterización de vibraciones requiere acelerómetros muestreados a 1 kHz o más, como el MPU6050 instalado en el cabezal [@mpu], que el firmware lee desde la versión 1.3 ({sec:sensores}).');
  h.P('Las celdas sí capturan la componente media del empuje y del torque, sus variaciones lentas (respuesta a escalones, deriva térmica, fluencia) y las resonancias estructurales de baja frecuencia del bastidor. Los espectros se estiman con el método de Welch [@welch], que promedia periodogramas de segmentos solapados para reducir la varianza. El filtro de red (50 o 60 Hz) y el suavizado de la aplicación actúan solo sobre la visualización y nunca sobre los datos grabados.');
  h.H2('Efectos de instalación y del entorno', 'instalacion-efectos');
  h.B([
    '**Bloqueo de la estela.** Cualquier obstáculo en la estela recibe una fuerza en sentido contrario al empuje y reduce la lectura. Se recomienda que la hélice expulse el aire alejándose de la estructura y que no haya superficies a menos de un diámetro en la estela [@theys].',
    '**Efecto suelo y de pared.** Una superficie cercana al disco aumenta el empuje aparente; el efecto es apreciable cuando la distancia es menor que un diámetro y disminuye rápidamente con ella [@cheeseman]. El disco debe quedar alejado de la mesa, del piso y de paredes.',
    '**Recirculación.** En recintos pequeños el aire impulsado regresa al disco y altera la condición estática. Conviene ensayar en espacios amplios y con tiempos de estabilización iguales entre pruebas.',
    '**Temperatura.** Afecta la [[densidad del aire|def-densidad]], la resistencia del bobinado del motor y el [[offset|cal-conceptos]] de las celdas. Las comparaciones válidas requieren condiciones similares o normalización.',
  ]);
};

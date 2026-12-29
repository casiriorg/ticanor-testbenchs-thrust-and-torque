// Chapters 4 to 6: technical characteristics, general architecture and specific diagrams.
module.exports = (h) => {
  h.H1('Características técnicas', 'caracteristicas');
  h.H2('Especificaciones generales', 'specs');
  h.Tab('specs', 'Especificaciones generales del banco', ['Parámetro', 'Valor'], [
    ['Configuración', 'Eje del motor horizontal, paralelo a un brazo 2020 en voladizo'],
    ['Magnitudes medidas', 'Empuje y torque de reacción (celdas); aceleración (MPU6050); velocidad de rotación (sensor infrarrojo); tensión y corriente de la batería (PM03D)'],
    ['Celdas de carga', '2 celdas de barra de 10 kg, 1,0 ± 0,15 mV/V, salida en puente completo'],
    ['Acondicionamiento', '2 módulos HX711, uno por celda, canal A con ganancia 128'],
    ['Tasa de muestreo', '80 SPS por canal (10 SPS si el pin RATE queda en bajo)'],
    ['Brazo de torque r', '30,5 mm entre el eje del motor y el vástago M4 (valor de diseño CAD)'],
    ['Posiciones de la celda de torque', 'Cara superior o inferior del pivote B; cada una mide un sentido de giro ({sec:orient-torque})'],
    ['Capacidad nominal de empuje', '10 kgf (98 N); sobrecarga segura declarada 10,5 kgf en la aplicación'],
    ['Capacidad nominal de torque', 'Aproximadamente 3,0 N·m (10 kgf × 30,5 mm)'],
    ['Diámetro de hélice', 'Hasta 16 in; 20 in requiere verificar holguras'],
    ['Controlador', 'Arduino Nano, ATmega328P a 16 MHz, conversor USB CH340'],
    ['Placa de interfaz', 'Arduino Nano en zócalos, conectores JST XH de 4 pines, dos salidas de servo para ESC y dos lazos de paro KK254 ({sec:esquematico})'],
    ['Comunicación', 'USB serie a 500 000 baudios, tramas COBS con CRC-16'],
    ['Mando del ESC', 'PWM por hardware (Timer1): ESC1 en D9 y ESC2 opcional en D10, 1000 a 2000 µs a 50 Hz'],
    ['ESC de referencia', 'MAD AMPX 40A (2 a 6S), PWM estándar, sin BEC ni telemetría'],
    ['Paro físico', 'Hongo de 22 mm con dos contactos NC, uno en serie con la señal de cada ESC ({sec:paro-fisico})'],
    ['Alimentación del motor', 'Batería LiPo de hasta 6S (límite del PM03D), con corte físico y fusible'],
    ['Material de piezas impresas', 'ASA (acrilonitrilo estireno acrilato)'],
    ['Software de PC', 'Ticanor Testbench v1.3.5 (Tauri 2, Rust, React) para Windows; compatible con Linux'],
    ['Análisis fuera de línea', 'Paquete de Python *thrustbench_analysis* y cuadernos Jupyter'],
  ], [3000, 6360]);
  h.H2('Cadena de medición y resolución', 'cadena-medicion');
  h.P('La Tabla {tab:medicion} resume las propiedades de la cadena de medición. Los valores de ruido real, no linealidad e histéresis del conjunto montado deben confirmarse en la validación del hardware y registrarse junto con la calibración ({sec:cal-criterios}). El fondo de escala (FS) es la capacidad nominal de la celda.');
  h.Tab('medicion', 'Propiedades de la cadena de medición', ['Propiedad', 'Empuje', 'Torque', 'Observación'], [
    ['Fondo de escala nominal', '98,1 N (10 kgf)', '2,99 N·m', 'Torque = F_{celda} × 30,5 mm'],
    ['Resolución del convertidor', '≈ 4,7 mgf/cuenta', '≈ 1,4 µN·m/cuenta', 'Excitación de 4,3 V, S = 1 mV/V ({sec:galgas})'],
    ['Ruido del HX711 a 80 SPS', '≈ 0,2 gf rms', '≈ 0,06 mN·m rms', 'Hoja de datos; el ruido mecánico suele dominar'],
    ['Repetibilidad de catálogo', '0,03 % FS (3 gf)', '0,03 % FS', 'Familia de celdas de barra'],
    ['Deriva térmica de cero', '0,05 % FS/°C (5 gf/°C)', 'ídem', 'Mitigación: calentamiento y tara antes de cada ensayo ({sec:deriva})'],
    ['Deriva térmica de sensibilidad', '0,01 % FS/°C', 'ídem', 'Despreciable para variaciones pequeñas'],
    ['Ancho de banda útil', '< 40 Hz', '< 40 Hz', 'Nyquist a 80 SPS ({sec:muestreo})'],
    ['Sobrecarga segura / última', '150 % / 200 % FS', 'ídem', 'Valores de catálogo de la familia de celdas'],
  ], [2500, 1900, 1900, 3060]);
  h.H2('Actuación del motor', 'actuacion');
  h.Tab('actuacion', 'Valores por defecto de actuación y seguridad del firmware', ['Parámetro', 'Valor por defecto', 'Rango o nota'], [
    ['Pulso a 0 % / 100 %', '1000 µs / 2000 µs', '500 a 2500 µs, separación mínima de 100 µs'],
    ['Frecuencia de pulso', '50 Hz', '50 a 490 Hz'],
    ['Resolución del pulso', '0,5 µs', 'Timer1 con preescalador 8 a 16 MHz'],
    ['Techo de acelerador', '60 %', 'Se eleva de forma escalonada en firmware y aplicación ({sec:reglas})'],
    ['Límite de subida', '50 %/s', 'Las reducciones nunca se retrasan'],
    ['Watchdog', '300 ms', 'Sin tramas válidas del PC: salida a cero y estado de falla segura ({sec:estados})'],
    ['Salida al desarmar', 'Pulso mínimo', 'Alternativa: sin señal'],
    ['Corte por sobrecorriente', '35 A durante 100 ms', 'Paro enclavado con causa «sobrecorriente»; 0 lo desactiva ({sec:capas})'],
    ['Corte por tensión mínima', 'Desactivado', 'Sugerido: 3,3 V por celda, filtrado de 1 s'],
    ['Zumbador', 'No cableado', 'Pin D12 en la próxima versión de la placa ({sec:pcb})'],
    ['Pin RATE del HX711', '255 (no cableado)', 'Si se cablea (D8), la tasa 10/80 SPS se elige desde la aplicación'],
  ], [2700, 2300, 4360]);
  h.H2('Software', 'software');
  h.P('La aplicación de escritorio se distribuye como instalador para Windows (MSI y NSIS) y se compila en Linux. El núcleo *tb-core* en Rust no depende de la interfaz y puede ejecutarse sin hardware mediante un simulador interno. La versión 0.1 del firmware ocupaba unos 9 kB de memoria de programa (28 %) y 474 bytes de RAM (23 %) del ATmega328P [@atmega]; los controladores de la versión 1.3 (bus I2C, velocidad y cortes eléctricos) consumen parte de ese margen, y el uso real se informa al compilar ({sec:sensores}).');
  h.H2('Limitaciones conocidas', 'limitaciones');
  h.B([
    'El ancho de banda de las celdas (inferior a 40 Hz) no permite medir vibraciones de rotación; se requiere el acelerómetro ({sec:muestreo}).',
    'El PM03D limita la batería a 6S y se alimenta de ella: con la batería desconectada no hay medición eléctrica ni corte por sobrecorriente ({sec:pm03d}).',
    'El vástago de torque actúa por contacto: cada posición de la celda de torque mide un solo sentido de giro, y medir el sentido contrario exige cambiar la celda de cara y recalibrar ({sec:orient-torque}).',
    'Las piezas de ASA presentan fluencia y pérdida de rigidez con la temperatura; su sustitución progresiva por aluminio está prevista ({sec:futuro}).',
    'La fricción de los rodamientos del pivote introduce histéresis y una zona muerta en el torque a valores bajos; su cuantificación está pendiente ({sec:futuro}).',
    'Con la placa de interfaz actual el firmware no detecta el paro físico: la aplicación sigue mostrando la salida como armada hasta que se pulsa «PARO» y se desarma ({sec:paro-fisico}).',
    'La interfaz solo ofrece búsqueda automática de la placa; la selección manual de puerto existe en el núcleo pero no tiene pantalla.',
  ]);

  h.H1('Arquitectura general', 'arquitectura');
  h.H2('Vista de sistema', 'vista-sistema');
  h.P('El sistema se organiza en cuatro subsistemas: mecánico, sensado, adquisición y actuación, y software de PC con su almacenamiento y análisis (Figura {fig:arquitectura}). La placa de adquisición transmite cuentas crudas y conserva la calibración en su EEPROM; el PC convierte, supervisa, registra, analiza y envía comandos.');
  h.Fig('arquitectura', 'dg_arquitectura.png', 'Arquitectura general del banco con sus subsistemas y flujos de señal, potencia y datos.', 0.82, 340);
  h.H2('Subsistema mecánico', 'mecanico');
  h.P('El cabezal de medición se compone de cuatro piezas impresas en ASA negro, identificadas con letras en el modelo CAD [@onshape], dos celdas de carga, un eje con dos rodamientos y un vástago de transmisión (Figura {fig:head-iso} y Tabla {tab:piezas}). En el montaje físico el vástago es un tornillo M4. En los renders, la pieza C se muestra en gris solo para distinguirla.');
  h.Fig('head-iso', 'cad_head_iso.png', 'Cabezal de medición ensamblado sobre el extremo del brazo 2020, con la celda de torque en la posición superior, motor y MPU6050.', 0.9);
  h.Tab('piezas', 'Componentes del cabezal de medición', ['Pieza', 'Dimensiones (mm)', 'Función'], [
    ['A. Arm Coupler', '28 × 49,6 × 45', 'Camisa sobre el extremo del perfil 2020; fija el extremo fijo de la celda de empuje con 2 tornillos M4.'],
    ['Celda de empuje', '12,7 × 12,7 × 75', 'Celda de barra de 10 kg perpendicular al brazo; se flexiona con el empuje.'],
    ['B. Pivot', '46 × 70,8 × 29,8', 'Unida al extremo libre de la celda de empuje; aloja los dos rodamientos y fija el extremo fijo de la celda de torque en su cara superior o inferior.'],
    ['Rodamientos', '3,175 × 6,35 × 2,78', 'Dos rodamientos de 1/8 × 1/4 × 7/64 in (R144 o equivalente) que permiten el giro libre del eje.'],
    ['Eje', 'Ø 3,175 × 24,6', 'Eje de acero de 1/8 in, coaxial con el motor; une el pivote con el acople.'],
    ['C. Motor-Transmission Coupler', '12,2 × 85,5 × 30', 'Marco en C fijado al eje con prisionero M2; recibe el adaptador del motor y el vástago de torque.'],
    ['Vástago M4', 'Ø 4 × ≈ 35 útil', 'Transmite la fuerza tangencial del par de reacción a la celda de torque, a 30,5 mm del eje.'],
    ['Celda de torque', '12,7 × 12,7 × 75', 'Celda de barra de 10 kg montada en el pivote; su extremo libre queda junto al vástago.'],
    ['D. Rig', '50 × 85,5 × 7', 'Adaptador del motor con alojamiento central de Ø 44 mm y ranuras en X para patrones de montaje.'],
  ], [2500, 1900, 4960]);
  h.P('El eje del motor queda desplazado 23,5 mm lateralmente respecto al eje del perfil y a la misma altura. El vástago queda al otro lado del eje del motor, en el lado opuesto al brazo. El modelo CAD representa la celda de torque en la cara inferior del pivote; el montaje de referencia la usa en la cara superior. Ambas posiciones son válidas y miden sentidos de giro opuestos ({sec:orient-torque}). Las celdas del CAD corresponden al modelo de 75 mm; algunas celdas de 10 kg miden 80 mm y usan tornillos M5, por lo que la longitud y la rosca de las celdas adquiridas deben verificarse antes de imprimir.');
  h.P('El bastidor (Figura {fig:foto-general}) está formado por una base en cruz de perfil 2020 apoyada sobre la mesa, una columna vertical, una riostra diagonal y el brazo horizontal que sostiene el cabezal. La electrónica (Arduino Nano y módulos HX711) se fija sobre el bastidor con sujetacables impresos, fuera del conjunto que se mueve con las celdas.');
  h.H2('Trayectoria de cargas', 'trayectoria');
  h.P('El diseño separa las dos magnitudes mediante dos trayectorias de carga distintas. El empuje T, alineado con el eje del motor, se transmite del motor al adaptador D, al acople C, al eje, a los rodamientos y al pivote B, que está unido al extremo libre de la celda de empuje; el otro extremo de esa celda está fijo al brazo mediante la pieza A (Figura {fig:loadpath-top}). La celda de empuje trabaja a flexión pura en su dirección sensible.');
  h.Fig('loadpath-top', 'cad_loadpath_top.png', 'Trayectoria del empuje (vista superior): la fuerza del motor llega al extremo libre de la celda de empuje a través del pivote.', 0.85);
  h.P('El par de reacción Q del estator intenta hacer girar el conjunto C, D y motor alrededor del eje, que gira libremente sobre los rodamientos. El vástago M4, roscado en un inserto del acople C a r = 30,5 mm del eje, apoya sobre el extremo libre de la celda de torque y transforma el par en una fuerza tangencial F = Q / r (Figura {fig:loadpath-end}). La distancia r es el **brazo de torque** y define la escala del canal de torque. Como la celda de torque está montada en el propio pivote, el empuje no la carga, y como el eje gira libremente, el torque no se transmite por los rodamientos: ambas mediciones quedan desacopladas, salvo por la fricción de los rodamientos y por el momento que la celda de empuje recibe como reacción interna, que la geometría binocular rechaza en gran medida.', { anchor: 'def-brazo', title: 'Brazo de torque' });
  h.Fig('loadpath-end', 'cad_loadpath_end.png', 'Trayectoria del torque en vista frontal, con el acople y el pivote transparentes y la celda en la posición superior: el vástago M4 a 30,5 mm del eje convierte el par Q en la fuerza F sobre la celda.', 0.85);
  h.Warn('Implicación de diseño', 'El brazo r interviene directamente en la escala del canal de torque. Si se modifica el acople C o la posición del vástago, el valor de r debe medirse de nuevo y el canal de torque calibrarse otra vez {ver:cal-torque}.');
  h.H2('Subsistema electrónico', 'electronico');
  h.P('Cada celda se conecta a su propio HX711, porque un módulo solo dispone de un canal A con ganancia 128 y su canal B tiene ganancia fija de 32, insuficiente para estas celdas. Los módulos se conectan a una placa de interfaz que aloja el Arduino Nano, los conectores de todos los sensores, las salidas de los ESC con sus resistencias y los lazos del paro físico. El Nano, alimentado por USB, entrega 5 V a los HX711, al MPU6050 y al sensor infrarrojo, y genera la señal PWM de los ESC por hardware. El MPU6050, fijado detrás del motor sobre el adaptador D, y el módulo de potencia PM03D comparten el bus I2C. La batería alimenta el ESC a través del corte físico, del fusible y del PM03D; el ESC comparte con la placa solo la tierra de señal. El cableado completo se describe en {sec:conexiones}, el esquemático en {sec:esquematico} y el módulo de potencia en {sec:pm03d}.');
  h.H2('Subsistema de software', 'subsistema-sw');
  h.P('El software tiene tres niveles: el firmware ThrustBench en la placa ({sec:firmware}), la aplicación Ticanor Testbench en el PC, con núcleo en Rust, capa Tauri e interfaz en React [@tauri] ({sec:nucleo} y {sec:interfaz}), y el paquete de análisis en Python ({sec:python}). El firmware es dueño de la seguridad del actuador y de la calibración; el núcleo orquesta la sesión, la supervisión, la grabación y el análisis; la interfaz solo presenta datos y envía comandos a través de una única puerta de acceso al núcleo.');

  h.H1('Arquitecturas y diagramas específicos', 'diagramas');
  h.H2('Diagrama de conexiones eléctricas', 'conexiones');
  h.P('La Figura {fig:conexiones} muestra el cableado completo y la Tabla {tab:pines} la asignación de pines del Arduino Nano, definida en *firmware/ThrustBench/src/config/BoardPins.h*. Cambiar un pin exige editar ese archivo y recompilar; el resto de la configuración se modifica desde la aplicación. En el montaje de referencia el HX711 de empuje tiene DT en D5 y SCK en D4; las versiones anteriores de la documentación indicaban el orden inverso.');
  h.Fig('conexiones', 'dg_conexiones.png', 'Diagrama de conexiones eléctricas: celdas, HX711, Arduino Nano, salidas de ESC con el paro físico, cadena de potencia con el PM03D, bus I2C y sensor infrarrojo. Los nombres J1 a J10 corresponden al esquemático de la Figura {fig:esquematico}.', 1.0, 500);
  h.Tab('pines', 'Asignación de pines del Arduino Nano', ['Pin', 'Señal', 'Estado'], [
    ['D5 / D4', 'HX711 #1 (empuje): DT / SCK, conector J1', 'En uso'],
    ['D6 / D7', 'HX711 #2 (torque): DT / SCK, conector J4', 'En uso'],
    ['D9', 'Señal del ESC1 (Timer1, OC1A), por R1 y el contacto NC 1 hacia J8; obligatorio por ser salida de hardware', 'En uso'],
    ['D10', 'Señal del ESC2 (Timer1, OC1B), por R3 y el contacto NC 2 hacia J10', 'Opcional'],
    ['D2', 'Sensor infrarrojo de RPM, salida digital (interrupción INT0), J9', 'En uso'],
    ['A3', 'Sensor infrarrojo de RPM, salida analógica (diagnóstico), J9', 'En uso'],
    ['A4 / A5', 'I2C (SDA / SCL): MPU6050 en J5 y J6, PM03D en J7', 'En uso'],
    ['5V', 'Alimentación de HX711, MPU6050 y sensor infrarrojo (desde USB)', 'En uso'],
    ['GND', 'Tierra común con el ESC, el PM03D y los módulos', 'En uso'],
    ['D3', 'Línea de sensado del paro físico (INT1)', 'Reservado ({sec:pcb})'],
    ['D12', 'Zumbador', 'Reservado ({sec:pcb})'],
    ['D8', 'Pin RATE del HX711, si el módulo lo expone', 'Reservado'],
    ['A0 / A1', 'Libres: la tensión y la corriente llegan por I2C desde el PM03D', 'Libre'],
  ], [1500, 5860, 2000]);
  h.P('Cada celda se conecta a su HX711 con la convención rojo a E+, negro a E−, verde a A+ y blanco a A−; la entrada B del módulo queda libre. Si una lectura crece en sentido contrario al esperado no se modifica el cableado: la calibración detecta el signo o se marca el canal como «Invertida» en la vista «Dispositivo». El ESC AMPX 40A no tiene BEC, por lo que el Nano se alimenta exclusivamente por USB; en cualquier ESC con BEC el conductor rojo de su cable de señal no debe conectarse al Nano mientras el USB esté conectado [@ampx].');
  h.H2('Esquemático de la placa de interfaz', 'esquematico');
  h.P('La placa de interfaz concentra las conexiones del banco (Figura {fig:esquematico}). En el montaje de referencia es una placa perforada de tiras; el mismo circuito es la base de la placa de circuito impreso en preparación ({sec:pcb}). La Tabla {tab:conectores} resume sus conectores; todos los JST XH llevan GND en el pin 1, de modo que un cable conectado al revés no invierte la alimentación con una señal.');
  h.Fig('esquematico', 'dg_esquematico_rot.png', 'Esquemático de la placa de interfaz, girado para ocupar la página: Arduino Nano, conectores de las celdas con su desacople, buses I2C, sensor infrarrojo y salidas de los ESC con los lazos del paro físico. La versión horizontal está en *docs/images/dg_esquematico.png*.', 1.0, 790);
  h.Tab('conectores', 'Conectores de la placa de interfaz', ['Ref.', 'Tipo', 'Pines', 'Uso'], [
    ['J1', 'JST XH, 4 pines', 'GND, DT1, SCK1, +5V', 'HX711 de empuje'],
    ['J4', 'JST XH, 4 pines', 'GND, DT2, SCK2, +5V', 'HX711 de torque'],
    ['J5, J6', 'JST XH, 4 pines', 'GND, +5V, SCL, SDA', 'MPU6050 del motor (0x68) y de la base (0x69, opcional)'],
    ['J7', 'JST XH, 4 pines', 'GND, sin conectar, SCL, SDA', 'PM03D; el pin 2 queda libre para que los 5,2 V del módulo nunca lleguen a la placa'],
    ['J9', 'JST XH, 4 pines', 'GND, +5V, IR_D0, IR_A0', 'Sensor infrarrojo de RPM'],
    ['J8, J10', 'Tira de pines de 3, tipo servo', 'GND, sin conectar, señal', 'ESC1 y ESC2'],
    ['JP1, JP2', 'Molex KK254, 2 pines', 'Entrada y salida del contacto NC', 'Lazos del paro físico de ESC1 y ESC2'],
  ], [1100, 2200, 2800, 3260]);
  h.B([
    '**Salidas de los ESC.** Cada señal pasa del pin del Nano por una resistencia de 220 Ω en serie (R1, R3), que limita la corriente ante un corto en el cable, luego por un contacto NC del paro físico, y llega al conector del ESC con una resistencia de 10 kΩ a GND (R2, R4). Esa resistencia mantiene la línea en bajo si el Nano se reinicia, se desconecta o se pulsa el paro.',
    '**Desacople.** Un condensador cerámico de 100 nF y uno electrolítico de 10 µF en paralelo entre 5 V y GND junto a cada conector de HX711 (C1 a C4). Nunca van en serie con la alimentación.',
    '**Arduino Nano en zócalos.** Se monta sobre tiras hembra para poder reemplazarlo. En una placa de tiras deben cortarse las pistas entre las dos filas del Nano.',
  ]);
  h.H2('Módulo de potencia PM03D', 'pm03d');
  h.P('El PM03D de Holybro se instala en la línea de potencia entre el fusible y el ESC y mide la tensión y la corriente de la batería con un monitor digital de la familia INA22x de Texas Instruments, que entrega por I2C [@pm03d, holybrodpm, ina226]. Su tensión máxima de entrada es de 6S, lo que fija el límite de batería del banco mientras se use este módulo. El firmware lo lee en el mismo bus que el MPU6050 y transmite la tensión y la corriente como canales con el mismo modelo de offset y escala de las celdas ({sec:cal-conceptos}).');
  h.B([
    '**Conexión de potencia.** El ESC se suelda a las almohadillas del PM03D, no a sus salidas XT30, pensadas para cargas pequeñas.',
    '**Cable de señal.** Se usa el cable CLIK-Mate de 6 pines del módulo, cortado en el extremo libre, con solo SCL (pin 3), SDA (pin 4) y GND (pines 5 y 6) hacia J7. Los pines 1 y 2 (5,2 V) nunca se conectan: alimentarían el bus de 5 V del Nano en contra del USB. El orden de pines proviene del manual del módulo y se confirma con un multímetro: con la batería conectada, los pines 1 y 2 marcan unos 5,2 V respecto a los pines 5 y 6.',
    '**Sin batería no responde.** El monitor del PM03D se alimenta de la batería. Con ella desconectada, la aplicación lo muestra como ausente sin afectar los demás canales; si deja de responder con la salida armada, el firmware enclava un paro de emergencia ({sec:capas}).',
    '**Identificación.** El firmware busca el monitor en las direcciones 0x40 a 0x4F e identifica el modelo por sus registros de fabricante y de dispositivo, de modo que funciona con la variante INA226 y con la INA228.',
  ]);
  h.H2('Flujo completo de datos', 'flujo');
  h.P('La Figura {fig:flujo}, panel a, sigue una muestra desde el HX711 hasta el archivo y la pantalla. El firmware no espera nunca: cuando el HX711 indica dato listo, el sensor lo lee sin bloqueo y lo encola en una trama. En el PC, un hilo de sesión decodifica las tramas, reconstruye el tiempo continuo a partir del contador de microsegundos de la placa (que se reinicia cada 71,6 minutos) y aplica la calibración, (raw − offset) / scale ({eq:cal}). El ciclo del banco, a 50 Hz, aplica las reglas de seguridad, alimenta la grabación y publica las muestras hacia la interfaz, que las almacena en un búfer fuera del estado de React para no penalizar el dibujo.');
  h.Fig('flujo', 'dg_flujo_firmware.png', 'Flujo de datos y firmware: a) recorrido de una muestra desde el HX711 hasta la grabación y las gráficas; b) inicialización y bucle principal del firmware, sin esperas.', 0.95, 420);
  h.P('El grabador escribe en su propio hilo sobre un archivo temporal *data.csv.partial* que se renombra a *data.csv* al finalizar. Si el disco es lento, se descartan filas y se contabilizan en lugar de retrasar el resto del sistema. Si la aplicación se cierra inesperadamente, la siguiente vez que se abre la biblioteca de grabaciones el archivo parcial se recupera, se descarta una última fila incompleta y la grabación queda marcada como recuperada.');
  h.H2('Firmware: estructura y bucle principal', 'firmware');
  h.P('El firmware está escrito en C++ para Arduino sin bibliotecas externas. El archivo *ThrustBench.ino* solo invoca *DeviceApp::setup()* y *DeviceApp::loop()*; la lógica se distribuye en módulos (Tabla {tab:firmware}). La Figura {fig:flujo}, panel b, muestra el bucle principal.');
  h.Tab('firmware', 'Módulos del firmware', ['Carpeta', 'Responsabilidad'], [
    ['*config/*', 'Valores por defecto (*Defaults.h*), mapa de pines (*BoardPins.h*) y configuración persistente en EEPROM con número mágico, versión y CRC.'],
    ['*hal/*', 'Controladores de hardware: HX711 no bloqueante con acceso directo a registros y PWM por Timer1.'],
    ['*sensors/*', 'Interfaz *Sensor* con el método *poll()* e implementación *LoadCellSensor*.'],
    ['*actuators/*', '*ThrottleController*: máquina de estados de seguridad, techo, límite de subida y watchdog.'],
    ['*protocol/*', 'COBS, CRC-16, lector y escritor de tramas e identificadores de mensajes.'],
    ['*app/*', '*CommandHandler* (comandos del PC) y *DeviceApp* (composición y bucle principal).'],
  ], [1800, 7560]);
  h.H2('Máquina de estados de seguridad', 'estados');
  h.P('El controlador del acelerador implementa cuatro estados (Figura {fig:estados}). La placa arranca siempre desarmada; como abrir el puerto serie reinicia el Nano, toda reconexión vuelve a ese estado. Armar exige un valor mágico y solo se acepta desde el estado desarmado. El paro de emergencia lleva la salida a cero inmediatamente y queda enclavado hasta un comando explícito de liberación; desarmar no lo libera. Si la placa deja de recibir tramas válidas durante 300 ms estando armada (watchdog), lleva la salida a cero y entra en falla segura, de la que solo se sale desarmando. Los cambios de configuración y las escrituras en EEPROM se rechazan mientras la salida está armada.');
  h.Fig('estados', 'dg_estados.png', 'Máquina de estados de seguridad del actuador en el firmware.', 0.7, 300);
  h.H2('Protocolo de comunicación', 'protocolo');
  h.P('La comunicación usa tramas binarias delimitadas con codificación COBS [@cobs], que elimina todos los bytes cero del contenido para usar 0x00 como delimitador, y una suma de verificación CRC-16/CCITT-FALSE calculada sobre el tipo, la secuencia y el contenido de cada trama. Un receptor que se conecta a mitad de flujo se resincroniza en el siguiente 0x00. El cuerpo de una trama no supera 48 bytes para que quepa completa en el búfer de transmisión de 63 bytes del Nano. La Tabla {tab:mensajes} resume los mensajes.');
  h.Tab('mensajes', 'Mensajes del protocolo versión 1', ['Sentido', 'Mensaje', 'Contenido o efecto'], [
    ['Placa a PC', 'Info (0x81)', 'Versión de protocolo y firmware, identificador único, número de canales y capacidades.'],
    ['Placa a PC', 'Channel (0x82)', 'Descriptor de canal: tipo de sensor, unidad, ganancia, offset, escala, fecha de calibración y nombre.'],
    ['Placa a PC', 'Data (0x83)', 'Marca de tiempo en µs y pares canal y valor crudo; se descarta si el búfer está lleno.'],
    ['Placa a PC', 'Status (0x86)', 'Cada 100 ms: estado del actuador, acelerador de cada salida, pulso, tramas descartadas, errores de CRC, tiempo máximo de bucle, causa del último paro de emergencia y presencia del PM03D.'],
    ['Placa a PC', 'Ack / Nack / Param', 'Confirmación, rechazo con código de error y valor de parámetro.'],
    ['PC a placa', 'GetInfo, GetChannel, SetStream', 'Descubrimiento de la placa y activación del flujo de datos.'],
    ['PC a placa', 'GetParam, SetParam, SaveConfig, LoadDefaults', 'Lectura y escritura de parámetros, guardado en EEPROM y valores de fábrica.'],
    ['PC a placa', 'Heartbeat, Arm, Disarm, SetThrottle', 'Latido para el watchdog, armado con valor mágico, desarme y consigna de acelerador (0 a 10 000) para una o dos salidas.'],
    ['PC a placa', 'EStop, ClearEStop', 'Paro de emergencia enclavado y su liberación con valor mágico.'],
  ], [1500, 3000, 4860]);
  h.P('Con dos canales a 80 SPS el flujo de datos ocupa menos del 6 % de la capacidad del enlace de 500 kBd, lo que deja espacio para acelerómetros a tasas mayores. Los tipos de sensor están codificados (por ejemplo, 0x01 empuje, 0x02 torque, 0x10 a 0x12 aceleración, 0x20 tensión, 0x21 corriente, 0x30 velocidad) y el PC los traduce a nombres y unidades con el catálogo *sensor_catalog* de *defaults.json*. Si un cambio de la versión 1.3 altera el formato de un mensaje, el número de protocolo se incrementa en el firmware y en la aplicación a la vez, y una aplicación que encuentra un protocolo distinto lo informa en lugar de conectarse.');
  h.H2('Núcleo de la aplicación', 'nucleo');
  h.P('El núcleo *tb-core* está organizado en capas donde las inferiores nunca dependen de las superiores (Figura {fig:capas}). *services::bench* es el único punto de entrada que usa la interfaz: ejecuta un ciclo a 50 Hz que busca y conecta la placa, procesa muestras, aplica el supervisor de seguridad, alimenta el grabador, reproduce perfiles de acelerador y publica eventos. El paro de emergencia usa un canal dedicado que no espera por ninguna cola ni bloqueo. Las formas de mandar el ESC se abstraen con la interfaz *ThrottleDriver*, que tiene dos implementaciones: PWM desde la placa, con una o dos salidas, y modo manual, en el que la aplicación solo mide y graba. El modo por controladora de vuelo de las versiones anteriores se retiró en la versión 1.3.');
  h.Fig('capas', 'dg_capas.png', 'Organización en capas del núcleo *tb-core*, la capa Tauri y la interfaz.', 0.85);
  h.H2('Interfaz de usuario', 'interfaz');
  h.P('La interfaz tiene cuatro vistas: «Monitor», «Grabaciones», «Dispositivo» y «Ajustes». La barra superior muestra siempre el estado de conexión, el modo de acelerador, el estado del actuador y el botón «PARO», que nunca se deshabilita, no pide confirmación y queda por encima de cualquier diálogo; la barra espaciadora tiene el mismo efecto (Ctrl+Espacio mientras se escribe en un campo). La interfaz está disponible en inglés y español, con tema claro (por defecto) u oscuro. La vista «Monitor» incluye además el panel «Perfil de prueba» ({sec:perfiles}), en cada tarjeta de celda la función «Verificar punto» ({sec:verif-rapida}) y, para cada celda de carga y cada eje del acelerómetro, su espectro en vivo (línea o mapa de calor tiempo-frecuencia), sin necesidad de grabar. La Figura {fig:ui-real} muestra la aplicación conectada a la placa real en modo manual.');
  h.Fig('ui-real', 'ui_monitor_real.png', 'Vista «Monitor» conectada a la placa real en modo manual, con las celdas en valores nominales.', 0.6);
  h.P('Al conectar por primera vez se elige el **modo de acelerador**: «Placa de adquisición (PWM)», en el que la aplicación genera la señal de los ESC con el mismo reloj de las mediciones, o «Manual», en el que el ESC se maneja con otro equipo y la aplicación solo mide y graba (Figura {fig:ui-dialogs}, izquierda). Armar siempre pasa por un diálogo cuya casilla de confirmación empieza desmarcada y que muestra los límites activos, las advertencias de tara o calibración y la regla del paro físico (Figura {fig:ui-dialogs}, derecha).', { anchor: 'def-modo', title: 'Modo de acelerador' });
  h.Fig('ui-dialogs', 'ui_dialogs.png', 'Diálogos de seguridad: selección del modo de acelerador (izquierda) y armado con límites activos y advertencia de celdas sin calibrar (derecha).', 1.0);
  h.P('La vista «Dispositivo» (Figura {fig:ui-device}) muestra la versión de firmware, la configuración de cada canal (activo, ganancia, invertido, offset, escala y estado de calibración), el asistente de calibración con la medición de la diafonía ({sec:cal-empuje}, {sec:cal-torque} y {sec:diafonia}), la última verificación de un punto de cada celda, los parámetros de salida y seguridad almacenados en la placa (incluidos los cortes por corriente y tensión) y la calibración de ESC guiada ({sec:cal-esc}). La vista «Ajustes» agrupa idioma, tema, carpeta de grabaciones, unidades, [[gravedad local|gravedad]], límites de seguridad de la aplicación, formato CSV y geometría de calibración.');
  h.Fig('ui-device', 'ui_device.png', 'Vista «Dispositivo»: celdas de carga, calibración y parámetros de salida y seguridad.', 0.8);
  h.H2('Formato de las grabaciones', 'formato');
  h.P('Cada grabación se guarda en una carpeta propia dentro de *Documentos/ThrustBench* (configurable), con nombre formado por fecha, hora, motor y hélice. La Tabla {tab:archivos} describe su contenido.');
  h.Tab('archivos', 'Archivos de una grabación', ['Archivo', 'Contenido'], [
    ['*data.csv*', 'Una fila por muestra: *time_iso* (fecha y hora con zona horaria), *t_s* (tiempo desde el inicio), una columna por canal (empuje y torque, tensión, corriente, velocidad, aceleraciones y el acelerador de cada salida cuando lo comanda la aplicación) y, si está activado, las cuentas crudas de cada canal. Los nombres de columna pueden usar el nombre del canal o su identificador (*ch1*, *ch2*).'],
    ['*session.json*', 'Identificador, inicio, duración, estado (completa o recuperada), número de filas, descriptores de canal con la calibración vigente, coeficientes de diafonía y si se aplicó su corrección, modo de acelerador, gravedad usada, versión de la aplicación, el perfil ejecutado completo y los eventos (taras, verificaciones de un punto, paros con su causa, alarmas, inicio de cada segmento y ventanas de medición).'],
    ['*setup.json*', 'Montaje del ensayo: motor (marca, modelo, KV, estator, polos, masa, tipo, estado), hélice (marca, modelo, diámetro, paso, palas, material, sentido), ESC, batería y condiciones (operador, temperatura, altitud, notas).'],
  ], [1800, 7560]);
  h.H2('Estructura del repositorio y cambios hasta la versión 1.3.5', 'repositorio');
  h.P('El repositorio [@repo] se organiza en *firmware/* (firmware y su compilación para PC usada en pruebas), *app/* (núcleo, capa Tauri e interfaz), *analysis/* (paquete y cuadernos de Python), *hardware/* (modelo CAD y piezas imprimibles) y *docs/* (protocolo, arquitectura, seguridad, calibración, hardware, listado de elementos, ensamblaje, gestión de cables, este manual, especificaciones pendientes y registro de cambios). La Tabla {tab:cambios} resume los cambios desde la base inicial; el detalle de cada uno está en *docs/changelog/*.');
  h.Tab('cambios', 'Cambios hasta la versión 1.3.5 (docs/changelog)', ['Versión', 'Cambio', 'Descripción'], [
    ['0.1.0', 'Vista «Monitor» y límites', 'Renombre de la vista en vivo; líneas de referencia del límite de seguridad y del máximo de la celda en lecturas y gráficas.'],
    ['0.1.0', 'Exportación y espectrograma', 'Gráficas en PNG, JPEG y BMP; mapa de calor tiempo frecuencia; informe PDF y CSV por grabación; CSV de varias grabaciones.'],
    ['0.1.0', 'Publicación', 'Nombre Ticanor Testbench, licencia MIT, auditoría de licencias de terceros, instaladores de Windows e integración continua.'],
    ['0.1.1', 'Tema y calibración', 'Tema claro por defecto; el borrador de calibración sobrevive a cambios de pestaña y a la suspensión del equipo; entrada decimal con teclados no estadounidenses; lectura «actual en la placa» en la calibración.'],
    ['0.1.1', 'Informes', 'Leyenda flotante siempre activa en las gráficas; imágenes de las gráficas y datos de ESC y batería en el informe PDF.'],
    ['1.3', 'Sensores', 'Lectura del PM03D (tensión y corriente), del MPU6050 y del sensor infrarrojo de RPM; nuevo mapa de pines con el empuje en D5 y D4.'],
    ['1.3', 'Seguridad', 'Cortes por sobrecorriente, tensión mínima y pérdida del módulo de potencia en el firmware; entrada de sensado del paro físico preparada; zumbador; regla del paro físico en la interfaz.'],
    ['1.3', 'Actuación', 'Segunda salida de ESC en D10; perfiles de prueba con transiciones suavizadas, pausas y rampas, con editor y panel en «Monitor»; se retira el modo por controladora de vuelo.'],
    ['1.3', 'Calibración y datos', 'Verificación de un punto; medición y corrección opcional de la diafonía; exportación e importación con el formato de columnas de Tyto Robotics.'],
    ['1.3', 'Documentación', 'Esquemático, listado de elementos, gestión de cables, jaula, lista de validación y este manual en la versión 1.3.'],
    ['1.3.1', 'Interfaz', 'Capacidad de celda como valor numérico en vez de una lista fija de perfiles; espectro en vivo automático de cada celda y eje del acelerómetro en «Monitor»; mapa de calor tiempo-frecuencia calculado en una sola consulta; nombres de canal traducidos; corrección del cierre de la ventana en Windows.'],
    ['1.3.2', 'Interfaz y calibración', 'Se retira «Usar simulador»; la corriente del PM03D ya no se calibra en campo y una lectura negativa se recorta a cero; primera versión de la calibración de ESC guiada en «Dispositivo»; guardado en la EEPROM visible junto a la tabla de celdas de carga.'],
    ['1.3.3', 'Corrección de tensión y corriente', 'Corregida una identificación errónea del INA228 como INA226 que daba una escala equivocada; la escala nominal del canal se calcula ahora a partir del chip real detectado; se retira el recorte de una corriente negativa a cero.'],
    ['1.3.3', 'Tara de corriente', 'El canal de corriente puede tararse igual que los de empuje y torque, para excluir el consumo de otro equipo que comparta la alimentación.'],
    ['1.3.4', 'Acelerómetro GY-91', 'El GY-91 (MPU9250 o MPU9255) se admite como alternativa intercambiable al MPU6050 en cualquiera de los dos conectores, identificado automáticamente por el firmware; es la única forma de superar el techo de ancho de banda de aproximadamente 260 Hz del MPU6050. Su magnetómetro no se usa.'],
    ['1.3.4', 'Espectro en vivo', 'El panel lateral de espectro muestra la frecuencia bajo el cursor al pasar el mouse por la gráfica; nueva paleta de color alternativa para el mapa de calor tiempo-frecuencia.'],
    ['1.3.4', 'Vista «Grabaciones»', 'La casilla de cada grabación queda centrada verticalmente en su tarjeta; una miniatura del perfil de prueba ejecutado aparece junto al título cuando lo hubo; los botones de reproducir y reiniciar pasan a íconos junto al tiempo de reproducción; los botones de exportación muestran íconos.'],
    ['1.3.4', 'Interfaz', 'Nuevo ícono e imagen de marca de la aplicación; el indicador de armado/desarmado se desplaza junto al botón «PARO»; crédito «Hecho por casiri.org» en «Ajustes».'],
    ['1.3.5', 'Acelerador y perfiles', 'El botón de armado se desplaza junto al título del panel; el botón de reinicio del acelerador pasa a ícono con advertencia y tooltip; «Perfil de prueba» se separa en su propio subpanel con el botón de ejecutar junto al título; la calibración de ESC siempre alcanza el 100 % real y se integra en la sección «Calibración»; el editor de perfiles gana colores e íconos por tipo de segmento y arrastrar para reordenar.'],
    ['1.3.5', 'Indicador de batería', 'La tarjeta de tensión estima el porcentaje de carga restante a partir de la química y el número de celdas, elegibles en menús desplegables sincronizados con el formulario de montaje del ensayo; se pone en rojo con carga baja.'],
    ['1.3.5', 'Espectro y grabaciones', 'Alternar entre gráfica continua y espectro en cada canal de «Monitor»; la etiqueta de frecuencia del panel lateral ya no cubre la curva; colores propios para tensión, corriente y acelerómetros; eliminar una grabación desde la biblioteca.'],
    ['1.3.5', 'Internacionalización', 'La leyenda de las gráficas de «Monitor» usaba el nombre crudo del canal en vez de su traducción; las fechas y horas usaban el idioma del sistema operativo en vez del idioma elegido en la aplicación; corregidas ambas.'],
    ['1.3.5', 'Seguridad', 'El núcleo en PC gana sus propios límites, opcionales, de corriente y de tensión mínima, junto a los ya existentes de empuje y torque, redundantes con los del firmware.'],
    ['1.3.5', 'Documentación', 'Revisión de la documentación y de la traducción; capturas de pantalla de toda la aplicación renovadas; manual recompilado en esta edición.'],
  ], [1000, 2400, 5960]);
};

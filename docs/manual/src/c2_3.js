// Chapters 7 to 10: assembly, safety, equipment care and calibration.
module.exports = (h) => {
  h.H1('Instrucciones de ensamblaje', 'ensamblaje');
  h.P('Este capítulo describe la construcción del banco a partir del modelo CAD [@onshape] y de los componentes listados. Las cantidades corresponden a un banco con un motor. Las longitudes de los perfiles del bastidor se ajustan al espacio disponible siempre que se respeten las holguras indicadas en {sec:bastidor}.');
  h.H2('Listado de elementos', 'bom');
  h.P('Las tablas siguientes listan lo necesario para un banco con un motor, tal como el montaje de referencia. La misma lista, en inglés, está en *docs/bom.md* del repositorio. Las referencias comerciales son ejemplos verificados; cualquier equivalente sirve si cumple la especificación.');
  h.Tab('bom', 'Bastidor y cabezal de medición', ['Elemento', 'Cant.', 'Especificación y observaciones'], [
    ['Perfil de aluminio 2020', '5 a 6', 'Base en cruz (2), columna (1), riostra (1) y brazo (1); longitudes según montaje.'],
    ['Escuadras, tuercas en T y tornillos M5', 'Lote', 'Uniones del bastidor; tuercas en T compatibles con ranura de 6 mm.'],
    ['Piezas impresas A, B, C y D', '1 c/u', 'ASA ({sec:impresion}). Sujetacables impresos para la electrónica.'],
    ['Celda de carga de barra de 10 kg', '2', 'Empuje y torque; verificar longitud (75 u 80 mm) y rosca (M4 o M5).'],
    ['Rodamientos 1/8 × 1/4 × 7/64 in', '2', 'Designación R144 o equivalente, con blindaje.'],
    ['Eje de acero de 1/8 in (3,175 mm)', '1', 'Longitud de 25 mm; con un plano rectificado para el prisionero.'],
    ['Insertos roscados de latón', '1 + 4 + 2', 'M2 × 4 (1), M3 × 6 (4), M4 × 10 (2).'],
    ['Tornillería M4', '≈ 8', 'Fijación de celdas a A y B; tornillo M4 de unos 40 mm con tuerca como vástago.'],
    ['Tornillería M3 y prisionero M2', '4 + 1', 'M3 para unir D con C; prisionero M2 para fijar C al eje.'],
  ], [3100, 900, 5360]);
  h.Tab('bom-elec', 'Electrónica', ['Elemento', 'Cant.', 'Especificación y observaciones'], [
    ['Arduino Nano (ATmega328P, CH340)', '1', 'En zócalos sobre la placa de interfaz.'],
    ['Módulo HX711', '2', 'Uno por celda, canal A con ganancia 128, a 80 SPS (pin RATE en alto).'],
    ['MPU6050 (GY-521)', '1 (+1)', 'El del motor en J5; uno opcional en la base, en J6 con AD0 en alto. Un GY-91 (MPU9250 o MPU9255) es intercambiable en cualquiera de los dos conectores, identificado automáticamente, para un ancho de banda mayor a los ≈260 Hz del MPU6050.'],
    ['Sensor infrarrojo de RPM (TCRT5000 o similar)', '1', 'Salidas digital y analógica; cinta reflectiva para la campana del motor.'],
    ['Módulo de potencia Holybro PM03D', '1', 'Tensión y corriente por I2C, hasta 6S; el ESC se suelda a sus almohadillas; cable CLIK-Mate de 6 pines.'],
    ['ESC MAD AMPX 40A (2 a 6S)', '1', 'PWM estándar; sin BEC ni telemetría.'],
    ['Cable USB corto con ferritas', '1', 'Del Nano al PC.'],
    ['Aislador USB de velocidad completa (tipo ADuM3160)', '1', 'Recomendado, opcional, si el PC está conectado a la red eléctrica.'],
  ], [3100, 900, 5360]);
  h.Tab('bom-placa', 'Placa de interfaz', ['Ref.', 'Elemento', 'Cant.', 'Especificación'], [
    ['', 'Placa perforada de tiras (o la PCB futura)', '1', 'Área útil de unos 30 × 90 mm; cuatro agujeros de montaje M2,5.'],
    ['', 'Tira hembra 1 × 15, paso 2,54 mm', '2', 'Zócalo del Nano.'],
    ['J1, J4, J5, J6, J7, J9', 'Conector JST XH de 4 pines vertical (B4B-XH-A)', '6', 'Con carcasas y terminales para los cables.'],
    ['J8, J10', 'Tira de pines 1 × 3, paso 2,54 mm', '2', 'Conectores de ESC tipo servo (J10 opcional).'],
    ['JP1, JP2', 'Conector Molex KK254 de 2 pines', '2', 'Con carcasas y terminales para el cable del paro físico.'],
    ['R1, R3', 'Resistencia de 220 Ω, 1/4 W', '2', 'En serie con la señal de cada ESC.'],
    ['R2, R4', 'Resistencia de 10 kΩ, 1/4 W', '2', 'De la señal del ESC a GND.'],
    ['C1, C3', 'Condensador cerámico de 100 nF, 50 V', '2', 'Junto a J1 y J4.'],
    ['C2, C4', 'Condensador electrolítico de 10 µF, 10 V o más', '2', 'Junto a J1 y J4, respetando la polaridad.'],
  ], [1700, 3300, 800, 3560]);
  h.Tab('bom-seg', 'Seguridad', ['Elemento', 'Cant.', 'Especificación y observaciones'], [
    ['Paro de emergencia de 22 mm, liberación por giro, **2 NC**', '1', 'Un contacto por ESC. Ejemplos: Omron A22E-S-02, Schneider Harmony XB5AS84462, IDEC XW1E-BV402M-RH; un genérico tipo LA38 con dos contactos NC sirve si se prueban sus contactos. Un pulsador de 1 NA + 1 NC no alcanza para dos ESC.'],
    ['Caja para el pulsador', '1', 'Amarilla, con un agujero de 22 mm y prensaestopas; cable de dos hilos por contacto hacia JP1 y JP2.'],
    ['Corte físico de batería', '1', 'Llave antichispa XT90-S con cordón, o interruptor en línea de al menos 60 A.'],
    ['Fusible de batería', '1', 'Especificado para 58 V DC o más; corriente según el ESC y el cableado (los fusibles automotrices comunes son de 32 V DC).'],
    ['Jaula de la hélice', '1', 'Túnel de PVC con malla hexagonal de acero ({sec:jaula}).'],
    ['Zumbador (próxima versión de la placa)', '1', 'Zumbador activo de 5 V con transistor NPN y resistencia de base, en D12 ({sec:pcb}).'],
  ], [3100, 900, 5360]);
  h.Tab('bom-pot', 'Potencia, ensayo y calibración', ['Elemento', 'Cant.', 'Especificación y observaciones'], [
    ['Batería LiPo de hasta 6S', '1', 'Con conector XT60 o XT90 en buen estado.'],
    ['Motor y hélice', '1', 'Los del ensayo.'],
    ['Cable de potencia', 'Lote', 'Silicona 12 AWG para 40 A.'],
    ['Accesorios de calibración', '1 juego', 'Palanca de torque fijable a D, orejeta para hilo, hilo de baja elasticidad y polea de baja fricción ({sec:cal-prep}).'],
    ['Cables de señal', 'Lote', 'Cable trenzado o apantallado para las celdas; terminales JST XH y KK254.'],
  ], [3100, 900, 5360]);
  h.H2('Herramientas y consumibles', 'herramientas');
  h.B([
    'Llaves hexagonales de 0,9; 2; 2,5; 3 y 4 mm, calibrador pie de rey y escuadra.',
    'Cautín con puntas para insertos roscados y control de temperatura.',
    'Multímetro.',
    'Balanza de referencia con capacidad de al menos 10 kg, que es el valor de diseño del banco, y resolución de 1 g o mejor. Con ella se pesan las masas de calibración ({sec:cal-prep}).',
    'Broca o escariador de 3,2 mm y lima fina para el plano del eje.',
    'Termorretráctil, bridas plásticas, alcohol isopropílico y fijador de roscas de resistencia media solo para uniones metal con metal.',
  ]);
  h.Warn('Precaución', 'Los fijadores de roscas anaeróbicos pueden agrietar termoplásticos como ASA y ABS. En roscas sobre piezas impresas o insertos se recomienda usar tuercas con inserto de nailon o arandelas de presión en lugar de fijador líquido.');
  h.H2('Fabricación de piezas impresas', 'impresion');
  h.P('Las piezas A, B, C y D se imprimen en ASA por su resistencia a la temperatura y a la radiación ultravioleta. La Tabla {tab:impresion} propone parámetros de partida. La orientación debe evitar que las cargas principales actúen perpendiculares a las capas, ya que esa es la dirección más débil de una pieza impresa.');
  h.Tab('impresion', 'Parámetros de impresión recomendados para ASA', ['Parámetro', 'Valor', 'Observación'], [
    ['Temperatura de boquilla', '245 a 260 °C', 'Según el fabricante del filamento.'],
    ['Temperatura de cama', '95 a 105 °C', 'Cámara cerrada para evitar deformación y delaminación.'],
    ['Altura de capa', '0,2 mm', '0,15 mm en C si se desea mejor acabado en los alojamientos.'],
    ['Perímetros', '5 o más', 'Paredes gruesas alrededor de los alojamientos de insertos.'],
    ['Capas superiores e inferiores', '6', 'Superficies de apoyo de las celdas planas y rígidas.'],
    ['Relleno', '50 a 60 %, giroide', 'Mayor relleno en A y B, que transmiten las cargas de las celdas.'],
    ['Orientación de C', 'Con el perfil en C sobre la cama', 'Las capas quedan paralelas al plano de flexión de los brazos.'],
    ['Posproceso', 'Repaso de agujeros', 'Agujeros pasantes a 3,2 y 4,2 mm; alojamiento de rodamientos a medida.'],
  ], [2700, 2300, 4360]);
  h.H2('Instalación de insertos roscados', 'insertos');
  h.P('El acople motor-transmisión C concentra los insertos del cabezal (Figura {fig:insertos} y Tabla {tab:insertos}). Los diámetros indicados son los del modelo CAD; antes de instalar deben compararse con la recomendación del fabricante de los insertos y, si es necesario, ajustarse con broca.');
  h.Fig('insertos', 'cad_coupler_detail.png', 'Acople motor-transmisión (C): alojamiento del eje, inserto M2 del prisionero, insertos M4 del vástago (izquierda) e insertos M3 del adaptador del motor (derecha).', 1.0);
  h.Tab('insertos', 'Insertos roscados del acople C', ['Inserto', 'Cant.', 'Agujero en CAD', 'Función'], [
    ['M2 × 4 (M2H4)', '1', 'Ø 2,85 mm, radial al eje', 'Prisionero que fija el acople al eje de 3,175 mm.'],
    ['M3 × 6 (M3H6)', '4', 'Ø 3,9 mm, en los extremos de los brazos', 'Fijación del adaptador del motor D con tornillos M3.'],
    ['M4 × 10 (M4H10)', '2', 'Ø 5,15 mm, paralelos al eje, a 30,5 mm a cada lado', 'Vástago de transmisión. Se usa el inserto que queda junto al extremo libre de la celda de torque (lado opuesto al brazo); el otro queda libre por la simetría de la pieza.'],
  ], [1900, 800, 2900, 3760]);
  h.N([
    'Limpiar los agujeros de restos de impresión y verificar que sean perpendiculares a la cara.',
    'Ajustar el cautín a la temperatura recomendada para ASA (típicamente 220 a 250 °C) con la punta adecuada al tamaño del inserto.',
    'Presentar el inserto alineado con el agujero y presionar sin forzar, dejando que el calor funda el material. Detenerse cuando el inserto quede a ras de la superficie.',
    'Retirar la punta en línea recta y mantener la alineación con una superficie plana mientras el material se enfría.',
    'Comprobar con un tornillo que la rosca entra sin esfuerzo y que el inserto no gira.',
  ]);
  h.H2('Bastidor de perfil 2020', 'bastidor');
  h.N([
    'Armar la base en cruz con escuadras y verificar que apoye sin cojear sobre la superficie de trabajo.',
    'Montar la columna en la intersección de la base y la riostra diagonal entre la columna y la barra de la base situada bajo el brazo; la riostra rigidiza el conjunto frente al torque y al empuje.',
    'Montar el brazo horizontal sobre la columna con el extremo del cabezal en voladizo. Nivelar el brazo y escuadrarlo con la columna.',
    'Ubicar el banco de modo que el disco de la hélice quede fuera del borde de la mesa y alejado al menos un diámetro de cualquier superficie, pared u objeto, en especial en la dirección de la estela ({sec:instalacion-efectos}).',
    'Fijar la base a la mesa con prensas o lastre. El banco no debe desplazarse ni vibrar libremente durante un ensayo.',
  ]);
  h.H2('Cabezal de medición', 'cabezal');
  h.P('La Figura {fig:explosion} muestra el orden de montaje del cabezal. Antes de comenzar se recomienda probar el ajuste de los rodamientos en B y del eje en C, porque las tolerancias de impresión varían entre equipos, y decidir qué sentido de giro se va a medir, porque de ello depende la cara de B donde se monta la celda de torque ({sec:orient-torque}).');
  h.Fig('explosion', 'cad_head_exploded.png', 'Vista explosionada del cabezal de medición en el orden de montaje, con la celda de torque en la posición superior.', 1.0);
  h.N([
    '**Pieza A.** Deslizar la camisa A sobre el extremo del brazo y fijarla con el tornillo M5 central roscado en el agujero del perfil y con los tornillos laterales en tuercas en T.',
    '**Celda de empuje.** Fijar el extremo fijo de la celda a A con dos tornillos M4, con su flecha en el sentido del empuje en operación {ver:orient-empuje}. La zona central de la celda, donde están las galgas, no debe tocar ninguna pieza.',
    '**Pieza B.** Fijar el pivote B al extremo libre de la celda de empuje con dos tornillos M4, verificando que B no roce con A ni con el brazo.',
    '**Rodamientos y eje.** Insertar los dos rodamientos en sus alojamientos de B y pasar el eje por ambos. Eliminar el juego axial del eje (collarín, arandelas o ajuste a presión) para que el empuje se transmita sin holgura.',
    '**Celda de torque.** Fijar el extremo fijo de la celda de torque a la cara superior o a la cara inferior de B con dos tornillos M4, según el sentido de giro que se va a medir {ver:orient-torque}.',
    '**Pieza C.** Introducir el eje en el alojamiento de C y apretar el prisionero M2 sobre el plano del eje. El conjunto debe girar con suavidad sobre los rodamientos.',
    '**Vástago M4.** Roscar el tornillo M4 en el inserto M4 × 10 que queda junto al extremo libre de la celda de torque (lado opuesto al brazo). Ajustar su longitud para que pase por debajo de la celda superior, o por encima de la celda inferior, a la altura de sus agujeros de fijación, y bloquearlo con la tuerca.',
    '**Motor y MPU6050.** Fijar el motor al adaptador D con tornillos cuya longitud no alcance los bobinados. Fijar el MPU6050 sobre la cara interna de D, detrás del motor, con su eje Z paralelo al eje del motor y montaje rígido (tornillos o adhesivo estructural, no cinta de espuma). Para la calibración base, el motor puede montarse después ({sec:cal-conceptos}).',
    '**Pieza D.** Fijar D a C con cuatro tornillos M3 en los insertos M3 × 6.',
    '**Verificación de giro.** Con el vástago retirado de la celda, el conjunto C, D y motor debe girar libremente. Con el vástago en contacto, el conjunto debe quedar retenido solo por la celda de torque, sin roces con B. Después se comprueba el sentido de medición {ver:verif-sentido}.',
  ]);
  h.H2('Orientación de las celdas y sentido de medición', 'orientacion');
  h.P('Las celdas de barra están especificadas para cargas en el sentido de su flecha. En sentido contrario responden con signo opuesto y sensibilidad similar, pero el fabricante no garantiza su linealidad ni su límite de sobrecarga. Por ello cada celda se orienta según el sentido real de carga, y la calibración se hace en ese mismo sentido.');
  h.H3('Vista de referencia', 'vista-frontal');
  h.P('Todas las indicaciones de izquierda, derecha y sentido de giro de este manual se dan en la **vista frontal**: el observador se ubica del lado de la hélice y mira el motor y el cabezal en dirección al brazo, con el banco apoyado en su posición normal. En el montaje de referencia, en esa vista el vástago queda a la izquierda del eje del motor y el brazo a la derecha (Figura {fig:torque-config}). Si el cabezal se monta en espejo, izquierda y derecha se invierten, pero las reglas expresadas como «lado del vástago» y «lado del brazo» siguen siendo válidas. Los sentidos de giro horario y antihorario también se refieren a la vista frontal.');
  h.H3('Celda de empuje', 'orient-empuje');
  h.P('La flecha de la celda de empuje debe apuntar en el sentido en que el empuje carga el cabezal durante la operación. Ese sentido depende de cómo se monte la hélice:');
  h.B([
    '**Estela alejándose de la estructura (recomendado).** El empuje lleva el motor hacia el brazo. Como la base del motor queda contra D y la tuerca de la hélice hacia afuera, la hélice se monta invertida (su cara superior hacia el motor) y, además, se usa la hélice de sentido contrario (CW en lugar de CCW, o al revés) o se invierte el giro del motor intercambiando dos de sus fases. La estela no golpea el cabezal ni el bastidor.',
    '**Hélice en su posición habitual.** El empuje aleja el motor del brazo y la estela sopla sobre el cabezal y el bastidor, lo que reduce el empuje medido ({sec:instalacion-efectos}). Puede usarse para ensayos comparativos, indicando la configuración en las notas del ensayo.',
  ]);
  h.P('La elección debe hacerse antes de calibrar, porque determina la orientación de la flecha y el sentido del hilo de calibración ({sec:cal-empuje}).');
  h.H3('Celda de torque: posición superior o inferior', 'orient-torque');
  h.P('El vástago M4 está a la misma altura que el eje del motor, en el lado opuesto al brazo. Cuando el estator reacciona al giro de la hélice, el vástago sube o baja según el sentido de esa reacción. La celda de torque puede atornillarse a la **cara superior** del pivote B, donde el vástago la empuja hacia arriba, o a la **cara inferior**, donde la empuja hacia abajo. Como el vástago solo transmite fuerza al presionar la celda, cada posición mide un único sentido de giro (Figura {fig:torque-config} y Tabla {tab:torque-pos}). El montaje de referencia usa la posición superior; el modelo CAD muestra la inferior.');
  h.Fig('torque-config', 'cad_torque_config.png', 'Celda de torque en vista frontal, con la palanca de calibración fijada a D (D, C y B transparentes): a) superior, par horario y masa a la derecha; b) inferior, par antihorario y masa a la izquierda.', 1.0);
  h.Tab('torque-pos', 'Posición de la celda de torque, sentido medido y lado de la masa de calibración (vista frontal)', ['Posición de la celda', 'El vástago empuja la celda hacia', 'Par de reacción medido', 'Giro de la hélice medido', 'Lado de la masa de calibración'], [
    ['Superior (montaje de referencia)', 'Arriba', 'Horario', 'Antihorario', 'Derecha: lado del brazo, opuesto al vástago'],
    ['Inferior (posición del modelo CAD)', 'Abajo', 'Antihorario', 'Horario', 'Izquierda: lado del vástago'],
  ], [2200, 1700, 1600, 1600, 2260]);
  h.P('La regla general, válida para cualquier montaje, es que la masa de calibración se cuelga del lado que hace girar el conjunto de modo que el vástago presione la celda. El par de reacción sobre el estator tiene sentido opuesto al giro de la hélice; si se va a ensayar una hélice que gira en el otro sentido, la celda de torque se cambia a la otra cara de B, se comprueba el sentido {ver:verif-sentido} y se calibra de nuevo el canal de torque {ver:cal-torque}.', { anchor: 'regla-masa', title: 'Lado de la masa de calibración' });
  h.H3('Comprobar el sentido de medición', 'verif-sentido');
  h.P('Esta comprobación se hace después de montar o mover la celda de torque y antes de calibrar. Requiere la batería desconectada y la aplicación conectada a la placa.');
  h.N([
    'Identificar el sentido de giro de la hélice en la vista frontal. Si no está indicado en el motor o en la hélice, se observa el motor sin hélice a acelerador bajo durante la validación del hardware ({sec:reglas}).',
    'En la vista «Monitor», observar la lectura de torque en reposo.',
    'Girar suavemente a mano el conjunto C, D y motor en sentido opuesto al giro de la hélice, es decir, en el sentido del par de reacción. La lectura de torque debe aumentar de inmediato.',
    'Girarlo en el sentido contrario: el vástago se separa de la celda y la lectura vuelve a su valor de reposo sin cambiar más.',
    'Si ocurre lo contrario, la celda está en la cara que mide el otro sentido: cambiarla de cara. Si la lectura aumenta pero con signo negativo, marcar el canal como «Invertida» en la vista «Dispositivo» o dejar que la calibración detecte el signo.',
  ]);
  h.H2('Placa de interfaz', 'placa');
  h.P('La placa de interfaz se arma según el esquemático de la Figura {fig:esquematico} y la Tabla {tab:bom-placa}. En una placa perforada de tiras se recomienda este orden:');
  h.N([
    'Soldar las dos tiras hembra del Nano y **cortar las pistas entre sus dos filas**; si no, los pines enfrentados quedan unidos.',
    'Montar los conectores JST XH (J1, J4, J5, J6, J7 y J9) hacia los bordes largos, con el pin 1 (GND) del mismo lado en todos, y los conectores J8, J10, JP1 y JP2.',
    'Montar R1 y R3 (220 Ω) entre D9 y D10 y los conectores JP1 y JP2, y R2 y R4 (10 kΩ) entre el nodo de señal de cada ESC y GND.',
    'Montar C1 y C2 junto a J1 y C3 y C4 junto a J4, entre 5 V y GND, con la pata negativa del electrolítico hacia GND.',
    'Dejar sin conectar el pin 2 de J7: los 5,2 V del PM03D no deben llegar a la placa.',
    'Antes de insertar el Nano, comprobar con el multímetro la continuidad de cada pin de conector con su pin del Nano y que 5 V y GND no estén en corto. Rotular cada conector y su pin 1.',
    'Conectar el pulsador: un contacto NC a JP1 y el otro a JP2. Con el pulsador liberado, JP1 y JP2 deben marcar continuidad; pulsado, circuito abierto.',
  ]);
  h.H2('Cableado y gestión de cables', 'cables');
  h.P('El cableado sigue la Figura {fig:conexiones}. Todo lo que está fijado al extremo libre de la celda de empuje (pivote B, acople C, adaptador D y motor) es pesado por las celdas: cualquier cable que cruce de ese conjunto al bastidor fijo agrega una fuerza, y si está rígido, tenso o se mueve, aparece como empuje o torque que la hélice no produjo. La segunda preocupación es el ruido eléctrico: los cables de fase llevan corrientes conmutadas junto a señales de milivoltios. Cruzan al conjunto móvil los tres cables de fase del motor, el cable del MPU6050 y el de la celda de torque, que va montada en B; el cable de la celda de empuje sale por su extremo fijo en A y no cruza. La Figura {fig:cables} muestra el recorrido recomendado.');
  h.Fig('cables', 'dg_cables.png', 'Recorrido de cables en vista superior esquemática: amarre junto al eje de giro, salida única, bucle de servicio, alivio de tensión en el brazo y separación entre potencia y señal.', 0.95);
  h.N([
    '**Cable flexible.** Silicona de hilos finos para las fases (12 AWG para 40 A) y cable delgado y flexible para el MPU6050 y la celda de torque.',
    '**Amarre junto al eje de giro.** Sujetar las fases y el cable del MPU6050 a C con una brida o un clip impreso, lo más cerca posible del eje. Cerca del eje, una misma fuerza de cable produce el menor torque parásito.',
    '**Salida única.** Todos los cables que cruzan salen juntos del conjunto móvil por un solo punto, junto al eje y por debajo de él.',
    '**Bucle de servicio.** Entre la salida y el bastidor se deja un bucle colgante en U de unos 80 a 120 mm, sin tensión en ninguna dirección. El bucle no toca el bastidor, la mesa ni la jaula, y no puede oscilar hacia la hélice.',
    '**Alivio de tensión.** El haz se ancla al brazo justo después del bucle (clip o brida sobre una tuerca en T), de modo que un tirón más abajo nunca llegue al cabezal.',
    '**Potencia y señal separadas.** La potencia (fases y cables de batería) va por un costado del brazo y los cables de celdas, de I2C y el USB por el otro. Si deben cruzarse, se cruzan en ángulo recto.',
    '**Pares trenzados.** Se trenzan el cable de cada celda, los del bus I2C (SDA con GND y SCL con GND) y los del paro físico. Los HX711 quedan cerca de las celdas.',
    '**USB.** Cable corto con ferritas, lejos de las fases, y aislador USB si el PC está conectado a la red eléctrica.',
    '**Potencia en la base.** Batería, corte, fusible y PM03D van en la base del bastidor, lejos del lado de señal; el ESC va en el bastidor, nunca en el conjunto móvil, y ventilado.',
    '**Rótulos.** Cada extremo de conector se rotula con su función y su pin 1.',
  ]);
  h.P('**Prueba de cables.** Con el banco tarado {ver:tara}, la salida desarmada y la batería conectada (cables en su posición de ensayo), observar empuje y torque en la vista «Monitor» con una escala estrecha y levantar, empujar y torcer con suavidad cada cable que cruza, uno a la vez, cerca de su anclaje. Las lecturas no deben cambiar más que el ruido en reposo. Si cambian, se alarga el bucle, se acerca el amarre al eje o se mueve el anclaje, y se repite. La prueba se anota en el montaje del ensayo y se repite cada vez que se cambia el motor, el ESC o cualquier cable que cruza. Una prueba fallida se reconoce en los datos como una recta Q frente a T que no pasa por el origen.', { anchor: 'prueba-cables', title: 'Prueba de cables' });
  h.P('Las Figuras {fig:foto-cabezal} y {fig:foto-lateral} muestran la disposición del cabezal, de las celdas y de la electrónica en el montaje físico de referencia.');
  h.Fig('foto-cabezal', 'photo_head_top.jpg', 'Vista superior del cabezal montado con las piezas A, B, C y D, las celdas, el vástago y la electrónica.', 1.0);
  h.Fig('foto-lateral', 'photo_side.jpg', 'Vista lateral del montaje: módulo HX711, Arduino Nano, celda de 10 kg con su flecha de carga, acople C y MPU6050 detrás del motor.', 1.0);
  h.H2('Jaula de la hélice', 'jaula');
  h.P('La jaula detiene los fragmentos que una pala rota proyecta en el plano del disco y cerca de él, sin alterar demasiado el flujo y sin tocar el conjunto medido. Se construye antes de cualquier ensayo con hélice por encima de acelerador bajo. El diseño propuesto es un **túnel** cuadrado alrededor del eje de la hélice: dos marcos cuadrados de tubo de PVC unidos por cuatro tubos longitudinales, malla hexagonal de acero en las cuatro caras largas y los dos extremos abiertos para la entrada y la salida del aire (Figura {fig:jaula}). El brazo y el cabezal entran por el extremo trasero abierto.');
  h.Fig('jaula', 'dg_jaula.png', 'Jaula de la hélice: a) túnel de PVC con malla hexagonal en las cuatro caras, abierto en ambos extremos y apoyado en sus propias patas; b) vista lateral con la franja de ±30° de salida de fragmentos y las dimensiones para hélices de 16 in.', 1.0);
  h.P('Los fragmentos salen cerca del plano del disco, dentro de la franja de unos 30° a cada lado que define la zona de exclusión ({sec:exclusion}). Con la malla a una distancia S/2 del eje, esa franja ocupa S · tan 30° a lo largo del eje, de modo que la longitud del túnel debe ser al menos ese valor, centrada en el plano del disco. Entre la punta de la pala y la malla conviene dejar un cuarto de diámetro, para limitar el bloqueo del flujo (Tabla {tab:jaula}).');
  h.Tab('jaula', 'Dimensiones de la jaula', ['Parámetro', 'Hélice de 16 in', 'Hélice de 20 in (futuro)', 'Regla'], [
    ['Diámetro D', '406 mm', '508 mm', ''],
    ['Lado interior S', '620 mm', '770 mm', 'S ≥ D + D/2'],
    ['Longitud L', '400 mm', '450 mm', 'L ≥ S · tan 30°, centrada en el disco'],
    ['Patas', 'Según la altura del eje', 'Según la altura del eje', 'Eje en el centro del túnel; malla inferior libre de la mesa y del bucle de cables'],
  ], [2200, 1900, 2300, 2960]);
  h.B([
    '**Materiales.** Tubo de PVC de presión de 3/4 in (o de 1 in para más rigidez), 8 codos de tres vías para las esquinas, 4 tes para las patas, soldadura para PVC; malla hexagonal de acero galvanizado o inoxidable de unos 8 mm de abertura y alambre de 0,7 mm o más grueso; abrazaderas de acero inoxidable o bridas metálicas.',
    '**Armado.** Pegar los dos cuadrados sobre una superficie plana para que queden a escuadra y luego los tubos longitudinales. Si la jaula debe desarmarse, dejar una unión por lado sin pegar y asegurarla con un tornillo.',
    '**Malla.** Tensarla bien, porque una malla floja deja pasar un fragmento antes de frenarlo; fijarla a los tubos cada 50 mm o menos, solapar las uniones al menos dos celdas y agregar una segunda capa en la franja de unos ±60 mm alrededor del plano del disco. Doblar hacia adentro o cubrir las puntas de alambre cortadas.',
    '**Fijación.** Las patas se fijan a la base o a la mesa, nunca al brazo ni al cabezal. La jaula no toca el conjunto medido, sus cables ni el bucle de servicio; con la jaula puesta, la prueba de cables debe seguir aprobándose.',
    '**Extremos abiertos.** No se pone malla en la salida, porque cambiaría el empuje medido. Una tuerca floja puede lanzar la hélice hacia adelante: si se desea una protección axial, se coloca un marco liviano a al menos un diámetro aguas abajo, o se mantiene a las personas fuera de la línea del eje.',
    '**Registro.** La jaula cambia levemente el empuje medido; se anota «jaula instalada (túnel de 16 in)» en el montaje del ensayo y las comparaciones se hacen con la misma configuración.',
  ]);
  h.Warn('Limitación', 'La malla hexagonal detiene fragmentos plásticos y compuestos pequeños a energía moderada, pero no es un blindaje certificado: la punta de una hélice de 16 in a 6000 rpm se mueve a unos 128 m/s. La zona de exclusión, las gafas y el paro físico siguen siendo obligatorios con la jaula instalada. Para hélices de fibra de carbono o velocidades mayores se agrega una banda de policarbonato de 3 mm o más por dentro de la malla, alrededor del plano del disco.');
  h.H2('Carga del firmware e instalación del software', 'software-inst');
  h.N([
    '**Firmware.** Abrir *firmware/ThrustBench/ThrustBench.ino* (versión 1.3) en el IDE de Arduino, seleccionar la placa «Arduino Nano» y el procesador «ATmega328P» (u «Old Bootloader» según la placa) y cargar. No se requieren bibliotecas adicionales. En Windows, instalar el controlador del conversor CH340 si el puerto no aparece.',
    '**Tasa del HX711.** Verificar que los módulos funcionen a 80 SPS. En la mayoría de los módulos esto requiere poner el pin RATE en alto (cortar la pista o cambiar el puente de soldadura). Si el módulo no permite modificar RATE, el banco funciona a 10 SPS con menor capacidad para seguir escalones y rampas ({sec:muestreo}).',
    '**Aplicación.** Instalar Ticanor Testbench con el instalador de Windows (MSI o ejecutable de instalación) publicado en el repositorio [@repo], o compilar desde el código fuente con Rust, Node.js 20 o superior y los requisitos de Tauri para el sistema operativo (*npm install* y *npm run app:dev* dentro de *app/*).',
    '**Análisis en Python.** Dentro de *analysis/*, crear un entorno virtual, instalar *requirements.txt* y abrir los cuadernos con *jupyter lab notebooks* ({sec:python}).',
  ]);
  h.H2('Verificación del ensamblaje', 'verif-ensamblaje');
  h.Tab('verif-ens', 'Lista de verificación del ensamblaje', ['Verificación', 'Criterio de aceptación'], [
    ['Fijación del bastidor', 'Sin desplazamientos al empujar el cabezal con la mano.'],
    ['Holguras del disco', 'Al menos un diámetro libre en la estela y alrededor del disco; disco fuera del borde de la mesa ({sec:bastidor}).'],
    ['Celdas libres', 'La zona central de ambas celdas no toca ninguna pieza.'],
    ['Giro del conjunto C, D y motor', 'Libre sobre los rodamientos, sin juego axial apreciable.'],
    ['Posición de la celda de torque', 'Coincide con el sentido de giro que se va a medir ({sec:orient-torque}).'],
    ['Sentido de medición', 'Comprobado a mano ({sec:verif-sentido}).'],
    ['Brazo de torque', 'Distancia entre eje y vástago medida y registrada (30,5 mm de diseño).'],
    ['Cables', 'La prueba de cables no altera las lecturas ({sec:cables}).'],
    ['Placa de interfaz', 'Continuidad comprobada; pin 2 de J7 libre; sin corto entre 5 V y GND ({sec:placa}).'],
    ['Electrónica', 'La aplicación detecta la placa y muestra empuje, torque, velocidad y aceleración; con la batería conectada, también tensión y corriente.'],
    ['Paro físico', 'Liberado: JP1 y JP2 cerrados. Pulsado: abiertos (multímetro, batería desconectada).'],
    ['Tasa de muestreo', 'La estadística de una grabación de 10 s indica unos 80 Hz por celda.'],
    ['Jaula', 'Instalada, sin contacto con el conjunto móvil y con el disco dentro de su franja protegida ({sec:jaula}).'],
  ], [3300, 6060]);

  h.H1('Seguridad', 'seguridad');
  h.P('Una hélice en un banco de pruebas es peligrosa. El banco está diseñado para que ningún fallo aislado del PC, del cable, de la aplicación o de la atención del operador deje un motor en marcha. Estas protecciones de software no sustituyen las medidas físicas descritas en este capítulo, que son obligatorias.');
  h.H2('Peligros identificados', 'peligros');
  h.P('A modo de referencia, una hélice de 16 in a 6000 rpm tiene una velocidad de punta de pala de unos 128 m/s (460 km/h). La Tabla {tab:peligros} resume los peligros y sus controles.');
  h.Tab('peligros', 'Peligros y controles', ['Peligro', 'Consecuencia posible', 'Control'], [
    ['Contacto con la hélice', 'Cortes y lesiones graves', 'Zona de exclusión, armado con confirmación, batería desconectada al manipular.'],
    ['Rotura o desprendimiento de la hélice', 'Proyección de fragmentos en el plano del disco', 'Jaula, nadie en el plano del disco, inspección de palas y tuerca.'],
    ['Falla de piezas impresas', 'Desprendimiento del motor', 'Inspección de grietas y deformación, sustitución progresiva por aluminio.'],
    ['Batería LiPo', 'Incendio, gases tóxicos, quemaduras', 'Corte físico, fusible, manejo según {sec:lipo}.'],
    ['Corriente elevada', 'Calentamiento de cables y conectores', 'Sección adecuada, conectores en buen estado, límite de torque como límite indirecto de corriente ({sec:punto-operacion}).'],
    ['Superficies calientes', 'Quemaduras', 'Esperar el enfriamiento del motor y del ESC antes de manipular.'],
    ['Atrapamiento', 'Enredo de cabello, ropa o cables', 'Ropa ajustada, cabello recogido, cables sujetos lejos del disco.'],
    ['Ruido', 'Daño auditivo', 'Protección auditiva en ensayos prolongados o de alta potencia.'],
    ['Corriente de aire', 'Arrastre de objetos sueltos', 'Área de ensayo despejada.'],
  ], [2600, 2700, 4060]);
  h.H2('Capas de protección', 'capas');
  h.P('Las protecciones se organizan en capas independientes; cada capa funciona aunque fallen las superiores (Tabla {tab:capas}).');
  h.Tab('capas', 'Capas de protección', ['Capa', 'Ubicación', 'Función'], [
    ['Física', 'Banco', 'Paro físico con dos contactos NC ({sec:paro-fisico}), corte de batería al alcance, fusible, jaula ({sec:jaula}), banco fijado a la mesa.'],
    ['ESC', 'AMPX 40A', 'Se detiene por sí mismo si pierde la señal más de 0,3 s, según su manual [@ampx].'],
    ['Firmware', 'Arduino Nano', 'Arranque desarmado, armado con valor mágico, watchdog de 300 ms, techo, límite de subida, paro enclavado; cortes por sobrecorriente, tensión mínima y pérdida del PM03D; entrada de sensado del paro físico si se cablea; zumbador ({sec:estados}).'],
    ['Núcleo', 'PC (Rust)', 'Condiciones de armado, límites propios, temporizador de hombre muerto de 1,5 s, cortes por empuje, torque, corriente y tensión, validación de perfiles, paro dedicado.'],
    ['Interfaz', 'PC (ventana)', 'Botón «PARO» siempre visible, armado explícito, confirmaciones al detener grabaciones o cerrar ({sec:interfaz}).'],
  ], [1500, 1900, 5960]);
  h.B([
    '**Condiciones de armado.** Placa conectada, [[modo de acelerador|def-modo]] con mando elegido, placa desarmada y confirmación del operador para cada armado.',
    '**Hombre muerto.** La ventana informa al núcleo cada 300 ms. Si deja de hacerlo durante 1,5 s con la salida armada (ventana congelada, cerrada o minimizada), el núcleo desarma.',
    '**Pérdida de enlace.** Sin tramas de estado durante 1,5 s, la sesión termina, se muestra una alarma crítica y la reconexión vuelve siempre desarmada. Para entonces el watchdog del firmware ya detuvo el motor.',
    '**Comando fallido.** Si un comando de acelerador es rechazado o no recibe respuesta, el núcleo corta el acelerador y desarma; si eso también falla, envía un paro de emergencia.',
    '**Cortes eléctricos.** Con la salida armada, si la corriente del PM03D supera el límite configurado durante 100 ms (35 A por defecto, adecuado para el ESC de 40 A), si la tensión cae por debajo del mínimo durante 1 s o si el PM03D deja de responder durante 500 ms, el firmware enclava un paro de emergencia e informa la causa. El núcleo aplica además sus propios límites de corriente y tensión, algo más bajos, para que normalmente actúe primero y deje una alarma clara.',
    '**Perfiles.** Cualquier alarma, «PARO», «Abortar», pérdida de enlace o desarme termina un perfil en ejecución con el acelerador en cero de inmediato, sin suavizado.',
    '**Cierre.** Cerrar la aplicación envía un paro de emergencia y finaliza el archivo de grabación.',
  ]);
  h.H2('Paro físico de emergencia', 'paro-fisico');
  h.P('El paro físico es un pulsador de hongo rojo de 22 mm con liberación por giro y **dos contactos normalmente cerrados**, dentro de una caja amarilla al alcance del operador y fuera del plano del disco. Cada contacto va en serie con la señal de un ESC a través de los conectores JP1 y JP2 ({sec:esquematico}). Al pulsarlo, la señal se interrumpe por hardware, sin depender del PC ni del firmware; la resistencia de 10 kΩ deja la línea en bajo y el ESC se detiene tras unos 0,3 s sin pulsos. Un solo contacto no puede cortar dos líneas, por eso el pulsador debe tener dos contactos NC; uno de 1 NA + 1 NC no alcanza.');
  h.P('Con la placa de interfaz actual, el firmware no sabe que se pulsó el paro físico: la aplicación sigue mostrando la salida como armada y la consigna sin cambios. Si el hongo se gira para liberarlo con la salida armada, los pulsos vuelven con la consigna que tenga la aplicación. Por eso el procedimiento es siempre:', { anchor: 'regla-paro', title: 'Regla del paro físico' });
  h.N([
    'Pulsar el paro físico (o «PARO» en la aplicación, lo que esté más cerca).',
    'Pulsar también «PARO» en la aplicación, o la barra espaciadora, y desarmar.',
    'Solo entonces girar el hongo para liberarlo.',
  ]);
  h.P('La aplicación recuerda esta regla en el diálogo de armado y en la ayuda de la vista «Monitor». La próxima versión de la placa agrega una línea de sensado del lazo hacia D3; con ella cableada, el firmware enclava su propio paro de emergencia en cuanto el lazo se abre, rechaza el armado mientras siga abierto y la aplicación muestra «paro físico pulsado» ({sec:pcb}).');
  h.H2('Zona de exclusión y protección personal', 'exclusion');
  h.B([
    'Nadie debe ubicarse en el plano del disco ni en una franja de unos 30° a cada lado de él, que es la dirección en que salen los fragmentos de una pala rota.',
    'El operador se ubica detrás del banco o a un costado del eje, fuera del plano del disco, y con acceso al corte físico de batería sin cruzar ese plano.',
    'Usar gafas de seguridad en todo ensayo con hélice y protección auditiva en ensayos de alta potencia.',
    'Mantener el área libre de objetos sueltos, papeles y cables que la corriente de aire pueda arrastrar.',
    'Nadie se ubica tampoco en la línea del eje delante del banco: una tuerca floja puede lanzar la hélice hacia adelante.',
    'Hasta que la jaula esté instalada ({sec:jaula}), los ensayos con hélice se limitan a acelerador bajo y con la zona de exclusión despejada.',
  ]);
  h.H2('Reglas de operación segura', 'reglas');
  h.N([
    'Las primeras puestas en marcha de un motor, ESC o firmware nuevo se hacen **sin hélice**. En ellas se observa el sentido de giro del motor en la vista frontal ({sec:vista-frontal}).',
    'Orden de conexión: primero USB (la placa arranca desarmada), después batería. Orden de desconexión: primero batería, después USB.',
    'La batería se desconecta siempre antes de acercar las manos a la hélice, cambiarla, calibrar, verificar o modificar el cabezal.',
    'Antes de armar se revisan la tuerca de la hélice, el estado de las palas y la fijación del motor.',
    'El techo de acelerador se eleva de forma gradual, solo después de validar el comportamiento a valores menores, y en ambas capas (firmware y aplicación). El techo vigente es el menor de los dos y limita también los perfiles de prueba.',
    'Los ensayos se conducen con perfiles que suben por niveles, vuelven a cero para enfriar y cambian de nivel con transiciones suavizadas ({sec:perfiles}); no se aplican saltos grandes de acelerador.',
    'No se desactivan ni se elevan los límites de seguridad para «terminar más rápido» un ensayo.',
    'Ante cualquier sonido, vibración u olor anormal se pulsa «PARO» y se desconecta la batería {ver:emergencia}.',
  ]);
  h.H2('Procedimiento de emergencia', 'emergencia');
  h.N([
    'Pulsar el paro físico o «PARO» en la aplicación (o la barra espaciadora). El paro de la aplicación llega a la placa por un canal dedicado y se envía tres veces; el paro físico corta la señal de los ESC por hardware.',
    'Si se usó el paro físico, pulsar también «PARO» en la aplicación y desarmar antes de girar el hongo para liberarlo ({sec:paro-fisico}).',
    'Si el motor no se detiene, desconectar la batería con el corte físico, sin cruzar el plano del disco.',
    'No intentar detener la hélice con la mano ni con objetos.',
    'Esperar la detención completa y verificar la temperatura del motor, del ESC y de la batería antes de acercarse.',
    'En caso de humo o fuego en la batería, alejarse, ventilar y usar un extintor adecuado para equipos eléctricos o arena; no usar agua sobre baterías de litio en combustión.',
    'Registrar el evento en las notas del ensayo; la aplicación ya registra la causa del paro como evento. El paro queda enclavado en la placa y debe liberarse de forma explícita con «Liberar paro de emergencia» ({sec:estados}).',
  ]);
  h.H2('Manejo de baterías LiPo', 'lipo');
  h.B([
    'Cargar con un cargador balanceador, sobre superficie no combustible y bajo supervisión.',
    'Almacenar a tensión de almacenamiento (alrededor de 3,8 V por celda) en bolsa o caja ignífuga.',
    'No usar baterías hinchadas, golpeadas o con cables dañados; desecharlas según la normativa local.',
    'No descargar por debajo de la tensión mínima del fabricante: vigilar la tensión en la vista «Monitor» y configurar el corte por tensión mínima ({sec:capas}). Sin batería conectada el PM03D no mide, por lo que la tensión de almacenamiento se comprueba con el cargador o un monitor externo.',
    'La vista «Monitor» estima junto a la tensión el porcentaje de carga restante, a partir de la química y el número de celdas elegidos en los menús desplegables de ese mismo indicador. Conviene elegir el número de celdas real en vez de dejarlo en «Auto»: adivinarlo solo a partir de la tensión puede acertar con un número de celdas equivocado cuando la batería está baja de carga.',
  ]);

  h.H1('Cuidados del equipo', 'cuidados');
  h.H2('Celdas de carga', 'cuid-celdas');
  h.B([
    'No superar la sobrecarga segura (150 % de FS, unos 15 kg para celdas de 10 kg). Presionar con fuerza las celdas con la mano o apoyar herramientas sobre el cabezal puede deformarlas de forma permanente.',
    'Proteger el cabezal durante el transporte; una caída del brazo puede sobrecargar las celdas por impacto.',
    'No perforar, lijar ni someter a calor la zona de las galgas, cubierta con silicona protectora.',
    'Tras cualquier golpe, desmontaje o cambio de tornillería del cabezal, recalibrar según {sec:cal-cuando}.',
  ]);
  h.H2('Piezas impresas en ASA', 'cuid-asa');
  h.B([
    'El ASA pierde rigidez al acercarse a su temperatura de deflexión (del orden de 90 a 100 °C). El adaptador D, en contacto con la base del motor, es la pieza más expuesta al calor.',
    'Bajo carga sostenida las piezas impresas presentan fluencia; revisar periódicamente que no haya deformaciones, grietas entre capas ni insertos flojos.',
    'No apretar en exceso los tornillos sobre piezas impresas; un apriete excesivo deforma el apoyo de las celdas y altera la calibración.',
  ]);
  h.H2('Electrónica y cableado', 'cuid-electronica');
  h.B([
    'Inspeccionar los conectores de potencia en busca de decoloración u holgura, que son señales de calentamiento.',
    'Mantener el ESC ventilado; en ensayos largos la estela de la hélice no lo refrigera si está detrás del motor.',
    'No conectar ni desconectar las celdas con la placa energizada.',
    'No conectar nunca los pines de 5,2 V del cable del PM03D a la placa, y mantener el ESC soldado a las almohadillas del módulo ({sec:pm03d}).',
    'Probar el paro físico al inicio de cada sesión, sin hélice o con la batería desconectada: con el pulsador presionado, la señal del ESC debe desaparecer.',
    'Mantener el firmware y la aplicación en versiones compatibles (mismo protocolo).',
  ]);
  h.H2('Mantenimiento periódico', 'mantenimiento');
  h.Tab('mant', 'Plan de mantenimiento', ['Frecuencia', 'Actividad'], [
    ['Antes de cada sesión', 'Inspección visual del cabezal, hélice, tuerca, cables, conectores y jaula (malla tensa y sin roturas); prueba de giro libre; prueba del paro físico; verificación rápida y tara ({sec:verif-rapida}).'],
    ['Cada 10 horas de ensayo', 'Revisión de apriete de tornillería, estado de insertos y rodamientos.'],
    ['Mensual, o según {sec:cal-cuando}', 'Calibración base de ambos canales con registro en el Anexo C.'],
    ['Al cambiar de geometría', 'Medición del brazo de torque y calibración base del canal de torque.'],
    ['Al actualizar software', 'Lectura del registro de cambios y verificación de compatibilidad de protocolo.'],
  ], [2600, 6760]);

  h.H1('Calibración', 'calibracion');
  h.P('Este capítulo está ordenado como se ejecuta: primero los conceptos ({sec:cal-conceptos}) y el criterio para decidir qué operación hacer ({sec:cal-cuando}); luego la calibración base de cada canal ({sec:cal-prep} a {sec:cal-criterios}), que se hace pocas veces; y al final las operaciones de cada sesión, la tara ({sec:tara}) y la verificación rápida ({sec:verif-rapida}).');
  h.H2('Calibración, tara y verificación', 'cal-conceptos');
  h.P('Cada canal convierte cuentas crudas en unidades físicas con un modelo lineal:');
  h.Eq('cal', 'valor = (raw − offset) / scale     (con signo opuesto si el canal está invertido)');
  h.P('Sobre este modelo actúan tres operaciones distintas:');
  h.B([
    '**Escala** (*scale*): cuentas por unidad física (N o N·m). Depende de la celda y de todo el recorrido de carga: piezas A, B, C y D, vástago y [[brazo de torque r|def-brazo]]. No depende de la masa del motor y la hélice montados.',
    '**Offset**: cuentas que corresponden a carga nula. Cambia con la temperatura, con el peso de lo que está montado y con la posición de los cables.',
    '**Calibración**: determina la escala (y el offset) con masas conocidas, ajustando una recta por mínimos cuadrados. Se guarda en la EEPROM de la placa con su fecha y sobrevive a desconexiones.',
    '**Tara**: fija el offset con la carga presente en ese momento. No modifica la escala. Se aplica en la memoria de trabajo de la placa y no se guarda en la EEPROM: al reconectar la placa vuelve el offset de la última calibración, por lo que se tara en cada sesión.',
    '**Verificación**: comprueba la escala con una masa conocida mediante la función «Verificar punto» de la vista «Monitor», sin modificar nada. Decide si la calibración sigue siendo válida.',
  ]);
  h.P('Como la escala no depende de la masa montada, la calibración se hace **sin motor ni hélice**: es más cómoda y segura, y permite colgar masas y hilos sin interferir con la hélice. Esta es la **calibración base**. El peso del motor y la hélice es una precarga constante que la tara elimina. Al inicio de cada sesión, con el montaje final, la **verificación rápida** confirma que la calibración base sigue siendo válida y detecta lo que la masa montada sí puede alterar: el contacto del vástago en reposo y la fricción de los rodamientos bajo carga. La Tabla {tab:operaciones} resume las tres operaciones.');
  h.Tab('operaciones', 'Operaciones sobre la medición', ['Operación', 'Qué modifica', 'Montaje', 'Frecuencia', 'Procedimiento'], [
    ['Calibración base', 'Escala y offset (EEPROM)', 'Sin motor ni hélice; cabezal en su configuración final', 'Según {sec:cal-cuando}', '{sec:cal-empuje} y {sec:cal-torque}'],
    ['Verificación rápida', 'Nada (comprueba la escala)', 'Con el motor y la hélice del ensayo', 'Inicio de cada sesión y al cambiar motor o hélice', '{sec:verif-rapida}'],
    ['Tara', 'Offset (memoria de trabajo)', 'Montaje del ensayo, motor detenido', 'Antes de cada grabación', '{sec:tara}'],
  ], [1800, 1800, 2300, 1900, 1560]);
  h.P('Las grabaciones conservan las cuentas crudas y la calibración usada, de modo que pueden recalibrarse después con el método *Channel.recalibrated* del paquete de Python. La incertidumbre resultante se evalúa según la guía GUM [@gum] ({sec:incertidumbre}).');
  h.H2('Cuándo calibrar, verificar o tarar', 'cal-cuando');
  h.Tab('cuando', 'Evento y operación requerida', ['Evento', 'Operación'], [
    ['Primera puesta en marcha del banco', 'Calibración base de ambos canales.'],
    ['Cambio de una celda, cambio de la celda de torque de cara (superior o inferior), cambio o reimpresión de A, B, C o D, cambio del vástago o del brazo r', 'Calibración base del canal afectado; en caso de duda, de ambos.'],
    ['Golpe, caída, sobrecarga o desmontaje del cabezal', 'Calibración base de ambos canales.'],
    ['Verificación rápida fuera de tolerancia', 'Calibración base del canal afectado.'],
    ['Un mes de uso desde la última calibración base', 'Calibración base de ambos canales.'],
    ['Reubicación o cambio del sensor infrarrojo', 'Comprobación de la velocidad ({sec:cal-electrica}).'],
    ['Inicio de una sesión de ensayos; cambio de motor o de hélice; transporte del banco', 'Verificación rápida ({sec:verif-rapida}), que incluye la tara.'],
    ['Antes de cada grabación; después del calentamiento; aviso de tara antigua en la aplicación', 'Tara ({sec:tara}).'],
  ], [5200, 4160]);
  h.P('Cambiar de motor o de hélice no exige una calibración base: basta con la verificación rápida y la tara, siempre que la celda de torque siga en la posición que corresponde al nuevo sentido de giro ({sec:orient-torque}).');
  h.H2('Preparar la calibración base', 'cal-prep');
  h.N([
    '**Gravedad local.** Calcular la gravedad del lugar con la ecuación {eq:grav} e introducirla en «Ajustes», campo «Gravedad local». El valor por defecto es la gravedad estándar (9,80665 m/s²), que puede diferir hasta 0,3 % del valor real.',
    '**Calentamiento.** Dejar la electrónica encendida al menos 10 minutos para estabilizar su temperatura.',
    '**Estado seguro.** Salida desarmada, batería desconectada y motor y hélice retirados. La aplicación rechaza la tara y la calibración con la salida armada.',
    '**Configuración del cabezal.** Confirmar que la celda de torque está en la cara que corresponde al sentido de giro que se va a medir ({sec:orient-torque}) y que el sentido se comprobó {ver:verif-sentido}. Calibrar con otra configuración invalida la escala.',
    '**Masas de referencia.** Usar pesas calibradas o masas estables (bolsas de tuercas, arena o recipientes con agua), pesarlas en la balanza de referencia y rotularlas con su masa medida.',
    '**Valores nominales.** En «Dispositivo», para cada celda confirmar el tipo («de barra» o «tipo S») e introducir su capacidad nominal real en kgf, el valor del fabricante y no uno de una lista fija; en la celda de torque, introducir además el brazo de torque real (30,5 mm de diseño) en el campo «Brazo de torque (mm)». Pulsar «Aplicar valores nominales» en cada celda para que la lectura en vivo quede cerca del valor real mientras se calibra.',
    '**Accesorios.** Preparar la palanca de calibración de torque: una barra rígida con dos agujeros separados 5,6 mm, que coinciden con el par de tornillos M3 que unen D con C en cada extremo de D (a 38,2 mm del eje del motor). La palanca se fija con esos mismos tornillos, más largos, en el extremo del lado donde se cuelga la masa, sin desmontar el motor; el punto de cuelgue queda a una distancia L medida desde el eje del motor, que se introduce en «Brazo de calibración (mm)». Para el empuje, preparar una orejeta fijada a D, un hilo de baja elasticidad y una polea de baja fricción.',
  ]);
  h.P('La gravedad local g, en m/s², se calcula a partir de la latitud φ y la altura h sobre el nivel del mar, en metros, con la fórmula de gravedad normal y la corrección de aire libre [@gravity]:', { anchor: 'gravedad', title: 'Gravedad local' });
  h.Eq('grav', 'g ≈ 9,780318 · (1 + 0,0053024 · sin^{2}φ − 0,0000058 · sin^{2}2φ) − 0,000003085 · h');
  h.P('Por ejemplo, a 50° de latitud y 1000 m de altura resulta g ≈ 9,8076 m/s². El error de la fórmula, del orden de 0,01 %, es despreciable frente a las demás fuentes de incertidumbre.');
  h.H2('Calibrar el canal de empuje', 'cal-empuje');
  h.P('Con el eje horizontal, el peso de una masa no actúa en la dirección del empuje. Hay dos métodos posibles:');
  h.B([
    '**Hilo y polea (recomendado).** Un hilo de baja elasticidad, sujeto a la orejeta de D, corre paralelo al eje hasta una polea de baja fricción fijada al bastidor, de la que cuelga la masa (Figura {fig:cal-empuje}). El hilo debe tirar en el mismo sentido del empuje en operación ({sec:orient-empuje}): hacia el brazo si la estela se aleja de la estructura, o hacia afuera en caso contrario. La fricción de la polea aparece como histéresis, por lo que se capturan puntos en carga y en descarga.',
    '**Eje vertical.** Se gira temporalmente el banco o el brazo para dejar el eje del motor vertical y se apoyan las masas sobre D mediante un soporte, en el sentido del empuje. Este método evita la polea, pero obliga a tarar de nuevo al volver a la posición horizontal (la escala no cambia).',
  ]);
  h.Fig('cal-empuje', 'dg_cal_empuje.png', 'Calibración del empuje con el eje horizontal: el hilo, sujeto a una orejeta de D, pasa por una polea y tira en el sentido del empuje en operación (en la figura, hacia el brazo).', 0.6, 280);
  h.N([
    'En «Dispositivo», sección «Calibración», elegir el canal de empuje. La «Relación de fuerza» es 1 cuando la masa actúa directamente en la dirección del empuje; si se usa una palanca, se introduce su relación.',
    'Con el hilo montado y sin masa, introducir 0 g y pulsar «Capturar punto». Mantener el banco quieto durante el tiempo de captura (3 s por defecto).',
    'Colgar cada masa, introducir su valor y capturar. Los puntos deben cubrir con margen el empuje máximo esperado de los ensayos sin superar el 80 % de FS; por ejemplo, 0, 500, 1000, 2000 y 3000 g, las masas que la aplicación sugiere por defecto y que son solo una guía. Una nueva captura con la misma masa reemplaza la anterior.',
    'Repetir las capturas en descarga (de la masa mayor a cero) para evaluar la histéresis.',
    'Revisar el ajuste según {sec:cal-criterios} y pulsar «Aplicar y guardar en la placa».',
  ]);
  h.H2('Calibrar el canal de torque', 'cal-torque');
  h.P('Con el eje horizontal, el torque se calibra de forma directa. La palanca de calibración se atornilla al extremo de D con los tornillos M3 de unión con C ({sec:cal-prep}) y recibe una masa colgada a una distancia L del eje. El torque de referencia es Q_{ref} = m · g · L, y la masa se cuelga del lado indicado en la Tabla {tab:torque-pos}: a la derecha (lado del brazo) con la celda superior y a la izquierda (lado del vástago) con la celda inferior, en la vista frontal. Con la masa en el lado equivocado, el vástago se separa de la celda y la lectura no cambia.');
  h.Warn('Importante', 'La palanca debe fijarse a D o a C, nunca al rotor ni al eje de la hélice: el rotor gira libremente respecto al estator y una palanca sobre él no transmite torque a la celda. En los motores de rotor externo, la campana exterior es el rotor.');
  h.N([
    'En «Dispositivo», sección «Calibración», elegir el canal de torque y confirmar que «Brazo de calibración (mm)» coincide con la distancia L medida.',
    'Montar la palanca nivelada, del lado que corresponde a la posición de la celda ({sec:orient-torque}). Su propio peso actúa como precarga y mantiene el vástago en contacto con la celda.',
    'Sin masa colgada, introducir 0 g y capturar el primer punto; así el torque del peso de la palanca queda incluido en el offset.',
    'Colgar cada masa y capturar. Con L = 100 mm, las masas que la aplicación sugiere por defecto, 100, 200 y 500 g, producen hasta 0,49 N·m y una fuerza de unos 16 N sobre la celda. Los puntos deben cubrir con margen el torque máximo esperado de los ensayos.',
    'Repetir las capturas en descarga, revisar el ajuste según {sec:cal-criterios} y pulsar «Aplicar y guardar en la placa».',
  ]);
  h.H2('Criterios de aceptación y verificaciones complementarias', 'cal-criterios');
  h.P('La aplicación informa el coeficiente de determinación R², la no linealidad (máximo error como porcentaje del intervalo calibrado) y el ruido de la lectura durante cada captura. Un montaje sano debe alcanzar R² superior a 0,9999 y no linealidad inferior a 0,1 % del intervalo calibrado. Valores peores suelen deberse a fricción, a un cable que tira del conjunto móvil ({sec:cables}), a un tornillo flojo o a una masa que toca algo. Una vez por calibración base se recomiendan además estas verificaciones, que se registran en el Anexo C:');
  h.B([
    '**Histéresis.** Diferencia entre las capturas en carga y en descarga para una misma masa; corresponde a fricción.',
    '**Repetibilidad.** Retirar y colocar una misma masa cinco veces y calcular la desviación estándar.',
    '**Fluencia.** Dejar la masa mayor durante 10 minutos y observar la variación de la lectura.',
    '**Diafonía.** La aplicación la mide durante la propia calibración base y la informa como porcentaje del fondo de escala ({sec:diafonia}).',
    '**Masa de control.** Una masa no usada en la calibración debe leerse dentro de la tolerancia esperada.',
  ]);
  h.H2('Diafonía entre empuje y torque', 'diafonia');
  h.P('El cabezal está diseñado para que el empuje no cargue la celda de torque y el torque no cargue la de empuje ({sec:trayectoria}). Sin embargo, la fricción de los rodamientos, un vástago que apoya descentrado, la tensión de un cable o una celda desalineada pueden acoplarlas. Se llama **diafonía** a la lectura que aparece en un canal cuando solo se carga el otro. Los bancos profesionales la caracterizan con una matriz de acoplamiento; en este banco se mide sin pasos adicionales, durante la calibración base: mientras el asistente captura los puntos de un canal, promedia también la lectura del otro.');
  h.P('Con ambas escalas ya calibradas, las lecturas T_{m} y Q_{m} se relacionan con los valores verdaderos T y Q mediante dos coeficientes:');
  h.Eq('dia-T', 'T_{m} = T + c_{TQ} · Q');
  h.Eq('dia-Q', 'Q_{m} = Q + c_{QT} · T');
  h.P('El coeficiente c_{QT}, en N·m/N, es la pendiente de la lectura de torque frente al empuje aplicado y se obtiene de la calibración de empuje; c_{TQ}, en N/(N·m), es la pendiente de la lectura de empuje frente al torque aplicado y se obtiene de la calibración de torque (Figura {fig:diafonia}). Para compararlos entre sí se expresan como porcentaje del fondo de escala del otro canal: c_{QT} · T_{FS} / Q_{FS} y c_{TQ} · Q_{FS} / T_{FS}. Si la diafonía es apreciable, la aplicación puede corregirla invirtiendo el sistema:');
  h.Eq('dia-inv', 'T = (T_{m} − c_{TQ} · Q_{m}) / (1 − c_{TQ} · c_{QT}),     Q = (Q_{m} − c_{QT} · T_{m}) / (1 − c_{TQ} · c_{QT})');
  h.Fig('diafonia', 'dg_diafonia.png', 'Medición de la diafonía con datos ilustrativos: a) lectura de torque durante la calibración de empuje; b) lectura de empuje durante la calibración de torque; a la derecha, el modelo y su corrección.', 1.0);
  h.Tab('dia-criterio', 'Criterio para la diafonía', ['Diafonía (% FS)', 'Interpretación', 'Acción'], [
    ['Menor que 0,5 %', 'Despreciable frente a las demás fuentes de error', 'Registrarla en el Anexo C; sin corrección.'],
    ['De 0,5 % a 2 %', 'Pequeña y sistemática', 'Activar «Corrección de diafonía» en «Dispositivo» y registrarla.'],
    ['Mayor que 2 %', 'Problema mecánico', 'Buscar fricción, tensión de cables ({sec:cables}), contacto del vástago o tornillos flojos; corregir y recalibrar antes de activar la corrección.'],
  ], [2000, 3000, 4360]);
  h.P('La corrección está desactivada por defecto, se aplica solo en el PC y nunca modifica la EEPROM de la placa. Las cuentas crudas siguen en el CSV y *session.json* indica si se aplicó, de modo que el paquete de Python puede rehacerla o deshacerla. La medición se repite con cada calibración base; si se recalibra un solo canal, la aplicación marca los coeficientes como desactualizados hasta una nueva medición.');
  h.H2('Calibrar velocidad', 'cal-electrica');
  h.P('La tensión y la corriente del PM03D no se calibran en campo: la aplicación usa la escala nominal de fábrica (resistencia de derivación de 500 µΩ del módulo Holybro y los LSB del chip detectado, INA226 o INA228), igual que hace un controlador de vuelo con su módulo de potencia. La vista «Monitor» muestra la lectura con su signo, sin recortar un valor negativo a cero, para poder distinguir una corriente invertida (polaridad del shunt) de un problema de escala. Si la tensión o la corriente se alejan de forma sistemática y repetible de un multímetro o pinza de referencia, sospechar primero del cableado o de una variante distinta de chip antes que de la escala. El canal de corriente puede tararse igual que los de empuje y torque {ver:tara}, por ejemplo para excluir el consumo de otro equipo que comparta la alimentación.');
  h.B([
    '**Velocidad.** Configurar los pulsos por vuelta en «Dispositivo» (una marca reflectiva equivale a 1) y comparar con un tacómetro manual a tres velocidades; el objetivo es un error menor que 1 % entre 1000 y 10 000 rpm. Si la lectura salta a baja velocidad, aumentar el período mínimo válido o ajustar el umbral del módulo observando su señal analógica.',
  ]);
  h.H2('Calibrar el ESC', 'cal-esc');
  h.P('Esta calibración no mide nada del banco: enseña al ESC el rango exacto de la señal que esta placa envía (los microsegundos de pulso mínimo y máximo configurados en «Dispositivo» → «Salida»), para que el 0 % y el 100 % de la aplicación coincidan con el reposo y el máximo del propio ESC. Es opcional: casi todos los ESC vienen de fábrica calibrados a un rango estándar (1000 a 2000 µs) que ya funciona sin este paso. Se repite si la placa se configuró con pulsos fuera de ese estándar, o si el ESC se cambia por uno de fabricante distinto.');
  h.Warn('Riesgo', 'El procedimiento envía la señal de acelerador a su máximo antes de conectar la batería al ESC. Retirar siempre la hélice y despejar la zona del eje del motor antes de empezar.');
  h.N([
    'En «Dispositivo» → «Calibración de ESC», con el modo de acelerador en «Placa de adquisición (PWM)» y la salida desarmada, pulsar «Iniciar calibración».',
    'Confirmar que la hélice está retirada y la zona despejada; el asistente arma la salida y lleva la señal al máximo configurado (100 % salvo que el límite de acelerador de «Ajustes» esté por debajo; en ese caso el asistente lo indica).',
    'Conectar la batería al ESC y esperar sus pitidos de confirmación (normalmente dos tonos), luego pulsar «Siguiente».',
    'El asistente lleva la señal a 0 %; esperar la confirmación final del ESC (otro pitido o una melodía corta) y pulsar «Finalizar». La salida queda desarmada.',
  ]);
  h.P('El paro físico y el botón de parada de la aplicación detienen el procedimiento en cualquier paso, igual que durante un ensayo normal ({sec:paro-fisico}).');
  h.H2('Tarar', 'tara');
  h.P('La tara fija el offset con la carga presente y no modifica la escala ({sec:cal-conceptos}). Se hace con el montaje del ensayo completo (motor, hélice, cables y precarga si la hay), la salida desarmada y el motor detenido.');
  h.N([
    'Confirmar que el vástago está en contacto con la celda de torque en reposo (paso 2 de {sec:verif-rapida}).',
    'Mantener el banco quieto y sin corrientes de aire.',
    'En la vista «Monitor», pulsar «Tarar» en la tarjeta de cada canal. La aplicación promedia 1 s de lectura y registra la tara como evento si hay una grabación en curso.',
    'Comprobar que ambas lecturas quedan en cero dentro del ruido.',
  ]);
  h.P('La tara no se guarda en la EEPROM; si después se pulsa «Guardar en la placa» en «Dispositivo», el offset tarado queda guardado junto con el resto de la configuración, lo que no altera la escala. La aplicación advierte al armar si la última tara supera el tiempo configurado en «Recordatorio de tara (min)» (10 min por defecto).');
  h.P('El canal de corriente también puede tararse, en su propia tarjeta de la vista «Monitor». Es útil cuando otro equipo comparte la misma alimentación y consume corriente que no debe contarse en la medición: tarar con ese consumo ya presente fija un cero de referencia que lo excluye, sin tocar la escala.');
  h.H2('Verificar con el montaje final', 'verif-rapida');
  h.P('La verificación rápida se hace al inicio de cada sesión, y al cambiar de motor o de hélice, con el montaje del ensayo. Requiere la salida desarmada y la batería desconectada, salvo en el paso de tara final.');
  h.N([
    '**Montaje.** Instalar el motor y la hélice del ensayo y comprobar que la celda de torque está en la posición que corresponde a su sentido de giro ({sec:orient-torque}).',
    '**Contacto del vástago y precarga.** Empujar suavemente el conjunto C, D y motor en el sentido del par de reacción y soltarlo: la lectura de torque debe subir de inmediato y volver al mismo valor. Si hay un recorrido muerto antes de que la lectura cambie, el vástago no toca la celda en reposo. Con la celda superior es habitual, porque el peso del vástago y de su tuerca tiende a separarlo de ella. En ese caso se fija a D una **precarga**: una masa pequeña, de unos 10 a 30 g, en el mismo lado donde se cuelga la masa de calibración ({sec:orient-torque}). La precarga permanece durante todo el ensayo y la tara la elimina.',
    '**Tara.** Tarar ambos canales {ver:tara}.',
    '**Torque.** Fijar la palanca de calibración al extremo de D con los tornillos M3 de unión con C, sin desmontar el motor ({sec:cal-prep}); tarar el canal de torque con la palanca puesta y colgar una masa que produzca un torque cercano al del ensayo. En la tarjeta de torque de la vista «Monitor», pulsar «Verificar punto…», introducir la masa y el brazo L: la aplicación promedia 3 s, calcula Q_{ref} = m · g · L y muestra la lectura, la diferencia y el resultado. Retirar la masa: la lectura debe volver a cero dentro del ruido. Retirar la palanca.',
    '**Empuje.** Si el hilo puede sujetarse a D y tirar en el sentido del empuje sin cruzar el disco de la hélice, colgar una masa y usar «Verificar punto…» en la tarjeta de empuje (referencia m · g). Si no es posible, este paso se hace antes de montar la hélice, con el motor ya instalado: la masa de la hélice no altera la escala de empuje.',
    '**Criterio.** La verificación se aprueba si la diferencia no supera el 0,5 % del valor aplicado o la no linealidad registrada en la última calibración base, lo que sea mayor; la aplicación muestra «aprobada» o «fuera de tolerancia». Si no se aprueba, se hace la calibración base del canal afectado ({sec:cal-empuje} o {sec:cal-torque}).',
    '**Registro y tara final.** Cada verificación se guarda como evento con la masa, la referencia, la lectura, la diferencia y el resultado, en la grabación en curso o, si no hay una, en el registro de la sesión; la vista «Dispositivo» muestra la última de cada celda. Conectar la batería con la salida desarmada y tarar de nuevo {ver:tara}, porque los cables de potencia pueden desplazar el cero.',
  ]);
  h.H2('Deriva de cero', 'deriva');
  h.P('Como la deriva térmica de cero de estas celdas es del orden de 0,05 % FS/°C, se recomienda registrar también la lectura con el motor detenido al final de cada ensayo, sin tarar de nuevo. La diferencia entre el cero inicial y el final cuantifica la deriva ocurrida durante la prueba y forma parte de la validación del ensayo ({sec:validacion}). Si la deriva es apreciable frente a la resolución requerida, se prolonga el calentamiento, se espera a que el motor y el ESC recuperen la temperatura entre ensayos o se acortan las grabaciones.');
};

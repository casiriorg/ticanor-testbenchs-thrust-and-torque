# Fe de erratas del manual v1.3.2

Diferencias conocidas entre el manual v1.3.2 y el software. Cada entrada indica la sección del manual, lo que dice,
lo correcto y la versión del software en que cambió. Se incorporan al texto en la siguiente edición del manual.

El texto fuente (`src/c2_*.js`) está al día con el código actual, un poco por delante de la versión 1.3.4
(incluye el indicador de carga de batería con química y número de celdas seleccionables, aún sin etiqueta de
versión porque no se ha etiquetado una 1.3.5); estas erratas cubren el `.docx`/`.pdf` compilados, que siguen en
la edición 1.3.2 porque este entorno no tiene LibreOffice (`soffice`) para regenerarlos (ver `src/README.md`).

| Sección | Dice | Debe decir | Versión |
|---|---|---|---|
| «Calibrar velocidad» (capítulo de calibración) | Una lectura de corriente negativa se recorta a cero. | La lectura se muestra con su signo, sin recortar: un recorte podía ocultar una corriente con el shunt invertido en vez de mostrarla. | 1.3.3 |
| «Tarar» (capítulo de calibración) | No menciona el canal de corriente. | El canal de corriente también puede tararse, para excluir el consumo de otro equipo que comparta la alimentación. | 1.3.3 |
| «Estructura del repositorio y cambios» | Tabla de cambios hasta la versión 1.3.2. | Cinco filas más hasta la 1.3.4: la corrección de la identificación del chip del PM03D, la tara de corriente, el acelerómetro GY-91, el panel de espectro con frecuencia al pasar el mouse y paleta alternativa, los cambios de la vista «Grabaciones» y el nuevo ícono de la aplicación. | 1.3.3, 1.3.4 |
| Tabla de electrónica (lista de elementos) | Solo menciona el MPU6050 (GY-521). | El GY-91 (MPU9250 o MPU9255) es intercambiable en los mismos conectores, identificado automáticamente, para un ancho de banda mayor a los ≈260 Hz del MPU6050. | 1.3.4 |
| «Consigna manual» (capítulo de operación) | Ajustar la consigna con el deslizador o los botones de ±1 % y ±5 %. | Esos botones de paso nunca existieron en la interfaz: solo hay un deslizador y, junto a él, un botón que la vuelve a 0 % y aborta el perfil en curso. | (error del texto, no ligado a una versión) |
| Manejo de baterías LiPo (capítulo de cuidados) | No menciona el indicador de carga de la vista «Monitor». | La vista «Monitor» estima el porcentaje de carga junto a la tensión, a partir de la química y el número de celdas elegidos en dos menús desplegables; conviene fijar el número real de celdas en vez de «Auto» cerca del vacío del paquete. | sin etiquetar (posterior a 1.3.4) |
| Figuras de la interfaz («Monitor», «Grabaciones», «Dispositivo», diálogos, montaje) | Capturas de una versión anterior de la interfaz. | Las figuras fuente en `docs/images/ui_*.png` se regeneraron de nuevo contra el código actual (indicador de batería, botón de reinicio del acelerador junto al deslizador, «Perfil de prueba» con el botón de ejecutar junto al título); solo el `.docx`/`.pdf` compilado conserva las capturas antiguas. `ui_monitor_real.png` sigue pendiente: requiere la placa física. | sin etiquetar (posterior a 1.3.4) |
| «Preparación y alistamiento del ensayo» (capítulo de operación) | No muestra la vista «Ajustes». | Se agregó la Figura ui-settings (`ui_settings.png`), junto al paso de revisión de límites. | sin etiquetar (posterior a 1.3.4) |
| «Interfaz de usuario» (capítulo de arquitectura), pie de la Figura ui-device | «La Figura {fig:ui-device} corresponde a la versión 0.1; en la versión 1.3 la vista incluye además los canales nuevos.» | Esa nota quedó obsoleta: la figura ya es la captura actual, no la de la versión 0.1. Se eliminó la frase. | (error del texto, no ligado a una versión) |

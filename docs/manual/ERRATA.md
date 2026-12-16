# Fe de erratas del manual v1.3.2

Diferencias conocidas entre el manual v1.3.2 y el software. Cada entrada indica la sección del manual, lo que dice,
lo correcto y la versión del software en que cambió. Se incorporan al texto en la siguiente edición del manual.

El texto fuente (`src/c2_*.js`) ya está al día con la versión 1.3.4; estas erratas cubren el `.docx`/`.pdf`
compilados, que siguen en la edición 1.3.2 porque este entorno no tiene LibreOffice (`soffice`) para
regenerarlos (ver `src/README.md`).

| Sección | Dice | Debe decir | Versión |
|---|---|---|---|
| «Calibrar velocidad» (capítulo de calibración) | Una lectura de corriente negativa se recorta a cero. | La lectura se muestra con su signo, sin recortar: un recorte podía ocultar una corriente con el shunt invertido en vez de mostrarla. | 1.3.3 |
| «Tarar» (capítulo de calibración) | No menciona el canal de corriente. | El canal de corriente también puede tararse, para excluir el consumo de otro equipo que comparta la alimentación. | 1.3.3 |
| «Estructura del repositorio y cambios» | Tabla de cambios hasta la versión 1.3.2. | Cinco filas más hasta la 1.3.4: la corrección de la identificación del chip del PM03D, la tara de corriente, el acelerómetro GY-91, el panel de espectro con frecuencia al pasar el mouse y paleta alternativa, los cambios de la vista «Grabaciones» y el nuevo ícono de la aplicación. | 1.3.3, 1.3.4 |
| Tabla de electrónica (lista de elementos) | Solo menciona el MPU6050 (GY-521). | El GY-91 (MPU9250 o MPU9255) es intercambiable en los mismos conectores, identificado automáticamente, para un ancho de banda mayor a los ≈260 Hz del MPU6050. | 1.3.4 |
| Figuras de la interfaz («Monitor», «Grabaciones», «Ajustes», diálogos) | Capturas de una versión anterior de la interfaz (sin la imagen de marca actual, con el indicador de armado junto al botón de driver en vez de junto a «PARO», sin la miniatura de perfil ni los íconos de reproducción/exportación en «Grabaciones»). | Las figuras fuente en `docs/images/ui_*.png` ya están actualizadas a la 1.3.4; solo el `.docx`/`.pdf` compilado conserva las capturas antiguas. | 1.3.4 |

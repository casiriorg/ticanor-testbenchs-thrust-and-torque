# Fe de erratas del manual v1.3.2

Diferencias conocidas entre el manual v1.3.2 y el software. Cada entrada indica la sección del manual, lo que dice,
lo correcto y la versión del software en que cambió. Se incorporan al texto en la siguiente edición del manual.

El texto fuente (`src/c2_*.js`) ya está al día con la versión 1.3.3; estas erratas cubren el `.docx`/`.pdf`
compilados, que siguen en la edición 1.3.2 porque este entorno no tiene LibreOffice (`soffice`) para
regenerarlos (ver `src/README.md`).

| Sección | Dice | Debe decir | Versión |
|---|---|---|---|
| «Calibrar velocidad» (capítulo de calibración) | Una lectura de corriente negativa se recorta a cero. | La lectura se muestra con su signo, sin recortar: un recorte podía ocultar una corriente con el shunt invertido en vez de mostrarla. | 1.3.3 |
| «Tarar» (capítulo de calibración) | No menciona el canal de corriente. | El canal de corriente también puede tararse, para excluir el consumo de otro equipo que comparta la alimentación. | 1.3.3 |
| «Estructura del repositorio y cambios» | Tabla de cambios hasta la versión 1.3.2. | Dos filas más: la corrección de la identificación del chip del PM03D (INA228 confundido con INA226) y la tara de corriente. | 1.3.3 |

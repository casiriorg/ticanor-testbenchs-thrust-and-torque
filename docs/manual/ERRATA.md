# Fe de erratas del manual

Diferencias conocidas entre el `.docx`/`.pdf` compilados y el texto fuente (`src/c2_*.js`), cuando este
entorno no tiene LibreOffice (`soffice`) para regenerarlos de inmediato (ver `src/README.md`). Cada entrada
indica la sección del manual, lo que dice, lo correcto y la versión del software en que cambió. Se incorporan
al texto en la siguiente recompilación.

El `.docx`/`.pdf` se recompilaron para la versión 1.3.5: no hay diferencias conocidas por ahora.

## Limitación conocida de la recompilación

El script de numeración de páginas (`src/pages2.py`) busca, en el texto extraído del PDF, la primera línea de
cada título, figura y tabla para asignarle un número de página. Cinco tablas de título largo (por ejemplo
«Módulos del firmware» o «Archivos de una grabación») quedan fuera de esa búsqueda porque su título se parte en
dos líneas al maquetarse: sus referencias cruzadas («Tabla {tab:firmware}», etc.) pueden mostrar un número de
página incorrecto o en blanco en el documento compilado. El contenido de esas tablas es correcto; solo el
número de página de la referencia puede fallar. No se ha intentado corregir el script para este caso, poco
frecuente y sin efecto en el contenido.

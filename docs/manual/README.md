# Manual técnico (español)

`Manual_Tecnico_Ticanor_Testbench_v1.3.5.docx` (editable, compatible con Google Docs) y su versión PDF: introducción,
objetivos, marco conceptual (relación empuje y torque, eficiencias de hélice y motor), características técnicas,
arquitectura, esquemático y diagramas, listado de elementos, ensamblaje (placa de interfaz, gestión de cables y
jaula), seguridad (paro físico, cortes por corriente y tensión), cuidados, calibración (incluida la diafonía),
operación (perfiles de prueba suavizados, verificación de un punto, exportación compatible con Tyto), integración
de sensores y mejoras pendientes (incluida la PCB).

Describe el cabezal BP1 y la versión 1.3.5 de la aplicación y del firmware. Las figuras están en `docs/images/`.

`src/` contiene el generador del manual (docx-js, dos pasadas con LibreOffice para numerar páginas). Si el código se
aparta de lo descrito, corregir el texto en `src/c2_*.js` y regenerar (ver `src/README.md`), o anotar la diferencia
en `ERRATA.md` hasta la siguiente edición.

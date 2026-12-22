# Mi Control Sintrom

Aplicación web instalable para consultar y registrar la pauta prescrita, el INR,
la tensión arterial y el peso. Incluye la media general y de las tres últimas
tomas de tensión, además del peso medio y el número de registros.

## Instalar en Android

1. Abre `https://ernesgarciah-debug.github.io/mi-control-sintrom/` en Chrome.
2. Abre el menú ⋮ y elige **Instalar aplicación** o **Añadir a pantalla de inicio**.
3. Abre la app desde el nuevo icono y carga/revisa la pauta que te haya indicado
   tu equipo médico.

La primera visita requiere conexión a Internet. Después, las páginas y recursos
principales se guardan para poder abrir la app sin conexión. La lectura OCR de
imágenes necesita Internet para cargar Tesseract.js.

## Datos y uso seguro

- Los registros se guardan localmente en el almacenamiento del navegador de ese
  móvil; no se sincronizan con este repositorio ni con un servidor.
- Usa **Descargar copia** periódicamente. Borrar los datos del navegador o
  desinstalar la app puede eliminar los registros locales.
- La app no calcula ni cambia la dosis prescrita. Revisa las fechas y dosis
  reconocidas antes de guardar una pauta y sigue siempre las indicaciones de tu
  profesional sanitario.
- Los avisos no están garantizados si la app está cerrada.

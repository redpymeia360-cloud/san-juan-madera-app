# San Juan Madera APP - Demo para GitHub Pages

Web APP estática para presentar a Juan y mostrar una propuesta comercial de venta online de madera, arcillas y revestimientos en todo Chile.

## Incluye

- Catálogo digital con productos precargados desde los Excel subidos.
- Cotizador automático con subtotal neto, descuento, IVA 19%, despacho y total.
- Formulario de cliente, empresa, WhatsApp, correo, región y proyecto.
- Panel administrador con clave.
- CRUD de productos: agregar, editar y eliminar.
- Carga de precios desde Excel usando el botón "Subir Excel".
- Vendedores con código comercial.
- Reporte de cotizaciones, ventas, vendedor y total cotizado.
- Exportación de respaldo JSON y CSV.
- PWA instalable como APP desde el navegador.

## Acceso administrador demo

Usuario: admin@sanjuan.cl  
Clave: SANJUAN2026

## Nombre recomendado del repositorio

san-juan-madera-app

## Cómo subir a GitHub Pages

1. Crear repositorio en GitHub llamado `san-juan-madera-app`.
2. Subir todos los archivos de esta carpeta, no subir la carpeta completa dentro de otra carpeta.
3. Ir a Settings > Pages.
4. En Source seleccionar `Deploy from a branch`.
5. Branch: `main` y carpeta `/root`.
6. Guardar y abrir la URL pública que entregue GitHub Pages.

## Importante

Esta versión funciona como demo estática en GitHub Pages. Los datos se guardan en el navegador con LocalStorage. Para que Juan y todos los vendedores vean la misma información en tiempo real desde distintos dispositivos, se debe conectar una base de datos real como Supabase, Firebase o MySQL con backend.

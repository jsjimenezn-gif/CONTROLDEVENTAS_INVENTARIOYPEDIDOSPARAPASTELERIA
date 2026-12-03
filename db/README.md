# Base de datos (Supabase / PostgreSQL)

Los scripts de `migrations/` reconstruyen toda la base de datos desde cero.
Se ejecutan **en orden numérico**, uno por uno, en el **SQL Editor** de Supabase.
Cada archivo se ejecuta **una sola vez**.

| Archivo | Contenido |
|---|---|
| `001_perfiles_e_insumos.sql` | Perfiles y roles, insumos con costo unitario calculado, historial de precios |
| `002_recetas.sql` | Recetas, ingredientes, presentaciones, validación de unidades y guardado transaccional |
| `003_adicionales_y_precios.sql` | Catálogo de adicionales y precios por cantidad (unidad, docena, mayor) |
| `004_configuracion_empresa.sql` | Datos de la empresa (una fila) y almacenamiento del logo |
| `005_clientes_y_anticipo.sql` | Clientes (teléfono único) y anticipo estándar |
| `006_cotizaciones.sql` | Cotizaciones con copia histórica, estados y totales calculados en el servidor |
| `007_ventas_pagos_auditoria.sql` | Ventas, pagos, anulaciones, auditoría y métodos de pago |
| `008_gastos.sql` | Gastos con anulación y auditoría |
| `009_seguridad_es_miembro.sql` | Solo los usuarios con perfil pueden leer datos |
| `010_eliminar_productos.sql` | Retira la tabla `productos` de las primeras pruebas |
| `011_inventario.sql` | Kardex de movimientos, compras, mermas, conteos físicos y descuento de insumos por producción |
| `012_whatsapp_chats.sql` | Chats de WhatsApp en el panel (requiere el servicio de `whatsapp/`) |

## Instalación en un proyecto nuevo de Supabase

1. Crear el proyecto en supabase.com.
2. En **Authentication > Providers > Email**, desactivar **Allow new users to sign up**.
3. En **Authentication > Users**, crear el usuario administrador.
4. Ejecutar `001` a `012` en orden. El `001` convierte en administrador a los usuarios
   que ya existan; si el usuario se crea después, volver a ejecutar solo su `INSERT` en `profiles`.
5. Copiar la URL del proyecto y la clave **anon** a `.env.local` (ver el README principal).
6. Opcional, solo en un proyecto de pruebas: ejecutar `seed/demo.sql` para cargar datos ficticios.

## Decisiones de diseño

- **Seguridad por filas (RLS)** en todas las tablas; el administrador gestiona y solo los usuarios con perfil leen.
- **Operaciones críticas en funciones transaccionales** (`guardar_receta`, `guardar_cotizacion`,
  `convertir_cotizacion_en_venta`, `registrar_pago`, `anular_pago`, `anular_venta`,
  `registrar_compra_insumo`, `registrar_merma_insumo`, `ajustar_stock_insumo`, `registrar_produccion`): se guarda todo o nada.
- **Copia histórica**: cotizaciones y ventas guardan sus propios precios y costos; cambiar una receta o
  un insumo no altera documentos ya emitidos.
- **Nada se borra**: ventas, pagos y gastos se anulan con motivo, y los cambios importantes quedan en `auditoria`.
- **Montos protegidos por triggers**: los montos de una venta y de un pago no se pueden modificar.

-- 010: elimina la tabla "productos" de las primeras pruebas del proyecto
-- (la receta es el producto). En una instalación nueva no hace nada.
-- Ejecutar solo después de haber retirado la pantalla Productos de la aplicación.

drop table if exists public.productos cascade;

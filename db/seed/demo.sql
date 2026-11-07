-- Datos de DEMOSTRACIÓN (ficticios) para probar el sistema.
-- Ejecutar solo en un proyecto de pruebas, después de las migraciones 001 a 009.
-- No ejecutar en una base con datos reales.

-- Insumos (el costo por gramo, mililitro o unidad se calcula solo)
insert into public.insumos (nombre, categoria, precio_compra, cantidad_comprada, unidad_compra) values
  ('Harina sin preparar', 'Secos', 25.00, 5, 'kg'),
  ('Azúcar rubia', 'Secos', 4.50, 1, 'kg'),
  ('Huevos', 'Frescos', 9.00, 12, 'unidad'),
  ('Leche fresca', 'Lácteos', 4.80, 1, 'l'),
  ('Aceite vegetal', 'Secos', 7.50, 1, 'l'),
  ('Polvo de hornear', 'Secos', 12.00, 1, 'kg');

-- Adicionales de ejemplo
insert into public.adicionales (nombre, categoria, costo_unitario, precio_cliente) values
  ('Velas', 'Decoración', 0.50, 1.00),
  ('Caja para torta', 'Empaque', 3.00, 6.00);

-- Clientes de ejemplo
insert into public.clientes (nombre, telefono, direccion_entrega) values
  ('Cliente Demo Uno', '999 000 001', 'Dirección de ejemplo 123'),
  ('Cliente Demo Dos', '999 000 002', null);

-- Receta de ejemplo con sus ingredientes
select public.guardar_receta(
  null,
  jsonb_build_object(
    'nombre', 'Keke de vainilla (demo)',
    'categoria', 'Kekes',
    'descripcion', 'Receta de demostración',
    'rendimiento', 1,
    'unidad_rendimiento', 'keke',
    'mano_obra', 6,
    'costo_electricidad', 0.5,
    'costo_gas', 1,
    'margen_objetivo', 40,
    'precio_venta_unidad', 28,
    'estado', 'activa'
  ),
  jsonb_build_array(
    jsonb_build_object('insumo_id', (select id from public.insumos where nombre = 'Harina sin preparar'), 'cantidad', 300, 'unidad', 'g'),
    jsonb_build_object('insumo_id', (select id from public.insumos where nombre = 'Azúcar rubia'), 'cantidad', 200, 'unidad', 'g'),
    jsonb_build_object('insumo_id', (select id from public.insumos where nombre = 'Huevos'), 'cantidad', 3, 'unidad', 'unidad'),
    jsonb_build_object('insumo_id', (select id from public.insumos where nombre = 'Leche fresca'), 'cantidad', 200, 'unidad', 'ml'),
    jsonb_build_object('insumo_id', (select id from public.insumos where nombre = 'Aceite vegetal'), 'cantidad', 100, 'unidad', 'ml'),
    jsonb_build_object('insumo_id', (select id from public.insumos where nombre = 'Polvo de hornear'), 'cantidad', 10, 'unidad', 'g')
  )
);

-- Precios por cantidad de la receta de ejemplo
select public.guardar_precios_receta(
  (select id from public.recetas where nombre = 'Keke de vainilla (demo)'),
  28,
  '[
    {"etiqueta": "Media docena", "cantidad_minima": 6, "precio_unitario": 26},
    {"etiqueta": "Docena", "cantidad_minima": 12, "precio_unitario": 24}
  ]'::jsonb
);

# DELIMILI - Sistema de gestión de pastelería

![CI](https://github.com/jsjimenezn-gif/CONTROLDEVENTAS_INVENTARIOYPEDIDOSPARAPASTELERIA/actions/workflows/ci.yml/badge.svg)

Aplicación web para controlar el negocio de una pastelería: **recetas y costos**, cotizaciones en PDF,
clientes, ventas con pagos, gastos y reportes de ganancias. Funciona en computador, tableta y celular.

> Proyecto de portafolio en evolución: aplicación React con base de datos PostgreSQL en Supabase,
> y una API en Java (Spring Boot) desplegada en Azure como siguiente etapa (ver [Hoja de ruta](#hoja-de-ruta)).

## Qué hace

- **Insumos**: precio de compra, conversión automática de unidades (kg/g, l/ml, unidades) y historial de precios.
- **Recetas**: ingredientes con su costo, mano de obra y costos indirectos; se pueden preparar en múltiplos
  (x2, x3...) y las cantidades y costos se recalculan al instante.
- **Calculadora de costos** por cantidad de producción, con adicionales (velas, cajas, decoraciones).
- **Precios de venta** por unidad, docena y mayor, con ganancia, margen y recargo.
- **Cotizaciones** con número único, estados (borrador, enviada, aceptada, rechazada, vencida), anticipo,
  descuentos y **PDF** con logo y datos del negocio.
- **Ventas**: conversión de una cotización aceptada, pagos parciales por distintos métodos, anulaciones con motivo.
- **Clientes** con historial de compras, cotizaciones y saldo pendiente.
- **Gastos** y **reportes** con gráficos, ganancia bruta y neta, comparación de períodos y exportación a **Excel** y **PDF**.
- **Dashboard** con ventas del día, semana y mes, productos más vendidos y alertas de stock.

## Capturas

<!-- Agregar capturas o un GIF en docs/img/ con datos de demostración (sin datos reales) -->
| Dashboard | Receta con ingredientes | Cotización en PDF |
|---|---|---|
| ![Dashboard](docs/img/dashboard.png) | ![Receta](docs/img/receta.png) | ![Cotización](docs/img/cotizacion.png) |

## Arquitectura

```mermaid
flowchart LR
  U[Navegador o celular] -->|HTTPS| W[React + TypeScript<br/>Netlify]
  W -->|supabase-js + JWT| S[(Supabase)]
  S --> A[Auth]
  S --> P[(PostgreSQL<br/>RLS, funciones, triggers)]
  S --> T[Storage: logo]
```

## Modelo de datos (resumen)

```mermaid
erDiagram
  CLIENTES ||--o{ COTIZACIONES : solicita
  CLIENTES ||--o{ VENTAS : compra
  COTIZACIONES ||--|{ COTIZACION_ITEMS : contiene
  COTIZACIONES ||--o{ COTIZACION_ADICIONALES : incluye
  COTIZACIONES ||--o| VENTAS : "se convierte en"
  VENTAS ||--|{ VENTA_ITEMS : contiene
  VENTAS ||--o{ VENTA_ADICIONALES : incluye
  VENTAS ||--o{ PAGOS : recibe
  RECETAS ||--|{ RECETA_INGREDIENTES : usa
  RECETAS ||--o{ RECETA_PRECIOS : "precios por cantidad"
  INSUMOS ||--o{ RECETA_INGREDIENTES : "se usa en"
  INSUMOS ||--o{ HISTORIAL_PRECIOS_INSUMOS : registra
  ADICIONALES ||--o{ COTIZACION_ADICIONALES : "se copia a"
```

## Decisiones técnicas

- **Precisión decimal**: los cálculos de dinero usan `decimal.js` (sin errores de redondeo) y la base usa `numeric`.
  Las reglas de cálculo están centralizadas en `src/utils` y cubiertas por pruebas automáticas.
- **Seguridad por filas (RLS)** en todas las tablas, registro de usuarios cerrado y permisos validados en la base de datos,
  no solo ocultando botones.
- **Operaciones atómicas**: guardar una receta o una cotización, convertirla en venta y registrar un pago se hacen
  en funciones transaccionales de PostgreSQL (se guarda todo o nada).
- **Trazabilidad**: cotizaciones y ventas conservan una copia de los precios y costos del momento; nada se borra
  (se anula con motivo) y los cambios importantes quedan en una tabla de auditoría.
- **Integración continua**: GitHub Actions ejecuta las pruebas y compila el proyecto en cada subida.

## Tecnologías

React 19 + TypeScript, Tailwind CSS, Supabase (PostgreSQL, Auth, Storage), Recharts, jsPDF, SheetJS (xlsx),
decimal.js, Jest, GitHub Actions, Netlify.

## Ejecutar en local

1. Instalar [Node.js](https://nodejs.org) (versión LTS).
2. `npm install`
3. Copiar `.env.example` como `.env.local` y completar con los datos de tu proyecto de Supabase:
   - `REACT_APP_SUPABASE_URL`
   - `REACT_APP_SUPABASE_ANON_KEY` (clave pública `anon`; nunca usar la `service_role`)
4. Crear la base de datos con los scripts de [`db/`](db/README.md).
5. `npm start` y abrir http://localhost:3000

## Pruebas

```bash
npm test -- --watchAll=false
```

Cubren conversiones de unidades, costos de recetas, producción por cantidad, precios por escala,
cotizaciones (descuentos, impuestos, anticipos), ventas, reportes y gastos.

## Estructura

```
src/
  pages/        Pantallas
  components/   Formularios y ventanas reutilizables
  services/     Consultas a Supabase
  hooks/        Carga de datos
  utils/        Fórmulas, exportaciones (PDF, Excel) y pruebas
  types/        Tipos de datos
  context/      Sesión y configuración de la empresa
  layout/       Menú y barra superior
db/
  migrations/   Scripts SQL ordenados
  seed/         Datos de demostración ficticios
```

## Hoja de ruta

- [ ] API en Java (Spring Boot) con migraciones Flyway, pruebas de integración y Docker.
- [ ] Despliegue en Azure con GitHub Actions.
- [ ] Migración a Vite y rediseño visual minimalista.
- [ ] Control de inventario (compras, stock, mermas) y órdenes de producción.
- [ ] Roles y permisos para empleados.
- [ ] Soporte para varios negocios (multiempresa).

## Licencia

Todos los derechos reservados. El código se publica con fines de demostración y no puede reutilizarse
ni distribuirse sin autorización.

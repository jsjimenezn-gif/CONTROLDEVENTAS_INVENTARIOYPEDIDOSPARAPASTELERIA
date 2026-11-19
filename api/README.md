# DELIMILI API (Java + Spring Boot)

API REST del sistema DELIMILI. Primera etapa: cálculos de costos y cotizaciones con `BigDecimal`,
validación de datos, errores en formato estándar (ProblemDetail) y pruebas automáticas.

## Estructura

- `dominio/`: reglas de negocio puras (sin Spring), fáciles de probar.
- `web/`: controladores, solicitudes/respuestas y manejo de errores.

## Ejecutar

```bash
./mvnw spring-boot:run      # en Windows PowerShell: .\mvnw spring-boot:run
```

- Salud: http://localhost:8080/api/salud y http://localhost:8080/actuator/health
- Precio objetivo: `GET /api/calculos/precio-objetivo?costo=30&margen=40`
- Totales de una cotización: `POST /api/calculos/cotizacion` (JSON)

## Pruebas

```bash
./mvnw test
```

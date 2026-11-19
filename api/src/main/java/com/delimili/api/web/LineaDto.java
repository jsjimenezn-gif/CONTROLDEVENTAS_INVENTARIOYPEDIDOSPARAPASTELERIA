package com.delimili.api.web;

import com.delimili.api.dominio.Cotizaciones;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

/** Una línea de la cotización (producto o adicional) tal como llega en la solicitud. */
public record LineaDto(
        @NotNull(message = "La cantidad es obligatoria")
        @DecimalMin(value = "0", inclusive = false, message = "La cantidad debe ser mayor a 0")
        BigDecimal cantidad,

        @NotNull(message = "El precio unitario es obligatorio")
        @DecimalMin(value = "0", message = "El precio unitario no puede ser negativo")
        BigDecimal precioUnitario,

        @NotNull(message = "El costo unitario es obligatorio")
        @DecimalMin(value = "0", message = "El costo unitario no puede ser negativo")
        BigDecimal costoUnitario) {

    public Cotizaciones.Linea aDominio() {
        return new Cotizaciones.Linea(cantidad, precioUnitario, costoUnitario);
    }
}

package com.delimili.api.web;

import com.delimili.api.dominio.Cotizaciones;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.List;

/** Solicitud para calcular los totales de una cotización. */
public record CotizacionRequest(
        @NotEmpty(message = "Agrega al menos un producto")
        @Valid
        List<LineaDto> productos,

        @Valid
        List<LineaDto> adicionales,

        @NotNull(message = "Indica el tipo de descuento (MONTO o PORCENTAJE)")
        Cotizaciones.TipoDescuento descuentoTipo,

        @NotNull(message = "Indica el valor del descuento")
        @DecimalMin(value = "0", message = "El descuento no puede ser negativo")
        BigDecimal descuentoValor,

        @NotNull(message = "Indica el costo de entrega")
        @DecimalMin(value = "0", message = "El costo de entrega no puede ser negativo")
        BigDecimal costoEntrega,

        @NotNull(message = "Indica el porcentaje de impuesto")
        @DecimalMin(value = "0", message = "El impuesto no puede ser negativo")
        @DecimalMax(value = "100", message = "El impuesto no puede superar el 100 %")
        BigDecimal impuestoPorcentaje,

        @NotNull(message = "Indica el porcentaje de anticipo")
        @DecimalMin(value = "0", message = "El anticipo no puede ser negativo")
        @DecimalMax(value = "100", message = "El anticipo no puede superar el 100 %")
        BigDecimal anticipoPorcentaje) {

    public Cotizaciones.Datos aDominio() {
        return new Cotizaciones.Datos(
                productos.stream().map(LineaDto::aDominio).toList(),
                adicionales == null ? List.of() : adicionales.stream().map(LineaDto::aDominio).toList(),
                descuentoTipo,
                descuentoValor,
                costoEntrega,
                impuestoPorcentaje,
                anticipoPorcentaje);
    }
}

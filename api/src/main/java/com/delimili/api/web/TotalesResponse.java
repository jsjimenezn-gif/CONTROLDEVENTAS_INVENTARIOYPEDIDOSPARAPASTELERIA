package com.delimili.api.web;

import com.delimili.api.dominio.Cotizaciones;
import java.math.BigDecimal;
import java.math.RoundingMode;

/** Respuesta con los totales de la cotización, redondeados a 2 decimales para presentarlos. */
public record TotalesResponse(
        BigDecimal subtotal,
        BigDecimal descuento,
        BigDecimal entrega,
        BigDecimal impuesto,
        BigDecimal total,
        BigDecimal anticipo,
        BigDecimal saldo,
        BigDecimal costoTotal,
        BigDecimal ingresoNeto,
        BigDecimal ganancia,
        BigDecimal margenPct) {

    private static BigDecimal dos(BigDecimal valor) {
        return valor == null ? null : valor.setScale(2, RoundingMode.HALF_UP);
    }

    public static TotalesResponse de(Cotizaciones.Totales t) {
        return new TotalesResponse(
                dos(t.subtotal()), dos(t.descuento()), dos(t.entrega()), dos(t.impuesto()),
                dos(t.total()), dos(t.anticipo()), dos(t.saldo()), dos(t.costoTotal()),
                dos(t.ingresoNeto()), dos(t.ganancia()), dos(t.margenPct()));
    }
}

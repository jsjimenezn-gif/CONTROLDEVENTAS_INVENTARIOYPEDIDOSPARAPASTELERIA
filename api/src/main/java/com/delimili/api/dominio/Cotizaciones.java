package com.delimili.api.dominio;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;

/**
 * Cálculo de los totales de una cotización. Sigue la misma regla que la base de datos
 * y que la aplicación web: cada línea y cada monto monetario se redondea a centavos.
 */
public final class Cotizaciones {

    private static final MathContext MC = MathContext.DECIMAL128;
    private static final BigDecimal CIEN = BigDecimal.valueOf(100);

    private Cotizaciones() {
    }

    public enum TipoDescuento { MONTO, PORCENTAJE }

    public record Linea(BigDecimal cantidad, BigDecimal precioUnitario, BigDecimal costoUnitario) {
    }

    public record Datos(List<Linea> productos, List<Linea> adicionales, TipoDescuento descuentoTipo,
                        BigDecimal descuentoValor, BigDecimal costoEntrega,
                        BigDecimal impuestoPorcentaje, BigDecimal anticipoPorcentaje) {
    }

    public record Totales(BigDecimal subtotal, BigDecimal descuento, BigDecimal entrega, BigDecimal impuesto,
                          BigDecimal total, BigDecimal anticipo, BigDecimal saldo, BigDecimal costoTotal,
                          BigDecimal ingresoNeto, BigDecimal ganancia, BigDecimal margenPct) {
    }

    /** Total de una línea: cantidad x precio, redondeado a centavos. */
    public static BigDecimal totalLinea(BigDecimal cantidad, BigDecimal precioUnitario) {
        return cantidad.multiply(precioUnitario).setScale(2, RoundingMode.HALF_UP);
    }

    private static BigDecimal porcentaje(BigDecimal base, BigDecimal pct) {
        return base.multiply(pct).divide(CIEN, MC).setScale(2, RoundingMode.HALF_UP);
    }

    public static Totales calcular(Datos d) {
        List<Linea> todas = new ArrayList<>(d.productos());
        if (d.adicionales() != null) {
            todas.addAll(d.adicionales());
        }

        BigDecimal subtotal = todas.stream()
                .map(l -> totalLinea(l.cantidad(), l.precioUnitario()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal costoTotal = todas.stream()
                .map(l -> l.cantidad().multiply(l.costoUnitario()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (d.descuentoTipo() == TipoDescuento.PORCENTAJE && d.descuentoValor().compareTo(CIEN) > 0) {
            throw new IllegalArgumentException("El descuento no puede superar el 100 %");
        }
        BigDecimal descuento = d.descuentoTipo() == TipoDescuento.PORCENTAJE
                ? porcentaje(subtotal, d.descuentoValor())
                : d.descuentoValor().setScale(2, RoundingMode.HALF_UP);
        if (descuento.compareTo(subtotal) > 0) {
            throw new IllegalArgumentException("El descuento no puede ser mayor al subtotal");
        }

        BigDecimal entrega = d.costoEntrega().setScale(2, RoundingMode.HALF_UP);
        BigDecimal ingresoNeto = subtotal.subtract(descuento).add(entrega);
        BigDecimal impuesto = porcentaje(ingresoNeto, d.impuestoPorcentaje());
        BigDecimal total = ingresoNeto.add(impuesto);
        BigDecimal anticipo = porcentaje(total, d.anticipoPorcentaje());
        BigDecimal saldo = total.subtract(anticipo);

        // Ganancia bruta estimada: ingreso sin impuestos menos el costo registrado
        BigDecimal ganancia = ingresoNeto.subtract(costoTotal);
        BigDecimal margenPct = ingresoNeto.signum() > 0
                ? ganancia.divide(ingresoNeto, MC).multiply(CIEN)
                : null;

        return new Totales(subtotal, descuento, entrega, impuesto, total, anticipo, saldo,
                costoTotal, ingresoNeto, ganancia, margenPct);
    }
}

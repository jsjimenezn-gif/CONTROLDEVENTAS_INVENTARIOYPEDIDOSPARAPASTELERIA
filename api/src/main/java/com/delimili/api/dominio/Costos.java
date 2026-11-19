package com.delimili.api.dominio;

import java.math.BigDecimal;
import java.math.MathContext;

/**
 * Reglas de costos y precios. Usa BigDecimal para evitar errores de redondeo:
 * solo se redondea al presentar los valores al usuario.
 */
public final class Costos {

    private static final MathContext MC = MathContext.DECIMAL128;
    private static final BigDecimal CIEN = BigDecimal.valueOf(100);

    private Costos() {
    }

    /** Costo por gramo, mililitro o unidad de un insumo. */
    public static BigDecimal costoUnitarioInsumo(BigDecimal precioCompra, BigDecimal cantidadComprada,
                                                 UnidadMedida unidad, BigDecimal cantidadNeta) {
        if (precioCompra.signum() < 0) {
            throw new IllegalArgumentException("El precio de compra no puede ser negativo");
        }
        BigDecimal cantidadUtil = (cantidadNeta != null && cantidadNeta.signum() > 0)
                ? cantidadNeta
                : cantidadComprada;
        BigDecimal enBase = cantidadUtil.multiply(unidad.factorABase());
        if (enBase.signum() <= 0) {
            throw new IllegalArgumentException("La cantidad comprada debe ser mayor a 0");
        }
        return precioCompra.divide(enBase, MC);
    }

    /** Costo de un ingrediente = cantidad (convertida a unidad base) x costo unitario. */
    public static BigDecimal costoIngrediente(BigDecimal cantidad, UnidadMedida unidad,
                                              BigDecimal costoUnitarioBase) {
        return cantidad.multiply(unidad.factorABase()).multiply(costoUnitarioBase);
    }

    /** Precio objetivo = costo / (1 - margen). Rechaza márgenes de 100 % o más. */
    public static BigDecimal precioObjetivo(BigDecimal costoUnitario, BigDecimal margenPct) {
        BigDecimal margen = margenPct.divide(CIEN, MC);
        if (costoUnitario.signum() < 0 || margen.signum() < 0 || margen.compareTo(BigDecimal.ONE) >= 0) {
            throw new IllegalArgumentException("El margen debe estar entre 0 y menos de 100 %");
        }
        return costoUnitario.divide(BigDecimal.ONE.subtract(margen), MC);
    }

    /** Margen bruto % = (precio - costo) / precio x 100. */
    public static BigDecimal margenBrutoPct(BigDecimal precio, BigDecimal costo) {
        if (precio.signum() <= 0) {
            throw new IllegalArgumentException("El precio debe ser mayor a 0");
        }
        return precio.subtract(costo).divide(precio, MC).multiply(CIEN);
    }
}

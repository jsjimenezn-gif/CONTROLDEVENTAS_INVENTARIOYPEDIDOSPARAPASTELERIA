package com.delimili.api.dominio;

import java.math.BigDecimal;

/**
 * Unidades de medida admitidas y su conversión a la unidad base
 * (gramos, mililitros o unidades).
 */
public enum UnidadMedida {
    KG(BigDecimal.valueOf(1000), Base.G),
    G(BigDecimal.ONE, Base.G),
    L(BigDecimal.valueOf(1000), Base.ML),
    ML(BigDecimal.ONE, Base.ML),
    UNIDAD(BigDecimal.ONE, Base.UNIDAD);

    public enum Base { G, ML, UNIDAD }

    private final BigDecimal factorABase;
    private final Base base;

    UnidadMedida(BigDecimal factorABase, Base base) {
        this.factorABase = factorABase;
        this.base = base;
    }

    public BigDecimal factorABase() {
        return factorABase;
    }

    public Base base() {
        return base;
    }

    /** Dos unidades se pueden combinar solo si comparten la misma unidad base. */
    public boolean esCompatibleCon(UnidadMedida otra) {
        return base == otra.base;
    }
}

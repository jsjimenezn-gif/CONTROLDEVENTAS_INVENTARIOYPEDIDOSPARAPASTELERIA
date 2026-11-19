package com.delimili.api.dominio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class CostosTest {

    private static BigDecimal n(String valor) {
        return new BigDecimal(valor);
    }

    @Test
    void cincoKilosDeHarinaA25CuestanMedioCentavoPorGramo() {
        BigDecimal costo = Costos.costoUnitarioInsumo(n("25"), n("5"), UnidadMedida.KG, null);
        assertThat(costo).isEqualByComparingTo("0.005");
    }

    @Test
    void trescientosCincuentaGramosDeHarinaCuestan1Con75() {
        BigDecimal porGramo = Costos.costoUnitarioInsumo(n("25"), n("5"), UnidadMedida.KG, null);
        BigDecimal costo = Costos.costoIngrediente(n("350"), UnidadMedida.G, porGramo);
        assertThat(costo).isEqualByComparingTo("1.75");
    }

    @Test
    void laCantidadNetaAprovechableReemplazaALaCantidadComprada() {
        BigDecimal costo = Costos.costoUnitarioInsumo(n("25"), n("5"), UnidadMedida.KG, n("4"));
        assertThat(costo).isEqualByComparingTo("0.00625");
    }

    @Test
    void costo30ConMargen40DaPrecio50() {
        assertThat(Costos.precioObjetivo(n("30"), n("40"))).isEqualByComparingTo("50");
    }

    @Test
    void rechazaMargenesDe100PorCientoOMas() {
        assertThatThrownBy(() -> Costos.precioObjetivo(n("30"), n("100")))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> Costos.precioObjetivo(n("30"), n("120")))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void margenBrutoDePrecio50YCosto30Es40Porciento() {
        assertThat(Costos.margenBrutoPct(n("50"), n("30"))).isEqualByComparingTo("40");
    }
}

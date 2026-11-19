package com.delimili.api.dominio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.delimili.api.dominio.Cotizaciones.Datos;
import com.delimili.api.dominio.Cotizaciones.Linea;
import com.delimili.api.dominio.Cotizaciones.TipoDescuento;
import com.delimili.api.dominio.Cotizaciones.Totales;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import org.junit.jupiter.api.Test;

class CotizacionesTest {

    private static BigDecimal n(String valor) {
        return new BigDecimal(valor);
    }

    private static Datos datos(TipoDescuento tipo, String descuento, String impuesto) {
        return new Datos(
                List.of(new Linea(n("8"), n("18"), n("11.75"))),
                List.of(new Linea(n("2"), n("1"), n("0.5"))),
                tipo, n(descuento), n("5"), n(impuesto), n("50"));
    }

    @Test
    void calculaLosTotalesDelEjemploBase() {
        Totales t = Cotizaciones.calcular(datos(TipoDescuento.PORCENTAJE, "10", "0"));

        assertThat(t.subtotal()).isEqualByComparingTo("146.00");
        assertThat(t.descuento()).isEqualByComparingTo("14.60");
        assertThat(t.total()).isEqualByComparingTo("136.40");
        assertThat(t.anticipo()).isEqualByComparingTo("68.20");
        assertThat(t.saldo()).isEqualByComparingTo("68.20");
        assertThat(t.costoTotal()).isEqualByComparingTo("95.00");
        assertThat(t.ganancia()).isEqualByComparingTo("41.40");
        assertThat(t.margenPct().setScale(2, RoundingMode.HALF_UP)).isEqualByComparingTo("30.35");
    }

    @Test
    void aplicaUnDescuentoEnMontoFijo() {
        Totales t = Cotizaciones.calcular(datos(TipoDescuento.MONTO, "20", "0"));

        assertThat(t.descuento()).isEqualByComparingTo("20.00");
        assertThat(t.total()).isEqualByComparingTo("131.00");
    }

    @Test
    void rechazaUnDescuentoMayorAlSubtotal() {
        assertThatThrownBy(() -> Cotizaciones.calcular(datos(TipoDescuento.MONTO, "200", "0")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("descuento");
    }

    @Test
    void conImpuestoDel18PorCientoAnticipoYSaldoSumanElTotal() {
        Totales t = Cotizaciones.calcular(datos(TipoDescuento.PORCENTAJE, "10", "18"));

        assertThat(t.impuesto()).isEqualByComparingTo("24.55");
        assertThat(t.total()).isEqualByComparingTo("160.95");
        assertThat(t.anticipo()).isEqualByComparingTo("80.48");
        assertThat(t.saldo()).isEqualByComparingTo("80.47");
        assertThat(t.anticipo().add(t.saldo())).isEqualByComparingTo(t.total());
    }

    @Test
    void cadaLineaSeRedondeaACentavos() {
        assertThat(Cotizaciones.totalLinea(n("3"), n("19.995"))).isEqualByComparingTo("59.99");
    }
}

package com.delimili.api.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class CalculosControllerTest {

    private final MockMvc mvc = MockMvcBuilders
            .standaloneSetup(new CalculosController())
            .setControllerAdvice(new ManejadorErrores())
            .build();

    @Test
    void calculaLosTotalesDeUnaCotizacion() throws Exception {
        String json = """
                {
                  "productos": [{"cantidad": 8, "precioUnitario": 18, "costoUnitario": 11.75}],
                  "adicionales": [{"cantidad": 2, "precioUnitario": 1, "costoUnitario": 0.5}],
                  "descuentoTipo": "PORCENTAJE",
                  "descuentoValor": 10,
                  "costoEntrega": 5,
                  "impuestoPorcentaje": 0,
                  "anticipoPorcentaje": 50
                }
                """;

        String cuerpo = mvc.perform(post("/api/calculos/cotizacion")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        assertThat(cuerpo).contains("136.40").contains("68.20").contains("30.35");
    }

    @Test
    void rechazaUnaSolicitudSinProductos() throws Exception {
        String json = """
                {
                  "productos": [],
                  "descuentoTipo": "MONTO",
                  "descuentoValor": 0,
                  "costoEntrega": 0,
                  "impuestoPorcentaje": 0,
                  "anticipoPorcentaje": 50
                }
                """;

        String cuerpo = mvc.perform(post("/api/calculos/cotizacion")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isBadRequest())
                .andReturn().getResponse().getContentAsString();

        assertThat(cuerpo).contains("Agrega al menos un producto");
    }

    @Test
    void calculaElPrecioObjetivo() throws Exception {
        String cuerpo = mvc.perform(get("/api/calculos/precio-objetivo")
                        .param("costo", "30")
                        .param("margen", "40"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        assertThat(cuerpo).contains("50.00");
    }

    @Test
    void rechazaUnMargenDe100PorCiento() throws Exception {
        mvc.perform(get("/api/calculos/precio-objetivo")
                        .param("costo", "30")
                        .param("margen", "100"))
                .andExpect(status().isBadRequest());
    }
}

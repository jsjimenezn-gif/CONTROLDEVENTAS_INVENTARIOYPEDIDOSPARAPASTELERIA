package com.delimili.api.web;

import com.delimili.api.dominio.Costos;
import com.delimili.api.dominio.Cotizaciones;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Cálculos de precios y cotizaciones (sin base de datos). */
@RestController
@RequestMapping("/api/calculos")
public class CalculosController {

    @PostMapping("/cotizacion")
    public TotalesResponse cotizacion(@Valid @RequestBody CotizacionRequest solicitud) {
        return TotalesResponse.de(Cotizaciones.calcular(solicitud.aDominio()));
    }

    @GetMapping("/precio-objetivo")
    public Map<String, BigDecimal> precioObjetivo(@RequestParam("costo") BigDecimal costo,
                                                  @RequestParam("margen") BigDecimal margen) {
        BigDecimal precio = Costos.precioObjetivo(costo, margen).setScale(2, RoundingMode.HALF_UP);
        return Map.of("precio", precio);
    }
}

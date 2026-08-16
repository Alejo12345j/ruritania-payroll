import { sumar, type Centavos } from "../values/dinero"

/**
 * R-14 — Retroactivos.
 *
 * Un periodo cerrado no se reabre (ver R-15): la diferencia se paga en el
 * periodo actual, con referencia al periodo que la originó. Así el pasado queda
 * como se cerró y la corrección es visible en el recibo donde se cobra.
 */

export interface AjusteRetroactivo {
  readonly periodo: string
  readonly concepto: string
  readonly pagado: Centavos
  readonly correcto: Centavos
}

export interface LineaRetroactiva {
  readonly periodo: string
  readonly concepto: string
  readonly diferencia: Centavos
}

export interface Retroactivos {
  readonly lineas: LineaRetroactiva[]
  readonly total: Centavos
  readonly trazas: string[]
}

export function retroactivos(ajustes: AjusteRetroactivo[]): Retroactivos {
  const lineas = ajustes
    .map((ajuste) => ({
      periodo: ajuste.periodo,
      concepto: ajuste.concepto,
      // La diferencia puede ser negativa: si se pagó de más, la corrección
      // también corresponde. Ocultarla dejaría vivo el descuadre.
      diferencia: ajuste.correcto - ajuste.pagado,
    }))
    .filter((linea) => linea.diferencia !== 0)

  return {
    lineas,
    total: sumar(...lineas.map((linea) => linea.diferencia)),
    trazas: lineas.map(
      (linea) =>
        `R-14 · ${linea.periodo} · ${linea.concepto}: ${linea.diferencia}`,
    ),
  }
}

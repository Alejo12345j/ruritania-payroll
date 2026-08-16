import { aplicarFactor, factor, type Centavos } from "../values/dinero"

/**
 * R-10 — Mínimo garantizado.
 *
 * Quien cobra por producción no puede quedar por debajo del mínimo: si la línea
 * se para o la producción cae, la empresa completa la diferencia.
 *
 * El mínimo se prorratea por los días pagados del periodo, con el mismo criterio
 * que R-06: sobre los días reales, nunca sobre un mes comercial.
 */

export interface MinimoGarantizado {
  readonly minimoAplicable: Centavos
  readonly complemento: Centavos
  readonly aplicado: boolean
  readonly trazas: string[]
}

export function minimoGarantizado(
  devengado: Centavos,
  diasPagados: number,
  diasDelPeriodo: number,
  minimoDelPeriodo: Centavos,
): MinimoGarantizado {
  if (diasDelPeriodo <= 0) {
    throw new Error("El periodo debe tener al menos un día")
  }

  const minimoAplicable = aplicarFactor(
    minimoDelPeriodo,
    factor(diasPagados, diasDelPeriodo),
  )
  const complemento = Math.max(0, minimoAplicable - devengado)

  return {
    minimoAplicable,
    complemento,
    aplicado: complemento > 0,
    trazas: [
      complemento > 0
        ? `R-10 · devengado ${devengado} bajo el mínimo ${minimoAplicable}: ` +
          `se complementa con ${complemento}`
        : `R-10 · devengado ${devengado} cubre el mínimo ${minimoAplicable}`,
    ],
  }
}

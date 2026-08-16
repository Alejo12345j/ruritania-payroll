import type { PerfilPais } from "../catalog/ruritania"
import { aplicarFactor, factor, type Centavos } from "../values/dinero"

/**
 * R-12 — Retención de renta.
 *
 * Se proyecta el ingreso al año, se calcula el impuesto por tramos y se retiene
 * la parte correspondiente a este periodo.
 *
 * Los tramos son progresivos: cada porción del ingreso paga la tasa de su tramo,
 * no la del tramo más alto alcanzado. Confundirlo produce el error clásico de
 * "me subieron el sueldo y cobro menos".
 */

export interface RetencionRenta {
  readonly ingresoProyectado: Centavos
  readonly impuestoAnual: Centavos
  readonly retencionDelPeriodo: Centavos
  readonly periodosProyectados: number
  readonly trazas: string[]
}

export function retencionRenta(
  baseDelPeriodo: Centavos,
  periodosRestantes: number,
  pais: PerfilPais,
): RetencionRenta {
  if (periodosRestantes <= 0) {
    throw new Error(
      `La proyección necesita periodos restantes: se recibió ${periodosRestantes}`,
    )
  }

  // Se proyecta con los periodos que quedan, no con el año entero: a quien
  // ingresa a mitad de año, proyectar doce meses le retendría como si fuera a
  // ganar el doble de lo que realmente ganará.
  const ingresoProyectado = baseDelPeriodo * periodosRestantes
  const impuestoAnual = impuestoPorTramos(ingresoProyectado, pais)
  const retencionDelPeriodo = aplicarFactor(
    impuestoAnual,
    factor(1, periodosRestantes),
  )

  return {
    ingresoProyectado,
    impuestoAnual,
    retencionDelPeriodo,
    periodosProyectados: periodosRestantes,
    trazas: [
      `R-12 · ${baseDelPeriodo} × ${periodosRestantes} = ${ingresoProyectado} proyectado`,
      `R-12 · impuesto anual ${impuestoAnual}, retención del periodo ${retencionDelPeriodo}`,
    ],
  }
}

/** Aplica cada tramo solo a la porción del ingreso que le corresponde. */
function impuestoPorTramos(ingreso: Centavos, pais: PerfilPais): Centavos {
  let impuesto = 0
  let cubierto = 0

  for (const tramo of pais.tramosRenta) {
    if (ingreso <= cubierto) break

    const limite = tramo.hasta ?? ingreso
    const porcion = Math.min(ingreso, limite) - cubierto

    if (porcion > 0) {
      impuesto += aplicarFactor(porcion, tramo.tasa)
      cubierto += porcion
    }
  }

  return impuesto
}

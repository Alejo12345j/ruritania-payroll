import type { FechaISO } from "../catalog/vigencia"
import { sumar, type Centavos } from "../values/dinero"

/**
 * R-07 — Producción individual.
 *
 * Paga por unidades y tarifa de la operación. La parte que importa no es la
 * multiplicación, sino qué hacer con la producción registrada un día en que el
 * empleado no estuvo: se paga y se marca. Descartarla convertiría un problema
 * de datos en un problema de sueldo.
 */

export interface RegistroProduccion {
  readonly fecha: FechaISO
  readonly operacion: string
  readonly unidades: number
  readonly tarifaPorUnidad: Centavos
}

export interface ResumenOperacion {
  readonly operacion: string
  readonly unidades: number
  readonly importe: Centavos
}

export interface ProduccionIndividual {
  readonly unidades: number
  readonly importe: Centavos
  readonly porOperacion: ResumenOperacion[]
  /** Registros de días no trabajados: se pagan, pero requieren revisión. */
  readonly inconsistencias: RegistroProduccion[]
  readonly trazas: string[]
}

export function produccionIndividual(
  registros: RegistroProduccion[],
  diasNoTrabajados: ReadonlySet<FechaISO> = new Set(),
): ProduccionIndividual {
  for (const registro of registros) {
    if (registro.unidades < 0) {
      throw new Error(
        `Unidades negativas en ${registro.operacion} el ${registro.fecha}`,
      )
    }
  }

  const porOperacion = agruparPorOperacion(registros)
  const inconsistencias = registros.filter((registro) =>
    diasNoTrabajados.has(registro.fecha),
  )

  const trazas = porOperacion.map(
    (resumen) =>
      `R-07 · ${resumen.operacion}: ${resumen.unidades} unidades = ${resumen.importe}`,
  )

  if (inconsistencias.length > 0) {
    trazas.push(
      `R-07 · ${inconsistencias.length} registro(s) en días no trabajados: ` +
        `se pagan y quedan marcados para revisión`,
    )
  }

  return {
    unidades: registros.reduce((total, r) => total + r.unidades, 0),
    importe: sumar(...porOperacion.map((resumen) => resumen.importe)),
    porOperacion,
    inconsistencias,
    trazas,
  }
}

/** Agrupa conservando el orden de primera aparición de cada operación. */
function agruparPorOperacion(registros: RegistroProduccion[]): ResumenOperacion[] {
  const resumen = new Map<string, { unidades: number; importe: Centavos }>()

  for (const registro of registros) {
    const acumulado = resumen.get(registro.operacion) ?? { unidades: 0, importe: 0 }

    resumen.set(registro.operacion, {
      unidades: acumulado.unidades + registro.unidades,
      importe: acumulado.importe + registro.unidades * registro.tarifaPorUnidad,
    })
  }

  return [...resumen].map(([operacion, { unidades, importe }]) => ({
    operacion,
    unidades,
    importe,
  }))
}

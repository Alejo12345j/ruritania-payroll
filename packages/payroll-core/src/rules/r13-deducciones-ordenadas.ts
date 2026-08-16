import type { PerfilPais } from "../catalog/ruritania"
import { aplicarFactor, sumar, type Centavos } from "../values/dinero"

/**
 * R-13 — Deducciones ordenadas.
 *
 * Préstamos, adelantos y embargos compiten por un tope: en Ruritania, el 35% de
 * lo devengado. Lo que no cabe **se difiere al periodo siguiente, no se
 * cancela**: una deuda que desaparece porque no cupo en la quincena es un
 * descuadre que aparece meses después.
 *
 * La prioridad decide quién cobra primero. El número menor va antes.
 */

export interface DeduccionSolicitada {
  readonly concepto: string
  readonly importe: Centavos
  readonly prioridad: number
}

export interface DeduccionesOrdenadas {
  readonly aplicadas: DeduccionSolicitada[]
  /** Importes que no cupieron en el tope; van al periodo siguiente. */
  readonly diferidas: DeduccionSolicitada[]
  readonly total: Centavos
  readonly tope: Centavos
  readonly trazas: string[]
}

export function deduccionesOrdenadas(
  solicitadas: DeduccionSolicitada[],
  devengado: Centavos,
  pais: PerfilPais,
): DeduccionesOrdenadas {
  const tope = aplicarFactor(devengado, pais.topeDescuentos)

  const aplicadas: DeduccionSolicitada[] = []
  const diferidas: DeduccionSolicitada[] = []
  let disponible = tope

  for (const deduccion of [...solicitadas].sort(
    (a, b) => a.prioridad - b.prioridad,
  )) {
    const cabe = Math.min(deduccion.importe, disponible)

    if (cabe > 0) {
      aplicadas.push({ ...deduccion, importe: cabe })
      disponible -= cabe
    }

    const resto = deduccion.importe - cabe
    if (resto > 0) {
      diferidas.push({ ...deduccion, importe: resto })
    }
  }

  const trazas = [
    `R-13 · tope de descuentos ${tope} sobre ${devengado} devengado`,
  ]

  if (diferidas.length > 0) {
    trazas.push(
      `R-13 · se difiere al siguiente periodo: ` +
        diferidas
          .map((deduccion) => `${deduccion.concepto} ${deduccion.importe}`)
          .join(", "),
    )
  }

  return {
    aplicadas,
    diferidas,
    total: sumar(...aplicadas.map((deduccion) => deduccion.importe)),
    tope,
    trazas,
  }
}

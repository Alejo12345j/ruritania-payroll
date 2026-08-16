import type { Deduccion, PerfilPais } from "../catalog/ruritania"
import { aplicarFactor, sumar, type Centavos } from "../values/dinero"

/**
 * R-11 — Aportes de seguridad social y fondo de pensiones.
 *
 * La seguridad social tiene techo de cotización: por encima de él el aporte se
 * congela. El fondo de pensiones no lo tiene. Es la asimetría que hace que dos
 * empleados con salarios muy distintos aporten casi lo mismo a uno y no al otro.
 */

export interface Aportes {
  readonly baseSeguridadSocial: Centavos
  readonly seguridadSocial: Centavos
  readonly fondoPensiones: Centavos
  readonly total: Centavos
  readonly trazas: string[]
}

export function aportes(baseImponible: Centavos, pais: PerfilPais): Aportes {
  const baseSeguridadSocial = aplicarTecho(baseImponible, pais.seguridadSocial)
  const seguridadSocial = aplicarFactor(
    baseSeguridadSocial,
    pais.seguridadSocial.tasa,
  )

  const basePensiones = aplicarTecho(baseImponible, pais.fondoPensiones)
  const fondoPensiones = aplicarFactor(basePensiones, pais.fondoPensiones.tasa)

  return {
    baseSeguridadSocial,
    seguridadSocial,
    fondoPensiones,
    total: sumar(seguridadSocial, fondoPensiones),
    trazas: [
      `R-11 · seguridad social sobre ${baseSeguridadSocial} = ${seguridadSocial}`,
      `R-11 · fondo de pensiones sobre ${basePensiones} = ${fondoPensiones}`,
    ],
  }
}

function aplicarTecho(base: Centavos, deduccion: Deduccion): Centavos {
  return deduccion.techo === null ? base : Math.min(base, deduccion.techo)
}

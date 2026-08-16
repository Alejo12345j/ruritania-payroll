import type { PerfilPais } from "../catalog/ruritania"
import { aplicarFactor, factor, type Centavos, type Factor } from "../values/dinero"

/**
 * R-04 — Día de descanso.
 *
 * El séptimo día se paga solo si el empleado completó su semana: es una
 * remuneración por asistencia, no un derecho incondicional. Si además lo
 * trabaja, sus horas se pagan con el recargo del país y no se abona aparte el
 * día, que ya va incluido en ese recargo.
 */

/** Un día ordinario, tomando la jornada diurna como jornada habitual. */
export function valorJornadaHabitual(
  valorHoraOrdinaria: Centavos,
  pais: PerfilPais,
): Centavos {
  return aplicarFactor(
    valorHoraOrdinaria,
    factor(pais.jornadas.diurna.minutosDiarios, 60),
  )
}

/** Pago del séptimo día no trabajado. Cero si la semana quedó incompleta. */
export function pagoSeptimoDia(
  semanaCompleta: boolean,
  valorHoraOrdinaria: Centavos,
  pais: PerfilPais,
): Centavos {
  return semanaCompleta ? valorJornadaHabitual(valorHoraOrdinaria, pais) : 0
}

/** Recargo aplicable a las horas trabajadas en día de descanso. */
export function recargoDescanso(pais: PerfilPais): Factor {
  return pais.recargoDiaDescanso
}

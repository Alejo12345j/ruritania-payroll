import type { PerfilPais } from "../catalog/ruritania"
import type { Centavos, Factor } from "../values/dinero"
import { valorJornadaHabitual } from "./r04-dia-descanso"

/**
 * R-05 — Feriados.
 *
 * A diferencia del séptimo día (R-04), el feriado no trabajado se paga sin
 * condición de asistencia: es un día de calendario, no una recompensa por
 * completar la semana.
 */

/** Pago de un feriado no trabajado. */
export function pagoFeriado(
  valorHoraOrdinaria: Centavos,
  pais: PerfilPais,
): Centavos {
  return valorJornadaHabitual(valorHoraOrdinaria, pais)
}

/** Recargo aplicable a las horas trabajadas en feriado. */
export function recargoFeriado(pais: PerfilPais): Factor {
  return pais.recargoFeriado
}

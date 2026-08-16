import type { PerfilPais } from "../catalog/ruritania"
import {
  aplicarFactor,
  factor,
  multiplicarFactores,
  parteAdicional,
  type Centavos,
} from "../values/dinero"
import { minutosPorFranja, partirEnFranjas, type Turno } from "../values/tiempo"
import { jornadaOrdinariaDiaria } from "./r01-jornada-ordinaria"

/**
 * R-03 — Recargo nocturno.
 *
 * Paga el diferencial por trabajar de noche, y solo sobre las horas
 * **ordinarias**. Los minutos que exceden el tope los cobra R-02 con su propio
 * recargo nocturno: sumar ambos sería pagar dos veces la misma noche.
 *
 * Se paga solo la parte adicional (el 15%, no el 115%) porque la hora ordinaria
 * ya está incluida en el sueldo.
 */

export interface RecargoNocturno {
  /** Minutos ordinarios que caen en franja nocturna. */
  readonly minutos: number
  readonly importe: Centavos
  readonly trazas: string[]
}

const MINUTOS_POR_HORA = 60

export function recargoNocturno(
  turno: Turno,
  valorHoraOrdinaria: Centavos,
  pais: PerfilPais,
): RecargoNocturno {
  const { ordinarios } = jornadaOrdinariaDiaria(turno, pais)

  const tramosOrdinarios = partirEnFranjas(
    { desde: turno.desde, hasta: turno.desde + ordinarios },
    pais,
  )
  const { nocturna: minutos } = minutosPorFranja(tramosOrdinarios)

  if (minutos === 0) {
    return { minutos: 0, importe: 0, trazas: [] }
  }

  const diferencial = parteAdicional(pais.recargoNocturno)
  const importe = aplicarFactor(
    valorHoraOrdinaria,
    multiplicarFactores(factor(minutos, MINUTOS_POR_HORA), diferencial),
  )

  return {
    minutos,
    importe,
    trazas: [
      `R-03 · ${minutos} min ordinarios en franja nocturna × ` +
        `${valorHoraOrdinaria} × ${diferencial.numerador}/${diferencial.denominador} = ${importe}`,
    ],
  }
}

import type { PerfilPais } from "../catalog/ruritania"
import {
  aplicarFactor,
  factor,
  multiplicarFactores,
  sumar,
  type Centavos,
} from "../values/dinero"
import { partirEnFranjas, type Franja, type Turno } from "../values/tiempo"
import { jornadaOrdinariaDiaria } from "./r01-jornada-ordinaria"

/**
 * R-02 — Horas extra.
 *
 * Valora el excedente que separó R-01. El recargo no lo decide el tipo de
 * jornada del turno, sino la franja en la que cae cada minuto extra: una misma
 * hora extra puede empezar diurna y terminar nocturna, y cada parte se paga a
 * su precio.
 */

export interface TramoExtra {
  readonly franja: Franja
  readonly minutos: number
  readonly importe: Centavos
}

export interface HorasExtra {
  readonly tramos: TramoExtra[]
  readonly minutos: number
  readonly importe: Centavos
  /** El total supera el tope diario del país. Se paga igual; ver decisiones. */
  readonly excedeTopeDiario: boolean
  readonly trazas: string[]
}

const MINUTOS_POR_HORA = 60

export function horasExtra(
  turno: Turno,
  valorHoraOrdinaria: Centavos,
  pais: PerfilPais,
): HorasExtra {
  const { excedente } = jornadaOrdinariaDiaria(turno, pais)

  if (excedente === 0) {
    return {
      tramos: [],
      minutos: 0,
      importe: 0,
      excedeTopeDiario: false,
      trazas: [],
    }
  }

  // El excedente son los últimos minutos del turno: se parte en franjas para
  // saber a qué recargo corresponde cada tramo.
  const tramosExtra = partirEnFranjas(
    { desde: turno.hasta - excedente, hasta: turno.hasta },
    pais,
  )

  const tramos: TramoExtra[] = []
  const trazas: string[] = []

  for (const tramo of tramosExtra) {
    const recargo = recargoDe(tramo.franja, pais)
    const proporcion = factor(tramo.minutos, MINUTOS_POR_HORA)
    const importe = aplicarFactor(
      valorHoraOrdinaria,
      multiplicarFactores(proporcion, recargo),
    )

    tramos.push({ franja: tramo.franja, minutos: tramo.minutos, importe })
    trazas.push(
      `R-02 · ${tramo.minutos} min en franja ${tramo.franja} × ` +
        `${valorHoraOrdinaria} × ${recargo.numerador}/${recargo.denominador} = ${importe}`,
    )
  }

  return {
    tramos,
    minutos: excedente,
    importe: sumar(...tramos.map((tramo) => tramo.importe)),
    excedeTopeDiario: excedente > pais.topeHorasExtraDiarias * MINUTOS_POR_HORA,
    trazas,
  }
}

function recargoDe(franja: Franja, pais: PerfilPais) {
  return franja === "nocturna"
    ? pais.recargoHoraExtraNocturna
    : pais.recargoHoraExtraDiurna
}

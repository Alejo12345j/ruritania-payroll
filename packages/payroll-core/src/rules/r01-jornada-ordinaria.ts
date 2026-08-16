import type { PerfilPais, TipoJornada } from "../catalog/ruritania"
import { clasificarJornada, type Turno } from "../values/tiempo"

/**
 * R-01 — Jornada ordinaria.
 *
 * Reparte los minutos trabajados entre ordinarios y excedente, según el tipo de
 * jornada y los topes diario y semanal del país. Esta regla no valora nada: solo
 * separa. El excedente es la entrada de R-02, que le aplica su recargo.
 */

export interface JornadaDiaria {
  readonly tipo: TipoJornada
  readonly ordinarios: number
  readonly excedente: number
}

export interface JornadaSemanal {
  readonly porDia: JornadaDiaria[]
  /** Jornada con más minutos en la semana; fija el tope semanal aplicable. */
  readonly jornadaPredominante: TipoJornada | null
  readonly ordinarios: number
  readonly excedente: number
}

/** Reparte un turno entre minutos ordinarios y excedente sobre el tope diario. */
export function jornadaOrdinariaDiaria(
  turno: Turno,
  pais: PerfilPais,
): JornadaDiaria {
  const tipo = clasificarJornada(turno, pais)
  const trabajados = turno.hasta - turno.desde
  const tope = pais.jornadas[tipo].minutosDiarios

  return {
    tipo,
    ordinarios: Math.min(trabajados, tope),
    excedente: Math.max(0, trabajados - tope),
  }
}

/**
 * Aplica el tope semanal sobre los ordinarios ya recortados por el tope diario.
 *
 * Un día puede respetar su tope diario y aun así superar el semanal cuando se
 * suman los demás: esos minutos pasan a excedente, en orden cronológico.
 */
export function jornadaOrdinariaSemanal(
  turnos: Turno[],
  pais: PerfilPais,
): JornadaSemanal {
  const porDia = turnos.map((turno) => jornadaOrdinariaDiaria(turno, pais))

  const predominante = jornadaPredominante(porDia)
  const topeSemanal = predominante
    ? pais.jornadas[predominante].minutosSemanales
    : 0

  let ordinarios = 0
  let excedente = 0
  let disponible = topeSemanal

  for (const dia of porDia) {
    const dentroDelTope = Math.min(dia.ordinarios, disponible)

    ordinarios += dentroDelTope
    excedente += dia.excedente + (dia.ordinarios - dentroDelTope)
    disponible -= dentroDelTope
  }

  return { porDia, jornadaPredominante: predominante, ordinarios, excedente }
}

/** Jornada con más minutos ordinarios en la semana. */
function jornadaPredominante(dias: JornadaDiaria[]): TipoJornada | null {
  const minutos = new Map<TipoJornada, number>()

  for (const dia of dias) {
    minutos.set(dia.tipo, (minutos.get(dia.tipo) ?? 0) + dia.ordinarios)
  }

  let predominante: TipoJornada | null = null
  let mayor = -1

  for (const [tipo, total] of minutos) {
    if (total > mayor) {
      predominante = tipo
      mayor = total
    }
  }

  return predominante
}

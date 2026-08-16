import type { FechaISO } from "../catalog/vigencia"

/**
 * R-16 — Calendario de pagos.
 *
 * Genera los periodos de un mes y reparte las semanas entre ellos. Sin `Date`:
 * los días de cada mes se calculan con la regla de bisiesto, que es aritmética
 * de tres líneas, y las fechas se construyen como cadenas ISO.
 */

export type TipoPeriodo = "quincenal" | "semanal"

export interface Periodo {
  readonly codigo: string
  readonly desde: FechaISO
  readonly hasta: FechaISO
  readonly dias: number
}

export interface SemanaDelPeriodo {
  readonly desde: FechaISO
  readonly hasta: FechaISO
  readonly diasEnElPeriodo: number
  /** La semana se extiende más allá del periodo: aparece también en el otro. */
  readonly partida: boolean
}

const DIAS_POR_MES = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/** Regla completa: bisiesto si divisible por 4, salvo siglos no divisibles por 400. */
export function esBisiesto(anio: number): boolean {
  return anio % 4 === 0 && (anio % 100 !== 0 || anio % 400 === 0)
}

export function diasDelMes(anio: number, mes: number): number {
  if (mes < 1 || mes > 12) {
    throw new Error(`Mes fuera de rango: ${mes}`)
  }

  return mes === 2 && esBisiesto(anio) ? 29 : DIAS_POR_MES[mes - 1]!
}

export function periodosDelMes(
  anio: number,
  mes: number,
  tipo: TipoPeriodo,
): Periodo[] {
  const ultimoDia = diasDelMes(anio, mes)

  if (tipo === "quincenal") {
    return [
      periodo(anio, mes, 1, 15, "Q1"),
      periodo(anio, mes, 16, ultimoDia, "Q2"),
    ]
  }

  const semanas: Periodo[] = []
  for (let inicio = 1; inicio <= ultimoDia; inicio += 7) {
    const fin = Math.min(inicio + 6, ultimoDia)
    semanas.push(periodo(anio, mes, inicio, fin, `S${semanas.length + 1}`))
  }

  return semanas
}

/**
 * Reparte en semanas el periodo, a partir del primer día de semana indicado.
 *
 * La última semana suele quedar partida por el corte de la quincena: se marca,
 * porque los topes semanales (R-01) se miden sobre la semana completa aunque el
 * pago se reparta entre dos periodos.
 */
export function semanasDelPeriodo(
  periodo: Periodo,
  inicioPrimeraSemana: FechaISO,
): SemanaDelPeriodo[] {
  const semanas: SemanaDelPeriodo[] = []
  const [anio, mes] = periodo.desde.split("-").map(Number) as [number, number]
  const ultimoDelPeriodo = Number(periodo.hasta.slice(8))

  let dia = Number(inicioPrimeraSemana.slice(8))

  while (dia <= ultimoDelPeriodo) {
    const finSemana = dia + 6
    const finEnPeriodo = Math.min(finSemana, ultimoDelPeriodo)

    semanas.push({
      desde: fecha(anio, mes, dia),
      hasta: fecha(anio, mes, finSemana),
      diasEnElPeriodo: finEnPeriodo - dia + 1,
      partida: finSemana > ultimoDelPeriodo,
    })

    dia = finSemana + 1
  }

  return semanas
}

function periodo(
  anio: number,
  mes: number,
  desde: number,
  hasta: number,
  sufijo: string,
): Periodo {
  return {
    codigo: `${anio}-${dos(mes)}-${sufijo}`,
    desde: fecha(anio, mes, desde),
    hasta: fecha(anio, mes, hasta),
    dias: hasta - desde + 1,
  }
}

function fecha(anio: number, mes: number, dia: number): FechaISO {
  return `${anio}-${dos(mes)}-${dos(dia)}`
}

function dos(valor: number): string {
  return String(valor).padStart(2, "0")
}

import type { PerfilPais, TipoJornada } from "../catalog/ruritania"

/**
 * El tiempo se maneja en minutos enteros desde el inicio del día del turno, no
 * con fechas.
 *
 * Un turno de 22:00 a 06:00 es el intervalo [1320, 1800): cruza medianoche sin
 * ningún caso especial, porque 1800 - 1440 son las 06:00 del día siguiente. Con
 * `Date` la misma operación arrastraría husos horarios, horario de verano y
 * meses base cero.
 */
export const MINUTOS_POR_DIA = 24 * 60

export type Franja = "diurna" | "nocturna"

export interface Turno {
  /** Minuto de entrada, contado desde medianoche del día de inicio. */
  readonly desde: number
  /** Minuto de salida; mayor que `desde`, puede superar los 1440. */
  readonly hasta: number
}

export interface Tramo {
  readonly desde: number
  readonly hasta: number
  readonly franja: Franja
  readonly minutos: number
}

/** Convierte una hora del día a minutos desde medianoche. `hm(19, 0)` = 1140. */
export function hm(horas: number, minutos: number): number {
  return horas * 60 + minutos
}

/**
 * Construye un turno. Si la salida es anterior o igual a la entrada, se asume
 * que cruza medianoche y se desplaza un día.
 */
export function turno(desde: number, hasta: number): Turno {
  // Entrada y salida idénticas se tratan como error de captura, no como un
  // turno de 24 horas: en un sistema real es casi siempre un marcaje mal
  // registrado. Un turno de un día exacto se expresa como desde + 1440.
  if (hasta === desde) {
    throw new Error(
      "Un turno debe tener duración mayor que cero: entrada y salida coinciden",
    )
  }

  return { desde, hasta: hasta < desde ? hasta + MINUTOS_POR_DIA : hasta }
}

/** Franja a la que pertenece un minuto absoluto. */
function franjaDe(minuto: number, pais: PerfilPais): Franja {
  const horaDelDia = ((minuto % MINUTOS_POR_DIA) + MINUTOS_POR_DIA) %
    MINUTOS_POR_DIA

  const esNocturna =
    horaDelDia >= pais.inicioFranjaNocturna ||
    horaDelDia < pais.inicioFranjaDiurna

  return esNocturna ? "nocturna" : "diurna"
}

/**
 * Parte un turno en tramos continuos por franja horaria.
 *
 * Es la pieza de la que salen casi todos los casos borde del motor: turnos que
 * cruzan medianoche, que empiezan justo en el límite de una franja o que duran
 * más de un día.
 */
export function partirEnFranjas(turno: Turno, pais: PerfilPais): Tramo[] {
  const cortes = cortesDeFranja(turno, pais)
  const tramos: Tramo[] = []

  let inicio = turno.desde
  for (const corte of [...cortes, turno.hasta]) {
    if (corte <= inicio) continue

    tramos.push({
      desde: inicio,
      hasta: corte,
      franja: franjaDe(inicio, pais),
      minutos: corte - inicio,
    })
    inicio = corte
  }

  return tramos
}

/** Minutos en que el turno cambia de franja, dentro de su duración. */
function cortesDeFranja(turno: Turno, pais: PerfilPais): number[] {
  const cortes: number[] = []
  const primerDia = Math.floor(turno.desde / MINUTOS_POR_DIA)
  const ultimoDia = Math.floor(turno.hasta / MINUTOS_POR_DIA)

  for (let dia = primerDia; dia <= ultimoDia; dia++) {
    const base = dia * MINUTOS_POR_DIA

    for (const inicio of [pais.inicioFranjaDiurna, pais.inicioFranjaNocturna]) {
      const corte = base + inicio
      if (corte > turno.desde && corte < turno.hasta) cortes.push(corte)
    }
  }

  return cortes.sort((a, b) => a - b)
}

/** Suma los minutos de cada franja. Las franjas sin minutos quedan en cero. */
export function minutosPorFranja(tramos: Tramo[]): Record<Franja, number> {
  const total: Record<Franja, number> = { diurna: 0, nocturna: 0 }

  for (const tramo of tramos) {
    total[tramo.franja] += tramo.minutos
  }

  return total
}

/**
 * Clasifica la jornada de un turno.
 *
 * En Ruritania: sin minutos nocturnos es diurna; con menos de tres horas
 * nocturnas es mixta; a partir de tres horas es nocturna.
 */
export function clasificarJornada(
  turno: Turno,
  pais: PerfilPais,
): TipoJornada {
  const { nocturna } = minutosPorFranja(partirEnFranjas(turno, pais))

  if (nocturna === 0) return "diurna"
  if (nocturna < pais.minutosNocturnosParaJornadaNocturna) return "mixta"

  return "nocturna"
}

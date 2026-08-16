import type { PerfilPais } from "../catalog/ruritania"
import { aplicarFactor, factor, type Centavos } from "../values/dinero"

/**
 * R-09 — Promedio salarial.
 *
 * Quien cobra por producción no tiene valor de hora fijo, así que sus horas
 * extra, feriados y días de descanso se valoran con el promedio de lo que ha
 * venido ganando en la ventana que fija el país.
 */

export interface SemanaDevengada {
  readonly semana: string
  readonly devengado: Centavos
  readonly minutos: number
}

export interface PromedioSalarial {
  readonly valorHora: Centavos
  readonly semanasUsadas: number
  /** Hubo historial suficiente para llenar la ventana completa. */
  readonly historialCompleto: boolean
  readonly trazas: string[]
}

const MINUTOS_POR_HORA = 60

export function promedioSalarial(
  historial: SemanaDevengada[],
  pais: PerfilPais,
): PromedioSalarial {
  if (historial.length === 0) {
    throw new Error("No hay historial con el que calcular el promedio")
  }

  const ventana = historial.slice(-pais.semanasVentanaPromedio)

  const devengado = ventana.reduce((total, semana) => total + semana.devengado, 0)
  const minutos = ventana.reduce((total, semana) => total + semana.minutos, 0)

  if (minutos === 0) {
    throw new Error(
      "El historial no tiene minutos trabajados: no hay promedio que calcular",
    )
  }

  // Se divide sobre los minutos realmente trabajados, no sobre el número de
  // semanas: una semana de vacaciones no aporta ni devengado ni minutos, así
  // que no arrastra el promedio hacia abajo.
  const valorHora = aplicarFactor(devengado, factor(MINUTOS_POR_HORA, minutos))

  return {
    valorHora,
    semanasUsadas: ventana.length,
    historialCompleto: ventana.length === pais.semanasVentanaPromedio,
    trazas: [
      `R-09 · ${devengado} en ${minutos} min sobre ${ventana.length} semana(s) ` +
        `= ${valorHora} por hora`,
    ],
  }
}

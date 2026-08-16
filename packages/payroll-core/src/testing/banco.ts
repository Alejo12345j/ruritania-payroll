import type { PerfilPais } from "../catalog/ruritania"
import { jornadaOrdinariaDiaria } from "../rules/r01-jornada-ordinaria"
import { horasExtra } from "../rules/r02-horas-extra"
import { recargoNocturno } from "../rules/r03-recargo-nocturno"
import { sumar, type Centavos } from "../values/dinero"
import { turno, type Turno } from "../values/tiempo"

/**
 * Banco de pruebas: generación de volumen y medición del cálculo.
 *
 * El generador usa una semilla fija y un pseudoaleatorio propio, no
 * `Math.random()`: si la carga no es reproducible, los tiempos que mide no
 * valen nada. Dos ejecuciones con la misma semilla calculan exactamente lo
 * mismo.
 */

export interface DiaGenerado {
  readonly turno: Turno
  readonly valorHora: Centavos
}

export interface ResultadoBanco {
  readonly dias: number
  readonly importeTotal: Centavos
  readonly milisegundos: number
  readonly diasPorSegundo: number
}

/** Mulberry32: generador pequeño, rápido y determinista. */
export function pseudoaleatorio(semilla: number): () => number {
  let estado = semilla >>> 0

  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0
    let t = estado
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Genera una carga de trabajo reproducible: turnos repartidos por todo el día,
 * de duración variable, para que el reparto en franjas tenga trabajo real.
 */
export function generarDias(
  empleados: number,
  periodos: number,
  semilla = 20260816,
): DiaGenerado[] {
  const azar = pseudoaleatorio(semilla)
  const dias: DiaGenerado[] = []

  for (let i = 0; i < empleados * periodos; i++) {
    const desde = Math.floor(azar() * 1440)
    const duracion = 240 + Math.floor(azar() * 660)
    const valorHora = 3_000 + Math.floor(azar() * 7_000)

    dias.push({ turno: turno(desde, (desde + duracion) % 1440), valorHora })
  }

  return dias
}

/**
 * Calcula la carga y devuelve el tiempo empleado.
 *
 * `ahora` se inyecta para no atar el motor a ninguna API del entorno: la demo
 * pasa `performance.now` y un test puede pasar un reloj falso.
 */
export function medirCalculo(
  dias: DiaGenerado[],
  pais: PerfilPais,
  ahora: () => number,
): ResultadoBanco {
  const inicio = ahora()
  let importeTotal = 0

  for (const dia of dias) {
    const ordinaria = jornadaOrdinariaDiaria(dia.turno, pais)
    const extras = horasExtra(dia.turno, dia.valorHora, pais)
    const nocturno = recargoNocturno(dia.turno, dia.valorHora, pais)

    importeTotal = sumar(
      importeTotal,
      Math.round((dia.valorHora * ordinaria.ordinarios) / 60),
      extras.importe,
      nocturno.importe,
    )
  }

  const milisegundos = ahora() - inicio

  return {
    dias: dias.length,
    importeTotal,
    milisegundos,
    diasPorSegundo:
      milisegundos > 0 ? Math.round((dias.length / milisegundos) * 1000) : 0,
  }
}

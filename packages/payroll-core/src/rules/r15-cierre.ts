import { sumar, type Centavos } from "../values/dinero"

/**
 * R-15 — Cierre idempotente.
 *
 * Un reproceso lanzado dos veces por un fallo de red no puede duplicar la
 * planilla ni alterar lo ya cerrado. El sello es la huella del contenido: si el
 * contenido es el mismo, el cierre es el mismo y no ocurre nada.
 *
 * Si el contenido cambió, el cierre se rechaza. Corregir un periodo cerrado no
 * es reabrirlo: es emitir un retroactivo (R-14) en el periodo actual.
 */

export interface LineaPlanilla {
  readonly empleado: string
  readonly concepto: string
  readonly importe: Centavos
}

export type EstadoCierre = "cerrado" | "ya-cerrado"

export interface Cierre {
  readonly periodo: string
  readonly estado: EstadoCierre
  readonly sello: string
  readonly totalCerrado: Centavos
  readonly trazas: string[]
}

/**
 * Huella del contenido de la planilla.
 *
 * Las líneas se ordenan antes de sellarlas, para que el sello dependa de lo que
 * se paga y no del orden en que se listó. FNV-1a: determinista, sin
 * dependencias y sin API del entorno, así que funciona igual en Node y en el
 * navegador.
 */
export function sellarLineas(lineas: LineaPlanilla[]): string {
  const canonico = lineas
    .map((linea) => `${linea.empleado}|${linea.concepto}|${linea.importe}`)
    .sort()
    .join("\n")

  let hash = 0x811c9dc5

  for (let i = 0; i < canonico.length; i++) {
    hash ^= canonico.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }

  return hash.toString(16).padStart(8, "0")
}

export function cerrarPeriodo(
  periodo: string,
  lineas: LineaPlanilla[],
  selloExistente: string | null,
): Cierre {
  const sello = sellarLineas(lineas)
  const totalCerrado = sumar(...lineas.map((linea) => linea.importe))

  if (selloExistente === null) {
    return {
      periodo,
      estado: "cerrado",
      sello,
      totalCerrado,
      trazas: [`R-15 · ${periodo} cerrado con sello ${sello}`],
    }
  }

  if (selloExistente === sello) {
    return {
      periodo,
      estado: "ya-cerrado",
      sello,
      totalCerrado,
      trazas: [
        `R-15 · ${periodo} ya estaba cerrado con el mismo contenido: no se duplica`,
      ],
    }
  }

  throw new Error(
    `El periodo ${periodo} está cerrado con el sello ${selloExistente} y el ` +
      `contenido ahora produce ${sello}. Un periodo cerrado no se reabre: ` +
      `emite un retroactivo (R-14) en el periodo actual.`,
  )
}

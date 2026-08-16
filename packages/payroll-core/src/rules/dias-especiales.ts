import type { PerfilPais } from "../catalog/ruritania"
import {
  aplicarFactor,
  factor,
  multiplicarFactores,
  type Centavos,
  type Factor,
} from "../values/dinero"
import type { Turno } from "../values/tiempo"
import {
  pagoSeptimoDia,
  recargoDescanso,
  valorJornadaHabitual,
} from "./r04-dia-descanso"
import { pagoFeriado, recargoFeriado } from "./r05-feriados"

/**
 * Resuelve R-04 y R-05 juntas.
 *
 * Existe porque su interacción no se puede decidir por separado: cuando un
 * feriado cae en el día de descanso del empleado, **prevalece el recargo mayor
 * y nunca se acumulan**. Acumularlos pagaría el cuádruple de un día corriente
 * por una coincidencia de calendario.
 *
 * Igual con el día no trabajado: se abona uno solo, no dos.
 */

export type ConceptoDiaEspecial =
  | "septimo-dia"
  | "feriado-no-trabajado"
  | "descanso-trabajado"
  | "feriado-trabajado"
  | "descanso-y-feriado-trabajado"

export interface DiaEspecial {
  /** Turno trabajado, o null si el día no se trabajó. */
  readonly turno: Turno | null
  readonly esDescanso: boolean
  readonly esFeriado: boolean
  /** El empleado completó su semana; condiciona el pago del séptimo día. */
  readonly semanaCompleta: boolean
}

export interface ResultadoDiaEspecial {
  readonly concepto: ConceptoDiaEspecial | null
  readonly importe: Centavos
  readonly trazas: string[]
}

const SIN_IMPORTE: ResultadoDiaEspecial = {
  concepto: null,
  importe: 0,
  trazas: [],
}

const MINUTOS_POR_HORA = 60

export function diaEspecial(
  dia: DiaEspecial,
  valorHoraOrdinaria: Centavos,
  pais: PerfilPais,
): ResultadoDiaEspecial {
  if (!dia.esDescanso && !dia.esFeriado) return SIN_IMPORTE

  return dia.turno
    ? diaTrabajado(dia, dia.turno, valorHoraOrdinaria, pais)
    : diaNoTrabajado(dia, valorHoraOrdinaria, pais)
}

/** El día no se trabajó: se abona un solo día aunque concurran ambos motivos. */
function diaNoTrabajado(
  dia: DiaEspecial,
  valorHoraOrdinaria: Centavos,
  pais: PerfilPais,
): ResultadoDiaEspecial {
  if (dia.esFeriado) {
    const importe = pagoFeriado(valorHoraOrdinaria, pais)

    return {
      concepto: "feriado-no-trabajado",
      importe,
      trazas: [
        dia.esDescanso
          ? `R-05 · feriado en día de descanso, no trabajado: prevalece un solo día = ${importe}`
          : `R-05 · feriado no trabajado = ${importe}`,
      ],
    }
  }

  const importe = pagoSeptimoDia(dia.semanaCompleta, valorHoraOrdinaria, pais)

  return {
    concepto: "septimo-dia",
    importe,
    trazas: [
      dia.semanaCompleta
        ? `R-04 · séptimo día con semana completa = ${importe}`
        : `R-04 · semana incompleta: sin pago de séptimo día`,
    ],
  }
}

/** El día se trabajó: un solo recargo, el mayor de los que concurran. */
function diaTrabajado(
  dia: DiaEspecial,
  turno: Turno,
  valorHoraOrdinaria: Centavos,
  pais: PerfilPais,
): ResultadoDiaEspecial {
  const minutos = turno.hasta - turno.desde
  const { recargo, concepto } = recargoPredominante(dia, pais)

  const importe = aplicarFactor(
    valorHoraOrdinaria,
    multiplicarFactores(factor(minutos, MINUTOS_POR_HORA), recargo),
  )

  const trazas = [
    `${concepto === "feriado-trabajado" ? "R-05" : "R-04"} · ${minutos} min × ` +
      `${valorHoraOrdinaria} × ${recargo.numerador}/${recargo.denominador} = ${importe}`,
  ]

  if (dia.esDescanso && dia.esFeriado) {
    trazas.push(
      `R-04+R-05 · descanso y feriado concurrentes: prevalece el recargo mayor, ` +
        `no se acumulan`,
    )
  }

  return { concepto, importe, trazas }
}

/** Entre descanso y feriado gana el recargo más alto; nunca se suman. */
function recargoPredominante(
  dia: DiaEspecial,
  pais: PerfilPais,
): { recargo: Factor; concepto: ConceptoDiaEspecial } {
  const descanso = recargoDescanso(pais)
  const feriado = recargoFeriado(pais)

  if (dia.esDescanso && dia.esFeriado) {
    const feriadoEsMayor = mayor(feriado, descanso)

    return {
      recargo: feriadoEsMayor ? feriado : descanso,
      concepto: "descanso-y-feriado-trabajado",
    }
  }

  return dia.esFeriado
    ? { recargo: feriado, concepto: "feriado-trabajado" }
    : { recargo: descanso, concepto: "descanso-trabajado" }
}

/** Compara dos factores sin convertirlos a coma flotante. */
function mayor(a: Factor, b: Factor): boolean {
  return a.numerador * b.denominador > b.numerador * a.denominador
}

export { valorJornadaHabitual }

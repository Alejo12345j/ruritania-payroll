import type { Centavos } from "../values/dinero"

/**
 * R-08 — Grupos de tallas.
 *
 * El grupo produce en conjunto y su pago se reparte entre los integrantes. La
 * decisión difícil no es cuánto gana el grupo, sino **cómo se reparte** y qué
 * pasa con los centavos que no dividen.
 *
 * El reparto siempre suma el total del grupo: cada parte se redondea hacia
 * abajo y los centavos sobrantes se asignan por mayor resto. Un céntimo perdido
 * por integrante y por periodo es una diferencia que alguien acaba reclamando.
 */

export type EstrategiaReparto =
  /** Todos cobran lo mismo, sin mirar presencia ni producción. */
  | "partes-iguales"
  /** Proporcional al tiempo que cada uno estuvo en el grupo. */
  | "horas-presentes"
  /** Proporcional a las unidades atribuidas a cada uno. */
  | "eficiencia"

export interface IntegranteGrupo {
  readonly empleado: string
  readonly minutosPresente: number
  readonly unidades: number
}

export interface ParteEmpleado {
  readonly empleado: string
  readonly importe: Centavos
}

export interface RepartoGrupo {
  readonly porEmpleado: ParteEmpleado[]
  readonly estrategia: EstrategiaReparto
  readonly trazas: string[]
}

export function repartoGrupo(
  totalDelGrupo: Centavos,
  integrantes: IntegranteGrupo[],
  estrategia: EstrategiaReparto,
): RepartoGrupo {
  if (integrantes.length === 0) {
    throw new Error("Un grupo necesita al menos un integrante")
  }

  const trazas: string[] = []
  let pesos = pesosDe(integrantes, estrategia)

  // Sin peso que repartir (nadie estuvo presente, nadie produjo) no se puede
  // dividir: degrada a partes iguales en lugar de dividir por cero.
  if (pesos.every((peso) => peso === 0)) {
    pesos = integrantes.map(() => 1)
    trazas.push(
      `R-08 · sin peso que repartir con "${estrategia}": se reparte a partes iguales`,
    )
  }

  const porEmpleado = repartirProporcional(totalDelGrupo, integrantes, pesos)

  trazas.push(
    `R-08 · ${totalDelGrupo} repartido entre ${integrantes.length} integrantes ` +
      `por ${estrategia}`,
  )

  return { porEmpleado, estrategia, trazas }
}

function pesosDe(
  integrantes: IntegranteGrupo[],
  estrategia: EstrategiaReparto,
): number[] {
  switch (estrategia) {
    case "partes-iguales":
      return integrantes.map(() => 1)
    case "horas-presentes":
      return integrantes.map((integrante) => integrante.minutosPresente)
    case "eficiencia":
      return integrantes.map((integrante) => integrante.unidades)
  }
}

/**
 * Reparto proporcional por el método del mayor resto.
 *
 * Cada parte se calcula truncando, y los centavos que sobran se entregan a
 * quienes tengan el resto más alto. Así la suma de las partes es exactamente el
 * total, sin ajustes al último de la lista.
 */
function repartirProporcional(
  total: Centavos,
  integrantes: IntegranteGrupo[],
  pesos: number[],
): ParteEmpleado[] {
  const pesoTotal = pesos.reduce((suma, peso) => suma + peso, 0)

  const partes = integrantes.map((integrante, indice) => {
    const exacto = (total * pesos[indice]!) / pesoTotal

    return {
      empleado: integrante.empleado,
      base: Math.floor(exacto),
      resto: exacto - Math.floor(exacto),
      indice,
    }
  })

  let sobrante = total - partes.reduce((suma, parte) => suma + parte.base, 0)

  const porResto = [...partes].sort(
    (a, b) => b.resto - a.resto || a.indice - b.indice,
  )

  for (const parte of porResto) {
    if (sobrante <= 0) break
    parte.base += 1
    sobrante -= 1
  }

  return partes.map(({ empleado, base }) => ({ empleado, importe: base }))
}

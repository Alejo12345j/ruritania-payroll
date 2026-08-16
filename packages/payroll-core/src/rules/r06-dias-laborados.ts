import { aplicarFactor, factor, type Centavos, type Factor } from "../values/dinero"

/**
 * R-06 — Días laborados.
 *
 * Ajusta el salario fijo del periodo a los días que corresponde pagar: quien
 * ingresa o sale a mitad de quincena cobra su parte, quien falta sin justificar
 * pierde el día, y la incapacidad se separa de la ausencia porque no son lo
 * mismo ni para el empleado ni para la empresa.
 */

export type EstadoDia =
  /** Día efectivamente trabajado. */
  | "trabajado"
  /** Descanso semanal: va incluido en el salario del periodo. */
  | "descanso"
  /** Permiso con goce de sueldo. */
  | "permiso-remunerado"
  /** Falta sin justificar: se descuenta. */
  | "ausencia-injustificada"
  /** Cubierta por la seguridad social, no por el empleador. */
  | "incapacidad"
  /** Fuera de la relación laboral: antes del ingreso o tras la salida. */
  | "fuera-de-relacion"

export interface DiasLaborados {
  readonly diasDelPeriodo: number
  readonly diasPagados: number
  readonly diasAusencia: number
  readonly diasIncapacidad: number
  readonly proporcion: Factor
  readonly importe: Centavos
  readonly trazas: string[]
}

/** Estados que el empleador paga dentro del salario del periodo. */
const PAGADOS: ReadonlySet<EstadoDia> = new Set<EstadoDia>([
  "trabajado",
  "descanso",
  "permiso-remunerado",
])

export function diasLaborados(
  dias: EstadoDia[],
  salarioDelPeriodo: Centavos,
): DiasLaborados {
  if (dias.length === 0) {
    throw new Error("El periodo debe tener al menos un día")
  }

  const diasPagados = dias.filter((dia) => PAGADOS.has(dia)).length
  const proporcion = factor(diasPagados, dias.length)
  const importe = aplicarFactor(salarioDelPeriodo, proporcion)

  return {
    diasDelPeriodo: dias.length,
    diasPagados,
    diasAusencia: contar(dias, "ausencia-injustificada"),
    diasIncapacidad: contar(dias, "incapacidad"),
    proporcion,
    importe,
    trazas: [
      `R-06 · ${diasPagados} de ${dias.length} días pagados × ` +
        `${salarioDelPeriodo} = ${importe}`,
    ],
  }
}

function contar(dias: EstadoDia[], estado: EstadoDia): number {
  return dias.filter((dia) => dia === estado).length
}

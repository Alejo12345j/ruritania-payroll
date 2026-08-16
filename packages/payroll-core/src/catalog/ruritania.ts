import { desdeRUR, factor, type Centavos, type Factor } from "../values/dinero"

/**
 * Parámetros de Ruritania, un país ficticio.
 *
 * Sus jornadas, recargos y deducciones son inventados y deliberadamente
 * redondos. El motor demuestra el diseño de un sistema de reglas, no la
 * legislación laboral de ningún país real. Añadir una legislación real consiste
 * en escribir otro perfil con esta misma forma, sin tocar el motor.
 */
export interface PerfilPais {
  readonly codigo: string
  readonly moneda: string

  /** Minuto del día en que empieza la franja diurna. */
  readonly inicioFranjaDiurna: number
  /** Minuto del día en que empieza la franja nocturna. */
  readonly inicioFranjaNocturna: number

  /** A partir de estos minutos en franja nocturna, la jornada es nocturna. */
  readonly minutosNocturnosParaJornadaNocturna: number

  readonly jornadas: Readonly<Record<TipoJornada, LimiteJornada>>

  readonly recargoHoraExtraDiurna: Factor
  readonly recargoHoraExtraNocturna: Factor
  readonly recargoNocturno: Factor
  readonly recargoDiaDescanso: Factor
  readonly recargoFeriado: Factor

  readonly topeHorasExtraDiarias: number
  readonly topeHorasExtraSemanales: number

  readonly salarioMinimoMensual: Centavos
  readonly semanasVentanaPromedio: number

  readonly seguridadSocial: Deduccion
  readonly fondoPensiones: Deduccion
  readonly topeDescuentos: Factor

  /** Tramos anuales de renta, en orden ascendente. */
  readonly tramosRenta: readonly TramoRenta[]
  /** Periodos de pago al año: 24 con calendario quincenal. */
  readonly periodosPorAnio: number
}

export interface TramoRenta {
  /** Límite superior del tramo, o null para el último. */
  readonly hasta: Centavos | null
  readonly tasa: Factor
}

export type TipoJornada = "diurna" | "nocturna" | "mixta"

export interface LimiteJornada {
  readonly minutosDiarios: number
  readonly minutosSemanales: number
}

export interface Deduccion {
  readonly tasa: Factor
  /** Techo de cotización, o null si no lo tiene. */
  readonly techo: Centavos | null
}

const HORA = 60

/**
 * Perfil vigente desde el 1 de enero de 2026.
 *
 * No se edita cuando cambia un parámetro: se añade una versión nueva al
 * catálogo, en `catalogo.ts`. Ver `vigencia.ts` para el porqué.
 */
export const RURITANIA: PerfilPais = {
  codigo: "RUR",
  moneda: "RUR",

  inicioFranjaDiurna: 5 * HORA, // 05:00
  inicioFranjaNocturna: 19 * HORA, // 19:00

  minutosNocturnosParaJornadaNocturna: 3 * HORA,

  jornadas: {
    diurna: { minutosDiarios: 8 * HORA, minutosSemanales: 44 * HORA },
    nocturna: { minutosDiarios: 6 * HORA, minutosSemanales: 36 * HORA },
    mixta: { minutosDiarios: 7 * HORA, minutosSemanales: 42 * HORA },
  },

  recargoHoraExtraDiurna: factor(125, 100), // +25%
  recargoHoraExtraNocturna: factor(150, 100), // +50%
  recargoNocturno: factor(115, 100), // +15%
  recargoDiaDescanso: factor(200, 100), // +100%
  recargoFeriado: factor(200, 100), // +100%

  topeHorasExtraDiarias: 3,
  topeHorasExtraSemanales: 12,

  salarioMinimoMensual: desdeRUR(12_000),
  semanasVentanaPromedio: 4,

  seguridadSocial: { tasa: factor(4, 100), techo: desdeRUR(10_000) },
  fondoPensiones: { tasa: factor(15, 1000), techo: null },
  topeDescuentos: factor(35, 100),

  tramosRenta: [
    { hasta: desdeRUR(120_000), tasa: factor(0, 100) },
    { hasta: desdeRUR(300_000), tasa: factor(15, 100) },
    { hasta: desdeRUR(600_000), tasa: factor(25, 100) },
    { hasta: null, tasa: factor(30, 100) },
  ],
  periodosPorAnio: 24,
}

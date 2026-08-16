import { describe, expect, test } from "vitest"
import { RURITANIA } from "../src/catalog/ruritania"
import { aportes } from "../src/rules/r11-aportes"
import { retencionRenta } from "../src/rules/r12-retencion-renta"
import { deduccionesOrdenadas } from "../src/rules/r13-deducciones-ordenadas"
import { desdeRUR } from "../src/values/dinero"

/**
 * R-11 — Aportes de seguridad social y fondo de pensiones.
 */
describe("R-11 aportes", () => {
  test("aplica las tasas sobre la base imponible", () => {
    // 5 000,00 × 4% = 200,00 · 5 000,00 × 1,5% = 75,00.
    const resultado = aportes(desdeRUR(5_000), RURITANIA)

    expect(resultado.seguridadSocial).toBe(desdeRUR(200))
    expect(resultado.fondoPensiones).toBe(desdeRUR(75))
    expect(resultado.total).toBe(desdeRUR(275))
  })

  test("el techo de cotización congela la seguridad social", () => {
    // La base supera el techo de 10 000,00: el aporte se calcula sobre el techo.
    const resultado = aportes(desdeRUR(18_000), RURITANIA)

    expect(resultado.seguridadSocial).toBe(desdeRUR(400))
    expect(resultado.baseSeguridadSocial).toBe(desdeRUR(10_000))
  })

  test("el fondo de pensiones no tiene techo y sigue creciendo", () => {
    const resultado = aportes(desdeRUR(18_000), RURITANIA)

    expect(resultado.fondoPensiones).toBe(desdeRUR(270))
  })

  test("justo en el techo aún se cotiza sobre la base completa", () => {
    const resultado = aportes(desdeRUR(10_000), RURITANIA)

    expect(resultado.baseSeguridadSocial).toBe(desdeRUR(10_000))
    expect(resultado.seguridadSocial).toBe(desdeRUR(400))
  })

  test("sin base imponible no hay aportes", () => {
    const resultado = aportes(0, RURITANIA)

    expect(resultado.total).toBe(0)
  })
})

/**
 * R-12 — Retención de renta.
 *
 * Se proyecta el ingreso al año, se calcula el impuesto por tramos y se
 * retiene la parte que toca a este periodo.
 */
describe("R-12 retención de renta", () => {
  test("no retiene por debajo del primer tramo", () => {
    // 4 000,00 × 24 periodos = 96 000,00 al año, bajo el mínimo exento.
    const resultado = retencionRenta(desdeRUR(4_000), 24, RURITANIA)

    expect(resultado.impuestoAnual).toBe(0)
    expect(resultado.retencionDelPeriodo).toBe(0)
  })

  test("aplica los tramos de forma progresiva, no la tasa del tramo al total", () => {
    // 15 000,00 × 24 = 360 000,00 al año.
    //   primeros 120 000,00 al 0%   →       0,00
    //   180 000,00 al 15%           →  27 000,00
    //    60 000,00 al 25%           →  15 000,00
    //   impuesto anual              →  42 000,00
    //   por periodo (24)            →   1 750,00
    const resultado = retencionRenta(desdeRUR(15_000), 24, RURITANIA)

    expect(resultado.impuestoAnual).toBe(desdeRUR(42_000))
    expect(resultado.retencionDelPeriodo).toBe(desdeRUR(1_750))
  })

  test("el tramo superior no tiene límite", () => {
    // 30 000,00 × 24 = 720 000,00.
    //   0 + 27 000 + 75 000 + (120 000 × 30% = 36 000) = 138 000,00
    const resultado = retencionRenta(desdeRUR(30_000), 24, RURITANIA)

    expect(resultado.impuestoAnual).toBe(desdeRUR(138_000))
  })

  test("quien ingresa a mitad de año proyecta solo sus periodos restantes", () => {
    // Ocho periodos por delante, no veinticuatro: proyectar el año completo le
    // retendría como si hubiera ganado el triple de lo que va a ganar.
    const completo = retencionRenta(desdeRUR(15_000), 24, RURITANIA)
    const parcial = retencionRenta(desdeRUR(15_000), 8, RURITANIA)

    expect(parcial.impuestoAnual).toBeLessThan(completo.impuestoAnual)
    expect(parcial.periodosProyectados).toBe(8)
  })

  test("rechaza una proyección sin periodos", () => {
    expect(() => retencionRenta(desdeRUR(15_000), 0, RURITANIA)).toThrow(/periodos/i)
  })
})

/**
 * R-13 — Deducciones ordenadas.
 *
 * Préstamos, adelantos y embargos compiten por un tope: lo que no cabe se
 * difiere al periodo siguiente, no se cancela.
 */
describe("R-13 deducciones ordenadas", () => {
  const DEVENGADO = desdeRUR(10_000) // tope del 35% = 3 500,00

  test("aplica todas las deducciones cuando caben en el tope", () => {
    const resultado = deduccionesOrdenadas(
      [
        { concepto: "préstamo", importe: desdeRUR(1_000), prioridad: 2 },
        { concepto: "adelanto", importe: desdeRUR(500), prioridad: 3 },
      ],
      DEVENGADO,
      RURITANIA,
    )

    expect(resultado.aplicadas).toHaveLength(2)
    expect(resultado.total).toBe(desdeRUR(1_500))
    expect(resultado.diferidas).toEqual([])
  })

  test("respeta el tope del 35% de lo devengado", () => {
    const resultado = deduccionesOrdenadas(
      [{ concepto: "embargo", importe: desdeRUR(5_000), prioridad: 1 }],
      DEVENGADO,
      RURITANIA,
    )

    expect(resultado.total).toBe(desdeRUR(3_500))
    expect(resultado.tope).toBe(desdeRUR(3_500))
  })

  test("lo que no cabe en el tope se difiere, no se cancela", () => {
    const resultado = deduccionesOrdenadas(
      [{ concepto: "embargo", importe: desdeRUR(5_000), prioridad: 1 }],
      DEVENGADO,
      RURITANIA,
    )

    expect(resultado.diferidas).toEqual([
      { concepto: "embargo", importe: desdeRUR(1_500), prioridad: 1 },
    ])
  })

  test("la prioridad decide quién cobra primero cuando no alcanza", () => {
    // El embargo (prioridad 1) se cubre entero; el préstamo se lleva el resto.
    const resultado = deduccionesOrdenadas(
      [
        { concepto: "préstamo", importe: desdeRUR(2_000), prioridad: 2 },
        { concepto: "embargo", importe: desdeRUR(3_000), prioridad: 1 },
      ],
      DEVENGADO,
      RURITANIA,
    )

    expect(resultado.aplicadas).toEqual([
      { concepto: "embargo", importe: desdeRUR(3_000), prioridad: 1 },
      { concepto: "préstamo", importe: desdeRUR(500), prioridad: 2 },
    ])
    expect(resultado.diferidas).toEqual([
      { concepto: "préstamo", importe: desdeRUR(1_500), prioridad: 2 },
    ])
  })

  test("sin deducciones el total es cero", () => {
    const resultado = deduccionesOrdenadas([], DEVENGADO, RURITANIA)

    expect(resultado.total).toBe(0)
    expect(resultado.aplicadas).toEqual([])
  })

  test("deja constancia de lo diferido en la traza", () => {
    const resultado = deduccionesOrdenadas(
      [{ concepto: "embargo", importe: desdeRUR(5_000), prioridad: 1 }],
      DEVENGADO,
      RURITANIA,
    )

    expect(resultado.trazas.join(" ")).toMatch(/difiere/i)
  })
})

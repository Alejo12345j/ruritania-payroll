import { describe, expect, test } from "vitest"
import { produccionIndividual } from "../src/rules/r07-produccion-individual"
import { desdeRUR } from "../src/values/dinero"

/**
 * R-07 — Producción individual.
 *
 * Paga por unidades producidas y tarifa de la operación. Lo interesante no es
 * la multiplicación: es qué hacer cuando llega producción de un día en que el
 * empleado no estuvo.
 */
describe("R-07 producción individual", () => {
  test("paga las unidades a la tarifa de su operación", () => {
    const resultado = produccionIndividual([
      { fecha: "2026-03-10", operacion: "pegado", unidades: 120, tarifaPorUnidad: 250 },
    ])

    expect(resultado.unidades).toBe(120)
    expect(resultado.importe).toBe(desdeRUR(300))
  })

  test("suma operaciones con tarifas distintas", () => {
    const resultado = produccionIndividual([
      { fecha: "2026-03-10", operacion: "pegado", unidades: 100, tarifaPorUnidad: 250 },
      { fecha: "2026-03-10", operacion: "costura", unidades: 80, tarifaPorUnidad: 400 },
    ])

    expect(resultado.unidades).toBe(180)
    expect(resultado.importe).toBe(desdeRUR(570))
  })

  test("agrupa el detalle por operación", () => {
    const resultado = produccionIndividual([
      { fecha: "2026-03-10", operacion: "pegado", unidades: 100, tarifaPorUnidad: 250 },
      { fecha: "2026-03-11", operacion: "pegado", unidades: 50, tarifaPorUnidad: 250 },
      { fecha: "2026-03-11", operacion: "costura", unidades: 80, tarifaPorUnidad: 400 },
    ])

    expect(resultado.porOperacion).toEqual([
      { operacion: "pegado", unidades: 150, importe: desdeRUR(375) },
      { operacion: "costura", unidades: 80, importe: desdeRUR(320) },
    ])
  })

  test("la producción de un día no trabajado se paga, pero se marca", () => {
    // Producción registrada un día de ausencia: casi siempre es un error de
    // captura o un marcaje a nombre de otro. El motor no la descarta —eso
    // convertiría un problema de datos en un problema de sueldo— pero deja el
    // aviso para quien revisa el periodo.
    const resultado = produccionIndividual(
      [
        { fecha: "2026-03-10", operacion: "pegado", unidades: 100, tarifaPorUnidad: 250 },
        { fecha: "2026-03-11", operacion: "pegado", unidades: 60, tarifaPorUnidad: 250 },
      ],
      new Set(["2026-03-11"]),
    )

    expect(resultado.importe).toBe(desdeRUR(400))
    expect(resultado.inconsistencias).toEqual([
      { fecha: "2026-03-11", operacion: "pegado", unidades: 60, tarifaPorUnidad: 250 },
    ])
  })

  test("sin días no trabajados no hay inconsistencias", () => {
    const resultado = produccionIndividual([
      { fecha: "2026-03-10", operacion: "pegado", unidades: 100, tarifaPorUnidad: 250 },
    ])

    expect(resultado.inconsistencias).toEqual([])
  })

  test("un periodo sin producción no produce importe", () => {
    const resultado = produccionIndividual([])

    expect(resultado.unidades).toBe(0)
    expect(resultado.importe).toBe(0)
  })

  test("rechaza unidades negativas", () => {
    expect(() =>
      produccionIndividual([
        { fecha: "2026-03-10", operacion: "pegado", unidades: -5, tarifaPorUnidad: 250 },
      ]),
    ).toThrow(/unidades/i)
  })
})

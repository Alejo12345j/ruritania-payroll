import { describe, expect, test } from "vitest"
import { RURITANIA } from "../src/catalog/ruritania"
import { crearCatalogo, perfilVigente } from "../src/catalog/vigencia"
import { factor } from "../src/values/dinero"

/**
 * Vigencia temporal del catálogo.
 *
 * Las versiones no se editan: se añaden. Recalcular una planilla de hace seis
 * meses tiene que devolver lo que devolvió entonces, aunque los parámetros
 * hayan cambiado tres veces desde entonces. Es la propiedad que separa un motor
 * de nómina de una hoja de cálculo.
 */
const CON_RECARGO_MAYOR = {
  ...RURITANIA,
  recargoHoraExtraDiurna: factor(130, 100),
}

const CATALOGO = crearCatalogo("RUR", [
  { version: "2026.1", vigenteDesde: "2026-01-01", vigenteHasta: "2026-06-30", perfil: RURITANIA },
  { version: "2026.2", vigenteDesde: "2026-07-01", vigenteHasta: null, perfil: CON_RECARGO_MAYOR },
])

describe("perfilVigente", () => {
  test("devuelve la versión que estaba vigente en la fecha", () => {
    expect(perfilVigente(CATALOGO, "2026-03-10").version).toBe("2026.1")
    expect(perfilVigente(CATALOGO, "2026-08-16").version).toBe("2026.2")
  })

  test("una versión entra en vigor el mismo día que empieza", () => {
    expect(perfilVigente(CATALOGO, "2026-07-01").version).toBe("2026.2")
  })

  test("el último día de vigencia todavía pertenece a su versión", () => {
    expect(perfilVigente(CATALOGO, "2026-06-30").version).toBe("2026.1")
  })

  test("una versión sin fecha de fin sigue vigente indefinidamente", () => {
    expect(perfilVigente(CATALOGO, "2031-12-31").version).toBe("2026.2")
  })

  test("una fecha anterior al catálogo es un error explícito, no un valor por defecto", () => {
    expect(() => perfilVigente(CATALOGO, "2025-12-31")).toThrow(/vigente/i)
  })

  test("una fecha en un hueco del catálogo también es un error", () => {
    const conHueco = crearCatalogo("RUR", [
      { version: "a", vigenteDesde: "2026-01-01", vigenteHasta: "2026-03-31", perfil: RURITANIA },
      { version: "b", vigenteDesde: "2026-05-01", vigenteHasta: null, perfil: RURITANIA },
    ])

    expect(() => perfilVigente(conHueco, "2026-04-15")).toThrow(/vigente/i)
  })
})

describe("crearCatalogo", () => {
  test("rechaza versiones con vigencias solapadas", () => {
    expect(() =>
      crearCatalogo("RUR", [
        { version: "a", vigenteDesde: "2026-01-01", vigenteHasta: "2026-07-15", perfil: RURITANIA },
        { version: "b", vigenteDesde: "2026-07-01", vigenteHasta: null, perfil: RURITANIA },
      ]),
    ).toThrow(/solap/i)
  })

  test("rechaza una vigencia que termina antes de empezar", () => {
    expect(() =>
      crearCatalogo("RUR", [
        { version: "a", vigenteDesde: "2026-07-01", vigenteHasta: "2026-01-01", perfil: RURITANIA },
      ]),
    ).toThrow(/antes/i)
  })

  test("rechaza una fecha con formato inválido", () => {
    expect(() =>
      crearCatalogo("RUR", [
        { version: "a", vigenteDesde: "01/07/2026", vigenteHasta: null, perfil: RURITANIA },
      ]),
    ).toThrow(/formato/i)
  })

  test("rechaza un catálogo sin versiones", () => {
    expect(() => crearCatalogo("RUR", [])).toThrow(/al menos una/i)
  })

  test("ordena las versiones por fecha aunque lleguen desordenadas", () => {
    const catalogo = crearCatalogo("RUR", [
      { version: "b", vigenteDesde: "2026-07-01", vigenteHasta: null, perfil: RURITANIA },
      { version: "a", vigenteDesde: "2026-01-01", vigenteHasta: "2026-06-30", perfil: RURITANIA },
    ])

    expect(catalogo.versiones.map((v) => v.version)).toEqual(["a", "b"])
  })
})

describe("recálculo de un periodo pasado", () => {
  test("añadir una versión nueva no altera lo que dio un periodo anterior", () => {
    // Es la razón de ser de todo esto: en julio subió el recargo de hora extra
    // diurna del 25% al 30%. Recalcular marzo debe seguir dando el 25%.
    const marzo = perfilVigente(CATALOGO, "2026-03-10").perfil
    const agosto = perfilVigente(CATALOGO, "2026-08-16").perfil

    expect(marzo.recargoHoraExtraDiurna).toEqual(factor(125, 100))
    expect(agosto.recargoHoraExtraDiurna).toEqual(factor(130, 100))
  })
})

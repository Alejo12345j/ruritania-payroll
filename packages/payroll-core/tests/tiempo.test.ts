import { describe, expect, test } from "vitest"
import { RURITANIA } from "../src/catalog/ruritania"
import {
  clasificarJornada,
  hm,
  minutosPorFranja,
  partirEnFranjas,
  turno,
} from "../src/values/tiempo"

/**
 * El tiempo se maneja en minutos enteros desde el inicio del día del turno.
 * Un turno de 22:00 a 06:00 es [1320, 1800): cruza medianoche sin caso
 * especial, porque 1800 - 1440 = 360, o sea las 06:00 del día siguiente.
 */
describe("hm", () => {
  test("convierte una hora del día a minutos desde medianoche", () => {
    expect(hm(0, 0)).toBe(0)
    expect(hm(5, 0)).toBe(300)
    expect(hm(19, 0)).toBe(1140)
    expect(hm(23, 59)).toBe(1439)
  })
})

describe("turno", () => {
  test("un turno que termina antes de la hora de entrada cruza medianoche", () => {
    expect(turno(hm(22, 0), hm(6, 0))).toEqual({ desde: 1320, hasta: 1800 })
  })

  test("un turno dentro del mismo día no se desplaza", () => {
    expect(turno(hm(8, 0), hm(17, 0))).toEqual({ desde: 480, hasta: 1020 })
  })

  test("rechaza un turno sin duración", () => {
    expect(() => turno(hm(8, 0), hm(8, 0))).toThrow(/duración/i)
  })
})

describe("partirEnFranjas", () => {
  test("un turno íntegramente diurno da un solo tramo", () => {
    const tramos = partirEnFranjas(turno(hm(8, 0), hm(17, 0)), RURITANIA)

    expect(tramos).toEqual([
      { desde: 480, hasta: 1020, franja: "diurna", minutos: 540 },
    ])
  })

  test("un turno que cruza medianoche se parte en nocturno y diurno", () => {
    // 22:00 → 05:00 es nocturno (7 h) y 05:00 → 06:00 es diurno (1 h).
    const tramos = partirEnFranjas(turno(hm(22, 0), hm(6, 0)), RURITANIA)

    expect(tramos).toEqual([
      { desde: 1320, hasta: 1740, franja: "nocturna", minutos: 420 },
      { desde: 1740, hasta: 1800, franja: "diurna", minutos: 60 },
    ])
  })

  test("un turno de tarde se parte al entrar en la franja nocturna", () => {
    const tramos = partirEnFranjas(turno(hm(15, 0), hm(23, 0)), RURITANIA)

    expect(tramos).toEqual([
      { desde: 900, hasta: 1140, franja: "diurna", minutos: 240 },
      { desde: 1140, hasta: 1380, franja: "nocturna", minutos: 240 },
    ])
  })

  test("un turno que empieza justo en el límite de franja no genera tramo vacío", () => {
    const tramos = partirEnFranjas(turno(hm(19, 0), hm(23, 0)), RURITANIA)

    expect(tramos).toEqual([
      { desde: 1140, hasta: 1380, franja: "nocturna", minutos: 240 },
    ])
  })

  test("un turno de madrugada a mañana cruza el límite de las 05:00", () => {
    const tramos = partirEnFranjas(turno(hm(4, 0), hm(12, 0)), RURITANIA)

    expect(tramos).toEqual([
      { desde: 240, hasta: 300, franja: "nocturna", minutos: 60 },
      { desde: 300, hasta: 720, franja: "diurna", minutos: 420 },
    ])
  })

  test("un turno de más de 24 horas atraviesa las franjas varias veces", () => {
    const tramos = partirEnFranjas(turno(hm(8, 0), hm(8, 0) + 26 * 60), RURITANIA)

    expect(tramos.map((tramo) => tramo.franja)).toEqual([
      "diurna",
      "nocturna",
      "diurna",
    ])
    expect(tramos.reduce((total, tramo) => total + tramo.minutos, 0)).toBe(
      26 * 60,
    )
  })
})

describe("minutosPorFranja", () => {
  test("suma los minutos de cada franja del turno", () => {
    const tramos = partirEnFranjas(turno(hm(22, 0), hm(6, 0)), RURITANIA)

    expect(minutosPorFranja(tramos)).toEqual({ diurna: 60, nocturna: 420 })
  })
})

describe("clasificarJornada", () => {
  test("sin minutos nocturnos la jornada es diurna", () => {
    expect(clasificarJornada(turno(hm(8, 0), hm(17, 0)), RURITANIA)).toBe(
      "diurna",
    )
  })

  test("con menos de tres horas nocturnas la jornada es mixta", () => {
    // 17:00 → 21:00 deja 2 h en franja nocturna.
    expect(clasificarJornada(turno(hm(17, 0), hm(21, 0)), RURITANIA)).toBe(
      "mixta",
    )
  })

  test("con tres horas nocturnas o más la jornada es nocturna", () => {
    // 16:00 → 22:00 deja exactamente 3 h en franja nocturna.
    expect(clasificarJornada(turno(hm(16, 0), hm(22, 0)), RURITANIA)).toBe(
      "nocturna",
    )
  })
})

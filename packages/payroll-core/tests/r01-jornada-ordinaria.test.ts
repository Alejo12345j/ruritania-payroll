import { describe, expect, test } from "vitest"
import { RURITANIA } from "../src/catalog/ruritania"
import {
  jornadaOrdinariaDiaria,
  jornadaOrdinariaSemanal,
} from "../src/rules/r01-jornada-ordinaria"
import { hm, turno } from "../src/values/tiempo"

/**
 * R-01 — Jornada ordinaria.
 *
 * Reparte los minutos trabajados entre ordinarios y excedente, según el tipo de
 * jornada del turno y los topes diario y semanal del país. El excedente es la
 * entrada de R-02 (horas extra); R-01 no lo valora, solo lo separa.
 */
describe("R-01 jornada diaria", () => {
  test("una jornada diurna completa no deja excedente", () => {
    const resultado = jornadaOrdinariaDiaria(
      turno(hm(8, 0), hm(16, 0)),
      RURITANIA,
    )

    expect(resultado).toEqual({ tipo: "diurna", ordinarios: 480, excedente: 0 })
  })

  test("lo trabajado por encima del tope diurno es excedente", () => {
    // 10 h diurnas: 8 ordinarias y 2 de excedente.
    const resultado = jornadaOrdinariaDiaria(
      turno(hm(8, 0), hm(18, 0)),
      RURITANIA,
    )

    expect(resultado).toEqual({
      tipo: "diurna",
      ordinarios: 480,
      excedente: 120,
    })
  })

  test("la jornada nocturna tiene un tope menor, así que genera excedente antes", () => {
    // 22:00 → 06:00 son 8 h nocturnas, pero el tope nocturno es de 6 h.
    const resultado = jornadaOrdinariaDiaria(
      turno(hm(22, 0), hm(6, 0)),
      RURITANIA,
    )

    expect(resultado).toEqual({
      tipo: "nocturna",
      ordinarios: 360,
      excedente: 120,
    })
  })

  test("una jornada mixta se mide contra el tope mixto", () => {
    // 15:00 → 22:00 son 7 h con 3 h nocturnas… que ya la hacen nocturna.
    // 16:00 → 22:00 son 6 h con 3 h nocturnas: también nocturna.
    // 17:00 → 22:00 son 5 h con 3 h nocturnas: nocturna igualmente.
    // Para quedarnos en mixta hacen falta menos de 3 h nocturnas:
    // 13:00 → 20:00 son 7 h con 1 h nocturna.
    const resultado = jornadaOrdinariaDiaria(
      turno(hm(13, 0), hm(20, 0)),
      RURITANIA,
    )

    expect(resultado).toEqual({ tipo: "mixta", ordinarios: 420, excedente: 0 })
  })

  test("una jornada mixta larga deja excedente sobre su propio tope", () => {
    // 11:00 → 20:00 son 9 h con 1 h nocturna: mixta, tope 7 h.
    const resultado = jornadaOrdinariaDiaria(
      turno(hm(11, 0), hm(20, 0)),
      RURITANIA,
    )

    expect(resultado).toEqual({
      tipo: "mixta",
      ordinarios: 420,
      excedente: 120,
    })
  })

  test("una jornada corta no completa el tope y no genera excedente", () => {
    const resultado = jornadaOrdinariaDiaria(
      turno(hm(9, 0), hm(13, 0)),
      RURITANIA,
    )

    expect(resultado).toEqual({ tipo: "diurna", ordinarios: 240, excedente: 0 })
  })
})

describe("R-01 tope semanal", () => {
  test("seis jornadas diurnas completas superan el tope semanal", () => {
    // 6 × 8 h = 48 h trabajadas; el tope diurno semanal son 44 h.
    // Ningún día pasa del tope diario, pero la semana sí: 4 h a excedente.
    const semana = Array.from({ length: 6 }, () => turno(hm(8, 0), hm(16, 0)))

    const resultado = jornadaOrdinariaSemanal(semana, RURITANIA)

    expect(resultado.ordinarios).toBe(44 * 60)
    expect(resultado.excedente).toBe(4 * 60)
  })

  test("cinco jornadas diurnas completas caben dentro del tope semanal", () => {
    const semana = Array.from({ length: 5 }, () => turno(hm(8, 0), hm(16, 0)))

    const resultado = jornadaOrdinariaSemanal(semana, RURITANIA)

    expect(resultado.ordinarios).toBe(40 * 60)
    expect(resultado.excedente).toBe(0)
  })

  test("el excedente diario se acumula con el que genera el tope semanal", () => {
    // 6 días de 10 h diurnas: cada día aporta 8 ordinarias y 2 de excedente.
    // Ordinarias acumuladas: 48 h, recortadas a 44 por el tope semanal.
    // Excedente: 12 h diarias + 4 h recortadas = 16 h.
    const semana = Array.from({ length: 6 }, () => turno(hm(8, 0), hm(18, 0)))

    const resultado = jornadaOrdinariaSemanal(semana, RURITANIA)

    expect(resultado.ordinarios).toBe(44 * 60)
    expect(resultado.excedente).toBe(16 * 60)
  })

  test("cada día se clasifica por su propia jornada cuando el empleado cambia de turno a mitad de semana", () => {
    // Tres días diurnos de 8 h y tres noches de 6 h.
    const semana = [
      turno(hm(8, 0), hm(16, 0)),
      turno(hm(8, 0), hm(16, 0)),
      turno(hm(8, 0), hm(16, 0)),
      turno(hm(22, 0), hm(4, 0)),
      turno(hm(22, 0), hm(4, 0)),
      turno(hm(22, 0), hm(4, 0)),
    ]

    const resultado = jornadaOrdinariaSemanal(semana, RURITANIA)

    expect(resultado.porDia.map((dia) => dia.tipo)).toEqual([
      "diurna",
      "diurna",
      "diurna",
      "nocturna",
      "nocturna",
      "nocturna",
    ])
    // 24 h diurnas + 18 h nocturnas = 42 h, por debajo de cualquier tope semanal.
    expect(resultado.ordinarios).toBe(42 * 60)
    expect(resultado.excedente).toBe(0)
  })

  test("el tope semanal aplicado es el de la jornada predominante de la semana", () => {
    // Cuatro noches de 6 h y un día diurno de 8 h: predomina la nocturna,
    // cuyo tope semanal son 36 h. Total trabajado: 32 h, sin excedente.
    const semana = [
      turno(hm(22, 0), hm(4, 0)),
      turno(hm(22, 0), hm(4, 0)),
      turno(hm(22, 0), hm(4, 0)),
      turno(hm(22, 0), hm(4, 0)),
      turno(hm(8, 0), hm(16, 0)),
    ]

    const resultado = jornadaOrdinariaSemanal(semana, RURITANIA)

    expect(resultado.jornadaPredominante).toBe("nocturna")
    expect(resultado.ordinarios).toBe(32 * 60)
    expect(resultado.excedente).toBe(0)
  })

  test("una semana sin turnos no produce minutos", () => {
    const resultado = jornadaOrdinariaSemanal([], RURITANIA)

    expect(resultado.ordinarios).toBe(0)
    expect(resultado.excedente).toBe(0)
    expect(resultado.porDia).toEqual([])
  })
})

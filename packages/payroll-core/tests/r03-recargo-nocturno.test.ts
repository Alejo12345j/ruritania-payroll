import { describe, expect, test } from "vitest"
import { RURITANIA } from "../src/catalog/ruritania"
import { recargoNocturno } from "../src/rules/r03-recargo-nocturno"
import { desdeRUR } from "../src/values/dinero"
import { hm, turno } from "../src/values/tiempo"

/**
 * R-03 — Recargo nocturno.
 *
 * Paga el diferencial por trabajar de noche, y solo sobre las horas
 * **ordinarias**: las que exceden el tope ya las cobra R-02 con su propio
 * recargo nocturno del 50%. Sumar ambos sería pagar dos veces la misma noche.
 */
const VALOR_HORA = desdeRUR(50) // 5000 centavos

describe("R-03 recargo nocturno", () => {
  test("una jornada íntegramente diurna no genera recargo", () => {
    const resultado = recargoNocturno(
      turno(hm(8, 0), hm(16, 0)),
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.minutos).toBe(0)
    expect(resultado.importe).toBe(0)
  })

  test("una jornada nocturna completa recarga todas sus horas ordinarias", () => {
    // 22:00 → 04:00: 6 h, todas ordinarias y todas nocturnas.
    // 6 h × 50,00 × 15% = 45,00 RUR.
    const resultado = recargoNocturno(
      turno(hm(22, 0), hm(4, 0)),
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.minutos).toBe(360)
    expect(resultado.importe).toBe(desdeRUR(45))
  })

  test("solo se paga el diferencial, no la hora completa", () => {
    // La hora ordinaria ya va en el sueldo: R-03 añade el 15%, no el 115%.
    const resultado = recargoNocturno(
      turno(hm(22, 0), hm(4, 0)),
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.importe).toBeLessThan(desdeRUR(50) * 6)
    expect(resultado.importe).toBe(desdeRUR(45))
  })

  test("el excedente nocturno no entra: ya lo cobra R-02", () => {
    // 22:00 → 06:00 son 8 h nocturnas con tope de 6: las ordinarias van de
    // 22:00 a 04:00. Las dos horas restantes son extra y las paga R-02.
    const resultado = recargoNocturno(
      turno(hm(22, 0), hm(6, 0)),
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.minutos).toBe(360)
  })

  test("una jornada mixta recarga solo los minutos ordinarios de la franja nocturna", () => {
    // 13:00 → 20:00 son 7 h ordinarias (jornada mixta), con 1 h nocturna.
    // 1 h × 50,00 × 15% = 7,50 RUR.
    const resultado = recargoNocturno(
      turno(hm(13, 0), hm(20, 0)),
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.minutos).toBe(60)
    expect(resultado.importe).toBe(desdeRUR(7.5))
  })

  test("no hay recargo si toda la parte nocturna cae en el excedente", () => {
    // 10:00 → 21:00: jornada mixta, ordinarias de 10:00 a 17:00 (todas
    // diurnas). Los minutos nocturnos del turno están en el excedente.
    const resultado = recargoNocturno(
      turno(hm(10, 0), hm(21, 0)),
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.minutos).toBe(0)
    expect(resultado.importe).toBe(0)
  })

  test("un turno que cruza el amanecer recarga solo hasta las 05:00", () => {
    // 02:00 → 10:00 son 8 h con 3 h nocturnas: jornada nocturna, tope 6 h.
    // Ordinarias de 02:00 a 08:00, de las que 02:00–05:00 son nocturnas.
    const resultado = recargoNocturno(
      turno(hm(2, 0), hm(10, 0)),
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.minutos).toBe(180)
    expect(resultado.importe).toBe(desdeRUR(22.5))
  })

  test("deja la traza del diferencial aplicado", () => {
    const resultado = recargoNocturno(
      turno(hm(13, 0), hm(20, 0)),
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.trazas).toEqual([
      "R-03 · 60 min ordinarios en franja nocturna × 5000 × 15/100 = 750",
    ])
  })
})

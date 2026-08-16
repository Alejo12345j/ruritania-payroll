import { describe, expect, test } from "vitest"
import { RURITANIA } from "../src/catalog/ruritania"
import { horasExtra } from "../src/rules/r02-horas-extra"
import { desdeRUR } from "../src/values/dinero"
import { hm, turno } from "../src/values/tiempo"

/**
 * R-02 — Horas extra.
 *
 * Toma el excedente que separó R-01 y lo valora. El recargo no depende del tipo
 * de jornada del turno, sino de la franja horaria en la que cae cada minuto
 * extra: la misma hora extra puede empezar diurna y terminar nocturna.
 */
const VALOR_HORA = desdeRUR(50) // 50,00 RUR = 5000 centavos

describe("R-02 horas extra", () => {
  test("una jornada sin excedente no genera horas extra", () => {
    const resultado = horasExtra(turno(hm(8, 0), hm(16, 0)), VALOR_HORA, RURITANIA)

    expect(resultado.tramos).toEqual([])
    expect(resultado.minutos).toBe(0)
    expect(resultado.importe).toBe(0)
  })

  test("el excedente diurno se paga con el recargo del 25%", () => {
    // 08:00 → 18:00: 8 h ordinarias y 2 h extra, ambas en franja diurna.
    // 2 h × 50,00 × 1,25 = 125,00 RUR.
    const resultado = horasExtra(turno(hm(8, 0), hm(18, 0)), VALOR_HORA, RURITANIA)

    expect(resultado.tramos).toEqual([
      { franja: "diurna", minutos: 120, importe: desdeRUR(125) },
    ])
    expect(resultado.minutos).toBe(120)
    expect(resultado.importe).toBe(desdeRUR(125))
  })

  test("una hora extra que empieza diurna y termina nocturna se parte en dos recargos", () => {
    // 10:00 → 21:00 son 11 h con 2 h nocturnas: jornada mixta, tope 7 h.
    // Ordinarias hasta las 17:00; extra de 17:00 a 21:00.
    //   17:00 – 19:00 diurna:   2 h × 50,00 × 1,25 = 125,00
    //   19:00 – 21:00 nocturna: 2 h × 50,00 × 1,50 = 150,00
    const resultado = horasExtra(turno(hm(10, 0), hm(21, 0)), VALOR_HORA, RURITANIA)

    expect(resultado.tramos).toEqual([
      { franja: "diurna", minutos: 120, importe: desdeRUR(125) },
      { franja: "nocturna", minutos: 120, importe: desdeRUR(150) },
    ])
    expect(resultado.importe).toBe(desdeRUR(275))
  })

  test("el excedente de un turno nocturno cruza el amanecer y cambia de recargo", () => {
    // 22:00 → 06:00 son 8 h nocturnas, tope 6 h: ordinarias hasta las 04:00.
    //   04:00 – 05:00 nocturna: 1 h × 50,00 × 1,50 = 75,00
    //   05:00 – 06:00 diurna:   1 h × 50,00 × 1,25 = 62,50
    const resultado = horasExtra(turno(hm(22, 0), hm(6, 0)), VALOR_HORA, RURITANIA)

    expect(resultado.tramos).toEqual([
      { franja: "nocturna", minutos: 60, importe: desdeRUR(75) },
      { franja: "diurna", minutos: 60, importe: desdeRUR(62.5) },
    ])
    expect(resultado.importe).toBe(desdeRUR(137.5))
  })

  test("los minutos sueltos se valoran proporcionalmente", () => {
    // 08:00 → 16:30: 30 min extra diurnos.
    // 30/60 × 50,00 × 1,25 = 31,25 RUR.
    const resultado = horasExtra(
      turno(hm(8, 0), hm(16, 30)),
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.minutos).toBe(30)
    expect(resultado.importe).toBe(desdeRUR(31.25))
  })

  test("marca el exceso sobre el tope diario de horas extra sin dejar de pagarlo", () => {
    // 08:00 → 20:00 son 12 h con 1 h nocturna: jornada mixta, tope 7 h.
    // Extra: 5 h, por encima del tope de 3 h diarias que fija Ruritania.
    const resultado = horasExtra(turno(hm(8, 0), hm(20, 0)), VALOR_HORA, RURITANIA)

    expect(resultado.minutos).toBe(5 * 60)
    expect(resultado.excedeTopeDiario).toBe(true)
    expect(resultado.importe).toBeGreaterThan(0)
  })

  test("no marca exceso cuando las horas extra caben en el tope diario", () => {
    const resultado = horasExtra(turno(hm(8, 0), hm(18, 0)), VALOR_HORA, RURITANIA)

    expect(resultado.excedeTopeDiario).toBe(false)
  })

  test("cada tramo deja la traza de cómo se calculó", () => {
    const resultado = horasExtra(turno(hm(8, 0), hm(18, 0)), VALOR_HORA, RURITANIA)

    expect(resultado.trazas).toEqual([
      "R-02 · 120 min en franja diurna × 5000 × 125/100 = 12500",
    ])
  })
})

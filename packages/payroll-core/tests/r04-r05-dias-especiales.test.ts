import { describe, expect, test } from "vitest"
import { RURITANIA } from "../src/catalog/ruritania"
import { diaEspecial } from "../src/rules/dias-especiales"
import { desdeRUR } from "../src/values/dinero"
import { hm, turno } from "../src/values/tiempo"

/**
 * R-04 (día de descanso) y R-05 (feriados) se prueban juntas porque su
 * interacción es la decisión más discutible del catálogo: qué ocurre cuando un
 * feriado cae en el día de descanso del empleado.
 *
 * Ruritania: prevalece el mayor recargo, y nunca se acumulan.
 */
const VALOR_HORA = desdeRUR(50) // 5000 centavos
const JORNADA = desdeRUR(400) // 8 h × 50,00 = un día ordinario

describe("R-04 día de descanso", () => {
  test("un descanso no trabajado se paga si el empleado completó la semana", () => {
    const resultado = diaEspecial(
      { turno: null, esDescanso: true, esFeriado: false, semanaCompleta: true },
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.importe).toBe(JORNADA)
    expect(resultado.concepto).toBe("septimo-dia")
  })

  test("un descanso no trabajado no se paga si la semana quedó incompleta", () => {
    const resultado = diaEspecial(
      { turno: null, esDescanso: true, esFeriado: false, semanaCompleta: false },
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.importe).toBe(0)
  })

  test("trabajar el día de descanso paga las horas al doble", () => {
    // 6 h × 50,00 × 200% = 600,00 RUR.
    const resultado = diaEspecial(
      {
        turno: turno(hm(8, 0), hm(14, 0)),
        esDescanso: true,
        esFeriado: false,
        semanaCompleta: true,
      },
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.importe).toBe(desdeRUR(600))
    expect(resultado.concepto).toBe("descanso-trabajado")
  })

  test("al trabajar el descanso no se cobra además el séptimo día", () => {
    // Las horas ya se pagan al doble: sumar la jornada sería pagarla tres veces.
    const trabajado = diaEspecial(
      {
        turno: turno(hm(8, 0), hm(16, 0)),
        esDescanso: true,
        esFeriado: false,
        semanaCompleta: true,
      },
      VALOR_HORA,
      RURITANIA,
    )

    expect(trabajado.importe).toBe(desdeRUR(800))
    expect(trabajado.importe).toBeLessThan(desdeRUR(800) + JORNADA)
  })
})

describe("R-05 feriados", () => {
  test("un feriado no trabajado se paga sin condición de semana completa", () => {
    const resultado = diaEspecial(
      { turno: null, esDescanso: false, esFeriado: true, semanaCompleta: false },
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.importe).toBe(JORNADA)
    expect(resultado.concepto).toBe("feriado-no-trabajado")
  })

  test("trabajar un feriado paga las horas al doble", () => {
    const resultado = diaEspecial(
      {
        turno: turno(hm(8, 0), hm(16, 0)),
        esDescanso: false,
        esFeriado: true,
        semanaCompleta: true,
      },
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.importe).toBe(desdeRUR(800))
    expect(resultado.concepto).toBe("feriado-trabajado")
  })
})

describe("R-04 y R-05 concurrentes", () => {
  test("un feriado que cae en día de descanso y no se trabaja paga un solo día", () => {
    const resultado = diaEspecial(
      { turno: null, esDescanso: true, esFeriado: true, semanaCompleta: true },
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.importe).toBe(JORNADA)
    expect(resultado.importe).not.toBe(JORNADA * 2)
  })

  test("un feriado que cae en día de descanso y se trabaja lleva un solo recargo", () => {
    // 8 h × 50,00 × 200% = 800,00. Acumular ambos daría 1600,00.
    const resultado = diaEspecial(
      {
        turno: turno(hm(8, 0), hm(16, 0)),
        esDescanso: true,
        esFeriado: true,
        semanaCompleta: true,
      },
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.importe).toBe(desdeRUR(800))
    expect(resultado.importe).not.toBe(desdeRUR(1600))
  })

  test("la traza deja constancia de que hubo concurrencia", () => {
    const resultado = diaEspecial(
      {
        turno: turno(hm(8, 0), hm(16, 0)),
        esDescanso: true,
        esFeriado: true,
        semanaCompleta: true,
      },
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.trazas.join(" ")).toMatch(/prevalece/i)
  })
})

describe("día corriente", () => {
  test("un día que no es descanso ni feriado no produce importe por estas reglas", () => {
    const resultado = diaEspecial(
      {
        turno: turno(hm(8, 0), hm(16, 0)),
        esDescanso: false,
        esFeriado: false,
        semanaCompleta: true,
      },
      VALOR_HORA,
      RURITANIA,
    )

    expect(resultado.importe).toBe(0)
    expect(resultado.concepto).toBeNull()
  })
})

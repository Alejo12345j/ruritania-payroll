import { describe, expect, test } from "vitest"
import { diasLaborados, type EstadoDia } from "../src/rules/r06-dias-laborados"
import { desdeRUR } from "../src/values/dinero"

/**
 * R-06 — Días laborados.
 *
 * Ajusta el salario fijo del periodo a los días que corresponde pagar. Es la
 * regla que resuelve el empleado que entra o sale a mitad de quincena, el que
 * falta sin justificar y el que se incapacita.
 */
const SALARIO_QUINCENA = desdeRUR(15_000) // 1 000,00 RUR por día natural
const DIAS = 15

/** Construye una quincena con todos los días en el mismo estado. */
function quincena(estado: EstadoDia): EstadoDia[] {
  return Array.from({ length: DIAS }, () => estado)
}

describe("R-06 días laborados", () => {
  test("un periodo trabajado por completo paga el salario íntegro", () => {
    const resultado = diasLaborados(quincena("trabajado"), SALARIO_QUINCENA)

    expect(resultado.diasPagados).toBe(15)
    expect(resultado.importe).toBe(SALARIO_QUINCENA)
  })

  test("los días de descanso del periodo se pagan: van dentro del salario fijo", () => {
    const dias = quincena("trabajado")
    dias[6] = "descanso"
    dias[13] = "descanso"

    const resultado = diasLaborados(dias, SALARIO_QUINCENA)

    expect(resultado.diasPagados).toBe(15)
    expect(resultado.importe).toBe(SALARIO_QUINCENA)
  })

  test("un empleado que ingresa el día 8 cobra la parte proporcional", () => {
    const dias = quincena("trabajado")
    for (let i = 0; i < 7; i++) dias[i] = "fuera-de-relacion"

    const resultado = diasLaborados(dias, SALARIO_QUINCENA)

    expect(resultado.diasPagados).toBe(8)
    expect(resultado.importe).toBe(desdeRUR(8_000))
  })

  test("un empleado que sale a mitad de periodo cobra hasta su último día", () => {
    const dias = quincena("trabajado")
    for (let i = 10; i < DIAS; i++) dias[i] = "fuera-de-relacion"

    const resultado = diasLaborados(dias, SALARIO_QUINCENA)

    expect(resultado.diasPagados).toBe(10)
    expect(resultado.importe).toBe(desdeRUR(10_000))
  })

  test("las ausencias injustificadas se descuentan", () => {
    const dias = quincena("trabajado")
    dias[3] = "ausencia-injustificada"
    dias[4] = "ausencia-injustificada"

    const resultado = diasLaborados(dias, SALARIO_QUINCENA)

    expect(resultado.diasPagados).toBe(13)
    expect(resultado.diasAusencia).toBe(2)
    expect(resultado.importe).toBe(desdeRUR(13_000))
  })

  test("la incapacidad no la paga el empleador, pero se reporta aparte", () => {
    // No es una ausencia: la cubre la seguridad social. Confundirlas convierte
    // un derecho del empleado en un descuento disciplinario.
    const dias = quincena("trabajado")
    dias[2] = "incapacidad"
    dias[3] = "incapacidad"
    dias[4] = "incapacidad"

    const resultado = diasLaborados(dias, SALARIO_QUINCENA)

    expect(resultado.diasPagados).toBe(12)
    expect(resultado.diasIncapacidad).toBe(3)
    expect(resultado.diasAusencia).toBe(0)
  })

  test("el permiso remunerado sí se paga", () => {
    const dias = quincena("trabajado")
    dias[5] = "permiso-remunerado"

    const resultado = diasLaborados(dias, SALARIO_QUINCENA)

    expect(resultado.diasPagados).toBe(15)
    expect(resultado.importe).toBe(SALARIO_QUINCENA)
  })

  test("la proporción se calcula sobre los días del periodo, no sobre 30", () => {
    const dias = quincena("trabajado")
    dias[0] = "ausencia-injustificada"

    const resultado = diasLaborados(dias, SALARIO_QUINCENA)

    expect(resultado.proporcion).toEqual({ numerador: 14, denominador: 15 })
  })

  test("un periodo sin días pagados no produce importe", () => {
    const resultado = diasLaborados(quincena("fuera-de-relacion"), SALARIO_QUINCENA)

    expect(resultado.diasPagados).toBe(0)
    expect(resultado.importe).toBe(0)
  })

  test("redondea al centavo cuando la proporción no es exacta", () => {
    // 7 de 15 días sobre 10 000,00 → 4 666,666… → 4 666,67.
    const dias = quincena("fuera-de-relacion")
    for (let i = 0; i < 7; i++) dias[i] = "trabajado"

    const resultado = diasLaborados(dias, desdeRUR(10_000))

    expect(resultado.importe).toBe(466_667)
  })

  test("rechaza un periodo vacío", () => {
    expect(() => diasLaborados([], SALARIO_QUINCENA)).toThrow(/periodo/i)
  })

  test("deja la traza de la proporción aplicada", () => {
    const dias = quincena("trabajado")
    dias[0] = "ausencia-injustificada"

    const resultado = diasLaborados(dias, SALARIO_QUINCENA)

    expect(resultado.trazas).toEqual([
      "R-06 · 14 de 15 días pagados × 1500000 = 1400000",
    ])
  })
})

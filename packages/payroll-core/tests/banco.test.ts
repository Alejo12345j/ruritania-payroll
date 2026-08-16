import { describe, expect, test } from "vitest"
import { RURITANIA } from "../src/catalog/ruritania"
import { generarDias, medirCalculo, pseudoaleatorio } from "../src/testing/banco"

/**
 * El banco de pruebas mide, así que su carga tiene que ser reproducible: si dos
 * ejecuciones calculan cosas distintas, los tiempos no se pueden comparar.
 */
describe("banco de pruebas", () => {
  test("la misma semilla produce exactamente la misma carga", () => {
    expect(generarDias(20, 2, 1234)).toEqual(generarDias(20, 2, 1234))
  })

  test("semillas distintas producen cargas distintas", () => {
    expect(generarDias(20, 2, 1234)).not.toEqual(generarDias(20, 2, 4321))
  })

  test("el pseudoaleatorio devuelve valores en [0, 1)", () => {
    const azar = pseudoaleatorio(99)

    for (let i = 0; i < 500; i++) {
      const valor = azar()
      expect(valor).toBeGreaterThanOrEqual(0)
      expect(valor).toBeLessThan(1)
    }
  })

  test("genera un día por empleado y periodo", () => {
    expect(generarDias(30, 12).length).toBe(360)
  })

  test("calcular la misma carga dos veces da el mismo importe", () => {
    const dias = generarDias(50, 4, 777)
    const reloj = () => 0

    expect(medirCalculo(dias, RURITANIA, reloj).importeTotal).toBe(
      medirCalculo(dias, RURITANIA, reloj).importeTotal,
    )
  })

  test("mide con el reloj que se le pasa, sin depender del entorno", () => {
    let marca = 0
    const relojFalso = () => (marca += 250)

    const resultado = medirCalculo(generarDias(10, 1), RURITANIA, relojFalso)

    expect(resultado.milisegundos).toBe(250)
    expect(resultado.diasPorSegundo).toBe(40)
  })

  test("una carga vacía no produce importe ni divide por cero", () => {
    const resultado = medirCalculo([], RURITANIA, () => 0)

    expect(resultado.dias).toBe(0)
    expect(resultado.importeTotal).toBe(0)
    expect(resultado.diasPorSegundo).toBe(0)
  })
})

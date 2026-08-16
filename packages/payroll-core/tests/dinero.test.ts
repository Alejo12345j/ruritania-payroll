import { describe, expect, test } from "vitest"
import {
  aplicarFactor,
  desdeRUR,
  factor,
  formatear,
  sumar,
  type Centavos,
} from "../src/values/dinero"

describe("dinero", () => {
  test("convierte una cantidad en reales a centavos enteros", () => {
    expect(desdeRUR(12.34)).toBe(1234)
  })

  test("suma sin arrastrar error de coma flotante", () => {
    // 0.1 + 0.2 en coma flotante da 0.30000000000000004; en centavos, 30.
    const total = sumar(desdeRUR(0.1), desdeRUR(0.2))

    expect(total).toBe(30)
  })

  test("aplica un recargo del 25% sobre una hora ordinaria", () => {
    const horaOrdinaria: Centavos = 5000

    expect(aplicarFactor(horaOrdinaria, factor(125, 100))).toBe(6250)
  })

  test("no pierde el medio centavo al aplicar un factor no representable en binario", () => {
    // 100 * 1.005 en coma flotante da 100.49999999999999 y redondearía a 100.
    // Con el factor como fracción entera, 100 * 1005 / 1000 = 100,5 → 101.
    expect(aplicarFactor(desdeRUR(1.0), factor(1005, 1000))).toBe(101)
  })

  test("redondea el medio centavo alejándose de cero también en negativos", () => {
    // Una deducción de -100,5 centavos redondea a -101, no a -100.
    expect(aplicarFactor(-10_000, factor(1005, 100_000))).toBe(-101)
  })

  test("el total es la suma de líneas ya redondeadas, no el redondeo de la suma", () => {
    // Tres líneas de 55,5 centavos: cada una redondea a 56 → 168.
    // Redondear la suma (166,5) daría 167. La decisión está fijada aquí.
    const linea = aplicarFactor(desdeRUR(1.11), factor(1, 2))
    expect(linea).toBe(56)

    expect(sumar(linea, linea, linea)).toBe(168)
  })

  test("rechaza un factor con denominador cero", () => {
    expect(() => factor(1, 0)).toThrow(/denominador/i)
  })

  test("formatea centavos como cantidad en reales ruritanos", () => {
    expect(formatear(123_456)).toBe("1234.56 RUR")
  })

  test("formatea el cero con sus dos decimales", () => {
    expect(formatear(0)).toBe("0.00 RUR")
  })
})

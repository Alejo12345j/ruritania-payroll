import { describe, expect, test } from "vitest"
import { RURITANIA } from "../src/catalog/ruritania"
import { promedioSalarial } from "../src/rules/r09-promedio-salarial"
import { minimoGarantizado } from "../src/rules/r10-minimo-garantizado"
import { desdeRUR } from "../src/values/dinero"

/**
 * R-09 — Promedio salarial.
 *
 * Quien cobra por producción no tiene un valor de hora fijo, así que sus horas
 * extra y sus feriados se valoran con el promedio de lo que ha venido ganando.
 */
describe("R-09 promedio salarial", () => {
  test("promedia lo devengado por hora en la ventana", () => {
    // 4 semanas de 2 400,00 en 480 h → 5,00 por hora... con cifras redondas:
    // 60 000 centavos en 12 horas = 5 000 por hora.
    const resultado = promedioSalarial(
      [
        { semana: "2026-W06", devengado: desdeRUR(600), minutos: 720 },
        { semana: "2026-W07", devengado: desdeRUR(600), minutos: 720 },
        { semana: "2026-W08", devengado: desdeRUR(600), minutos: 720 },
        { semana: "2026-W09", devengado: desdeRUR(600), minutos: 720 },
      ],
      RURITANIA,
    )

    expect(resultado.valorHora).toBe(desdeRUR(50))
    expect(resultado.semanasUsadas).toBe(4)
  })

  test("usa solo las últimas semanas de la ventana", () => {
    // Ruritania promedia 4 semanas: la quinta, mucho más baja, no debe entrar.
    const resultado = promedioSalarial(
      [
        { semana: "2026-W05", devengado: desdeRUR(60), minutos: 720 },
        { semana: "2026-W06", devengado: desdeRUR(600), minutos: 720 },
        { semana: "2026-W07", devengado: desdeRUR(600), minutos: 720 },
        { semana: "2026-W08", devengado: desdeRUR(600), minutos: 720 },
        { semana: "2026-W09", devengado: desdeRUR(600), minutos: 720 },
      ],
      RURITANIA,
    )

    expect(resultado.valorHora).toBe(desdeRUR(50))
    expect(resultado.semanasUsadas).toBe(4)
  })

  test("un empleado con menos historial promedia solo lo que tiene", () => {
    // Rellenar con ceros hundiría el promedio y le recortaría las extras a
    // quien acaba de entrar. Se promedia sobre las semanas disponibles.
    const resultado = promedioSalarial(
      [
        { semana: "2026-W08", devengado: desdeRUR(600), minutos: 720 },
        { semana: "2026-W09", devengado: desdeRUR(600), minutos: 720 },
      ],
      RURITANIA,
    )

    expect(resultado.valorHora).toBe(desdeRUR(50))
    expect(resultado.semanasUsadas).toBe(2)
    expect(resultado.historialCompleto).toBe(false)
  })

  test("las semanas sin minutos no distorsionan el promedio", () => {
    // Una semana de vacaciones sin producción no debe contar como una semana
    // de cero por hora: no aporta ni minutos ni devengado.
    const resultado = promedioSalarial(
      [
        { semana: "2026-W08", devengado: desdeRUR(600), minutos: 720 },
        { semana: "2026-W09", devengado: 0, minutos: 0 },
      ],
      RURITANIA,
    )

    expect(resultado.valorHora).toBe(desdeRUR(50))
  })

  test("sin historial no hay promedio que calcular", () => {
    expect(() => promedioSalarial([], RURITANIA)).toThrow(/historial/i)
  })

  test("un historial sin minutos trabajados tampoco produce promedio", () => {
    expect(() =>
      promedioSalarial([{ semana: "2026-W09", devengado: 0, minutos: 0 }], RURITANIA),
    ).toThrow(/minutos/i)
  })
})

/**
 * R-10 — Mínimo garantizado.
 *
 * Quien cobra por producción no puede quedar por debajo del mínimo: si la línea
 * se para, la empresa completa la diferencia.
 */
describe("R-10 mínimo garantizado", () => {
  test("no complementa cuando lo devengado supera el mínimo", () => {
    const resultado = minimoGarantizado(desdeRUR(8_000), 15, 15, desdeRUR(6_000))

    expect(resultado.complemento).toBe(0)
    expect(resultado.aplicado).toBe(false)
  })

  test("completa la diferencia cuando la producción se queda corta", () => {
    // Una parada de línea deja el devengado en 4 000,00 frente a un mínimo de
    // 6 000,00: la empresa pone los 2 000,00 restantes.
    const resultado = minimoGarantizado(desdeRUR(4_000), 15, 15, desdeRUR(6_000))

    expect(resultado.complemento).toBe(desdeRUR(2_000))
    expect(resultado.aplicado).toBe(true)
  })

  test("el mínimo se prorratea por los días pagados", () => {
    // Ocho días de quince: el mínimo aplicable es 3 200,00, no 6 000,00.
    const resultado = minimoGarantizado(desdeRUR(3_000), 8, 15, desdeRUR(6_000))

    expect(resultado.minimoAplicable).toBe(desdeRUR(3_200))
    expect(resultado.complemento).toBe(desdeRUR(200))
  })

  test("quien no tuvo días pagados no tiene mínimo que garantizar", () => {
    const resultado = minimoGarantizado(0, 0, 15, desdeRUR(6_000))

    expect(resultado.minimoAplicable).toBe(0)
    expect(resultado.complemento).toBe(0)
  })

  test("deja la traza del complemento aplicado", () => {
    const resultado = minimoGarantizado(desdeRUR(4_000), 15, 15, desdeRUR(6_000))

    expect(resultado.trazas.join(" ")).toMatch(/complementa/i)
  })

  test("rechaza un periodo sin días", () => {
    expect(() => minimoGarantizado(0, 0, 0, desdeRUR(6_000))).toThrow(/periodo/i)
  })
})

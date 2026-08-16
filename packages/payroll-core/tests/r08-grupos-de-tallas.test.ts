import { describe, expect, test } from "vitest"
import { repartoGrupo } from "../src/rules/r08-grupos-de-tallas"
import { desdeRUR, sumar } from "../src/values/dinero"

/**
 * R-08 — Grupos de tallas.
 *
 * El grupo produce en conjunto y el pago se reparte entre sus integrantes. La
 * decisión difícil no es cuánto gana el grupo: es cómo se reparte, y qué se
 * hace con los centavos que no dividen.
 */
const TOTAL = desdeRUR(1_000)

describe("R-08 reparto del grupo", () => {
  test("por horas presentes, quien estuvo más cobra más", () => {
    const resultado = repartoGrupo(
      TOTAL,
      [
        { empleado: "ana", minutosPresente: 480, unidades: 100 },
        { empleado: "beto", minutosPresente: 240, unidades: 100 },
      ],
      "horas-presentes",
    )

    expect(resultado.porEmpleado).toEqual([
      { empleado: "ana", importe: desdeRUR(666.67) },
      { empleado: "beto", importe: desdeRUR(333.33) },
    ])
  })

  test("a partes iguales, la presencia no cuenta", () => {
    const resultado = repartoGrupo(
      TOTAL,
      [
        { empleado: "ana", minutosPresente: 480, unidades: 100 },
        { empleado: "beto", minutosPresente: 240, unidades: 100 },
      ],
      "partes-iguales",
    )

    expect(resultado.porEmpleado).toEqual([
      { empleado: "ana", importe: desdeRUR(500) },
      { empleado: "beto", importe: desdeRUR(500) },
    ])
  })

  test("por eficiencia, reparte según las unidades atribuidas", () => {
    const resultado = repartoGrupo(
      TOTAL,
      [
        { empleado: "ana", minutosPresente: 480, unidades: 150 },
        { empleado: "beto", minutosPresente: 480, unidades: 50 },
      ],
      "eficiencia",
    )

    expect(resultado.porEmpleado).toEqual([
      { empleado: "ana", importe: desdeRUR(750) },
      { empleado: "beto", importe: desdeRUR(250) },
    ])
  })

  test("el reparto suma exactamente el total del grupo, sin centavos perdidos", () => {
    // 1000,00 entre tres partes iguales no divide: 333,333… cada una.
    // Repartir 333,33 a los tres dejaría un centavo sin dueño.
    const resultado = repartoGrupo(
      TOTAL,
      [
        { empleado: "ana", minutosPresente: 480, unidades: 100 },
        { empleado: "beto", minutosPresente: 480, unidades: 100 },
        { empleado: "caro", minutosPresente: 480, unidades: 100 },
      ],
      "partes-iguales",
    )

    const repartido = sumar(...resultado.porEmpleado.map((e) => e.importe))
    expect(repartido).toBe(TOTAL)
  })

  test("el centavo sobrante va a quien tenga el mayor resto", () => {
    const resultado = repartoGrupo(
      TOTAL,
      [
        { empleado: "ana", minutosPresente: 480, unidades: 100 },
        { empleado: "beto", minutosPresente: 480, unidades: 100 },
        { empleado: "caro", minutosPresente: 480, unidades: 100 },
      ],
      "partes-iguales",
    )

    // Todos tienen el mismo resto: desempata el orden, y lo recibe el primero.
    expect(resultado.porEmpleado[0]!.importe).toBe(33_334)
    expect(resultado.porEmpleado[1]!.importe).toBe(33_333)
    expect(resultado.porEmpleado[2]!.importe).toBe(33_333)
  })

  test("un integrante que no estuvo presente no cobra por horas", () => {
    const resultado = repartoGrupo(
      TOTAL,
      [
        { empleado: "ana", minutosPresente: 480, unidades: 100 },
        { empleado: "beto", minutosPresente: 0, unidades: 0 },
      ],
      "horas-presentes",
    )

    expect(resultado.porEmpleado).toEqual([
      { empleado: "ana", importe: TOTAL },
      { empleado: "beto", importe: 0 },
    ])
  })

  test("un empleado que cambia de grupo a mitad de periodo cobra de cada uno según su presencia", () => {
    // Es el caso que motivó el rediseño: ana pasa media jornada en cada grupo.
    const grupoManana = repartoGrupo(
      desdeRUR(600),
      [
        { empleado: "ana", minutosPresente: 240, unidades: 50 },
        { empleado: "beto", minutosPresente: 480, unidades: 100 },
      ],
      "horas-presentes",
    )
    const grupoTarde = repartoGrupo(
      desdeRUR(400),
      [
        { empleado: "ana", minutosPresente: 240, unidades: 50 },
        { empleado: "caro", minutosPresente: 480, unidades: 100 },
      ],
      "horas-presentes",
    )

    const deAna = sumar(
      grupoManana.porEmpleado[0]!.importe,
      grupoTarde.porEmpleado[0]!.importe,
    )

    expect(deAna).toBe(desdeRUR(333.33))
  })

  test("si nadie aporta peso, el reparto es a partes iguales", () => {
    // Sin presencia ni unidades, dividir por cero no es una opción: el reparto
    // degrada a partes iguales y lo deja dicho en la traza.
    const resultado = repartoGrupo(
      TOTAL,
      [
        { empleado: "ana", minutosPresente: 0, unidades: 0 },
        { empleado: "beto", minutosPresente: 0, unidades: 0 },
      ],
      "horas-presentes",
    )

    expect(resultado.porEmpleado).toEqual([
      { empleado: "ana", importe: desdeRUR(500) },
      { empleado: "beto", importe: desdeRUR(500) },
    ])
    expect(resultado.trazas.join(" ")).toMatch(/partes iguales/i)
  })

  test("rechaza un grupo vacío", () => {
    expect(() => repartoGrupo(TOTAL, [], "horas-presentes")).toThrow(/integrante/i)
  })
})

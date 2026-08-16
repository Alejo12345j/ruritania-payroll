import { describe, expect, test } from "vitest"
import { cerrarPeriodo, sellarLineas } from "../src/rules/r15-cierre"
import { periodosDelMes, semanasDelPeriodo } from "../src/rules/r16-calendario"
import { retroactivos } from "../src/rules/r14-retroactivos"
import { desdeRUR } from "../src/values/dinero"

/**
 * R-14 — Retroactivos.
 *
 * Un periodo cerrado no se reabre: la diferencia se paga en el periodo actual,
 * con referencia al periodo que la originó.
 */
describe("R-14 retroactivos", () => {
  test("calcula la diferencia entre lo pagado y lo que correspondía", () => {
    const resultado = retroactivos([
      {
        periodo: "2026-03-Q1",
        concepto: "aumento retroactivo",
        pagado: desdeRUR(10_000),
        correcto: desdeRUR(11_000),
      },
    ])

    expect(resultado.total).toBe(desdeRUR(1_000))
    expect(resultado.lineas[0]!.diferencia).toBe(desdeRUR(1_000))
  })

  test("un ajuste a la baja produce una diferencia negativa, no se ignora", () => {
    // Si se pagó de más, la corrección también corresponde: ocultarla dejaría
    // el descuadre vivo en la contabilidad del periodo cerrado.
    const resultado = retroactivos([
      {
        periodo: "2026-03-Q1",
        concepto: "corrección de horas",
        pagado: desdeRUR(11_000),
        correcto: desdeRUR(10_000),
      },
    ])

    expect(resultado.total).toBe(desdeRUR(-1_000))
  })

  test("acumula ajustes de varios periodos con su referencia", () => {
    const resultado = retroactivos([
      { periodo: "2026-03-Q1", concepto: "aumento", pagado: desdeRUR(10_000), correcto: desdeRUR(10_500) },
      { periodo: "2026-03-Q2", concepto: "aumento", pagado: desdeRUR(10_000), correcto: desdeRUR(10_500) },
    ])

    expect(resultado.total).toBe(desdeRUR(1_000))
    expect(resultado.lineas.map((linea) => linea.periodo)).toEqual([
      "2026-03-Q1",
      "2026-03-Q2",
    ])
  })

  test("los ajustes sin diferencia no generan línea", () => {
    const resultado = retroactivos([
      { periodo: "2026-03-Q1", concepto: "revisión", pagado: desdeRUR(10_000), correcto: desdeRUR(10_000) },
    ])

    expect(resultado.lineas).toEqual([])
    expect(resultado.total).toBe(0)
  })
})

/**
 * R-15 — Cierre idempotente.
 *
 * Un reproceso lanzado dos veces por un fallo de red no puede duplicar la
 * planilla ni alterar lo ya cerrado. El sello es la huella del contenido.
 */
describe("R-15 cierre idempotente", () => {
  const LINEAS = [
    { empleado: "ana", concepto: "ordinario", importe: desdeRUR(10_000) },
    { empleado: "beto", concepto: "ordinario", importe: desdeRUR(9_000) },
  ]

  test("sellar el mismo contenido produce siempre el mismo sello", () => {
    expect(sellarLineas(LINEAS)).toBe(sellarLineas(LINEAS))
  })

  test("el orden de las líneas no cambia el sello", () => {
    // El sello es del contenido, no del orden en que se listó.
    expect(sellarLineas(LINEAS)).toBe(sellarLineas([...LINEAS].reverse()))
  })

  test("un importe distinto produce un sello distinto", () => {
    const alterado = [LINEAS[0]!, { ...LINEAS[1]!, importe: desdeRUR(9_001) }]

    expect(sellarLineas(alterado)).not.toBe(sellarLineas(LINEAS))
  })

  test("cerrar un periodo abierto lo sella", () => {
    const resultado = cerrarPeriodo("2026-03-Q1", LINEAS, null)

    expect(resultado.estado).toBe("cerrado")
    expect(resultado.sello).toBe(sellarLineas(LINEAS))
  })

  test("repetir el cierre con el mismo contenido no duplica nada", () => {
    const primero = cerrarPeriodo("2026-03-Q1", LINEAS, null)
    const segundo = cerrarPeriodo("2026-03-Q1", LINEAS, primero.sello)

    expect(segundo.estado).toBe("ya-cerrado")
    expect(segundo.sello).toBe(primero.sello)
  })

  test("recerrar con contenido distinto se rechaza: eso es un retroactivo", () => {
    // Reabrir un periodo cerrado reescribiría el pasado. La corrección viaja
    // por R-14, en el periodo actual y con su referencia.
    const primero = cerrarPeriodo("2026-03-Q1", LINEAS, null)
    const alterado = [LINEAS[0]!, { ...LINEAS[1]!, importe: desdeRUR(9_500) }]

    expect(() => cerrarPeriodo("2026-03-Q1", alterado, primero.sello)).toThrow(
      /retroactivo/i,
    )
  })

  test("un periodo sin líneas también se puede cerrar", () => {
    const resultado = cerrarPeriodo("2026-03-Q1", [], null)

    expect(resultado.estado).toBe("cerrado")
    expect(resultado.totalCerrado).toBe(0)
  })
})

/**
 * R-16 — Calendario de pagos.
 */
describe("R-16 calendario", () => {
  test("un mes de 31 días produce quincenas de 15 y 16 días", () => {
    const periodos = periodosDelMes(2026, 3, "quincenal")

    expect(periodos).toEqual([
      { codigo: "2026-03-Q1", desde: "2026-03-01", hasta: "2026-03-15", dias: 15 },
      { codigo: "2026-03-Q2", desde: "2026-03-16", hasta: "2026-03-31", dias: 16 },
    ])
  })

  test("febrero de un año no bisiesto termina el 28", () => {
    const periodos = periodosDelMes(2026, 2, "quincenal")

    expect(periodos[1]!.hasta).toBe("2026-02-28")
    expect(periodos[1]!.dias).toBe(13)
  })

  test("febrero de un año bisiesto termina el 29", () => {
    expect(periodosDelMes(2028, 2, "quincenal")[1]!.hasta).toBe("2028-02-29")
  })

  test("los años seculares no bisiestos se resuelven bien", () => {
    // 1900 no fue bisiesto; 2000 sí. Es el caso que rompe la regla ingenua.
    expect(periodosDelMes(1900, 2, "quincenal")[1]!.hasta).toBe("1900-02-28")
    expect(periodosDelMes(2000, 2, "quincenal")[1]!.hasta).toBe("2000-02-29")
  })

  test("una semana partida entre dos quincenas se marca como tal", () => {
    // Con las semanas empezando el día 5, la del 12 al 18 cruza el corte del
    // día 15: solo cuatro de sus días pertenecen a la primera quincena.
    const semanas = semanasDelPeriodo(
      { codigo: "2026-03-Q1", desde: "2026-03-01", hasta: "2026-03-15", dias: 15 },
      "2026-03-05",
    )

    const partida = semanas.at(-1)!
    expect(partida.desde).toBe("2026-03-12")
    expect(partida.hasta).toBe("2026-03-18")
    expect(partida.diasEnElPeriodo).toBe(4)
    expect(partida.partida).toBe(true)
  })

  test("una semana que termina justo en el corte no está partida", () => {
    const semanas = semanasDelPeriodo(
      { codigo: "2026-03-Q1", desde: "2026-03-01", hasta: "2026-03-15", dias: 15 },
      "2026-03-02",
    )

    expect(semanas.at(-1)).toEqual({
      desde: "2026-03-09",
      hasta: "2026-03-15",
      diasEnElPeriodo: 7,
      partida: false,
    })
  })

  test("rechaza un mes fuera de rango", () => {
    expect(() => periodosDelMes(2026, 13, "quincenal")).toThrow(/mes/i)
  })
})

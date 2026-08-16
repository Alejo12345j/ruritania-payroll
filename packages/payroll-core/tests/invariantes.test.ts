import fc from "fast-check"
import { describe, expect, test } from "vitest"
import { RURITANIA } from "../src/catalog/ruritania"
import { jornadaOrdinariaDiaria } from "../src/rules/r01-jornada-ordinaria"
import { horasExtra } from "../src/rules/r02-horas-extra"
import { recargoNocturno } from "../src/rules/r03-recargo-nocturno"
import { diasLaborados, type EstadoDia } from "../src/rules/r06-dias-laborados"
import { repartoGrupo } from "../src/rules/r08-grupos-de-tallas"
import { retencionRenta } from "../src/rules/r12-retencion-renta"
import { deduccionesOrdenadas } from "../src/rules/r13-deducciones-ordenadas"
import { sellarLineas } from "../src/rules/r15-cierre"
import { sumar } from "../src/values/dinero"
import { partirEnFranjas, turno, type Turno } from "../src/values/tiempo"

/**
 * Invariantes del motor.
 *
 * Los tests de ejemplo comprueban casos concretos; estos declaran propiedades
 * que deben cumplirse **siempre**, y fast-check genera cientos de escenarios
 * buscando el contraejemplo. Cuando lo encuentra, lo reduce al caso mínimo que
 * falla: el test de regresión viene escrito de fábrica.
 */

/** Turnos de entre un minuto y 23 h 59 min, en cualquier hora del día. */
const unTurno = fc
  .record({ desde: fc.integer({ min: 0, max: 1439 }), duracion: fc.integer({ min: 1, max: 1439 }) })
  .map(({ desde, duracion }): Turno => turno(desde, (desde + duracion) % 1440))

const unValorHora = fc.integer({ min: 0, max: 500_000 })

describe("invariantes del tiempo", () => {
  test("los tramos cubren el turno entero, sin huecos ni solapamientos", () => {
    fc.assert(
      fc.property(unTurno, (jornada) => {
        const tramos = partirEnFranjas(jornada, RURITANIA)

        const minutos = tramos.reduce((total, tramo) => total + tramo.minutos, 0)
        expect(minutos).toBe(jornada.hasta - jornada.desde)

        expect(tramos[0]!.desde).toBe(jornada.desde)
        expect(tramos.at(-1)!.hasta).toBe(jornada.hasta)

        for (let i = 1; i < tramos.length; i++) {
          expect(tramos[i]!.desde).toBe(tramos[i - 1]!.hasta)
          expect(tramos[i]!.franja).not.toBe(tramos[i - 1]!.franja)
        }
      }),
    )
  })
})

describe("invariantes de la jornada", () => {
  test("ordinarias más excedente son siempre los minutos trabajados", () => {
    fc.assert(
      fc.property(unTurno, (jornada) => {
        const { ordinarios, excedente } = jornadaOrdinariaDiaria(jornada, RURITANIA)

        expect(ordinarios + excedente).toBe(jornada.hasta - jornada.desde)
        expect(ordinarios).toBeGreaterThanOrEqual(0)
        expect(excedente).toBeGreaterThanOrEqual(0)
      }),
    )
  })

  test("sin excedente no hay horas extra que pagar", () => {
    fc.assert(
      fc.property(unTurno, unValorHora, (jornada, valorHora) => {
        const { excedente } = jornadaOrdinariaDiaria(jornada, RURITANIA)
        const extras = horasExtra(jornada, valorHora, RURITANIA)

        if (excedente === 0) expect(extras.importe).toBe(0)
        expect(extras.minutos).toBe(excedente)
      }),
    )
  })

  test("alargar un turno nunca reduce lo que se cobra por él", () => {
    // No es evidente: alargar puede cambiar la jornada de diurna a nocturna y
    // bajar el tope, moviendo minutos de ordinarios a excedente. Se sostiene
    // porque todo recargo de hora extra es mayor que la hora ordinaria.
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 1439 }),
        fc.integer({ min: 1, max: 700 }),
        fc.integer({ min: 1, max: 700 }),
        fc.integer({ min: 1, max: 100_000 }),
        (desde, duracion, extra, valorHora) => {
          const corto = turno(desde, (desde + duracion) % 1440)
          const largo = turno(desde, (desde + duracion + extra) % 1440)

          expect(pagoDelDia(largo, valorHora)).toBeGreaterThanOrEqual(
            pagoDelDia(corto, valorHora),
          )
        },
      ),
    )
  })

  test("el recargo nocturno nunca alcanza al valor de las horas que recarga", () => {
    // Es un diferencial del 15%: si alguna vez saliera mayor que las propias
    // horas, sería que se está pagando la hora completa por segunda vez.
    fc.assert(
      fc.property(unTurno, unValorHora, (jornada, valorHora) => {
        const nocturno = recargoNocturno(jornada, valorHora, RURITANIA)
        const valorDeEsasHoras = Math.round((valorHora * nocturno.minutos) / 60)

        expect(nocturno.importe).toBeLessThanOrEqual(valorDeEsasHoras)
      }),
    )
  })
})

describe("invariantes del reparto de grupo", () => {
  const unIntegrante = fc.record({
    empleado: fc.string({ minLength: 1, maxLength: 6 }),
    minutosPresente: fc.integer({ min: 0, max: 1440 }),
    unidades: fc.integer({ min: 0, max: 5_000 }),
  })

  test("el reparto suma exactamente el total, con cualquier grupo y estrategia", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100_000_000 }),
        fc.array(unIntegrante, { minLength: 1, maxLength: 25 }),
        fc.constantFrom("partes-iguales" as const, "horas-presentes" as const, "eficiencia" as const),
        (total, integrantes, estrategia) => {
          const reparto = repartoGrupo(total, integrantes, estrategia)

          expect(sumar(...reparto.porEmpleado.map((parte) => parte.importe))).toBe(total)
          expect(reparto.porEmpleado).toHaveLength(integrantes.length)
        },
      ),
    )
  })

  test("ninguna parte del reparto es negativa", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100_000_000 }),
        fc.array(unIntegrante, { minLength: 1, maxLength: 25 }),
        (total, integrantes) => {
          const reparto = repartoGrupo(total, integrantes, "horas-presentes")

          for (const parte of reparto.porEmpleado) {
            expect(parte.importe).toBeGreaterThanOrEqual(0)
          }
        },
      ),
    )
  })
})

describe("invariantes de las deducciones", () => {
  const unaDeduccion = fc.record({
    concepto: fc.string({ minLength: 1, maxLength: 8 }),
    importe: fc.integer({ min: 0, max: 10_000_000 }),
    prioridad: fc.integer({ min: 1, max: 5 }),
  })

  test("lo aplicado nunca supera el tope, y nada se pierde por el camino", () => {
    fc.assert(
      fc.property(
        fc.array(unaDeduccion, { maxLength: 12 }),
        fc.integer({ min: 0, max: 50_000_000 }),
        (solicitadas, devengado) => {
          const resultado = deduccionesOrdenadas(solicitadas, devengado, RURITANIA)

          expect(resultado.total).toBeLessThanOrEqual(resultado.tope)

          // Conservación: lo aplicado más lo diferido es lo que se pidió.
          const pedido = sumar(...solicitadas.map((deduccion) => deduccion.importe))
          const repartido = sumar(
            ...resultado.aplicadas.map((deduccion) => deduccion.importe),
            ...resultado.diferidas.map((deduccion) => deduccion.importe),
          )
          expect(repartido).toBe(pedido)
        },
      ),
    )
  })

  test("más ingreso nunca produce menos impuesto", () => {
    // La propiedad que descarta el error clásico de aplicar la tasa del tramo
    // al total: con tramos progresivos, subir de sueldo nunca hace cobrar menos.
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 5_000_000 }),
        fc.integer({ min: 0, max: 5_000_000 }),
        (baseA, baseB) => {
          const menor = Math.min(baseA, baseB)
          const mayor = Math.max(baseA, baseB)

          expect(retencionRenta(mayor, 24, RURITANIA).impuestoAnual).toBeGreaterThanOrEqual(
            retencionRenta(menor, 24, RURITANIA).impuestoAnual,
          )
        },
      ),
    )
  })

  test("el impuesto nunca supera la tasa del tramo más alto", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 50_000_000 }), (base) => {
        const { impuestoAnual, ingresoProyectado } = retencionRenta(base, 24, RURITANIA)

        // La tasa máxima de Ruritania es del 30%.
        expect(impuestoAnual).toBeLessThanOrEqual(Math.ceil(ingresoProyectado * 0.3))
      }),
    )
  })
})

describe("invariantes del periodo", () => {
  const unEstado = fc.constantFrom<EstadoDia>(
    "trabajado",
    "descanso",
    "permiso-remunerado",
    "ausencia-injustificada",
    "incapacidad",
    "fuera-de-relacion",
  )

  test("el salario proporcional nunca supera el salario del periodo", () => {
    fc.assert(
      fc.property(
        fc.array(unEstado, { minLength: 1, maxLength: 31 }),
        fc.integer({ min: 0, max: 100_000_000 }),
        (dias, salario) => {
          const resultado = diasLaborados(dias, salario)

          expect(resultado.importe).toBeLessThanOrEqual(salario)
          expect(resultado.diasPagados).toBeLessThanOrEqual(dias.length)
        },
      ),
    )
  })

  test("el sello no depende del orden en que se listen las líneas", () => {
    // R-15: recalcular un periodo cerrado tiene que dar el mismo sello aunque
    // la consulta devuelva las filas en otro orden.
    const unaLinea = fc.record({
      empleado: fc.string({ minLength: 1, maxLength: 6 }),
      concepto: fc.string({ minLength: 1, maxLength: 8 }),
      importe: fc.integer({ min: -1_000_000, max: 10_000_000 }),
    })

    fc.assert(
      fc.property(fc.array(unaLinea, { maxLength: 30 }), (lineas) => {
        expect(sellarLineas([...lineas].reverse())).toBe(sellarLineas(lineas))
      }),
    )
  })
})

/** Lo que cuesta un día de trabajo: ordinarias más extras. */
function pagoDelDia(jornada: Turno, valorHora: number): number {
  const { ordinarios } = jornadaOrdinariaDiaria(jornada, RURITANIA)

  return (
    Math.round((valorHora * ordinarios) / 60) +
    horasExtra(jornada, valorHora, RURITANIA).importe
  )
}

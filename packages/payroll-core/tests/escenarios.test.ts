import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, test } from "vitest"
import { CATALOGO_RURITANIA } from "../src/catalog/catalogo"
import { perfilVigente } from "../src/catalog/vigencia"
import { diaEspecial } from "../src/rules/dias-especiales"
import { jornadaOrdinariaDiaria } from "../src/rules/r01-jornada-ordinaria"
import { horasExtra } from "../src/rules/r02-horas-extra"
import { recargoNocturno } from "../src/rules/r03-recargo-nocturno"
import { diasLaborados, type EstadoDia } from "../src/rules/r06-dias-laborados"
import {
  repartoGrupo,
  type EstrategiaReparto,
  type IntegranteGrupo,
} from "../src/rules/r08-grupos-de-tallas"
import { sumar } from "../src/values/dinero"
import { hm, turno } from "../src/values/tiempo"

/**
 * Los escenarios son archivos JSON con nombre legible que alimentan a la vez
 * los tests, el README y la futura demo. Quien clone el repositorio ve los
 * mismos números en los tres sitios.
 *
 * Este test los recorre todos: si alguien cambia una regla, el escenario que la
 * ilustra falla y la documentación no se queda mintiendo.
 */

interface Escenario {
  nombre: string
  descripcion: string
  fecha: string
  valorHoraOrdinaria?: number
  turno?: { entrada: string; salida: string }
  dia?: {
    esDescanso: boolean
    esFeriado: boolean
    semanaCompleta: boolean
    trabajado: boolean
  }
  salarioDelPeriodo?: number
  quincena?: EstadoDia[]
  grupo?: {
    total: number
    estrategia: EstrategiaReparto
    integrantes: IntegranteGrupo[]
  }
  esperado: Record<string, unknown>
}

const DIRECTORIO = join(
  fileURLToPath(new URL(".", import.meta.url)),
  "..",
  "escenarios",
)

const escenarios: Escenario[] = readdirSync(DIRECTORIO)
  .filter((archivo) => archivo.endsWith(".json"))
  .map((archivo) => JSON.parse(readFileSync(join(DIRECTORIO, archivo), "utf8")))

/** "22:00" → minutos desde medianoche. */
function aMinutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number)
  return hm(h!, m!)
}

describe("escenarios", () => {
  test("hay escenarios que ejecutar", () => {
    expect(escenarios.length).toBeGreaterThan(0)
  })

  test.each(escenarios.map((e) => [e.nombre, e] as const))(
    "%s",
    (_nombre, escenario) => {
      const version = perfilVigente(CATALOGO_RURITANIA, escenario.fecha)
      const pais = version.perfil
      const esperado = escenario.esperado

      expect(version.version).toBe(esperado["versionPerfil"])

      if (escenario.turno && escenario.valorHoraOrdinaria !== undefined) {
        const jornada = turno(
          aMinutos(escenario.turno.entrada),
          aMinutos(escenario.turno.salida),
        )
        const valorHora = escenario.valorHoraOrdinaria

        const ordinaria = jornadaOrdinariaDiaria(jornada, pais)
        expect(ordinaria.tipo).toBe(esperado["jornada"])
        expect(ordinaria.ordinarios).toBe(esperado["ordinarios"])
        expect(ordinaria.excedente).toBe(esperado["excedente"])

        expect(horasExtra(jornada, valorHora, pais).importe).toBe(
          esperado["importeExtras"],
        )
        expect(recargoNocturno(jornada, valorHora, pais).importe).toBe(
          esperado["recargoNocturno"],
        )

        if (escenario.dia) {
          const especial = diaEspecial(
            {
              turno: escenario.dia.trabajado ? jornada : null,
              esDescanso: escenario.dia.esDescanso,
              esFeriado: escenario.dia.esFeriado,
              semanaCompleta: escenario.dia.semanaCompleta,
            },
            valorHora,
            pais,
          )
          expect(especial.importe).toBe(esperado["diaEspecial"])
        }
      }

      if (escenario.grupo) {
        const reparto = repartoGrupo(
          escenario.grupo.total,
          escenario.grupo.integrantes,
          escenario.grupo.estrategia,
        )

        expect(reparto.porEmpleado).toEqual(esperado["reparto"])
        expect(sumar(...reparto.porEmpleado.map((e) => e.importe))).toBe(
          esperado["sumaReparto"],
        )
      }

      if (escenario.quincena && escenario.salarioDelPeriodo !== undefined) {
        const resultado = diasLaborados(
          escenario.quincena,
          escenario.salarioDelPeriodo,
        )

        expect(resultado.diasPagados).toBe(esperado["diasPagados"])
        expect(resultado.diasAusencia).toBe(esperado["diasAusencia"])
        expect(resultado.diasIncapacidad).toBe(esperado["diasIncapacidad"])
        expect(resultado.importe).toBe(esperado["importeSalario"])
      }
    },
  )

  test("cada escenario explica qué ilustra", () => {
    for (const escenario of escenarios) {
      expect(escenario.descripcion.length).toBeGreaterThan(40)
    }
  })

  test("el mismo turno cambia de importe según el perfil vigente", () => {
    const marzo = escenarios.find((e) => e.nombre === "extra-diurna-antes-de-julio")
    const agosto = escenarios.find((e) => e.nombre === "extra-diurna-desde-julio")

    expect(marzo?.turno).toEqual(agosto?.turno)
    expect(marzo?.esperado["importeExtras"]).not.toBe(
      agosto?.esperado["importeExtras"],
    )
  })
})

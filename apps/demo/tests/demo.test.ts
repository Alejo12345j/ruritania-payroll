import { readFileSync } from "node:fs"
import { join } from "node:path"
import { beforeAll, describe, expect, test } from "vitest"

/**
 * Prueba de humo de la demo.
 *
 * Monta el HTML que produce el build real y ejecuta el script de la página
 * contra él. Sirve para lo que un `astro build` correcto no garantiza: que la
 * página, al cargarse, calcule algo y no se caiga por un id mal escrito.
 */
// En entorno de navegador simulado, import.meta.url no es una URL de archivo:
// la ruta se resuelve desde el directorio del proyecto.
const HTML = join(process.cwd(), "dist", "index.html")

beforeAll(async () => {
  const html = readFileSync(HTML, "utf8")
  const cuerpo = html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"))

  // El markup del build, sin sus etiquetas <script>: el script lo importamos
  // aquí como módulo para que se ejecute en este DOM.
  document.body.innerHTML = cuerpo.replace(/<script[\s\S]*?<\/script>/g, "")

  await import("../src/scripts/demo")
})

describe("página de la demo", () => {
  test("el desglose se rellena al cargar", () => {
    const filas = document.querySelectorAll("#desglose tr")

    expect(filas.length).toBeGreaterThan(1)
  })

  test("el turno por defecto reparte ordinarias, extras y recargo nocturno", () => {
    // 22:00 → 06:00: 6 h ordinarias nocturnas y 2 h de excedente.
    const texto = document.getElementById("desglose")!.textContent ?? ""

    expect(texto).toContain("R-01")
    expect(texto).toContain("R-02")
    expect(texto).toContain("R-03")
  })

  test("el total devengado no es cero", () => {
    const total = document.querySelector("tr.total td.importe")?.textContent

    expect(total).toBeTruthy()
    expect(total).not.toContain("0.00 RUR")
  })

  test("las trazas citan las reglas aplicadas", () => {
    const trazas = document.getElementById("trazas")!.textContent ?? ""

    expect(trazas).toContain("perfil 2026.1")
    expect(trazas).toMatch(/R-02 · \d+ min en franja/)
  })

  test("el selector ofrece los escenarios del paquete", () => {
    const opciones = [...document.querySelectorAll("#escenario option")].map(
      (opcion) => opcion.textContent,
    )

    expect(opciones).toContain("turno-cruza-medianoche")
    expect(opciones).toContain("feriado-en-dia-de-descanso")
  })

  test("cambiar la fecha a agosto cambia el perfil vigente", () => {
    const fecha = document.getElementById("fecha") as HTMLInputElement
    fecha.value = "2026-08-16"
    fecha.dispatchEvent(new Event("input", { bubbles: true }))

    expect(document.getElementById("perfil-vigente")!.textContent).toContain(
      "2026.2",
    )
  })

  test("el banco de pruebas calcula la carga y reporta rendimiento", async () => {
    const fecha = document.getElementById("fecha") as HTMLInputElement
    fecha.value = "2026-03-10"
    fecha.dispatchEvent(new Event("input", { bubbles: true }))

    // Una carga pequeña: lo que se comprueba es que ejecuta y reporta.
    ;(document.getElementById("empleados") as HTMLInputElement).value = "50"
    ;(document.getElementById("periodos") as HTMLInputElement).value = "2"

    document.getElementById("btn-banco")!.dispatchEvent(new Event("click"))
    await new Promise((listo) => setTimeout(listo, 60))

    const banco = document.getElementById("banco")!.textContent ?? ""
    expect(banco).toContain("100 días")
    expect(banco).toContain("días por segundo")
    expect(banco).not.toContain("Calculando")
  })

  test("una fecha sin perfil vigente muestra el error en pantalla", () => {
    const fecha = document.getElementById("fecha") as HTMLInputElement
    fecha.value = "2025-01-01"
    fecha.dispatchEvent(new Event("input", { bubbles: true }))

    const error = document.getElementById("error")!
    expect(error.hasAttribute("hidden")).toBe(false)
    expect(error.textContent).toMatch(/vigente/i)
  })
})

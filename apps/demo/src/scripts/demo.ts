/**
 * Cliente de la demo.
 *
 * Importa el motor real: los importes que se ven aquí salen del mismo código
 * que verifican los tests, no de una copia para la interfaz.
 */
import {
  CATALOGO_RURITANIA,
  generarDias,
  medirCalculo,
  diaEspecial,
  formatear,
  hm,
  horasExtra,
  jornadaOrdinariaDiaria,
  minutosPorFranja,
  partirEnFranjas,
  perfilVigente,
  recargoNocturno,
  turno,
  type Centavos,
  type Turno,
} from "payroll-core"

interface EscenarioJSON {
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
}

/** Los mismos archivos que ejecuta la suite: una sola fuente de casos. */
const modulos = import.meta.glob<EscenarioJSON>(
  "../../../../packages/payroll-core/escenarios/*.json",
  { eager: true, import: "default" },
)

const escenarios = Object.values(modulos).filter(
  (escenario) => escenario.turno !== undefined,
)

const $ = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T

const $escenario = $<HTMLSelectElement>("escenario")
const $fecha = $<HTMLInputElement>("fecha")
const $entrada = $<HTMLInputElement>("entrada")
const $salida = $<HTMLInputElement>("salida")
const $valorHora = $<HTMLInputElement>("valorHora")
const $esDescanso = $<HTMLInputElement>("esDescanso")
const $esFeriado = $<HTMLInputElement>("esFeriado")
const $semanaCompleta = $<HTMLInputElement>("semanaCompleta")
const $noTrabajado = $<HTMLInputElement>("noTrabajado")
const $error = $<HTMLParagraphElement>("error")
const $franjas = $<HTMLDivElement>("franjas")
const $perfil = $<HTMLSpanElement>("perfil-vigente")
const $desglose = $<HTMLTableSectionElement>("desglose")
const $trazas = $<HTMLPreElement>("trazas")

$escenario.innerHTML = [
  '<option value="">Personalizado</option>',
  ...escenarios.map(
    (escenario) => `<option value="${escenario.nombre}">${escenario.nombre}</option>`,
  ),
].join("")

function aMinutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number)
  return hm(h ?? 0, m ?? 0)
}

function comoHoras(minutos: number): string {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}

function fila(
  regla: string,
  concepto: string,
  detalle: string,
  importe: Centavos,
  esDeduccion = false,
): string {
  return `<tr>
    <td class="regla">${regla}</td>
    <td>${concepto}</td>
    <td>${detalle}</td>
    <td class="importe${esDeduccion ? " deduccion" : ""}">${formatear(importe)} RUR</td>
  </tr>`
}

function pintarFranjas(jornada: Turno): void {
  const version = perfilVigente(CATALOGO_RURITANIA, $fecha.value)
  const tramos = partirEnFranjas(jornada, version.perfil)

  $franjas.innerHTML = tramos
    .map(
      (tramo) =>
        `<div class="tramo ${tramo.franja}" style="flex:${tramo.minutos}">${
          tramo.minutos >= 90 ? comoHoras(tramo.minutos) : ""
        }</div>`,
    )
    .join("")
}

function calcular(): void {
  let version
  let jornada: Turno

  try {
    version = perfilVigente(CATALOGO_RURITANIA, $fecha.value)
    jornada = turno(aMinutos($entrada.value), aMinutos($salida.value))
    $error.hidden = true
  } catch (fallo) {
    $error.textContent = (fallo as Error).message
    $error.hidden = false
    $franjas.innerHTML = ""
    $desglose.innerHTML = ""
    $trazas.textContent = ""
    return
  }

  const pais = version.perfil
  const valorHora = Math.round(Number($valorHora.value || 0) * 100)
  const trabajado = !$noTrabajado.checked

  const ordinaria = jornadaOrdinariaDiaria(jornada, pais)
  const extras = horasExtra(jornada, valorHora, pais)
  const nocturno = recargoNocturno(jornada, valorHora, pais)
  const especial = diaEspecial(
    {
      turno: trabajado ? jornada : null,
      esDescanso: $esDescanso.checked,
      esFeriado: $esFeriado.checked,
      semanaCompleta: $semanaCompleta.checked,
    },
    valorHora,
    pais,
  )

  const ordinario = trabajado
    ? Math.round((valorHora * ordinaria.ordinarios) / 60)
    : 0

  pintarFranjas(jornada)
  $perfil.textContent = `Perfil vigente: ${version.version}`

  const filas = [
    trabajado
      ? fila(
          "R-01",
          `Jornada ordinaria (${ordinaria.tipo})`,
          `${comoHoras(ordinaria.ordinarios)} a ${formatear(valorHora)} RUR/h`,
          ordinario,
        )
      : "",
    extras.tramos.length > 0
      ? extras.tramos
          .map((tramo) =>
            fila(
              "R-02",
              `Hora extra ${tramo.franja}`,
              `${comoHoras(tramo.minutos)}${extras.excedeTopeDiario ? " · supera el tope diario" : ""}`,
              tramo.importe,
            ),
          )
          .join("")
      : "",
    nocturno.minutos > 0
      ? fila(
          "R-03",
          "Recargo nocturno",
          `${comoHoras(nocturno.minutos)} ordinarias en franja nocturna`,
          nocturno.importe,
        )
      : "",
    especial.concepto
      ? fila(
          especial.concepto.includes("feriado") ? "R-05" : "R-04",
          especial.concepto.replaceAll("-", " "),
          trabajado ? "recargo sobre las horas trabajadas" : "día abonado",
          especial.importe,
        )
      : "",
  ].filter(Boolean)

  const total =
    ordinario + extras.importe + nocturno.importe + especial.importe

  $desglose.innerHTML =
    filas.join("") +
    `<tr class="total">
      <td></td><td>Total devengado</td><td></td>
      <td class="importe">${formatear(total)} RUR</td>
    </tr>`

  $trazas.textContent = [
    `perfil ${version.version} · vigente ${version.vigenteDesde} → ${version.vigenteHasta ?? "sin fin"}`,
    `turno [${jornada.desde}, ${jornada.hasta}) · ${comoHoras(jornada.hasta - jornada.desde)} trabajadas`,
    `minutos por franja: ${JSON.stringify(minutosPorFranja(partirEnFranjas(jornada, pais)))}`,
    `R-01 · ${ordinaria.tipo}: ${ordinaria.ordinarios} ordinarios, ${ordinaria.excedente} de excedente`,
    ...extras.trazas,
    ...nocturno.trazas,
    ...especial.trazas,
  ].join("\n")
}

// ── Banco de pruebas ───────────────────────────────────────────────────
const $empleados = $<HTMLInputElement>("empleados")
const $periodos = $<HTMLInputElement>("periodos")
const $semilla = $<HTMLInputElement>("semilla")
const $btnBanco = $<HTMLButtonElement>("btn-banco")
const $banco = $<HTMLPreElement>("banco")

function ejecutarBanco(): void {
  const empleados = Number($empleados.value || 0)
  const periodos = Number($periodos.value || 0)
  const semilla = Number($semilla.value || 0)
  const pais = perfilVigente(CATALOGO_RURITANIA, $fecha.value).perfil

  const generacion = performance.now()
  const dias = generarDias(empleados, periodos, semilla)
  const msGeneracion = Math.round(performance.now() - generacion)

  const resultado = medirCalculo(dias, pais, () => performance.now())

  $banco.textContent = [
    `carga        ${empleados.toLocaleString("es")} empleados × ${periodos} periodos = ${resultado.dias.toLocaleString("es")} días`,
    `semilla      ${semilla} · generación ${msGeneracion} ms`,
    ``,
    `cálculo      ${resultado.milisegundos.toFixed(1)} ms`,
    `rendimiento  ${resultado.diasPorSegundo.toLocaleString("es")} días por segundo`,
    `devengado    ${formatear(resultado.importeTotal)} RUR`,
    ``,
    `Cada día aplica R-01, R-02 y R-03: clasificación de jornada, partición en`,
    `franjas, recargos por tramo y sus trazas. Repite con la misma semilla y el`,
    `devengado será idéntico: la carga es reproducible.`,
  ].join("\n")
}

$btnBanco.addEventListener("click", () => {
  $btnBanco.disabled = true
  $banco.textContent = "Calculando…"

  // Un tick para que el navegador pinte el estado antes de bloquear el hilo.
  setTimeout(() => {
    try {
      ejecutarBanco()
    } finally {
      $btnBanco.disabled = false
    }
  }, 16)
})

function aplicarEscenario(nombre: string): void {
  const escenario = escenarios.find((candidato) => candidato.nombre === nombre)
  if (!escenario?.turno) return

  $fecha.value = escenario.fecha
  $entrada.value = escenario.turno.entrada
  $salida.value = escenario.turno.salida
  if (escenario.valorHoraOrdinaria !== undefined) {
    $valorHora.value = String(escenario.valorHoraOrdinaria / 100)
  }

  $esDescanso.checked = escenario.dia?.esDescanso ?? false
  $esFeriado.checked = escenario.dia?.esFeriado ?? false
  $semanaCompleta.checked = escenario.dia?.semanaCompleta ?? true
  $noTrabajado.checked = escenario.dia ? !escenario.dia.trabajado : false

  calcular()
}

$escenario.addEventListener("change", () => aplicarEscenario($escenario.value))

for (const control of [
  $fecha,
  $entrada,
  $salida,
  $valorHora,
  $esDescanso,
  $esFeriado,
  $semanaCompleta,
  $noTrabajado,
]) {
  control.addEventListener("input", () => {
    $escenario.value = ""
    calcular()
  })
}

calcular()

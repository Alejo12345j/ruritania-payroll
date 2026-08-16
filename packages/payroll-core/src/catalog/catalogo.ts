import { factor } from "../values/dinero"
import { RURITANIA } from "./ruritania"
import { crearCatalogo } from "./vigencia"

/**
 * Catálogo de Ruritania, con la historia de sus parámetros.
 *
 * Cada cambio normativo es una versión nueva con su fecha de entrada en vigor.
 * Las versiones anteriores no se tocan: es lo que permite recalcular un periodo
 * pasado y obtener lo que dio entonces.
 */

/**
 * Julio de 2026: el recargo de hora extra diurna sube del 25% al 30%.
 *
 * Un cambio inventado, pero realista: sirve para que la vigencia temporal se
 * pueda demostrar y probar, no solo describir.
 */
const RURITANIA_2026_2 = {
  ...RURITANIA,
  recargoHoraExtraDiurna: factor(130, 100),
}

export const CATALOGO_RURITANIA = crearCatalogo("RUR", [
  {
    version: "2026.1",
    vigenteDesde: "2026-01-01",
    vigenteHasta: "2026-06-30",
    perfil: RURITANIA,
  },
  {
    version: "2026.2",
    vigenteDesde: "2026-07-01",
    vigenteHasta: null,
    perfil: RURITANIA_2026_2,
  },
])

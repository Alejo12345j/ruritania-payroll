import type { PerfilPais } from "./ruritania"

/**
 * Vigencia temporal del catálogo.
 *
 * Cuando cambia un recargo no se edita la versión existente: se añade una nueva
 * con su fecha de entrada en vigor. Recalcular una planilla de hace seis meses
 * devuelve lo que devolvió entonces, y esa es la propiedad que hace auditable un
 * motor de nómina.
 *
 * Las fechas son cadenas `YYYY-MM-DD`. Ordenan lexicográficamente, así que no
 * hace falta `Date` ni sus husos horarios para compararlas.
 */

export type FechaISO = string

export interface VersionPerfil {
  readonly version: string
  readonly vigenteDesde: FechaISO
  /** Último día de vigencia, inclusive. `null` si sigue vigente. */
  readonly vigenteHasta: FechaISO | null
  readonly perfil: PerfilPais
}

export interface CatalogoPais {
  readonly codigo: string
  /** Versiones ordenadas por fecha de entrada en vigor. */
  readonly versiones: readonly VersionPerfil[]
}

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/

/**
 * Construye un catálogo validado.
 *
 * Las incoherencias se detectan aquí, al construirlo, y no meses después
 * mientras alguien intenta entender por qué una planilla salió rara.
 */
export function crearCatalogo(
  codigo: string,
  versiones: VersionPerfil[],
): CatalogoPais {
  if (versiones.length === 0) {
    throw new Error("Un catálogo necesita al menos una versión")
  }

  for (const version of versiones) {
    validarFecha(version.vigenteDesde, version.version)
    if (version.vigenteHasta) {
      validarFecha(version.vigenteHasta, version.version)

      if (version.vigenteHasta < version.vigenteDesde) {
        throw new Error(
          `La versión ${version.version} termina antes de empezar: ` +
            `${version.vigenteHasta} < ${version.vigenteDesde}`,
        )
      }
    }
  }

  const ordenadas = [...versiones].sort((a, b) =>
    a.vigenteDesde < b.vigenteDesde ? -1 : 1,
  )

  for (let i = 1; i < ordenadas.length; i++) {
    const anterior = ordenadas[i - 1]!
    const actual = ordenadas[i]!

    if (anterior.vigenteHasta === null) {
      throw new Error(
        `Las versiones ${anterior.version} y ${actual.version} se solapan: ` +
          `${anterior.version} no tiene fecha de fin`,
      )
    }

    if (anterior.vigenteHasta >= actual.vigenteDesde) {
      throw new Error(
        `Las versiones ${anterior.version} y ${actual.version} se solapan en ` +
          `${actual.vigenteDesde}`,
      )
    }
  }

  return { codigo, versiones: ordenadas }
}

/**
 * Versión vigente en una fecha.
 *
 * Si no hay ninguna, lanza. Devolver un valor por defecto haría que un periodo
 * mal configurado se calculara igualmente, con parámetros que nadie eligió.
 */
export function perfilVigente(
  catalogo: CatalogoPais,
  fecha: FechaISO,
): VersionPerfil {
  validarFecha(fecha, catalogo.codigo)

  const vigente = catalogo.versiones.find(
    (version) =>
      version.vigenteDesde <= fecha &&
      (version.vigenteHasta === null || fecha <= version.vigenteHasta),
  )

  if (!vigente) {
    throw new Error(
      `No hay versión vigente de ${catalogo.codigo} en ${fecha}`,
    )
  }

  return vigente
}

function validarFecha(fecha: string, contexto: string): void {
  if (!FORMATO_FECHA.test(fecha)) {
    throw new Error(
      `Formato de fecha inválido en ${contexto}: "${fecha}". Se espera YYYY-MM-DD`,
    )
  }
}

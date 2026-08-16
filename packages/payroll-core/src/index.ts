export {
  aplicarFactor,
  desdeRUR,
  factor,
  formatear,
  multiplicarFactores,
  parteAdicional,
  sumar,
  type Centavos,
  type Factor,
} from "./values/dinero"

export {
  clasificarJornada,
  hm,
  minutosPorFranja,
  partirEnFranjas,
  turno,
  MINUTOS_POR_DIA,
  type Franja,
  type Tramo,
  type Turno,
} from "./values/tiempo"

export {
  jornadaOrdinariaDiaria,
  jornadaOrdinariaSemanal,
  type JornadaDiaria,
  type JornadaSemanal,
} from "./rules/r01-jornada-ordinaria"

export {
  horasExtra,
  type HorasExtra,
  type TramoExtra,
} from "./rules/r02-horas-extra"

export {
  recargoNocturno,
  type RecargoNocturno,
} from "./rules/r03-recargo-nocturno"

export {
  diaEspecial,
  valorJornadaHabitual,
  type ConceptoDiaEspecial,
  type DiaEspecial,
  type ResultadoDiaEspecial,
} from "./rules/dias-especiales"

export { pagoSeptimoDia, recargoDescanso } from "./rules/r04-dia-descanso"
export { pagoFeriado, recargoFeriado } from "./rules/r05-feriados"

export {
  diasLaborados,
  type DiasLaborados,
  type EstadoDia,
} from "./rules/r06-dias-laborados"

export {
  produccionIndividual,
  type ProduccionIndividual,
  type RegistroProduccion,
  type ResumenOperacion,
} from "./rules/r07-produccion-individual"

export {
  repartoGrupo,
  type EstrategiaReparto,
  type IntegranteGrupo,
  type ParteEmpleado,
  type RepartoGrupo,
} from "./rules/r08-grupos-de-tallas"

export {
  promedioSalarial,
  type PromedioSalarial,
  type SemanaDevengada,
} from "./rules/r09-promedio-salarial"

export {
  minimoGarantizado,
  type MinimoGarantizado,
} from "./rules/r10-minimo-garantizado"

export { CATALOGO_RURITANIA } from "./catalog/catalogo"

export {
  crearCatalogo,
  perfilVigente,
  type CatalogoPais,
  type FechaISO,
  type VersionPerfil,
} from "./catalog/vigencia"

export {
  RURITANIA,
  type Deduccion,
  type LimiteJornada,
  type PerfilPais,
  type TipoJornada,
} from "./catalog/ruritania"

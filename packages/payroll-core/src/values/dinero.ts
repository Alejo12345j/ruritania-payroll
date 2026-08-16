/**
 * Dinero en centavos enteros.
 *
 * JavaScript no tiene decimal: `0.1 + 0.2 !== 0.3`. En nómina esa imprecisión
 * termina en diferencias que alguien reclama, así que el motor no usa nunca
 * fracciones de centavo. Se calcula en enteros y solo se formatea al mostrar.
 */
export type Centavos = number

/** Convierte una cantidad en reales ruritanos a centavos enteros. */
export function desdeRUR(reales: number): Centavos {
  return redondear(reales * 100)
}

/** Suma importes. Al ser enteros, la suma es exacta. */
export function sumar(...importes: Centavos[]): Centavos {
  return importes.reduce((total, importe) => total + importe, 0)
}

/**
 * Un factor expresado como fracción entera: recargo del 25% = 125/100.
 *
 * No se usa `number` a propósito. `100 * 1.005` en coma flotante da
 * 100.49999999999999 y redondearía a 100 en lugar de a 101: el medio centavo se
 * pierde antes de llegar al redondeo. Con enteros, `100 * 1005 / 1000` es exacto.
 */
export interface Factor {
  readonly numerador: number
  readonly denominador: number
}

/** Construye un factor. `factor(125, 100)` es un recargo del 25%. */
export function factor(numerador: number, denominador = 1): Factor {
  if (denominador === 0) {
    throw new Error("El denominador de un factor no puede ser cero")
  }
  if (!Number.isInteger(numerador) || !Number.isInteger(denominador)) {
    throw new Error("Un factor se expresa con enteros: factor(125, 100) = 25%")
  }

  return { numerador, denominador }
}

/**
 * Compone dos factores en uno.
 *
 * Aplicarlos uno tras otro redondearía dos veces —una por cada paso— y ese
 * sesgo se acumula a lo largo de la planilla. Componer primero y redondear una
 * sola vez al final es lo que evita el descuadre.
 */
export function multiplicarFactores(a: Factor, b: Factor): Factor {
  return factor(a.numerador * b.numerador, a.denominador * b.denominador)
}

/**
 * Extrae de un factor solo lo que añade sobre el importe original: la parte
 * adicional de 115/100 es 15/100.
 *
 * Sirve para los conceptos que se pagan como diferencial porque el importe base
 * ya está incluido en el sueldo, como el recargo nocturno de las horas
 * ordinarias (R-03).
 */
export function parteAdicional(f: Factor): Factor {
  return factor(f.numerador - f.denominador, f.denominador)
}

/**
 * Aplica un factor (un recargo, un porcentaje de deducción) y redondea al
 * centavo, medio alejándose de cero.
 *
 * Cada línea de la planilla se redondea aquí, y el neto es la suma de líneas
 * ya redondeadas: nunca el redondeo de la suma. Ver docs/decisiones.md.
 */
export function aplicarFactor(importe: Centavos, f: Factor): Centavos {
  return redondear((importe * f.numerador) / f.denominador)
}

/** Formatea centavos como cantidad en reales ruritanos. */
export function formatear(importe: Centavos): string {
  const signo = importe < 0 ? "-" : ""
  const absoluto = Math.abs(importe)
  const enteros = Math.trunc(absoluto / 100)
  const decimales = String(absoluto % 100).padStart(2, "0")

  return `${signo}${enteros}.${decimales} RUR`
}

/** Redondeo medio alejándose de cero: 100,5 → 101 y -100,5 → -101. */
function redondear(valor: number): number {
  return Math.sign(valor) * Math.round(Math.abs(valor))
}

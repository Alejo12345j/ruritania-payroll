# Decisiones

Qué se decidió, qué alternativas había y por qué se eligió esta. Cada decisión
tiene su test: si alguien cambia el comportamiento, la suite se lo dice.

## 1. El dinero se maneja en centavos enteros

JavaScript no tiene decimal y `0.1 + 0.2 !== 0.3`. En nómina, un céntimo perdido
por redondeo binario en miles de empleados es una diferencia que alguien
reclama.

El motor calcula en enteros y solo formatea al mostrar. Alternativas
descartadas: `decimal.js` (una dependencia para algo que los enteros resuelven)
y `number` con redondeo al final (acumula error entre operaciones).

Test: `dinero.test.ts` → "suma sin arrastrar error de coma flotante".

## 2. Los factores son fracciones enteras, no números

Un recargo del 25% se expresa como `factor(125, 100)`, no como `1.25`.

Esta decisión salió de un test en rojo. `100 * 1.005` en coma flotante da
`100.49999999999999`, que redondea a 100 en lugar de a 101: el medio centavo se
perdía **antes** de llegar al redondeo. Usar `number` como factor reintroducía
por la puerta de atrás justo lo que el tipo `Centavos` evita.

Con enteros, `100 * 1005 / 1000` es exacto.

Test: `dinero.test.ts` → "no pierde el medio centavo al aplicar un factor no
representable en binario".

## 3. El total es la suma de líneas ya redondeadas

Cada línea de la planilla se redondea al centavo al calcularse, y el neto es la
suma de esas líneas. **No** se suma con precisión completa para redondear al
final.

Es la fuente clásica de descuadres de un céntimo entre el detalle que ve el
empleado y el total que ve contabilidad. Se elige que el detalle mande, porque
es lo que el empleado puede verificar sumando a mano.

Test: `dinero.test.ts` → "el total es la suma de líneas ya redondeadas, no el
redondeo de la suma".

## 4. Redondeo medio alejándose de cero

100,5 centavos → 101; -100,5 → -101. Alternativa descartada: el redondeo
bancario (medio al par), que reparte mejor el sesgo estadístico pero sorprende a
quien revisa una nómina a mano y espera que 0,5 suba.

Test: `dinero.test.ts` → "redondea el medio centavo alejándose de cero también
en negativos".

## 5. El tiempo son minutos enteros desde el inicio del día, no fechas

Un turno de 22:00 a 06:00 es el intervalo `[1320, 1800)`. Cruza medianoche sin
ningún caso especial: 1800 − 1440 son las 06:00 del día siguiente.

Con `Date` la misma operación arrastra husos horarios, horario de verano y meses
base cero, que son tres fuentes de error silencioso en un cálculo que solo
necesita aritmética.

Test: `tiempo.test.ts` → "un turno que cruza medianoche se parte en nocturno y
diurno".

## 6. Entrada y salida idénticas son un error, no un turno de 24 horas

Un marcaje de 08:00 a 08:00 se rechaza. En un sistema real es casi siempre un
marcaje mal registrado; un turno de un día exacto se expresa explícitamente como
`desde + 1440`.

Esta también salió de un test en rojo: la implementación inicial devolvía
alegremente un turno de 24 horas.

Test: `tiempo.test.ts` → "rechaza un turno sin duración".

## 7. Los parámetros son de un país ficticio

El motor implementa la legislación de **Ruritania**, inventada. Ver el README
para el razonamiento completo. En resumen: quien revise el proyecto no pierde
tiempo verificando cifras, no se publica derecho laboral incorrecto, y se
elimina cualquier parecido con la nómina de un cliente real.

## Pendientes de decidir (fases siguientes)

- Descanso y feriado que coinciden: prevalece el mayor, no se acumulan. Falta su
  test, en R-04/R-05.
- Reparto del grupo de tallas: ponderado por horas presentes, con las otras dos
  estrategias seleccionables. Fase 3.

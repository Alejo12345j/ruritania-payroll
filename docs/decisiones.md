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

## 8. El recargo de una hora extra lo decide la franja, no la jornada

Una jornada mixta que se alarga hasta las 21:00 paga sus dos primeras horas
extra al recargo diurno y las dos siguientes al nocturno. El tipo de jornada
—diurna, nocturna, mixta— sirve para fijar el **tope** de horas ordinarias
(R-01); el **precio** de cada minuto extra lo fija la franja horaria en la que
ese minuto ocurre.

Alternativa descartada: aplicar a todas las horas extra el recargo
correspondiente al tipo de jornada. Es más simple de calcular y más difícil de
justificar ante quien mira su recibo a las 20:00 de la noche.

Test: `r02-horas-extra.test.ts` → "una hora extra que empieza diurna y termina
nocturna se parte en dos recargos".

## 9. Las horas extra sobre el tope diario se pagan, y se marcan

Ruritania fija un tope de 3 horas extra diarias. Cuando un turno lo supera, el
motor **no** deja de pagar las horas trabajadas: las calcula y levanta la
bandera `excedeTopeDiario`.

Un motor de nómina que descarta horas trabajadas convierte un problema de
cumplimiento en un problema de sueldo. Marcarlas deja el asunto donde
corresponde: en la revisión de quien autoriza el periodo.

Test: `r02-horas-extra.test.ts` → "marca el exceso sobre el tope diario de horas
extra sin dejar de pagarlo".

## 10. Los factores se componen antes de redondear

Valorar 7 minutos de hora extra nocturna sobre una hora de 73,33 da 1283
centavos componiendo los factores, y 1284 aplicándolos uno tras otro: el primer
redondeo arrastra medio centavo hasta el resultado.

El motor compone y redondea una sola vez, al final. Cada redondeo intermedio es
un sesgo que se acumula a lo largo de la planilla.

Test: `dinero.test.ts` → "componer factores evita el centavo que se cuela al
redondear dos veces".

## 11. El recargo nocturno se paga solo sobre las horas ordinarias

Las horas que exceden el tope ya las cobra R-02 con su propio recargo nocturno
del 50%. Aplicarles además el recargo del 15% de R-03 sería pagar dos veces la
misma noche.

La consecuencia práctica se ve en un turno de 22:00 a 06:00: las seis primeras
horas llevan recargo nocturno de R-03, y las dos de exceso llevan el recargo de
hora extra nocturna de R-02. Ninguna lleva los dos.

Test: `r03-recargo-nocturno.test.ts` → "el excedente nocturno no entra: ya lo
cobra R-02".

## 12. El recargo nocturno paga el diferencial, no la hora completa

R-03 aplica el 15%, no el 115%, porque la hora ordinaria ya está incluida en el
sueldo. R-02, en cambio, aplica el factor completo: una hora extra no está
pagada por ninguna otra vía.

De ahí `parteAdicional()`, que extrae de un factor lo que añade sobre el importe
original. Confundir ambos criterios es el error clásico que infla o recorta una
nómina entera sin que nadie sepa por qué.

Test: `r03-recargo-nocturno.test.ts` → "solo se paga el diferencial, no la hora
completa".

## 13. Descanso y feriado concurrentes: prevalece el mayor, nunca se acumulan

Era la decisión pendiente desde el diseño, y la más discutible del catálogo.

Cuando un feriado cae en el día de descanso del empleado y lo trabaja, se aplica
**un solo recargo**: el más alto de los dos. Acumularlos pagaría el cuádruple de
un día corriente por una coincidencia de calendario. Si no lo trabaja, se abona
**un solo día**, no dos.

En Ruritania ambos recargos son del 100%, así que el importe coincide; lo que el
test fija es que **no se sumen**: 800,00 y no 1600,00. La comparación de
factores se hace con enteros cruzados (`a.num × b.den > b.num × a.den`) para no
volver a coma flotante.

Test: `r04-r05-dias-especiales.test.ts` → "un feriado que cae en día de descanso
y se trabaja lleva un solo recargo".

## 14. El séptimo día depende de la asistencia; el feriado no

El descanso no trabajado se paga solo si el empleado completó su semana: es una
remuneración por asistencia. El feriado no trabajado se paga siempre, porque es
un día de calendario y no una recompensa.

Esta asimetría es deliberada y explica por qué R-04 recibe `semanaCompleta` y
R-05 no.

Test: `r04-r05-dias-especiales.test.ts` → "un feriado no trabajado se paga sin
condición de semana completa".

## 15. Trabajar un día especial no acumula el pago del día

Si el empleado trabaja su descanso o un feriado, se pagan las horas con recargo
y **no** se abona además el día. El recargo ya lo incluye; sumarlo sería pagar
tres veces la misma jornada.

Test: `r04-r05-dias-especiales.test.ts` → "al trabajar el descanso no se cobra
además el séptimo día".

## 16. La incapacidad no es una ausencia

Ambas restan días pagados por el empleador, pero se cuentan por separado:
`diasAusencia` y `diasIncapacidad`.

La incapacidad la cubre la seguridad social; la ausencia injustificada es una
falta. Meterlas en el mismo contador convierte un derecho del empleado en un
descuento disciplinario, y hace imposible auditar después por qué se pagó de
menos.

Test: `r06-dias-laborados.test.ts` → "la incapacidad no la paga el empleador,
pero se reporta aparte".

## 17. La proporción se calcula sobre los días reales del periodo

Una quincena de 15 días divide entre 15, y una de 16 entre 16. No se usa el mes
comercial de 30 días como denominador fijo.

Alternativa descartada: dividir siempre entre 30. Es la convención de muchos
sistemas y hace que dos quincenas de distinta longitud paguen lo mismo por
distinto trabajo, con diferencias que aparecen en febrero y en los meses de 31
días.

Test: `r06-dias-laborados.test.ts` → "la proporción se calcula sobre los días
del periodo, no sobre 30".

## 18. R-06 y R-04 no se aplican al mismo empleado

R-06 reparte un salario **fijo** del periodo, y en ese salario los días de
descanso ya están incluidos: por eso `descanso` cuenta como día pagado.

R-04 abona el séptimo día a quien cobra **por hora o por producción**, que no
tiene ese día cubierto por ninguna otra vía.

Aplicar ambas al mismo empleado pagaría el descanso dos veces. La distinción es
del tipo de contrato, y el motor la resolverá al orquestar el cálculo completo
(fase 4).

Test: `r06-dias-laborados.test.ts` → "los días de descanso del periodo se pagan:
van dentro del salario fijo".

## 19. Las versiones del catálogo no se editan: se añaden

Cuando cambia un recargo no se modifica el perfil vigente. Se añade una versión
nueva con su fecha de entrada en vigor, y la anterior queda congelada con su
rango de vigencia.

Es lo que permite recalcular una planilla de hace seis meses y obtener lo que
dio entonces. Sin esto, cualquier cambio normativo reescribe el pasado y las
diferencias aparecen en la siguiente auditoría, sin que nadie pueda explicar de
dónde salen.

En el catálogo hay dos versiones: el recargo de hora extra diurna sube del 25%
al 30% el 1 de julio de 2026. Los escenarios `extra-diurna-antes-de-julio` y
`extra-diurna-desde-julio` calculan el mismo turno con importes distintos.

Test: `vigencia.test.ts` → "añadir una versión nueva no altera lo que dio un
periodo anterior".

## 20. Sin versión vigente se lanza, no se recurre a un valor por defecto

Si se pide el perfil de una fecha que ningún rango cubre, el motor falla. La
alternativa —caer en la versión más reciente— haría que un periodo mal
configurado se calculara igualmente, con parámetros que nadie eligió y sin que
nada lo advierta.

Por el mismo motivo, `crearCatalogo` valida los solapamientos al construirse:
las incoherencias se detectan ahí, y no meses después mientras alguien intenta
entender por qué una planilla salió rara.

Test: `vigencia.test.ts` → "una fecha en un hueco del catálogo también es un
error".

## 21. Las fechas son cadenas ISO, no objetos Date

`YYYY-MM-DD` ordena lexicográficamente, así que comparar vigencias es comparar
cadenas. Coherente con la decisión 5: `Date` arrastra husos horarios y horario
de verano a un problema que solo necesita comparar días de calendario.

`vigenteHasta` es **inclusive**: el último día de vigencia todavía pertenece a
su versión. Es lo que espera quien lee "vigente hasta el 30 de junio".

Test: `vigencia.test.ts` → "el último día de vigencia todavía pertenece a su
versión".

## 22. Los escenarios son archivos JSON versionados

Cada caso borde vive en `escenarios/` con nombre legible y una descripción de
qué ilustra. Un test los recorre todos y los ejecuta contra el motor.

Así, los mismos números aparecen en los tests, en el README y en la demo, y si
alguien cambia una regla, el escenario que la ilustra falla en vez de dejar la
documentación mintiendo.

Test: `escenarios.test.ts` → recorre el directorio completo.

## 23. El reparto del grupo suma siempre el total, por mayor resto

Repartir 1 000,00 entre tres da 333,333… a cada uno. Truncar dejaría un centavo
sin dueño; redondear los tres hacia arriba pagaría un centavo de más.

El motor trunca cada parte y entrega los centavos sobrantes a quienes tengan el
resto más alto, con el orden de la lista como desempate. La suma de las partes
es exactamente el total del grupo, siempre.

Alternativa descartada: ajustar la diferencia en el último integrante. Es más
simple y hace que el último de la lista cobre sistemáticamente distinto que el
resto, lo que se nota en cuanto alguien compara recibos.

Test: `r08-grupos-de-tallas.test.ts` → "el reparto suma exactamente el total del
grupo, sin centavos perdidos".

## 24. El reparto por defecto es por horas presentes

De las tres estrategias implementadas —partes iguales, horas presentes y
eficiencia— la recomendada es la segunda: reparte según el tiempo que cada uno
estuvo en el grupo.

Partes iguales premia a quien llega tarde; por eficiencia exige atribuir
unidades individuales, que es justo lo que el pago por grupo trata de evitar.
Las tres están implementadas porque la elección es de la empresa, no del motor.

Si nadie aporta peso —ningún minuto presente, ninguna unidad— el reparto
degrada a partes iguales en lugar de dividir por cero, y lo dice en la traza.

Test: `r08-grupos-de-tallas.test.ts` → "si nadie aporta peso, el reparto es a
partes iguales".

## 25. La producción de un día no trabajado se paga y se marca

Un registro de producción en un día de ausencia casi siempre es un error de
captura o un marcaje a nombre de otro. El motor lo paga igual y lo devuelve en
`inconsistencias`.

Mismo criterio que con las horas extra sobre el tope (decisión 9): el motor no
descarta trabajo registrado, porque eso convierte un problema de datos en un
problema de sueldo. Marca y deja decidir a quien revisa el periodo.

Test: `r07-produccion-individual.test.ts` → "la producción de un día no
trabajado se paga, pero se marca".

## 26. El promedio salarial divide por minutos, no por semanas

El valor de hora promedio se calcula sobre los minutos realmente trabajados en
la ventana, no como media de las medias semanales.

Así, una semana de vacaciones —sin devengado y sin minutos— no cuenta como una
semana de cero por hora ni arrastra el promedio hacia abajo.

Y quien tiene menos historial que la ventana promedia solo lo que tiene:
rellenar con ceros recortaría las extras justo a quien acaba de entrar. El
resultado incluye `historialCompleto` para que se sepa.

Test: `r09-r10-promedio-y-minimo.test.ts` → "un empleado con menos historial
promedia solo lo que tiene".

## 27. Un periodo cerrado no se reabre

Cerrar dos veces con el mismo contenido es inofensivo: devuelve `ya-cerrado` con
el mismo sello y no duplica nada. Es lo que salva un reproceso lanzado dos veces
por un fallo de red.

Cerrar con contenido **distinto** se rechaza con un error que dice qué hacer:
emitir un retroactivo (R-14) en el periodo actual. Reabrir reescribiría el
pasado, que es justo lo que la vigencia del catálogo (decisión 19) evita por el
otro lado.

Test: `r14-r16-cierre-y-calendario.test.ts` → "recerrar con contenido distinto se
rechaza: eso es un retroactivo".

## 28. El sello es del contenido, no del orden

Las líneas se ordenan canónicamente antes de sellarlas, así que listar los
mismos pagos en otro orden produce el mismo sello. Lo contrario haría que
cambiar un `ORDER BY` pareciera una alteración de la planilla.

El algoritmo es FNV-1a, escrito a mano: determinista, sin dependencias y sin API
del entorno, así que da el mismo resultado en Node y en el navegador. No es
criptográfico y no pretende serlo: detecta cambios, no ataques.

Test: `r14-r16-cierre-y-calendario.test.ts` → "el orden de las líneas no cambia
el sello".

## 29. Un retroactivo puede ser negativo

Si un periodo cerrado pagó de más, la corrección también corresponde y se emite
con signo negativo. Ocultar los ajustes a la baja dejaría el descuadre vivo en
la contabilidad y convertiría el retroactivo en un mecanismo que solo suma.

Test: `r14-r16-cierre-y-calendario.test.ts` → "un ajuste a la baja produce una
diferencia negativa, no se ignora".

## 30. La renta se proyecta sobre los periodos restantes

A quien ingresa en septiembre no se le proyecta el año entero: se multiplica su
base por los periodos que realmente le quedan. Proyectar doce meses le retendría
como si fuera a ganar el triple de lo que ganará, y tendría que esperar a la
declaración para recuperarlo.

Los tramos se aplican de forma progresiva —cada porción paga la tasa de su
tramo— y no la tasa del tramo más alto al total: ese error produce el clásico
"me subieron el sueldo y cobro menos".

Test: `r11-r13-deducciones.test.ts` → "quien ingresa a mitad de año proyecta solo
sus periodos restantes".

## 31. Las deducciones que no caben se difieren, no se cancelan

El tope del 35% se reparte por prioridad: primero los embargos, después
préstamos y adelantos. Lo que no cabe se devuelve en `diferidas` para el periodo
siguiente.

Una deuda que desaparece porque no cupo en la quincena es un descuadre que
aparece meses después, cuando ya nadie recuerda de dónde salió.

Test: `r11-r13-deducciones.test.ts` → "lo que no cabe en el tope se difiere, no
se cancela".

## 32. El calendario se calcula con aritmética, no con Date

`diasDelMes` aplica la regla completa de bisiesto —divisible por 4, salvo siglos
no divisibles por 400— y las fechas se construyen como cadenas ISO. Coherente
con las decisiones 5 y 21.

Las semanas que cruzan el corte de la quincena se marcan como `partida`, porque
los topes semanales de R-01 se miden sobre la semana completa aunque el pago se
reparta entre dos periodos.

Test: `r14-r16-cierre-y-calendario.test.ts` → "los años seculares no bisiestos se
resuelven bien".

## 33. Las invariantes se declaran, no se enumeran casos

Los tests de ejemplo comprueban casos concretos; los de `invariantes.test.ts`
declaran propiedades que deben cumplirse **siempre** y `fast-check` genera
cientos de escenarios buscando el contraejemplo.

La más interesante es la monotonía: **alargar un turno nunca reduce lo que se
cobra por él**. No es evidente, porque alargar puede cambiar la jornada de
diurna a nocturna y bajar el tope, moviendo minutos de ordinarios a excedente.
Se sostiene solo porque todo recargo de hora extra es mayor que la hora
ordinaria — y si algún día alguien configura un recargo menor que 1, el test lo
dirá.

Comprobado que detectan de verdad: al quitar temporalmente el reparto del
sobrante en R-08, la propiedad falló y redujo el contraejemplo al caso mínimo,
un centavo entre dos integrantes.

## 34. El banco de pruebas usa semilla fija y reloj inyectado

La carga se genera con un pseudoaleatorio propio (mulberry32) sembrado, no con
`Math.random()`: si la carga no fuera reproducible, los tiempos no se podrían
comparar entre ejecuciones y las cifras no valdrían nada.

`medirCalculo` recibe la función de reloj como parámetro. Así el motor no
depende de ninguna API del entorno —la demo pasa `performance.now`, un test pasa
un reloj falso— y la medición se puede verificar sin medir tiempo real.

Test: `banco.test.ts` → "mide con el reloj que se le pasa, sin depender del
entorno".

## Pendientes de decidir (fases siguientes)

- Descanso y feriado que coinciden: prevalece el mayor, no se acumulan. Falta su
  test, en R-04/R-05.
- Reparto del grupo de tallas: ponderado por horas presentes, con las otras dos
  estrategias seleccionables. Fase 3.

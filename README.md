# Motor de reglas de nómina

Calcula una planilla a partir de marcajes y producción, aplicando un catálogo de
reglas versionadas, y devuelve **el desglose de cómo se llegó a cada cifra**.

En nómina, la pregunta que más se hace no es "¿cuánto?" sino "¿por qué me
pagaron esto?". Este motor está diseñado para responderla: cada línea guarda la
regla que la produjo, su versión, sus entradas y su fórmula.

## Ruritania, un país ficticio

Este motor calcula la nómina de **Ruritania, que no existe**. Sus jornadas,
recargos y deducciones son inventados y deliberadamente redondos: el proyecto
demuestra el diseño de un motor de reglas, no asesoría laboral de ningún país.

Todos los parámetros viven en `src/catalog/ruritania.ts`. Añadir una legislación
real consiste en escribir otro perfil con la misma forma, **sin tocar el motor**:
esa separación entre reglas y parámetros es justamente lo que el proyecto quiere
enseñar.

| Parámetro | Valor |
|---|---|
| Franja diurna | 05:00 – 19:00 |
| Franja nocturna | 19:00 – 05:00 |
| Jornada diurna | 8 h diarias, 44 h semanales |
| Jornada nocturna | 6 h diarias, 36 h semanales |
| Jornada mixta | 7 h diarias, 42 h semanales (menos de 3 h nocturnas) |
| Hora extra diurna | +25% |
| Hora extra nocturna | +50% |
| Recargo nocturno | +15% |
| Día de descanso o feriado trabajado | +100% |

## Catálogo de reglas

Las reglas se aplican en orden de dependencia: **tiempo → variable → devengos →
deducciones → neto**. Cada una recibe un contexto y devuelve líneas con su traza,
para que cualquier monto pueda rastrearse hasta la regla que lo produjo.

La columna de caso borde no es decorativa: es el test que da sentido a la regla.
Sin él, casi todas son una multiplicación.

### Tiempo

| | Regla | Qué calcula | Caso borde que fija su test |
|---|---|---|---|
| ✅ | **R-01** Jornada ordinaria | Reparte los minutos trabajados entre ordinarios y excedente, según el tipo de jornada y los topes diario y semanal | Un empleado que cambia de turno a mitad de semana clasifica cada día por su jornada, pero mide la semana contra un solo tope |
| ✅ | **R-02** Horas extra | Valora el excedente de R-01. El recargo lo fija la franja de cada minuto, no el tipo de jornada | Una hora extra que empieza diurna y termina nocturna se parte en dos recargos |
| ✅ | **R-03** Recargo nocturno | Diferencial sobre las horas **ordinarias** que caen en franja nocturna; el excedente lo cobra R-02 | Un turno cuyos minutos nocturnos caen todos en el excedente: no genera recargo |
| ✅ | **R-04** Día de descanso | Séptimo día, condicionado a completar la semana, y recargo por trabajarlo | Trabajar el descanso no acumula el pago del día: el recargo ya lo incluye |
| ✅ | **R-05** Feriados | Pago del feriado, sin condición de asistencia, y recargo por trabajarlo | Un feriado que cae en día de descanso: prevalece el recargo mayor, nunca se acumulan |
| ✅ | **R-06** Días laborados | Proporcionalidad del salario fijo del periodo por ingreso, salida, ausencia o incapacidad | La incapacidad resta días pero se cuenta aparte de la ausencia: no son lo mismo |

### Pago variable

| | Regla | Qué calcula | Caso borde que fija su test |
|---|---|---|---|
| ✅ | **R-07** Producción individual | Pago por unidades y tarifa de la operación, agrupado por operación | Producción de un día no trabajado: se paga y se marca, no se descarta |
| ✅ | **R-08** Grupos de tallas | Reparto del pago del grupo por tres estrategias, sumando siempre el total | El reparto de 1 000,00 entre tres no pierde el centavo que no divide |
| ✅ | **R-09** Promedio salarial | Valor de hora promedio sobre los minutos trabajados de la ventana | Menos historial que la ventana: promedia lo que hay, no rellena con ceros |
| ✅ | **R-10** Mínimo garantizado | Complemento hasta el mínimo, prorrateado por días pagados | Producción muy baja por una parada de línea |

### Deducciones y cierre

| | Regla | Qué calcula | Caso borde que fija su test |
|---|---|---|---|
| ✅ | **R-11** Aportes | Seguridad social con techo de cotización y fondo de pensiones sin él | Sobre el techo, un aporte se congela y el otro sigue creciendo |
| ✅ | **R-12** Retención de renta | Tramos progresivos sobre el ingreso proyectado a los periodos restantes | Quien ingresa en septiembre proyecta 8 periodos, no 24 |
| ✅ | **R-13** Deducciones ordenadas | Reparto del tope por prioridad; lo que no cabe se difiere | Lo diferido vuelve el periodo siguiente, no se cancela |
| ✅ | **R-14** Retroactivos | Diferencias de periodos cerrados, pagadas en el actual con su referencia | Un ajuste a la baja se emite en negativo, no se ignora |
| ✅ | **R-15** Cierre idempotente | Sella el contenido; recerrar igual no duplica y recerrar distinto se rechaza | Un reproceso lanzado dos veces por un fallo de red |
| ✅ | **R-16** Calendario de pagos | Periodos del mes y reparto de semanas, con la regla completa de bisiesto | Una semana partida entre dos quincenas se marca en ambas |

## Estado

**Fase 1 completa**: objetos de valor y las seis reglas de tiempo.

- [x] Dinero en centavos enteros, con factores como fracciones
- [x] Partición de un turno en franjas horarias
- [x] Clasificación de jornada (diurna, nocturna, mixta)
- [x] R-01 a R-06

**Fase 2 completa**: vigencia temporal del catálogo y escenarios en JSON.

- [x] Versiones del perfil con rango de vigencia, validadas al construirse
- [x] Ocho escenarios en `escenarios/`, ejecutados por la suite

**Fase 3 completa**: pago variable.

- [x] R-07 a R-10, con las tres estrategias de reparto del grupo de tallas
- [x] Diez escenarios en `escenarios/`

**Fase 4 completa**: deducciones, retroactivos, cierre y calendario.

- [x] R-11 a R-16: **las 16 reglas del catálogo están implementadas**

**Fase 5 completa**: demo en Astro.

- [x] `apps/demo` consume `payroll-core` directamente, sin copiar el motor
- [x] Prueba de humo sobre el HTML que produce el build real

**Fase 6 completa**: invariantes y banco de pruebas. **El proyecto está
terminado.**

- [x] 12 propiedades con `fast-check`, verificadas rompiendo el motor a propósito
- [x] Banco de pruebas reproducible, ejecutable desde la demo

Las decisiones de diseño tomadas hasta ahora, con la alternativa descartada en
cada caso, están en [`docs/decisiones.md`](docs/decisiones.md). Treinta y cuatro
en total; tres salieron de un test en rojo.

## Cómo ejecutarlo

```bash
pnpm install
pnpm test        # 183 tests del motor + 8 de la demo
pnpm typecheck
pnpm dev         # demo en http://localhost:4321
```

## Diseño

El tiempo se maneja en **minutos enteros desde el inicio del día del turno**, no
con fechas. Un turno de 22:00 a 06:00 es el intervalo `[1320, 1800)`: cruza
medianoche sin ningún caso especial, porque 1800 − 1440 son las 06:00 del día
siguiente.

```ts
import { hm, partirEnFranjas, turno, RURITANIA } from "payroll-core"

partirEnFranjas(turno(hm(22, 0), hm(6, 0)), RURITANIA)
// [
//   { desde: 1320, hasta: 1740, franja: "nocturna", minutos: 420 },
//   { desde: 1740, hasta: 1800, franja: "diurna",   minutos: 60  },
// ]
```

El dinero se maneja en **centavos enteros** y los factores como **fracciones
enteras** (`factor(125, 100)` es un recargo del 25%), porque `100 * 1.005` en
coma flotante da `100.49999999999999` y perdería el medio centavo antes de
redondear.

## Vigencia temporal

Los parámetros no se editan cuando cambia la norma: se añade una versión nueva
con su fecha de entrada en vigor, y la anterior queda congelada.

```ts
import { CATALOGO_RURITANIA, perfilVigente } from "payroll-core"

perfilVigente(CATALOGO_RURITANIA, "2026-03-10").version // "2026.1" → extra diurna +25%
perfilVigente(CATALOGO_RURITANIA, "2026-08-16").version // "2026.2" → extra diurna +30%
```

Recalcular marzo después de que julio cambiara el recargo devuelve lo que dio en
marzo. Sin esto, cualquier cambio normativo reescribe el pasado.

## Escenarios

Cada caso borde vive en [`escenarios/`](packages/payroll-core/escenarios) como
un JSON con nombre legible y una descripción de qué ilustra:

```
turno-cruza-medianoche.json          feriado-en-dia-de-descanso.json
hora-extra-cambia-de-franja.json     ingreso-a-mitad-de-quincena.json
nocturnas-solo-en-el-excedente.json  incapacidad-no-es-ausencia.json
extra-diurna-antes-de-julio.json     extra-diurna-desde-julio.json
reparto-de-grupo-sin-centavos-perdidos.json
cambio-de-grupo-a-mitad-de-jornada.json
```

La suite los recorre y los ejecuta contra el motor, así que los mismos números
salen en los tests, en este README y en la demo. Si alguien cambia una regla, el
escenario que la ilustra falla en lugar de dejar la documentación mintiendo.

## Invariantes

Además de los tests de ejemplo, `invariantes.test.ts` declara propiedades que
deben cumplirse siempre y deja que [fast-check](https://fast-check.dev) busque el
contraejemplo:

- Los tramos cubren el turno entero, sin huecos ni solapamientos.
- Ordinarias más excedente son siempre los minutos trabajados.
- **Alargar un turno nunca reduce lo que se cobra por él.**
- El reparto de un grupo suma exactamente su total, con cualquier estrategia.
- Lo aplicado en deducciones nunca supera el tope, y nada se pierde: aplicado
  más diferido es lo solicitado.
- Más ingreso nunca produce menos impuesto.
- El sello del cierre no depende del orden de las líneas.

La de la monotonía es la que más enseña: no es evidente, porque alargar un turno
puede cambiar la jornada de diurna a nocturna y bajar el tope. Se sostiene solo
porque todo recargo de hora extra es mayor que la hora ordinaria.

Que estas propiedades detectan de verdad se comprobó rompiendo el motor a
propósito: al quitar el reparto del sobrante en R-08, fast-check falló y redujo
el contraejemplo al caso mínimo, **un centavo entre dos integrantes**.

## Demo

`apps/demo` es un sitio Astro estático que **importa el paquete**, no una copia:
los importes que se ven en pantalla salen del mismo código que verifican los
tests, y los escenarios del selector son los mismos archivos JSON.

Su prueba de humo monta el HTML que produce el build real y ejecuta el script de
la página contra él, que es lo que un `astro build` correcto no garantiza: que la
página calcule algo al cargarse y no se caiga por un id mal escrito.

## Estructura

```
packages/payroll-core/
  src/values/      Dinero y tiempo: los objetos de valor del dominio
  src/catalog/     Perfiles de país y su vigencia: parámetros, nunca lógica
  escenarios/      Casos borde en JSON, ejecutados por la suite
  src/rules/       Una función por regla (R-01 … R-16)
  tests/           Un archivo por familia, con los casos borde nombrados

apps/demo/         Sitio Astro que consume el paquete; se despliega estático
```

`payroll-core` no importa nada de un framework, del DOM ni del navegador: es
lógica pura, y por eso los tests corren en milisegundos.

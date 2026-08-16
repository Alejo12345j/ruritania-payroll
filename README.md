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

## Estado

**Fase 1 en curso**: objetos de valor y clasificación del tiempo.

- [x] Dinero en centavos enteros, con factores como fracciones
- [x] Partición de un turno en franjas horarias
- [x] Clasificación de jornada (diurna, nocturna, mixta)
- [x] R-01 Jornada ordinaria (topes diario y semanal)
- [x] R-02 Horas extra (recargo por franja)
- [ ] R-03 Recargo nocturno
- [ ] R-04 Día de descanso
- [ ] R-05 Feriados
- [ ] R-06 Días laborados

## Cómo ejecutarlo

```bash
pnpm install
pnpm test        # 45 tests
pnpm typecheck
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

Las decisiones de diseño, con la alternativa que se descartó en cada caso, están
en [`docs/decisiones.md`](docs/decisiones.md).

## Estructura

```
packages/payroll-core/
  src/values/      Dinero y tiempo: los objetos de valor del dominio
  src/catalog/     Perfiles de país: parámetros, nunca lógica
  src/rules/       Una función por regla (R-01 … R-16)
  tests/           Un archivo por familia, con los casos borde nombrados
```

`payroll-core` no importa nada de un framework, del DOM ni del navegador: es
lógica pura, y por eso los tests corren en milisegundos.

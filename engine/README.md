# Motor de compatibilidad INCI (v1.0.0)

Puntúa de 1 a 10 si un producto encaja en la rutina y los objetivos de una usuaria. **No mide la calidad del producto ni tiene finalidad médica.**

## Fórmula

```
N = min(10, max(1, round(5,5 + A − C − P − D)))
```

| Componente | Rango | Qué mide |
| --- | --- | --- |
| A — aporte | 0 a 4,5 | Familias de activos ligadas a los objetivos activos, ponderadas por prioridad y por posición en la lista INCI. Normalizado: cubrir bien todos los objetivos da 4,5 |
| C — conflictos | 0 a 5 | Pares de activos en la misma sesión (mismo momento del día y algún día en común) |
| P — perfil | 0 a 2 | Piel sensible o seca, diagnóstico declarado (solo prudencia), ingredientes a evitar |
| D — carga | 0 a 1,5 | Exceso de exfoliación semanal y activos duplicados |
| Tope | máx. 3 | Conflicto o duplicado con un producto indicado por un profesional |

Cambio respecto al documento de investigación: A pasa de 0–3,5 a 0–4,5, porque con 3,5 la nota máxima real era 9. **[Inferencia]**

## Estructura

- `data/families.json` — familias de activos y nombres INCI que las forman.
- `data/objectives.json` — objetivos cosméticos, familias asociadas y pesos.
- `data/rules.json` — reglas de conflicto, perfil, carga y tope, con fuentes.
- `src/inci.ts` — lectura de la lista INCI del envase.
- `src/engine.ts` — `evaluate()` y `compareSlots()` (mañana frente a noche).
- `tests/` — 75 pruebas: lectura INCI, rutinas de referencia, validación de reglas y revisión de palabras prohibidas.

## Uso

```bash
npm install
npm test
```

```ts
import { compareSlots } from './src';
const r = compareSlots({ inci: 'Aqua, Benzoyl Peroxide, Glycerin' }, {
  profile: { sensitive: true },
  objectives: [{ code: 'mild_blemishes', priority: 1 }],
  routine: [{ productId: 'r1', inci: 'Aqua, Retinol', slot: 'PM' }],
});
r.best.score;      // nota en el mejor momento
r.best.triggered;  // reglas disparadas con explicación, sugerencia y fuentes
```

## Pendiente

- Normalizar nombres contra el volcado de CosIng (fase 0).
- Revisión profesional del mapeo objetivo → familias y de las reglas marcadas `inferencia`.
- Revisión legal de las reglas de prudencia ligadas a diagnóstico declarado.

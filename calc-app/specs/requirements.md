# Requirements

## Project Overview

This application is a collection of engineering and utility calculators designed primarily for mobile devices.

The application must:

- Work completely offline after the first visit.
- Be deployable as a static website using GitHub Pages.
- Be easy to extend with additional calculators.
- Keep calculations deterministic and reproducible.
- Prioritize simplicity and maintainability over unnecessary abstractions.

---

## General Requirements

### Functional

- Display a permanent left navigation drawer.
- Allow navigation between calculators.
- Contain two calculators:
  - Calculadora de Abismo
  - Calculadora de Abismo v2
- Perform calculations only when the user clicks the **Calcular** button.
- Display validation errors before attempting a calculation.

### Non-functional

- Mobile-first design.
- Responsive layout.
- Offline support (PWA).
- Fast loading.
- No backend.
- No user accounts.
- No cloud storage.

---

## Localization

Internal source code must be written in English.

All user-visible content must be written in Brazilian Portuguese.

---

## Units

The application uses only the metric system.

Distance:
- meters (m)

Time:
- seconds (s)

No unit conversion is required.

---

# Calculadora de Abismo

## Purpose

Estimate the total depth of a pit based on the elapsed time between releasing a rock and hearing it reach the bottom.

## Inputs

### Time

Label:

Tempo até ouvir a rocha bater no fundo (segundos)

Requirements:

- Required
- Numeric
- Greater than zero

### Release Height

Label:

Altura de onde a rocha foi solta (metros)

Default:

1.5

Requirements:

- Required
- Numeric
- Greater than or equal to zero

---

## Output

Display:

Profundidade estimada

The result must be shown in meters with two decimal places.

---

## Business Rules

Assumptions:

- Initial velocity = 0
- Gravity = 9.80665 m/s²
- Speed of sound in air = 343 m/s (constant; temperature, humidity and other atmospheric effects are ignored)
- Ignore air resistance

The release height is measured from the ground outside the pit to the point where the rock is released.

The `timeSeconds` input is the total elapsed time from releasing the rock to **hearing** it reach the bottom (i.e. it includes both the fall time of the rock and the time the sound takes to travel back up).

The depth of the pit is computed as the depth **below ground level**, using the following closed-form expression (derived from inverting `t = sqrt(2d/g) + d/c` for `d`):

```
depth = (c² / (2 * g)) * (sqrt(1 + (2 * g * t) / c) - 1)² - h
```

Where:

- `c` = speed of sound (343 m/s)
- `g` = gravity (9.80665 m/s²)
- `t` = elapsed time from release to hearing the impact (s)
- `h` = release height (m)

The displayed result is the estimated depth of the pit below ground level.

---

# Calculadora de Abismo v2

## Purpose

Same purpose as the Calculadora de Abismo, with the speed of sound corrected by air temperature and air drag on the falling rock. The original calculator stays available for comparison.

Route: `/calculadora-de-abismo-v2`

## Inputs

Shown in this order.

### Release Height

Label:

Altura de onde a rocha foi solta em relação ao início do abismo

Fixed at 1.5 m. Shown as text ("1,5 m"), not as an editable field, above the Time field.

### Time

Label:

Tempo até ouvir a rocha bater no fundo (s)

Requirements:

- Required
- Numeric
- Greater than zero

### Air Temperature

Label:

Temperatura do ar (°C)

Default:

25

Requirements:

- Required
- Numeric
- Between 10 and 35 °C, inclusive (values outside the range block the calculation)

### Rock Type

Label: Tipo de rocha. Options: Granito, Calcário. Default: Granito.

### Rock Shape

Label: Formato da rocha. Options: Esférico, Arredondado, Irregular, Achatado. Default: Irregular.

---

## Output

Display:

- Profundidade estimada (Hc), in meters with two decimal places
- Velocidade do som (m/s)
- Profundidade sem arrasto (H) (m)
- Correção de arrasto (H − Hc) (m)

---

## Business Rules

Constants:

- Gravity `g` = 9.8322 m/s²
- Air density `ρ` = 1.2 kg/m³
- Rock mass `m` = 1 kg
- Release height `h` = 1.5 m
- Initial velocity = 0

Speed of sound by air temperature `Ta` (°C):

```
c = 331.3 + 0.606 * Ta
```

Drag coefficient `Cd` by shape (independent of rock type):

| Shape | Cd |
|---|---|
| Esférico | 0.47 |
| Arredondado | 0.62 |
| Irregular | 0.85 |
| Achatado | 1.30 |

Projected frontal area `A` (m²):

| Shape | Granito | Calcário |
|---|---|---|
| Esférico | 0.0062 | 0.0066 |
| Arredondado | 0.0070 | 0.0073 |
| Irregular | 0.0082 | 0.0087 |
| Achatado | 0.0115 | 0.0118 |

Drag-free depth (same closed form as the original calculator, with this `c` and `g`):

```
H = (c² / (2 * g)) * (sqrt(1 + (2 * g * T) / c) - 1)² - h
```

Depth with quadratic air drag, applied at every depth. The rock falls a distance `D = Hc + h` with the exact quadratic-drag solution from rest, and the sound travels the same distance back:

```
v_t = sqrt(2 * m * g / (ρ * Cd * A))
T   = (v_t / g) * arccosh(exp(g * D / v_t²)) + D / c
```

Equivalently, the form shown to the user:

```
Hc = (2m / (ρ Cd A)) * ln(cosh( sqrt(ρ Cd A g / (2m)) * (T - (Hc + h) / c) )) - h
```

There is no closed form for `Hc`. It is solved by fixed-point iteration starting at `Hc = 0`, which converges because the contraction factor is at most `v_t / c` (below 0.25 for the supported rocks). The result must always increase with `T`.

Where:

- `T` = elapsed time from release to hearing the impact (s)
- `v_t` = terminal velocity of the rock (m/s)
- `Hc` = estimated depth of the pit below the top of the pit (m)

---

## Future Growth

The application should support additional calculators without requiring changes to existing calculator implementations.
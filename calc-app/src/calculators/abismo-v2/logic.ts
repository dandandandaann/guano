/**
 * Abismo Calculator v2 - Core Business Logic
 *
 * Estimates pit depth from the total time T between releasing a rock and
 * hearing it hit the bottom, with:
 *
 * 1. Speed of sound corrected by air temperature:
 *      c = 331.3 + 0.606 * Ta
 *
 * 2. Quadratic air drag on the falling rock (exact solution, from rest):
 *      v_t  = sqrt(2 m g / (rho Cd A))                 terminal velocity
 *      D(t) = (v_t² / g) * ln(cosh(g t / v_t))         distance fallen in time t
 *
 *    The measured time is fall time plus sound travel time over the same
 *    distance D (release point to bottom):
 *      T = t_fall + D / c
 *
 *    Substituting t_fall = T - D / c gives the equation shown to the user:
 *      Hc = (2m / (rho Cd A)) * ln(cosh( sqrt(rho Cd A g / 2m) * (T - (Hc + h)/c) )) - h
 *
 *    with D = Hc + h. There is no closed form, so it is solved by fixed-point
 *    iteration. The iteration is a contraction with factor at most v_t / c
 *    (between 0.09 and 0.22 for the supported rocks), so it always converges.
 *
 * Units: meters, seconds, kg, m², °C.
 *
 * @module calculators/abismo-v2/logic
 */

/** Gravity used by v2 (value fixed by the domain expert), m/s². */
export const GRAVITY_V2 = 9.8322;

/** Air density, kg/m³. */
export const AIR_DENSITY = 1.2;

/** Rock mass, kg. */
export const ROCK_MASS = 1;

/** Release height above the top of the pit, m (fixed). */
export const RELEASE_HEIGHT = 1.5;

/** Supported air temperature range, °C. */
export const MIN_AIR_TEMPERATURE = 10;
export const MAX_AIR_TEMPERATURE = 35;

export type RockType = 'granite' | 'limestone';
export type RockShape = 'spherical' | 'rounded' | 'irregular' | 'flat';

/** Drag coefficient (Cd) by rock shape, independent of rock type. */
export const DRAG_COEFFICIENTS: Record<RockShape, number> = {
  spherical: 0.47,
  rounded: 0.62,
  irregular: 0.85,
  flat: 1.3,
};

/** Projected frontal area (A) in m² by rock type and shape. */
export const FRONTAL_AREAS: Record<RockType, Record<RockShape, number>> = {
  granite: {
    spherical: 0.0062,
    rounded: 0.007,
    irregular: 0.0082,
    flat: 0.0115,
  },
  limestone: {
    spherical: 0.0066,
    rounded: 0.0073,
    irregular: 0.0087,
    flat: 0.0118,
  },
};

export interface AbismoV2Input {
  /** Total time from release to hearing the impact, s (>= 0). */
  timeSeconds: number;
  /** Air temperature, °C. */
  airTemperatureCelsius: number;
  rockType: RockType;
  rockShape: RockShape;
}

export interface AbismoV2Result {
  /** Estimated depth below the top of the pit, with drag (Hc), m. */
  depth: number;
  /** Depth below the top of the pit without drag (H), m. */
  depthWithoutDrag: number;
  /** How much drag reduces the depth (H - Hc), m. */
  dragCorrection: number;
  /** Temperature-corrected speed of sound, m/s. */
  speedOfSound: number;
}

const MAX_ITERATIONS = 200;
const TOLERANCE_METERS = 1e-10;

/**
 * Speed of sound in air corrected by temperature: c = 331.3 + 0.606 * Ta.
 * @param airTemperatureCelsius - Air temperature in °C
 * @returns Speed of sound in m/s
 */
export function speedOfSoundAt(airTemperatureCelsius: number): number {
  return 331.3 + 0.606 * airTemperatureCelsius;
}

/** ln(cosh(x)) without overflow for large |x|. */
function lnCosh(x: number): number {
  const a = Math.abs(x);
  return a + Math.log1p(Math.exp(-2 * a)) - Math.LN2;
}

/**
 * Calculates the pit depth with temperature-corrected speed of sound and
 * exact quadratic air drag.
 *
 * @throws TypeError if a numeric input is not finite
 * @throws RangeError if time is negative
 */
export function calculatePitDepthV2(input: AbismoV2Input): AbismoV2Result {
  const { timeSeconds, airTemperatureCelsius, rockType, rockShape } = input;

  if (!Number.isFinite(timeSeconds)) {
    throw new TypeError('O tempo deve ser um número válido');
  }
  if (!Number.isFinite(airTemperatureCelsius)) {
    throw new TypeError('A temperatura deve ser um número válido');
  }
  if (timeSeconds < 0) {
    throw new RangeError('O tempo não pode ser negativo');
  }

  const g = GRAVITY_V2;
  const h = RELEASE_HEIGHT;
  const c = speedOfSoundAt(airTemperatureCelsius);
  const k =
    AIR_DENSITY * DRAG_COEFFICIENTS[rockShape] * FRONTAL_AREAS[rockType][rockShape];

  // Drag-free depth: (c² / 2g) * (sqrt(1 + 2gT/c) - 1)² - h
  const freeFallTime = (c / g) * (Math.sqrt(1 + (2 * g * timeSeconds) / c) - 1);
  const depthWithoutDrag = (g * freeFallTime * freeFallTime) / 2 - h;

  // Hc = (2m/k) * ln(cosh( sqrt(k g / 2m) * (T - (Hc + h)/c) )) - h
  const lengthScale = (2 * ROCK_MASS) / k; // v_t² / g
  const rate = Math.sqrt((k * g) / (2 * ROCK_MASS)); // g / v_t
  let depth = 0;
  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const next =
      lengthScale * lnCosh(rate * (timeSeconds - (depth + h) / c)) - h;
    const done = Math.abs(next - depth) < TOLERANCE_METERS;
    depth = next;
    if (done) break;
  }

  return {
    depth,
    depthWithoutDrag,
    dragCorrection: depthWithoutDrag - depth,
    speedOfSound: c,
  };
}

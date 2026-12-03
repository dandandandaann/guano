/**
 * Abismo Calculator v2 - Core Business Logic
 *
 * Same base model as the original Abismo calculator, with two corrections
 * requested by the domain expert:
 *
 * 1. Speed of sound corrected by air temperature:
 *      c = 331.3 + 0.606 * Ta
 *
 * 2. Air-drag correction for pits deeper than 100 m:
 *      Hc = H - (rho * Cd * A * g² / (24 * m)) * [ (c / g) * (sqrt(1 + 2*g*T/c) - 1) ]⁴
 *
 *    where H is the drag-free depth (same closed form as v1, using the
 *    corrected c and this module's g). The drag term is applied only when
 *    H > 100 m. The formula is implemented exactly as provided.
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

/** Drag correction is applied only when the drag-free depth exceeds this, m. */
export const DRAG_DEPTH_THRESHOLD = 100;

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
  /** Release height above ground level, m (>= 0). */
  releaseHeightMeters: number;
  /** Air temperature, °C. */
  airTemperatureCelsius: number;
  rockType: RockType;
  rockShape: RockShape;
}

export interface AbismoV2Result {
  /** Final estimated depth below ground level (Hc, or H when no drag), m. */
  depth: number;
  /** Drag-free depth below ground level (H), m. */
  depthWithoutDrag: number;
  /** Amount subtracted by the drag correction, m (0 when not applied). */
  dragCorrection: number;
  /** Whether the drag correction was applied (H > 100 m). */
  dragApplied: boolean;
  /** Temperature-corrected speed of sound, m/s. */
  speedOfSound: number;
}

/**
 * Speed of sound in air corrected by temperature: c = 331.3 + 0.606 * Ta.
 * @param airTemperatureCelsius - Air temperature in °C
 * @returns Speed of sound in m/s
 */
export function speedOfSoundAt(airTemperatureCelsius: number): number {
  return 331.3 + 0.606 * airTemperatureCelsius;
}

/**
 * Calculates the pit depth with temperature and drag corrections.
 *
 * @throws TypeError if a numeric input is not finite
 * @throws RangeError if time or release height is negative
 */
export function calculatePitDepthV2(input: AbismoV2Input): AbismoV2Result {
  const {
    timeSeconds,
    releaseHeightMeters,
    airTemperatureCelsius,
    rockType,
    rockShape,
  } = input;

  if (!Number.isFinite(timeSeconds)) {
    throw new TypeError('O tempo deve ser um número válido');
  }
  if (!Number.isFinite(releaseHeightMeters)) {
    throw new TypeError('A altura deve ser um número válido');
  }
  if (!Number.isFinite(airTemperatureCelsius)) {
    throw new TypeError('A temperatura deve ser um número válido');
  }
  if (timeSeconds < 0) {
    throw new RangeError('O tempo não pode ser negativo');
  }
  if (releaseHeightMeters < 0) {
    throw new RangeError('A altura não pode ser negativa');
  }

  const g = GRAVITY_V2;
  const c = speedOfSoundAt(airTemperatureCelsius);

  // Fall time of the rock: (c/g) * (sqrt(1 + 2gT/c) - 1)
  const fallTime = (c / g) * (Math.sqrt(1 + (2 * g * timeSeconds) / c) - 1);

  // H = (c² / 2g) * (sqrt(1 + 2gT/c) - 1)² - h  ==  g * fallTime² / 2 - h
  const depthWithoutDrag = (g * fallTime * fallTime) / 2 - releaseHeightMeters;

  const dragApplied = depthWithoutDrag > DRAG_DEPTH_THRESHOLD;
  let dragCorrection = 0;
  if (dragApplied) {
    const cd = DRAG_COEFFICIENTS[rockShape];
    const area = FRONTAL_AREAS[rockType][rockShape];
    dragCorrection =
      ((AIR_DENSITY * cd * area * g * g) / (24 * ROCK_MASS)) *
      Math.pow(fallTime, 4);
  }

  return {
    depth: depthWithoutDrag - dragCorrection,
    depthWithoutDrag,
    dragCorrection,
    dragApplied,
    speedOfSound: c,
  };
}

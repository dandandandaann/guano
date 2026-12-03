import { describe, it, expect } from 'vitest';
import {
  calculatePitDepthV2,
  speedOfSoundAt,
  DRAG_COEFFICIENTS,
  FRONTAL_AREAS,
  type AbismoV2Input,
} from './logic';

// Reference values computed independently (Python) from:
//   c  = 331.3 + 0.606 * Ta
//   tf = (c/g) * (sqrt(1 + 2gT/c) - 1)
//   H  = (c²/2g) * (sqrt(1 + 2gT/c) - 1)² - h
//   Hc = H - (1.2 * Cd * A * g² / 24) * tf⁴   (only when H > 100)
// with g = 9.8322, m = 1.

const base: AbismoV2Input = {
  timeSeconds: 6,
  releaseHeightMeters: 1.5,
  airTemperatureCelsius: 25,
  rockType: 'granite',
  rockShape: 'spherical',
};

describe('Abismo v2 - Logic', () => {
  describe('speedOfSoundAt', () => {
    it('applies c = 331.3 + 0.606 * Ta', () => {
      expect(speedOfSoundAt(10)).toBeCloseTo(337.36, 10);
      expect(speedOfSoundAt(25)).toBeCloseTo(346.45, 10);
      expect(speedOfSoundAt(35)).toBeCloseTo(352.51, 10);
    });
  });

  describe('coefficient tables', () => {
    it('uses the provided Cd per shape', () => {
      expect(DRAG_COEFFICIENTS).toEqual({
        spherical: 0.47,
        rounded: 0.62,
        irregular: 0.85,
        flat: 1.3,
      });
    });

    it('uses the provided frontal areas per rock and shape', () => {
      expect(FRONTAL_AREAS.granite).toEqual({
        spherical: 0.0062,
        rounded: 0.007,
        irregular: 0.0082,
        flat: 0.0115,
      });
      expect(FRONTAL_AREAS.limestone).toEqual({
        spherical: 0.0066,
        rounded: 0.0073,
        irregular: 0.0087,
        flat: 0.0118,
      });
    });
  });

  describe('calculatePitDepthV2', () => {
    it('does not apply drag when H <= 100 m', () => {
      const r = calculatePitDepthV2({
        ...base,
        timeSeconds: 2,
        rockShape: 'irregular',
      });
      expect(r.dragApplied).toBe(false);
      expect(r.dragCorrection).toBe(0);
      expect(r.speedOfSound).toBeCloseTo(346.45, 10);
      expect(r.depthWithoutDrag).toBeCloseTo(17.12164383212068, 8);
      expect(r.depth).toBeCloseTo(17.12164383212068, 8);
    });

    it('applies drag above 100 m (granite, spherical)', () => {
      const r = calculatePitDepthV2(base);
      expect(r.dragApplied).toBe(true);
      expect(r.depthWithoutDrag).toBeCloseTo(150.53754423664807, 8);
      expect(r.dragCorrection).toBeCloseTo(13.47166377895725, 8);
      expect(r.depth).toBeCloseTo(137.0658804576908, 8);
    });

    it('applies drag above 100 m (limestone, flat)', () => {
      const r = calculatePitDepthV2({
        ...base,
        rockType: 'limestone',
        rockShape: 'flat',
      });
      expect(r.dragCorrection).toBeCloseTo(70.91809278284292, 8);
      expect(r.depth).toBeCloseTo(79.61945145380515, 8);
    });

    it('uses the temperature-corrected speed of sound', () => {
      const r = calculatePitDepthV2({
        ...base,
        airTemperatureCelsius: 10,
        rockShape: 'irregular',
      });
      expect(r.speedOfSound).toBeCloseTo(337.36, 10);
      expect(r.depthWithoutDrag).toBeCloseTo(149.9816153904141, 8);
      expect(r.depth).toBeCloseTo(117.99394374741675, 8);
    });

    it('rejects negative time or height', () => {
      expect(() => calculatePitDepthV2({ ...base, timeSeconds: -1 })).toThrow(
        RangeError,
      );
      expect(() =>
        calculatePitDepthV2({ ...base, releaseHeightMeters: -1 }),
      ).toThrow(RangeError);
    });

    it('rejects non-finite inputs', () => {
      expect(() => calculatePitDepthV2({ ...base, timeSeconds: NaN })).toThrow(
        TypeError,
      );
      expect(() =>
        calculatePitDepthV2({ ...base, airTemperatureCelsius: Infinity }),
      ).toThrow(TypeError);
    });
  });
});

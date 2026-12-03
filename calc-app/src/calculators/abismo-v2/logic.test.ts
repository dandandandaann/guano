import { describe, it, expect } from 'vitest';
import {
  calculatePitDepthV2,
  speedOfSoundAt,
  DRAG_COEFFICIENTS,
  FRONTAL_AREAS,
  GRAVITY_V2,
  RELEASE_HEIGHT,
  type AbismoV2Input,
} from './logic';

// Reference values computed independently (Python, bisection) by solving
//   T = (v_t/g) * arccosh(exp(g D / v_t²)) + D / c,   Hc = D - h
// with v_t = sqrt(2 m g / (rho Cd A)), rho = 1.2, m = 1, g = 9.8322, h = 1.5,
// c = 331.3 + 0.606 * Ta. H (drag-free) = (c²/2g)(sqrt(1 + 2gT/c) - 1)² - h.

const base: AbismoV2Input = {
  timeSeconds: 6,
  airTemperatureCelsius: 25,
  rockType: 'granite',
  rockShape: 'spherical',
};

describe('Abismo v2 - Logic', () => {
  it('uses the fixed constants', () => {
    expect(GRAVITY_V2).toBe(9.8322);
    expect(RELEASE_HEIGHT).toBe(1.5);
  });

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
    it('applies a small drag correction to a shallow pit', () => {
      const r = calculatePitDepthV2({ ...base, timeSeconds: 2, rockShape: 'irregular' });
      expect(r.speedOfSound).toBeCloseTo(346.45, 10);
      expect(r.depthWithoutDrag).toBeCloseTo(17.121643832120682, 8);
      expect(r.depth).toBeCloseTo(16.680602685290793, 8);
      expect(r.dragCorrection).toBeCloseTo(0.44104114682988893, 8);
    });

    it('solves granite, spherical at 6 s', () => {
      const r = calculatePitDepthV2(base);
      expect(r.depthWithoutDrag).toBeCloseTo(150.5375442366481, 8);
      expect(r.depth).toBeCloseTo(140.11920677935763, 8);
    });

    it('solves limestone, flat at 6 s', () => {
      const r = calculatePitDepthV2({ ...base, rockType: 'limestone', rockShape: 'flat' });
      expect(r.depth).toBeCloseTo(112.10110861694147, 8);
    });

    it('uses the temperature-corrected speed of sound', () => {
      const r = calculatePitDepthV2({
        ...base,
        airTemperatureCelsius: 10,
        rockShape: 'irregular',
      });
      expect(r.speedOfSound).toBeCloseTo(337.36, 10);
      expect(r.depthWithoutDrag).toBeCloseTo(149.9816153904141, 8);
      expect(r.depth).toBeCloseTo(128.3655502024285, 8);
    });

    it('stays correct for deep pits (limestone, flat at 8.6777 s)', () => {
      const r = calculatePitDepthV2({
        ...base,
        timeSeconds: 8.6777,
        rockType: 'limestone',
        rockShape: 'flat',
      });
      expect(r.depth).toBeCloseTo(189.60027425746205, 8);
    });

    it('always gets deeper as the measured time grows', () => {
      let previous = -Infinity;
      for (let t = 0.5; t <= 30; t += 0.5) {
        const { depth } = calculatePitDepthV2({
          ...base,
          timeSeconds: t,
          rockType: 'limestone',
          rockShape: 'flat',
        });
        expect(depth).toBeGreaterThan(previous);
        previous = depth;
      }
    });

    it('returns about -h for a near-zero time', () => {
      const r = calculatePitDepthV2({
        ...base,
        timeSeconds: 0.001,
        rockType: 'limestone',
        rockShape: 'flat',
      });
      expect(r.depth).toBeCloseTo(-1.499995084039588, 10);
    });

    it('rejects negative or non-finite inputs', () => {
      expect(() => calculatePitDepthV2({ ...base, timeSeconds: -1 })).toThrow(RangeError);
      expect(() => calculatePitDepthV2({ ...base, timeSeconds: NaN })).toThrow(TypeError);
      expect(() =>
        calculatePitDepthV2({ ...base, airTemperatureCelsius: Infinity }),
      ).toThrow(TypeError);
    });
  });
});

import { describe, expect, it } from 'vitest';
import { compareSemver, DEFAULT_ORG_SETTINGS, PULSE_WINDOWS_HOURS } from './index.js';

describe('shared-types', () => {
  it('compares semantic versions accurately', () => {
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('1.0.0', '1.0.1')).toBe(-1);
    expect(compareSemver('1.2.0', '1.1.9')).toBe(1);
    expect(compareSemver('v2.0.0', '1.9.9')).toBe(1);
    expect(compareSemver('bad', '1.0.0')).toBeNull();
  });

  it('sets expected Section 1 defaults for college hostel pilot', () => {
    expect(DEFAULT_ORG_SETTINGS.siteType).toBe('college_hostel');
    expect(DEFAULT_ORG_SETTINGS.currency).toBe('INR');
    expect(DEFAULT_ORG_SETTINGS.timezone).toBe('Asia/Kolkata');
    expect(DEFAULT_ORG_SETTINGS.supportedLocales).toEqual(['en', 'hi']);
    expect(PULSE_WINDOWS_HOURS).toEqual({
      water: 24,
      power: 48,
      hvac: 72,
      drainage: 24,
    });
  });
});

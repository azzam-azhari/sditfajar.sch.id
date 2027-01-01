import { describe, expect, it } from 'vitest';
import {
  calculateDistanceMeters,
  formatDistanceMeters,
  googleMapsLink,
  parseCoordinatePair,
} from './geolocation';

describe('geolocation helpers', () => {
  it('menghitung jarak 0 meter untuk koordinat yang sama', () => {
    expect(calculateDistanceMeters(-6.412345, 106.876543, -6.412345, 106.876543)).toBe(0);
  });

  it('menghitung jarak kira-kira 111 meter untuk selisih 0,001 derajat lintang', () => {
    const dist = calculateDistanceMeters(-6.41, 106.87, -6.411, 106.87);
    expect(dist).toBeGreaterThanOrEqual(105);
    expect(dist).toBeLessThanOrEqual(115);
  });

  it('memformat jarak meter dan kilometer dengan rapi', () => {
    expect(formatDistanceMeters(0)).toBe('0 m');
    expect(formatDistanceMeters(85)).toBe('85 m');
    expect(formatDistanceMeters(1250)).toBe('1,25 km');
    expect(formatDistanceMeters(null)).toBe('-');
  });

  it('mem-parsing koordinat polos dan berbagai format URL Google Maps', () => {
    expect(parseCoordinatePair('-6.412345, 106.876543')).toEqual({
      latitude: -6.412345,
      longitude: 106.876543,
    });
    expect(
      parseCoordinatePair('https://www.google.com/maps/@-6.4123,106.8765,17z')
    ).toEqual({ latitude: -6.4123, longitude: 106.8765 });
    expect(
      parseCoordinatePair('https://maps.google.com/?q=-6.4123,106.8765')
    ).toEqual({ latitude: -6.4123, longitude: 106.8765 });
    expect(
      parseCoordinatePair('https://www.google.com/maps/place/SDIT/!3d-6.4123!4d106.8765')
    ).toEqual({ latitude: -6.4123, longitude: 106.8765 });
    expect(parseCoordinatePair('95, 106.8765')).toBeNull();
    expect(parseCoordinatePair('bukan koordinat')).toBeNull();
  });

  it('membuat tautan Google Maps yang valid', () => {
    expect(googleMapsLink(-6.4123, 106.8765)).toBe(
      'https://www.google.com/maps?q=-6.4123,106.8765'
    );
  });
});

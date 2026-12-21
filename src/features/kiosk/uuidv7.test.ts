import { describe, expect, it } from 'vitest';
import { uuidv7 } from './uuidv7';

const shape = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const bytes = (fill: number): Uint8Array => new Uint8Array(10).fill(fill);

describe('uuidv7', () => {
  it('has the version 7 and variant bits', () => {
    expect(uuidv7(Date.UTC(2027, 0, 1), bytes(0xff))).toMatch(shape);
    expect(uuidv7(Date.UTC(2027, 0, 1), bytes(0))).toMatch(shape);
  });

  it('sorts by time, one millisecond is enough', () => {
    const t = Date.UTC(2027, 0, 1);
    expect(uuidv7(t - 1, bytes(0xff)) < uuidv7(t, bytes(0))).toBe(true);
  });

  it('encodes the timestamp in the first 48 bits', () => {
    const id = uuidv7(0x0123_4567_89ab, bytes(0));
    expect(id.startsWith('01234567-89ab-7')).toBe(true);
  });

  it('rejects random input of the wrong length', () => {
    expect(() => uuidv7(0, new Uint8Array(9))).toThrow(RangeError);
  });
});

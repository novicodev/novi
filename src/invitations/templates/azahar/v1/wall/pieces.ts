/** Size of branches.webp. */
export const ATLAS = [1024, 521] as const;
/**
 * Where each piece is in branches.webp: x, y, width, height and the point it grows from.
 * `h` is a leaf, `b` a bud and `f` a flower in six steps, from closed to open. Then `a` is
 * orange blossom, the branch of one, and `b` jasmine, the branch of the other.
 */
export const PIECES: Record<string, readonly [number, number, number, number, number, number]> = {
  ba: [226, 438, 105, 57, 5.6, 28.6],
  bb: [394, 438, 126, 38, 4.9, 19.2],
  fa0: [82, 438, 68, 69, 33.8, 31.8],
  fa1: [154, 438, 68, 64, 35.8, 30.8],
  fa2: [423, 187, 109, 99, 57.8, 49.8],
  fa3: [151, 187, 146, 136, 74.8, 70.8],
  fa4: [749, 0, 172, 164, 85.8, 85.8],
  fa5: [0, 0, 186, 183, 90.8, 95.8],
  fa6: [384, 0, 182, 178, 92.8, 93.8],
  fb0: [335, 438, 55, 53, 27.0, 25.0],
  fb1: [0, 438, 78, 79, 36.0, 39.0],
  fb2: [301, 187, 118, 114, 60.0, 52.0],
  fb3: [0, 187, 147, 150, 79.0, 75.0],
  fb4: [570, 0, 175, 169, 90.0, 90.0],
  fb5: [190, 0, 190, 182, 94.0, 99.0],
  ha0: [778, 187, 238, 93, 5.6, 42.6],
  ha1: [242, 341, 238, 83, 5.6, 37.6],
  ha2: [0, 341, 238, 93, 5.6, 51.6],
  ha3: [536, 187, 238, 94, 5.6, 51.6],
  hb0: [484, 341, 171, 83, 5.6, 42.0],
  hb1: [659, 341, 170, 83, 5.6, 41.0],
  hb2: [833, 341, 170, 83, 5.6, 43.0],
};

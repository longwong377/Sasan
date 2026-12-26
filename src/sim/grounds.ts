// Where men can stand in each place: half its width and length, things that block the way, and drops.
export interface Ground { x: number; z: number; /** Solid blocks: x0, x1, z0, z1, height. */ blocks?: [number, number, number, number, number][]; /** Beyond the edge there is nothing but water. */ drop?: boolean }
// The parapet has gaps where the years have had it; the forge script draws the same ones.
const parapet: [number, number, number, number, number][] = [];
for (const s of [-1, 1]) for (const [a, b] of s < 0 ? [[-28, -17.2], [-15.6, -3.4], [-1.8, 11.6], [13.4, 28]] : [[-28, -10.8], [-9.2, 3.0], [4.6, 17.4], [19.0, 28]]) parapet.push(s < 0 ? [-4.35, -3.9, a, b, 0.72] : [3.9, 4.35, a, b, 0.72]);
export const GROUNDS: Record<string, Ground> = {
  ctesiphon: { x: 54, z: 54 }, tombs: { x: 54, z: 54, blocks: [[-46, -36, -40.9, -25, 12]] }, lake: { x: 54, z: 52 }, polis: { x: 43, z: 45, blocks: [[-30.5, -17.5, -30.5, -17.5, 6], [22.5, 29.5, -23.5, -16.5, 0.9]] },
  grotto: { x: 17.6, z: 27.6, blocks: [[-17.9, -4.2, -19, -8, 0.5], [3.6, 17.9, -19, -8, 0.5], [-18, -4.1, -28, -20.6, 9], [3.7, 18, -28, -20.6, 9]] },
  yard: { x: 9, z: 9 }, temple: { x: 9, z: 9 }, vault: { x: 9, z: 9 },
  plain: { x: 54, z: 54 }, valley: { x: 54, z: 54 }, shore: { x: 54, z: 54 }, strait: { x: 54, z: 54 }, dara: { x: 54, z: 54 }, desert: { x: 54, z: 54 }, mill: { x: 9, z: 9 }, town: { x: 7.4, z: 20, blocks: [[-7.9, -5.7, 8.2, 11, 1.1], [5.6, 7.9, -12.8, -10.2, 1.1]] }, passage: { x: 5.7, z: 25 }, bridge: { x: 3.9, z: 27, blocks: parapet, drop: true }, garden: { x: 7.9, z: 7.9 },
};
export const groundOf = (id: string | number | Ground | undefined): Ground => (typeof id === 'object' ? id : typeof id === 'number' ? { x: id, z: id } : GROUNDS[id ?? 'yard'] ?? GROUNDS.yard);

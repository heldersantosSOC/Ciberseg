// Gerador pseudo-aleatório determinístico (mulberry32): a mesma seed gera sempre o mesmo caso.
export type Rng = ReturnType<typeof makeRng>;

export function makeRng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(next() * arr.length)];
  const chance = (p: number) => next() < p;
  const shuffle = <T,>(arr: readonly T[]): T[] => {
    const a2 = [...arr];
    for (let i = a2.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [a2[i], a2[j]] = [a2[j], a2[i]];
    }
    return a2;
  };
  const sample = <T,>(arr: readonly T[], n: number): T[] => shuffle(arr).slice(0, n);
  return { next, int, pick, chance, shuffle, sample };
}

export const newSeed = () => Math.floor(Math.random() * 2_000_000_000) + 1;

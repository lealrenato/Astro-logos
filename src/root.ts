export interface RootOptions {
  /** Rejeita raízes cujo resíduo |f(raiz)| seja maior que este valor. */
  maxResidual?: number;
  /** Tolerância temporal da bisseção, em milissegundos. */
  tolMs?: number;
}

export function bisectRoot(
  fn: (t: number) => number,
  a: number,
  b: number,
  fa: number,
  fb: number,
  tolMs = 100,
): number {
  if (fa === 0) return a;
  if (fb === 0) return b;
  if (fa * fb > 0) {
    throw new Error('bisectRoot requer sinais opostos nas extremidades.');
  }
  let left = a;
  let right = b;
  let fLeft = fa;
  // Funciona também com a > b (usado na busca de fronteiras para trás).
  for (let i = 0; i < 100 && Math.abs(right - left) > tolMs; i++) {
    const mid = (left + right) / 2;
    const fMid = fn(mid);
    if (fMid === 0) return mid;
    if ((fLeft < 0 && fMid < 0) || (fLeft > 0 && fMid > 0)) {
      left = mid;
      fLeft = fMid;
    } else {
      right = mid;
    }
  }
  return (left + right) / 2;
}

/**
 * Procura raízes por amostragem + bisseção.
 * Funções com descontinuidade (ex.: longitude normalizada) devem usar maxResidual
 * para descartar raízes falsas que convergem para o salto.
 */
export function findRoots(
  fn: (t: number) => number,
  startMs: number,
  endMs: number,
  stepMs: number,
  options: RootOptions = {},
): number[] {
  if (!(stepMs > 0)) throw new Error('stepMs deve ser positivo.');
  if (endMs < startMs) return [];
  const maxResidual = options.maxResidual ?? Number.POSITIVE_INFINITY;
  const tolMs = options.tolMs ?? 250;
  const zeroEps = 1e-12;

  const times: number[] = [];
  for (let t = startMs; t < endMs; t += stepMs) times.push(t);
  times.push(endMs);

  const values = times.map((t) => fn(t));
  const roots: number[] = [];

  for (let i = 0; i < times.length - 1; i++) {
    const t0 = times[i];
    const t1 = times[i + 1];
    const f0 = values[i];
    const f1 = values[i + 1];

    if (Math.abs(f0) <= zeroEps) {
      roots.push(t0);
    }
    if (f0 * f1 < 0) {
      const root = bisectRoot(fn, t0, t1, f0, f1, tolMs);
      if (Math.abs(fn(root)) <= maxResidual) roots.push(root);
    }
    if (i === times.length - 2 && Math.abs(f1) <= zeroEps) {
      roots.push(t1);
    }
  }

  roots.sort((a, b) => a - b);
  const deduped: number[] = [];
  for (const root of roots) {
    if (deduped.length === 0 || Math.abs(root - deduped[deduped.length - 1]) > 1000) {
      deduped.push(root);
    }
  }
  return deduped;
}

export interface SampledFunction {
  t: number;
  value: number;
}

/** Versão de findRoots que reaproveita amostras já calculadas. */
export function findRootsFromSamples(
  samples: SampledFunction[],
  fn: (t: number) => number,
  options: RootOptions = {},
): number[] {
  const maxResidual = options.maxResidual ?? Number.POSITIVE_INFINITY;
  const tolMs = options.tolMs ?? 250;
  const zeroEps = 1e-12;
  const roots: number[] = [];

  for (let i = 0; i < samples.length - 1; i++) {
    const s0 = samples[i];
    const s1 = samples[i + 1];
    if (Math.abs(s0.value) <= zeroEps) roots.push(s0.t);
    if (s0.value * s1.value < 0) {
      const root = bisectRoot(fn, s0.t, s1.t, s0.value, s1.value, tolMs);
      if (Math.abs(fn(root)) <= maxResidual) roots.push(root);
    }
    if (i === samples.length - 2 && Math.abs(s1.value) <= zeroEps) roots.push(s1.t);
  }

  roots.sort((a, b) => a - b);
  const deduped: number[] = [];
  for (const root of roots) {
    if (deduped.length === 0 || Math.abs(root - deduped[deduped.length - 1]) > 1000) {
      deduped.push(root);
    }
  }
  return deduped;
}

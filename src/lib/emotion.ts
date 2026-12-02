export type Emotion = "Happy" | "Sad" | "Angry" | "Calm" | "Fearful" | "Neutral";
export type Features = { energy: number; zcr: number; centroid: number; pitch: number; pitchVar: number };
export type Result = { features: Features; scores: { emotion: Emotion; score: number }[] };

function frameFeatures(x: Float32Array, sr: number) {
  let e = 0, z = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i] ?? 0;
    e += v * v;
    if (i > 0 && (x[i - 1] ?? 0) * v < 0) z++;
  }
  const rms = Math.sqrt(e / x.length);
  // autocorrelation pitch 70-400 Hz
  let best = 0, lag = 0;
  for (let l = Math.floor(sr / 400); l < Math.floor(sr / 70); l++) {
    let s = 0;
    for (let i = 0; i + l < x.length; i += 2) s += (x[i] ?? 0) * (x[i + l] ?? 0);
    if (s > best) { best = s; lag = l; }
  }
  const pitch = lag && best > e * 0.15 ? sr / lag : 0;
  // crude centroid via first-difference energy ratio
  let d = 0;
  for (let i = 1; i < x.length; i++) { const t = (x[i] ?? 0) - (x[i - 1] ?? 0); d += t * t; }
  const centroid = e > 0 ? (sr / (2 * Math.PI)) * Math.sqrt(d / e) : 0;
  return { rms, zcr: z / x.length, pitch, centroid };
}

export function analyze(samples: Float32Array, sr: number): Result {
  const size = 2048;
  const frames: ReturnType<typeof frameFeatures>[] = [];
  for (let i = 0; i + size < samples.length; i += size) {
    const f = frameFeatures(samples.subarray(i, i + size), sr);
    if (f.rms > 0.01) frames.push(f);
  }
  const avg = (k: keyof (typeof frames)[number]) => frames.reduce((a, f) => a + f[k], 0) / Math.max(frames.length, 1);
  const pitched = frames.filter((f) => f.pitch > 0).map((f) => f.pitch);
  const pitch = pitched.reduce((a, b) => a + b, 0) / Math.max(pitched.length, 1);
  const pitchVar = pitched.length ? Math.sqrt(pitched.reduce((a, p) => a + (p - pitch) ** 2, 0) / pitched.length) : 0;
  const features: Features = { energy: avg("rms"), zcr: avg("zcr"), centroid: avg("centroid"), pitch, pitchVar };
  return { features, scores: score(features) };
}

const clamp = (v: number) => Math.max(0, Math.min(1, v));
export function score(f: Features): Result["scores"] {
  const E = clamp(f.energy / 0.2), P = clamp((f.pitch - 90) / 250), V = clamp(f.pitchVar / 60), B = clamp(f.centroid / 3000);
  const raw: Record<Emotion, number> = {
    Angry: E * 1.2 + B * 0.8 + (1 - V) * 0.3,
    Happy: E * 0.7 + P * 0.8 + V * 0.9,
    Fearful: P * 1.0 + V * 0.6 + (1 - E) * 0.4,
    Sad: (1 - E) * 1.0 + (1 - P) * 0.7 + (1 - V) * 0.6,
    Calm: (1 - E) * 0.8 + (1 - V) * 0.8 + (1 - B) * 0.4,
    Neutral: 1 - Math.abs(E - 0.4) - Math.abs(V - 0.3) * 0.5 + 0.3,
  };
  const ex = Object.entries(raw).map(([k, v]) => [k, Math.exp(v * 3)] as const);
  const sum = ex.reduce((a, [, v]) => a + v, 0);
  return ex.map(([k, v]) => ({ emotion: k as Emotion, score: v / sum })).sort((a, b) => b.score - a.score);
}

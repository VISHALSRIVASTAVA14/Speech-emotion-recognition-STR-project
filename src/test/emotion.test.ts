import { describe, it, expect } from "vitest";
import { score } from "../lib/emotion";
describe("score", () => {
  it("loud bright flat speech reads as Angry", () => {
    expect(score({ energy: 0.25, zcr: 0.1, centroid: 3500, pitch: 200, pitchVar: 5 })[0]?.emotion).toBe("Angry");
  });
  it("quiet low flat speech reads as Sad or Calm", () => {
    expect(["Sad", "Calm"]).toContain(score({ energy: 0.01, zcr: 0.02, centroid: 500, pitch: 95, pitchVar: 3 })[0]?.emotion);
  });
  it("scores sum to 1", () => {
    const s = score({ energy: 0.1, zcr: 0.05, centroid: 1500, pitch: 180, pitchVar: 30 });
    expect(s.reduce((a, b) => a + b.score, 0)).toBeCloseTo(1);
  });
});

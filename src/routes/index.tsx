import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { analyze, type Result } from "../lib/emotion";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vocalis — Speech Emotion Recognition" },
      { name: "description", content: "Detect emotion in the human voice from pitch, energy and tone. Try it live in your browser." },
      { property: "og:title", content: "Vocalis — Speech Emotion Recognition" },
      { property: "og:description", content: "Detect emotion in the human voice. Try it live in your browser." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const EMOJI: Record<string, string> = { Happy: "😊", Sad: "😢", Angry: "😠", Calm: "😌", Fearful: "😨", Neutral: "😐" };

function Index() {
  const [state, setState] = useState<"idle" | "recording" | "working">("idle");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const rec = useRef<MediaRecorder | null>(null);

  async function process(blob: Blob) {
    setState("working");
    try {
      const ctx = new AudioContext();
      const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
      setResult(analyze(buf.getChannelData(0), buf.sampleRate));
      void ctx.close();
    } catch {
      setError("Couldn't read that audio. Try a WAV or MP3 file.");
    }
    setState("idle");
  }

  async function toggle() {
    setError("");
    if (state === "recording") { rec.current?.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => { stream.getTracks().forEach((t) => t.stop()); void process(new Blob(chunks)); };
      r.start(); rec.current = r; setState("recording");
    } catch { setError("Microphone access was blocked. Allow it, or upload a file instead."); }
  }

  const top = result?.scores[0];
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <span className="font-display text-xl font-bold tracking-tight">vocalis<span className="text-primary">.</span></span>
        <nav className="flex gap-6 text-sm text-muted-foreground">
          <a href="#demo" className="hover:text-foreground">Demo</a>
          <a href="#how" className="hover:text-foreground">How it works</a>
          <a href="#emotions" className="hover:text-foreground">Emotions</a>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl gap-12 px-6 pt-16 pb-24 lg:grid-cols-2 lg:items-center">
        <div>
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.3em] text-primary">Speech Emotion Recognition</p>
          <h1 className="font-display text-5xl font-bold leading-[1.05] tracking-tight md:text-7xl">Hear what the voice <em className="text-primary not-italic">feels.</em></h1>
          <p className="mt-6 max-w-md text-lg text-muted-foreground">Vocalis reads pitch, energy and timbre from speech to recognise six core emotions — right in your browser.</p>
          <a href="#demo" className="mt-8 inline-flex rounded-full bg-primary px-6 py-3 font-medium text-primary-foreground shadow-glow">Try it live →</a>
        </div>
        <div className="flex h-64 items-center justify-center gap-1.5" aria-hidden>
          {Array.from({ length: 40 }, (_, i) => (
            <span key={i} className="wave-bar w-1.5 rounded-full bg-primary" style={{ animationDelay: `${(i * 0.07) % 1.2}s`, height: `${20 + Math.abs(Math.sin(i * 0.6)) * 80}%` }} />
          ))}
        </div>
      </section>

      <section id="demo" className="border-y border-border bg-card py-24">
        <div className="mx-auto max-w-4xl px-6">
          <h2 className="font-display text-4xl font-bold">Live demo</h2>
          <p className="mt-2 text-muted-foreground">Record 3–10 seconds of speech or upload an audio clip. Nothing leaves your device.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button onClick={toggle} disabled={state === "working"} className="rounded-full bg-primary px-6 py-3 font-medium text-primary-foreground disabled:opacity-50">
              {state === "recording" ? "■ Stop & analyse" : "● Record voice"}
            </button>
            <label className="cursor-pointer rounded-full border border-border px-6 py-3 font-medium hover:bg-secondary">
              Upload audio
              <input type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void process(f); }} />
            </label>
            {state === "recording" && <span className="self-center font-mono text-sm text-primary animate-pulse">listening…</span>}
            {state === "working" && <span className="self-center font-mono text-sm text-muted-foreground">analysing…</span>}
          </div>
          {error && <p className="mt-4 text-destructive">{error}</p>}
          {result && top && (
            <div className="mt-10 grid gap-8 md:grid-cols-[auto_1fr]">
              <div className="rounded-2xl border border-border bg-background p-8 text-center">
                <div className="text-6xl">{EMOJI[top.emotion]}</div>
                <div className="mt-3 font-display text-3xl font-bold">{top.emotion}</div>
                <div className="font-mono text-sm text-muted-foreground">{Math.round(top.score * 100)}% confidence</div>
              </div>
              <div className="space-y-3">
                {result.scores.map((s) => (
                  <div key={s.emotion} className="grid grid-cols-[6rem_1fr_3rem] items-center gap-3 text-sm">
                    <span>{s.emotion}</span>
                    <div className="h-2 rounded-full bg-secondary"><div className="h-2 rounded-full bg-primary" style={{ width: `${s.score * 100}%` }} /></div>
                    <span className="text-right font-mono text-muted-foreground">{Math.round(s.score * 100)}%</span>
                  </div>
                ))}
                <div className="grid grid-cols-3 gap-3 pt-4 font-mono text-xs text-muted-foreground">
                  <div>Pitch<br /><b className="text-foreground">{result.features.pitch.toFixed(0)} Hz</b></div>
                  <div>Energy<br /><b className="text-foreground">{result.features.energy.toFixed(3)}</b></div>
                  <div>Brightness<br /><b className="text-foreground">{result.features.centroid.toFixed(0)} Hz</b></div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-6 py-24">
        <h2 className="font-display text-4xl font-bold">How it works</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-4">
          {[["01", "Capture", "Speech is recorded or uploaded and decoded into raw samples."], ["02", "Frame", "The signal is split into short frames; silence is removed."], ["03", "Extract", "Pitch, pitch variation, energy, zero-crossing rate and spectral brightness are measured."], ["04", "Classify", "Features are scored against emotion profiles to produce a probability for each class."]].map(([n, t, d]) => (
            <div key={n} className="rounded-2xl border border-border p-6">
              <div className="font-mono text-sm text-primary">{n}</div>
              <h3 className="mt-2 font-display text-xl font-bold">{t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="emotions" className="mx-auto max-w-6xl px-6 pb-24">
        <h2 className="font-display text-4xl font-bold">Six emotions</h2>
        <div className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-6">
          {Object.entries(EMOJI).map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-card p-6 text-center"><div className="text-4xl">{v}</div><div className="mt-2 font-medium">{k}</div></div>
          ))}
        </div>
      </section>

      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">Vocalis · Speech Emotion Recognition System · Results are acoustic estimates, not clinical assessments.</footer>
    </div>
  );
}

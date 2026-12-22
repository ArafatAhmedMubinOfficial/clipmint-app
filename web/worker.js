// Clipmint transcription worker: Whisper running fully in the browser (no API key).
import { pipeline, env } from './vendor/transformers.min.js';
import './packs.js';

const base = new URL('./', self.location.href).href;
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = new URL('./models/', self.location.href).pathname; // path form so the local file check runs
env.useBrowserCache = false;
env.backends.onnx.wasm.wasmPaths = {
  mjs: base + 'ort/ort-wasm-simd-threaded.mjs',
  wasm: base + 'ort/ort-wasm-simd-threaded.wasm',
};
// multi-threaded speech model when the page is cross-origin isolated (desktop app); single thread otherwise
env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1;
// serve packed model weights (stored as text parts) through transformers' fetch
const baseFetch = env.fetch || fetch;
env.fetch = async (url, opts) => {
  const key = await self.Packs.packedKey(String(url));
  if (key) {
    const blob = await self.Packs.loadPacked(key, (p) => self.postMessage({ type: 'load', file: key, progress: p * 100 }));
    return new Response(blob, { status: 200, headers: { 'content-length': String(blob.size), 'content-type': 'application/octet-stream' } });
  }
  return baseFetch(url, opts);
};

let asr = null;

async function load() {
  if (asr) return asr;
  asr = await pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny', {
    device: 'wasm',
    dtype: 'q8',
    progress_callback: (p) => {
      if (p.status === 'progress') self.postMessage({ type: 'load', file: p.file, progress: p.progress });
    },
  });
  return asr;
}

// Split text into words and spread them across the chunk's time span by length.
function toWords(text, start, end) {
  const parts = text.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return [];
  const weights = parts.map((w) => Math.max(2, w.replace(/[^\p{L}\p{N}]/gu, '').length + 1));
  const total = weights.reduce((a, b) => a + b, 0);
  const span = Math.max(0.2, end - start);
  let t = start;
  return parts.map((w, i) => {
    const d = (span * weights[i]) / total;
    const o = { w, s: +t.toFixed(3), e: +(t + d).toFixed(3) };
    t += d;
    return o;
  });
}

self.onmessage = async (ev) => {
  const { type, audio, language } = ev.data;
  if (type !== 'transcribe') return;
  try {
    const model = await load();
    self.postMessage({ type: 'ready' });
    const SR = 16000, WIN = 29 * SR;
    const total = audio.length;
    const segments = [];
    for (let off = 0; off < total; off += WIN) {
      const slice = audio.subarray(off, Math.min(total, off + WIN));
      const t0 = off / SR;
      // skip near-silent windows
      let energy = 0;
      for (let i = 0; i < slice.length; i += 40) energy += slice[i] * slice[i];
      if (energy / (slice.length / 40) < 1e-6) {
        self.postMessage({ type: 'progress', done: Math.min(total, off + WIN) / total });
        continue;
      }
      const opts = { return_timestamps: true, task: 'transcribe' };
      if (language && language !== 'auto') opts.language = language;
      const out = await model(slice, opts);
      const chunks = out.chunks && out.chunks.length ? out.chunks : [{ text: out.text, timestamp: [0, slice.length / SR] }];
      for (const c of chunks) {
        const txt = (c.text || '').trim();
        if (!txt) continue;
        let [s, e] = c.timestamp;
        s = (s ?? 0) + t0;
        e = (e ?? slice.length / SR) + t0;
        if (e <= s) e = s + 0.5;
        segments.push({ s: +s.toFixed(3), e: +e.toFixed(3), text: txt, words: toWords(txt, s, e) });
      }
      self.postMessage({ type: 'progress', done: Math.min(total, off + WIN) / total, segments });
    }
    self.postMessage({ type: 'done', segments });
  } catch (err) {
    self.postMessage({ type: 'error', message: String(err && err.message || err) });
  }
};

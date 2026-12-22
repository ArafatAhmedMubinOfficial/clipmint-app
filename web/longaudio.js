// Clipmint: read the audio of long MP4/MOV files (2+ hour VODs, multi-GB) without loading the whole file into memory.
// Only the index (moov box) and the audio samples are read from disk, a few MB at a time, decoded with WebCodecs
// and downsampled straight into a 16 kHz mono buffer for the speech model.
(() => {
  const SR = 16000;
  const txt = (b, o, n) => String.fromCharCode(...b.subarray(o, o + n));

  async function topBoxes(file) {
    const boxes = [];
    let off = 0;
    while (off + 8 <= file.size && boxes.length < 4096) {
      const h = new Uint8Array(await file.slice(off, off + 16).arrayBuffer());
      const dv = new DataView(h.buffer);
      let size = dv.getUint32(0); const type = txt(h, 4, 4);
      if (size === 1) size = Number(dv.getBigUint64(8));
      else if (size === 0) size = file.size - off;
      if (size < 8 || !/^[\x20-\x7e]{4}$/.test(type)) break;
      boxes.push({ type, off, size });
      off += size;
    }
    return boxes;
  }

  async function isMp4(file) {
    const h = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    return txt(h, 4, 4) === 'ftyp';
  }

  async function decode(file, onProgress = () => {}) {
    if (!window.MP4Box || !window.AudioDecoder) throw new Error('nolong');
    const boxes = await topBoxes(file);
    const moov = boxes.find((b) => b.type === 'moov');
    if (!moov) throw new Error('nolong');
    if (boxes.some((b) => b.type === 'moof')) throw new Error('fragmented');
    const mp4 = MP4Box.createFile();
    let info = null;
    mp4.onReady = (i) => { info = i; };
    mp4.onError = (e) => { throw new Error(String(e)); };
    const ftyp = boxes.find((b) => b.type === 'ftyp');
    if (ftyp) { const ab = await file.slice(ftyp.off, ftyp.off + ftyp.size).arrayBuffer(); ab.fileStart = ftyp.off; mp4.appendBuffer(ab); }
    const mb = await file.slice(moov.off, moov.off + moov.size).arrayBuffer(); mb.fileStart = moov.off; mp4.appendBuffer(mb);
    mp4.flush();
    if (!info) throw new Error('nolong');
    const track = info.audioTracks && info.audioTracks[0];
    if (!track) throw new Error('This video has no audio track.');
    const trak = mp4.getTrackById(track.id);
    const entry = trak.mdia.minf.stbl.stsd.entries[0];
    const samples = trak.samples || [];
    if (!samples.length) throw new Error('fragmented');
    const cfg = { codec: track.codec, sampleRate: track.audio.sample_rate, numberOfChannels: track.audio.channel_count };
    try { const d = entry.esds && entry.esds.esd.descs[0].descs[0].data; if (d) cfg.description = d; } catch {}
    if (track.codec.startsWith('mp4a.40') && !cfg.description) cfg.codec = 'mp4a.40.2';
    const sup = await AudioDecoder.isConfigSupported(cfg).catch(() => ({ supported: false }));
    if (!sup.supported) throw new Error('nolong');

    const ts = trak.mdia.mdhd.timescale;
    const durS = samples.reduce((a, s) => Math.max(a, (s.cts + s.duration) / ts), 0);
    const out = new Float32Array(Math.ceil(durS * SR) + SR);
    let maxIdx = 0, decErr = null;
    const tmp = [];
    const dec = new AudioDecoder({
      output: (ad) => {
        try {
          const n = ad.numberOfFrames, ch = ad.numberOfChannels, sr = ad.sampleRate;
          for (let c = 0; c < ch; c++) {
            if (!tmp[c] || tmp[c].length < n) tmp[c] = new Float32Array(n);
            ad.copyTo(tmp[c], { planeIndex: c, format: 'f32-planar' });
          }
          const t0 = ad.timestamp / 1e6, start = Math.round(t0 * SR), m = Math.max(1, Math.round((t0 + n / sr) * SR) - start), ratio = n / m;
          for (let k = 0; k < m; k++) {
            const a = Math.min(n - 1, Math.floor(k * ratio)), b = Math.min(n, Math.max(a + 1, Math.floor((k + 1) * ratio)));
            let s = 0;
            for (let c = 0; c < ch; c++) { const p = tmp[c]; for (let i = a; i < b; i++) s += p[i]; }
            const idx = start + k;
            if (idx >= 0 && idx < out.length) out[idx] = s / ((b - a) * ch);
          }
          maxIdx = Math.max(maxIdx, start + m);
        } catch (e) { decErr = e; }
        ad.close();
      },
      error: (e) => { decErr = e; },
    });
    dec.configure(cfg);

    // read the audio samples in contiguous runs (they are interleaved with video, so group by file position)
    const MAXRUN = 4 << 20;
    let i = 0, lastUi = 0;
    while (i < samples.length) {
      if (decErr) throw decErr;
      let j = i, end = samples[i].offset + samples[i].size;
      while (j + 1 < samples.length && samples[j + 1].offset >= end && samples[j + 1].offset - end < (1 << 20) && samples[j + 1].offset + samples[j + 1].size - samples[i].offset < MAXRUN) {
        j++; end = samples[j].offset + samples[j].size;
      }
      const base = samples[i].offset;
      const buf = new Uint8Array(await file.slice(base, end).arrayBuffer());
      for (let k = i; k <= j; k++) {
        const s = samples[k];
        dec.decode(new EncodedAudioChunk({ type: 'key', timestamp: Math.round((s.cts / ts) * 1e6), duration: Math.round((s.duration / ts) * 1e6), data: buf.subarray(s.offset - base, s.offset - base + s.size) }));
      }
      i = j + 1;
      while (dec.decodeQueueSize > 200) await new Promise((r) => setTimeout(r, 0));
      const now = performance.now();
      if (now - lastUi > 250) { lastUi = now; onProgress(i / samples.length); await new Promise((r) => setTimeout(r, 0)); }
    }
    await dec.flush();
    dec.close();
    if (decErr) throw decErr;
    onProgress(1);
    return out.subarray(0, Math.min(out.length, Math.max(maxIdx, 1)));
  }

  window.LongAudio = { decode, isMp4 };
})();

/** A spoken answer as a small WAV file (16 kHz, one channel): a format every transcriber reads. */
const RATE = 16_000;
export const MAX_SECONDS = 60;

export async function record(onEnd: (wavBase64: string | undefined) => void) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream), parts: Blob[] = [];
  const limit = setTimeout(() => stop(), MAX_SECONDS * 1000);
  const release = () => { clearTimeout(limit); stream.getTracks().forEach((t) => t.stop()); };
  const stop = () => { if (recorder.state !== "inactive") recorder.stop(); };
  recorder.ondataavailable = (e) => parts.push(e.data);
  recorder.onstop = () => {
    release();
    void toWav(new Blob(parts, { type: recorder.mimeType })).then(onEnd, () => onEnd(undefined));
  };
  recorder.start();
  /** `cancel` stops and forgets, when the page is left. */
  return { stop, cancel: () => { recorder.onstop = release; stop(); } };
}

async function toWav(blob: Blob): Promise<string> {
  const context = new AudioContext();
  const sound = await context.decodeAudioData(await blob.arrayBuffer()).finally(() => void context.close());
  const offline = new OfflineAudioContext(1, Math.ceil(Math.min(sound.duration, MAX_SECONDS) * RATE), RATE);
  const source = offline.createBufferSource();
  source.buffer = sound;
  source.connect(offline.destination);
  source.start();
  const samples = (await offline.startRendering()).getChannelData(0);

  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); view.setUint32(4, 36 + samples.length * 2, true); text(8, "WAVE");
  text(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));

  const bytes = new Uint8Array(view.buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

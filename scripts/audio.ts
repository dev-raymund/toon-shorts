/** Small helpers for 16-bit mono voice clips. */
export type Clip = {samples: Int16Array; sampleRate: number};

/** Cut leading and trailing silence so lines don't feel slow; keeps an 80 ms margin. */
export const trimSilence = ({samples, sampleRate}: Clip): Clip => {
  const threshold = 600;
  const margin = Math.round(sampleRate * 0.08);
  let start = samples.findIndex((v) => Math.abs(v) > threshold);
  if (start < 0) return {samples, sampleRate};
  let end = samples.length - 1;
  while (end > start && Math.abs(samples[end]) <= threshold) end--;
  start = Math.max(0, start - margin);
  end = Math.min(samples.length, end + margin);
  return {samples: samples.slice(start, end), sampleRate};
};

/** 16-bit mono WAV bytes for a clip. */
export const toWav = ({samples, sampleRate}: Clip) => {
  const header = Buffer.alloc(44);
  const dataBytes = samples.length * 2;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataBytes, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataBytes, 40);
  return Buffer.concat([header, Buffer.from(samples.buffer, samples.byteOffset, dataBytes)]);
};

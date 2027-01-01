/** BRO local Push-to-Talk: raw microphone PCM, not Web Speech (which may use cloud).
 * Speech is never continuously recorded or uploaded to a third-party service.
 * Only the user can explicitly start the microphone. */
export const MICROPHONE_LIMIT_MS = 12_000;
export const MICROPHONE_TARGET_RATE = 16_000;

export function pcm16WavBase64(samples: Float32Array, sampleRate: number): string {
  if (!Number.isFinite(sampleRate) || sampleRate < 8000 || sampleRate > 192000) throw new Error("Неверная частота микрофона");
  if (samples.length < 1 || samples.length > sampleRate * 13) throw new Error("Слишком длинная запись");
  const target = MICROPHONE_TARGET_RATE;
  const length = Math.round(samples.length * target / sampleRate);
  const data = new Uint8Array(44 + length * 2);
  const dv = new DataView(data.buffer);
  const ascii = (off: number, val: string) => { for (let i=0;i<val.length;i++) data[off+i]=val.charCodeAt(i); };
  ascii(0,"RIFF"); dv.setUint32(4,36+length*2,true); ascii(8,"WAVE");
  ascii(12,"fmt "); dv.setUint32(16,16,true); dv.setUint16(20,1,true);
  dv.setUint16(22,1,true); dv.setUint32(24,target,true); dv.setUint32(28,target*2,true);
  dv.setUint16(32,2,true); dv.setUint16(34,16,true); ascii(36,"data"); dv.setUint32(40,length*2,true);
  for (let i=0;i<length;i++) {
    const position = i*sampleRate/target;
    const low=Math.min(samples.length-1,Math.floor(position));
    const high=Math.min(samples.length-1,low+1);
    const frac=position-low;
    const x=Math.max(-1,Math.min(1,samples[low]*(1-frac)+samples[high]*frac));
    dv.setInt16(44+i*2, x<0?Math.round(x*32768):Math.round(x*32767), true);
  }
  // Chunked encoding avoids stack overflow or costly intermediate strings for long recordings.
  let binary="";
  for (let i=0;i<data.length;i+=8192) binary+=String.fromCharCode(...data.subarray(i,i+8192));
  return btoa(binary);
}

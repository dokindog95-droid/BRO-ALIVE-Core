import {pcm16WavBase64} from './microphone.ts';

/** Voice activity on the local Web Audio signal; no cloud service and no background launch. */
export interface VadOptions {
  threshold:number; silenceMs:number; minSpeechMs:number; maxSpeechMs:number;
}
export const DEFAULT_VAD:Readonly<VadOptions>={threshold:0.025,silenceMs:750,minSpeechMs:320,maxSpeechMs:10500};
export interface VoiceActivityCapture { stop():Promise<void>; }
export interface VoiceActivityCallbacks {
  onLevel?:(level:number)=>void;
  onVoiceStart?:()=>void;
  onVoiceEnd?:(accepted:boolean)=>void;
  onUtterance:(wavBase64:string)=>Promise<void>|void;
  onError?:(error:Error)=>void;
}
export function rms(samples:Float32Array):number {
  let sum=0;
  for(let i=0;i<samples.length;i++)sum+=samples[i]*samples[i];
  return Math.sqrt(sum/Math.max(samples.length,1));
}

/** Testable state machine; raw audio lives in RAM and is released after each phrase. */
export class VoiceActivityDetector {
  private active=false;
  private utterance:Float32Array[]=[];
  private size=0;
  private silenceSamples=0;
  private speakingSamples=0;
  private preroll:Float32Array[]=[];
  private readonly maxPreroll:number;
  private inFlight=false;
  private generation=0;
  private readonly pending:{parts:Float32Array[];length:number}[]=[];
  private static readonly maxPending=2;
  public readonly rate:number;
  private readonly callbacks:VoiceActivityCallbacks;
  private readonly config:VadOptions;
  constructor(rate:number, callbacks:VoiceActivityCallbacks, config:VadOptions=DEFAULT_VAD) {
    this.rate=rate;this.callbacks=callbacks;this.config=config;
    this.maxPreroll=Math.ceil(rate*0.2);
  }
  get speaking():boolean{return this.active;}
  get busy():boolean{return this.inFlight;}
  ingest(samples:Float32Array):void {
    if(!samples.length)return;
    const loud=rms(samples)>=this.config.threshold;
    if(!this.active){
      this.preroll.push(samples.slice());
      let preSize=this.preroll.reduce((n,a)=>n+a.length,0);
      while(this.preroll.length>1 && preSize>this.maxPreroll){preSize-=this.preroll.shift()!.length;}
      if(!loud)return;
      this.active=true;this.utterance=this.preroll;this.preroll=[];
      this.size=this.utterance.reduce((n,a)=>n+a.length,0);
      this.speakingSamples=samples.length;this.silenceSamples=0;
      this.callbacks.onVoiceStart?.();
    } else {
      this.utterance.push(samples.slice());this.size+=samples.length;
      if(loud){this.speakingSamples+=samples.length;this.silenceSamples=0;}
      else this.silenceSamples+=samples.length;
    }
    if(this.silenceSamples >= this.config.silenceMs*this.rate/1000 || this.size >= this.config.maxSpeechMs*this.rate/1000){
      const enough=this.speakingSamples >= this.config.minSpeechMs*this.rate/1000;
      const parts=this.utterance;const length=this.size;
      this.active=false;this.utterance=[];this.size=0;this.speakingSamples=0;this.silenceSamples=0;
      // Keep older phrases in order; reject the newest when both waiting slots are full.
      const accepted=enough&&this.pending.length<VoiceActivityDetector.maxPending;
      if(accepted)this.pending.push({parts,length});
      this.callbacks.onVoiceEnd?.(accepted);
      if(accepted)this.dispatchNext();
    }
  }
  private dispatchNext():void {
    if(this.inFlight)return;
    const next=this.pending.shift();
    if(!next)return;
    const generation=this.generation;
    this.inFlight=true;
    const done=async()=>{
      try{
        const joined=new Float32Array(next.length);let offset=0;
        for(const part of next.parts){joined.set(part,offset);offset+=part.length;}
        await this.callbacks.onUtterance(pcm16WavBase64(joined,this.rate));
      }catch(e){
        if(generation===this.generation)this.callbacks.onError?.(e instanceof Error?e:new Error(String(e)));
      }finally{
        this.inFlight=false;
        this.dispatchNext();
      }
    };
    void done();
  }
  reset():void {
    this.generation++;this.pending.length=0;
    this.active=false;this.utterance=[];this.preroll=[];this.size=0;this.speakingSamples=0;this.silenceSamples=0;
    // The in-flight callback cannot be revoked here; keep its slot until it settles.
  }
}

export async function startHandsFreeListening(deviceId:string, callbacks:VoiceActivityCallbacks,
   options:VadOptions=DEFAULT_VAD,signal?:AbortSignal):Promise<VoiceActivityCapture>{
  signal?.throwIfAborted();
  if(!navigator.mediaDevices?.getUserMedia)throw new Error('WebView не предоставил микрофон');
  const audio:MediaTrackConstraints={channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true};
  if(deviceId)audio.deviceId={exact:deviceId};
  const stream=await navigator.mediaDevices.getUserMedia({audio});
  let context:AudioContext|null=null;
  let source:MediaStreamAudioSourceNode|null=null;
  let processor:ScriptProcessorNode|null=null;
  let gain:GainNode|null=null;
  let stopped=false;
  let detector:VoiceActivityDetector|null=null;
  const stop=async()=>{
    if(stopped)return;
    stopped=true;signal?.removeEventListener("abort",abort);
    detector?.reset();
    for(const track of stream.getTracks())track.stop();
    if(processor)processor.onaudioprocess=null;
    processor?.disconnect();source?.disconnect();gain?.disconnect();
    callbacks.onLevel?.(0);
    try{await context?.close();}catch{/* already closed */}
  };
  const abort=()=>{void stop();};
  try{
    signal?.throwIfAborted();
    signal?.addEventListener("abort",abort,{once:true});
    context=new AudioContext();
    detector=new VoiceActivityDetector(context.sampleRate,callbacks,options);
    source=context.createMediaStreamSource(stream);
    processor=context.createScriptProcessor(2048,1,1);
    gain=context.createGain();gain.gain.value=0;
    processor.onaudioprocess=e=>{
      if(stopped)return;
      const samples=e.inputBuffer.getChannelData(0);
      callbacks.onLevel?.(Math.min(100,Math.round(rms(samples)*240)));
      detector?.ingest(samples);
    };
    source.connect(processor);processor.connect(gain);gain.connect(context.destination);
    await context.resume();
    signal?.throwIfAborted();
    return {stop};
  }catch(e){
    await stop();
    throw e;
  }
}

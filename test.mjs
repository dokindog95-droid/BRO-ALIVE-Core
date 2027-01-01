import test from 'node:test'
import assert from 'node:assert/strict'
import {VoiceActivityDetector} from './voice-activity.ts'
import {pcm16WavBase64} from './microphone.ts'
const block=v=>new Float32Array(1600).fill(v)
function phrase(d,n=5){
  for(let i=0;i<n;i++)d.ingest(block(.1))
  for(let i=0;i<8;i++)d.ingest(block(0))
}
test('48 kHz to 16 kHz, mono and PCM saturation',()=>{
  const b=Buffer.from(pcm16WavBase64(new Float32Array(48000).fill(2),48000),'base64')
  assert.equal(b.length,32044)
  assert.equal(b.readUInt16LE(22),1)
  assert.equal(b.readUInt32LE(24),16000)
  assert.equal(b.readInt16LE(44),32767)
})
test('reject invalid rate',()=>assert.throws(()=>pcm16WavBase64(block(0),100)))
test('reject short bursts and silence',()=>{
  const calls=[]
  phrase(new VoiceActivityDetector(16000,{onUtterance:x=>calls.push(x)}),2)
  assert.equal(calls.length,0)
})
test('one phrase after silence',()=>{
  const calls=[]
  phrase(new VoiceActivityDetector(16000,{onUtterance:x=>calls.push(x)}))
  assert.equal(calls.length,1)
})
test('reset clears waiting phrases',async()=>{
  let count=0
  const d=new VoiceActivityDetector(16000,{onUtterance:async()=>{count++}})
  phrase(d);phrase(d);d.reset()
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(count,1)
  assert.equal(d.busy,false)
})
test('capture adapter releases microphone and closes context',async()=>{
  let stopped=false,closed=false,processor
  const node=()=>({connect(){},disconnect(){}})
  const {startHandsFreeListening}=await import('./voice-activity.ts')
  const history=[]
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>({getTracks:()=>[{stop(){stopped=true}}]})}})
  globalThis.AudioContext=class{
    sampleRate=16000
    createMediaStreamSource(){return node()}
    createScriptProcessor(){return processor=node()}
    createGain(){return {...node(),gain:{}}}
    async resume(){}
    async close(){closed=true}
  }
  const cap=await startHandsFreeListening('',{onUtterance:x=>history.push(x)})
  phrase({ingest:s=>processor.onaudioprocess({inputBuffer:{getChannelData:()=>s}})})
  await cap.stop()
  assert.equal(history.length,1)
  assert.ok(stopped&&closed)
  assert.equal(processor.onaudioprocess,null)
})

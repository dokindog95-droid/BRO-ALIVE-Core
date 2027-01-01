import http from 'node:http'
import {stripTypeScriptTypes} from 'node:module'
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const run=promisify(execFile)
const {WHISPER_CLI,WHISPER_MODEL}=process.env
const host='127.0.0.1:8765'
const assets=new Map([['/',await readFile('index.html')],['/app.js',await readFile('app.js')]])
for(const name of ['microphone.ts','voice-activity.ts'])
  assets.set('/'+name,stripTypeScriptTypes(await readFile(name,'utf8')))
let busy=false
http.createServer(async(req,res)=>{
  function send(status,body,type='text/plain'){
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
      'Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; media-src blob:; frame-ancestors 'none'; base-uri 'none'",
      'Cross-Origin-Resource-Policy':'same-origin'})
    res.end(body)
  }
  if(req.headers.host!==host)return send(403,'Invalid host')
  if(req.method==='GET' && assets.has(req.url))return send(200,assets.get(req.url),req.url==='/'?'text/html':'text/javascript')
  if(req.url!=='/speech'||req.method!=='POST')return send(404,'Not found')
  if(req.headers.origin!=='http://'+host||req.headers['content-type']!=='audio/wav')return send(403,'Forbidden')
  if(!WHISPER_CLI||!WHISPER_MODEL)return send(503,'Для распознавания настрой WHISPER_CLI и WHISPER_MODEL.')
  if(busy)return send(429,'Распознавание занято')
  let dir
  busy=true
  try{
    const chunks=[]
    let size=0
    for await(const chunk of req){
      size+=chunk.length
      if(size>416044)return send(413,'Too long')
      chunks.push(chunk)
    }
    const wav=Buffer.concat(chunks)
    if(size<46||wav.toString('ascii',0,4)!=='RIFF'||wav.readUInt32LE(24)!==16000||wav.readUInt32LE(40)!==size-44)return send(400,'Invalid WAV')
    dir=await mkdtemp(join(tmpdir(),'bro-'))
    const path=join(dir,'speech.wav')
    await writeFile(path,wav,{mode:0o600})
    const {stdout}=await run(WHISPER_CLI,['-m',WHISPER_MODEL,'-l','ru','-nt','-f',path],{timeout:90000,windowsHide:true})
    send(200,stdout.trim()||'Речь не распознана')
  }catch{send(500,'Ошибка whisper-cli. Проверь пути и модель.')}
  finally{
    if(dir)await rm(dir,{recursive:true,force:true}).catch(()=>console.warn('Temporary audio cleanup failed'))
    busy=false
  }
}).listen(8765,'127.0.0.1',()=>console.log('http://'+host))

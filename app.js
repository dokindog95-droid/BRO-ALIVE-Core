import {startHandsFreeListening} from './voice-activity.ts'
const get=s=>document.querySelector(s)
const button=get('button'),state=get('#state'),result=get('output'),player=get('audio')
const canvas=get('canvas'), ctx=canvas.getContext('2d')
const historyLevels=new Float32Array(75)
let peak=0,timer,started
function draw(){
  const ratio=window.devicePixelRatio || 1
  const w=canvas.clientWidth,h=canvas.clientHeight
  canvas.width=w*ratio
  canvas.height=h*ratio
  ctx.scale(ratio,ratio)
  const step=w/historyLevels.length
  historyLevels.forEach((value,i)=>{
    const height=Math.max(2,Math.sqrt(value/100)*(h-6))
    ctx.fillStyle=value>1?'#ff6637':'#73756c'
    ctx.fillRect(i*step+step*.18,(h-height)/2,step*.64,height)
  })
}
function tick(){
  historyLevels.copyWithin(0,1)
  historyLevels[historyLevels.length-1]=peak
  peak=0
  draw()
  const t=Math.floor((performance.now()-started)/100)
  const pad=n=>String(n).padStart(2,'0')
  get('#clock').innerHTML=pad(Math.floor(t/600))+':'+pad(Math.floor(t/10)%60)+'<span>.'+t%10+'</span>'
}
window.addEventListener('resize',draw)
draw()
let session
function stop(){
  clearInterval(timer)
  document.body.classList.remove('live')
  session?.abort()
  session=null
  button.textContent='Включить микрофон'
  state.textContent='Микрофон выключен'
  if(result.textContent.startsWith('Фраза записана.') || result.textContent==='Распознаю…') result.textContent='Запись готова к прослушиванию.'
  player.hidden=!player.src
  get('a').hidden=!player.src
  player.controls=true
}
window.addEventListener('pagehide',stop)
button.onclick=async()=>{
  if(session)return stop()
  player.pause()
  result.textContent='Скажи фразу и сделай паузу.'
  player.hidden=true
  get('a').hidden=true
  player.controls=false
  session=new AbortController()
  const {signal}=session
  button.textContent='Остановить'
  state.textContent='Запрашиваю доступ…'
  try{
    await startHandsFreeListening('',{
      onLevel:value=>{peak=Math.max(peak,value)},
      onVoiceStart:()=>state.textContent='Слышу речь…',
      onVoiceEnd:ok=>state.textContent=ok?'Слушаю…':'Фраза пропущена',
      onError:e=>result.textContent=e.message,
      async onUtterance(data){
        const wav=new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'audio/wav'})
        if(player.src)URL.revokeObjectURL(player.src)
        player.src=URL.createObjectURL(wav)
        get('a').href=player.src
        result.textContent='Фраза записана. Останови микрофон для прослушивания.'
        if(!get('input').checked)return
        result.textContent='Распознаю…'
        const response=await fetch('/speech',{method:'POST',body:wav,signal})
        const text=await response.text()
        if(!signal.aborted)result.textContent=text
      }
    },undefined,signal)
    if(!signal.aborted){
      state.textContent='Слушаю…'
      document.body.classList.add('live')
      started=performance.now()
      historyLevels.fill(0)
      peak=0
      tick()
      timer=setInterval(tick,80)
    }
  }catch(e){if(!signal.aborted){stop();state.textContent=e.message}}
}

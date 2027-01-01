import {startHandsFreeListening} from './voice-activity.ts'
const get=s=>document.querySelector(s)
const button=get('button'),state=get('#state'),result=get('output'),player=get('audio')
let session
function stop(){
  session?.abort()
  session=null
  button.textContent='Включить микрофон'
  state.textContent='Микрофон выключен'
  player.controls=true
}
window.addEventListener('pagehide',stop)
button.onclick=async()=>{
  if(session)return stop()
  player.pause()
  player.controls=false
  session=new AbortController()
  const {signal}=session
  button.textContent='Остановить'
  state.textContent='Запрашиваю доступ…'
  try{
    await startHandsFreeListening('',{
      onLevel:value=>get('progress').value=value,
      onVoiceStart:()=>state.textContent='Слышу речь…',
      onVoiceEnd:ok=>state.textContent=ok?'Слушаю…':'Фраза пропущена',
      onError:e=>result.textContent=e.message,
      async onUtterance(data){
        const wav=new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'audio/wav'})
        if(player.src)URL.revokeObjectURL(player.src)
        player.src=URL.createObjectURL(wav)
        result.textContent='Фраза записана'
        if(!get('input').checked)return
        result.textContent='Распознаю…'
        const response=await fetch('/speech',{method:'POST',body:wav,signal})
        const text=await response.text()
        if(!signal.aborted)result.textContent=text
      }
    },undefined,signal)
    if(!signal.aborted)state.textContent='Слушаю…'
  }catch(e){if(!signal.aborted){stop();state.textContent=e.message}}
}

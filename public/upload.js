// 사진 업로드 → 고해상도 보정 저장 → AI 조행기 자동 생성 (실패 시 간결한 포토로그)
const LIMIT=1200000,LONG=2400
function photolog(day,count){
  const [y,m,d]=day.split('-').map(Number)
  return {title:m+'월 '+d+'일 출조',body:y+'년 '+m+'월 '+d+'일 출조 기록.\n\n촬영 순서대로 사진 '+count+'장.',cover:0}
}
async function timestamp(file){
  const bytes=await file.slice(0,131072).arrayBuffer()
  const matches=new TextDecoder('latin1').decode(bytes).match(/20\d\d:[01]\d:[0-3]\d [0-2]\d:\d\d:\d\d/g)
  const time=matches?.sort()[0]?.replace(/^(\d+):(\d+):(\d+) /,'$1-$2-$3T')
  return Date.parse(time)||file.lastModified||Date.now()
}
function decode(blob){
  const img=new Image(),src=URL.createObjectURL(blob)
  img.src=src
  return img.decode().then(()=>img,()=>{throw Error('읽을 수 없는 사진이 있어요. JPG 또는 PNG로 선택해 주세요.')}).finally(()=>URL.revokeObjectURL(src))
}
function shrink(img,w,h){
  if(window.Editorial?.resample)return Editorial.resample(img,w,h)
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  const g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'
  g.drawImage(img,0,0,w,h)
  return c
}
// 긴 변 2400px, 품질 .92부터 단계 조정, 그래도 크면 해상도를 조금씩 낮춤. 색 보정 없음
async function prepare(file){
  const img=await decode(file)
  const W=img.naturalWidth,H=img.naturalHeight
  let scale=Math.min(1,LONG/Math.max(W,H))
  do{
    const w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale))
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    const g=c.getContext('2d')
    g.fillStyle='#fff';g.fillRect(0,0,w,h)
    const part=scale===1?img:shrink(img,w,h)
    g.drawImage(part,0,0,w,h)
    if(part!==img)part.width=0
    for(const q of [.92,.89,.86,.83,.8]){
      const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',q))
      if(blob&&blob.size<=LIMIT){c.width=0;return blob}
    }
    c.width=0
    scale*=.86
  }while(Math.max(W,H)*scale>=480)
  throw Error('압축할 수 없는 사진이 있어요.')
}
function cleanScenes(scenes,n){
  if(!Array.isArray(scenes))return null
  const out=scenes.filter(x=>x&&typeof x.text==='string'&&x.text.trim()).map(x=>({text:x.text.trim(),photos:(Array.isArray(x.photos)?x.photos:[]).filter(p=>Number.isInteger(p)&&p>=0&&p<n)}))
  return out.length?out:null
}
$('wait').oncancel=e=>e.preventDefault()
$('add').onclick=()=>$('files').click()
$('files').onchange=async()=>{
  const selected=Array.from($('files').files)
  $('files').value=''
  const n=selected.length
  if(!n)return
  if(n>30)return alert('한 번에 30장까지 선택해 주세요.')
  $('wait').showModal()
  $('progress').value=0
  $('step').textContent='촬영 순서로 정리 중'
  try{
    const files=await Promise.all(selected.map(async file=>({file,time:await timestamp(file)})))
    files.sort((a,b)=>a.time-b.time)
    const date=new Date(files[0].time)
    const day=new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,10)
    const pics=[],blobs=new Map(),pending=new Set()
    let done=0,problem
    for(const {file} of files){
      if(problem)throw problem
      const blob=await prepare(file)
      const key=crypto.randomUUID()
      pics.push(key);blobs.set(key,blob)
      const send=()=>api('photo/'+key,blob)
      const task=send().catch(send).then(()=>{
        $('step').textContent='사진 저장 중　'+(++done)+' / '+n
        $('progress').value=75*done/n
      }).catch(err=>problem=err).finally(()=>pending.delete(task))
      pending.add(task)
      if(pending.size>=3)await Promise.race(pending)
    }
    await Promise.all(pending)
    if(problem)throw problem
    $('step').textContent='AI가 사진을 살펴보고 글을 쓰고 있어요'
    $('progress').value=82
    let draft,auto=true
    try{
      const sheet=await Editorial.sheet(pics,id=>decode(blobs.get(id)))
      draft=await api('compose',{sheet,count:n,day})
      if(!draft?.title||typeof draft.body!=='string'||!draft.body.trim())throw Error('empty')
    }catch{draft=photolog(day,n);auto=false}
    blobs.clear()
    const scenes=auto?cleanScenes(draft.scenes,n):null
    const cover=Number.isInteger(draft.cover)&&pics[draft.cover]?pics[draft.cover]:pics[0]
    const id=crypto.randomUUID()
    $('step').textContent='조행기를 펼치는 중'
    $('progress').value=98
    await api('save/'+id,{day,pics,title:String(draft.title).slice(0,120),body:draft.body.slice(0,12000),cover,auto,...(scenes?{scenes}:{})})
    await load(id)
    if(!auto)alert('AI가 응답하지 않아 사진 기록으로 저장했어요. 수정에서 AI로 다시 쓸 수 있어요.')
  }catch(e){alert(e.message)}
  finally{$('wait').close()}
}

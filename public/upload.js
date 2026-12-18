// Claude Code의 날짜별 문장 선택 방식을 편집한 기본 조행기
function compose(day,count){
  const [year,m,d]=day.split('-').map(Number)
  const seed=[...day].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7)
  const pick=(arr,k)=>arr[(seed+k*13)%arr.length]
  const title=pick(['찌랑 눈싸움한 날','물가 출근 일지','붕어 동네 순찰기'],1)
  const start=pick(['토종붕어 안부 물으러 물가에 다녀왔다.','찌 하나 세워 두고 한참을 마주 보고 앉아 있었다.','낚싯대 챙겨 들고 붕어 동네에 마실을 다녀왔다.'],2)
  return {title,body:year+'년 '+m+'월 '+d+'일, '+start+'\n\n증거는 사진 '+count+'장. 나머지 이야기는 붕어만 안다.',cover:0}
}
async function timestamp(file){
  const bytes=await file.slice(0,131072).arrayBuffer()
  const matches=new TextDecoder('latin1').decode(bytes).match(/20\d\d:[01]\d:[0-3]\d [0-2]\d:\d\d:\d\d/g)
  const time=matches?.sort()[0]?.replace(/^(\d+):(\d+):(\d+) /,'$1-$2-$3T')
  return Date.parse(time)||file.lastModified||Date.now()
}
function canvas(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}
async function prepare(file,ctx,index,cols){
  const img=new Image()
  img.src=URL.createObjectURL(file)
  try{await img.decode()}catch{throw Error('읽을 수 없는 사진이 있어요. JPG 또는 PNG로 선택해 주세요.')}
  finally{URL.revokeObjectURL(img.src)}
  const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight))
  const c=canvas(Math.max(1,Math.round(img.naturalWidth*scale)),Math.max(1,Math.round(img.naturalHeight*scale)))
  const g=c.getContext('2d')
  g.fillStyle='white';g.fillRect(0,0,c.width,c.height)
  g.filter='contrast(104%) saturate(109%)'
  g.drawImage(img,0,0,c.width,c.height)
  const x=index%cols*280,y=Math.floor(index/cols)*280
  const ratio=Math.min(278/c.width,278/c.height)
  const w=c.width*ratio,h=c.height*ratio
  ctx.drawImage(c,x+140-w/2,y+140-h/2,w,h)
  ctx.fillStyle='#000';ctx.fillRect(x,y,46,34)
  ctx.fillStyle='white';ctx.font='bold 26px sans-serif';ctx.fillText(index+1,x+5,y+27)
  for(const quality of [.84,.68,.5,.34]){
    const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',quality))
    if(blob&&blob.size<1200000){c.width=0;return blob}
  }
  throw Error('압축할 수 없는 사진이 있어요.')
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
    const cols=Math.ceil(Math.sqrt(n)),sheet=canvas(cols*280,Math.ceil(n/cols)*280)
    const ctx=sheet.getContext('2d'),pics=[],pending=new Set()
    let done=0,problem
    for(const {file} of files){
      if(problem)throw problem
      const blob=await prepare(file,ctx,pics.length,cols)
      const key=crypto.randomUUID()
      pics.push(key)
      const send=()=>api('photo/'+key,blob)
      const task=send().catch(send).then(()=>{
        $('step').textContent='사진 보정 및 저장 중　'+(++done)+' / '+n
        $('progress').value=80*done/n
      }).catch(err=>problem=err).finally(()=>pending.delete(task))
      pending.add(task)
      if(pending.size>=3)await Promise.race(pending)
    }
    await Promise.all(pending)
    if(problem)throw problem
    $('step').textContent='AI가 표지를 고르고 글을 쓰고 있어요'
    $('progress').value=86
    let draft,auto=true
    try{draft=await api('compose',{sheet:sheet.toDataURL('image/jpeg',.8),count:n,day})}
    catch{draft=compose(day,n);auto=false}
    sheet.width=0
    const id=crypto.randomUUID()
    $('step').textContent='조행기를 펼치는 중'
    $('progress').value=98
    await api('save/'+id,{day,pics,title:draft.title,body:draft.body,cover:pics[draft.cover]||pics[0],auto})
    await load(id)
    if(!auto)alert('AI가 응답하지 않아 날짜와 사진으로 기본 조행기를 저장했어요.')
  }catch(e){alert(e.message)}
  finally{$('wait').close()}
}

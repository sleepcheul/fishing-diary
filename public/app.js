const $=id=>document.getElementById(id)
const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const photo=id=>'/api/photo/'+id
const url=location.origin+'/'
let me,stories=[],current,cover,invite
const key=new URLSearchParams(location.hash.slice(1)).get('join')
if(key){$('code').value=key;history.replaceState(null,'','/')}
function view(name){
  for(const id of ['login','home','read'])$(id).hidden=id!==name
  window.scrollTo(0,0)
}
async function api(path,data){
  const r=await fetch('/api/'+path,data?{method:'POST',body:data instanceof Blob?data:JSON.stringify(data)}:{})
  if(!r.ok){
    if(r.status===401){view('login');$('nav').replaceChildren()}
    throw Error(r.status===401?'초대 코드와 PIN을 확인해 주세요. 이미 사용 중인 이름일 수도 있어요.':'요청에 실패했어요 ('+r.status+'). 다시 시도해 주세요.')
  }
  return r.json()
}
async function load(id){
  const result=await api('list')
  ;({me,stories,invite}=result)
  $('nav').innerHTML='<span>'+escapeText(me.name)+'</span>'+(invite?'<button id="share">친구 초대</button>':'')+'<button id="out">나가기</button>'
  $('out').onclick=async()=>{await api('logout',{});location.replace('/')}
  if(invite)$('share').onclick=()=>{
    $('link').value=url+'#join='+invite
    $('copy').textContent='초대 링크 복사'
    $('invite').showModal()
  }
  const filter=$('filter')
  filter.replaceChildren(new Option('전체 멤버',''),...[...new Set(stories.map(s=>s.author))].map(a=>new Option(a,a)))
  stats()
  refreshHall(result.tournaments)
  cards()
  if(id&&stories.some(s=>s.id===id))read(id)
  else view('home')
}
$('copy').onclick=async()=>{
  $('link').select()
  try{await navigator.clipboard.writeText($('link').value);$('copy').textContent='복사 완료'}catch{alert('선택된 링크를 복사해 주세요.')}
}
$('close').onclick=()=>$('invite').close()
$('enter').onsubmit=async e=>{
  e.preventDefault()
  $('msg').textContent='입장 중…'
  try{
    await api('login',{code:$('code').value.trim(),name:$('nick').value.trim(),pin:$('pin').value})
    $('enter').reset()
    $('msg').textContent=''
    await load()
  }catch(err){$('msg').textContent=err.message}
}
const meta=s=>escapeText(s.author)+'　·　'+s.day.replaceAll('-','. ')+'　·　사진 '+s.pics.length+'장'
function stats(){
  const counts=[stories.length,new Set(stories.map(s=>s.author)).size,stories.reduce((n,s)=>n+s.pics.length,0)]
  const labels=['조행기','기록한 멤버','출조 사진']
  const shapes=['M4 20V5q5-2 8 0 3-2 8 0v15q-4-2-8 0-4-2-8 0M12 5v15','M5 20a7 6 0 0 1 14 0M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0','M3 20V4h18v16ZM3 17l5-5 4 4 4-6 5 7M9 8h.1']
  $('stats').innerHTML=counts.map((n,i)=>'<div><svg width="26" height="26" viewBox="0 0 24 24"><path d="'+shapes[i]+'"/></svg><b>'+String(n).padStart(2,'0')+'</b>'+labels[i]+'</div>').join('')
}
function cards(){
  const list=stories.filter(s=>!$('filter').value||s.author===$('filter').value)
  $('total').textContent=list.length
  $('grid').classList.toggle('featured',list.length>1)
  $('grid').innerHTML=list.map(s=>`<button class="card" data-id="${s.id}"><img loading="lazy" src="${photo(s.cover)}" alt=""><div><span class="meta">${meta(s)}</span><h3>${escapeText(s.title)}</h3></div></button>`).join('')||'<div class="empty">아직 조행기가 없어요.<br>첫 출조 사진을 올려 보세요.</div>'
  document.querySelectorAll('.card').forEach(b=>b.onclick=()=>read(b.dataset.id))
}
$('filter').onchange=cards
const picture=id=>`<a href="${photo(id)}" target="_blank" rel="noopener"><img loading="lazy" src="${photo(id)}" alt="출조 사진"></a>`
function read(id){
  current=stories.find(s=>s.id===id)
  const s=current, mine=me.admin||s.author===me.name
  const pics=s.pics.filter(p=>p!==s.cover)
  const paragraphs=s.body.split(/\n\s*\n/).filter(Boolean)
  const size=Math.ceil(pics.length/Math.max(1,paragraphs.length))
  let html='<button class="soft" id="back">← 모임 기록</button><h1>'+escapeText(s.title)+'</h1><div class="meta">'+meta(s)+'</div>'
  if(s.record)html+='<strong class="fish">토종붕어　'+cm(s)+' cm</strong> '
  if(mine)html+='<button id="addCatch">'+(s.record?'기록 수정':'＋ 최대어 등록')+'</button>'
  html+=picture(s.cover)
  for(let i=0;i<Math.max(1,paragraphs.length);i++){
    html+='<p>'+escapeText(paragraphs[i]||'')+'</p><div class="album">'+pics.slice(i*size,(i+1)*size).map(picture).join('')+'</div>'
  }
  $('read').innerHTML=html+(mine?'<button id="modify">수정</button><button class="soft" id="remove">삭제</button>':'')
  $('back').onclick=()=>load().catch(err=>alert(err.message))
  if(mine){
    $('addCatch').onclick=()=>openCatch(s)
    $('remove').onclick=async()=>{
      if(confirm('이 조행기와 사진을 모두 삭제할까요?')){
        try{await api('delete/'+id,{});await load()}catch(err){alert(err.message)}
      }
    }
    $('modify').onclick=()=>{
      $('date').value=s.day;$('title').value=s.title;$('body').value=s.body
      cover=s.cover
      $('strip').innerHTML=s.pics.map(p=>`<img alt="표지 선택" data-id="${p}" src="${photo(p)}" class="${p===cover?'selected':''}">`).join('')
      $('strip').querySelectorAll('img').forEach(img=>img.onclick=()=>{
        $('strip').querySelector('.selected').classList.remove('selected')
        img.classList.add('selected');cover=img.dataset.id
      })
      $('edit').showModal()
    }
  }
  view('read')
}
$('cancel').onclick=()=>$('edit').close()
$('editor').onsubmit=async e=>{
  e.preventDefault()
  try{
    await api('save/'+current.id,{...current,cover,title:$('title').value,body:$('body').value,day:$('date').value})
    $('edit').close()
    await load(current.id)
  }catch(err){alert(err.message)}
}
if(key){view('login');$('nick').focus()}
else load().catch(err=>{view('login');if(!err.message.includes('PIN'))$('msg').textContent=err.message})

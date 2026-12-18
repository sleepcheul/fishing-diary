const $=id=>document.getElementById(id)
const escapeText=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const photo=id=>'/api/photo/'+id
const url=location.origin+'/'
let me,stories=[],current,cover,invite
// 초대 링크 전체(…/#join=코드)를 붙여넣어도 코드만 꺼낸다
function parseCode(value){
  const text=String(value||'').trim()
  const found=text.match(/[#?&]join=([^&#\s]+)/)
  if(!found)return text
  try{return decodeURIComponent(found[1]).trim()}catch{return found[1].trim()}
}
const key=parseCode(location.hash.includes('join=')?location.hash:'')||null
if(key)history.replaceState(null,'','/')
function setCode(value,fromLink){
  $('code').value=parseCode(value)
  $('joinNote').hidden=!fromLink||!$('code').value
}
const normalizeCode=()=>{
  const v=$('code').value,parsed=parseCode(v)
  if(parsed!==v.trim()){$('code').value=parsed;$('msg').textContent='초대 링크에서 코드만 입력했어요.'}
}
$('code').addEventListener('input',normalizeCode)
$('code').addEventListener('change',normalizeCode)
$('code').addEventListener('input',()=>{if(!$('joinNote').hidden&&$('code').value!==key)$('joinNote').hidden=true})
$('toggleCode').onclick=()=>{
  const show=$('code').type==='password'
  $('code').type=show?'text':'password'
  $('toggleCode').textContent=show?'숨기기':'보기'
  $('toggleCode').setAttribute('aria-pressed',String(show))
}
$('pasteCode').onclick=async()=>{
  try{
    const text=await navigator.clipboard.readText()
    if(!text.trim())throw Error('empty')
    setCode(text,false)
    $('msg').textContent='붙여넣었어요. 이름과 PIN을 입력해 주세요.'
    $('nick').focus()
  }catch{
    $('code').focus()
    $('msg').textContent='입력칸을 길게 누르거나 Ctrl+V로 붙여넣어 주세요.'
  }
}
$('changeCode').onclick=()=>{
  $('code').value='';$('joinNote').hidden=true
  if($('code').type==='password')$('toggleCode').click()
  $('code').focus()
}
function view(name){
  for(const id of ['login','home','read'])$(id).hidden=id!==name
  window.scrollTo(0,0)
}
async function api(path,data,signal){
  const r=await fetch('/api/'+path,data?{method:'POST',body:data instanceof Blob?data:JSON.stringify(data),signal}:{signal})
  if(!r.ok){
    if(r.status===401){view('login');$('nav').replaceChildren()}
    throw Error(r.status===401?'초대 코드와 PIN을 확인해 주세요. 이미 사용 중인 이름일 수도 있어요.':'요청에 실패했어요 ('+r.status+'). 다시 시도해 주세요.')
  }
  return r.json()
}
async function load(id){
  const result=await api('list')
  ;({me,stories,invite}=result)
  $('nav').innerHTML='<span title="'+escapeText(me.name)+'">'+escapeText(me.name)+'</span>'+(invite?'<button id="share">친구 초대</button>':'')+'<button id="out">나가기</button>'
  $('out').onclick=async()=>{await api('logout',{});location.replace('/')}
  if(invite)$('share').onclick=()=>{
    $('link').value=url+'#join='+encodeURIComponent(invite)
    $('copy').textContent='초대 링크 복사'
    $('copyText').textContent='단톡방 초대 문구 복사'
    $('inviteText').value=inviteMessage()
    $('inviteText').hidden=$('inviteTextLabel').hidden=true
    $('shareLink').hidden=!navigator.share
    $('copyMsg').textContent=navigator.share?'':'이 기기는 공유 메뉴를 지원하지 않아요. 초대 문구를 복사해 카카오톡 단톡방에 붙여넣어 주세요.'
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
function selectLink(){
  const input=$('link')
  input.focus();input.select()
  try{input.setSelectionRange(0,input.value.length)}catch{}
}
$('link').onfocus=selectLink
$('copy').onclick=async()=>{
  selectLink()
  let ok=false
  try{await navigator.clipboard.writeText($('link').value);ok=true}
  catch{try{ok=document.execCommand('copy')}catch{}}
  $('copy').textContent=ok?'복사 완료':'초대 링크 복사'
  $('copyMsg').textContent=ok?'복사했어요. 메신저에 붙여넣어 보내 주세요.':'자동 복사가 막혀 있어요. 선택된 링크를 길게 누르거나 Ctrl+C로 복사해 주세요.'
}
// 단톡방 초대 문구: 팀 이름 + 자연스러운 안내 + 이름·PIN 안내 + 마지막 줄에 회원용 초대 링크(기존 invite 값)만
const inviteLine='물가에서 찍은 사진, 여기 모아봐요 🎣\n링크를 누르고 이름과 숫자 PIN 6자리를 정하면 바로 들어올 수 있어요. 다음에도 같은 이름과 PIN으로 들어오면 돼요.'
function inviteMessage(){return '[수어지교 대물팀 조행기]\n'+inviteLine+'\n'+$('link').value}
function selectInviteText(){
  const box=$('inviteText')
  box.hidden=$('inviteTextLabel').hidden=false
  box.focus();box.select()
  try{box.setSelectionRange(0,box.value.length)}catch{}
}
$('copyText').onclick=async()=>{
  $('inviteText').value=inviteMessage()
  let ok=false
  try{await navigator.clipboard.writeText($('inviteText').value);ok=true}
  catch{selectInviteText();try{ok=document.execCommand('copy')}catch{}}
  $('copyText').textContent=ok?'문구 복사 완료':'단톡방 초대 문구 복사'
  $('copyMsg').textContent=ok?'복사했어요. 카카오톡 단톡방에 붙여넣어 보내 주세요.':'자동 복사가 막혀 있어요. 선택된 문구를 길게 누르거나 Ctrl+C로 복사해 주세요.'
}
$('shareLink').onclick=async()=>{
  $('copyMsg').textContent='공유 메뉴에서 카카오톡을 고른 뒤 단톡방을 선택해 주세요.'
  try{await navigator.share({title:'수어지교 대물팀 조행기',text:'[수어지교 대물팀 조행기]\n'+inviteLine,url:$('link').value})}
  catch(err){if(err?.name!=='AbortError')$('copyText').click()}
}
$('close').onclick=()=>$('invite').close()
$('enter').onsubmit=async e=>{
  e.preventDefault()
  const code=parseCode($('code').value)
  if(!code){$('msg').textContent='초대 코드를 입력해 주세요.';$('code').focus();return}
  $('msg').textContent='입장 중…'
  $('enterBtn').disabled=true
  try{
    await api('login',{code,name:$('nick').value.trim(),pin:$('pin').value})
    $('enter').reset()
    $('joinNote').hidden=true
    $('msg').textContent=''
    await load()
  }catch(err){$('msg').textContent=err.message}
  finally{$('enterBtn').disabled=false}
}
const meta=s=>escapeText(s.author)+'　·　'+s.day.replaceAll('-','. ')+'　·　사진 '+s.pics.length+'장'
const longDay=day=>{const [y,m,d]=day.split('-').map(Number);return y+'년 '+m+'월 '+d+'일'}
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

// 사진 크게 보기: 조행기의 모든 사진을 촬영 순서대로
let gallery=[],at=0
// 확대보기 로딩 실패: 한 번 자동 재요청 후 안내, 사진을 누르면 다시 시도
const fresh=id=>photo(id)+'?retry='+Date.now()
$('viewerImg').onload=()=>{$('viewerMsg').hidden=true;$('viewerImg').classList.remove('broken')}
$('viewerImg').onerror=()=>{
  const img=$('viewerImg')
  if(img.dataset.pic!==gallery[at])return
  if(!img.dataset.retried){img.dataset.retried='1';img.src=fresh(gallery[at]);return}
  img.classList.add('broken')
  $('viewerMsg').textContent='사진을 불러오지 못했어요. 연결을 확인한 뒤 사진 자리를 눌러 다시 시도해 주세요.'
  $('viewerMsg').hidden=false
}
$('viewerImg').onclick=()=>{
  const img=$('viewerImg')
  if(!img.classList.contains('broken'))return
  img.classList.remove('broken')
  $('viewerMsg').textContent='다시 불러오는 중…'
  img.src=fresh(gallery[at])
}
function show(i){
  if(!gallery.length)return
  at=(i+gallery.length)%gallery.length
  $('viewerMsg').hidden=true
  $('viewerImg').classList.remove('broken')
  $('viewerImg').dataset.pic=gallery[at]
  delete $('viewerImg').dataset.retried
  $('viewerImg').src=photo(gallery[at])
  $('viewerImg').alt='출조 사진 '+(at+1)+' / '+gallery.length
  $('viewerCount').textContent=(at+1)+' / '+gallery.length
  $('prevPic').hidden=$('nextPic').hidden=gallery.length<2
  for(const n of [at+1,at-1])if(gallery.length>1)new Image().src=photo(gallery[(n+gallery.length)%gallery.length])
}
function openViewer(i){show(i);$('viewer').showModal();$('closeViewer').focus()}
$('prevPic').onclick=()=>show(at-1)
$('nextPic').onclick=()=>show(at+1)
$('closeViewer').onclick=()=>$('viewer').close()
$('viewer').onkeydown=e=>{
  if(e.key==='ArrowLeft'){e.preventDefault();show(at-1)}
  else if(e.key==='ArrowRight'){e.preventDefault();show(at+1)}
}
$('viewer').onclick=e=>{if(e.target===$('viewer')||e.target.tagName==='FIGURE')$('viewer').close()}
let touch
$('viewer').addEventListener('touchstart',e=>{touch=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null},{passive:true})
$('viewer').addEventListener('touchend',e=>{
  if(!touch)return
  const dx=e.changedTouches[0].clientX-touch.x,dy=e.changedTouches[0].clientY-touch.y
  touch=null
  if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy))show(at+(dx<0?1:-1))
  else if(dy>110&&Math.abs(dy)>Math.abs(dx)*1.5)$('viewer').close()
})

function read(id){
  current=stories.find(s=>s.id===id)
  const s=current, mine=me.admin||s.author===me.name
  gallery=s.pics.slice()
  const shot=(p,lead)=>{
    const n=s.pics.indexOf(p)+1
    return `<button type="button" class="shot" data-pic="${p}" aria-label="사진 ${n} / ${s.pics.length} 크게 보기"><img ${lead?'':'loading="lazy" '}src="${photo(p)}" alt="출조 사진 ${n}"></button>`
  }
  const pics=s.pics.filter(p=>p!==s.cover)
  const paragraphs=s.body.split(/\n\s*\n/).filter(t=>t.trim())
  const size=Math.ceil(pics.length/Math.max(1,paragraphs.length))
  let html='<article class="essay"><button class="soft" id="back">← 모임 기록</button><div class="essayHead">'
  html+='<small>FIELD JOURNAL　/　토종붕어 조행</small><h1>'+escapeText(s.title)+'</h1>'
  html+='<div class="byline"><span class="by">글·사진 <b>'+escapeText(s.author)+'</b></span><time datetime="'+s.day+'">'+longDay(s.day)+'</time><span>사진 '+s.pics.length+'장</span></div>'
  if(s.record)html+='<div class="catch"><span>토종붕어 실측</span><strong class="fish">'+cm(s)+'<em>cm</em></strong><div class="ruler"></div></div>'
  if(mine)html+='<button id="addCatch" class="soft">'+(s.record?'기록 수정':'＋ 최대어 등록')+'</button>'
  html+='</div><figure class="lead">'+shot(s.cover,true)+'</figure>'
  for(let i=0;i<Math.max(1,paragraphs.length);i++){
    const group=pics.slice(i*size,(i+1)*size)
    if(paragraphs[i])html+='<p'+(i===0?' class="lede"':'')+'>'+escapeText(paragraphs[i])+'</p>'
    if(group.length)html+='<div class="album'+(group.length===1?' solo':'')+'">'+group.map(p=>shot(p)).join('')+'</div>'
  }
  html+='<div class="essayEnd"><span>'+escapeText(s.author)+'　·　'+longDay(s.day)+'</span>'+(mine?'<span class="tools"><button id="modify">수정</button><button class="soft" id="remove">삭제</button></span>':'')+'</div></article>'
  $('read').innerHTML=html
  $('read').querySelectorAll('.shot').forEach(b=>{
    const img=b.querySelector('img'),n=s.pics.indexOf(b.dataset.pic)+1,label=b.getAttribute('aria-label')
    const fail=()=>{
      b.classList.add('failed');b.removeAttribute('aria-busy')
      b.dataset.retry='사진을 불러오지 못했어요 · 눌러서 다시 시도'
      b.setAttribute('aria-label','사진 '+n+' 불러오기 실패, 눌러서 다시 시도')
    }
    img.onerror=fail
    img.onload=()=>{b.classList.remove('failed');b.removeAttribute('aria-busy');b.setAttribute('aria-label',label)}
    if(img.complete&&img.getAttribute('src')&&!img.naturalWidth)fail()
    b.onclick=()=>{
      if(b.classList.contains('failed')){
        b.classList.remove('failed');b.setAttribute('aria-busy','true')
        b.dataset.retry='다시 불러오는 중…'
        img.loading='eager'
        img.src=fresh(b.dataset.pic)
        return
      }
      openViewer(n-1)
    }
  })
  $('back').onclick=()=>load().catch(err=>alert(err.message))
  if(mine){
    $('addCatch').onclick=()=>openCatch(s)
    $('remove').onclick=async()=>{
      if(confirm('이 조행기와 사진을 모두 삭제할까요?')){
        try{await api('delete/'+id,{});await load()}catch(err){alert(err.message)}
      }
    }
    $('modify').onclick=()=>{
      stopRewrite()
      original=null;$('undoRewrite').hidden=true
      $('rewriteMsg').textContent=rewriteHint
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
// AI로 다시 쓰기: 명시적 클릭 때만, 이 글에 저장된 사진을 순서대로 불러와 번호 붙인 contact sheet로 compose 요청.
// 제목·본문 초안만 폼에 넣고 표지·기록·저장본은 그대로. 저장을 눌러야 반영.
const rewriteHint='이 글의 사진을 다시 보고 제목과 본문 초안을 새로 써요. 저장을 눌러야 반영돼요.'
let rewriteRun=0,rewriteAbort=null,original=null,saving=false
function rewriteBusy(on){
  $('rewrite').textContent=on?'다시 쓰기 중단':'AI로 다시 쓰기'
  $('title').readOnly=$('body').readOnly=on
  $('saveEdit').disabled=on
  $('edit').classList.toggle('rewriting',on)
}
function stopRewrite(message){
  rewriteRun++
  if(rewriteAbort){rewriteAbort.abort();rewriteAbort=null}
  rewriteBusy(false)
  if(message)$('rewriteMsg').textContent=message
}
function loadPhoto(id,signal){
  return new Promise((resolve,reject)=>{
    if(signal.aborted)return reject(new DOMException('aborted','AbortError'))
    const img=new Image()
    const done=()=>{signal.removeEventListener('abort',quit)}
    const quit=()=>{done();img.src='';reject(new DOMException('aborted','AbortError'))}
    signal.addEventListener('abort',quit)
    img.onload=()=>{done();resolve(img)}
    img.onerror=()=>{done();reject(Error('load'))}
    img.src=id
  })
}
async function rewrite(){
  if(rewriteAbort)return stopRewrite('다시 쓰기를 중단했어요. 기존 글은 그대로예요.')
  const story=current,run=++rewriteRun,ctrl=new AbortController()
  rewriteAbort=ctrl
  const live=()=>run===rewriteRun&&!ctrl.signal.aborted&&current===story&&$('edit').open
  const pics=story.pics.slice(),n=pics.length
  const day=/^\d{4}-\d\d-\d\d$/.test($('date').value)?$('date').value:story.day
  rewriteBusy(true)
  const cols=Math.ceil(Math.sqrt(n)),tile=280
  const sheet=document.createElement('canvas')
  sheet.width=cols*tile;sheet.height=Math.ceil(n/cols)*tile
  const ctx=sheet.getContext('2d')
  ctx.fillStyle='white';ctx.fillRect(0,0,sheet.width,sheet.height)
  try{
    for(let i=0;i<n;i++){
      $('rewriteMsg').textContent='사진 불러오는 중　'+(i+1)+' / '+n
      let img
      try{img=await loadPhoto(photo(pics[i]),ctrl.signal)}
      catch(err){
        if(err.name==='AbortError')throw err
        try{img=await loadPhoto(fresh(pics[i]),ctrl.signal)}
        catch(again){if(again.name==='AbortError')throw again;throw Error(i+1+'번째 사진을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.')}
      }
      if(!live())throw new DOMException('stale','AbortError')
      const x=i%cols*tile,y=Math.floor(i/cols)*tile
      const ratio=Math.min((tile-2)/img.naturalWidth,(tile-2)/img.naturalHeight)
      const w=img.naturalWidth*ratio,h=img.naturalHeight*ratio
      ctx.drawImage(img,x+tile/2-w/2,y+tile/2-h/2,w,h)
      ctx.fillStyle='#000';ctx.fillRect(x,y,46,34)
      ctx.fillStyle='white';ctx.font='bold 26px sans-serif';ctx.fillText(i+1,x+5,y+27)
    }
    let data
    for(const q of [.8,.65,.5,.35]){data=sheet.toDataURL('image/jpeg',q);if(data.length<2900000)break}
    sheet.width=0
    if(data.length>=2900000)throw Error('사진이 너무 커서 AI에 보낼 수 없어요.')
    $('rewriteMsg').textContent='AI가 제목과 본문을 다시 쓰고 있어요… (중단하려면 버튼을 다시 누르세요)'
    const draft=await api('compose',{sheet:data,count:n,day},ctrl.signal)
    if(!live())throw new DOMException('stale','AbortError')
    if(!draft?.title||typeof draft.body!=='string'||!draft.body.trim())throw Error('AI 응답이 비어 있어요.')
    if(!original)original={title:$('title').value,body:$('body').value}
    $('title').value=String(draft.title).slice(0,120)
    $('body').value=draft.body.slice(0,12000)
    $('undoRewrite').hidden=false
    rewriteAbort=null;rewriteBusy(false)
    $('rewriteMsg').textContent='새 초안을 넣었어요. 확인 후 저장을 눌러야 반영돼요. 표지와 기록은 그대로예요.'
  }catch(err){
    sheet.width=0
    if(run!==rewriteRun)return
    rewriteAbort=null;rewriteBusy(false)
    if(err.name==='AbortError')return
    $('rewriteMsg').textContent=(err.message.startsWith('요청에 실패')?'AI가 응답하지 않았어요. 잠시 후 다시 시도해 주세요.':err.message)+' 기존 글은 그대로예요.'
  }
}
$('rewrite').onclick=rewrite
$('undoRewrite').onclick=()=>{
  if(!original)return
  stopRewrite()
  $('title').value=original.title;$('body').value=original.body
  original=null;$('undoRewrite').hidden=true
  $('rewriteMsg').textContent='원래 글로 되돌렸어요.'
}
$('edit').addEventListener('close',()=>{if(rewriteAbort)stopRewrite(rewriteHint)})
$('cancel').onclick=()=>$('edit').close()
$('editor').onsubmit=async e=>{
  e.preventDefault()
  if(rewriteAbort||saving)return
  saving=true;$('saveEdit').disabled=true
  try{
    await api('save/'+current.id,{...current,cover,title:$('title').value,body:$('body').value,day:$('date').value})
    original=null
    $('edit').close()
    await load(current.id)
  }catch(err){alert(err.message)}
  finally{saving=false;$('saveEdit').disabled=!!rewriteAbort}
}
if(key){
  setCode(key,true)
  view('login')
  $('nick').focus()
}
else load().catch(err=>{view('login');$('noInvite').hidden=false;if(!err.message.includes('PIN'))$('msg').textContent=err.message})

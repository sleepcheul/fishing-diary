const cm=s=>(s.record.mm/10).toFixed(1)
function standings(list,year=''){
  const best=new Map()
  for(const s of list){
    if(!s.record||!s.day.startsWith(year))continue
    const prev=best.get(s.author)
    if(!prev||prev.record.mm<s.record.mm)best.set(s.author,s)
  }
  const sorted=[...best.values()].sort((a,b)=>b.record.mm-a.record.mm)
  let rank=0
  return sorted.map((s,i)=>{
    if(sorted[i-1]?.record.mm!==s.record.mm)rank=i+1
    return {s,rank,tied:sorted[i+1]?.record.mm===s.record.mm||rank!==i+1}
  })
}

function refreshHall(events){
  const years=[...new Set(stories.filter(s=>s.record).map(s=>s.day.slice(0,4)))].sort().reverse()
  const oldYear=$('season').value
  $('season').replaceChildren(new Option('전체 기간',''),...years.map(y=>new Option(y+'년',y)))
  if(years.includes(oldYear))$('season').value=oldYear
  $('season').onchange=drawHall
  $('register').onclick=()=>openCatch()
  drawHall()
  drawEvents(events)
}
function drawHall(){
  const rows=standings(stories,$('season').value)
  const mine=rows.find(({s})=>s.author===me.name)
  $('personal').textContent=mine?'내 최고 기록　'+cm(mine.s)+' cm　·　'+mine.rank+'위':'회원별 최고 기록 한 마리 기준'
  $('leaders').innerHTML=rows.map(({s,rank,tied})=>`
    <button class="leader ${rank===1?'champ':''}" data-story="${s.id}">
      <img loading="lazy" alt="토종붕어 기록 사진" src="${photo(s.record.photo)}">
      <span class="rank">${tied?'공동 ':''}${rank}위</span>
      <span class="angler">${escapeText(s.author)}<time>${s.day.replaceAll('-','. ')}</time></span>
      <span class="size">${cm(s)} <em>cm</em></span>
      <span class="measure" style="width:${100*s.record.mm/rows[0].s.record.mm}%"></span>
    </button>`).join('')||'<div class="vacant"><div class="ruler"></div>첫 최대어의 주인공을 기다립니다.<br>조행기에서 토종붕어 사진과 실측 길이를 등록하세요.</div>'
  $('leaders').querySelectorAll('button').forEach(b=>b.onclick=()=>read(b.dataset.story))
}
function openCatch(story){
  const options=story?[story]:stories.filter(s=>s.author===me.name)
  if(!options.length){
    if(confirm('먼저 출조 사진으로 조행기를 만들어 주세요. 사진을 고를까요?'))$('add').click()
    return
  }
  const trip=$('trip')
  trip.replaceChildren(...options.map(s=>new Option(s.day+' · '+s.title+(s.record?' ('+cm(s)+' cm)':''),s.id)))
  const selected=()=>options.find(s=>s.id===trip.value)
  trip.onchange=()=>{
    const s=selected()
    $('lengthCm').value=s.record?cm(s):''
    $('eraseCatch').hidden=!s.record
    $('proof').innerHTML=s.pics.map((p,i)=>`<label><input type="radio" name="proofPic" value="${p}" ${p===(s.record?.photo||s.cover)?'checked':''}><img alt="기록 사진 ${i+1}" src="${photo(p)}"></label>`).join('')
  }
  trip.onchange()
  const commit=async record=>{
    const id=trip.value
    $('saveCatch').disabled=$('eraseCatch').disabled=true
    try{
      await api('record/'+id,{record})
      $('catchDialog').close()
      $('season').value=''
      await load(story?id:null)
      if(!story)$('hall').scrollIntoView()
    }catch(e){alert(e.message)}
    finally{$('saveCatch').disabled=$('eraseCatch').disabled=false}
  }
  $('catchForm').onsubmit=e=>{
    e.preventDefault()
    commit({mm:Math.round($('lengthCm').valueAsNumber*10),photo:new FormData(e.target).get('proofPic')})
  }
  $('eraseCatch').onclick=()=>{if(confirm('조행기와 사진을 남기고 최대어 기록만 삭제할까요?'))commit(null)}
  $('cancelCatch').onclick=()=>$('catchDialog').close()
  $('catchDialog').showModal()
}

const cup=`<svg class="cup" viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round">
<path d="M29 18H15q0 28 22 30m34-30h14q0 28-22 30M28 12h44q-1 43-22 48Q29 55 28 12Zm19 48q0 13-8 17h22q-8-4-8-17M32 84h36M10 51q6 27 29 36M90 51Q84 78 61 87"/>
<path fill="currentColor" stroke="none" d="m50 23 3.4 7 7.6 1-5.5 5.5 1.3 7.5L50 40.5 43.2 44l1.3-7.5L39 31l7.6-1zM12 64 2 56q2 12 14 14L17 55Zm8 12L6 72q7 10 19 9L22 65Zm68-12 10-8q-2 12-14 14L83 55Zm-8 12 14-4q-7 10-19 9l3-16Z"/></svg>`
function drawEvents(events){
  const upcoming=events.filter(t=>!t.finished)
  const past=events.filter(t=>t.finished)
  const card=t=>{
    const details=[t.year?t.year+'년':'',escapeText(t.place)].filter(Boolean).join(' · ')
    return `<article class="${t.finished?'past':'next'}">
      <div class="edition">제${t.edition}회　${t.finished?'우승':'개최 예정'}</div>
      ${t.finished?cup:''}
      <strong>${t.finished?escapeText(t.winner||'우승자 미등록'):escapeText((t.year?t.year+'년 ':'')+'붕신대회')}</strong>
      ${t.mm?'<b>'+(t.mm/10).toFixed(1)+' cm</b>':''}
      <div class="detail">${t.finished?details:escapeText(t.place||'장소 미정')}</div>
      ${me.admin?'<button class="soft" data-edition="'+t.edition+'">'+(t.finished&&!t.winner?'우승자 등록':'대회 수정')+'</button>':''}
    </article>`
  }
  $('events').innerHTML=upcoming.map(card).join('')+'<h3>역대 우승자</h3><div class="pastGrid">'+past.map(card).join('')+'</div>'
  $('nextEvent').hidden=!me.admin||upcoming.length>0
  if(!me.admin)return
  $('events').querySelectorAll('button').forEach(b=>b.onclick=()=>editEvent(events.find(t=>t.edition===Number(b.dataset.edition))))
  $('nextEvent').onclick=()=>editEvent({edition:(events[0]?.edition||0)+1,year:events[0]?.year?events[0].year+1:null})
}
function editEvent(t){
  $('editionTitle').textContent='제'+t.edition+'회 대회'
  $('eventStatus').value=t.finished?'done':'planned'
  $('eventStatus').onchange=()=>$('results').hidden=$('eventStatus').value==='planned'
  $('eventStatus').onchange()
  $('eventYear').value=t.year||''
  $('eventPlace').value=t.place||''
  $('winner').value=t.winner||''
  $('winningCm').value=t.mm?t.mm/10:''
  $('eventCancel').onclick=()=>$('tournamentDialog').close()
  $('tournamentForm').onsubmit=async e=>{
    e.preventDefault()
    const finished=$('eventStatus').value==='done'
    if(!finished&&(t.winner||t.mm)&&!confirm('예정으로 변경하면 우승자와 기록이 지워집니다. 계속할까요?'))return
    const data={edition:t.edition,finished,year:$('eventYear').valueAsNumber||null,place:$('eventPlace').value.trim(),
      winner:finished?$('winner').value.trim():'',mm:finished?Math.round($('winningCm').valueAsNumber*10)||null:null}
    try{
      await api('tournament',data)
      $('tournamentDialog').close()
      await load()
      $('contest').scrollIntoView()
    }catch(err){alert(err.message)}
  }
  $('tournamentDialog').showModal()
}

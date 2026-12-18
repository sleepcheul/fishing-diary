// 조행기 본문 편집 레이아웃 + AI용 콘택트시트. window.Editorial
(()=>{
const norm=t=>String(t??'').replace(/\s+/g,' ').trim()
const split=body=>String(body||'').split(/\n\s*\n/).map(t=>t.trim()).filter(Boolean)

// 비표지 사진을 문단에 배정: 시간순 유지, 사진마다 정확히 1회
function assign(s,paras,rest){
  const P=Math.max(1,paras.length),m=rest.length
  const sc=s.scenes
  let map=null
  if(Array.isArray(sc)&&paras.length&&sc.length===paras.length&&sc.every((x,k)=>x&&norm(x.text)===norm(paras[k]))){
    map=new Map()
    sc.forEach((x,k)=>(Array.isArray(x.photos)?x.photos:[]).forEach(p=>{if(Number.isInteger(p)&&!map.has(p))map.set(p,k)}))
  }
  const slot=rest.map(r=>map&&map.has(r.i)?map.get(r.i):null)
  if(slot.every(v=>v===null))for(let j=0;j<m;j++)slot[j]=Math.floor(j*P/m)
  let last=0
  for(let j=0;j<m;j++)last=slot[j]=Math.max(last,slot[j]??last)
  const groups=Array.from({length:P},()=>[])
  rest.forEach((r,j)=>groups[slot[j]].push(r.id))
  return groups
}

// 한 문단에 딸린 사진 묶음: 주사진 + 균형 잡힌 보조사진(짝)
function block(ids,shot){
  if(!ids.length)return ''
  let h='',k=0
  if(ids.length!==2){h+='<figure class="ed-main">'+shot(ids[0])+'</figure>';k=1}
  for(;k<ids.length;k+=2){
    const two=ids.slice(k,k+2)
    h+=two.length===2?'<div class="ed-pair">'+shot(two[0])+shot(two[1])+'</div>':'<figure class="ed-aside">'+shot(two[0])+'</figure>'
  }
  return '<div class="ed-set">'+h+'</div>'
}

function render(s,shot,escapeText){
  const pics=Array.isArray(s.pics)?s.pics:[]
  const cover=pics.includes(s.cover)?s.cover:pics[0]
  const seen=new Set([cover]),rest=[]
  pics.forEach((id,i)=>{if(id&&!seen.has(id)){seen.add(id);rest.push({id,i})}})
  const paras=split(s.body)
  const groups=assign(s,paras,rest)
  let html='<div class="ed">'
  if(cover)html+='<figure class="lead ed-lead">'+shot(cover,true)+'</figure>'
  groups.forEach((g,k)=>{
    if(paras[k])html+='<p class="ed-p">'+escapeText(paras[k])+'</p>'
    html+=block(g,shot)
  })
  return html+'</div>'
}

// 짝 사진: 비율대로 폭을 나눠 높이를 맞춤(크롭 없음). 둘 다 가로라 작아지면 주+보조로 세움
document.addEventListener('load',e=>{
  const img=e.target
  if(img?.tagName!=='IMG'||!img.naturalWidth)return
  const pair=img.closest('.ed-pair')
  if(!pair)return
  img.closest('.shot')?.style.setProperty('--ar',(img.naturalWidth/img.naturalHeight).toFixed(4))
  const all=[...pair.querySelectorAll('img')]
  if(all.every(i=>i.naturalWidth))pair.classList.toggle('ed-stack',all.reduce((a,i)=>a+i.naturalWidth/i.naturalHeight,0)>2.4)
},true)

// 고품질 축소: 절반씩 단계적으로 줄여 계단·뭉개짐 방지
function resample(src,w,h){
  w=Math.max(1,w);h=Math.max(1,h)
  let cur=src,cw=src.naturalWidth||src.width,ch=src.naturalHeight||src.height
  while(cw/2>=w&&ch/2>=h){
    const c=document.createElement('canvas')
    c.width=cw=Math.round(cw/2);c.height=ch=Math.round(ch/2)
    const g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'
    g.drawImage(cur,0,0,cw,ch)
    if(cur!==src&&cur.width)cur.width=0
    cur=c
  }
  const out=document.createElement('canvas')
  out.width=Math.max(1,Math.round(w));out.height=Math.max(1,Math.round(h))
  const g=out.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'
  g.drawImage(cur,0,0,out.width,out.height)
  if(cur!==src&&cur.width)cur.width=0
  return out
}

// 번호 붙은 콘택트시트. pics=photo id 배열(번호=배열 순서+1), load(id)=>Promise<HTMLImageElement>
async function sheet(pics,load){
  const n=pics.length
  if(!n)throw Error('사진이 없어요.')
  const gap=8,cols=n===3?3:Math.ceil(Math.sqrt(n)),rows=Math.ceil(n/cols)
  const tile=Math.min(1400,Math.floor((2048-gap*(cols+1))/cols))
  const c=document.createElement('canvas')
  c.width=cols*tile+gap*(cols+1);c.height=rows*tile+gap*(rows+1)
  const g=c.getContext('2d')
  g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height)
  const fs=Math.round(Math.max(22,tile*.075)),pad=Math.round(fs*.35)
  let next=load(pics[0])
  for(let i=0;i<n;i++){
    const img=await next
    next=i+1<n?load(pics[i+1]):null
    next?.catch(()=>{})
    const r=Math.min(tile/img.naturalWidth,tile/img.naturalHeight,1)
    const w=Math.round(img.naturalWidth*r),h=Math.round(img.naturalHeight*r)
    const x=gap+i%cols*(tile+gap),y=gap+Math.floor(i/cols)*(tile+gap)
    const part=resample(img,w,h)
    g.drawImage(part,x+(tile-w)/2,y+(tile-h)/2)
    part.width=0
    const label=String(i+1)
    g.font='bold '+fs+'px Arial,sans-serif'
    const bw=g.measureText(label).width+pad*2,bh=fs+pad*2
    g.fillStyle='#000';g.fillRect(x,y,bw,bh)
    g.fillStyle='#fff';g.textBaseline='middle';g.fillText(label,x+pad,y+bh/2+1)
  }
  let cur=c
  for(let round=0;round<8;round++){
    for(const q of [.9,.85,.8,.72,.64]){
      const data=cur.toDataURL('image/jpeg',q)
      if(data.length<2900000){if(cur!==c)cur.width=0;c.width=0;return data}
    }
    const smaller=resample(cur,cur.width*.85,cur.height*.85)
    if(cur!==c)cur.width=0
    cur=smaller
  }
  c.width=cur.width=0
  throw Error('사진이 너무 커서 AI에 보낼 수 없어요.')
}

window.Editorial={render,sheet,resample}
})()

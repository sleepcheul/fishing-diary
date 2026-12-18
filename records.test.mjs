import worker from './worker.mjs'
import { DatabaseSync } from 'node:sqlite'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const db=new DatabaseSync(':memory:')
const file=name=>readFileSync(name,'utf8')
db.exec(file('schema.sql'))
db.exec(file('tournaments.sql'))
const DB={
  prepare(sql){
    const stmt=db.prepare(sql)
    const bound=(...params)=>({
      first:key=>key?stmt.get(...params)[key]:stmt.get(...params),
      run:()=>({meta:stmt.run(...params)}),
      all:()=>({results:stmt.all(...params)})
    })
    return {...bound(),bind:bound}
  },
  batch:statements=>statements.map(s=>s.run())
}
const origin='https://test.invalid'
const env={DB,KEY:crypto.randomUUID(),ADMIN:crypto.randomUUID()}
let token=''
async function api(path,data,expected=200){
  const res=await worker.fetch(new Request(origin+'/api/'+path,{
    headers:{origin,cookie:token},method:data?'POST':'GET',body:data?JSON.stringify(data):undefined
  }),env)
  assert.equal(res.status,expected,path)
  if(res.headers.has('set-cookie'))token=res.headers.get('set-cookie').split(';')[0]
  return res.json()
}
const login=(name,code=env.KEY)=>api('login',{name,code,pin:'123456'})
await api('list',null,401)
await login('친구')
const event={edition:1,finished:true,year:null,mm:415,place:'',winner:'샘플'}
await api('tournament',event,403)
assert.deepEqual((await api('list')).tournaments.map(t=>t.edition),[3,2,1])
const id=crypto.randomUUID(),photo=crypto.randomUUID()
db.prepare('INSERT INTO photos(id,owner) VALUES(?,?)').run(photo,'친구')
const story={day:'2026-12-01',body:'',title:'샘플',pics:[photo],cover:photo}
await api('save/'+id,story)
const record={mm:415,photo}
const update=(record,status)=>api('record/'+id,{record},status)
await update({...record,mm:-1},400)
await update({...record,photo:crypto.randomUUID()},400)
await update(record)
await api('save/'+id,{...story,title:'다시 편집'})
const s=(await api('list')).stories[0]
assert.deepEqual(s.record,record)
const scenes=[{text:'첫 장면',photos:[]}]
await api('save/'+id,{...story,body:'첫 장면',scenes})
assert.deepEqual((await api('list')).stories[0].scenes,scenes)
await api('save/'+id,{...story,scenes,body:'새 도입\n\n다음 장면'})
assert.equal((await api('list')).stories[0].scenes,undefined)
assert.deepEqual((await api('list')).stories[0].record,record)
await login('다른 회원')
await update(null,403)
await login('모임장',env.ADMIN)
await api('tournament',event)
db.exec(file('tournaments.sql'))
assert.deepEqual((await api('list')).tournaments.at(-1),event)
await update(null)
assert.equal((await api('list')).stories[0].record,undefined)
const standings=vm.runInNewContext(file('public/records.js')+'\nstandings')
const rows=[s,{...s,day:'2025-01-01',record:{mm:450}},{...s,author:'B',record:{mm:450}},{...s,author:'C',record:{mm:340}}]
assert.deepEqual(Array.from(standings(rows),r=>r.rank),[1,1,3])
assert.deepEqual(Array.from(standings(rows,'2026'),r=>r.s.record.mm),[450,415,340])
const jpeg=Uint8Array.from([0xFF,0xD8,0xFF,0xE0,0,16,0x2C,0x31,0x00,0x7F,0x80,0xFF,0xD9])
const pid=crypto.randomUUID()
db.prepare('INSERT INTO photos(id,owner,jpeg) VALUES(?,?,?)').run(pid,'친구',jpeg)
async function getPhoto(e){
  const res=await worker.fetch(new Request(origin+'/api/photo/'+pid,{headers:{origin,cookie:token}}),e)
  assert.equal(res.status,200)
  assert.equal(res.headers.get('content-type'),'image/jpeg')
  return new Uint8Array(await res.arrayBuffer())
}
assert.deepEqual(await getPhoto(env),jpeg)
for(const wrap of [b=>Array.from(b),b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),b=>new DataView(b.buffer,b.byteOffset,b.byteLength)]){
  const photoDB={...DB,prepare(sql){
    const p=DB.prepare(sql)
    return sql.startsWith('SELECT jpeg')?{...p,bind:(...a)=>({first:k=>wrap(p.bind(...a).first(k))})}:p
  }}
  assert.deepEqual(await getPhoto({...env,DB:photoDB}),jpeg)
}
console.log('Records, permissions, tournaments, ties and year filters passed')

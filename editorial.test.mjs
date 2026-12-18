import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const context={window:{},document:{addEventListener(){}}}
vm.runInNewContext(readFileSync('public/editorial.js','utf8'),context)
const {render}=context.window.Editorial
for(const count of [1,5,30]){
  test('사진 '+count+'장, 표지 변경과 이전 글 호환',()=>{
    const pics=Array.from({length:count},(_,i)=>String(i))
    const body='한낮\n\n저녁\n\n밤'
    const scenes=[{text:'한낮',photos:[2,3,3]},{text:'저녁',photos:[0,2]},{text:'밤',photos:[44]}]
    for(const cover of pics)for(const layout of [undefined,scenes]){
      const html=render({pics,cover,body,scenes:layout},id=>'[pic'+id+']',t=>t)
      assert.deepEqual([...html.matchAll(/\[pic(\d+)\]/g)].map(m=>m[1]),[cover,...pics.filter(p=>p!==cover)])
    }
  })
}
test('조행기 문단별로 지정한 장면에 사진 배치',()=>{
  const scenes=[{text:'자리',photos:[0,2,3]},{text:'철수',photos:[4]}]
  const html=render({pics:['a','b','c','d','e'],cover:'b',body:'자리\n\n철수',scenes},x=>'['+x+']',t=>t)
  assert.equal(html.replace(/<[^>]+>/g,''),'[b]자리[a][c][d]철수[e]')
})

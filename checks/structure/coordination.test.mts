import assert from 'node:assert/strict'
import {test} from 'node:test'
import {coordinate} from '../../skills/github-delivery/scripts/coordination.mts'

const release = 'release-0-1-0'
const common = {mode:'native' as const, release, frozen:false}
const q = {repo:'org/api', branch:'1', base:release, baseOid:'a'.repeat(40), head:'b'.repeat(40)}
const r = {...q, branch:'2', base:'1', baseOid:q.head, head:'c'.repeat(40)}
function lane(ref:typeof q, predecessor:string|null) {
  return {...ref, predecessor, mergeable:true, writer:'none' as const, checks:'success',
    reviewed:ref, tested:ref, required:true, upToDate:true, reviewFence:true}
}
const lower = lane(q,null)
const upper = lane(r,'1')
const stack = {...common,kind:'stack' as const,lanes:[lower,upper]}

test('only the bottom ticket may enter a protected queue, invalidate changed refs only',()=>{
  assert.deepEqual(coordinate(stack),['queue-candidate','wait-predecessor'])
  assert.deepEqual(coordinate({...stack,lanes:[lower,{...upper,head:'d'.repeat(40)}]}),
    ['queue-candidate','refresh'])
  assert.deepEqual(coordinate({...stack,lanes:[{...lower,head:r.head},upper]}),['refresh','reconcile'])
  assert.deepEqual(coordinate({...stack,lanes:[{...lower,checks:'failure'},{...upper,mergeable:false}]}),
    ['blocked','resolve'])
  assert.deepEqual(coordinate({...stack,lanes:[{...lower,upToDate:false}]}),['manual-only'])
  assert.deepEqual(coordinate({...stack,lanes:[{...lower,reviewFence:false}]}),['manual-only'])
  for (const writer of ['worker','factory','sync','queue'] as const)
    assert.deepEqual(coordinate({...stack,lanes:[{...lower,writer}]}),['wait-owner'])
  assert.throws(()=>coordinate({...stack,frozen:true}))
  assert.throws(()=>coordinate({...stack,lanes:[lower,{...upper,predecessor:null}]}))
  assert.throws(()=>coordinate({...stack,release:'main'}))
})

const web = {...q,repo:'org/web',head:r.head}
const parts = [q,web].map(ref=>({...ref,allowed:true,state:'open' as const,tip:ref.baseOid}))
const pair = {...common,kind:'pair' as const,members:[q.repo,web.repo],parts,tested:[q,web],result:'success'}
test('pair binds both pins independently of root SHA and mayMerge',()=>{
  assert.deepEqual(coordinate(pair),{action:'human-merge',pending:pair.members})
  assert.throws(()=>coordinate({...pair,result:'failure'}))
  assert.throws(()=>coordinate({...pair,tested:[q,{...web,head:q.head}]}))
  assert.throws(()=>coordinate({...pair,parts:[parts[0]]}))
  assert.throws(()=>coordinate({...pair,parts:[parts[0],{...parts[1],allowed:false}]}))
})
test('partial reconciliation retains verified merge and retries only the open part',()=>{
  const merged = parts.map((part,i)=>({...part,state:'merged' as const,mergeOid:String(i+1).repeat(40),
    tip:String(i+1).repeat(40),parents:[part.baseOid,part.head]}))
  assert.deepEqual(coordinate({...pair,parts:[merged[0],parts[1]]}),{action:'human-retry',pending:[web.repo]})
  assert.throws(()=>coordinate({...pair,parts:[{...merged[0],parents:[q.head]},parts[1]]}))
  assert.throws(()=>coordinate({...pair,parts:[merged[0],{...parts[1],tip:q.head}]}))
  assert.deepEqual(coordinate({...pair,parts:merged}),{action:'reconciled',pending:[]})
})

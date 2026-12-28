import {test} from 'node:test'
import assert from 'node:assert/strict'
import {evidence,gates,pairAction,land} from '../../skills/github-delivery/scripts/landing.mts'

const auth={mode:'native',coordinator:'maintainer',worker:'fixer',generation:1,frozen:false}
const pin={repo:'org/api',pr:4,head:'a'.repeat(40),baseOid:'b'.repeat(40)}
const review={...pin,decision:'approve',reviewer:'other',summary:'reviewed exact diff',generation:1}
const guard={...pin,result:'passed',log:'operator-log'}
const ticket={...pin,...auth,review,guard,issue:3,branch:'3',session:null,writer:'none',
  release:'release-1-0-0',required:['verify/ticket'],dependencies:[]}
const log='guard: 0 violation(s), 0 diagnostic(s), 0 warning(s)'
test('only distinct reviewed immutable ticket tuples and guard receipts pass',()=>{
  evidence(ticket,log)
  for(const changes of [{reviewer:'fixer'},{reviewer:'Maintainer'},{generation:0},{head:pin.baseOid},
    {decision:'comment'},{summary:''},{repo:'org/web'},{pr:5},{baseOid:pin.head}])
    assert.throws(()=>evidence({...ticket,review:{...review,...changes}},log))
  for(const changes of [{writer:'factory'},{release:'main'},{frozen:true},{branch:'4'},
    {guard:{...guard,baseOid:pin.head}},{required:[]}])
    assert.throws(()=>evidence({...ticket,...changes},log))
  assert.throws(()=>evidence(ticket,log+'\nguard: 1 violation(s)'))
  assert.throws(()=>land('worker.json'))
})
test('live gates reject stale, skipped, underprotected and unmet approvals',()=>{
  const status={base:ticket.release,headSha:pin.head,mayMerge:true,refusal:null,upToDate:true,
    rules:{requirePull:true,requireUpToDate:true,skippedCountsAsPassed:false,
      requiredChecks:ticket.required,requireLinearHistory:false},
    checks:[{name:'verify/ticket',state:'passed'}],
    reviews:{changesRequestedBy:[],ownersMissing:[],openThreads:0,needed:0}}
  gates(ticket,status)
  for(const changes of [{mayMerge:false},{checks:[]},{headSha:pin.baseOid},{upToDate:false},
    {rules:null},{reviews:{...status.reviews,needed:1}},{rules:{...status.rules,skippedCountsAsPassed:true}},
    {checks:[{name:'verify/ticket',state:'skipped'}]}])
    assert.throws(()=>gates(ticket,{...status,...changes}))
})
test('only explicit partial state with immutable member landing permits native retry',()=>{
  const pins=[pin,{...pin,repo:'org/web'}]
  const parts=pins.map(p=>({...ticket,...p,folder:p.repo.slice(4),review:{...review,...p}}))
  const root='d'.repeat(40), run='f'.repeat(36)
  const plan={...auth,repo:'org/root',branch:'integration',pr:1,root,run,workflow:'pair',job:'verify',
    exclusive:true,parts,review:{...review,pins,root,run}}
  const observed=parts.map(m=>({owner:'org',name:m.folder,folder:m.folder,number:m.pr,head:m.branch,
    headSha:m.head,base:m.release,state:'open',readable:true,mayMerge:true,refusal:null,
    mergeable:true,mergeOid:null,mergeState:'pending'}))
  const group={parts:observed,state:'open',mayMerge:true}
  assert.equal(pairAction(plan,group),'merge')
  assert.throws(()=>pairAction({...plan,worker:'Other'},group))
  assert.throws(()=>pairAction({...plan,exclusive:false},group))
  assert.throws(()=>pairAction({...plan,root:pin.head},group))
  assert.throws(()=>pairAction(plan,{...group,mayMerge:false}))
  assert.throws(()=>pairAction(plan,{...group,parts:[observed[0],{...observed[1],mayMerge:false}]}))
  const first={...observed[0],state:'merged',mergeState:'merged',mergeOid:'e'.repeat(40)}
  const partial={...group,state:'partially_merged',parts:[first,observed[1]]}
  assert.equal(pairAction(plan,partial),'retry')
  assert.throws(()=>pairAction(plan,{...partial,state:'open'}))
  assert.throws(()=>pairAction(plan,{...group,parts:[{...first,mergeState:'pending',mergeOid:null},observed[1]]}))
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reconcile} from '../../skills/github-delivery/scripts/profile.mts'

const p={mode:'native',repo:'org/project',release:'release-1-2-0',delivery:'github-delivery',
  data:'private-project',ciMilli:2000,aiMicros:0,transcripts:false,isolation:'operator-only',
  repair:false,coordination:'observe'} as const
const refs={main:'a'.repeat(40),[p.release]:'b'.repeat(40)}
const proof={main:{sha:refs.main,jobs:[]},release:{sha:refs[p.release],jobs:['verify/ticket']}}
const facts={settings:{requireCommitPins:true},billing:{overageEnabled:false,left:{ciMilli:5000,aiMicros:0}},
  rules:[{pattern:p.release,requirePull:true,requiredChecks:['verify/ticket'],requireUpToDate:true,
    skippedCountsAsPassed:false}]}
test('missing Factory and unbootstrapped main do not stall protected ticket planning',()=>{
  const result=reconcile(p,facts,refs,proof)
  assert.equal(result.ticket,'hosted-candidate')
  assert.equal(result.freeze,'blocked')
  assert.equal(result.hostedGuard,false)
  assert.equal(result.guard,'local-required')
  assert.equal(result.aiBudgetMicros,0)
  assert.equal(result.reviewRequired,null)
  assert.equal(result.observations,null)
  assert(!result.authorized && !result.production)
  assert.equal(reconcile(p,{},refs,proof).ticket,'blocked')
  assert.equal(reconcile(p,facts,{},proof).ticket,'blocked')
  assert.equal(reconcile({...p,ciMilli:6000},facts,refs,proof).ticket,'blocked')
  assert.throws(()=>reconcile({...p,...JSON.parse('{"repair":true}')},facts,refs,proof))
})

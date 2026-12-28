import {test} from 'node:test'
import assert from 'node:assert/strict'
import {factory} from '../../skills/github-delivery/scripts/factory.mts'

const ref = {repo:'a/b',pr:2,issue:1,base:'a'.repeat(40),head:'b'.repeat(40)}
const policy = {repo:ref.repo,allowed:['src/price.ts'],tries:1,limitMicros:10,repair:true}
const runs = 'audit triage investigate scope value verification review architecture impact domain'.split(' ')
  .map(kind=>({...ref,id:kind,kind,status:'success',verdict:'clear',costMicros:0}))
const data = {...ref,mode:'native',linked:1,branch:'1',target:'release-1-0-0',runs,
  owner:'factory',drained:true,frozen:false,attempts:0,spentMicros:0,paths:policy.allowed,
  gate:'test-failure',baseFailed:true,headPassed:false}

test('repair needs a bounded, exclusive ticket handoff',()=>{
  assert.equal(factory(policy,data).reason,'handoff-candidate')
  for(const patch of [{owner:'worker'},{target:'main'},{frozen:true},{drained:false},{attempts:1},
    {spentMicros:10},{gate:'infra'},{paths:['.source/workflows/a.ts']},{paths:['src/a.test.ts']},
    {runs:[]},{head:'c'.repeat(40)},{runs:[...runs,...runs]},{baseFailed:false}])
    assert.notEqual(factory(policy,{...data,...patch}).reason,'handoff-candidate')
  assert.throws(()=>factory(policy,{...data,linked:3}))
  assert.throws(()=>factory(policy,{...data,mode:'sync'}))
})
test('observations expand review and never stand in for a deterministic reproduction',()=>{
  const result = factory(policy,{...data,runs:[]})
  assert(result.lanes.includes('security') && result.lanes.includes('full'))
  assert.equal(result.verified,false)
  assert.equal(factory(policy,{...data,headPassed:true,gate:'pass'}).verified,false)
})

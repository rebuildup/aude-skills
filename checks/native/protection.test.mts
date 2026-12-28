import {test} from 'node:test'
import assert from 'node:assert/strict'
import {protectedLane} from '../../skills/github-delivery/scripts/workflows.mts'

test('green PR job cannot substitute for the protected base definition',()=>{
  const rule = {pattern:'main',requirePull:true,requiredChecks:['freeze/quality'],
    requireUpToDate:true,skippedCountsAsPassed:false}
  assert(!protectedLane('main',rule,[]))
  assert(protectedLane('main',rule,['freeze/quality']))
  assert(!protectedLane('main',{...rule,skippedCountsAsPassed:true},['freeze/quality']))
  assert(!protectedLane('release-1-0-0',rule,['freeze/quality']))
})

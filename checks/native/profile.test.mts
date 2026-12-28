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
  assert.equal(result.coordination,'read-only')
  assert.equal(reconcile(p,{},refs,proof).ticket,'blocked')
  assert.equal(reconcile(p,facts,{},proof).ticket,'blocked')
  assert.equal(reconcile({...p,ciMilli:6000},facts,refs,proof).ticket,'blocked')
  assert.throws(()=>reconcile({...p,...JSON.parse('{"repair":true}')},facts,refs,proof))
})

test('free repair is exclusive and independent of worker and main capabilities',()=>{
  const live={...p,coordination:'exact-head',repair:'codex',isolation:'broker'} as const
  const ready={...facts,runs:[]}
  const plan=reconcile(live,ready,refs,proof,true)
  assert.equal(plan.worker,'executable')
  assert.equal(plan.coordination,'executable')
  assert.equal(plan.ticket,'executable')
  assert.equal(plan.freeze,'blocked')
  assert.equal(plan.factory,'unavailable')
  assert.equal(plan.repair,'codex')
  assert.equal(reconcile(live,ready,refs,proof).repair,'blocked')
  assert.equal(reconcile(live,{...facts,runs:[{}]},refs,proof,true).repair,'blocked')
  assert.equal(reconcile({...live,repair:'factory'},ready,refs,proof,true).repair,'blocked')
  assert.equal(reconcile(live,ready,{},proof,true).coordination,'read-only')
})

import {fenced} from '../../skills/github-delivery/scripts/profile.mts'
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
test('dispatch refuses changed control and concurrent writers, releases after failure',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'control-'))
  const file=join(dir,'control.json')
  writeFileSync(file,'active')
  try {
    await assert.rejects(fenced(file,'stale',async()=>true),/ledger changed/)
    await assert.rejects(fenced(file,'active',async()=>{
      await assert.rejects(fenced(file,'active',async()=>true),/EEXIST/)
      throw new Error('interrupted')
    }),/interrupted/)
    assert(await fenced(file,'active',async()=>true))
  } finally {unlinkSync(file);rmdirSync(dir)}
})

test('unknown issuance and pending revocation keep the project locked',async()=>{
  for(const state of ['throw','revoke-pending','denial-unverified','audit-pending','revoked']) {
    const dir=mkdtempSync(join(tmpdir(),'session-')), file=join(dir,'control.json')
    writeFileSync(file,'approved')
    try {
      const result=fenced(file,'approved',async()=>{
        if(state==='throw') throw new Error('unknown')
        return state
      },x=>x==='revoked')
      if(state==='revoked') assert.equal(await result,state)
      else {
        await assert.rejects(result)
        await assert.rejects(fenced(file,'approved',async()=>true),/EEXIST/)
        rmdirSync(join(dir,'integration.lock'))
      }
    } finally {unlinkSync(file);rmdirSync(dir)}
  }
})

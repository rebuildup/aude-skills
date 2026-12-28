import assert from 'node:assert/strict'
import {test} from 'node:test'
import {factory} from '../../skills/github-delivery/scripts/factory.mts'
import {reproduce} from '../../skills/github-delivery/scripts/reproduction.mts'

const trial={"repo":"rebuildup/native-ci-375","issue":4,"pr":5,"base":"b92336b6c30844d27b950a59bdab86647c38e91c","red":"602a38d2e22b4f39a468809c05d98de6b2d8fe58","head":"ffed9b6eaeddf638719ba5e010c97a3f372fadcd","release":"release-0-1-1","test":"price.test.ts","source":"price.ts","failure":"4d82f56e-a84d-8ace-9a19-8eb9275d1fc8","success":"1fed1544-b0b0-bd47-f1bf-ae9703605f77"}
const failed='8e395e06-a925-42e5-adf2-0137d3da26e9'
const passed='cd266026-38bf-4c13-a7b5-5cd5ff2233c3'
import {handoff} from '../../skills/github-delivery/scripts/handoff.mts'
import {readTrial} from '../../skills/github-delivery/scripts/route.mts'
import {mkdtempSync,writeFileSync,rmSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
function collect(change='',execute:(read:typeof readTrial)=>ReturnType<typeof reproduce>=read=>reproduce({...trial,extra:'never-echo'} as typeof trial,read)) {
  let reads=0
  const {repo,issue,pr,release,red,base,head,test,source,failure}=trial
  const url='https://source.tanstack.com/@'+repo

  return execute((target,kind,key,end)=>{
    assert.equal(target,repo)
    if(kind==='delta') {
      if(key===base && end===red) return change==='extra'?[test,source]:[test]
      assert(key===red && end===head)
      return change==='weakening'?[test]:[source]
    }
    if(kind==='pr') {
      reads++
      return {number:pr,state:'OPEN',['isCrossRepository']:false,headRefName:String(issue),
        headRefOid:change==='race' && reads===2?red:head,baseRefOid:base,baseRefName:release,
        closingIssuesReferences:change==='unlinked'?[]:[{number:issue,state:'OPEN',url:url+'/issues/'+issue}],
        mergeStateStatus:'BLOCKED',statusCheckRollup:[{name:'ticket',status:'COMPLETED',conclusion:'SUCCESS',
          detailsUrl:url+'/jobs/'+(change==='old'?failed:passed)}]}
    }
    const bad=key===failure
    const conclusion=bad?'failure':'success'
    const status='completed'
    return {databaseId:key,headSha:bad?red:head,headBranch:String(issue),event:'pull_request',
      workflowName:'verify',status,conclusion,jobs:[{name:'ticket',databaseId:bad?failed:passed,
        status,conclusion,steps:[{name:change==='infra'?'Compile':'Contract',status,conclusion}]}]}
  })
}
test('current run, issue, assertion and scope must agree even when merge is separately blocked',()=>{
  const proof=collect()
  assert.equal(proof.mergeState,'BLOCKED')
  assert.equal(proof.authorized,false)
  assert(!JSON.stringify(proof).includes('never-echo'))
  assert.equal(proof.factoryVerdict,null)
  for(const key of ['extra','weakening','infra','race','unlinked','old'])
    assert.throws(()=>collect(key))
})

test('a deterministic transition is usable without crediting Factory or authorizing repair',()=>{
  const transition=collect()
  const snapshot={...trial,mode:'native',linked:trial.issue,target:trial.release,branch:String(trial.issue),
    runs:[],owner:'operator',drained:true,frozen:false,attempts:0,spentMicros:0,paths:[trial.source,trial.test],
    gate:'pass',baseFailed:true,headPassed:true,transition}
  const policy={repo:trial.repo,allowed:[],limitMicros:0,tries:0,repair:false}
  const result=factory(policy,snapshot)
  assert(result.observed && !result.verified && !result.authorized && result.lanes.includes('full'))
  assert(!factory(policy,{...snapshot,head:'d'.repeat(40)}).observed)
  assert(!factory(policy,{...snapshot,base:'e'.repeat(40)}).observed)
})

import {claim} from '../../skills/github-delivery/scripts/handoff.mts'

test('claim only a linked, current test failure with the pinned guard already green',()=>{
  const {repo,issue,pr,release,red,base,test,source,failure}=trial
  const target={repo,release,test,source,tries:1}
  const url='https://source.tanstack.com/@'+repo
  const collect=(fault='')=>claim({...target,tries:fault==='cap'?0:1},trial,(_,kind)=>{
    if(kind==='delta') return fault==='scope'?[source]:[test]
    if(kind==='pr') return {number:pr,state:'OPEN',['isCrossRepository']:false,headRefName:String(issue),
      headRefOid:fault==='head'?base:red,baseRefOid:base,baseRefName:release,
      closingIssuesReferences:fault==='link'?[]:[{number:issue,state:'OPEN',url:url+'/issues/'+issue}],
      statusCheckRollup:[{name:'ticket',status:'COMPLETED',conclusion:'FAILURE',
        detailsUrl:url+'/jobs/'+(fault==='old'?passed:failed)}]}
    const status='completed',conclusion='failure'
    return {databaseId:failure,headSha:red,headBranch:String(issue),event:'pull_request',
      workflowName:'verify',status,conclusion,jobs:[{name:'ticket',databaseId:failed,status,conclusion,
        steps:[{name:'Guard',status,conclusion:fault==='infra'?'failure':'success'},
          {name:'Contract',status,conclusion}]}]}
  })
  assert.equal(collect().source,source)
  for(const bad of ['link','head','old','scope','infra','cap']) assert.throws(()=>collect(bad))
})

test('recollect a successful job without resetting the spent claim',()=>{
  const dir=mkdtempSync(join(tmpdir(),'spent-'))
  try {
    const {repo,issue,pr,base,red,failure,release,test,source,head}=trial
    const key='repair-'+repo.replace('/','!')+'-'+issue+'.json'
    writeFileSync(join(dir,key),JSON.stringify({repo,issue,pr,base,red,failure,release,test,source}))
    const run=()=>collect('',read=>{
      const receipt=handoff(dir,{...trial,tries:1},trial,head,read)
      assert('passed' in receipt)
      return receipt
    })
    assert.equal(run().passed,passed)
    assert.equal(run().passed,passed)
    assert.equal(readdirSync(dir).length,3)
  } finally {rmSync(dir,{recursive:true,force:true})}
})

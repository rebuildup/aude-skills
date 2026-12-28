import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { checkAction, readContext, supervise, type Assignment } from '../../skills/github-delivery/scripts/session.mts'

const spec: Assignment = {
  repo:'example/project', goal:'native', issue:17, worker:'A', actor:'operator',
  profile:'fixer', purpose:'repair', ttl:30, base:'release-1-0-0', baseSha:'a'.repeat(40),
}
const lease = {...spec,id:'one',expiresAt:new Date(Date.now()+25000).toISOString(),branch:'agent/one/17'}
const commit = {sha:'c'.repeat(40), trailers:['Agent-Session: one','On-Behalf-Of: operator']}
const target = {repo:spec.repo,issue:17,action:'push',branch:lease.branch,
  base:spec.base,baseSha:spec.baseSha,commits:[commit]}

const file = fileURLToPath(import.meta.url)
if (process.argv[2] === 'fixture') {
  const {worker} = JSON.parse(process.env.AUDE_ASSIGNMENT ?? '{}')
  if (process.env.SRC_TOKEN !== 'fixture-' + worker || process.env.GH_TOKEN ||
      process.env.USERPROFILE !== process.env.HOME || process.env.GIT_CONFIG_VALUE_0 !== '' ||
      process.argv.some(arg => arg.includes('fixture-' + worker))) process.exit(1)
  await delay(worker === 'A' ? 30000 : 500)
  process.exit(0)
}

async function src(args: string[]) {
  assert.deepEqual(args.slice(-2),['-R',spec.repo])
  switch (args.slice(0,2).join(' ')) {
    case 'repo view': return JSON.stringify({nameWithOwner:spec.repo,objectFormat:'sha1'})
    case 'issue view': return JSON.stringify({number:17,state:'OPEN'})
    case 'github-sync status': return JSON.stringify({enabled:false,githubRepo:null})
    case 'agent context': return 'advisory'
    default: throw new Error('no optional metadata')
  }
}

test('session denies stale, foreign, revoked, unsigned and privileged writes',()=>{
  checkAction(lease,target,true)
  checkAction(lease,{...target,action:'open-pr'},true)
  for (const change of [{action:'merge'},{action:'approve'},{repo:'other/repo'},{branch:'main'},
    {issue:9},{branch:'agent/two/17'},{baseSha:'f'.repeat(40)},{base:'main'},
    {commits:[commit,{...commit, trailers:[]}]},{commits:[{...commit,trailers:['Agent-Session: one']}]}])
    assert.throws(()=>checkAction(lease,{...target,...change},true))
  assert.throws(()=>checkAction(lease,target,false))
  assert.throws(()=>checkAction({...lease,expiresAt:new Date(0).toISOString()},target,true))
  for (const profile of ['reviewer','investigator'] as const) {
    checkAction({...lease,profile},{...target,action:'comment'},true)
    assert.throws(()=>checkAction({...lease,profile},target,true))
  }
  checkAction({...lease,profile:'investigator'},{...target,action:'open-issue'},true)
})

const runtime = {executable:process.execPath,args:[file,'fixture'],cwd:process.cwd(),
  home:dirname(file),path:dirname(process.execPath)}
const control = {
  src,
  reconcile:async () => ({mode:'native',repo:spec.repo,branch:spec.base,sha:spec.baseSha}),
  receive:async (job: Assignment) => ({id:job.worker,profile:job.profile,
    expiresAt:new Date(Date.now()+20000).toISOString(),token:'fixture-'+job.worker}),
  record:async (receipt: object) => { assert(!JSON.stringify(receipt).includes('fixture-')) },
  revoke:async (_id:string) => {},
}

test('context requires an open issue and native repo even when metadata is unavailable',async()=>{
  const result = await readContext(spec.repo,17,src)
  assert.equal(result.context,'advisory')
  assert.equal(result.architecture,null)
  assert.equal(result.memories,null)
  await assert.rejects(readContext(spec.repo,19,src))
  await assert.rejects(readContext(spec.repo,17,args=>args[0]==='github-sync' ?
    Promise.resolve('{"enabled":false,"githubRepo":"example/project"}') : src(args)))
  await assert.rejects(supervise({...spec,ttl:28801},runtime,control,new AbortController().signal))
  await assert.rejects(supervise({...spec,baseSha:'b'.repeat(40)},runtime,control,new AbortController().signal))
})

test('two child processes receive separate grants, stopping A does not stop B',async()=>{
  const stopped = new AbortController()
  const revoked: string[] = []
  const bridge = {...control, revoke:async (id:string)=>{ revoked.push(id) }}
  const previous = process.env.GH_TOKEN
  try {
    process.env.GH_TOKEN = 'owner-fixture'
    const extra = {...spec,owner:'fixture-owner'}
    const a = supervise(extra,runtime,bridge,stopped.signal)
    const b = supervise({...spec,worker:'B'},{...runtime,home:process.cwd()},bridge,new AbortController().signal)
    const timer = setTimeout(()=>stopped.abort(),250)
    const result = await Promise.all([a,b])
    clearTimeout(timer)
    assert.deepEqual(result,[{id:'A',state:'stopped'},{id:'B',state:'exited'}])
    assert.deepEqual(revoked,['A','B'])
  } finally {
    if (previous === undefined) delete process.env.GH_TOKEN
    else process.env.GH_TOKEN = previous
  }
})

test('expiry, failed handoff and failed revocation do not signal success',async()=>{
  const signal = new AbortController().signal
  const short = {...control,receive:async () => ({...await control.receive(spec),
    expiresAt:new Date(Date.now()+200).toISOString()})}
  assert.equal((await supervise(spec,runtime,short,signal)).state,'timeout')
  let calls = 0
  const broken = {...control,record:async ()=>{throw new Error('sensitive')},
    revoke:async ()=>{ calls++ }}
  assert.deepEqual(await supervise(spec,runtime,broken,signal),{id:'A',state:'blocked'})
  assert.equal(calls,1)
  assert.equal((await supervise(spec,runtime,{...broken,revoke:async ()=>{
    throw new Error('sensitive')
  }},signal)).state,'revoke-pending')
})

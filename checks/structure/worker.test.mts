import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, delimiter } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { checkAction, checkGitWrite, readContext, supervise, type Assignment } from '../../skills/github-delivery/scripts/session.mts'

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
  const {worker,branch,id,issue} = JSON.parse(process.env.AUDE_ASSIGNMENT ?? '{}')
  if (branch !== 'agent/'+id+'/'+issue || worker !== id || process.env.SRC_TOKEN !== 'fixture-' + worker || process.env.GH_TOKEN ||
      process.env.USERPROFILE !== process.env.HOME || process.env.GIT_CONFIG_VALUE_0 !== '' ||
      process.argv.some(arg => arg.includes('fixture-' + worker))) process.exit(1)
  await delay(worker === 'A' ? 30000 : 500)
  process.exit(0)
}

async function src(args: string[]) {
  if (args[0]==='repo' && args[1]==='view') assert.equal(args[2],spec.repo)
  else assert.deepEqual(args.slice(-2),['-R',spec.repo])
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
  const own='agent/one/16'
  assert.throws(()=>checkAction({...lease,base:own},{...target,base:own},true))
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

const root = mkdtempSync(join(tmpdir(),'worker-'))
after(()=>rmSync(root,{recursive:true,force:true}))
let index = 0
function runtime() {
  return {executable:process.execPath,args:[file,'fixture'],cwd:process.cwd(),
    home:join(root,'home-'+index++),path:dirname(process.execPath)}
}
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
  await assert.rejects(supervise({...spec,ttl:28801},runtime(),control,new AbortController().signal))
  await assert.rejects(supervise({...spec,baseSha:'b'.repeat(40)},runtime(),control,new AbortController().signal))
})

test('two child processes receive separate grants, stopping A does not stop B',async()=>{
  const stopped = new AbortController()
  const revoked: string[] = []
  const bridge = {...control, revoke:async (id:string)=>{ revoked.push(id) }}
  const previous = process.env.GH_TOKEN
  try {
    process.env.GH_TOKEN = 'owner-fixture'
    const extra = {...spec,owner:'fixture-owner'}
    const a = supervise(extra,runtime(),bridge,stopped.signal)
    const b = supervise({...spec,worker:'B'},runtime(),bridge,new AbortController().signal)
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
  assert.equal((await supervise(spec,runtime(),short,signal)).state,'timeout')
  let calls = 0
  const broken = {...control,record:async ()=>{throw new Error('sensitive')},
    revoke:async ()=>{ calls++ }}
  assert.deepEqual(await supervise(spec,runtime(),broken,signal),{id:'A',state:'blocked'})
  assert.equal(calls,1)
  assert.equal((await supervise(spec,runtime(),{...broken,revoke:async ()=>{
    throw new Error('sensitive')
  }},signal)).state,'revoke-pending')
})


test('unsafe launchers, checkout PATH and reused homes fail before receiving a grant',async()=>{
  let issued = 0
  const bridge = {...control,receive:async () => { issued++; return control.receive(spec) }}
  const launch = (rt:ReturnType<typeof runtime>) => supervise(spec,rt,bridge,new AbortController().signal)
  for (const patch of [{executable:file},{path:process.cwd()},{path:'.'},
    {path:dirname(process.execPath)+delimiter},{home:root},{home:join(process.cwd(),'private')}])
    await assert.rejects(launch({...runtime(),...patch}),/Unsafe worker runtime/)
  assert.equal(issued,0)
  const shared = runtime()
  const broken = {...bridge,record:async()=>{ throw Error('test') }}
  assert.equal((await supervise(spec,shared,broken,new AbortController().signal)).state,'blocked')
  await assert.rejects(launch(shared),/Unsafe worker runtime/)
  assert.equal(issued,1)
})

test('Git verifies the exact session ref and every outgoing commit, including after restack',()=>{
  const win = process.platform === 'win32'
  const executable = execFileSync(win?'where.exe':'sh',win?['git.exe']:['-c','command -v git'],{encoding:'utf8'}).split(/\r?\n/)[0]
  const cwd = mkdtempSync(join(root,'git-'))
  const git = (args:string[],input='') => execFileSync(executable,args,{
    cwd,encoding:'utf8',stdio:'pipe',input,
    env:{GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_NOSYSTEM:'1',GIT_AUTHOR_NAME:'test',
      GIT_AUTHOR_EMAIL:'test@example.invalid',GIT_COMMITTER_NAME:'test',GIT_COMMITTER_EMAIL:'test@example.invalid'},
  }).trim()
  git(['init','-b',lease.branch,'--object-format=sha1'])
  const tree = git(['mktree'])
  const create = (message:string,parent?:string) =>
    git(['commit-tree',tree,...(parent?['-p',parent]:[])],message+'\n')
  const baseSha = create('base')
  const message = 'work\n\n'+commit.trailers.join('\n')
  const first = create(message,baseSha)
  const proof = (headSha:string,base=spec.base) => checkGitWrite({...lease,baseSha,base},
    {...target,action:'push',headSha,baseSha,base},true,executable,cwd)
  const head = create(message,first)
  git(['update-ref','HEAD',head])
  assert.equal(proof(head),head)
  assert.equal(proof(head,'16'),head)
  assert.equal(proof(head,'agent/prev/16'),head)
  for (const base of ['17','agent/prev/17']) assert.throws(()=>proof(head,base))
  assert.throws(()=>proof(first))
  // A local replacement changes the apparent parent. Evidence must follow the original object.
  git(['replace',head,create('replacement',baseSha)])
  assert.equal(git(['rev-parse',head+'^']),baseSha)
  assert.equal(proof(head),head)
  const route = new URL('../../skills/github-delivery/scripts/route.mts',import.meta.url).href
  const run = (parent:string)=>spawnSync(process.execPath,['--input-type=module','-e',
    "import {readTrial} from "+JSON.stringify(route)+";readTrial('example/project','delta',process.argv[1],process.argv[2])",
    parent,head],{cwd,encoding:'utf8',timeout:15000})
  assert.equal(run(first).status,0)
  assert.equal(run(baseSha).status,1)
  git(['symbolic-ref','HEAD','refs/heads/agent/other/17'])
  git(['update-ref','HEAD',head])
  assert.throws(()=>proof(head))
  git(['symbolic-ref','HEAD','refs/heads/'+lease.branch])
  for (const bad of [message+'\n\nbody',message+'\nagent-session: other',
    message.replace('operator','other'),message.replace('one','other'),'missing']) {
    const restacked = create(message,create(bad,baseSha))
    git(['update-ref','HEAD',restacked])
    assert.throws(()=>proof(restacked))
  }
  for (const invalid of [baseSha,create(message)]) {
    git(['update-ref','HEAD',invalid])
    assert.throws(()=>proof(invalid))
  }
})

const cli = process.env.AUDE_TEST_SRC_ENTRY
test('installed Source CLI denies context without an operator grant',{skip:!cli},()=>{
  const cwd = mkdtempSync(join(root,'offline-'))
  const result = spawnSync(process.execPath,['--permission','--allow-fs-read='+dirname(cli!),
    '--allow-fs-read='+cwd,'--allow-fs-write='+cwd,cli!,'agent','context','-R','rebuildup/source-proof-370'],{
    cwd,timeout:10000,env:{USERPROFILE:cwd,HOME:cwd,APPDATA:cwd,LOCALAPPDATA:cwd,
      TMP:cwd,TEMP:cwd,SRC_NO_UPDATE_NOTIFIER:'1'},
  })
  assert.equal(result.status,4)
  assert.equal(result.stdout.length,0)
})

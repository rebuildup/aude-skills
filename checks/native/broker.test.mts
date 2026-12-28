import {test, type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {recoverStopped} from '../../skills/github-delivery/scripts/profile.mts'
import {mkdirSync,existsSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {mkdtempSync,writeFileSync,readFileSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {dispatch, recover, type Policy} from '../../skills/github-delivery/scripts/broker.mts'

// The fixture is a separate executable CLI process. It has no forge or network dependency.
function fixture(t:TestContext,fail=false):Policy {
  const root=mkdtempSync(join(tmpdir(),'broker-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const ledger=mkdtempSync(join(root,'ledger-'))
  const entry=join(mkdtempSync(join(root,'bin-')),'src.mjs')
  const cwd=mkdtempSync(join(root,'checkout-'))
  writeFileSync(entry,`
    import {existsSync,writeFileSync} from 'node:fs'
    import {fileURLToPath} from 'node:url'
    const marker=fileURLToPath(import.meta.url)+'.revoked'
    const args=process.argv.slice(2)
    const emit=value=>console.log(JSON.stringify(value))
    switch(args.slice(0,2).join(' ')){
      case 'repo view':
        if (args[2]!=='org/project') process.exit(1)
        emit({nameWithOwner:'org/project',objectFormat:'sha1',isPrivate:true,defaultBranchRef:{name:'main'}})
        break
      case 'issue view': emit({number:2,state:'OPEN'}); break
      case 'github-sync status': emit({enabled:false,githubRepo:null});break
      case 'agent context': console.log('untrusted memory');break
      case 'api user': emit({id:'operator'});break
      case 'agent start':
        if(args.includes('ambiguous') || args.some(v=>v.endsWith(' ambiguous'))){
          console.error('HTTP 503 sensitive-value')
          process.exit(1)
        }
        emit({id:'trial',token:'sensitive-value',expiresAt:new Date(Date.now()+20000).toISOString(),profile:'reviewer'})
        break
      case 'agent revoke': writeFileSync(marker,'done',{flag:'wx'});break
      case 'agent audit': emit([{action:'session.revoke',outcome:'allowed',at:new Date().toISOString()}]);break
      case 'api repos/org/project':
        if(process.env.SRC_TOKEN!=='sensitive-value')process.exit(1)
        if(existsSync(marker)){console.error('HTTP 401');process.exit(1)}
        console.log('project');break
      default: emit({sha:'a'.repeat(40)})
    }
  `)
  return {assignment:{repo:'org/project',issue:2,worker:'one',goal:'Goal',actor:'operator',
    purpose:fail?'ambiguous':'review',profile:'reviewer',ttl:30,base:'release-1-0-0',baseSha:'a'.repeat(40)},
    defaultSha:'a'.repeat(40),defaultBranch:'main',entry,ledger,
    private:true,isolation:'trusted-adapter',transcripts:false,
    runtime:{cwd,path:dirname(process.execPath),executable:process.execPath,home:join(root,'home'),
      args:['-e',"if(process.env.SRC_TOKEN!=='sensitive-value'||process.env.GH_TOKEN)process.exit(1)"]}}
}
function records(policy:Policy) {
  return readdirSync(policy.ledger).filter(f=>f.endsWith('.json'))
    .map(f=>readFileSync(join(policy.ledger,f),'utf8')).join('\n')
}
const signal = new AbortController().signal
const options = {skip:Number(process.versions.node.split('.')[0]) < 26}
test('policy-bound process handoff verifies read, revocation and audit without storing credentials',options,async t=>{
  const p=fixture(t)
  for (const patch of [{profile:'fixer' as const},{issue:9},{ttl:200},{purpose:'other'}])
    await assert.rejects(dispatch(p,{...p.assignment,...patch},signal))
  const extra={...p.assignment,generation:3}
  await assert.rejects(dispatch({...p,assignment:extra},extra,signal))
  assert.equal(records(p),'')
  assert.deepEqual(await dispatch(p,p.assignment,signal),{id:'trial',state:'exited'})
  const lock=join(p.ledger,'integration.lock'),file=join(p.ledger,'recovery')
  mkdirSync(lock)
  const rescue={broker:p,repo:p.assignment.repo,issue:p.assignment.issue,writer:'none',frozen:true}
  writeFileSync(file,JSON.stringify(rescue))
  await assert.rejects(recoverStopped(file))
  writeFileSync(file,JSON.stringify({...rescue,supervisorStopped:true,descendantsStopped:true}))
  assert.equal((await recoverStopped(file)).state,'revoked')
  assert(existsSync(lock))
  assert.equal((await recover(p)).state,'revoked')
  assert.match(records(p),/HTTP 401/)
  assert.doesNotMatch(records(p),/sensitive-value|untrusted memory/)
  await assert.rejects(dispatch(p,p.assignment,signal))
})
test('uncertain issuance prevents a second attempt even with a fresh runtime',options,async t=>{
  const p=fixture(t,true)
  await assert.rejects(dispatch(p,p.assignment,signal),/Reconcile issuance/)
  assert.deepEqual(await recover(p),{state:'issuance-unknown'})
  assert.match(records(p),/HTTP 503/)
  assert.doesNotMatch(records(p),/sensitive-value/)
  p.runtime.home+='-new'
  await assert.rejects(dispatch(p,p.assignment,signal),/policy mismatch/)
})

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

type Binding = {mode: 'github'|'sync'|'native', repo: string}
type Sync = {enabled:boolean, githubRepo:string|null, paused:unknown[], ready:boolean, warnings:unknown[]}
type Ref = {headRefName:string, headRefOid:string, baseRefName:string, baseRefOid:string}
type Snapshot = {
  binding: Binding, urls:string[], branch:string, sha:string, remoteSha:string,
  permission:boolean, sync?:Sync, pr?:Ref, mirror?:Ref, linked?:boolean, frozen?:boolean, predecessor?:string
}
function validateDestination(binding:Binding,urls:string[]) {
  const {mode,repo} = binding
  assert(['github','sync','native'].includes(mode) && /^[\w-]+\/[\w.-]+$/.test(repo), 'invalid binding')
  const native = mode === 'native'
  const host = native ? 'source.tanstack.com' : 'github.com'
  const path = (native ? '@' : '') + repo
  const origins = ['https://' + host + '/' + path, 'git@' + host + ':' + path]
  assert(urls.length === 2 && urls.every(url => origins.includes(url.replace(/\.git$/, ''))), 'ambiguous remote')
}
export function route(state:Snapshot, action:string) {
  const {binding, urls, branch, sha, remoteSha, permission, sync, pr, mirror} = state
  validateDestination(binding,urls)
  const {mode,repo} = binding
  const native = mode === 'native'
  assert(branch && /^[a-f0-9]{40}$/.test(sha) && sha === remoteSha, 'stale branch')
  assert(permission === true, 'permission unverified')
  if (native) assert(sync?.enabled === false && sync.githubRepo === null, 'import or sync')
  if (mode === 'sync') {
    assert(sync?.enabled === true && sync.ready === true && sync.githubRepo === repo &&
      sync.paused.length === 0 && sync.warnings.length === 0, 'unhealthy sync')
    if (!pr && !mirror && state.linked === undefined) {
      if (action === 'read') return {cli:'gh',repo,branch,sha,action}
      assert(action === 'issue-create' || action === 'pr-draft', 'item evidence required')
    } else {
      assert(state.linked === true && pr && mirror, 'unlinked item')
      for (const key of ['headRefName','headRefOid','baseRefName','baseRefOid'] as const)
        assert(pr[key] && pr[key] === mirror[key], 'mirror mismatch')
    }
  }
  if (pr) assert(pr.headRefName === branch && pr.headRefOid === sha &&
    /^[a-f0-9]{40}$/.test(pr.baseRefOid) && pr.baseRefName, 'PR mismatch')
  const cli = native ? 'src' : 'gh'
  if (action === 'read') return {cli,repo,branch,sha,action}
  assert(['issue-create','issue-edit','pr-draft','pr-ready'].includes(action), 'landing requires separate gates and release authorization')
  assert(state.frozen === false, 'freeze must be excluded')
  assert(/^\d+$/.test(branch) || (branch === 'main' && action === 'issue-create'), 'ticket only')
  if (action === 'pr-ready') {
    assert(pr, 'missing PR')
    const stacked = /^\d+$/.test(pr.baseRefName) && pr.baseRefName !== branch &&
      state.predecessor === pr.baseRefName
    assert(stacked || /^release-\d+-\d+-\d+$/.test(pr.baseRefName), 'verify ticket PR')
  }
  return {cli,repo,branch,sha,action}
}

function run(command:string, ...args:string[]) {
  const options = {encoding:'utf8', timeout:30000, stdio:'pipe'} as const
  if (command === 'src' && process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA
    assert(local && isAbsolute(local))
    const home = process.env.MISE_DATA_DIR ?? resolve(local,'mise')
    assert(isAbsolute(home))
    const shim = resolve(home,'shims/src.exe')
    const entry = resolve(local,'TanStackSource/bin/src.mjs')
    const target = existsSync(shim) ? shim : entry
    const rel = relative(process.cwd(),target)
    assert(isAbsolute(rel) || rel.startsWith('..\\'), 'untrusted launcher')
    return target === shim ? execFileSync(shim,args,options).trim() :
      execFileSync(process.execPath,[entry,...args],options).trim()
  }
  return execFileSync(command,args,options).trim()
}
const git = (...args:string[]) => run('git', ...args)
function bindingFor(url:string): Binding {
  const file = '.config/forge.json'
  assert(!git('diff','--name-only','HEAD','--',file), 'uncommitted binding')
  if (git('ls-files','--',file)) {
    const body = readFileSync(file,'utf8')
    const committed = execFileSync('git',['show','HEAD:' + file],{encoding:'utf8',timeout:30000})
    assert.equal(body.replaceAll('\r\n','\n'),committed.replaceAll('\r\n','\n'), 'uncommitted binding')
    return JSON.parse(body)
  }
  assert(!existsSync(file) && !git('status','--porcelain','--ignored','--',file), 'untracked binding')
  const match = /^(?:https:\/\/github\.com\/|git@github\.com:)([\w-]+\/[\w.-]+)$/.exec(url.replace(/\.git$/,''))
  assert(match, 'explicit binding required')
  return {mode:'github',repo:match[1]}
}
export function inspect() {
  assert.equal(git('rev-parse','--show-prefix'),'','run at repository root')
  assert.equal(git('remote'),'origin','multiple remotes need reconciliation')
  const urls = [git('remote','get-url','--all','origin'),git('remote','get-url','--push','--all','origin')]
  const binding = bindingFor(urls[0])
  const branch = git('symbolic-ref','--short','HEAD')
  const sha = git('rev-parse','HEAD')
  const {mode,repo} = binding
  validateDestination(binding, urls)
  const native = mode === 'native'
  if (mode !== 'github') assert(!process.env.SRC_HOST || process.env.SRC_HOST === 'source.tanstack.com')
  const defaultSha = git('ls-remote','--exit-code','origin','HEAD').split('\t')[0]
  assert(/^[a-f0-9]{40}$/.test(defaultSha))
  const entry = (ref:string) => git('ls-tree',ref,'--','.config/forge.json')
  assert.equal(entry(sha),entry(defaultSha),'binding differs from published default')
  const remoteSha = git('ls-remote','--exit-code','origin','refs/heads/'+branch).split('\t')[0]
  const snapshot: Snapshot = {binding,urls,branch,sha,remoteSha,permission:false}
  const info = JSON.parse(native ?
    run('src','repo','view',repo,'--json','nameWithOwner,objectFormat,viewerCanAdminister') :
    run('gh','repo','view','github.com/'+repo,'--json','nameWithOwner,viewerPermission'))
  assert.equal(info.nameWithOwner,repo)
  snapshot.permission = native ? info.objectFormat === 'sha1' && info.viewerCanAdminister === true :
    ['ADMIN','MAINTAIN','WRITE'].includes(info.viewerPermission)
  if (mode !== 'github') snapshot.sync = JSON.parse(run('src','github-sync','status','-R',repo,
    '--json','enabled,githubRepo,ready,paused,warnings'))
  return snapshot
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const snapshot = inspect()
    const evidence = process.argv[2] ? JSON.parse(readFileSync(process.argv[2],'utf8')) : {}
    const {linked,frozen,predecessor} = evidence
    const {mode,repo} = snapshot.binding
    const pull = (cli:string, number:unknown) => {
      assert(typeof number === 'number' && Number.isSafeInteger(number) && number > 0)
      const data = JSON.parse(run(cli,'pr','view',String(number),'-R',cli === 'gh' ? 'github.com/'+repo : repo,
        '--json','state,headRefName,headRefOid,baseRefName,baseRefOid'))
      assert.equal(data.state,'OPEN')
      assert.equal(git('ls-remote','--exit-code','origin','refs/heads/'+data.baseRefName).split('\t')[0],data.baseRefOid)
      return data
    }
    const pr = evidence.pr === undefined ? undefined : pull(mode === 'native' ? 'src' : 'gh',evidence.pr)
    const mirror = mode === 'sync' && evidence.mirror !== undefined ? pull('src',evidence.mirror) : undefined
    console.log(JSON.stringify(route({...snapshot,pr,mirror,linked,frozen,predecessor},process.argv[3] ?? 'read')))
  } catch {
    console.error('Unverified route. Stop writes and reconcile binding, permissions, refs and evidence.')
    process.exitCode = 1
  }
}

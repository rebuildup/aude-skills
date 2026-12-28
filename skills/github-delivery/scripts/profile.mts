import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {inspect,observe} from './route.mts'
import {protectedLane} from './workflows.mts'

type Policy = {
  mode:'native', repo:string, release:string, delivery:'github-delivery',
  data:'private-project', ciMilli:number, aiMicros:0, transcripts:false,
  isolation:'operator-only', repair:false, coordination:'observe'
}
type Base = {sha:string, jobs:string[]}
type Evidence = {release:Base, main:Base}
type Facts = {
  rules?:Parameters<typeof protectedLane>[1][], settings?:{requireCommitPins:boolean},
  billing?:{left:{ciMilli:number,aiMicros:number},overageEnabled:boolean}, runs?:unknown[]
}
export function reconcile(p:Policy, facts:Facts, refs:Record<string,string>, proof:Evidence) {
  assert(p.mode==='native' && p.delivery==='github-delivery' && /^[\w-]+\/[\w.-]+$/.test(p.repo))
  assert(/^release-\d+-\d+-\d+$/.test(p.release) && p.data==='private-project')
  assert(p.aiMicros===0 && p.transcripts===false && p.repair===false &&
    p.coordination==='observe' && p.isolation==='operator-only')
  assert(Number.isSafeInteger(p.ciMilli) && p.ciMilli>0)
  const left=facts.billing?.left?.ciMilli
  const capacity=facts.billing?.overageEnabled===false && typeof left==='number' &&
    Number.isSafeInteger(left) && left>=p.ciMilli
  function lane(base:string, evidence:Base) {
    const rule=facts.rules?.find(r=>r.pattern===base)
    if (!capacity || facts.settings?.requireCommitPins!==true || !rule ||
        !evidence || !/^[a-f0-9]{40}$/.test(evidence.sha) || refs[base]!==evidence.sha ||
        !protectedLane(base,rule,evidence.jobs)) return 'blocked'
    return 'hosted-candidate'
  }
  return {
    repo:p.repo, intake:'agent context + canonical issue', worker:'operator-only',
    ticket:lane(p.release,proof.release), freeze:lane('main',proof.main),
    reproduce:'local-repro', coordination:'plan-only', factory:'observe-only',
    guard:'local-required', hostedGuard:false, aiBudgetMicros:p.aiMicros,
    reviewRequired:facts.rules?.find(r=>r.pattern===p.release)?.requiredApprovals ?? null,
    observations:Array.isArray(facts.runs)?facts.runs.length:null, repair:false,
    production:false, authorized:false
  }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const route=inspect()
  if(route.cli==='gh') console.log(JSON.stringify(route))
  else {
    const policy=JSON.parse(readFileSync('.config/forge.json','utf8'))
    assert(policy.repo===route.repo)
    const proof=JSON.parse(readFileSync(0,'utf8'))
    const {facts,refs}=observe(route.repo,policy.release)
    console.log(JSON.stringify(reconcile(policy,facts,refs,proof)))
  }
}

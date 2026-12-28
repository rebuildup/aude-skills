import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

// Generate reviewable text only. The protected project owns the executable quality commands.
export function workflows(input:{release:string, shared:string, pin:string, trust:string}) {
  const {release,shared,pin,trust} = input
  assert(typeof release === 'string' && /^release-\d+-\d+-\d+$/.test(release))
  assert(typeof shared === 'string' && /^[\w-]+\/[\w-]+$/.test(shared))
  assert(typeof pin === 'string' && /^[a-f0-9]{40}$/.test(pin) && !/^0+$/.test(pin))
  assert(trust === 'private-isolated','no cache or private imports across trust boundaries')
  const header = "import {defineWorkflow,pullRequest} from '@tanstack-source/ci'\n"
  return {
    'jobs.ts': [
      "import {defineJob} from '@tanstack-source/ci'",
      "export const ticket = defineJob({steps:[",
      "  {name:'Prepare', run:'bun run prepare:ci', cache:{",
      "    inputs:['.source/**','.config/**','package.json','bun.lock','src/**','scripts/**','tsconfig*.json'],",
      "    outputs:['dist']}},",
      "  {name:'Contract', run:'bun run guard:ci && bun run test:scope'}",
      "]})",''
    ].join('\n'),
    'verify.ts': header + "import {ticket} from 'src:" + shared + "@" + pin + "/jobs.ts'\n" +
      "export default defineWorkflow('verify',{on:[pullRequest({branches:['" + release + "']})]}).job('ticket',ticket)\n",
    'freeze.ts': header + "export default defineWorkflow('freeze',{on:[pullRequest({branches:['main']})]})" +
      ".job('quality',{steps:[{name:'Full',run:'bun run prepare:ci && bun run guard:ci && bun run quality:full'}]})\n"
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(workflows(JSON.parse(readFileSync(0,'utf8')))))

type Rule = {pattern:string,requirePull:boolean,requiredChecks:string[],requiredApprovals?:number,
  requireUpToDate:boolean,skippedCountsAsPassed:boolean}
export function protectedLane(base:string,rule:Rule,baseJobs:string[]) {
  const check = base === 'main' ? 'freeze/quality' : 'verify/ticket'
  return (base === 'main' || /^release-\d+-\d+-\d+$/.test(base)) && rule.pattern === base &&
    rule.requirePull === true && rule.requireUpToDate === true && rule.skippedCountsAsPassed === false &&
    Array.isArray(rule.requiredChecks) && rule.requiredChecks.includes(check) &&
    Array.isArray(baseJobs) && rule.requiredChecks.every(name=>baseJobs.includes(name))
}

// Run locally or on a disposable branch before selecting hosted guard execution.
export function guardProbe(base:string,branch='guard-probe') {
  assert(typeof base==='string' && /^[a-f0-9]{40}$/.test(base) && !/^0+$/.test(base))
  assert(typeof branch==='string' && /^guard-probe(-[0-9]+)?$/.test(branch))
  return [
    "import {defineWorkflow,push} from '@tanstack-source/ci'",
    "export default defineWorkflow('preflight',{on:[push({branches:['"+branch+"']})]}).job('tools',{steps:[",
    " {name:'Runtime',run:'node --version && bun --version && git --version'},",
    " {name:'Guard',run:'guard --version && guard check --base "+base+"'}",
    "]})",''
  ].join('\n')
}

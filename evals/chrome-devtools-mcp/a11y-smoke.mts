import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createInterface } from 'node:readline';
import { once } from 'node:events';

const html = '<!doctype html><html lang="en"><title>A11y smoke</title><button id="save">Save draft</button><button id="unnamed"><svg aria-hidden="true" width="16" height="16"><circle cx="8" cy="8" r="4"/></svg></button><p role="status" id="state">Not saved</p><script>save.onclick=()=>state.textContent="Saved draft"</script></html>';
const site = createServer((_req, res) => {
  res.writeHead(200, {'content-type':'text/html; charset=utf-8'});
  res.end(html);
});
site.listen(0, '127.0.0.1');
await once(site, 'listening');
const addr = site.address();
assert.ok(addr && typeof addr !== 'string');
const url = 'http://127.0.0.1:' + addr.port + '/';
const bin = process.env.MCP_BIN;
assert.ok(bin, 'MCP_BIN must identify the pinned installed executable');
const child = spawn(bin, ['--headless','--isolated','--no-usage-statistics','--no-performance-crux'], {stdio:['pipe','pipe','inherit']});
let id = 0;
type Reply = { id?: number; error?: unknown; result?: unknown };
type Pending = { resolve: (value: unknown) => void; reject: (reason: unknown) => void; timer: ReturnType<typeof setTimeout> };
type Tool = { name: string; inputSchema: { properties?: Record<string, unknown> } };
type ToolResult = { isError?: boolean; content?: {type: string; text?: string}[] };
const pending = new Map<number, Pending>();
const rl = createInterface({input:child.stdout});
rl.on('line', line => {
  let message: Reply;
  try { message = JSON.parse(line) as Reply; } catch { return; }
  if (typeof message.id !== 'number') return;
  const entry = pending.get(message.id);
  if (!entry) return;
  pending.delete(message.id);
  clearTimeout(entry.timer);
  if (message.error) entry.reject(new Error(JSON.stringify(message.error)));
  else entry.resolve(message.result);
});
child.on('error', e => {
  for (const p of pending.values()) { clearTimeout(p.timer); p.reject(e); }
  pending.clear();
});
function send(method: string, params: Record<string, unknown>): Promise<unknown> {
  const n = ++id;
  return new Promise((resolve,reject) => {
    const timer = setTimeout(() => {pending.delete(n); reject(new Error(method+' timeout'));}, 45000);
    pending.set(n,{resolve,reject,timer});
    child.stdin.write(JSON.stringify({jsonrpc:'2.0',id:n,method,params})+'\n');
  });
}
const notify = (method: string,params: Record<string, unknown>) => child.stdin.write(JSON.stringify({jsonrpc:'2.0',method,params})+'\n');
function text(result: ToolResult) {
  assert.ok(!result.isError, JSON.stringify(result));
  return result.content?.filter(x=>x.type==='text').map(x=>x.text).join('\n') ?? '';
}
try {
  const init = await send('initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'aude-mcp-smoke',version:'1'}}) as {serverInfo: unknown};
  console.log('MCP identity:', JSON.stringify(init.serverInfo));
  notify('notifications/initialized',{});
  const tools = (await send('tools/list',{}) as {tools: Tool[]}).tools;
  const schema = (name: string) => {const t=tools.find(x=>x.name===name); assert.ok(t,'missing '+name); return t.inputSchema;};
  for (const name of ['new_page','list_pages','take_snapshot','press_key']) schema(name);
  const call = async (name: string,args: Record<string, unknown>) => text(await send('tools/call',{name,arguments:args}) as ToolResult);
  await call('new_page',{url});
  const pages = await call('list_pages',{});
  const line = pages.split('\n').find(x=>x.includes(url));
  assert.ok(line,pages);
  const match = line.match(/(?:^|\s)(\d+)\s*:/);
  assert.ok(match,line);
  const pageId = Number(match[1]);
  const onPage = (name: string,args: Record<string, unknown>={}) => call(name,{...args,...(schema(name).properties?.pageId?{pageId}:{})});
  const before = await onPage('take_snapshot');
  console.log(before);
  assert.match(before,/button\s+"Save draft"/i);
  assert.match(before,/^\s*uid=\S+\s+button(?:[ \t]+"")?[ \t]*$/im);
  assert.match(before,/Not saved/);
  await onPage('press_key',{key:'Tab'});
  await onPage('press_key',{key:'Enter'});
  const after = await onPage('take_snapshot');
  console.log(after);
  assert.match(after,/Saved draft/);
  assert.doesNotMatch(after,/Not saved/);
  console.log('PASS: live MCP snapshot, named/unnamed controls, keyboard activation and readback.');
} finally {
  rl.close();
  child.stdin.end();
  child.kill();
  site.close();
}

import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';
import { verify } from '../site/solver.js';
import { exercisePeer } from './peer.mjs';

const publicDir=fileURLToPath(new URL('../site/',import.meta.url));
const prefix='/offcut-network/site/';
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json',
  '.css':'text/css','.svg':'image/svg+xml','.mjs':'text/javascript'};

// Use the deployment subpath and two distinct origins. Bind only to loopback.
async function serve() {
  const requests=[];
  const server=createServer(async (req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname;
    requests.push({path,auth:!!req.headers.authorization});
    let file=path.slice(prefix.length);
    if (!file || file.endsWith('/')) file+='index.html';
    if (!path.startsWith(prefix)) { res.writeHead(404).end(); return; }
    try {
      const data=await readFile(join(publicDir,file));
      res.writeHead(200,{'Access-Control-Allow-Origin':'*','Content-Type':mime[extname(file)]||'text/plain'});
      res.end(data);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port+prefix;
  return {url,server,requests};
}

const publisher=await serve(), caller=await serve();
const browser=await chromium.launch();
const errors=[];
const p=await browser.newPage({viewport:{width:1440,height:900}});
p.on('pageerror',e=>errors.push(e.message));
p.setDefaultTimeout(5000);
const origins=new Set([publisher,caller].map(s=>new URL(s.url).origin));
await p.route('**/*',route=>{
  const url=new URL(route.request().url());
  if (origins.has(url.origin) || url.protocol==='blob:') return route.continue();
  errors.push('Unexpected network access to '+url.host);
  return route.abort();
});
const text=selector=>p.locator(selector).innerText();
const job=()=>p.evaluate(()=>JSON.parse(sessionStorage.getItem('offcut.job.v1')));
async function exportFile(selector) {
  const [d]=await Promise.all([p.waitForEvent('download'),p.click(selector)]);
  return readFile(await d.path(),'utf8');
}

try {
  // Keep the manifest in flight until the cut planner has rendered.
  let releaseManifest;
  const manifest=new Promise(resolve=>{ releaseManifest=resolve; });
  await p.route(publisher.url+'agent-manifest.json',async route=>{
    await manifest;
    return route.continue();
  },{times:1});
  await p.goto(publisher.url,{waitUntil:'domcontentloaded'});
  await p.waitForSelector('#export:enabled');
  assert.ok(await p.locator('#ask').isDisabled());
  releaseManifest();
  await p.waitForSelector('#ns-key',{state:'attached'});
  assert.match(await text('.stats'),/\$168/);
  assert.deepEqual(await p.locator('[data-piece]').count(),4);
  await p.click('#ask');
  assert.match(await text('#agent-app'),/5 website actions connected/);
  assert.match(await text('#receipt-bar'),/2440 × 1220 mm/);
  // The model settings form reloads the page on save.
  await p.reload();
  await p.waitForSelector('#ns-key');
  await p.focus('#ns-key');
  await p.keyboard.press('Escape');
  assert.ok(await p.locator('#assistant').isHidden());
  await p.reload();
  await p.waitForSelector('#ask:enabled');
  assert.ok(await p.locator('#assistant').isHidden());
  await p.route(publisher.url+'chat.js',route=>route.abort(),{times:1});
  await p.reload();
  await p.click('#ask');
  assert.match(await text('#agent-app'),/Chat could not load/);
  assert.ok(await p.locator('#export').isEnabled());
  await p.click('#agent-app button');
  await p.waitForSelector('#ns-key');
  await p.click('#close-agent');
  console.log('PASS · subfolder boot, delayed chat, reload, close, failed module recovery and five actions');
  await p.click('[data-locate="1"]');
  assert.equal(await text('.tabs .active'),'Sheet 2');
  await p.click('[data-piece="B2"]');
  assert.match(await text('#readout'),/B2/);
  await p.click('#steps');
  await p.click('#next');
  assert.match(await text('.walk'),/Cut 2/);
  await p.click('#prev');
  await p.click('#steps');
  console.log('PASS · part location, selectable diagram and cut navigation');
  await p.click('#compare');
  assert.match(await text('#decisionTitle'),/\$84/);
  await p.click('#approval summary');
  const trace=await text('#approval ol');
  for (const action of ['website_read_job','website_compare_options','stock_scout',
    'website_verify_layout','cut_auditor']) assert.ok(trace.includes(action+' · ok'));
  await p.click('#decline');
  await p.waitForSelector('#compare:enabled');
  assert.match(await text('.stats'),/\$168/);
  assert.equal(await job(),null);
  console.log('PASS · three-agent graph and five traced reads or handoffs, refusal leaves no saved job');
  await p.click('#compare');
  await p.click('#confirm');
  await p.waitForSelector('[data-board="2"]');
  assert.match(await text('.stats'),/81\.7%/);
  assert.match(await text('.stats'),/\$84/);
  assert.equal((await job()).mode,'reuse');
  await p.reload();
  await p.waitForSelector('[data-board="2"]');
  const stale=await p.evaluate(async()=>{
    const {adopt}=await import('./job.js');
    return adopt({mode:'fresh',revision:1});
  });
  assert.equal(stale.ok,false);
  assert.equal((await job()).mode,'reuse');
  console.log('PASS · explicit approval, saved layout, reload and stale revision refusal');
  await p.click('#export');
  const csv=await exportFile('#csv');
  assert.equal(csv.trim().split('\n').length,18);
  const packet=await exportFile('#packet');
  assert.equal((packet.match(/<section>/g)||[]).length,3);
  const proof=JSON.parse(await exportFile('#proof'));
  assert.deepEqual(verify(proof.job,proof.plan),proof.checked);
  await p.click('#edit [data-close]');
  console.log('PASS · 17-cut CSV, print file and independently replayed JSON');
  await p.click('#settings');
  await p.fill('[name=price]','72.50');
  await p.click('#new-scrap');
  assert.equal(await p.locator('.stock-row').count(),3);
  await p.locator('[data-remove]').last().click();
  await p.click('#edit .solid');
  assert.equal((await job()).stock.price,72.5);
  await p.click('#add');
  await p.fill('[name=name]','<img onerror=bad()>');
  await p.fill('[name=w]','5000');
  await p.click('#edit .solid');
  assert.ok(await p.locator('#export').isDisabled());
  assert.match(await text('#preview'),/No layout/);
  assert.equal(await p.locator('#list img').count(),0);
  await p.click('[data-edit="5"]');
  await p.click('#delete');
  await p.click('#reset');
  await p.click('#edit .solid');
  assert.match(await text('.stats'),/\$168/);
  console.log('PASS · inventory editing, price, infeasible part, text escaping, deletion and reset');
  for (const [width,height] of [[320,720],[390,844],[768,950],[1024,768],[1280,720],[1440,900]]) {
    await p.setViewportSize({width,height});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Horizontal overflow at '+width);
    if (width===390) {
      await p.click('#compare');
      await p.click('#decline');
      await p.click('#ask');
      assert.ok(await p.locator('#ns-key').isVisible());
      await p.click('#close-agent');
    }
  }
  console.log('PASS · six viewport sizes, mobile approval and model controls');
  await p.goto(caller.url+'partner/');
  await p.click('#kit summary');
  await p.fill('#base',publisher.url);
  const prior=publisher.requests.length;
  await p.click('#quote');
  await p.waitForSelector('#receipt code');
  assert.match(await text('#receipt'),/\$38/);
  assert.equal(await text('#receipt code'),'Bridge tools · quote_parts');
  assert.ok(publisher.requests.slice(prior).some(r=>r.path.endsWith('/bridge/action-bridge.html')));
  await p.uncheck('[name=reuse]');
  await p.click('#quote');
  await p.waitForSelector('#receipt code');
  assert.match(await text('#receipt'),/\$76/);
  const refusal=await p.evaluate(async target=>{
    const {ActionBridgeClient}=await import('../runtime/action-transport.js');
    const c=new ActionBridgeClient(target+'bridge/action-bridge.html','Offcut');
    try {
      await c.connect();
      await c.request('execute',{name:'read_job',args:{},requestId:crypto.randomUUID()});
      return 'unexpected access';
    } catch (e) { return e.message; }
    finally { c.dispose(); }
  },publisher.url);
  assert.match(refusal,/not exposed/);
  console.log('PASS · second origin quotes $38 vs $76 and cannot read the open job');
  await exercisePeer(p,publisher,caller);
  assert.ok(!publisher.requests.some(r=>r.auth));
  assert.deepEqual(errors,[]);
  console.log('PASS · no publisher auth headers, uncaught errors or external requests');
} finally {
  await browser.close();
  publisher.server.close();
  caller.server.close();
}

// Optional real-inference check for the sample job. Start serve.py on port 48124
// and an OpenAI-compatible local model server on 48126. No remote calls allowed.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser=await chromium.launch();
const page=await browser.newPage();
const requests=[];
try {
  await page.route('**/*', route=>{
    const url=new URL(route.request().url());
    if (!['http://127.0.0.1:48124','http://127.0.0.1:48126'].includes(url.origin))
      return route.abort();
    if (url.pathname==='/v1/chat/completions') requests.push(route.request().postDataJSON());
    return route.continue();
  });
  await page.goto('http://127.0.0.1:48124/');
  const result=await page.evaluate(async modelOverride=>{
    const {Engine}=await import('./runtime/index.js');
    const engine=new Engine({originUrl:location.origin,routerOverride:'http://127.0.0.1:48126/v1',
      byokKey:'loopback-only',modelOverride});
    await engine.loadTop();
    const tools=[];
    engine.trace.addEventListener('event',({detail:d})=>{
      if (d.phase==='end' && d.kind==='tool' && d.status==='ok') tools.push(d.tool);
    });
    const text=await engine.run('What are the exact current dimensions and prices of one new sheet in my current workshop job? Use the website_read_job tool before answering.');
    return {tools,text};
  },process.argv[2] || 'default_model');
  assert.ok(requests.length>=2);
  assert.ok(requests[1].messages.some(m=>m.role==='tool' && m.name==='website_read_job' &&
    JSON.parse(m.content).result.newSheet.widthMM===2440));
  assert.ok(result.tools.includes('website_read_job'));
  for (const n of ['2440','1220','84']) assert.ok(result.text.replaceAll(',','').includes(n));
  console.log('PASS · real loopback model · '+requests.length+' streamed requests · '+result.tools.join(', '));
  console.log(result.text);
} finally { await browser.close(); }

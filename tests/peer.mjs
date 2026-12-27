// A second agent site. Script just its inference replies in this test. The
// runtime, manifest resolution, consent, bridge and solver are all real.
import assert from 'node:assert/strict';

export async function exercisePeer(page,publisher,caller) {
  const first=new URL(caller.url).origin;
  const second=new URL(publisher.url).origin;
  const root=first+'/kit/';
  const manifest={
    networks:[{name:'kit',front_man:'shop',hocon:'./kit.network.json'}],
    llm_router:{base_url:first+'/model',byok_router:first+'/model',mock:false},
    peer_policy:{mode:'closed'},allowed_peers:[second]
  };
  const network={
    llm_config:{model_name:'fixture'}, max_steps:8,
    tools:[{name:'shop',instructions:'Quote a shelf kit by calling offcut.',
      function:{description:'Calculate shelf prices',parameters:{type:'object',properties:{request:{type:'string'}}}},
      tools:[publisher.url+'offcut']}]
  };
  const files={'agent-manifest.json':manifest,'kit.network.json':network,'links.json':{version:1,networks:{kit:{}}}};
  await page.route(root+'**',r=>r.fulfill({json:files[r.request().url().slice(root.length)]}));
  const modelCalls=[];
  await page.route(first+'/model/chat/completions',route=>{
    const body=route.request().postDataJSON();
    const tools=body.tools?.map(t=>t.function.name)||[];
    const receipt=body.messages.find(m=>m.role==='tool');
    const quote={parts:[{w:620,h:290,q:4}],stock:{w:1220,h:610,price:38},scraps:[{w:635,h:600}],kerf:3,rotate:false};
    const name=tools.find(n=>n.endsWith('_offcut') || n==='stock_scout' || n==='website_quote_parts');
    const args=name==='website_quote_parts'?quote:{request:'Quote four shelves using the supplied dimensions.'};
    const delta=receipt?{content:receipt.content}:{tool_calls:[{id:'call1',type:'function',index:0,
      function:{name,arguments:JSON.stringify(args)}}]};
    modelCalls.push({tools,receipt:receipt?.content,auth:!!route.request().headers().authorization});
    const chunk=JSON.stringify({model:'fixture',choices:[{index:0,delta,finish_reason:receipt?'stop':'tool_calls'}]});
    return route.fulfill({contentType:'text/event-stream',body:'data: '+chunk+'\n\ndata: [DONE]\n\n'});
  });
  const run=decision=>page.evaluate(async({root,decision,peer})=>{
    const {Engine}=await import('../runtime/index.js');
    const engine=new Engine({originUrl:root,byokKey:'loopback-fixture'});
    await engine.loadTop();
    const approvals=[];
    engine.onConsent=async info=>{ approvals.push(info.peerOrigin); return decision; };
    const text=await engine.run('Quote four shelves.',{slyData:{privateNote:'never-transmit-this'}});
    const crossings=engine.trace.events.filter(d=>d.kind==='remote_call' && d.phase==='start');
    const denied=[];
    if (decision==='allow') for (const ref of [root+'unknown',peer+'unknown']) {
      try { await engine.resolveRemote(ref,[],null,engine.top.manifest); }
      catch (e) { denied.push(e.message); }
    }
    return {text,approvals,privateFields:crossings.map(d=>Object.keys(d.requestPayload.sly_data||{})),denied};
  },{root,decision,peer:publisher.url});
  // Declining must prevent every request to the other origin.
  const before=publisher.requests.length;
  const no=await run('decline');
  assert.equal(no.approvals.length,1);
  assert.equal(publisher.requests.length,before);
  assert.match(no.text,/declined/);
  modelCalls.length=0;
  const yes=await run('allow');
  assert.equal(yes.approvals.length,1);
  assert.deepEqual(yes.privateFields,[[]]);
  assert.ok(yes.denied.some(msg=>/Policy/.test(msg)));
  assert.ok(yes.denied.some(msg=>/No published network/.test(msg)));
  assert.ok(modelCalls.every(m=>m.auth));
  assert.ok(modelCalls.some(m=>m.tools.includes('website_quote_parts')));
  assert.ok(modelCalls.some(m=>m.receipt?.includes('"savedUSD":38')));
  assert.ok(!JSON.stringify(modelCalls).includes('never-transmit-this'));
  files['kit.network.json']={...network,tools:[...network.tools,...network.tools]};
  const checks=await page.evaluate(async({root,peer})=>{
    const {Engine}=await import('../runtime/index.js');
    const {RemoteRegistry}=await import('../runtime/remote.js');
    const {consumeRemoteBudget}=await import('../runtime/runner.js');
    const engine=new Engine({originUrl:root});
    let invalid, cycle;
    const {checkIdentity}=await import('../network.js');
    try { checkIdentity(await engine.loadTop()); }
    catch (error) { invalid=error.message; }
    const {key}=RemoteRegistry.peerOf(peer+'offcut',root);
    try { await engine.resolveRemote(peer+'offcut',[key],null,engine.top.manifest); }
    catch (error) { cycle=error.code; }
    const over=consumeRemoteBudget({deadline:Date.now()+1000,remoteCalls:1,maxRemoteCalls:1},key);
    return {invalid,cycle,over};
  },{root,peer:publisher.url});
  assert.match(checks.invalid,/duplicate|validation/i);
  assert.equal(checks.cycle,'COMPOSITION_CYCLE');
  assert.match(checks.over,/limit/);
  console.log('PASS · invalid graph, cyclic delegation and exhausted remote budget refused');
  console.log('PASS · peer delegation after consent, private context denied, caller router preserved, unknown network and denied origin rejected');
}

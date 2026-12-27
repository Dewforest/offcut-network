import { Engine } from './runtime/index.js';
import { checkIdentity } from './network.js';

// A bounded, deterministic policy for the two visible commands. Runs the same
// graph, validators and action registry as chat without choosing a model or key.
export async function runLocal(command, confirm, onTrace) {
  const engine = new Engine({originUrl:new URL('./',import.meta.url).href});
  checkIdentity(await engine.loadTop());
  engine.onActionConfirm = confirm;
  engine.trace.addEventListener('event', ({detail}) => {
    if (detail.kind==='tool' && detail.phase==='end') onTrace(detail.tool,detail.status);
  });
  engine.top.llm = {baseUrl:'local:cut-policy', chat({tools,messages}) {
    const available = name => tools.some(t=>t.function.name===name);
    const receipts = messages.filter(m=>m.role==='tool');
    const call = (name,args={}) => {
      if (!available(name)) throw Error('Missing capability: '+name);
      return {toolCalls:[{id:crypto.randomUUID(), type:'function',
        function:{name,arguments:JSON.stringify(args)}}]};
    };
    const finish = value => ({content:JSON.stringify(value),toolCalls:[]});
    function read(name) {
      const line = receipts.find(m=>m.name===name);
      if (!line) return null;
      const receipt = JSON.parse(line.content);
      if ('text' in receipt) return JSON.parse(receipt.text);
      if (receipt.status==='cancelled') return {ok:false,reason:'Kept the current layout.'};
      if (receipt.status!=='succeeded') throw Error(receipt.error || 'Unknown result. Check the current layout.');
      if (!receipt.result.ok) throw Error(receipt.result.reason);
      return receipt.result;
    }
    if (available('website_compare_options'))
      return receipts.length ? finish(read('website_compare_options')) : call('website_compare_options');
    if (available('website_verify_layout'))
      return receipts.length ? finish(read('website_verify_layout')) : call('website_verify_layout',{mode:command.mode});
    const current = read('website_read_job');
    if (!current) return call('website_read_job');
    if (command.revision!==current.revision) throw Error('Job changed. Run a new comparison.');
    const options = read('stock_scout');
    if (!options) return call('stock_scout',{request:'Compare the current cut list.'});
    const verified = read('cut_auditor');
    if (!verified) return call('cut_auditor',{request:'Verify '+command.mode+' and list assignments.'});
    if (verified.revision!==options.revision || options.revision!==current.revision ||
        verified.priceUSD!==options[command.mode]?.priceUSD) throw Error('Estimates changed. Run a new comparison.');
    if (!command.apply) return finish({current, options, verified});
    return receipts.some(r=>r.name==='website_adopt_plan')
      ? finish(read('website_adopt_plan'))
      : call('website_adopt_plan',{revision:current.revision,mode:command.mode});
  }};
  return JSON.parse(await engine.run(command.apply?'Adopt verified plan':'Compare materials'));
}

import { compare } from './solver.js';
import { job, audit, adopt } from './job.js';
import { object, quote } from './quote.js';

const mode = {type:'string', enum:['fresh','reuse']};
export function registerActions(actions) {
  actions.register({
    name:'read_job', effect:'read', inputSchema:object({}),
    description:'Read current mode, revision, offcuts, kerf and anonymous parts in mm. The purchase size and price are in newSheet only. Row codes A, B etc. identify the parts, in order. Read before comparing or adopting.',
    execute:()=>({ok:true, revision:job.revision, mode:job.mode, scraps:job.scraps,
      kerf:job.kerf, rotate:job.rotate, parts:job.parts.map(({w,h,q},i)=>({id:String.fromCharCode(65+i), w,h,q})),
      newSheet:{widthMM:job.stock.w,heightMM:job.stock.h,priceUSD:job.stock.price}})
  });
  actions.register({
    name:'compare_options', effect:'read', inputSchema:object({}),
    description:'Compare the current neutral, fresh-only baseline and the best reuse option found. USD for full new sheets only. Report null as no layout found. Returns job revision.',
    execute:()=>({ok:true, revision:job.revision, ...compare(job)})
  });
  actions.register({
    name:'verify_layout', effect:'read', inputSchema:object({mode}),
    description:'Replay the cut sequence, check kerf and grain, match each part once and reconcile area in square mm. Return revision, price, certificate and board assignments. No machine-safety guarantees.',
    execute:({mode})=>audit(mode)
  });
  actions.register({
    name:'adopt_plan', effect:'irreversible', inputSchema:object({mode, revision:{type:'integer', minimum:1}}),
    description:'On explicit request replace this tab’s current layout with fresh or reuse. Provide the latest verified revision. The visitor must approve. No purchases are made.',
    execute:adopt
  });
  actions.register(quote);
}

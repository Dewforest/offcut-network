import { compare, solve, verify } from './solver.js';

export const object = properties => ({type:'object', properties, required:Object.keys(properties), additionalProperties:false});
const length = {type:'integer', minimum:1, maximum:5000};
const dims = {w:length, h:length};

export const quote = {
  name:'quote_parts',
  description:'Stateless quote for a supplied rectangular cut list, independent of the visible project. All lengths in whole mm, w along grain, h across. q is quantity, price is USD per new sheet. Supply [] for no scraps and false to forbid rotation. At most 64 pieces total. Returns both quotes and replayed reuse geometry if feasible.',
  effect:'read',
  inputSchema:object({
    stock:object({...dims, price:{type:'number', minimum:0, maximum:9999}}),
    scraps:{type:'array', maxItems:8, items:object(dims)},
    parts:{type:'array', minItems:1, maxItems:16, items:object({...dims, q:{type:'integer', minimum:1, maximum:32}})},
    kerf:{type:'integer', minimum:0, maximum:20}, rotate:{type:'boolean'}
  }),
  execute(args) {
    const job = {...args, parts:args.parts.map((p,i) => ({...p, name:String.fromCharCode(65+i)}))};
    try {
      const options = compare(job);
      const plan = solve(job,true);
      if (!plan) return {ok:false, reason:'No feasible layout found for these dimensions.'};
      const certificate = verify(job,plan);
      return {ok:true, ...options, certificate,
        placements:plan.boards.map(b => ({source:b.label, pieces:b.parts}))};
    } catch (error) {
      return {ok:false, reason:error.message};
    }
  }
};

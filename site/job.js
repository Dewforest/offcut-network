import { example, validate, solve, verify } from './solver.js';

const saved = sessionStorage.getItem('offcut.job.v1');
export let job = saved ? JSON.parse(saved) :
  { ...structuredClone(example), title:'Record console', mode:'fresh', revision:1 };
export const changes = new EventTarget();

export function replace(next) {
  validate(next);
  const updated = {...next, revision:job.revision+1};
  sessionStorage.setItem('offcut.job.v1', JSON.stringify(updated));
  job = updated;
  changes.dispatchEvent(new Event('change'));
}

export function audit(mode) {
  const plan = solve(job,mode==='reuse');
  if (!plan) return {ok:false, reason:'No layout found. Check dimensions, grain and kerf.'};
  const certificate = verify(job,plan);
  return {ok:true, revision:job.revision, mode, certificate, priceUSD:plan.price,
    sheets:plan.boards.map(b=>({source:b.label, pieces:b.parts.map(p=>p.code)}))};
}

export function adopt({mode,revision}) {
  if (revision!==job.revision) return {ok:false,reason:'The job changed. Compare the latest version again.'};
  const report = audit(mode);
  if (!report.ok) return report;
  if (job.mode!==mode) replace({...job,mode});
  return {ok:true, mode, revision:job.revision, priceUSD:report.priceUSD};
}

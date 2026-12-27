import { readFile } from 'node:fs/promises';
import { deepStrictEqual } from 'node:assert';
import { verify } from './site/solver.js';

if (process.argv.length!==3) {
  console.error('Usage: node verify.mjs offcut-plan.json');
  process.exitCode=2;
} else {
  try {
    const {job,plan,checked}=JSON.parse(await readFile(process.argv[2],'utf8'));
    const replay=verify(job,plan);
    deepStrictEqual(replay,checked,'Area certificate differs from the replay.');
    console.log('PASS · '+replay.parts+' pieces · '+replay.cuts+' cuts · $'+plan.price+' in new sheets');
    console.log(replay.products+' parts + '+replay.kerfLoss+' kerf + '+replay.spare+' remainder = '+replay.stock+' mm²');
  } catch (error) {
    console.error('Invalid plan. '+error.message);
    process.exitCode=1;
  }
}

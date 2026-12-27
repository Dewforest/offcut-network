import { example, solve, compare, verify } from './solver.js';
import { job, replace, changes, audit } from './job.js';
import { el, icon, esc, money, dims, count, tag, id, download } from './ui.js';
import { checkIdentity } from './network.js';
import { diagram, packet, lineText } from './map.js';

const edit = el('#edit');
const approval = el('#approval');
const assistant = el('#assistant');
const ask = el('#ask');
const active = (yes) => yes?' class="active" aria-pressed="true"':' aria-pressed="false"';
const close = '<button type="button" class="square plain" aria-label="Close" data-close>'+icon('close')+'</button>';
let plan, boardIndex=0, step=null, selected=null, timer;

function toast(message) {
  const note=el('#toast');
  note.textContent=message;
  note.hidden=false;
  clearTimeout(timer);
  timer=setTimeout(()=>note.hidden=true,4200);
}

function show(title, body, submit, label='Save changes') {
  edit.innerHTML='<form><div class="bar"><h2>'+title+'</h2>'+close+'</div>'+body+
    '<p class="error" role="alert"></p>'+(submit?'<div class="actions"><button class="plain" type="button" data-close>Cancel</button>'+
    '<button class="solid">'+label+'</button></div>':'')+'</form>';
  edit.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>edit.close());
  edit.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    try {
      if (submit) submit(new FormData(e.currentTarget));
      edit.close();
    } catch (error) { edit.querySelector('.error').textContent=error.message; }
  };
  edit.showModal();
}

function field(label,key,value,max=5000,min=1,step=1) {
  return '<label>'+label+'<input name="'+key+'" type="number" required min="'+min+'" max="'+max+
    '" step="'+step+'" value="'+value+'"></label>';
}

function rename() {
  show('Project name','<label>Name<input name="title" maxlength="40" value="'+esc(job.title)+'" required></label>',d=>{
    if (!d.get('title').trim()) throw Error('Enter a project name.');
    replace({...job,title:d.get('title').trim()});
  });
}

function editPart(index) {
  const p=job.parts[index] || {name:'',w:600,h:300,q:1};
  show((p.name?'Edit part ':'Add part ')+id(index),
    '<label>Part name<input name="name" value="'+esc(p.name)+'" required maxlength="30"></label><div class="fields">'+
    field('Width (mm)','w',p.w)+field('Height (mm)','h',p.h)+field('Quantity','q',p.q,32)+'</div>'+
    '<p class="hint">Width follows the sheet grain. Edit rotation in Material.</p>'+
    (p.name && job.parts.length>1?'<button type="button" id="delete" class="plain danger">'+icon('trash')+'Remove part</button>':''),
    data=>{
      const parts=[...job.parts];
      parts[index]={name:data.get('name').trim(), w:+data.get('w'), h:+data.get('h'), q:+data.get('q')};
      replace({...job,parts});
    },p.name?'Save part':'Add part');
  if (el('#delete')) el('#delete').onclick=()=>{
    replace({...job,parts:job.parts.filter((_,i)=>i!==index)});
    edit.close();
  };
}

function offcutRow(r) {
  return '<div class="fields stock-row">'+field('Width (mm)','sw',r.w)+field('Height (mm)','sh',r.h)+
    '<button type="button" class="plain square" data-remove aria-label="Remove offcut">'+icon('trash')+'</button></div>';
}

function editStock() {
  show('Material & offcuts','<p class="hint">Measure usable stock of the same thickness and finish.</p>'+
    '<h3>New sheets</h3><div class="fields">'+field('Width (mm)','w',job.stock.w)+field('Height (mm)','h',job.stock.h)+
    field('Price (USD)','price',job.stock.price,9999,0,0.01)+'</div><div class="fields settings">'+
    field('Kerf (mm)','kerf',job.kerf,20,0)+
    '<label class="rotate"><input type="checkbox" name="rotate" '+(job.rotate?'checked':'')+'>Allow 90° rotation</label></div>'+
    '<h3>Saved offcuts</h3><div id="bin">'+job.scraps.map(offcutRow).join('')+'</div>'+
    '<button type="button" class="plain add" id="new-scrap">'+icon('plus')+'Add offcut</button>',
    data=>replace({...job,stock:{w:+data.get('w'),h:+data.get('h'),price:+data.get('price')},
      scraps:data.getAll('sw').map((w,i)=>({w:+w,h:+data.getAll('sh')[i]})),
      rotate:data.has('rotate'), kerf:+data.get('kerf')}));
  const bin=el('#bin');
  const add=el('#new-scrap');
  add.disabled=bin.children.length>=8;
  bin.onclick=e=>{
    if (!e.target.closest('[data-remove]')) return;
    e.target.closest('.fields').remove();
    add.disabled=false;
  };
  add.onclick=()=>{
    bin.insertAdjacentHTML('beforeend',offcutRow({w:900,h:300}));
    add.disabled=bin.children.length>=8;
    bin.lastElementChild.querySelector('input').focus();
  };
}

function drawList() {
  el('#list').innerHTML='<div class="bar"><h2 id="listhead">Cut list</h2><small>'+count(job.parts.reduce((n,p)=>n+p.q,0),'piece')+
    '</small></div><div class="part-grid labels"><span>Part</span><span>W × H (mm)</span><span>Qty</span></div>'+
    job.parts.map((p,i)=>'<div class="part-grid" data-part="'+i+'">'+
      '<button class="name plain" data-locate="'+i+'" aria-label="Locate '+esc(p.name)+'">'+tag(i)+'<span>'+esc(p.name)+'</span></button>'+
      '<span class="size">'+dims(p)+'</span><span class="qty">'+p.q+'</span>'+
      '<button data-edit="'+i+'" class="plain square" aria-label="Edit '+esc(p.name)+'">'+icon('edit')+'</button></div>').join('')+
    '<button class="plain add" id="add" '+(job.parts.length>=16?'disabled':'')+'>'+icon('plus')+'Add part</button>';
  el('#list').onclick=e=>{
    const btn=e.target.closest('button');
    if (!btn) return;
    if (btn.id==='add') return editPart(job.parts.length);
    if ('edit' in btn.dataset) return editPart(+btn.dataset.edit);
    if (!plan) return;
    const row=+btn.dataset.locate;
    boardIndex=plan.boards.findIndex(b=>b.parts.some(p=>p.row===row));
    step=null;
    selected=plan.boards[boardIndex].parts.find(p=>p.row===row).code;
    drawMap();
    if (innerWidth<861) el('#preview').scrollIntoView({block:'center'});
  };
  el('#material').innerHTML='<div class="bar"><h2 id="mathead">Material</h2><button id="settings" class="plain">'+
    icon('settings')+'Edit</button></div><div class="line"><span>'+icon('stock')+dims(job.stock)+' mm</span><b>'+
    money(job.stock.price)+' / sheet</b></div><div class="line"><span>'+icon('ruler')+job.kerf+
    ' mm kerf</span><span>'+(job.rotate?'Rotation allowed':icon('lock')+'Grain locked')+'</span></div>'+
    '<div class="scraps"><div class="labels">Saved offcuts · '+job.scraps.length+'</div>'+
    (job.scraps.map(r=>'<button class="chip">'+dims(r)+'</button>').join('')||'<button class="chip">+ Add offcut</button>')+'</div>';
  el('#settings').onclick=editStock;
  el('#material').querySelectorAll('.chip').forEach(b=>b.onclick=editStock);
}

function drawSummary() {
  const fresh=job.mode==='fresh';
  el('#summary').innerHTML='<div class="title"><div class="eyebrow"><span class="dot"></span>'+
    (fresh?'New sheets only':'Offcuts enabled')+'</div><h1>'+esc(job.title)+
    '<button id="rename" aria-label="Rename project" class="plain square">'+icon('edit')+'</button></h1></div>'+
    (plan?'<div class="stats"><div><strong>'+plan.bought+'</strong><span>New sheets</span></div>'+
      '<div><strong>'+plan.yield+'%</strong><span>Material yield</span></div>'+
      '<div><strong>'+money(plan.price)+'</strong><span>Sheet cost</span></div></div>':'');
  el('#rename').onclick=rename;
  el('#receipt-bar').textContent='Workshop · '+dims(job.stock)+' mm · '+money(job.stock.price)+' per sheet · '+
    (plan?'Verified layout: '+count(plan.bought,'new sheet')+' / '+money(plan.price):'Layout unavailable');
  const options = !fresh && plan ? compare(job) : null;
  const hasSavings=options?.savedUSD>0;
  const title=fresh?'Can your offcuts save a sheet?':hasSavings ? 'You saved '+money(options.savedUSD)+' on sheets.' : 'Offcut plan active';
  const subtitle=fresh?'Compare your cut list with '+count(job.scraps.length,'saved offcut')+'.':
    'Using '+count(plan?.reused || 0,'offcut')+'. '+(options?.fresh?'New sheets alone cost '+money(options.fresh.priceUSD)+'.':'');
  el('#offer').innerHTML='<div class="offer-art"><svg viewBox="0 0 68 58" aria-hidden="true"><g stroke="#bade9b" stroke-width="1.6" fill="none" stroke-linejoin="round">'+
    '<path d="M6 26 34 11l28 15-28 15zM6 26v7l28 15 28-15v-7M34 41v7M6 39l28 15 28-15"/>'+
    '<path d="M27 15 45 5l17 9-18 10z" fill="#bade9b"/><path d="M10 3v12m-6-6h12"/></g></svg></div>'+
    '<div><h3>'+title+'</h3><p>'+subtitle+'</p></div><button class="lime" id="compare">'+
    (fresh?'Find savings':'Review options')+icon('arrow')+'</button>';
  el('#compare').onclick=compareNow;
}

function highlight() {
  const board=plan.boards[boardIndex];
  const p=board.parts.find(p=>p.code===selected);
  el('#preview').querySelectorAll('[data-piece]').forEach(g=>g.classList.toggle('selected',g.dataset.piece===selected));
  el('#list').querySelectorAll('[data-part]').forEach(r=>r.classList.toggle('selected',+r.dataset.part===p?.row));
  if (step!==null) return;
  el('#readout').innerHTML=p ? '<span>'+tag(p.row)+esc(job.parts[p.row].name)+' · '+p.code+' · '+dims(p)+' mm'+
    (p.rotated?' · rotated':'')+'</span><span>x '+p.x+' · y '+p.y+' mm</span>' :
    '<span>'+icon('saw')+count(board.parts.length,'piece')+' · '+count(board.cuts.length,'cut')+'</span>'+
    '<span><span class="hatch"></span>Remainder</span><span class="grain">Grain '+icon('arrow')+'</span>';
}

function drawMap() {
  const preview=el('#preview');
  if (!plan) {
    preview.innerHTML='<div class="empty"><h2>No layout found</h2><p>Check sizes and kerf, allow rotation or add usable offcuts.</p><button class="solid">Edit material</button></div>';
    preview.querySelector('button').onclick=editStock;
    return;
  }
  const b=plan.boards[boardIndex];
  const sequence=step!==null && b.cuts.length;
  preview.innerHTML='<div class="toolbar"><div class="tabs">'+
    plan.boards.map((r,i)=>'<button data-board="'+i+'"'+active(i===boardIndex)+'>'+r.label+'</button>').join('')+
    '</div><button id="steps" '+(b.cuts.length?'':'disabled ')+
    'class="plain">'+icon(sequence?'saw':'list')+(sequence?'Layout':'Cut order')+'</button></div>'+
    '<div class="paper">'+diagram(job,b,'main',step)+'</div>'+
    (sequence?'<div class="walk"><button class="square subtle" id="prev" aria-label="Previous cut" '+(step===0?'disabled':'')+'>'+icon('left')+
    '</button><div><b>Cut '+(step+1)+' / '+b.cuts.length+' · '+b.cuts[step].code+'</b><div>'+
    lineText(b.cuts[step],job.kerf,step).split(' · ').slice(1).join(' · ')+'</div></div>'+
    '<button class="square subtle" id="next" aria-label="Next cut" '+(step===b.cuts.length-1?'disabled':'')+'>'+icon('right')+
    '</button></div>':'<div id="readout"></div>');
  preview.querySelectorAll('[data-board]').forEach(btn=>btn.onclick=()=>{
    boardIndex=+btn.dataset.board;
    step=selected=null;
    drawMap();
    preview.querySelector('.active').scrollIntoView({block:'nearest',inline:'nearest'});
  });
  preview.querySelectorAll('[data-piece]').forEach(g=>{
    const toggle=()=>{
      selected=selected===g.dataset.piece?null:g.dataset.piece;
      if (step!==null) { step=null; drawMap(); }
      else highlight();
    };
    g.onclick=toggle;
    g.onkeydown=e=>{ if (['Enter',' '].includes(e.key)) { e.preventDefault(); toggle(); } };
  });
  el('#steps').onclick=()=>{ step=sequence?null:0; selected=null; drawMap(); };
  if (sequence) {
    el('#next').onclick=()=>{step++; drawMap();};
    el('#prev').onclick=()=>{step--; drawMap();};
  }
  highlight();
}

function draw() {
  boardIndex=0;
  selected=step=null;
  plan=solve(job,job.mode==='reuse');
  if (plan) verify(job,plan);
  el('#export').disabled=!plan;
  drawList();
  drawSummary();
  drawMap();
}

function option(label,o,chosen) {
  return '<div class="option '+(chosen?'recommend':'')+'"><small>'+label+'</small>'+
    (o?'<strong>'+money(o.priceUSD)+'</strong><span>'+count(o.newSheets,'sheet')+' + '+count(o.offcuts,'offcut')+
    '</span><span>'+o.yieldPercent+'% yield · '+count(o.cuts,'cut')+'</span>':'<strong>—</strong><span>No layout found</span>')+'</div>';
}

function review(items,trace=[]) {
  const item=items[0];
  if (items.length!==1 || item.action!=='adopt_plan' || item.origin!==location.origin || approval.open) return false;
  const {mode,revision}=item.arguments;
  const o=compare(job), result=audit(mode);
  const local=trace.length>0;
  const valid=revision===job.revision && result.ok;
  const reuse=mode==='reuse';
  const title=!valid?'Layout unavailable':reuse && o.savedUSD>0?'Save '+money(o.savedUSD)+' on this job.':
    !reuse?'Switch to new sheets?':o.fresh?'No extra sheet saved.':'Use the available offcuts?';
  const info=result.certificate;
  const preview=valid ? '<div class="certificate"><b>'+icon('tick')+'Verified '+info.parts+' pieces across '+info.cuts+' cuts</b>'+
    '<span>'+info.kerfLoss.toLocaleString('en-US')+' mm² kerf loss · '+(info.spare/1e6).toFixed(3)+' m² remaining</span></div>'+
    '<div class="breakdown">'+result.sheets.map(s=>'<div><b>'+s.source+'</b><span>'+s.pieces.join(' · ')+'</span></div>').join('')+
    '</div>' : '<p class="error">'+esc(result.reason || 'Your job changed. Compare again.')+'</p>';
  approval.innerHTML='<div class="bar"><span class="eyebrow">'+(local?'Local agent network · No API key':'Agent request')+'</span>'+close+'</div>'+
    '<h2 id="decisionTitle">'+title+'</h2><div class="options">'+option('New sheets only',o.fresh,!reuse)+option('With offcuts',o.reuse,reuse)+'</div>'+
    preview+'<details><summary>'+(local?'See agent calls':'Review action details')+'</summary>'+
    (local?'<p>Rule-based routing in this browser</p><ol>'+trace.map(t=>'<li><code>'+esc(t)+'</code></li>').join('')+'</ol>':'')+
    '<code>adopt_plan '+esc(JSON.stringify(item.arguments))+'</code></details>'+
    '<p class="scope">Apply <b>'+mode+'</b> to revision '+revision+' on <b>'+esc(item.origin)+'</b>. This replaces the layout only.</p>'+
    '<div class="actions"><button class="plain" id="decline">Cancel</button><button class="solid" id="confirm" '+
    (!valid?'disabled':'')+'>Confirm '+(reuse?'reuse':'fresh')+' plan</button></div>';
  approval.querySelector('[data-close]').onclick=el('#decline').onclick=()=>approval.close('no');
  el('#confirm').onclick=()=>approval.close('yes');
  return new Promise(resolve=>{
    approval.returnValue='no';
    approval.onclose=()=>resolve(approval.returnValue==='yes');
    approval.showModal();
  });
}

async function compareNow() {
  const b=el('#compare');
  b.disabled=true;
  const log=[];
  try {
    const {runLocal}=await import('./local.js');
    const r=await runLocal({revision:job.revision,mode:job.mode==='fresh'?'reuse':'fresh',apply:true},
      items=>review(items,log),(tool,status)=>log.push(tool+' · '+status));
    toast(r.ok?'Verified layout applied. '+money(r.priceUSD)+' in new sheets.':r.reason);
    if (r.ok && innerWidth<861) el('#preview').scrollIntoView({block:'center'});
  } catch (error) { toast(error.message); }
  finally { b.disabled=false; }
}

function exportPlan() {
  const checked=verify(job,plan);
  show('Export plan','<p>Verified '+count(checked.parts,'piece')+' · '+count(checked.cuts,'cut')+
    ' · '+count(plan.boards.length,'board')+'. Dimensions in mm.</p>'+
    '<button type="button" class="download" id="packet">'+icon('export')+'Print-ready layout (HTML)</button>'+
    '<button type="button" class="download" id="csv">'+icon('list')+'Ordered saw cuts (CSV)</button>'+
    '<button type="button" class="download" id="proof">'+icon('tick')+'Layout & verification data (JSON)</button>'+
    '<p class="hint">HTML includes every board and numbered cuts. Open the file to print or save as PDF.</p>');
  el('#packet').onclick=()=>download('offcut-layout.html','text/html',packet(job,plan,checked));
  el('#csv').onclick=()=>{
    const rows=['source,step,part,parent_x_mm,parent_y_mm,parent_width_mm,parent_height_mm,measure_from,keep_mm,kerf_mm'];
    for (const b of plan.boards) b.cuts.forEach(({code,parent:r,axis,keep},i)=>{
      rows.push([b.label,i+1,code,r.x,r.y,r.w,r.h,axis==='w'?'left':'top',keep,job.kerf].join(','));
    });
    download('offcut-cuts.csv','text/csv',rows.join('\r\n')+'\r\n');
  };
  el('#proof').onclick=()=>download('offcut-plan.json','application/json',JSON.stringify({job,plan,checked},null,2));
}

document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
// Saving model settings reloads the document. Keep the conversation panel
// in view for this tab without copying any provider or message data.
const chatOpen='offcut.chat.open';
function showChat(open) {
  assistant.hidden=!open;
  ask.setAttribute('aria-expanded',String(open));
  if (open) {
    sessionStorage.setItem(chatOpen,'1');
    assistant.scrollIntoView({block:'nearest'});
    assistant.focus({preventScroll:true});
  } else {
    sessionStorage.removeItem(chatOpen);
    ask.focus();
  }
}
ask.onclick=()=>showChat(assistant.hidden);
el('#close-agent').onclick=()=>showChat(false);
assistant.addEventListener('keydown',event=>{
  if (event.key==='Escape' && !event.defaultPrevented) showChat(false);
});
if (sessionStorage.getItem(chatOpen)==='1') showChat(true);
el('#export').onclick=exportPlan;
el('#reset').onclick=()=>show('Restore the sample?','<p>This replaces this tab’s project and saved offcuts.</p>',
  ()=>replace({...structuredClone(example),title:'Record console',mode:'fresh'}),'Restore sample');
el('#guide').onclick=()=>show('How Offcut works',
  '<h3>1 · Measure your stock</h3><p>All parts use the same material. Width runs with the grain. Enter usable dimensions after trimming defects. Kerf is the width lost per cut.</p>'+
  '<h3>2 · Compare your options</h3><p>Find savings runs the agent network with a local, rule-based router. A stock scout tries different placements. A cut auditor replays each cut. You decide whether to replace the layout.</p>'+
  '<h3>3 · Take it to the bench</h3><p>Choose a part to locate it, step through Cut order or export a printable plan. Check machine limits, allowances and stock condition before cutting.</p>'+
  '<p class="hint">A heuristic estimate. Yield is part area divided by stock area used, including selected offcuts. Cost counts full sheets only. Optional model chat sends requested dimensions and messages to your chosen provider.</p>');
changes.addEventListener('change',draw);
draw();

// The planner works while the optional agent and its published actions load.
// Enable chat only after the model settings, editor and review handler exist.
export function enableChat(engine) {
  checkIdentity(engine.top);
  engine.onActionConfirm=items=>review(items);
  ask.querySelector('span').textContent='Ask agent';
  ask.removeAttribute('aria-busy');
  ask.disabled=false;
}

export function chatUnavailable(reason) {
  const host=el('#agent-app');
  const message=document.createElement('p');
  message.textContent='Chat could not load. '+reason+' You can still plan and export cuts.';
  const reload=document.createElement('button');
  reload.className='subtle';
  reload.textContent='Reload page';
  reload.onclick=()=>location.reload();
  host.replaceChildren(message,reload);
  ask.querySelector('span').textContent='Chat unavailable';
  ask.removeAttribute('aria-busy');
  ask.disabled=false;
}
el('#chat-module').addEventListener('error',()=>chatUnavailable('Check your connection.'));

import { esc, dims, color } from './ui.js';

// A procedural veneer texture keeps the diagram local and legible at print size.
function grain() {
  let rings = '';
  for (let i=0; i<37; i++) {
    const y = i*9+Math.sin(i*2)*4;
    const curve = Math.sin(i/7)*16;
    rings += '<path d="M0 '+y+' C190 '+(y+curve)+' 200 '+(y-curve)+' 370 '+y+
      ' S630 '+(y+curve)+' 850 '+y+'" stroke-width="'+(i%5===0?1.8:1)+'"/>';
  }
  return rings;
}

function defs(uid) {
  return '<defs><pattern patternUnits="userSpaceOnUse" id="woods'+uid+'" width="850" height="333">'+
    '<g stroke="#784523" fill="none" opacity=".15">'+grain()+'</g></pattern>'+
    '<pattern patternUnits="userSpaceOnUse" id="hatch'+uid+'" width="21" height="21">'+
    '<rect width="21" height="21" fill="#e5e5db"/><path d="M0 21 21 0" stroke="#9caa9c" opacity=".52" stroke-width="2"/></pattern>'+
    '</defs>';
}

export function lineText(r, k, i) {
  const side = r.axis==='w'?'left':'top';
  return (i+1)+'. '+r.code+' · '+dims(r.parent)+' at ('+r.parent.x+', '+r.parent.y+') · Keep '+r.keep+
    ' mm from the '+side+' · '+k+' mm kerf';
}

// A constant logical viewport keeps labels readable for different stock sizes.
export function diagram(job, board, uid='main', step=null) {
  const W=1220, H=615;
  const s=Math.min(W/board.w,H/board.h);
  const w=board.w*s,h=board.h*s;
  const ox=(W-w)/2, oy=(H-h)/2;
  const attr = r => 'x="'+(r.x*s)+'" y="'+(r.y*s)+'" width="'+(r.w*s)+'" height="'+(r.h*s)+'"';
  const cut = c => c.axis==='w' ? 'M'+((c.parent.x+c.keep)*s)+' '+(c.parent.y*s)+'v'+(c.parent.h*s) :
    'M'+(c.parent.x*s)+' '+((c.parent.y+c.keep)*s)+'h'+(c.parent.w*s);
  const svg = [];
  svg.push('<svg xmlns="http://www.w3.org/2000/svg" id="drawing-'+uid+'" class="drawing" role="group" aria-label="'+board.label+
    ' cut diagram, '+dims(board)+' millimetres" viewBox="-90 -70 1350 724" font-family="Helvetica Neue,Arial,sans-serif" fill="#203b32">',
    defs(uid),'<g transform="translate('+ox+' '+oy+')">',
    '<g fill="none" stroke="#718177" stroke-width="1.5"><path d="M0 -14v-31m0 15H'+w+'m0 -15v31M-14 0h-31m15 0V'+h+'m-15 0h31"/></g>',
    '<g text-anchor="middle" fill="#455850" class="edge" font-family="SFMono-Regular,Consolas,monospace" font-size="21">',
    '<text x="'+w/2+'" y="-42">'+board.w+' mm</text>',
    '<text transform="translate(-43 '+h/2+') rotate(-90)">'+board.h+' mm</text></g>',
    '<rect width="'+w+'" height="'+h+'" fill="#faf9f4" stroke="#34493e" stroke-width="3"/>');
  for (const r of board.free) {
    svg.push('<rect '+attr(r)+' stroke="#848f82" stroke-width="1.5" fill="url(#hatch'+uid+')"><title>Remainder · '+dims(r)+' mm</title></rect>');
    const wide = r.w*s>=200 && r.h*s>=46;
    const upright = r.h*s>=200 && r.w*s>=46;
    if (wide || upright) {
      svg.push('<text transform="translate('+((r.x+r.w/2)*s)+' '+((r.y+r.h/2)*s)+') rotate('+(wide?0:-90)+')" text-anchor="middle" y="7" fill="#5b675b" font-family="monospace" font-size="20" class="waste">'+dims(r)+'</text>');
    }
  }
  for (const p of board.parts) {
    const name = esc(job.parts[p.row].name);
    const label = p.code+' · '+name+' · '+dims(p)+' mm'+(p.rotated?' · rotated':'');
    const pw=p.w*s, ph=p.h*s;
    svg.push('<g data-piece="'+p.code+'" data-row="'+p.row+'" '+(uid==='main'?'role="button" tabindex="0" ':'')+'aria-label="'+label+'">',
      '<title>'+label+'</title><rect '+attr(p)+' fill="'+color(p.row)+'" stroke="#384d3d" stroke-width="2"/>',
      '<rect class="veneer" '+attr(p)+' fill="url(#woods'+uid+')" />');
    const vert=pw<160 && ph>pw;
    const a=vert?ph:pw, b=vert?pw:ph;
    if (a>44 && b>28) {
      const large = b>=90 && a>=165;
      const mid = a>=300 && b>=36;
      const showName = a>132+job.parts[p.row].name.length*16;
      const str = p.code+(showName?' · '+name:'')+(p.rotated?' ↻':'');
      svg.push('<g transform="translate('+((p.x+p.w/2)*s)+' '+((p.y+p.h/2)*s)+') rotate('+(vert?-90:0)+')" text-anchor="middle" font-size="'+(large?29:22)+'">',
        '<text font-weight="600" y="'+(large?-5:8)+'">'+str+(!large && mid?'　'+dims(p):'')+'</text>',
        large?'<text y="31" font-size="23" font-family="monospace">'+dims(p)+'</text>':'',
        uid==='main'?'<text class="compact" y="12" font-size="38" font-weight="600">'+p.code+'</text>':'','</g>');
    }
    svg.push('</g>');
  }
  if (step!==null && board.cuts[step]) {
    const c=board.cuts[step];
    svg.push('<g pointer-events="none"><rect width="'+w+'" height="'+h+'" fill="#fbfbf3" opacity=".54"/>',
      '<rect '+attr(c.parent)+' fill="none" stroke="#153e35" stroke-width="4"/>',
      '<path d="'+cut(c)+'" stroke="#fff" stroke-width="10"/>',
      '<path d="'+cut(c)+'" stroke="#c63818" stroke-width="6" stroke-dasharray="19 6"/></g>');
  }
  svg.push('</g></svg>');
  return svg.join('');
}

export function packet(job, plan, verified) {
  return '<!doctype html><html lang="en"><meta charset="utf-8"><title>'+esc(job.title)+' · Offcut</title>'+
    '<style>body{font:15px system-ui;margin:30px auto;max-width:940px;color:#133b32;padding:0 20px}h1{font:36px Georgia}section{break-before:page}svg{width:100%;max-height:45vh}p,li{line-height:1.55}small{color:#445b4d}table{border-collapse:collapse;width:100%}td,th{padding:7px;text-align:left;border-bottom:1px solid #bbb}@media print{body{margin:auto}tr{break-inside:avoid}}</style>'+
    '<h1>'+esc(job.title)+'</h1><p>Offcut · '+plan.bought+' new sheets · '+plan.reused+' offcuts · $'+plan.price+
    ' USD · '+plan.yield+'% yield · '+verified.cuts+' cuts</p><p>All dimensions in mm. Width follows stock grain. Rotation '+
    (job.rotate?'allowed (↻)':'locked')+'. Saw kerf '+job.kerf+' mm. Coordinates start at the top left. Each cut refers to the current rectangle. The blade consumes material beyond the kept edge. Verify material condition and machine constraints before cutting.</p>'+
    '<table><thead><tr><th>Part</th><th>Width × height</th><th>Qty</th></tr></thead><tbody>'+
    job.parts.map((p,i)=>'<tr><td>'+String.fromCharCode(65+i)+' · '+esc(p.name)+'</td><td>'+dims(p)+'</td><td>'+p.q+'</td></tr>').join('')+
    '</tbody></table><p>Area check in mm² · '+verified.products+' parts + '+verified.kerfLoss+' kerf + '+verified.spare+' remaining = '+verified.stock+' stock</p>'+
    plan.boards.map((b,i)=>'<section><h2>'+b.label+' · '+dims(b)+' mm</h2>'+diagram(job,b,String(i))+
      '<p>'+b.parts.map(p=>p.code+' '+dims(p)+(p.rotated?' ↻':'')).join(' · ')+'</p><h3>Cut order</h3>'+
      (b.cuts.map((r,k)=>'<div>'+lineText(r,job.kerf,k)+'</div>').join('') || 'Exact fit. No cuts needed.')+
      '<p>Remaining · '+(b.free.map(dims).join(', ')||'None')+'</p></section>').join('')+'</html>';
}

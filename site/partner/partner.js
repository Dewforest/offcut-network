import { getQuote } from './client.js';
import { money, count, el } from '../ui.js';

const form=el('#kit');
const base=el('#base');
const receipt=el('#receipt');
base.value=new URL('../',location.href).href;
const initial=receipt.innerHTML;

function args() {
  const data = new FormData(form);
  return {parts:[{w:+data.get('w'),h:+data.get('h'),q:+data.get('q')}],
    stock:{w:1220,h:610,price:38}, scraps:data.has('reuse')?[{w:635,h:600}]:[],kerf:3,rotate:false};
}
function refresh() {
  const quote=args();
  const q=Math.min(quote.parts[0].q,6);
  el('#art').innerHTML='<svg viewBox="0 0 330 290" role="img" aria-label="Illustration of shelf panels">'+
    Array.from({length:q},(_,i)=>'<g transform="translate(0 '+(185-i*34)+')" stroke="#132f29" stroke-width="2">'+
      '<path fill="#c78b5c" d="M28 23v11l182 50 91-35V38z"/>'+
      '<path fill="'+(i%2?'#e8ba87':'#f0cf9e')+'" d="M28 23 119 -12 301 38 210 73z"/>'+
      '<path d="M210 73v11"/></g>').join('')+'</svg>';
  el('#payload').textContent=JSON.stringify(quote,null,2);
  el('#origin').textContent=base.value;
  receipt.innerHTML=initial;
}
form.oninput=refresh;
form.onsubmit=async e=>{
  e.preventDefault();
  const request=args();
  const target=base.value;
  for (const control of form.elements) control.disabled=true;
  receipt.textContent='Requesting a read-only estimate…';
  try {
    const {catalog,result}=await getQuote(target,request);
    const {reuse,fresh,savedUSD,certificate}=result;
    receipt.innerHTML='<h2></h2><p></p><code></code>';
    receipt.querySelector('h2').textContent=money(reuse.priceUSD)+' · '+count(reuse.newSheets,'new sheet');
    receipt.querySelector('p').textContent=(fresh?'New only: '+money(fresh.priceUSD)+'. Savings: '+money(savedUSD)+'. ':'')+
      count(certificate.parts,'panel')+', '+count(certificate.cuts,'cut')+', '+reuse.yieldPercent+'% yield.';
    receipt.querySelector('code').textContent='Bridge tools · '+catalog.join(', ');
  } catch(error) { receipt.textContent=error.message; }
  finally { for (const control of form.elements) control.disabled=false; }
};
refresh();

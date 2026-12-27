const paths = {
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.3',
  chat:'M20 12v5a2 2 0 0 1-2 2H8l-5 3V7a2 2 0 0 1 2-2h7M18 2q0 5-5 5 5 0 5 5 0-5 5-5-5 0-5-5M7 11h4m-4 4h8',
  export:'M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4M12 3v12m-5-5 5 5 5-5',
  edit:'M5 14 16 3q1-1 2 0l3 3q1 1 0 2L10 19l-6 1zM14 5l5 5',
  close:'M6 6l12 12M6 18 18 6',
  arrow:'M3 12h17m-7-7 7 7-7 7',
  right:'M9 5l7 7-7 7',
  left:'M15 5l-7 7 7 7',
  plus:'M12 4v16M4 12h16',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
  local:'M4 4h16v12H4zM2 20h20',
  external:'M6 18 18 6M7 6h11v11',
  tick:'M4 12l5 5L20 6',
  stock:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  saw:'M3 5h18v14H3zM9 5v14m0-8h12',
  ruler:'M2 13 13 2l8 8-11 11zM6 10l3 3M9 7l2 2m1-5 3 3',
  list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
  reset:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
  settings:'M3 7h4m5 0h9M3 17h10m5 0h3M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'
};
export const icon = name => '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>';
export const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const money = n => '$'+n.toLocaleString('en-US',{minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2});
export const dims = r => r.w+' × '+r.h;
export const id = i => String.fromCharCode(65+i);
export const count = (n, noun) => n+' '+noun+(n===1?'':'s');
export const colors = ['#edb987','#aad1bc','#a9c2d2','#e8d073','#88b7ae','#d3b6ce','#e39b84','#b3bf91'];
export const color = i => colors[i%colors.length];
export const el = selector => document.querySelector(selector);
export const tag = i => '<span class="tag" style="background:'+color(i)+'">'+id(i)+'</span>';
export function download(name, type, data) {
  const a = document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type}));
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

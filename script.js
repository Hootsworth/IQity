const $=s=>document.querySelector(s),app=$('#app');
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const SEC=[
 {n:'Pattern logic',d:'Find the missing piece of each 3×3 grid. Look across rows and down columns for the rules. Each item is timed.'},
 {n:'Sequence reasoning',d:'Work out the rule behind each number or letter sequence and pick what comes next.'},
 {n:'Verbal knowledge',d:'Word meanings and relationships. Pick the best answer.'},
 {n:'Working memory',d:'Digits appear one at a time. Type them back in the order asked: forward, or reversed. Don’t write anything down.'},
 {n:'Spatial memory',d:'A pattern of squares flashes briefly on a 5×5 board. When it disappears, tap the same squares and press Check.'},
 {n:'Deductive reasoning',d:'Logic puzzles. Read carefully; some have a trap. Timed.'},
 {n:'Processing speed',d:'Short, fast questions with tight time limits. Speed and accuracy both count.'},
 {n:'Delayed recall',d:'Remember the ten words from the start? For each question, pick the word that was on your list.'}
];
const WORDS=['lantern','orchard','velvet','thistle','marble','compass','harbor','ember','parchment','anchor'];
/* attribute rules for matrix items, increasing difficulty */
const RULES=[
 (r,c)=>({s:c,n:r+1,f:0,z:1}),
 (r,c)=>({s:(r+c)%3,n:c+1,f:0,z:1}),
 (r,c)=>({s:(r+c)%3,n:r+1,f:c,z:1}),
 (r,c)=>({s:(r+c)%3,n:(r+2*c)%3+1,f:r,z:1}),
 (r,c)=>({s:(r+c)%3,n:(r+2*c)%3+1,f:(2*r+c)%3,z:c%2})];
const key=a=>[a.s,a.n,a.f,a.z].join();
function cell(a){const P={1:[[30,30]],2:[[19,30],[41,30]],3:[[30,17],[18,41],[42,41]]}[a.n],r=(a.n==1?15:10)*(a.z?1:.7);
 const g=P.map(([x,y])=>a.s==0?`<circle cx="${x}" cy="${y}" r="${r}"/>`:a.s==1?`<rect x="${x-r}" y="${y-r}" width="${2*r}" height="${2*r}"/>`:`<polygon points="${x},${y-r} ${x+r},${y+r} ${x-r},${y+r}"/>`).join('');
 return`<svg viewBox="0 0 60 60"><g fill="${['none','currentColor','url(#h)'][a.f]}" stroke="currentColor" stroke-width="2">${g}</g></svg>`}
function mut(a,...k){const b={...a};k.forEach(x=>{b[x]=x=='s'?(b.s+1)%3:x=='n'?b.n%3+1:x=='f'?(b.f+1)%3:1-b.z});return b}
const items=[];
const mc=(sec,k,t,q,ok,bad)=>{const o=shuf([ok,...bad]);items.push({sec,k,t,type:'mc',q,o,a:o.indexOf(ok)})};
for(let k=0;k<5;k++){const f=RULES[k],ans=f(2,2);let o=[ans,mut(ans,'s'),mut(ans,'n'),mut(ans,'f'),mut(ans,'z'),mut(ans,'s','n')];o=shuf(o);items.push({sec:0,k,t:90,type:'mx',f,o,a:o.findIndex(x=>key(x)==key(ans))})}
mc(1,0,45,'3, 6, 9, 12, ?','15',['14','16','18']);
mc(1,1,60,'2, 6, 12, 20, 30, ?','42',['40','38','44']);
mc(1,2,60,'1, 2, 6, 24, 120, ?','720',['240','600','840']);
mc(1,3,75,'1, 3, 2, 6, 5, 15, 14, ?','42',['28','43','30']);
mc(1,4,75,'A, C, F, J, O, ?','U',['T','V','W']);
mc(2,0,35,'EPHEMERAL most nearly means:','short-lived',['ancient','fragile','beautiful']);
mc(2,1,40,'Thermometer is to temperature as barometer is to:','pressure',['altitude','wind','humidity']);
mc(2,2,40,'OBSEQUIOUS most nearly means:','excessively eager to please',['openly hostile','quietly secretive','easily confused']);
mc(2,3,40,'Verbose is to terse as frugal is to:','lavish',['careful','poor','generous']);
mc(2,4,40,'PELLUCID most nearly means:','transparently clear',['deeply colored','slightly damp','smoothly polished']);
[[5,0],[7,0],[4,1],[6,1],[7,1]].forEach(([n,rev],k)=>{let s='';while(s.length<n){const d=1+Math.floor(Math.random()*9);if(s.slice(-1)!=d&&!s.includes(d))s+=d}items.push({sec:3,k,type:'digit',s,rev})});
[4,5,6,7,8].forEach((n,k)=>items.push({sec:4,k,type:'grid',cells:shuf([...Array(25).keys()]).slice(0,n),ms:1500+n*250}));
mc(5,0,60,'All bloops are razzies. All razzies are lazzies.\nAre all bloops definitely lazzies?','Yes',['No','Cannot be determined']);
mc(5,1,60,'Some artists are musicians. All musicians are curious.\nWhich statement must be true?','Some artists are curious',['All artists are curious','Some curious people are not artists','No musicians are artists']);
mc(5,2,75,'Ann is taller than Ben. Cara is shorter than Ben. Dev is taller than Ann.\nWho is second shortest?','Ben',['Ann','Cara','Dev']);
mc(5,3,75,'If it rains, the match is cancelled. The match was not cancelled.\nWhat follows?','It did not rain',['It rained','It might have rained','Nothing can be said']);
mc(5,4,90,'Every club member plays chess, go, or both. 12 play chess, 9 play go, and 5 play both.\nHow many members are there?','16',['21','14','26']);
mc(6,0,8,'17 + 26 = ?','43',['41','44','53']);
mc(6,1,9,'9 × 7 − 15 = ?','48',['42','54','51']);
mc(6,2,10,'Which is largest?','3 × 19',['7 × 8','9 × 6','4 × 13']);
mc(6,3,14,'How many pairs are identical?\n4829 – 4829\n7316 – 7361\n5502 – 5502\n1938 – 1983','2',['1','3','4']);
mc(6,4,16,'Count every letter E:\nPERCEPTION EXCEEDED EXPECTATION','8',['6','7','9']);
const FO=[['lantern','lamp','candle','torch'],['orchard','garden','meadow','vineyard'],['velvet','silk','satin','linen'],['thistle','nettle','bramble','clover'],['parchment','scroll','vellum','papyrus']];
FO.forEach((f,k)=>mc(7,k,25,'Which word was on your list?',f[0],f.slice(1)));
let idx=0,res=[],t0,timer,t1;
const W=k=>1+.25*k;
function start(){idx=0;res=[];t0=Date.now();study()}
function intro(){app.innerHTML=`<div class="card"><h1>Cortex</h1><p class="mute">Forty questions across eight cognitive domains, built on the Cattell–Horn–Carroll model of intelligence that modern tests like the WAIS and Woodcock-Johnson draw from. It takes about 25 minutes.</p><p class="small mute">Find a quiet place, silence your phone and use no paper or calculator. Time limits are part of the test.</p><button class="btn" id="go">Begin</button></div>`;$('#go').onclick=start}
function study(){let s=30;app.innerHTML=`<div class="card"><h2>First, memorize these</h2><p class="mute small">You’ll be tested on them at the very end.</p><div class="words">${shuf(WORDS).map(w=>`<span>${w}</span>`).join('')}</div><button class="btn" id="go" disabled>Continue (<span id="s">30</span>)</button></div>`;
 clearInterval(timer);timer=setInterval(()=>{s--;$('#s').textContent=s;if(s<=0){clearInterval(timer);$('#go').disabled=false;$('#go').textContent='Continue'}},1000);$('#go').onclick=()=>{secCard()}}
function secCard(){const it=items[idx],S=SEC[it.sec];app.innerHTML=`<div class="card"><p class="mute small">Part ${it.sec+1} of 8</p><h2>${S.n}</h2><p>${S.d}</p><button class="btn" id="go">Start</button></div>`;$('#go').onclick=show}
function hdr(it,t){return`<div class="top"><span>${SEC[it.sec].n}</span><span>${idx+1} / 40</span></div><div class="bar"><i style="width:${idx/40*100}%"></i></div>${t?'<div class="tbar"><i id="tb"></i></div>':''}`}
function runTimer(t,fn){clearInterval(timer);const st=Date.now();timer=setInterval(()=>{const l=1-(Date.now()-st)/(t*1000);const b=$('#tb');if(b)b.style.width=Math.max(0,l*100)+'%';if(l<=0){clearInterval(timer);fn()}},100)}
function done(ok){clearInterval(timer);res[idx]=ok;idx++;if(idx>=40)return results();items[idx].sec!=items[idx-1].sec?secCard():show()}
function show(){const it=items[idx];({mc:smc,mx:smx,digit:sdigit,grid:sgrid})[it.type](it)}
function smc(it){app.innerHTML=`<div class="card">${hdr(it,it.t)}<p class="q">${it.q}</p><div class="opts">${it.o.map((o,i)=>`<button class="opt" data-i="${i}"><b>${'ABCD'[i]}</b>${o}</button>`).join('')}</div></div>`;
 app.querySelectorAll('.opt').forEach(b=>b.onclick=()=>done(+b.dataset.i==it.a));runTimer(it.t,()=>done(false))}
function smx(it){let g='';for(let r=0;r<3;r++)for(let c=0;c<3;c++)g+=r==2&&c==2?'<div>?</div>':`<div>${cell(it.f(r,c))}</div>`;
 app.innerHTML=`<div class="card">${hdr(it,it.t)}<div class="mx">${g}</div><div class="ox">${it.o.map((o,i)=>`<button class="opt" data-i="${i}" aria-label="Option ${'ABCDEF'[i]}">${cell(o)}</button>`).join('')}</div></div>`;
 app.querySelectorAll('.opt').forEach(b=>b.onclick=()=>done(+b.dataset.i==it.a));runTimer(it.t,()=>done(false))}
function sdigit(it){const n=it.s.length;app.innerHTML=`<div class="card">${hdr(it)}<p class="q">${it.rev?'Type the digits in reverse order.':'Type the digits in the same order.'}</p><div class="big" id="d">&nbsp;</div><p class="mute small" style="text-align:center">${n} digits</p></div>`;
 let i=0;setTimeout(function nx(){const d=$('#d');if(i<n){d.textContent=it.s[i++];t1=setTimeout(()=>{d.innerHTML='&nbsp;';setTimeout(nx,250)},750)}else ask()},800);
 function ask(){$('.card').innerHTML=`${hdr(it)}<p class="q">${it.rev?'Type the digits in reverse order.':'Type the digits in the same order.'}</p><input class="num" id="in" inputmode="numeric" autocomplete="off" maxlength="${n}" aria-label="Digits"><button class="btn" id="ok">Submit</button>`;
  const f=()=>done($('#in').value.replace(/\D/g,'')==(it.rev?[...it.s].reverse().join(''):it.s));$('#ok').onclick=f;$('#in').onkeydown=e=>{if(e.key=='Enter')f()};$('#in').focus()}}
function sgrid(it){const cells=[...Array(25).keys()];app.innerHTML=`<div class="card">${hdr(it)}<p class="q" id="gq">Watch the pattern.</p><div class="grid" id="g">${cells.map(c=>`<button data-c="${c}" disabled aria-label="Square ${c+1}"></button>`).join('')}</div><button class="btn" id="ok" disabled>Check</button></div>`;
 const bs=[...document.querySelectorAll('#g button')],sel=new Set();
 setTimeout(()=>{it.cells.forEach(c=>bs[c].classList.add('on'));setTimeout(()=>{bs.forEach(b=>{b.classList.remove('on');b.disabled=false});$('#gq').textContent=`Tap the ${it.cells.length} squares that lit up.`;$('#ok').disabled=false},it.ms)},900);
 bs.forEach(b=>b.onclick=()=>{const c=+b.dataset.c;sel.has(c)?sel.delete(c):sel.add(c);b.classList.toggle('on')});
 $('#ok').onclick=()=>done(sel.size==it.cells.length&&it.cells.every(c=>sel.has(c)))}
function results(){const raw=SEC.map((_,s)=>{let g=0,m=0;items.forEach((it,i)=>{if(it.sec==s){m+=W(it.k);if(res[i])g+=W(it.k)}});return g/m});
 const tot=items.reduce((a,it,i)=>a+(res[i]?W(it.k):0),0),max=items.reduce((a,it)=>a+W(it.k),0),p=tot/max;
 const iq=Math.round(Math.min(145,Math.max(55,100+15*(p-.5)/.17))),n=res.filter(Boolean).length,m=Math.round((Date.now()-t0)/60000);
 const band=iq>=130?'Very superior range':iq>=120?'Superior range':iq>=110?'High average':iq>=90?'Average':iq>=80?'Low average':'Below average';
 app.innerHTML=`<div class="card"><p class="mute small">Your estimated score</p><div class="score">${iq}</div><h2>${band}</h2><p class="mute">Likely range ${iq-8} to ${iq+8}. ${n} of 40 correct in ${m} minutes.</p>
 <div style="margin-top:22px">${SEC.map((s,i)=>`<div class="row"><span>${s.n}</span><span class="b"><i style="width:${raw[i]*100}%"></i></span><span>${Math.round(raw[i]*100)}%</span></div>`).join('')}</div>
 <p class="small mute" style="margin-top:22px">Read this as an estimate, not a diagnosis. Real IQ tests are individually administered and normed on thousands of people; this one weights harder items more and compares you to an assumed average because it has no norm sample of its own. Sleep, stress and screen distractions shift results by several points. Domain bars are more informative than the single number.</p>
 <button class="btn" id="re">Retake with new items</button></div>`;$('#re').onclick=()=>location.reload()}
intro();

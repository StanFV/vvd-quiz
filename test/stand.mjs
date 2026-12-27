// Bekijkt de onthulling op alle drie de schermen (s/stand-*.png) en het geluid. Server moet aan staan.
import {chromium} from 'playwright';import fs from 'fs';import assert from 'assert';fs.mkdirSync('s',{recursive:true});
const U=process.env.U||'http://localhost:4173',rpc=async(f,b)=>(await fetch(`${U}/rest/v1/rpc/${f}`,{method:'POST',body:JSON.stringify(b)})).json(),m=(a,g={})=>rpc('quiz_master',{p_code:'test',p_action:a,p_arg:g});
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--no-sandbox']}),fouten=[];
const mk=async(w,h)=>{const p=await(await b.newContext({viewport:{width:w,height:h}})).newPage();p.on('pageerror',e=>fouten.push(e.message));p.on('console',x=>x.type()==='error'&&fouten.push(x.text()));return p};
const [S,A,Q]=await Promise.all([mk(1920,1080),mk(390,780),mk(1440,860)]);const foto=(p,n,f)=>p.screenshot({path:`s/stand-${n}.png`,fullPage:f});
const L={'De Kalkovens':['erik','berrie','jeanet'],'Oranje Boven':['hannibal','martijn','ruben'],'De Lijstduwers':['bert','gea'],'Zonder Poespas':['rien','werner','michel']};
const past=()=>S.evaluate(()=>{const o=document.querySelector('.onder').getBoundingClientRect(),k=document.querySelector('h2').getBoundingClientRect();return [...document.querySelectorAll('.plek3,.plek3 svg,.rest li')].filter(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>1900||r.top<k.bottom-10||r.bottom>o.top+30}).length+[...document.querySelectorAll('.namen3')].filter(e=>e.scrollHeight>e.clientHeight+2).length});
async function ronde(naam,extra){
 await m('reset');const T={};for(const [n,l] of Object.entries(L)){T[n]=(await rpc('quiz_join',{p_name:n})).token;const team=(await m('state')).teams.find(t=>t.name===n).id;for(const person of l)await rpc('quiz_teams',{p_code:'test',p_action:'assign',p_arg:{person,team}})}for(const n of extra)T[n]=(await rpc('quiz_join',{p_name:n})).token;
 const st=await m('state',{full:true}),at=st.steps.filter(x=>x.kind==='stand')[1].idx,q=st.steps.find(x=>x.kind==='q'&&x.qid===5).idx;
 await m('goto',{idx:q});await rpc('quiz_answer',{p_token:T['De Kalkovens'],p_qid:5,p_value:['1%']});
 let i=0;for(const t of st.teams)await m('points',{team:t.id,qid:6,points:Math.max(0,7-i++)});
 for(const [k,idx] of [['tussen',at],['eind',st.last]]){
  await m('goto',{idx});if(k==='tussen'&&naam==='vier'){await S.goto(U+'/presentatie');await A.goto(`${U}/#t=${T['De Kalkovens']}`);await A.reload();await Q.goto(U+'/quizmaster');await Q.fill('input','test');await Q.click('.knop')}
  if(k==='tussen'&&naam!=='vier'){await A.goto(`${U}/#t=${T['De Kalkovens']}`);await A.reload()}
  for(let sub=0;sub<4;sub++){await S.waitForFunction(n=>document.querySelectorAll('.plek3.dicht').length===n,3-sub);await S.waitForTimeout(1900);const te=await past();if(te)fouten.push(`past niet: ${naam} ${k} ${sub}`);
   await Promise.all([foto(S,`${naam}-${k}${sub}-scherm`),...(naam==='vier'?[foto(A,`${k}${sub}-telefoon`,true),foto(Q,`${k}${sub}-quizmaster`)]:[])]);
   if(sub<3){if(naam==='vier'){if(k==='tussen'&&!sub)await S.click('#geluid');await Q.click('.vooruit')}else await m('next',{idx,sub})}}}}
await ronde('vier',[]);assert.equal(await S.textContent('#geluid'),'Geluid uit');await S.keyboard.press('m');await S.waitForFunction(()=>document.querySelector('#geluid').textContent==='Geluid aan');
await ronde('twaalf',['Hardenberg Hard','De Blauwe Brigade','Slagharen United','Moos en de Rest','De Vierde Zetel','Restzetel','Wij van Ruimte voor jou','Team Balkbrug']);
// Geluid: alles klinkt, niets loopt over
const g=await S.evaluate(async()=>{const G=await import('/geluid.js'),uit={};const meet=async(n,s,f)=>{const c=new OfflineAudioContext(1,44100*s,44100),baas=c.createGain();baas.gain.value=.8;baas.connect(c.destination);const bus=c.createGain();bus.gain.value=f?1:.6;bus.connect(baas);const k=G.klanken(c,baas);
 if(f)f(G,k,bus);else for(let i=0;i<s*4-1;i++)G.MUZIEK[n](k,bus,.02+i*.25,i);const d=(await c.startRendering()).getChannelData(0);let p=0,e=0;for(const x of d){p=Math.max(p,Math.abs(x));e+=x*x}uit[n]=[+p.toFixed(2),+Math.sqrt(e/d.length).toFixed(3)]};
 for(const n of ['lobby','dans'])await meet(n,16);await meet('spanning',8,(G,k,b)=>{for(let i=0;i<30;i++)G.MUZIEK.spanning(k,b,.02+i*.25,i)});for(const n of Object.keys(G.EFFECT))await meet(n,4,(G,k,b)=>G.EFFECT[n](k,b,.02,1));return uit});
console.log(g);for(const [n,[p,e]] of Object.entries(g))assert(p>.05&&p<1.6&&e>.002,n);
console.log('fouten',fouten);assert(!fouten.length);await m('reset');await b.close();

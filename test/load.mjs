import {make} from './db.mjs';const db=await make();const rpc=async(f,...a)=>(await db.query(`select public.${f}(${a.map((x,i)=>'$'+(i+1)).join()}) r`,a)).rows[0].r;
const T=[];for(let i=0;i<12;i++)T.push((await rpc('quiz_join','Team '+i)).token);
const K='Ane, Anerveen, Anevelde, Balkbrug, Bergentheim, Brucht, Bruchterveld, Collendoorn, De Krim, Dedemsvaart, Den Velde, Diffelen, Gramsbergen, Hardenberg, Heemserveen, Holtheme, Holthone, Hoogenweg, Kloosterhaar, Loozen, Lutten, Marienberg, Radewijk'.split(', ');
await rpc('quiz_master','test','goto','{"idx":15}');await rpc('quiz_master','test','next','{"idx":15,"sub":0}');
const t=async(n,f)=>{const s=performance.now();const r=await f();console.log(n,Math.round(performance.now()-s)+'ms');return r};
await t('antwoord lijst',()=>rpc('quiz_answer',T[0],7,JSON.stringify(K)));for(const x of T)await rpc('quiz_answer',x,7,JSON.stringify(K));
await t('master',()=>rpc('quiz_master','test','state','{}'));await rpc('quiz_master','test','goto','{"idx":22}');await t('stand',()=>rpc('quiz_player',T[0],0));await t('poll',()=>rpc('quiz_player',T[0],3));process.exit()

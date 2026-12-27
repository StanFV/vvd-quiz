import http from 'http';import fs from 'fs';import path from 'path';import {make} from './db.mjs';
const db=await make(),P='../public',T={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
let ch=Promise.resolve();
http.createServer(async(q,r)=>{const u=new URL(q.url,'http://x');const m=u.pathname.match(/^\/rest\/v1\/rpc\/(quiz_\w+)$/);
 if(m){let b='';for await(const c of q)b+=c;const a=JSON.parse(b),k=Object.keys(a);ch=ch.then(async()=>{try{const x=await db.query(`select public.${m[1]}(${k.map((n,i)=>`${n}=>$${i+1}`)}) r`,k.map(n=>n!=='p_people'&&typeof a[n]==='object'&&a[n]?JSON.stringify(a[n]):a[n]));r.setHeader('content-type','application/json');r.end(JSON.stringify(x.rows[0].r))}catch(e){console.error(e.message);r.statusCode=400;r.end('{}')}});return}
 let f=u.pathname==='/'?'/index.html':u.pathname;if(!path.extname(f))f+='.html';f=path.join(P,f);if(!fs.existsSync(f)){r.statusCode=404;return r.end()}
 r.setHeader('content-type',T[path.extname(f)]);let d=fs.readFileSync(f);if(f.endsWith('config.js'))d=String(d).replace(/https:\/\/sopx[^']+/,'');r.end(d)}).listen(+process.env.PORT||4173,()=>console.log('up'));

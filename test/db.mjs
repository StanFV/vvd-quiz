import {PGlite} from '@electric-sql/pglite';import {fuzzystrmatch} from '@electric-sql/pglite/contrib/fuzzystrmatch';import fs from 'fs';import crypto from 'crypto';
export async function make(code='test'){const db=new PGlite({extensions:{fuzzystrmatch}});
await db.exec('create schema extensions;create role anon;create role authenticated;grant usage on schema public to anon;');
for(const f of ['001_schema','002_vragen','003_presentatie','004_raden_per_hint','005_deelnemers','006_onthulling','007_quizmaster_deelt_in','008_aanmelden_slot','009_groeten_en_rondewinst','010_groet_naar_iedereen','011_opdrachten','012_vvd_iconen','013_achter_de_schermen','014_vragen_uitzetten','015_tjeerd','016_wijnronde'])await db.exec(fs.readFileSync(`../supabase/migrations/${f}.sql`,'utf8'));
await db.query('insert into quiz.state(code_hash) values ($1)',[crypto.createHash('sha256').update(code).digest('hex')]);
await db.exec('set role anon');return db}

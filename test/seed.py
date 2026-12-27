import json,re
K='Ane, Anerveen, Anevelde, Balkbrug, Bergentheim, Brucht, Bruchterveld, Collendoorn, De Krim, Dedemsvaart, Den Velde, Diffelen, Gramsbergen, Hardenberg, Heemserveen, Holtheme, Holthone, Hoogenweg, Kloosterhaar, Loozen, Lutten, Mariënberg, Radewijk, Rheeze, Rheezerveen, Schuinesloot, Sibculo, Slagharen, Venebrugge'.split(', ')
assert len(K)==29
Q={}
def q(i,type,mx,title,parts=None,show=None,loose=False,number=None,**pub):
    ps=[]
    for p in parts or []:
        re_,any_=(p if isinstance(p,tuple) else (None,[p] if isinstance(p,str) else p))
        d={}
        if re_:d['re']=re_
        if any_:d['any']=any_
        ps.append(d)
    a={'parts':ps,'show':show}
    if loose:a['loose']=True
    if number is not None:a['number']=number
    Q[i]=(type,mx,{'title':title,**pub},a)
L=lambda *x:[{'t':t,**({'n':n} if n else {})} for t,n in x]
q(1,'text',1,'In welk jaar is de VVD opgericht?',['1948'],L(('1948','')),fields=['Jaartal'],numeric=True)
q(2,'text',1,'Hoe heet de hond van Dilan Yeşilgöz?',['Moos'],L(('Moos','Een Franse herder')),fields=['Naam van de hond'],emoji='🐕')
q(3,'hint',3,'Welke VVD’er ben ik?',[('terpstra',['Erica Terpstra'])],L(('Erica Terpstra','Zwemster, staatssecretaris en wereldreiziger')),hints=['Ik speelde de burgemeester in de film Pluk van de Petteflet.','Ik won in 1964 twee olympische medailles.','Ik reisde de wereld rond voor Omroep MAX.'])
q(4,'text',2,'Welke twee VVD’ers presenteren de BroMans Podcast?',[('brekelmans',['Brekelmans','Ruben Brekelmans']),('karremans',['Karremans','Vincent Karremans'])],L(('Ruben Brekelmans',''),('Vincent Karremans','')),loose=True,fields=['Eerste naam','Tweede naam'],emoji='🎙️')
Q[4][2]['fields']=['VVD’er 1','VVD’er 2']
q(5,'choice',1,'Hoeveel procent stemde er in Hardenberg op 18 maart?',['64,1%'],L(('64,1%','Landelijk was dat 53,7%')),options=['55,2%','59,8%','64,1%'])
P=[('CDA',7),('ChristenUnie',4),('DOEN’22',10),('Forum voor Democratie',4),('GroenLinks-PvdA',2),('OpKoers.nu',2),('SGP',1),('VVD',3)]
assert sum(n for _,n in P)==33
q(6,'numbers',8,'Verdeel de 33 raadszetels.',[str(n) for _,n in P],[{'l':a,'t':str(n)} for a,n in P],fields=[a for a,_ in P],total=33)
q(7,'list',3,'Schrijf in 60 seconden zoveel mogelijk van onze 29 kernen op.',K,[{'t':k} for k in K],loose=True)
q(8,'closest',1,'Hoeveel stemmen kwamen we tekort voor een vierde zetel?',None,L(('307','Zo dichtbij was de vierde zetel')),number=307,note='Als de stemmen van de andere partijen gelijk waren gebleven.',fields=['Aantal stemmen'],numeric=True)
q(9,'text',1,'Wie droeg dit overhemd op de campagnefoto?',[('hannibal|guichelaar',['Hannibal Guichelaar'])],[{'t':'Hannibal Guichelaar','img':'hannibal'}],fields=['Naam'],img='shirt')
q(10,'match',4,'Wie woont waar?',['Ane','Balkbrug','Slagharen','Lutten'],[{'l':a,'t':b,'img':a.lower()} for a,b in [('Martijn','Ane'),('Ruben','Balkbrug'),('Stan','Slagharen'),('Erik','Lutten')]],fields=['Martijn','Ruben','Stan','Erik'],imgs=['martijn','ruben','stan','erik'],options=['Slagharen','Ane','Lutten','Balkbrug'])
q(11,'text',3,'Raad de kandidaat.',[('tjeerd|schoemaker',['Tjeerd Schoemaker','Schoenmaker']),('berrie|lammers',['Berrie Lammers']),('erik|^back$',['Erik Back'])],[{'l':'A','t':'Tjeerd Schoemaker','img':'tjeerd'},{'l':'B','t':'Berrie Lammers','img':'berrie'},{'l':'C','t':'Erik Back','img':'erik'}],fields=['A','B','C'],emojis=['👞 🔨','🐻 🐑','🔙'])
q(12,'text',1,'Wie was onze lijstduwer op plek 16?',[('gelling|^bert$',['Bert Gelling'])],[{'t':'Bert Gelling','img':'bert'}],fields=['Naam'])
q(13,'text',3,'Welke drie plekken zie je op onze posters?',[('gemeentehuis|stadhuis',['Gemeentehuis']),('kalkoven',['Kalkovens']),('brug',['Balkbrug'])],[{'l':'A','t':'Gemeentehuis in Hardenberg','img':'vol1'},{'l':'B','t':'Kalkovens in Dedemsvaart','img':'vol2'},{'l':'C','t':'Brug in Balkbrug','img':'vol3'}],fields=['A','B','C'],imgs=['poster1','poster2','poster3'])
q(14,'text',3,'Raad het standpunt.',[('hond|poep|drol',[]),('blow|wiet|joint|drugs|cannabis',[]),('zondag|winkel',[])],[{'l':'A','t':'Hondenpoep aanpakken'},{'l':'B','t':'Niet blowen op straat'},{'l':'C','t':'Zelf bepalen of je winkel open is','n':'Ook op zondag'}],fields=['A','B','C'],emojis=['🐕 💩 😡','🌿 🚬 🚫','🛍️ ☀️ 📅'])
q(15,'choice',1,'Welke uitdrukking staat echt in ons programma?',['Zonder poespas'],L(('“Zonder poespas”','')),options=['Niet lullen maar poetsen','Zonder poespas','Doe maar gewoon'])
S=[('Voor een klein terras schaffen we de vergunning af.','Waar','Die vergunning kan weg'),('Theater de Voorveghter krijgt een nieuw gebouw.','Niet waar','Wel verbouwen, geen nieuwbouw'),('Geen stoel vrij voor een inspreker? Dan staat een raadslid zijn plek af.','Waar','Een raadslid maakt plaats'),('We schaffen de toeristenbelasting af.','Niet waar','We houden de belasting zo laag mogelijk')]
q(16,'tf',4,'Waar of niet waar?',[b for _,b,_ in S],[{'l':'ABCD'[i],'t':b,'n':n} for i,(_,b,n) in enumerate(S)],fields=[a for a,_,_ in S],options=['Waar','Niet waar'])
q(17,'text',1,'Welk land won het Songfestival van 2026?',[('bulgarij|bulgaria',['Bulgarije'])],L(('Bulgarije','Bangaranga van Dara')),fields=['Land'],emoji='🎤')
q(18,'text',1,'Wat was op Spotify het meest gestreamde Nederlandse nummer van 2026?',[('moetdat',['Moët Dat Nou'])],L(('Moët Dat Nou','Robert van Hemert en Donnie')),fields=['Titel'],emoji='🎧')
q(19,'text',1,'Welke klassieker maakte deze sprong in de Top 2000?',[('jolene',['Jolene'])],L(('Jolene','Dolly Parton')),fields=['Titel'],big='98 → 10')
q(20,'text',1,'Welke Nederlandse shorttracker werd drie keer olympisch kampioen?',[('jens',['Jens van ’t Wout'])],L(('Jens van ’t Wout','')),fields=['Naam'],emoji='🥇🥇🥇')
q(21,'text',1,'Welk land schakelde Oranje uit op het WK?',[('marok|morocco',['Marokko'])],L(('Marokko','Na penalty’s')),fields=['Land'],emoji='⚽')
q(22,'text',1,'Welke gestolen museumschat uit Assen werd teruggevonden?',[('helm|cotofen',[])],L(('De gouden helm van Coțofenești','')),fields=['Museumschat'],emoji='🕵️')
q(23,'text',1,'Wat is het Van Dale Woord van het Jaar?',[('koeltekaart',['Koeltekaart'])],L(('Koeltekaart','')),fields=['Woord'],emoji='📖')
q(99,'closest',1,'Gelijkspel! Hoeveel stemmen kreeg de VVD Hardenberg op 18 maart?',None,L(('3.134','')),number=3134,fields=['Aantal stemmen'],numeric=True)
assert sum(v[1] for k,v in Q.items() if k<99)==47
steps=[]
def st(kind,th,qid=None,subs=0,**pub): steps.append((len(steps),kind,th,qid,subs,pub))
st('lobby','b',title='Teams melden zich aan')
R=[('De VVD.','o','b',range(1,5)),('Verkiezingen.','b','w',range(5,9)),('Ken je kandidaten.','w','o',range(9,14)),('Ken je eigen programma.','o','b',range(14,17)),('Muziek.','b','w',range(17,20)),('Het jaar 2026.','w','o',range(20,24))]
for n,(t,a,b,qs) in enumerate(R,1):
    st('round',a,title=f'Ronde {n}: {t}',n=n,info=f'{len(qs)} vragen, {sum(Q[i][1] for i in qs)} punten')
    for i in qs: st('q',a,i,{3:2,7:1}.get(i,0))
    st('wait',b,title='Tijd is om.',n=n)
    for i in qs: st('a',b,i)
    if n<6: st('stand','b',title=f'Tussenstand na ronde {n}.')
st('q','o',99);st('a','o',99);st('final','b',title='Hoera, we hebben winnaars!')
e=lambda o:"'"+json.dumps(o,ensure_ascii=False).replace("'","''")+"'"
o="-- Vragen, antwoorden en volgorde van de quiz.\ninsert into quiz.questions (qid, type, max, pub, ans) values\n"+',\n'.join(f"({i},'{v[0]}',{v[1]},{e(v[2])},{e(v[3])})" for i,v in Q.items())+";\n"
o+="insert into quiz.steps (idx, kind, theme, qid, subs, pub) values\n"+',\n'.join(f"({i},'{k}','{t}',{q_ or 'null'},{s},{e(p)})" for i,k,t,q_,s,p in steps)+";\n"
open('../supabase/migrations/002_vragen.sql','w').write(o);print(len(steps),len(o))

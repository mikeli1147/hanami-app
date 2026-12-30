import {initializeTestEnvironment as init,assertFails as no,assertSucceeds as yes} from '@firebase/rules-unit-testing';
import {doc,getDoc,getDocs,setDoc,updateDoc,deleteDoc,collection,query,where} from 'firebase/firestore';
import fs from 'fs';let n=0,bad=0;
const env=await init({projectId:'demo-hanami',firestore:{rules:fs.readFileSync('firestore.rules','utf8'),host:'127.0.0.1',port:8080}});
await env.withSecurityRulesDisabled(async c=>{const d=c.firestore(),s=(p,x)=>setDoc(doc(d,p),x);await s('managers/mimi',{ok:true});await s('codes/AAAAAAAA',{p:'finn'});await s('codes/BBBBBBBB',{p:'ava'});await s('members/f1',{code:'AAAAAAAA',p:'finn'});await s('members/old',{code:'ZZZZZZZZ',p:'finn'});
 for(const p of['finn','ava']){await s('people/'+p,{name:p});await s('jobs/'+p,{tier:'core'});await s('avail/'+p,{can:[2],at:['g'],want:2})}await s('settings/main',{x:1});await s('weeks/w_g',{x:1});await s('drafts/w_g',{x:1});await s('hours/w_g',{x:1});
 await s('requests/a1',{p:'ava',kind:'off',days:['2027-01-05'],state:'new'});await s('requests/f1',{p:'finn',kind:'ask',days:['2027-01-13'],loc:'g',state:'new'});await s('requests/f2',{p:'finn',kind:'off',days:['2027-01-20'],state:'yes'})});
const B=env.authenticatedContext('mimi').firestore(),F=env.authenticatedContext('f1').firestore(),O=env.authenticatedContext('old').firestore(),X=env.authenticatedContext('stranger').firestore(),Z=env.unauthenticatedContext().firestore();
const t=async(name,f,p)=>{n++;try{await f(p)}catch(e){bad++;console.log('FAIL',name)}};
const R=(d,p)=>getDoc(doc(d,p)),L=(d,c)=>getDocs(collection(d,c)),W=(d,p,x)=>setDoc(doc(d,p),x),off={p:'finn',kind:'off',days:['2027-01-19'],state:'new',at:1};
for(const c of['people','jobs','avail','drafts','weeks','hours','requests','codes','settings']){await t('boss list '+c,yes,L(B,c));await t('stranger list '+c,no,L(X,c));await t('signed out '+c,no,L(Z,c));await t('revoked '+c,no,L(O,c))}
for(const c of['people','weeks','settings'])await t('staff list '+c,yes,L(F,c));for(const c of['jobs','avail','drafts','hours','codes','requests'])await t('staff no list '+c,no,L(F,c));
await t('own avail',yes,R(F,'avail/finn'));await t('other avail',no,R(F,'avail/ava'));await t('own job hidden',no,R(F,'jobs/finn'));
await t('save avail',yes,W(F,'avail/finn',{can:[2,3],at:['g'],want:2}));await t('avail other',no,W(F,'avail/ava',{can:[2],at:['g'],want:2}));await t('avail extra key',no,W(F,'avail/finn',{can:[2],at:['g'],want:2,tier:'core'}));await t('avail 99',no,W(F,'avail/finn',{can:[2],at:['g'],want:99}));
for(const p of['people/finn','weeks/w_g','drafts/w_g','hours/w_g','settings/main','jobs/finn','managers/f1','codes/CCCCCCCC'])await t('staff write '+p,no,W(F,p,{p:'finn'}));
await t('stranger manager',no,W(X,'managers/stranger',{ok:true}));await t('boss adds manager',no,W(B,'managers/x',{ok:true}));
await t('own requests',yes,getDocs(query(collection(F,'requests'),where('p','==','finn'))));await t('others requests',no,getDocs(query(collection(F,'requests'),where('p','==','ava'))));
await t('ask off',yes,W(F,'requests/n1',off));await t('self approve',no,W(F,'requests/n2',{...off,state:'yes'}));await t('for another',no,W(F,'requests/n3',{...off,p:'ava'}));await t('fake ask',no,W(F,'requests/n4',{...off,kind:'ask'}));await t('approve own later',no,updateDoc(doc(F,'requests/n1'),{state:'yes'}));
await t('answer ask',yes,updateDoc(doc(F,'requests/f1'),{state:'yes'}));await t('move ask',no,updateDoc(doc(F,'requests/f1'),{days:['2027-01-14']}));await t('mark done',no,updateDoc(doc(F,'requests/f1'),{state:'done'}));
await t('cancel own',yes,deleteDoc(doc(F,'requests/n1')));await t('cancel approved',no,deleteDoc(doc(F,'requests/f2')));await t('cancel other',no,deleteDoc(doc(F,'requests/a1')));
await t('join good',yes,W(X,'members/stranger',{code:'BBBBBBBB',p:'ava'}));await t('join as other',no,W(X,'members/stranger',{code:'BBBBBBBB',p:'finn'}));await t('join bad code',no,W(X,'members/stranger',{code:'QQQQQQQQ',p:'ava'}));await t('join for other uid',no,W(X,'members/f1',{code:'BBBBBBBB',p:'ava'}));
await t('joined reads',yes,L(X,'weeks'));await t('boss removes code',yes,deleteDoc(doc(B,'codes/BBBBBBBB')));await t('cut off',no,L(X,'weeks'));await t('boss hours',yes,W(B,'hours/w_g',{e:{}}));
console.log(n-bad+'/'+n+' rules checks passed');await env.cleanup();process.exit(bad?1:0)

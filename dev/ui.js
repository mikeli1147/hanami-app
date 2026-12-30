// Practice mode walk-through on a phone-sized screen.
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const types={js:'text/javascript',css:'text/css',html:'text/html',png:'image/png',webmanifest:'application/manifest+json'};
const srv=http.createServer((q,r)=>{let u=q.url.split('?')[0];if(u==='/')u='/index.html';const f=path.join(__dirname,'../public',u);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':types[f.split('.').pop()]||'text/plain'});r.end(fs.readFileSync(f))}).listen(5801);
const OUT='/tmp/claude-0/s/672730852771/scratchpad/shots/';fs.mkdirSync(OUT,{recursive:true});let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('FAIL',m)}};
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:390,height:844},acceptDownloads:true}),p=await c.newPage();p.setDefaultTimeout(4000);const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&!/fonts|ERR_/.test(m.text())&&errs.push(m.text()));
await p.clock.setFixedTime(new Date('2027-01-05T15:00:00-05:00'));await p.goto('http://127.0.0.1:5801/?practice');
const T=()=>p.innerText('#app'),tap=(a,v)=>p.click(`[data-a="${a}"]${v!==undefined?`[data-v="${v}"]`:''}`),shot=async f=>{ok(await p.evaluate(()=>document.documentElement.scrollWidth<=390),'sideways scroll '+f);await p.screenshot({path:OUT+f+'.png',fullPage:true})};
try{
await shot('b-home');let t=await T();ok(/things to do/.test(t),'home todo');ok(/Leo wants/.test(t),'leo');
await p.click('nav [data-v=sched]');ok(/Jan 10 to 16/.test(await T()),'next week');await tap('auto');t=await T();await shot('b-sched');console.log(t.replace(/\n+/g,' | ').slice(0,900));
ok(await p.isEnabled('[data-a=share]'),'share on');await tap('share');ok(/Shared/.test(await p.innerText('[data-a=share]')),'shared');
await tap('loc','h');await tap('auto');await shot('b-sched-h');
await p.click('.day >> nth=3');await shot('b-day');t=await T();console.log(t.replace(/\n+/g,' | ').slice(0,700));await p.click('[data-a=toggle] >> nth=0');ok(/2 of 3|1 of 3/.test(await T()),'removed one');
await p.click('nav [data-v=hours]');await tap('loc','g');await shot('b-hours');await tap('fin','21:30');await tap('talk');await p.fill('#f-talk','Kevin finished Sunday 9:00');await shot('b-talk');t=await T();ok(/Kevin, Sun, Jan 3/.test(t),'voice '+t.slice(0,400));await tap('talkSave');
await tap('allOn');await tap('calc');await shot('b-totals');console.log((await T()).replace(/\n+/g,' | ').slice(0,500));
await tap('hweek','-1');await tap('sum','b');await shot('b-totals-both');console.log((await T()).replace(/\n+/g,' | ').slice(0,500));
const [d]=await Promise.all([p.waitForEvent('download'),tap('csv')]);console.log(fs.readFileSync(await d.path(),'utf8').slice(0,500));
await p.click('nav [data-v=staff]');await shot('b-staff');await p.click('[data-a=person][data-v=""]');await p.fill('#f-name','Kevin');await tap('savePerson');ok(/already a Kevin/.test(await p.innerText('#toast')),'dup');await p.fill('#f-name','<b>Bo');await tap('savePerson');await shot('b-person');ok((await T()).includes('<b>Bo'),'escaped');ok(/[A-Z2-9]{8}/.test(await T()),'code');
await p.click('nav [data-v=staff]');await tap('go','settings');await shot('b-settings');await p.fill('#f-gneed2','9');await p.fill('#f-gflex2','10');await tap('saveSet');ok(/more part-time/.test(await p.innerText('#toast')),'bad set');await p.fill('#f-gflex2','1');await tap('saveSet');
await p.goBack();ok(true,'back');
await tap('role','staff');await shot('s-home');ok(/you work today/.test(await T()),'finn');await tap('answer');t=await T();await tap('sure','sick');await tap('sick');ok(/Mimi will see/.test(await T()),'sick');
await p.click('nav [data-v=sched]');await shot('s-week');await tap('view','me');await shot('s-week-me');await p.click('nav [data-v=days]');await shot('s-days');await tap('can','6');await tap('want','1');await tap('saveDays');ok(/Saved/.test(await p.innerText('[data-a=saveDays]')),'saved days');
await p.click('nav [data-v=off]');await tap('pick','2027-01-19');await tap('pick','2027-01-20');await shot('s-off');await tap('sendOff');ok(/Waiting/.test(await T()),'waiting');
await tap('role','boss');t=await T();await shot('b-home2');ok(/Finn can't make it today/.test(t),'boss sees sick');ok(/Finn wants/.test(t),'boss sees off');await tap('cover');await shot('b-cover');ok(/Tue, Jan 5/.test(await T()),'cover day');ok(!/Finn\n/.test((await T()).split('Can work')[0].split('Not free')[0]),'finn off');
}catch(e){bad++;console.log('STOP',e.message.split('\n').slice(0,4).join(' '));await p.screenshot({path:OUT+'stop.png'})}
ok(!errs.length,'errors '+errs.join(' // '));console.log(`${n-bad}/${n} screen checks`);await b.close();srv.close()})()

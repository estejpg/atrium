// Install nothing. Use an already provisioned Playwright via NODE_PATH.
// Only target the local test server and new, empty contexts.
const {chromium}=require('playwright'),fs=require('node:fs'),{execFileSync}=require('node:child_process')
const origin='http://127.0.0.1:'+(process.env.PORT||5396)
const source=name=>fs.readFileSync('tests/'+name+'.js','utf8')
const search=execFileSync('python3',['tests/search.py','--js'],{encoding:'utf8'})
;(async()=>{
const b=await chromium.launch()
console.log(new Date(), b.version(),origin)
const run=async(name,w=1280,h=800)=>{
 const ctx=await b.newContext({viewport:{width:w,height:h}})
 const p=await ctx.newPage(), errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text().slice(0,200))})
 let timer
 try{
 await Promise.race([(async()=>{
 const path=name==='search'?'/search?q=%22in%20the%20beginning%22&s=john':name==='didache'?'/':name==='plan'?'/plan?d=01-01':'/bible/john/1'
 await p.goto(origin+path); await p.waitForFunction(()=>document.documentElement.dataset.theme); await p.waitForTimeout(500)
 if(!await p.title()||!await p.locator('body').innerText()||await p.locator('vite-error-overlay').count())throw Error('page identity')
 if(name==='print'){await p.evaluate(()=>{document.documentElement.dataset.theme='dark'});await p.emulateMedia({media:'print'});await p.waitForTimeout(300)}
 if(name==='offline'){await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.waitForTimeout(600)}
 if(name==='access'){if(!await p.evaluate(source('marks-seed')))throw Error('no marks');await p.reload();await p.waitForTimeout(600)}
 let results=await p.evaluate(name==='search'?search:source(name))
 if(name==='marks'){
 if(!results.next||!p.url().endsWith('/notes'))throw Error('missed reload')
 delete results.next;await p.reload();await p.waitForTimeout(600);Object.assign(results,await p.evaluate(source(name)))
 }
 if(name==='print'){const pdf=(await p.pdf({format:'A4'})).toString('latin1'),n=(pdf.match(/\/Type\s*\/Page[^s]/g)||[]).length;results['John 1 prints on 2 to 8 pages']=n>=2&&n<=8?'pass':'FAIL '+n}
 if(name==='offline'){
  // no connection at all, the service worker's own requests included
  await ctx.setOffline(true);await ctx.route('**/*',r=>r.abort('internetdisconnected'))
  const kept=await p.goto(origin+'/bible/john/3').then(()=>p.waitForSelector('.text .vs',{timeout:8000})).then(()=>p.locator('.text .vs').count(),()=>0)
  results['a kept chapter opens with no connection']=kept>20?'pass':'FAIL '+kept
  const other=await p.goto(origin+'/bible/acts/2').then(r=>r&&r.status(),()=>0),said=await p.locator('h1').innerText().catch(()=>'')
  results['a chapter not kept says it needs a connection']=other===503&&said.includes('needs a connection')?'pass':'FAIL '+other+' '+said
  await ctx.unroute('**/*');await ctx.setOffline(false)
  errors.splice(0,errors.length,...errors.filter(e=>!/ERR_INTERNET_DISCONNECTED|Failed to load resource|net::/.test(e)))
 }
 const rows=Object.entries(results)
 console.log(name,w,JSON.stringify(results))
 if(name==='access')for(const theme of ['light','sepia','dark'])for(const state of ['en','or','pa','il','ri','verse','word','word, interlinear','settings','go-to']){
  if(!Object.hasOwn(results,theme+' '+state)) errors.push('missing '+theme+' '+state)
 }
 if(rows.length<({reader:40,marks:34,search:36,didache:8,nestle:15,offline:6,plan:7,print:8,access:w<=860?31:30})[name])errors.push('required states missing')
 for(const [k,v] of rows){
 if(k.startsWith('times:'))continue
 if(name==='access'?(!Array.isArray(v)||v.length):v!=='pass')errors.push(k+': '+JSON.stringify(v))
 }
 })(),new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('timeout')),150000))])
 }catch(e){errors.push(String(e.stack))}
 finally{clearTimeout(timer);await ctx.close()}
 if(errors.length){console.error('FAIL',name,w,errors);process.exitCode=1}else console.log('PASS',name,w)
}
try{
 await Promise.all(['reader','marks','nestle','didache','search','print','plan','offline'].map(n=>run(n)))
 await Promise.all([[1280,800],[820,1024],[390,844],[320,700]].map(([w,h])=>run('access',w,h)))
} finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

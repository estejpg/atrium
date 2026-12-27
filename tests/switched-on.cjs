// Browser tests for a build made with work that is off by default switched on (see src/lib/flags.ts):
//   VITE_ATRIUM_SYNC=memory npm run build && PORT=5397 node tests/serve.mjs & PORT=5397 node tests/switched-on.cjs
// Install nothing. Use an already provisioned Playwright via NODE_PATH. Only the local test server, new empty contexts.
const {chromium}=require('playwright'),fs=require('node:fs')
const origin='http://127.0.0.1:'+(process.env.PORT||5397)
const source=name=>fs.readFileSync('tests/'+name+'.js','utf8')
const minimum=+(process.env.MIN_STATES||14)
;(async()=>{
 const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:1280,height:800}}),p=await ctx.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text().slice(0,200))})
 // nothing may leave the test server: the pretend server lives in the page
 p.on('request',r=>{if(!r.url().startsWith(origin))errors.push('request off the test server: '+r.url().slice(0,120))})
 try{
  await p.goto(origin+'/notes');await p.waitForFunction(()=>document.documentElement.dataset.theme)
  if(!await p.evaluate(source('sync-seed')))throw Error('no seed')
  await p.reload();await p.waitForTimeout(600)
  const results=await p.evaluate(source('sync-on'))
  if(fs.existsSync('tests/support-on.js'))Object.assign(results,await p.evaluate(source('support-on')))
  console.log('switched on',JSON.stringify(results))
  if(Object.keys(results).length<minimum)errors.push('required states missing')
  for(const [k,v] of Object.entries(results))if(v!=='pass')errors.push(k+': '+v)
 }catch(e){errors.push(String(e.stack))}
 finally{await b.close()}
 if(errors.length){console.error('FAIL',errors);process.exitCode=1}else console.log('PASS switched on')
})().catch(e=>{console.error(e);process.exitCode=1})

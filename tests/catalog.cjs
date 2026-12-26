const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs')
const origin='http://127.0.0.1:'+(process.env.PORT || 5396)
;(async()=>{
const b=await chromium.launch(),errors=[]
try{
for(const width of [1280,390,320]){
const p=await b.newPage({viewport:{width,height:840},reducedMotion:'reduce'})
p.on('pageerror',e=>errors.push(e.message))
p.on('request',r=>{if(!r.url().startsWith(origin+'/')&&!r.url().startsWith('data:'))errors.push(r.url())})
p.setDefaultTimeout(5800)
const check=async()=>{await p.waitForTimeout(450);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,p.url())}
const go=async path=>{assert.equal((await p.goto(origin+path)).status(),200);await check()}
const click=async sel=>{await p.locator(sel).first().click();await check()}
try{
await go('/')
if(width<860) await p.getByRole('button',{name:'Open the library'}).first().click()
const nav=p.locator('nav[aria-label=Library]:visible')
const catechisms=nav.getByRole('button',{name:'Catechisms',exact:true});await catechisms.click();await check()

await nav.locator('a[href="/shelf/catechisms"]').click();await check()
await click('main a[href="/read/catechism-of-the-catholic-church"]')
await p.getByText('Availability',{exact:true}).waitFor()
assert.equal(await p.locator('main a[href^="/read/"]').count(),0)
await go('/shelf/councils');await click('main a[href="/read/vatican-ii"]')
assert.equal(await p.locator('main a[href*="vatican.va"]').count(),0)
await go('/')
await p.locator('.intro button').click()
const input=p.locator('dialog.palette input')
await input.fill('tob')
await check()
assert.equal(await p.locator('dialog a[href^="/bible/tobit"]').count(),0)
await input.fill('ccc')
await p.locator('dialog a[href="/read/catechism-of-the-catholic-church"]').first().waitFor()
await go('/search?q=G26');await p.locator('.status').filter({hasText:'106'}).waitFor()
await go('/api');assert.equal(await p.locator('main a[href^="/data/"]').count()>=14,true)
await go('/bible/john/1');await p.locator('.vs[data-vs="1"] .w').getByText('Word',{exact:true}).first().click()
await p.locator('.conc h3').filter({hasText:'331'}).waitFor()
await p.locator('.lexical .headword').filter({hasText:/λόγος/i}).waitFor()
await p.locator('.lexical .headword').scrollIntoViewIfNeeded()
await p.waitForFunction(()=>document.querySelector('.lexical')?.innerText.includes('λόγος'),null,{timeout:4000})

assert.match(await p.locator('.lexical').innerText(),/λόγος/i)
console.log('PASS',width,'sidebar → Catechisms → catalog notice, council notice, G26, local API, John 1 λόγος')
}catch(e){console.log('FAIL',width,e.message.slice(0,550),p.url());errors.push(width)}
finally{await p.close()}
}
const words=await b.newPage()
await words.goto(origin+'/word')
await words.waitForTimeout(700)
const results=await words.evaluate(fs.readFileSync('tests/word.js','utf8'))
assert.ok(Object.keys(results).length>=10 && Object.values(results).every(x=>x==='pass'),JSON.stringify(results))
console.log('PASS word study and API',Object.keys(results).length)
}finally{await b.close()}
console.log('Errors or external loads',errors.slice(0,9));assert.equal(errors.length,0)
})().catch(e=>{console.error(e);process.exitCode=1})

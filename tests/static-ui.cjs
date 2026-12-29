/* Run with PLAYWRIGHT_MODULE pointing at the installed playwright package. */
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),payload=JSON.parse(fs.readFileSync(path.join(root,'data/static-corpus.json'),'utf8'));
(async()=>{
 const server=http.createServer((req,res)=>{
  let relative;try{relative=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';}catch{res.writeHead(400).end();return;}
  if(!/^(?:assets\/[^/]+\.(?:js|css|webp|svg)|assets\/fonts\/[^/]+\.woff2|data\/[^/]+\.(?:csv|json)|(?:index|dictionary|statistics|texts|corpus|glossary|about)\.html)$/.test(relative)){res.writeHead(404).end();return;}
  fs.readFile(path.join(root,relative),(e,data)=>{res.writeHead(e?404:200,{'Content-Type':({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'})[path.extname(relative)]||'text/plain; charset=utf-8'});res.end(e?'Not found':data);});
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'msedge'});
  const context=await browser.newContext({permissions:['clipboard-read','clipboard-write']});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  fs.mkdirSync(path.join(root,'.private'),{recursive:true});
  const settled=()=>page.waitForFunction(()=>document.getElementById('status')?.textContent.startsWith('Найдено'));
  const preview='http://127.0.0.1:8767/';
  const localFile=require('node:url').pathToFileURL(path.join(root,'corpus.html')).href+'?query=AOR#example';
  await page.route(preview+'kusur-preview',r=>r.abort());
  await page.goto(localFile);
  assert.equal(await page.locator('main [role="status"] a').getAttribute('href'),preview+'corpus.html?query=AOR#example');
  await page.unroute(preview+'kusur-preview');
  for(const width of [1280,375]){
   await page.setViewportSize({width,height:950});
   for(const filename of ['corpus.html','index.html','dictionary.html','texts.html','glossary.html','statistics.html','about.html']){
    await page.goto(origin+'/'+filename);
    if(filename==='index.html'){
     await page.waitForFunction(()=>document.querySelector('#entries').textContent && document.querySelector('.panorama').naturalWidth>0);
     assert.equal(await page.locator('figcaption').innerText(),'кутан Камбулат, март 2026');
     assert(await page.evaluate(()=>{
      const photo=document.querySelector('.panorama');
      return Math.abs(photo.height-photo.width*photo.naturalHeight/photo.naturalWidth)<1 &&
       document.querySelector('figcaption').getBoundingClientRect().bottom<=document.querySelector('.welcome h1').getBoundingClientRect().top;
     }), 'Full photo above text at '+width);
     assert.equal(await page.locator('.project-intro p').count(),2);
     assert.equal(await page.locator('.directory h2').count(),4);
     assert.equal(await page.locator('.directory p').count(),0);
     assert.deepEqual(await page.locator('.directory span').evaluateAll(nodes=>nodes.map(n=>n.id)),['entries','sentences']);
    }else if(filename==='about.html'){
     assert.equal(await page.locator('nav [aria-current="page"]').textContent(),'О нас');
     assert.equal(await page.locator('.participants li').count(),10);
     assert.deepEqual(await page.locator('.contacts a').evaluateAll(links=>links.map(a=>a.href)),
       ['mailto:lilya.fayzeeva@yandex.ru','mailto:diana.khayaleeva@gmail.com']);
    }else await settled();
    await page.evaluate(()=>document.fonts.ready);
    for(const family of ['Literata','Onest']){
     assert(await page.evaluate(name=>Array.from(document.fonts).some(f=>f.family===name&&f.status==='loaded'),family),
      filename+' missing font '+family);
    }
    assert.equal((await page.locator('.brand').textContent()).trim(),'');
    assert.equal(await page.locator('.brand img').getAttribute('src'),'assets/logo.svg');
    assert.equal(await page.locator('link[rel="icon"]').getAttribute('href'),'assets/logo.svg');
    assert.equal(await page.locator('nav a').count(),6);
    assert.equal(await page.locator('nav a[href="about.html"]').count(),1);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),filename+' overflow '+width);
    if(width===375&&await page.locator('.mobile-options').count()){
     await page.click('.mobile-options');
     assert(await page.locator('.filter-row').isVisible());
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),filename+' expanded overflow');
     await page.click('.mobile-options');
    }
    if(filename==='corpus.html'){
     assert.equal(await page.locator('.corpus-example').count(),payload.stats.sentences);
     await page.screenshot({path:path.join(root,'.private','corpus-'+width+'.png'),fullPage:false});
    }
   }
  }
  await page.setViewportSize({width:1280,height:950});
  await page.goto(origin+'/index.html');
  await page.fill('input[name=query]','год');
  await page.click('form button');await settled();
  assert.equal(new URL(page.url()).pathname,'/dictionary.html');
  assert(await page.locator('#rows mark').count()>0);
  await page.click('#clear');await settled();
  await page.selectOption('#pos-filter','noun');await settled();
  await page.reload();await settled();
  assert.equal(await page.inputValue('#pos-filter'),'noun');
  const source=require('../assets/search.js');
  const nouns=source.parseCSV(fs.readFileSync(path.join(root,'data/Kusur_dict.csv'),'utf8')).filter(row=>row.pos.split('/').includes('noun'));
  const csv=page.waitForEvent('download');await page.click('#download-results');
  const exported=source.parseCSV(fs.readFileSync(await (await csv).path(),'utf8'));
  assert.deepEqual(exported,nouns);
  await page.selectOption('#content-filter','corpus');await settled();
  assert.equal(await page.locator('[data-examples]').count(),nouns.filter(r=>payload.examples[r.entry_id]?.length).length);
  await page.click('#reset-filters');await settled();assert.equal(await page.inputValue('#content-filter'),'');
  await page.goto(origin+'/texts.html?file-filter='+encodeURIComponent(payload.texts[0].title));await settled();
  await page.locator('.file-heading a').click();await settled();
  assert.equal(await page.inputValue('#scope'),payload.texts[0].id);
  await page.goto(origin+'/statistics.html?unit=g&query=AOR');await settled();
  const aor=page.locator('#rows tr').filter({has:page.getByText('AOR',{exact:true})});
  const link=aor.locator('a').first(),freq=Number(await link.textContent());
  await link.click();await settled();
  assert(await page.isChecked('#whole'));
  assert.equal(await page.locator('.corpus-word:has(.morph-gloss mark)').count(),freq);
  await page.locator('#selection summary').click();await page.selectOption('#measure','g');
  assert(await page.locator('#top span').count()>0);
  await page.goto(origin+'/corpus.html?query=AOR&fields=g&exact=1');await settled();
  assert(await page.locator('.morph-gloss mark').count()>0);
  const count=await page.locator('.corpus-example').count();assert(count>0&&count<payload.stats.sentences);
  const share=page.url();await page.reload();await settled();assert.equal(await page.locator('.corpus-example').count(),count);
  await page.getByText('Отображение и выгрузка',{exact:true}).click();
  await page.selectOption('#mode','kwic');await settled();await page.waitForSelector('.kwic-line');
  await page.selectOption('#mode','interlinear');await settled();
  await page.locator('[data-copy]').first().click();assert((await page.evaluate(()=>navigator.clipboard.readText())).includes('corpus.html#'));
  await page.locator('[data-save]').first().click();await page.check('#savedOnly');await settled();assert.equal(await page.locator('.corpus-example').count(),1);
  await page.reload();await settled();assert((await page.evaluate(()=>JSON.parse(localStorage.getItem('kusur-examples')))).length===1);
  await page.getByText('Отображение и выгрузка',{exact:true}).click();
  const download=page.waitForEvent('download');await page.click('#download');assert.equal((await download).suggestedFilename(),'kusur-examples.tsv');
  await page.locator('.sentence-heading a').nth(1).click();await settled();
  assert.equal(await page.inputValue('#query'),'');assert.equal(await page.inputValue('#ag'),'');
  assert(await page.locator('.corpus-example').count()>0);
  await page.goto(origin+'/corpus.html');await settled();
  await page.getByText('Клавиатура',{exact:true}).click();await page.fill('#query','ab');await page.locator('#query').evaluate(e=>e.setSelectionRange(1,1));
  const key=page.locator('#letter-panel button').filter({hasText:'ʕ'}).first();await key.click();assert.equal(await page.inputValue('#query'),'aʕb');
  await page.click('#clear');await settled();await page.check('#regex');await page.fill('#query','[');await page.waitForFunction(()=>!document.getElementById('error').hidden);assert((await page.locator('#error').innerText()).includes('Ошибка'));
  await page.click('#clear');await settled();assert.equal(await page.locator('.corpus-example').count(),payload.stats.sentences);
  const entry=Object.keys(payload.examples)[0];await page.goto(origin+'/index.html#'+entry);await settled();
  const row=page.locator('[id="'+entry+'"]');await row.locator('[data-examples]').click();const exampleRow=page.locator('[id="examples-'+entry+'"]');assert(await exampleRow.isVisible());assert.equal(await exampleRow.locator('td').getAttribute('colspan'),'5');
  await exampleRow.getByText('Все примеры статьи в корпусе').click();await settled();assert.equal(await page.locator('.corpus-example').count(),payload.examples[entry].length);
  const linked=page.locator('.word-details a[href*="'+entry+'"]').first();await linked.locator('..').locator('..').evaluate(e=>e.open=true);await linked.click();await settled();assert.equal(new URL(page.url()).hash,'#'+entry);
  await page.goto(origin+'/glossary.html');await settled();await page.fill('#query','AOR');await settled();await page.locator('#rows a').filter({hasText:/^AOR$/}).click();await settled();assert(await page.locator('.morph-gloss mark').count()>0);
  const long=structuredClone(payload);long.texts[0].sentences[0].w=Array.from({length:85},()=>structuredClone(payload.texts[0].sentences[0].w[0]));
  await page.route('**/data/static-corpus.json',r=>r.fulfill({json:long}));await page.goto(origin+'/corpus.html');await settled();
  await page.setViewportSize({width:375,height:950});await page.locator('.long-example summary').first().click();assert(await page.locator('.long-example').first().evaluate(e=>e.open));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.unroute('**/data/static-corpus.json');
  // Force a genuinely expensive regexp; ensure terminating a worker recovers the UI.
  const large=structuredClone(payload);large.texts[0].sentences[0].w[0].f='a'.repeat(36)+'!';
  await page.route('**/data/static-corpus.json',r=>r.fulfill({json:large}));
  await page.goto(origin+'/corpus.html');await settled();await page.click('.mobile-options');await page.check('#regex');await page.fill('#query','(a+)+$');
  await page.waitForFunction(()=>document.getElementById('error').textContent.includes('слишком долго'),{},{timeout:10000});
  await page.click('#clear');await settled();assert.equal(await page.locator('.corpus-example').count(),payload.stats.sentences);
  assert.deepEqual(errors,[]);
  console.log('PASS: 7 pages, CSV, frequencies, filters, desktop/mobile, highlights, URL, context, KWIC, clipboard, saved set, TSV, keyboard, dictionary links, glossary, invalid/slow regex recovery');
 }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});

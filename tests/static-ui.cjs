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
     assert.equal(await page.locator('figcaption').innerText(),'кутан Камбулат, апрель 2026');
     assert(await page.evaluate(()=>{
      const photo=document.querySelector('.panorama');
      const style=getComputedStyle(photo);
      return style.objectFit==='cover' && style.objectPosition==='50% 0%' &&
       Math.abs(photo.height-photo.width*photo.naturalHeight/photo.naturalWidth/2)<1 &&
       document.querySelector('figcaption').getBoundingClientRect().bottom<=document.querySelector('.welcome h1').getBoundingClientRect().top;
     }), 'Top half of photo above text at '+width);
     assert.equal(await page.locator('.project-intro p').count(),2);
     assert.equal(await page.locator('.directory h2').count(),4);
     assert.equal(await page.locator('.directory p').count(),0);
     assert.deepEqual(await page.locator('.directory span').evaluateAll(nodes=>nodes.map(n=>n.id)),['entries','sentences']);
    }else if(filename==='about.html'){
     assert.equal(await page.locator('nav [aria-current="page"]').textContent(),'О нас');
     const [leader,...participants]=await page.locator('.participants li').allTextContents();
     assert.equal(leader,'Руководитель проекта — Константин Филатов*^');
     assert.equal(participants.length,9);
     assert(participants.includes('Варя Николаева*') && participants.includes('Лиля Файзеева*'));
     const surnames=participants.map(name=>name.replace(/[*^]+$/, '').split(/\s+/).pop());
     assert.deepEqual(surnames,[...surnames].sort((a,b)=>a.localeCompare(b,'ru')));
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
  const choose=async(id,value)=>{
    if(!await page.locator('#'+id).evaluate(m=>m.open))await page.click('#'+id+' summary');
    await page.check('[name="'+id+'"][value="'+value+'"]');await settled();
  };
  await choose('pos-filter','noun');
  await page.reload();await settled();
  assert(await page.isChecked('[name=pos-filter][value=noun]'));
  const source=require('../assets/search.js');
  const nouns=source.parseCSV(fs.readFileSync(path.join(root,'data/Kusur_dict.csv'),'utf8')).filter(row=>row.pos.split('/').includes('noun'));
  const csv=page.waitForEvent('download');await page.click('#download-results');
  const exported=source.parseCSV(fs.readFileSync(await (await csv).path(),'utf8'));
  assert.deepEqual(exported,nouns);
  await choose('content-filter','corpus');await page.keyboard.press('Escape');
  assert.equal(await page.locator('[data-examples]').count(),nouns.filter(r=>payload.examples[r.entry_id]?.length).length);
  await page.click('#reset-filters');await settled();assert.equal(await page.locator('#active-filters button').count(),0);
  const dictionary=source.parseCSV(fs.readFileSync(path.join(root,'data/Kusur_dict.csv'),'utf8'));
  const checkCount=async(expected)=>assert.equal(await page.textContent('#status'),'Найдено '+expected.length+' из '+dictionary.length+' записей');
  await choose('source-filter','Исаков');
  await checkCount(dictionary.filter(r=>r.sources.includes('Исаков')));
  await choose('source-filter','IDS');
  const union=dictionary.filter(r=>/Исаков|IDS/.test(r.sources));
  await checkCount(union);
  await page.reload();await settled();await checkCount(union);
  await page.getByRole('button',{name:'Убрать фильтр Исаков'}).click();await settled();
  await checkCount(dictionary.filter(r=>r.sources.includes('IDS')));
  await choose('pos-filter','verb');await page.keyboard.press('Escape');
  await checkCount(dictionary.filter(r=>r.sources.includes('IDS')&&r.pos.split('/').includes('verb')));
  await page.click('#reset-filters');await settled();
  await page.click('#area-picker summary');await page.click('[data-preset=word]');await settled();
  await page.click('label:has([name=script][value=cyrillic]) span');await settled();
  await page.selectOption('#match','exact');await settled();
  await page.fill('#query','аб.и');await settled();
  assert.equal(await page.locator('.lemma mark').first().textContent(),'абзи');
  await page.fill('#query','аб*и');await settled();
  assert(await page.locator('.lemma mark').count()>0);
  await page.click('label:has([name=script][value=latin]) span');await settled();
  assert(await page.isVisible('#empty'));
  await page.fill('#query','ab.i');await settled();
  assert(await page.locator('.latin mark').count()>0);
  await page.click('#options-picker summary');await page.check('#regex');await settled();
  await page.fill('#query','^ab.*i$');await settled();
  assert(await page.locator('.latin mark').count()>0);
  await page.click('#open-help');assert(await page.isVisible('#search-help'));await page.click('#close-help');
  await page.route('**/data/Kusur_dict.csv',r=>r.fulfill({body:'pos,cyrillic orthography,latin orthography,variant,forms,в лит.варианте,entry_id,swadesh_number,swadesh_concept,sources\nnoun,а,a,,,,kus-a,1,тест,\nnoun,б,b,,,,kus-b,,,'}));
  await page.goto(origin+'/dictionary.html');await settled();
  await choose('list-filter','swadesh');
  assert.equal(await page.locator('#rows tr').count(),1);
  assert((await page.innerText('#rows')).includes('тест'));
  await page.unroute('**/data/Kusur_dict.csv');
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
  await page.goto(origin+'/statistics.html');await settled();
  await page.selectOption('#unit','lexeme');
  assert.equal(await page.textContent('#term'),'Лексема');
  const firstLexeme=page.locator('#rows tr').first();
  const lemma=await firstLexeme.locator('td').first().textContent();
  const total=Number(await firstLexeme.locator('a').first().textContent());
  await page.reload();await settled();
  assert.equal(await page.inputValue('#unit'),'lexeme');
  await firstLexeme.locator('a').first().click();await settled();
  assert(await page.isChecked('#fields input[value="lexeme"]'));
  assert.equal(await page.inputValue('#query'),lemma);
  assert.equal(await page.locator('.corpus-word:has(.word-details mark)').count(),total);
  await page.locator('#selection summary').click();await page.selectOption('#measure','lexeme');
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
  const be=source.parseCSV(fs.readFileSync(path.join(root,'data/Kusur_dict.csv'),'utf8')).find(r=>r['latin orthography']==='b-aʕzi').entry_id;
  await page.goto(origin+'/corpus.html?entry='+be);await settled();
  for(const word of ['baʕá','jára','jaʕá']){
    const token=page.locator('.corpus-word').filter({has:page.locator('.surface mark',{hasText:word})}).first();
    assert(await token.locator('.morph-form .stem-link[href$="'+be+'"]').count());
  }
  await page.locator('.morph-form .stem-link[href$="'+be+'"]').first().click();await settled();
  await page.locator('[data-examples="'+be+'"]').click();
  assert(await page.locator('#examples-'+be+' .surface mark').count()>=3);
  const tentative=payload.texts.flatMap(t=>t.sentences.flatMap(s=>s.w.flatMap(w=>w.a.flat()))).find(m=>m.link==='gloss');
  if(tentative){
    await page.goto(origin+'/corpus.html?entry='+tentative.entry);await settled();
    assert(await page.locator('.link-note').count()>0);
    assert(await page.locator('.morph-form .tentative').count()>0);
  }
  const long=structuredClone(payload);long.texts[0].sentences[0].w=Array.from({length:85},()=>structuredClone(payload.texts[0].sentences[0].w[0]));
  await page.route('**/data/static-corpus.json',r=>r.fulfill({json:long}));await page.goto(origin+'/corpus.html');await settled();
  await page.setViewportSize({width:375,height:950});await page.locator('.long-example summary').first().click();assert(await page.locator('.long-example').first().evaluate(e=>e.open));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.unroute('**/data/static-corpus.json');
  // Loading the worker on a slow connection must not consume the query timeout.
  await page.route('**/assets/static-worker.js',async route=>{
   await new Promise(resolve=>setTimeout(resolve,3500));
   await route.continue();
  },{times:1});
  await page.goto(origin+'/corpus.html');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Найдено'),null,{timeout:10000});
  assert.equal(await page.locator('.corpus-example').count(),payload.stats.sentences);
  assert(await page.locator('#error').isHidden());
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

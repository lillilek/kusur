const assert=require('node:assert/strict');
global.KusurSearch=require('../assets/search.js');
const {search,spans}=require('../assets/static-search.js');
const opts={q:'',fields:['w','s','l','f','g','p','r'],advanced:{}};
assert.deepEqual(spans('baʕá','w','baʕa',opts),[[0,4]]);
assert.deepEqual(spans('b-aʕá','w','baʕa',opts),[[0,5]]);
assert.deepEqual(spans('Ӏá','w','1a',opts),[[0,2]]);
assert.deepEqual(spans('ёлка','r','елка',opts),[[0,4]]);
assert.deepEqual(spans('šá','w','sa',{...opts,marks:true}),[[0,2]]);
assert.equal(spans('й','w','и',{...opts,marks:true}),null);
assert.equal(spans('PL.OBL','g','PL',{...opts,exact:true}),null);
assert.deepEqual(spans('-PL','g','PL',{...opts,exact:true}),[[1,3]]);
assert.deepEqual(spans('á','w','^',{...opts,regex:true}),[]);
assert.throws(()=>spans('x','w','[',{...opts,regex:true}));
const m=(f,g,l='root')=>({f,g,l,entry:''});
const doc={id:'one',textId:'T',s:'a , b',r:'перевод',w:[
 {f:'a',p:'n',punct:false,a:[[m('a','A'),m('-x','X')],[m('a','B'),m('-y','Y')]]},
 {f:',',p:'',punct:true,a:[]},{f:'b',p:'v',punct:false,a:[[m('b','C','second')]]}]};
assert.equal(search([doc],opts).length,1);
assert.equal(search([doc],{...opts,fields:[]}).length,0);
assert.equal(search([doc],{...opts,advanced:{aw:'a',af:'x',ag:'B'}}).length,0,'cannot mix alternative analyses');
assert.equal(search([doc],{...opts,advanced:{aw:'a',ag:'A * X',second:'second',lo:0,hi:0}}).length,1,'punctuation does not count');
assert.equal(search([doc],{...opts,advanced:{aw:'b',second:'a',lo:0,hi:0}}).length,0);
assert.equal(search([doc],{...opts,advanced:{aw:'b',second:'a',lo:0,hi:0,free:true}}).length,1);
assert.equal(search([doc],{...opts,advanced:{aw:'a',second:'second',lo:0,hi:0,role:'exclude'}}).length,0);
assert.equal(search([doc],{...opts,advanced:{aw:'a',al:'!root'}}).length,0);
assert.equal(search([doc],{...opts,q:'Y',fields:['g']})[0][1]['g0.1.1'].length,1);
assert.throws(()=>search([doc],{...opts,advanced:{lo:2,hi:1}}));
const fallback=structuredClone(doc);fallback.w[0].p='';fallback.w[0].a[0][0].p='noun';
assert.equal(search([fallback],{...opts,q:'noun',fields:['p']}).length,1);
assert.equal(search([fallback],{...opts,advanced:{ap:'noun'}}).length,1);
global.window=global;require('../assets/corpus-render.js');
const copied=CorpusRender.plain(doc);assert(copied.includes('A-X / B-Y'),'copied glosses retain explicit boundaries');
assert(CorpusRender.article(fallback,{'p0.0.0':[[0,4]]}).includes('<mark>noun</mark>'));
console.log('PASS: normalization offsets, regex, exact gloss, alternatives, sequences, distance, negation');
const frequencies=require('../assets/frequencies.js');
const {texts,stats}=require('../data/static-corpus.json');
const sentences=texts.flatMap(t=>t.sentences);
assert.equal(frequencies([doc],'l').counts.get('root'),1,'one word, multiple analyses');
assert.equal(frequencies([doc],'w').tokens,2,'punctuation is not a token');
assert.equal(spans('b-aʕá','w','baʕa',{whole:true}),null);
assert.deepEqual(spans('-PL','g','PL',{whole:true}),[[1,3]]);
const lexicalDoc={...doc,w:[
 {f:'abc',a:[[{type:'root',l:'a'},{type:'stem',l:'b'},{type:'suffix',l:'c'}],
             [{type:'stem',l:'a',entry:'different'},{type:'enclitic',l:'d'}]]},
 {f:'ba',a:[[{type:'prefix',l:'a'},{type:'root',l:'b'},{type:'stem',l:'?'}]]},
 {f:'?',punct:true,a:[[{type:'root',l:'a'}]]}
]};
assert.deepEqual([...frequencies([lexicalDoc],'lexeme').counts],[['a',1],['b',2]]);
const lexicalMatches=search([lexicalDoc],{...opts,whole:true,q:'a',fields:['lexeme']});
assert.deepEqual(Object.keys(lexicalMatches[0][1]),['l0.0.0','l0.1.0']);
assert.equal(search([lexicalDoc],{...opts,whole:true,q:'c',fields:['lexeme']}).length,0);
assert.equal(search([lexicalDoc],{...opts,whole:true,q:'c',fields:['lexeme','l']}).length,1);
for(const field of ['g','w','l','lexeme']){
 const {counts,tokens}=frequencies(sentences,field);
 assert.equal(tokens,stats.words);
 for(const [term,count] of counts){
  const found=search(sentences,{...opts,whole:true,q:term,fields:[field]});
  let words=0;
  for(const [,hits] of found){
   words+=new Set(Object.keys(hits).map(k=>k.split('.')[0])).size;
  }
  assert.equal(words,count,field+' '+term);
 }
}
console.log('PASS: all frequency links match the word counts');

const {sourceNames}=require('../assets/dictionary-filters.js');
const {prepare, search:lookup}=KusurSearch;
const entries=[
  {'cyrillic orthography':'абзи','latin orthography':'abzi',variant:'абзу',meaning_1_rus:'сказать',pos:'verb'},
  {'cyrillic orthography':'а-бáзи','latin orthography':'abázi',pos:'verb.PTCP'},
  {'cyrillic orthography':'гьар***','latin orthography':'har***'},
  {'cyrillic orthography':'кӀу́','latin orthography':'k’u',pos:'noun'},
  {'cyrillic orthography':'ази','latin orthography':'azi',pos:'verbXPTCP'},
];
const dictIndex=prepare(entries);
const find=(query,options={},hits)=>lookup(dictIndex,query,options,hits);
assert.deepEqual(find('аб.и'),[0]);
assert.deepEqual(find('ab*i'),[0,1]);
assert.deepEqual(find('a*zi'),[0,1,4]);
assert.deepEqual(find('аб*'),[0,1]);
assert.deepEqual(find('*зи'),[0,1,4]);
assert.deepEqual(find('з.',{match:'start'}),[]);
assert.deepEqual(find('аз.',{match:'exact'}),[4]);
assert.deepEqual(find('абзу',{selected:['variant'],script:'latin'}),[]);
assert.deepEqual(find('сказать',{script:'latin'}),[0]);
assert.deepEqual(find('abzi',{script:'cyrillic'}),[]);
assert.deepEqual(find('к1.'),[3]);
assert.deepEqual(find('\\*'),[2]);
assert.deepEqual(find('verb\\.PTCP',{selected:['grammar']}),[1]);
assert.deepEqual(find('verb.PTCP',{selected:['grammar']}),[1,4]);
assert.deepEqual(find('^ab.*i$',{regex:true}),[0,1]);
assert.throws(()=>find('[',{regex:true}));
assert.deepEqual(find('['),[]);
const ranges={};
assert.deepEqual(find('ab.zi',{match:'exact'},ranges),[1]);
assert.deepEqual(ranges[1]['latin orthography'],[[0,5]]);
const textIndex=prepare([{translation:'дом'},{translation:'д.м'}],'corpus');
assert.deepEqual(lookup(textIndex,'д.м',{mode:'corpus'}),[1]);
assert.deepEqual(sourceNames('IDS\nИсаков, 22-69\r\nИсаков, 73'),['IDS','Исаков']);
assert.deepEqual(sourceNames('kus_2026_djwg_1953_lex1; IDS'),['Полевые данные','IDS']);
assert.deepEqual(sourceNames(''),['Без источника']);
console.log('PASS: dictionary masks, literal symbols, match boundaries, alphabets and source normalization');

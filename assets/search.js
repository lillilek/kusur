/* Shared CSV parser and Unicode-aware search. No displayed data is modified. */
(function(root){
'use strict';
function parseCSV(text){
 text=text.replace(/^\uFEFF/,''); const rows=[];let row=[],cell='',quoted=false,closed=false;
 const endCell=()=>{row.push(cell);cell='';closed=false;};
 const endRow=()=>{endCell();rows.push(row);row=[];};
 for(let i=0;i<text.length;i++) {const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
  if(c===','){endCell();continue;}
  if(c==='\r'||c==='\n'){endRow();if(c==='\r'&&text[i+1]==='\n')i++;continue;}
  if(closed)throw Error('Недопустимый символ после кавычки в CSV');
  if(c==='"'){if(cell)throw Error('Кавычка внутри неэкранированного поля');quoted=true;}else cell+=c;
 }
 if(quoted)throw Error('Незакрытая кавычка в CSV');
 if(cell||row.length||closed)endRow();
 const headers=rows.shift()||[];
 return rows.map((r,i)=>{if(r.length!==headers.length)throw Error(`Строка ${i+2}: неверное число полей`);return Object.fromEntries(headers.map((h,j)=>[h,r[j]]));});
}
const DICT_FIELDS = [
 {id:'cyrillic',label:'Кириллица',keys:['cyrillic orthography'],word:true,default:true},
 {id:'latin',label:'Латиница',keys:['latin orthography'],word:true,default:true},
 {id:'variant',label:'Варианты',keys:['variant'],word:true,default:true},
 {id:'russian',label:'Значения RU',keys:['meaning_1_rus','meaning_2_rus'],default:true,ru:true},
 {id:'english',label:'Значения EN',keys:['meaning_1_eng','meaning_2_eng'],default:true},
 {id:'grammar',label:'Грамматика',keys:['pos','glossing label']},
 {id:'forms',label:'Формы',keys:['forms']},
 {id:'exampleText',label:'Кусурский текст',keys:['example_1_cyr','example_2_cyr']},
 {id:'exampleTranslation',label:'Перевод примера',keys:['example_1_rus','example_2_rus'],ru:true},
 {id:'comment',label:'Примечания',keys:['comment']},
 {id:'literary',label:'Литературный вариант',keys:['в лит.варианте']},
 {id:'origin',label:'Происхождение',keys:['происхождение']},
 {id:'sources',label:'Источники',keys:['sources']}
];
const CORPUS_FIELDS = [
 {id:'latin',label:'Латиница',keys:['latin'],default:true},
 {id:'cyrillic',label:'Кириллица',keys:['cyrillic'],default:true},
 {id:'translation',label:'Перевод',keys:['translation'],default:true,ru:true},
 {id:'comment',label:'Примечания',keys:['comment'],default:true}
];
const fields = mode => mode==='dictionary'?DICT_FIELDS:CORPUS_FIELDS;
// Keep й distinct from и even when other combining diacritics are ignored.
function withoutMarks(value){return value.normalize('NFC').replace(/[йЙ]|[^йЙ]+/gu,part=>/^[йЙ]$/u.test(part)?part:part.normalize('NFD').replace(/\p{M}/gu,'')).normalize('NFC');}
const withoutStress=value=>value.normalize('NFD').replace(/[\u0300\u0301\u0340\u0341]/gu,'').normalize('NFC');
function plain(value,group,ignoreMarks=false){
 let s=String(value??'').normalize('NFC').toLocaleLowerCase('ru');
 s=ignoreMarks?withoutMarks(s):withoutStress(s);
 if(group.ru)s=s.replace(/ё/g,'е');
 if(group.word)s=s.replace(/[1Ӏӏ]/gu,'ӏ').replace(/[\p{Pd}()\[\]{}'’‘ʼʹ′＇`´]/gu,'');
 else if(group.id==='cyrillic')s=s.replace(/[1Ӏӏ]/gu,'ӏ');
 return s;
}
function prepare(rows,mode='dictionary'){
 const spec=fields(mode);
 return rows.map((row,index)=>({index,row,fileId:row.fileId,values:spec.map(group=>({
  group,
  items:group.keys.filter(key=>row[key]).map(key=>{
   const value=String(row[key]).normalize('NFC');
   return {key,plain:[plain(value,group,false),plain(value,group,true)],regex:[value,withoutMarks(value)]};
  })
 }))}));
}

// The ordinary dictionary syntax has only two operators. Escape everything
// else before compiling, including user-entered regexp groups and brackets.
function pattern(query,group,options){
 if(options.regex)return new RegExp(query.normalize('NFC'),'giu');
 const term=plain(query.trim(),group,options.ignoreMarks);
 if(!term)return null;
 const mask=options.mode==='dictionary';
 let source='',leading=false,trailing=false;
 for(let i=0;i<term.length;i++){
  let char=term[i];
  if(mask && char==='\\' && ['.','*','\\'].includes(term[i+1])) char=term[++i];
  else if(mask && char==='*'){
   if(!i)leading=true;
   while(term[i+1]==='*')i++;
   trailing=i===term.length-1;
   source+='[\\s\\S]*';
   continue;
  }else if(mask && char==='.'){
   source+='[\\s\\S]';
   continue;
  }
  source+=char.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 }
 const match=options.match||'contains';
 const start=match==='start'||match==='exact'||(match==='contains'&&trailing&&!leading);
 const end=match==='end'||match==='exact'||(match==='contains'&&leading&&!trailing);
 return new RegExp((start?'^':'')+source+(end?'$':''),'gu');
}

// A variant or example can contain both alphabets. Leave translations,
// glosses and metadata alone even when the headword script is restricted.
function fitsScript(group,key,value,script){
 if(!script||script==='both')return true;
 if(group.id==='cyrillic'||group.id==='latin')return group.id===script;
 if(!['variant','forms','literary','examples','exampleText'].includes(group.id)||key.endsWith('_rus'))return true;
 return script==='latin'?!/\p{Script=Cyrillic}/u.test(value):!/\p{Script=Latin}/u.test(value);
}

function search(index,query,options={},hits){
 const {mode='dictionary',selected=fields(mode).filter(f=>f.default).map(f=>f.id),ignoreMarks=false,regex=false,fileId='*',script}=options;
 const pool=index.filter(x=>fileId==='*'||x.fileId===fileId);
 if(!selected.length)return [];
 const allowed=new Set(selected);
 if(mode==='dictionary'&&allowed.has('examples')){
  allowed.add('exampleText');
  allowed.add('exampleTranslation');
 }
 if(!(regex?query:query.trim()))return pool.map(x=>x.index);
 const variant=ignoreMarks?1:0;
 const patterns=new Map(fields(mode).filter(g=>allowed.has(g.id)).map(g=>[g.id,pattern(query,g,{...options,mode})]));
 const buckets=[[],[],[],[]];
 for(const item of pool){
  let rank=4;
  const ranges={};
  for(const {group,items} of item.values){
   const re=patterns.get(group.id);
   if(!re)continue;
   for(const value of items){
    const text=(regex?value.regex:value.plain)[variant];
    const spans=[];
    for(const m of text.matchAll(re)){
     if(mode==='dictionary'&&!fitsScript(group,value.key,m[0],script))continue;
     const score=mode==='dictionary'&&!regex&&group.word?(m[0]===text?0:m.index===0?1:2):3;
     rank=Math.min(rank,score);
     if(!hits)break;
     if(m[0])spans.push([m.index,m.index+m[0].length]);
    }
    if(spans.length)ranges[value.key]=originalOffsets(item.row[value.key],text,spans,group,ignoreMarks,regex);
   }
  }
  if(rank<4){
   buckets[rank].push(item.index);
   if(hits)hits[item.index]=ranges;
  }
 }
 return buckets.flat();
}

// Map positions in normalized text back to the NFC string used by CorpusRender.
function originalOffsets(raw,text,spans,group,ignoreMarks,regex){
 raw=raw.normalize('NFC');
 if(raw.length===text.length&&!/\p{M}/u.test(raw))return spans;
 const map=[];
 for(const m of raw.matchAll(/\P{M}\p{M}*|\p{M}/gu)){
  const piece=regex?(ignoreMarks?withoutMarks(m[0]):m[0]):plain(m[0],group,ignoreMarks);
  for(let i=0;i<piece.length;i++)map.push([m.index,m.index+m[0].length]);
 }
 return spans.filter(([a,b])=>map[a]&&map[b-1]).map(([a,b])=>[map[a][0],map[b-1][1]]);
}
root.KusurSearch={parseCSV,fields,plain,withoutMarks,withoutStress,prepare,search};
if(typeof module!=='undefined')module.exports=root.KusurSearch;
})(globalThis);

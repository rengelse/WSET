// Parse only; never evaluate the submitted site. Acorn 8.15.0 (MIT).
const fs = require('node:fs');
const acorn = require('./third_party/acorn/acorn.js');
const source = fs.readFileSync(0,'utf8');
function parse(text) {
  for (const sourceType of ['script','module']) {
    const comments=[], tokens=[];
    try { const ast=acorn.parse(text,{ecmaVersion:'latest',sourceType,onComment:comments,onToken:tokens,allowHashBang:true});return {comments,tokens,sourceType,ast}; } catch (_) {}
  }
  throw new Error('parse');
}
try {
  const {comments,sourceType}=parse(source);
  let result=source, maps=0, removed=0;
  for(const c of comments.reverse()) {
    const raw=source.slice(c.start,c.end), val=c.value.trim();
    const map=/^[#@]\s*sourceMappingURL\s*=/.test(val);
    // Preserve license/attribution and comments that can carry build/runtime annotations.
    if (!map && (raw.startsWith('#!') || /^!|@|#/.test(val) || /copyright|licen[cs]e|spdx|@preserve|@cc_on|\b(?:webpack|vite|rollup|eslint|prettier|istanbul|c8|ts-ignore|pure)\b/i.test(val))) continue;
    const replacement=' '+raw.replace(/[^\r\n\u2028\u2029]/g,'');
    result=result.slice(0,c.start)+replacement+result.slice(c.end);
    if(map) maps++;else removed++;
  }
  // Compact only whitespace outside tokens/comments. Keep every line-break boundary
  // (ASI), compare ASTs including literal raw values, and fall back if parsing changes.
  const cleaned=parse(result);
  const spans=[...cleaned.tokens.filter(t=>t.end>t.start).map(t=>({...t,comment:false})),...cleaned.comments.map(c=>({...c,comment:true}))].sort((a,b)=>a.start-b.start);
  const punct=new Set(['{','}','(',')','[',']',';',',']);
  let compact='',pos=0,prev=null;
  for(const t of spans){
    const gap=result.slice(pos,t.start),raw=result.slice(t.start,t.end);
    let sep=gap;
    if(/^\s+$/.test(gap)) {
      if(/[\r\n\u2028\u2029]/.test(gap))sep='\n';
      else if(prev&&!prev.comment&&!t.comment&&(punct.has(result.slice(prev.start,prev.end))||punct.has(raw)))sep='';
      else sep=' ';
    }
    compact+=sep+raw;pos=t.end;prev=t;
  }
  compact+=result.slice(pos).trimEnd();
  const canonical=ast=>JSON.stringify(ast,(k,v)=>k==='start'||k==='end'||k==='loc'||k==='range'?undefined:typeof v==='bigint'?String(v):v);
  let compacted=false;
  try {const p=parse(compact);if(p.sourceType===cleaned.sourceType && canonical(p.ast)===canonical(cleaned.ast) && compact.length<result.length){result=compact;compacted=true;}} catch (_) {}
  let renamed=false;
  if(process.argv.includes('--rename')) {
    const esbuild=require('esbuild');
    result=esbuild.transformSync(result,{loader:'js',target:'esnext',minifyIdentifiers:true,minifyWhitespace:true,minifySyntax:false,keepNames:true,legalComments:'inline',sourcemap:false,logLevel:'silent',charset:'utf8'}).code;
    parse(result);renamed=true;
  }
  process.stdout.write(JSON.stringify({code:result,maps,removed,renamed,sourceType,compacted}));
} catch (_) {process.exitCode=1;}

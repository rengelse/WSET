import {assertTranslationPair} from './locale-contract.mjs';
// Never translate markup, placeholders or links. Leave those tokens byte-identical.
export async function translateContent(engine,{source,target,text}){
 assertTranslationPair(source,target);
 if(typeof text!=='string'||!text.trim()||text.length>10000)throw Error('Ugyldig tekst.');
 const parts=text.split(/(<[^>]*>|\{\{[^{}]+\}\}|\{[\w.-]+\}|%[\w]+%|https?:\/\/[^\s<>]+|&(?:#\d+|#x[\da-f]+|[a-z]+);)/gi);
 const out=[];
 for(let i=0;i<parts.length;i++){
  const part=parts[i];if(i%2||!part.trim()){out.push(part);continue;}
  // Engine limit is 6000 characters. Split only at whitespace and preserve it.
  let remaining=part;
  while(remaining.length){
   let end=remaining.length;
   if(end>6000){end=remaining.slice(0,6001).search(/\s+\S*$/);if(end<1||end>6000)throw Error('Teksten inneholder et sammenhengende felt over 6000 tegn. Del teksten før oversettelse.');}
   const chunk=remaining.slice(0,end);remaining=remaining.slice(end);
   if(!chunk.trim()){out.push(chunk);continue;}
   const leading=chunk.match(/^\s*/)[0],trailing=chunk.match(/\s*$/)[0];
   const r=await engine.translate({source,target,text:chunk.trim()});
   if(typeof r?.text!=='string'||!r.text.trim()||r.text.length>10000||/<[^>]*>/.test(r.text))throw Error('Ugyldig eller tom oversettelse.');
   out.push(leading+r.text.trim()+trailing);
  }
 }
 const result=out.join('');if(result.length>10000)throw Error('Oversettelsen er for lang for nettstedets tekstfelt.');return result;
}

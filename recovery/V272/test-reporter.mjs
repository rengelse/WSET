export default async function* (source) {
 for await (const {type,data} of source) {
  if (type==='test:pass'||type==='test:fail') {
   const e=data.details?.error;
   yield JSON.stringify({type,name:data.name,file:data.file,line:data.line,nesting:data.nesting,skip:data.skip??null,error:e?.cause?.message??e?.message??null,code:e?.cause?.code??e?.code??null})+'\n';
  }
 }
}

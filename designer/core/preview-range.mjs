/** Single byte ranges over already validated, bounded media buffers. */
export function mediaRange(size,range){
 const headers={'Accept-Ranges':'bytes','Content-Length':String(size)};
 if(!range)return {status:200,start:0,end:size-1,headers};
 const m=/^bytes=(\d*)-(\d*)$/.exec(range);
 const invalid=()=>({status:416,start:0,end:-1,headers:{...headers,'Content-Length':'0','Content-Range':`bytes */${size}`}});
 if(!m||(!m[1]&&!m[2])||!size)return invalid();
 const a=m[1]?Number(m[1]):null,b=m[2]?Number(m[2]):null;
 if((a!==null&&!Number.isSafeInteger(a))||(b!==null&&!Number.isSafeInteger(b)))return invalid();
 if(a===null&&b===0)return invalid();
 const start=a===null?Math.max(0,size-b):a,end=a===null||b===null?size-1:Math.min(b,size-1);
 if(start>=size||start>end)return invalid();
 return {status:206,start,end,headers:{...headers,'Content-Length':String(end-start+1),'Content-Range':`bytes ${start}-${end}/${size}`}};
}

export function mediaResponse(bytes,range){const result=mediaRange(bytes.length,range);return {...result,body:result.status===416?Buffer.alloc(0):bytes.subarray(result.start,result.end+1)};}

// Test fixture adapter for historical single-scope browser fixtures; not shipped in WSET runtime.
window.mountAnalyticsFixture=(host,options)=>{
 const original=options.api,site=options.project.site,a=site.websiteAnalytics||{};
 const scopes=['traffic',...(a.realEstate?['real_estate']:[]),...(a.assistant&&site.smartAssistant?.enabled?['smart_assistant']:[]),...(a.conversion?['conversion']:[]),...(a.furniture?['furniture']:[])];
 const batch=async(days,network,id)=>{
  const reports={};let range;
  for(const scope of ['traffic','real_estate','smart_assistant','conversion','furniture']){
   if(!scopes.includes(scope)){reports[scope]={state:'disabled',snapshot:null};continue;}
   let snapshot=await original.analyticsCached(days,scope);if(scope!=='traffic'&&!snapshot?.summary)snapshot=null;
   range??=snapshot?.range;
   let state=snapshot?'cached':'missing',error;
   if(network){try{const fresh=await original.analyticsSync(days,scope,id);if(scope!=='traffic'&&!fresh?.summary){state='unavailable';snapshot=null;}else{snapshot=fresh;state='fresh';}}catch(e){state=snapshot?'stale':'unavailable';error=e.message;}}
   reports[scope]={state,snapshot,...(error?{error}:{})};
  }
  const active=scopes.map(s=>reports[s]);return {range,reports,state:active.every(r=>r.state==='fresh')?'fresh':active.every(r=>r.state==='cached')?'cached':'partial'};
 };
 return wsetAnalyticsWorkspace.mount(host,{...options,api:{...original,analyticsCached:(d,s)=>s==='all'?batch(d,false):original.analyticsCached(d,s),analyticsSync:(d,s,id)=>s==='all'?batch(d,true,id):original.analyticsSync(d,s,id)}});
};

(function(root){
 'use strict';
 const LIMIT=15*60*1000, SKEW=2*60*1000;
 const positive=v=>(typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(Number(v))&&Number(v)>0;
 function quoteFrom(payload,now=Date.now()){
   const stamp=payload?.updatedAt;
   if(typeof stamp!=='string'||!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(stamp))return null;
   const epoch=Date.parse(stamp);
   if(!Number.isFinite(epoch)||epoch>now+SKEW||!positive(payload.price)||payload.currency&&payload.currency!=='USD')return null;
   const timestamp=new Date(epoch).toISOString();
   return {date:timestamp.slice(0,10),timestamp,price:Number(payload.price)};
 }
 function mergeQuote(history,quote){
   const dates=new Map(history.filter(p=>p&&/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&positive(p.price)).map(p=>[p.date,{date:p.date,price:Number(p.price)}]));
   const lastDay=[...dates.keys()].sort().at(-1);
   if(quote&&(!lastDay||quote.date>=lastDay||!dates.has(quote.date)))dates.set(quote.date,quote);
   return [...dates.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(-371);
 }
 const recent=(timestamp,now=Date.now())=>{const t=Date.parse(timestamp);return Number.isFinite(t)&&now-t<=LIMIT&&t<=now+SKEW};
 const api={quoteFrom,mergeQuote,recent,positive};
 if(typeof module==='object')module.exports=api;else root.MarketFreshness=api;
})(globalThis);

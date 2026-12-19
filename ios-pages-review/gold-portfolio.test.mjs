import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeHolding, storageKey, portfolioValue } from './gold-portfolio.mjs';

test('values multiple karats by pure weight, totals paid and computes signed changes',()=>{
 const a=normalizeHolding({id:'a',label:'عيار ٢١',grams:'١٠',karat:'٢١',cost:'٩٠٠',currency:'JOD'});
 const b=normalizeHolding({id:'b',label:'عيار ١٨',grams:'۵',karat:'18',cost:'٤٠٠',currency:'JOD'});
 assert.deepEqual(portfolioValue([a,b],'٣١١٠٫٣٤٧٦٨','JOD'),
  {weight:15,cost:1300,estimate:1250,delta:-50,rate:-50/1300*100});
 assert.equal(portfolioValue([a,b],'','JOD').estimate,null);
});
test('does not mix currencies and keeps the validated ledger separated by currency',()=>{
 const a=normalizeHolding({id:'a',label:'أردن',grams:'10',karat:'24',cost:'1000',currency:'JOD'});
 const b=normalizeHolding({id:'b',label:'دولار',grams:'10',karat:'24',cost:'1500',currency:'USD'});
 assert.notEqual(storageKey('USD'),storageKey('JOD'));
 assert.equal(portfolioValue([a,b],'3110.34768','JOD').cost,1000);
 assert.equal(portfolioValue([a,b],'3110.34768','USD').cost,1500);
 assert.throws(()=>storageKey('INVALID'),/currency/);
});
test('rejects malformed monetary inputs and shows no percentage with zero cost',()=>{
 const args={id:'x',label:'سبيكة',grams:'10',karat:'24',cost:'0',currency:'JOD'};
 const item=normalizeHolding(args);
 assert.equal(portfolioValue([item],'3110.34768','JOD').rate,null);
 for(const changed of [{cost:'-1'},{cost:'1,200'},{grams:'0'},{karat:'23'},{label:' '},{id:''},{currency:'ZZZ'}])
   assert.equal(normalizeHolding({...args,...changed}),null);
});


test('corrects an existing holding in place without rewriting other assets',async()=>{
 const {updateExistingHolding}=await import('./gold-portfolio.mjs');
 const a = normalizeHolding({id:'a',label:'ذهب',grams:10,karat:21,cost:900,currency:'JOD'});
 const b = {...a,id:'b',label:'أخرى'};
 assert.deepEqual(updateExistingHolding([a,b],a,{...a,cost:950}),[{...a,cost:950},b]);
 assert.throws(()=>updateExistingHolding([{...a,grams:12},b],a,{...a,cost:950}),/stale/);
 assert.throws(()=>updateExistingHolding([b],a,{...a,cost:950}),/stale/);
 assert.throws(()=>updateExistingHolding([a],a,{...a,currency:'USD'}),/invalid/);
});

const test=require('node:test');
const assert=require('node:assert/strict');
const {quoteFrom,mergeQuote,recent}=require('../market-freshness.js');
const now=Date.parse('2026-12-18T05:15:00Z');
test('quotes must have a positive USD amount and a source timestamp, never use receipt time',()=>{
 const old=quoteFrom({price:2010,updatedAt:'2026-12-17T22:12:34Z'},now);
 assert.deepEqual(old,{price:2010,date:'2026-12-17',timestamp:'2026-12-17T22:12:34.000Z'});
 assert.equal(recent(old.timestamp,now),false);
 assert.equal(recent('2026-12-18T05:14:00Z',now),true);
 assert.equal(recent('2026-12-18T05:20:00Z',now),false);
 for(const price of [null,undefined,'',0,-1,'bad',Infinity])assert.equal(quoteFrom({price,updatedAt:'2026-12-18T05:14:00Z'},now),null);
 assert.equal(quoteFrom({price:2000},now),null);
 assert.equal(quoteFrom({price:2000,currency:'EUR',updatedAt:'2026-12-18T05:14:00Z'},now),null);
 assert.equal(quoteFrom({price:2000,updatedAt:'2026-12-18T05:20:00Z'},now),null);
});
test('new dates append without deleting historical quotes, same day upserts, stale quote cannot become latest',()=>{
 const history=[{date:'2026-12-15',price:1999},{date:'2026-12-16',price:2000}];
 const point=(date,price)=>({date,price,timestamp:date+'T12:00:00Z'});
 assert.deepEqual(mergeQuote(history,point('2026-12-17',2010)).map(p=>p.price),[1999,2000,2010]);
 assert.deepEqual(mergeQuote(history,point('2026-12-16',2010)).map(p=>p.price),[1999,2010]);
 assert.deepEqual(mergeQuote(history,point('2026-12-14',1985)).map(p=>p.price),[1985,1999,2000]);
 assert.deepEqual(mergeQuote(history,point('2026-12-15',1985)).map(p=>p.price),[1999,2000]);
 assert.deepEqual(mergeQuote(history,null),history);
});

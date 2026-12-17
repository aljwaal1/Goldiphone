const test=require('node:test'),assert=require('node:assert/strict');
const {estimate}=require('../gold-calculator.js');
test('converts weight using a troy ounce and applies purity, then adds making fee per gram',()=>{
 assert.deepEqual(estimate({weight:'٣١٫١٠٣٤٧٦٨',karat:'18',ounce:'٢٤٠٠',fee:''}),{metal:1800,making:0,total:1800});
 const r=estimate({weight:'10',karat:'21',ounce:'3110.34768',fee:'2'});
 assert.equal(r.metal,875);assert.equal(r.making,20);assert.equal(r.total,895);
});
test('rejects ambiguous currency strings, invalid weights or prices, and unsupported purity',()=>{
 const args={weight:'10',karat:'21',ounce:'2000',fee:'0'};
 for(const changes of [{weight:'1,200'},{ounce:'-3'},{ounce:'0'},{karat:'25'},{fee:'-2'},{weight:'1e9'},{weight:' '}]){
  assert.equal(estimate({...args,...changes}),null);
 }
});

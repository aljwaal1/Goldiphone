const currencies=new Set(['JOD','USD','SAR','AED','QAR','KWD','BHD','OMR','EUR','GBP']);
const purities=new Set([24,22,21,18,14,10,9]);
const troyOunceGrams=31.1034768;
const maxHoldings=100;

function amount(value){
 const str=String(value??'').trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632))
  .replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace('٫','.');
 return /^\d{1,9}(\.\d{1,9})?$/.test(str)?Number(str):null;
}

export function normalizeHolding(raw){
 const {id,currency}=raw??{};
 const label=String(raw?.label??'').trim(), grams=amount(raw?.grams), karat=amount(raw?.karat), cost=amount(raw?.cost);
 return typeof id==='string'&&id.length>0&&id.length<=80&&currencies.has(currency)&&label&&label.length<=60&&grams>0&&purities.has(karat)&&cost!==null
  ? {id,label,grams,karat,cost,currency}:null;
}

export function storageKey(currency){
 if(!currencies.has(currency))throw new Error('Unsupported portfolio currency');
 return 'explapp-gold-ios:portfolio-v1:'+currency;
}

export function portfolioValue(items,price,currency){
 storageKey(currency);
 const local=items.map(normalizeHolding).filter(item=>item?.currency===currency);
 const cost=local.reduce((sum,row)=>sum+row.cost,0), weight=local.reduce((sum,row)=>sum+row.grams,0);
 const note=amount(price);
 const estimate=note>0?local.reduce((sum,row)=>sum+note/troyOunceGrams*row.grams*(row.karat/24),0):null;
 const delta=estimate===null?null:estimate-cost;
 return {weight,cost,estimate,delta,rate:delta!==null&&cost>0?delta/cost*100:null};
}

function mountPortfolio(){
 const get=id=>document.getElementById(id);
 const fields=Object.fromEntries(['currency','quote','label','grams','karat','cost','items','total','notice','form'].map(k=>[k,get('gold-pf-'+k)]));
 const show=text=>{fields.notice.textContent=text};
 let items=[];
 function read(){
  const raw=JSON.parse(localStorage.getItem(storageKey(fields.currency.value))||'[]');
  if(!Array.isArray(raw)||raw.length>maxHoldings)throw new Error('Invalid portfolio data');
  const rows=raw.map(normalizeHolding);
  if(rows.some(row=>!row||row.currency!==fields.currency.value))throw new Error('Invalid holding');
  return rows;
 }
 function draw(){
  const currency=fields.currency.value;
  const fmt=new Intl.NumberFormat('en-US',{style:'currency',currency,currencyDisplay:'code'});
  const list=document.createDocumentFragment();
  for(const row of items){
   const li=document.createElement('li'), label=document.createElement('span'), del=document.createElement('button');
   label.textContent=row.label+' · '+row.grams+' غ · عيار '+row.karat+' · '+fmt.format(row.cost);
   del.type='button';del.textContent='إزالة';del.className='btn soft';
   del.setAttribute('aria-label','إزالة '+row.label+' من المحفظة');
   del.addEventListener('click',()=>change(saved=>saved.filter(item=>item.id!==row.id),'أُزيلت القطعة من المحفظة.'));
   li.append(label,del);list.append(li);
  }
  fields.items.replaceChildren(list);
  const total=portfolioValue(items,fields.quote.value,currency);
  fields.total.textContent=!items.length?'لا توجد قطع محفوظة بهذه العملة.'
   : 'إجمالي الشراء: '+fmt.format(total.cost)+
    (total.estimate===null?' | أدخل سعر أونصة الذهب الخالص لتقدير القيمة.'
    :' | قيمة المعدن المقدّرة: '+fmt.format(total.estimate)+' | الفرق عن الشراء: '+fmt.format(total.delta)+
     (total.rate===null?'':' ('+new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(total.rate)+'%)'));
 }
 function change(transform,success){
  try{
   const next=transform(read());
   localStorage.setItem(storageKey(fields.currency.value),JSON.stringify(next));
   items=next;show(success);draw();return true;
  }catch(err){show(err.message==='limit'?'الحد 100 قطعة لكل عملة.':'تعذّر حفظ المحفظة؛ لم تُعرض التغييرات كحفظ ناجح.');return false;}
 }
 function load(){
  try{items=read();show('');}
  catch{items=[];show('تعذّر قراءة محفظة هذه العملة. لم تُعدَّل البيانات المحفوظة.');}
  draw();
 }
 fields.form.addEventListener('submit',event=>{
  event.preventDefault();
  const row=normalizeHolding({id:crypto.randomUUID(),currency:fields.currency.value,label:fields.label.value,
   grams:fields.grams.value,karat:fields.karat.value,cost:fields.cost.value});
  if(!row){show('أدخل اسمًا ووزنًا موجبًا وتكلفة غير سالبة دون فواصل آلاف.');return}
  if(change(saved=>{if(saved.length>=maxHoldings)throw new Error('limit');return [...saved,row];},'أُضيفت القطعة إلى المحفظة.')){
   fields.label.value='';fields.grams.value='';fields.cost.value='';fields.label.focus();
  }
 });
 fields.currency.addEventListener('change',()=>{fields.quote.value='';fields.cost.value='';load();});
 fields.quote.addEventListener('input',draw);
 globalThis.addEventListener('storage',event=>{if(event.key===storageKey(fields.currency.value))load();});
 load();
}
if(typeof document!=='undefined'&&document.getElementById('gold-pf'))mountPortfolio();


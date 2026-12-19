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

export function updateExistingHolding(saved, original, raw){
 const next=normalizeHolding(raw);
 if(!next||next.id!==original.id||next.currency!==original.currency)throw new Error('invalid');
 const found=saved.find(item=>item.id===original.id);
 if(!found||Object.keys(original).some(key=>found[key]!==original[key]))throw new Error('stale');
 return saved.map(item=>item.id===original.id?next:item);
}

function mountPortfolio(){
 const get=id=>document.getElementById(id);
 const fields=Object.fromEntries(['currency','quote','label','grams','karat','cost','items','total','notice','form','mode','submit','cancel'].map(k=>[k,get('gold-pf-'+k)]));
 const show=text=>{fields.notice.textContent=text};
 let items=[],editing=null;
 function endEdit(focus=false){
  editing=null;fields.form.reset();fields.mode.textContent='أضف قطعة جديدة، أو عدّل قطعة من القائمة أدناه.';
  fields.submit.textContent='إضافة إلى المحفظة';fields.cancel.hidden=true;
  if(focus)fields.label.focus();
 }
 function beginEdit(row){
  editing=row;fields.label.value=row.label;fields.grams.value=row.grams;
  fields.karat.value=String(row.karat);fields.cost.value=row.cost;
  fields.mode.textContent='تعديل القطعة: '+row.label;
  fields.submit.textContent='حفظ التعديل';fields.cancel.hidden=false;
  show('');fields.label.focus();
 }
 fields.cancel.addEventListener('click',()=>{endEdit(true);show('أُلغي التعديل دون تغيير المحفظة.');});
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
   const li=document.createElement('li'), label=document.createElement('span'), del=document.createElement('button'),
    edit=document.createElement('button'), actions=document.createElement('div');
   label.textContent=row.label+' · '+row.grams+' غ · عيار '+row.karat+' · '+fmt.format(row.cost);
   del.type='button';del.textContent='إزالة';del.className='btn soft';
   del.setAttribute('aria-label','إزالة '+row.label+' من المحفظة');
   edit.type='button';edit.textContent='تعديل';edit.className='btn soft';
   edit.setAttribute('aria-label','تعديل '+row.label);
   edit.addEventListener('click',()=>beginEdit(row));
   del.addEventListener('click',()=>{
    if(change(saved=>saved.filter(item=>item.id!==row.id),'أُزيلت القطعة من المحفظة.')&&editing?.id===row.id)endEdit(true);
   });
   actions.className='gold-pf-actions';actions.append(edit,del);
   li.append(label,actions);list.append(li);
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
  }catch(err){show(err.message==='limit'?'الحد 100 قطعة لكل عملة.':err.message==='stale'?'تغيّرت هذه القطعة في نافذة أخرى. لم يُحفَظ تعديلك. ألغِ التعديل ثم افتح القطعة من جديد.':'تعذّر حفظ المحفظة؛ لم تُعرض التغييرات كحفظ ناجح.');return false;}
 }
 function load(){
  try{items=read();if(!editing)show('');}
  catch{items=[];show('تعذّر قراءة محفظة هذه العملة. لم تُعدَّل البيانات المحفوظة.');}
  draw();
 }
 fields.form.addEventListener('submit',event=>{
  event.preventDefault();
  const row=normalizeHolding({id:editing?.id??crypto.randomUUID(),currency:fields.currency.value,label:fields.label.value,
   grams:fields.grams.value,karat:fields.karat.value,cost:fields.cost.value});
  if(!row){show('أدخل اسمًا ووزنًا موجبًا وتكلفة غير سالبة دون فواصل آلاف.');return}
  if(editing){
   if(change(saved=>updateExistingHolding(saved,editing,row),'حُفظ تعديل القطعة.'))endEdit(true);
  }else if(change(saved=>{if(saved.length>=maxHoldings)throw new Error('limit');return [...saved,row];},'أُضيفت القطعة إلى المحفظة.'))endEdit(true);
 });
 fields.currency.addEventListener('change',()=>{const cancelled=!!editing;endEdit();fields.quote.value='';load();if(cancelled)show('أُلغي تعديل القطعة عند تبديل العملة.');});
 fields.quote.addEventListener('input',draw);
 globalThis.addEventListener('storage',event=>{if(event.key===storageKey(fields.currency.value))load();});
 load();
}
if(typeof document!=='undefined'&&document.getElementById('gold-pf'))mountPortfolio();


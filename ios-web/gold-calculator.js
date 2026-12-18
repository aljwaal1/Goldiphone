(function(root){
  'use strict';
  const TROY_OUNCE_GRAMS=31.1034768;
  const K=new Set([24,22,21,18,14,10,9]);
  function decimal(value){
    const s=String(value??'').trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632))
      .replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace('٫','.');
    return /^\d{1,9}(\.\d{1,9})?$/.test(s)?Number(s):NaN;
  }
  function estimate({weight,karat,ounce,fee}){
    const grams=decimal(weight),k=decimal(karat),price=decimal(ounce),unitFee=String(fee??'').trim()===''?0:decimal(fee);
    if(!Number.isFinite(grams)||grams<=0||!K.has(k)||!Number.isFinite(price)||price<=0||!Number.isFinite(unitFee))return null;
    const metal=grams/TROY_OUNCE_GRAMS*price*(k/24),making=grams*unitFee;
    return {metal,making,total:metal+making};
  }
  if(typeof module==='object'&&module.exports){module.exports={estimate};return}
  const ids=['goldWeight','goldKarat','goldOunce','goldFee'];
  const controls=ids.map(id=>root.document.getElementById(id));
  const result=root.document.getElementById('goldCalcResult');
  const format=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:3});
  function update(){
    const [weight,karat,ounce,fee]=controls.map(control=>control.value);
    const row=estimate({weight,karat,ounce,fee});
    result.textContent=row?'قيمة الذهب: '+format.format(row.metal)+' | المصنعية: '+format.format(row.making)+' | الإجمالي: '+format.format(row.total)
      :weight||ounce?'أدخل وزنًا وسعرًا موجبين بأرقام فقط، مثل 10.5.':'أدخل الوزن وسعر الأونصة لعرض التقدير.';
  }
  controls.forEach(control=>control.addEventListener('input',update));update();
})(globalThis);

import {installUpdates,modal,toast} from './explapp-ui.v1.mjs';
const syncTheme=()=>{document.body.dataset.explappTheme=document.body.dataset.theme};
syncTheme();
document.getElementById('themeBtn').addEventListener('click',syncTheme);
const hasInputs=()=>['goldWeight','goldOunce','goldFee'].some(id=>document.getElementById(id).value.trim())||document.getElementById('goldKarat').selectedIndex!==2;
installUpdates({container:document.getElementById('goldIosUpdate'),canLeave:action=>action!=='reload'||!hasInputs()||
 modal.confirm('إعادة التحميل ستمسح قيم الحاسبة غير المحفوظة. هل تريد المتابعة؟')})
 .catch(()=>toast('تعذّر تجهيز العمل دون اتصال. جرّب مجددًا عند توفر الشبكة.'));

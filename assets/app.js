(function(){
  'use strict';
  const LEAD_MS=48*60*60*1000,state={services:[],slots:[]};
  const $=s=>document.querySelector(s),clean=v=>String(v||'').trim();
  const dayKey=v=>{const d=new Date(v);return Number.isNaN(d.getTime())?'':`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
  const money=v=>new Intl.NumberFormat('pl-PL',{style:'currency',currency:'PLN'}).format(Number(v)||0);
  async function loadServices(){const r=await window.sb.from('services').select('id,name,price,duration_min,active').eq('active',true).order('name');if(r.error)throw r.error;state.services=r.data||[];$('#service').innerHTML='<option value="">Wybierz zabieg</option>';const select=$('#service');state.services.forEach(s=>select.appendChild(new Option(`${s.name} — ${money(s.price)}`,s.id)));applyRequestedService(select)}
  function applyRequestedService(select){
    const query=new URLSearchParams(location.search);
    const requested=query.get('usluga'), name=clean(query.get('nazwa-uslugi'));
    if(!requested&&!name)return;
    const normalize=value=>clean(value).normalize('NFC').toLocaleLowerCase('pl-PL');
    const matches=state.services.filter(s=>requested ? s.id===requested : normalize(s.name)===normalize(name));
    const service=matches.length===1 ? matches[0] : null;
    if(service){select.value=service.id;return;}
    const note=document.createElement('p');
    note.id='service-request-note';
    note.textContent='Wybrany zabieg nie jest dostępny do rezerwacji online. Wybierz inny z listy.';
    note.setAttribute('role','status');
    select.setAttribute('aria-describedby',note.id);
    select.after(note);
    select.addEventListener('change',()=>{note.remove();select.removeAttribute('aria-describedby')},{once:true});
  }
  async function loadSlots(){const now=Date.now(),r=await window.sb.from('slots').select('id,when,taken,allow_short_notice').eq('taken',false).gt('when',new Date(now).toISOString()).order('when');if(r.error)throw r.error;state.slots=(r.data||[]).filter(s=>s.allow_short_notice||new Date(s.when).getTime()>=now+LEAD_MS);mountCalendar();renderTimes()}
  function mountCalendar(){const enabled=[...new Set(state.slots.map(s=>dayKey(s.when)))],shortDays=new Set(state.slots.filter(s=>s.allow_short_notice&&new Date(s.when).getTime()<Date.now()+LEAD_MS).map(s=>dayKey(s.when)));if(window.__calendar)window.__calendar.destroy();window.__calendar=flatpickr('#date',{locale:'pl',dateFormat:'Y-m-d',minDate:'today',enable:enabled,onDayCreate:(_,__,___,el)=>{const key=dayKey(el.dateObj);if(shortDays.has(key))el.classList.add('short-notice');else if(enabled.includes(key))el.classList.add('free')},onChange:renderTimes})}
  function renderTimes(){const date=$('#date').value,select=$('#time');select.innerHTML='';const rows=state.slots.filter(s=>dayKey(s.when)===date);if(!date){select.appendChild(new Option('Wybierz datę…',''));select.disabled=true;return}if(!rows.length){select.appendChild(new Option('Brak wolnych godzin',''));select.disabled=true;return}select.appendChild(new Option('Wybierz godzinę…',''));rows.forEach(s=>{const exceptional=s.allow_short_notice&&new Date(s.when).getTime()<Date.now()+LEAD_MS;select.appendChild(new Option(`${new Date(s.when).toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'})}${exceptional?' — termin wyjątkowy':''}`,s.id))});select.disabled=false}
  async function submit(e){e.preventDefault();const payload={name:clean($('#name').value),email:clean($('#email').value).toLowerCase(),phone:clean($('#phone').value),address:clean($('#address').value),service_id:$('#service').value,slot_id:$('#time').value,notes:clean($('#notes').value)};if(!$('#rodo').checked||!payload.name||!payload.email||!payload.phone||!payload.address||!payload.service_id||!payload.slot_id){alert('Uzupełnij wszystkie wymagane pola i zaznacz zgodę.');return}const b=$('#submit-booking');b.disabled=true;b.textContent='Rezerwowanie…';try{const r=await fetch('/.netlify/functions/create-booking',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),out=await r.json().catch(()=>({}));if(!r.ok)throw new Error(out.error||'Nie udało się utworzyć rezerwacji.');$('#form').reset();$('#bookingThanks').hidden=false;setTimeout(()=>$('#bookingThanks').hidden=true,4500);await loadSlots()}catch(err){alert(err.message);await loadSlots().catch(()=>{})}finally{b.disabled=false;b.textContent='Rezerwuj'}}
  function protectStandaloneBack(){const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;if(!standalone)return;history.replaceState({pwaRoot:true},'',location.href);history.pushState({pwaGuard:true},'',location.href);addEventListener('popstate',()=>{if(window.__calendar?.isOpen)window.__calendar.close();history.pushState({pwaGuard:true},'',location.href)})}
  document.addEventListener('DOMContentLoaded',async()=>{protectStandaloneBack();try{await Promise.all([loadServices(),loadSlots()]);$('#form').addEventListener('submit',submit)}catch(e){console.error(e);alert('Nie udało się pobrać oferty lub terminów.')}});
})();

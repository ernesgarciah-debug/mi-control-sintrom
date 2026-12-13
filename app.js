'use strict';
const KEY='miSintromDataV1';
const DEFAULT={patient:'Control personal',plans:[],bp:[],weights:[],inr:[],settings:{remindersEnabled:false}};
let data=load(),viewMonth=new Date(),reminderTimer=null;

function load(){try{const d=JSON.parse(localStorage.getItem(KEY));return d&&typeof d==='object'?{...DEFAULT,...d,settings:{...DEFAULT.settings,...(d.settings||{})}}:structuredClone(DEFAULT)}catch{return structuredClone(DEFAULT)}}
function save(){localStorage.setItem(KEY,JSON.stringify(data))}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
function today(){return localDate(new Date())}
function localDate(d){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
function fmt(s){if(!s)return '—';const [y,m,d]=s.split('-');return `${d}/${m}/${y}`}
function safe(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function doseValue(d){return ({'0':0,'1/4':1,'1/2':2,'3/4':3,'1':4})[d]??0}
function weekly(p){return (p.days||[]).reduce((a,x)=>a+doseValue(x.dose),0)}
function weeklyText(p){return p.days?.length?(weekly(p)*7/(4*p.days.length)).toFixed(2)+' comprimidos/sem.':'—'}
function current(){return data.plans.find(p=>p.current)}
function toast(s){const el=document.getElementById('toast');el.textContent=s;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),2600)}
function monthName(d){return d.toLocaleDateString('es-ES',{month:'long',year:'numeric'})}

const doseAssets={'1/4':'assets/dose-quarter.jpg','1/2':'assets/dose-half.jpg','3/4':'assets/dose-threequarters.jpg','1':'assets/dose-whole.jpg'};
function doseVisual(dose,taken=false){
    if(dose==='heparina')return '<img class="dose-photo special-dose" src="./assets/heparina.jpg" alt="Heparina">';
    if(dose==='no-tomar')return '<img class="dose-photo special-dose" src="./assets/no-tomar.jpg" alt="No tomar">';
    if(dose==='0')return '<div class="zero-pill" aria-label="Sin dosis">×</div>';
    return `<img class="dose-photo" src="./${doseAssets[dose]||doseAssets['1']}" alt="Comprimido: ${safe(dose)}" ${taken?'':'loading="lazy"'}>`;
}

function cellHTML(day,plan,interactive=true){
    const dose=day.dose||'0',taken=!!day.taken,control=day.date===plan.controlDate;
    const dateObj=new Date(day.date+'T12:00:00');
    const dateLabel=dateObj.toLocaleDateString('es-ES',{day:'numeric',month:'short'});
    const label=dose==='heparina'?'HEPARINA':dose==='no-tomar'?'NO TOMAR':dose==='0'?'Nada':safe(dose);
    return `<div class="calendar-cell ${day.date===today()?'today':''} ${taken?'taken':''} ${dose==='0'||dose==='no-tomar'?'zero':''} ${dose==='heparina'?'heparin-day':''}" ${interactive?`data-day="${day.date}" role="button" tabindex="0" aria-label="${fmt(day.date)}, ${label}"`:''}>${doseVisual(dose,taken)}${taken?'<span class="taken-mark">✓ TOMADO</span>':''}<div class="date-label">${dateLabel}</div>${control?'<div class="control">CONTROL</div>':''}<div class="dose-label">${label}</div></div>`;
}

function renderCalendar(){
    const plan=current(),grid=document.getElementById('calendar');
    if(!plan){grid.innerHTML='<div class="empty-note" style="grid-column:1/-1;text-align:center;padding:24px">Carga una pauta médica para ver el calendario.</div>';document.getElementById('weeklyDose').textContent='—';document.getElementById('monthTitle').textContent=monthName(viewMonth);return}
    document.getElementById('weeklyDose').textContent=weeklyText(plan);
    document.getElementById('monthTitle').textContent=monthName(viewMonth);
    const y=viewMonth.getFullYear(),m=viewMonth.getMonth(),first=new Date(y,m,1),offset=(first.getDay()+6)%7,total=new Date(y,m+1,0).getDate(),byDate=new Map(plan.days.map(x=>[x.date,x]));
    let html='';
    for(let i=0;i<offset;i++)html+='<div class="calendar-cell empty"></div>';
    for(let n=1;n<=total;n++){
        const date=localDate(new Date(y,m,n)),day=byDate.get(date);
        html+=day?cellHTML(day,plan):`<div class="calendar-cell empty"><div class="date-label">${n}</div></div>`;
    }
    grid.innerHTML=html;
    grid.querySelectorAll('[data-day]').forEach(el=>{
        const toggle=()=>{const d=byDate.get(el.dataset.day);d.taken=!d.taken;save();renderCalendar()};
        el.addEventListener('click',toggle);
        el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}});
    });
}

function renderGuide(){
    const items=[['1/4','Un cuarto','dose-quarter.jpg'],['1/2','Media','dose-half.jpg'],['3/4','Tres cuartos','dose-threequarters.jpg'],['4/4','Entera','dose-whole.jpg']];
    document.getElementById('doseGuide').innerHTML=items.map(([v,t,img])=>`<article><img src="./assets/${img}" alt="Fotografía de la porción ${v}"><strong>${v}</strong><small>${t}</small></article>`).join('');
}

function renderPlans(){
    const tbody=document.getElementById('plansTable');
    tbody.innerHTML=data.plans.slice().sort((a,b)=>(b.days?.[0]?.date||'').localeCompare(a.days?.[0]?.date||'')).map(p=>{
        const start=p.days?.[0]?.date||'',end=p.days?.at(-1)?.date||'',last=data.inr.filter(x=>x.planId===p.id).sort((a,b)=>b.date.localeCompare(a.date))[0]?.value??'—';
        return `<tr class="${p.current?'current-row':''}"><td><button class="plan-view" data-id="${safe(p.id)}">${fmt(start)} – ${fmt(end)}</button></td><td>${safe(last)}</td><td>${weeklyText(p)}</td><td>${p.current?'Actual':'Anterior'}</td><td>${p.current?'':`<button class="delete" data-delete="${safe(p.id)}" aria-label="Borrar pauta">🗑️</button>`}</td></tr>`;
    }).join('');
    tbody.querySelectorAll('.plan-view').forEach(b=>b.onclick=()=>showPlan(b.dataset.id));
    tbody.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{
        if(confirm('¿Borrar esta pauta anterior?')){
            data.plans=data.plans.filter(p=>p.id!==b.dataset.delete);
            data.inr=data.inr.filter(x=>x.planId!==b.dataset.delete);
            save();renderPlans();renderChart();
        }
    });
}

function showPlan(pid){
    const p=data.plans.find(x=>x.id===pid);
    if(!p)return;
    document.getElementById('viewTitle').textContent=`Pauta ${fmt(p.days[0].date)} – ${fmt(p.days.at(-1).date)}`;
    document.getElementById('viewCalendar').innerHTML=p.days.map(x=>cellHTML({...x,taken:true},p,false)).join('');
    document.getElementById('viewDialog').showModal();
}

function renderChart(){
    const root=document.getElementById('inrChart'),vals=data.inr.slice().sort((a,b)=>a.date.localeCompare(b.date));
    if(!vals.length){root.innerHTML='<div class="chart-empty">Todavía no hay resultados de INR registrados.</div>';return}
    const w=640,h=220,pad={l:42,r:16,t:18,b:42},min=Math.min(0,...vals.map(x=>Number(x.value)))-.2,max=Math.max(1,...vals.map(x=>Number(x.value)))+.2,range=max-min||1,x=i=>pad.l+(vals.length===1?(w-pad.l-pad.r)/2:i*(w-pad.l-pad.r)/(vals.length-1)),y=v=>h-pad.b-(Number(v)-min)/(range)*(h-pad.t-pad.b);
    let svg=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfica de evolución del INR">`;
    for(let i=0;i<4;i++){
        const yy=pad.t+i*(h-pad.t-pad.b)/3;
        svg+=`<line x1="${pad.l}" y1="${yy}" x2="${w-pad.r}" y2="${yy}" stroke="#e1e9f0"/><text x="${pad.l-8}" y="${yy+4}" text-anchor="end" font-size="11" fill="#66778a">${(max-i*range/3).toFixed(1)}</text>`;
    }
    if(vals.length>1)svg+=`<polyline fill="none" stroke="#246fbd" stroke-width="3" points="${vals.map((v,i)=>`${x(i)},${y(v.value)}`).join(' ')}"/>`;
    vals.forEach((v,i)=>{
        svg+=`<circle cx="${x(i)}" cy="${y(v.value)}" r="5" fill="#246fbd"/><text x="${x(i)}" y="${Math.max(12,y(v.value)-10)}" text-anchor="middle" font-size="11" fill="#243447">${safe(v.value)}</text><text x="${x(i)}" y="${h-15}" text-anchor="middle" font-size="10" fill="#66778a">${fmt(v.date).slice(0,5)}</text>`;
    });
    svg+='</svg>';
    root.innerHTML=svg;
}

function renderBP(){
    const body=document.getElementById('bpTable');
    body.innerHTML=data.bp.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>`<tr><td>${fmt(x.date)}</td><td>${safe(x.sys)}/${safe(x.dia)}</td><td>${safe(x.pulse||'—')}</td><td><button class="delete" data-id="${safe(x.id)}">🗑️</button></td></tr>`).join('');
    body.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{data.bp=data.bp.filter(x=>x.id!==b.dataset.id);save();renderBP()});
}

function renderWeights(){
    const body=document.getElementById('weightTable');
    body.innerHTML=data.weights.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>`<tr><td>${fmt(x.date)}</td><td>${safe(x.value)} kg</td><td><button class="delete" data-id="${safe(x.id)}">🗑️</button></td></tr>`).join('');
    body.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{data.weights=data.weights.filter(x=>x.id!==b.dataset.id);save();renderWeights()});
}

function render(){
    document.getElementById('patient').textContent=data.patient;
    renderCalendar();renderPlans();renderBP();renderWeights();renderChart();renderGuide();
    document.getElementById('remindersEnabled').checked=!!data.settings.remindersEnabled;
    updateNotifyStatus();
}

function example(){
    const start=new Date();start.setDate(start.getDate()-4);
    const doses=['1/2','1/4','1/2','1','0','1/2','1/4','1/2','3/4','1/2','0','1/2','1/4','1/2'];
    const days=doses.map((dose,i)=>({date:localDate(new Date(start.getFullYear(),start.getMonth(),start.getDate()+i)),dose,taken:i<4}));
    data.plans.forEach(p=>p.current=false);
    data.plans.push({id:uid(),current:true,days,controlDate:days.at(-2).date});
    save();viewMonth=new Date(start);render();toast('Pauta de ejemplo cargada.');
}

document.querySelectorAll('.bottom button').forEach(b=>b.onclick=()=>{
    document.querySelectorAll('.bottom button').forEach(x=>x.classList.remove('active'));
    b.classList.add('active');
    document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
    document.getElementById(b.dataset.page).classList.add('active');
    if(b.dataset.page==='pressurePage')document.getElementById('bpDate').value=today();
    if(b.dataset.page==='weightPage')document.getElementById('weightDate').value=today();
});

document.getElementById('prevMonth').onclick=()=>{viewMonth=new Date(viewMonth.getFullYear(),viewMonth.getMonth()-1,1);renderCalendar()};
document.getElementById('nextMonth').onclick=()=>{viewMonth=new Date(viewMonth.getFullYear(),viewMonth.getMonth()+1,1);renderCalendar()};
document.getElementById('examplePlan').onclick=example;
document.getElementById('patientBtn').onclick=()=>{const n=prompt('Nombre que quieres mostrar:',data.patient);if(n!==null){data.patient=n.trim()||'Control personal';save();render()}};

const planDialog=document.getElementById('planDialog');
document.getElementById('loadPlan').onclick=()=>{
    document.getElementById('planReview').hidden=true;
    document.getElementById('confirmPlan').hidden=true;
    pendingPlanDays=[];
    planDialog.showModal();
};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());

let pendingPlanDays=[];

document.getElementById('takePhoto').onclick = () => document.getElementById('cameraFile').click();
document.getElementById('chooseImage').onclick = () => document.getElementById('galleryFile').click();

async function processImage(file) {
    if (!file) return;
    const ocrStatus = document.getElementById('ocrStatus');
    const preview = document.getElementById('planImagePreview');
    const textArea = document.getElementById('planText');
    
    ocrStatus.innerText = "Cargando imagen y preparando el lector...";
    preview.src = URL.createObjectURL(file);
    preview.hidden = false;

    try {
        const result = await Tesseract.recognize(
            file,
            'spa',
            { logger: m => {
                if (m.status === 'recognizing text') {
                    ocrStatus.innerText = `Leyendo imagen... ${Math.round(m.progress * 100)}%`;
                }
            }}
        );
        ocrStatus.innerText = "¡Lectura completada! Revisa el texto abajo y pulsa 'Revisar fechas y dosis'.";
        textArea.value = result.data.text;
    } catch (error) {
        console.error(error);
        ocrStatus.innerText = "Error al leer la imagen. Prueba a pegar el texto manualmente.";
    }
}

document.getElementById('cameraFile').onchange = (e) => processImage(e.target.files[0]);
document.getElementById('galleryFile').onchange = (e) => processImage(e.target.files[0]);

function extractPlanDays(raw){
    const text = raw.replace(/\s+/g, ' ').trim();
    const dateRe = /\b(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{4})\b/g;
    const found = [...text.matchAll(dateRe)];
    const days = [];

    for (let i = 0; i < found.length; i++) {
        const m = found[i];
        const [dd, mm, yyyy] = m[1].split(/[\/.-]/);
        const date = `${yyyy}-${mm.padStart(2,'0')}-${dd.padStart(2,'0')}`;
        
        const start = Math.max(0, m.index - 50);
        const end = Math.min(text.length, m.index + m[0].length + 50);
        const segment = text.slice(start, end).toLowerCase();

        let dose = '1/2'; // Dosis por defecto si no encontramos nada

        if (/no\s+tomar|no\s+tom[eé]r|no\s+sintrom/.test(segment)) {
            dose = 'no-tomar';
        } else if (/heparina|heparin/.test(segment)) {
            dose = 'heparina';
        } else {
            const dm = segment.match(/\b(1\/4|1\/2|3\/4|4\/4|1|0)\b/);
            if (dm) {
                dose = dm[1] === '4/4' ? '1' : dm[1];
            }
        }
        
        const d = new Date(date + 'T12:00:00');
        if (!isNaN(d.getTime()) && localDate(d) === date) {
            days.push({ date, dose, taken: false });
        }
    }
    
    return [...new Map(days.map(x => [x.date, x])).values()].sort((a, b) => a.date.localeCompare(b.date));
}

const doseOptions=[['revisar','⚠ Revisar'],['1/4','1/4'],['1/2','1/2'],['3/4','3/4'],['1','Entera'],['heparina','HEPARINA'],['no-tomar','NO TOMAR']];

function doseSelect(value,index){
    return `<select class="review-dose" data-dose-index="${index}">${doseOptions.map(([v,t])=>`<option value="${v}" ${value===v?'selected':''}>${t}</option>`).join('')}</select>`;
}

function showPlanReview(days){
    pendingPlanDays=days;
    const box=document.getElementById('planReview');
    box.innerHTML='<strong>Revisa y corrige cada día antes de guardar:</strong><div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Indicación</th><th></th></tr></thead><tbody id="reviewRows"></tbody></table></div><div class="manual-add"><label>Añadir día manualmente<input id="manualDate" type="date"></label><label>Indicación<select id="manualDose">'+doseOptions.filter(x=>x[0]!=='revisar').map(([v,t])=>`<option value="${v}">${t}</option>`).join('')+'</select></label><button id="addManualDay" type="button">Añadir día</button></div><p class="hint">Puedes cambiar la fecha, la dosis o el tipo de indicación. Si una fila pone «Revisar», no se podrá guardar hasta que la corrijas.</p>';
    const rows=box.querySelector('#reviewRows');
    function drawRows(){
        rows.innerHTML=pendingPlanDays.map((x,i)=>`<tr><td><input type="date" class="review-date" data-date-index="${i}" value="${x.date}"></td><td>${doseSelect(x.dose,i)}</td><td><button type="button" class="delete review-delete" data-delete-index="${i}" aria-label="Eliminar día">✕</button></td></tr>`).join('');
        box.querySelectorAll('.review-date').forEach(el=>el.onchange=()=>{pendingPlanDays[+el.dataset.dateIndex].date=el.value});
        box.querySelectorAll('.review-dose').forEach(el=>el.onchange=()=>{pendingPlanDays[+el.dataset.doseIndex].dose=el.value});
        box.querySelectorAll('.review-delete').forEach(el=>el.onclick=()=>{pendingPlanDays.splice(+el.dataset.deleteIndex,1);drawRows()});
    }
    drawRows();
    box.querySelector('#addManualDay').onclick=()=>{
        const date=box.querySelector('#manualDate').value,dose=box.querySelector('#manualDose').value;
        if(!date){toast('Selecciona primero la fecha.');return}
        if(pendingPlanDays.some(x=>x.date===date)){toast('Esa fecha ya está en la lista.');return}
        pendingPlanDays.push({date,dose,taken:false});
        pendingPlanDays.sort((a,b)=>a.date.localeCompare(b.date));
        drawRows();box.querySelector('#manualDate').value='';
    };
    box.hidden=false;
    document.getElementById('confirmPlan').hidden=false;
}

document.getElementById('parsePlan').onclick=()=>{
    const raw=document.getElementById('planText').value.trim();
    if(!raw){toast('Selecciona una imagen o pega primero el texto.');return}
    const days=extractPlanDays(raw);
    if(!days.length){toast('No se detectaron fechas. Puedes añadir los días manualmente.');showPlanReview([]);return}
    showPlanReview(days);
};

document.getElementById('confirmPlan').onclick = () => {
    if (!pendingPlanDays || pendingPlanDays.length === 0) {
        alert('No hay días en la lista. Añade o reconoce al menos uno.');
        return;
    }
    
    const diasSinFecha = pendingPlanDays.filter(x => !x.date);
    if (diasSinFecha.length > 0) {
        alert('Hay días sin fecha. Por favor, asígnales una fecha o elimínalos antes de guardar.');
        return;
    }
    
    pendingPlanDays.sort((a, b) => a.date.localeCompare(b.date));
    if (new Set(pendingPlanDays.map(x => x.date)).size !== pendingPlanDays.length) {
        alert('Hay fechas repetidas. Por favor, corrígelas antes de guardar.');
        return;
    }

    let c = document.getElementById('controlDate').value;
    if (!c) {
        c = pendingPlanDays[Math.max(0, pendingPlanDays.length - 2)].date;
        document.getElementById('controlDate').value = c;
    }

    try {
        data.plans.forEach(p => p.current = false);
        data.plans.push({
            id: uid(),
            current: true,
            days: pendingPlanDays,
            controlDate: c
        });
        save();
        
        planDialog.close();
        document.getElementById('planText').value = '';
        document.getElementById('planReview').hidden = true;
        document.getElementById('confirmPlan').hidden = true;
        document.getElementById('planImagePreview').hidden = true;
        pendingPlanDays = [];
        
        viewMonth = new Date(data.plans.at(-1).days[0].date + 'T12:00:00');
        render();
        alert('¡Pauta guardada correctamente!');
    } catch (error) {
        alert('Error al guardar: ' + error.message);
    }
};

document.getElementById('inrForm').onsubmit=e=>{
    e.preventDefault();
    const p=current();
    data.inr.push({id:uid(),planId:p?.id||null,date:document.getElementById('inrDate').value,value:document.getElementById('inrValue').value});
    save();e.target.reset();document.getElementById('inrDate').value=today();renderPlans();renderChart();toast('Resultado INR guardado');
};

document.getElementById('bpForm').onsubmit=e=>{
    e.preventDefault();
    data.bp.push({id:uid(),date:document.getElementById('bpDate').value,sys:document.getElementById('sys').value,dia:document.getElementById('dia').value,pulse:document.getElementById('pulse').value});
    save();e.target.reset();document.getElementById('bpDate').value=today();renderBP();toast('Toma guardada');
};

document.getElementById('weightForm').onsubmit=e=>{
    e.preventDefault();
    data.weights.push({id:uid(),date:document.getElementById('weightDate').value,value:document.getElementById('weightValue').value});
    save();e.target.reset();document.getElementById('weightDate').value=today();renderWeights();toast('Peso guardado');
};

document.getElementById('exportData').onclick=()=>{
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=`copia-mi-control-sintrom-${today()}.json`;a.click();URL.revokeObjectURL(url);toast('Copia de seguridad descargada');
};

document.getElementById('importBackup').onclick=()=>document.getElementById('backupFile').click();

document.getElementById('backupFile').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    try{
        const d=JSON.parse(await f.text());
        if(!d||!Array.isArray(d.plans)||!Array.isArray(d.inr)||!Array.isArray(d.bp)||!Array.isArray(d.weights))throw Error();
        if(confirm('La restauración sustituirá los datos actuales. ¿Continuar?')){
            data={...DEFAULT,...d,settings:{...DEFAULT.settings,...(d.settings||{})}};
            save();render();toast('Copia restaurada');
        }
    }catch{toast('El archivo no parece una copia válida.')}
    e.target.value='';
};

function updateNotifyStatus(){
    const el=document.getElementById('notifyStatus');
    if(!('Notification'in window))el.textContent='Este navegador no permite notificaciones.';
    else el.textContent=`Permiso de notificaciones: ${Notification.permission}. Los avisos requieren que la aplicación siga abierta.`;
}

document.getElementById('notifyPermission').onclick=async()=>{
    if(!('Notification'in window)){toast('Este navegador no admite notificaciones.');return}
    const p=await Notification.requestPermission();
    updateNotifyStatus();
    toast(p==='granted'?'Notificaciones permitidas':'No se han permitido las notificaciones');
};

document.getElementById('remindersEnabled').onchange=e=>{
    data.settings.remindersEnabled=e.target.checked;
    save();scheduleReminders();
    toast(e.target.checked?'Recordatorios activados':'Recordatorios desactivados');
};

function scheduleReminders(){
    clearInterval(reminderTimer);
    if(!data.settings.remindersEnabled)return;
    let sent={};
    function check(){
        if(document.visibilityState!=='visible')return;
        const d=new Date(),key=localDate(d),hh=d.getHours(),mm=d.getMinutes();
        for(const [tag,target] of [['principal',20*60],['segundo',20*60+15]]){
            if(hh*60+mm===target&&sent[tag]!==key){
                sent[tag]=key;
                if('Notification'in window&&Notification.permission==='granted')new Notification('Mi Control Sintrom',{body:tag==='principal'?'Recuerda consultar la pauta médica de hoy.':'Segundo aviso: comprueba si has registrado la toma prescrita.',icon:'./icon.svg'});
                else toast(tag==='principal'?'Recordatorio: consulta tu pauta de hoy.':'Segundo recordatorio: comprueba el registro de la toma.');
            }
        }
    }
    check();
    reminderTimer=setInterval(check,20000);
}

render();
document.getElementById('inrDate').value=today();
document.getElementById('bpDate').value=today();
document.getElementById('weightDate').value=today();
scheduleReminders();

if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(err=>console.warn('No se pudo activar el modo sin conexión:',err));
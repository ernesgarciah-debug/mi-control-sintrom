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
    if(dose==='revisar')return '<div class="zero-pill" aria-label="Verificar" style="color:#e74c3c;font-size:1.2rem;border-color:#e74c3c">⚠</div>';
    return `<img class="dose-photo" src="./${doseAssets[dose]||doseAssets['1']}" alt="Comprimido: ${safe(dose)}" ${taken?'':'loading="lazy"'}>`;
}

function cellHTML(day,plan,interactive=true){
    const dose=day.dose||'0',taken=!!day.taken,control=day.date===plan.controlDate;
    const dateObj=new Date(day.date+'T12:00:00');
    const dateLabel=dateObj.toLocaleDateString('es-ES',{day:'numeric',month:'short'});
    const label=dose==='heparina'?'HEPARINA':dose==='no-tomar'?'NO TOMAR':dose==='0'?'Nada':dose==='revisar'?'VERIFICAR':safe(dose);
    return `<div class="calendar-cell ${day.date===today()?'today':''} ${taken?'taken':''} ${dose==='0'||dose==='no-tomar'?'zero':''} ${dose==='heparina'?'heparin-day':''}" ${interactive?`data-day="${day.date}" role="button" tabindex="0" aria-label="${fmt(day.date)}, ${label}"`:''}>${doseVisual(dose,taken)}<div class="date-label">${dateLabel}</div>${control?'<div class="control">CONTROL</div>':''}<div class="dose-label">${label}</div></div>`;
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
    const items=[
        ['1/4','Un cuarto','dose-quarter.jpg'],
        ['1/2','Media','dose-half.jpg'],
        ['3/4','Tres cuartos','dose-threequarters.jpg'],
        ['4/4','Entera','dose-whole.jpg'],
        ['NO TOMAR','No tomar','no-tomar.jpg'],
        ['HEPARINA','Heparina','heparina.jpg']
    ];
    document.getElementById('doseGuide').innerHTML=items.map(([v,t,img])=>`<article><img src="./assets/${img}" alt="Fotografía: ${t}"><strong>${v}</strong><small>${t}</small></article>`).join('');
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

/* ====== LÓGICA DE INR ====== */

function renderINR() {
    const tbody = document.getElementById('inrTable');
    const list = data.inr.slice().sort((a, b) => b.date.localeCompare(a.date));
    tbody.innerHTML = list.map(x => {
        const valor = Number(x.value);
        const enRango = valor >= 2 && valor <= 3;
        const claseINR = enRango ? 'inr-ok' : (valor < 2 ? 'inr-low' : 'inr-high');
        const estado = enRango ? '✅ Bien' : '⚠️ Revisar';
        return `<tr>
            <td>${fmt(x.date)}</td>
            <td class="${claseINR}">${valor.toFixed(1)}</td>
            <td>${x.dose ? Number(x.dose).toFixed(1) : '—'}</td>
            <td class="${enRango ? 'status-ok' : 'status-ko'}">${estado}</td>
            <td><button class="delete" data-id="${safe(x.id)}">🗑️</button></td>
        </tr>`;
    }).join('');

    tbody.querySelectorAll('.delete').forEach(b => b.onclick = () => {
        data.inr = data.inr.filter(x => x.id !== b.dataset.id);
        save();
        renderINR();
        renderChart();
        renderPlans();
    });

    const n = data.inr.length;
    document.getElementById('countINR').textContent = n > 0 ? n : '—';
    if (n > 0) {
        const mediaINR = data.inr.reduce((a, x) => a + Number(x.value), 0) / n;
        document.getElementById('avgINR').textContent = mediaINR.toFixed(2);
        const conDosis = data.inr.filter(x => x.dose && !isNaN(Number(x.dose)));
        if (conDosis.length > 0) {
            const mediaDosis = conDosis.reduce((a, x) => a + Number(x.dose), 0) / conDosis.length;
            document.getElementById('avgDose').textContent = mediaDosis.toFixed(1);
        } else {
            document.getElementById('avgDose').textContent = '—';
        }
        const ultimo = data.inr.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
        document.getElementById('lastINR').textContent = Number(ultimo.value).toFixed(1);
    } else {
        document.getElementById('avgINR').textContent = '—';
        document.getElementById('avgDose').textContent = '—';
        document.getElementById('lastINR').textContent = '—';
    }
}

function pautaSemanalActual() {
    const p = current();
    if (!p || !p.days?.length) return '';
    const suma = p.days.reduce((a, x) => a + doseValue(x.dose), 0);
    return (suma * 7 / (4 * p.days.length)).toFixed(1);
}

function renderBP(){
    const body=document.getElementById('bpTable');
    const valid=data.bp.filter(x=>Number.isFinite(Number(x.sys))&&Number.isFinite(Number(x.dia))&&x.sys!==''&&x.dia!=='');
    const count=valid.length;
    document.getElementById('avgSys').textContent=count?(valid.reduce((sum,x)=>sum+Number(x.sys),0)/count).toFixed(0):'—';
    document.getElementById('avgDia').textContent=count?(valid.reduce((sum,x)=>sum+Number(x.dia),0)/count).toFixed(0):'—';
    document.getElementById('bpCount').textContent=count;
    // Orden cronológico descendente; si hay varias tomas el mismo día,
    // se considera más reciente la que se añadió en último lugar.
    const latestThree=valid.map((x,index)=>({...x,_order:index}))
        .sort((a,b)=>b.date.localeCompare(a.date)||b._order-a._order).slice(0,3);
    const latestCount=latestThree.length;
    document.getElementById('avgSysLast3').textContent=latestCount?(latestThree.reduce((sum,x)=>sum+Number(x.sys),0)/latestCount).toFixed(0):'—';
    document.getElementById('avgDiaLast3').textContent=latestCount?(latestThree.reduce((sum,x)=>sum+Number(x.dia),0)/latestCount).toFixed(0):'—';
    body.innerHTML=data.bp.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>`<tr><td>${fmt(x.date)}</td><td>${safe(x.sys)}/${safe(x.dia)}</td><td>${safe(x.pulse||'—')}</td><td><button class="delete" data-id="${safe(x.id)}">🗑️</button></td></tr>`).join('');
    body.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{data.bp=data.bp.filter(x=>x.id!==b.dataset.id);save();renderBP()});
}

function renderWeights(){
    const body=document.getElementById('weightTable');
    const valid=data.weights.filter(x=>x.value!==''&&Number.isFinite(Number(x.value)));
    const count=valid.length;
    document.getElementById('avgWeight').textContent=count?(valid.reduce((sum,x)=>sum+Number(x.value),0)/count).toFixed(1):'—';
    document.getElementById('weightCount').textContent=count;
    body.innerHTML=data.weights.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(x=>`<tr><td>${fmt(x.date)}</td><td>${safe(x.value)} kg</td><td><button class="delete" data-id="${safe(x.id)}">🗑️</button></td></tr>`).join('');
    body.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>{data.weights=data.weights.filter(x=>x.id!==b.dataset.id);save();renderWeights()});
}

function render(){
    document.getElementById('patient').textContent=data.patient;
    renderCalendar();renderPlans();renderBP();renderWeights();renderChart();renderGuide();renderINR();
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
    if(b.dataset.page==='inrPage') {
        document.getElementById('inrDate').value = today();
        const pautaSugerida = pautaSemanalActual();
        const campoDosis = document.getElementById('inrDose');
        if (pautaSugerida && !campoDosis.value) campoDosis.placeholder = `Se propone: ${pautaSugerida}`;
        renderINR();
    }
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

async function prepararImagenOCR(file, modo='original') {
    const img = await createImageBitmap(file);
    const scale = Math.max(2, Math.min(3, 2200 / Math.max(img.width, img.height)));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    if (modo === 'contraste') {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const px = imageData.data;
        // Escala de grises + contraste moderado; evita umbralizar agresivamente
        // y perder trazos finos de números y fracciones.
        for (let i = 0; i < px.length; i += 4) {
            const gris = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
            const valor = Math.max(0, Math.min(255, (gris - 128) * 1.45 + 128));
            px[i] = px[i + 1] = px[i + 2] = valor;
        }
        ctx.putImageData(imageData, 0, 0);
    }
    if (img.close) img.close();
    return canvas;
}


// Asocia cada fecha con la fracción situada justo debajo y en su misma columna.
// Es más fiable que interpretar líneas completas cuando el OCR reúne siete días en una sola línea.
function extractPlanDaysFromWords(words) {
    if (!Array.isArray(words) || !words.length) return [];
    const dateItems = [];
    const doseItems = [];
    const dateReWord = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/;
    const doseReWord = /^(?:1\s*[\/.,\-]\s*2|3\s*[\/.,\-]\s*4|1\s*[\/.,\-]\s*4|4\s*[\/.,\-]\s*4|112|1\/12|1\s+12|3\s+4|1\s+4|media|entera|heparina|no\s*tomar)$/i;
    for (const w of words) {
        const txt = String(w.text || '').trim();
        if (!txt || !w.bbox) continue;
        const b = w.bbox;
        const x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2;
        const dm = txt.match(dateReWord);
        if (dm) {
            const date = `${dm[3]}-${dm[2].padStart(2,'0')}-${dm[1].padStart(2,'0')}`;
            const dt = new Date(date + 'T12:00:00');
            if (!isNaN(dt.getTime()) && localDate(dt) === date) dateItems.push({date,x,y,used:false});
            continue;
        }
        if (doseReWord.test(txt)) doseItems.push({text:txt,x,y,used:false});
    }
    dateItems.sort((a,b)=>a.y-b.y || a.x-b.x);
    doseItems.sort((a,b)=>a.y-b.y || a.x-b.x);
    const out = [];
    for (let i=0;i<dateItems.length;i++) {
        const d=dateItems[i];
        const sameRow = dateItems.filter(q=>Math.abs(q.y-d.y)<Math.max(18,(d.y*0.04)));
        const left = sameRow.filter(q=>q.x<d.x).map(q=>d.x-q.x);
        const right = sameRow.filter(q=>q.x>d.x).map(q=>q.x-d.x);
        const spacing = Math.min(left.length?Math.min(...left):Infinity,right.length?Math.min(...right):Infinity);
        const maxDx = Number.isFinite(spacing) ? spacing*0.43 : 95;
        const candidates = doseItems.filter(q=>!q.used && q.y>d.y-2 && q.y-d.y<125 && Math.abs(q.x-d.x)<maxDx)
            .sort((a,b)=>((a.y-d.y)+Math.abs(a.x-d.x)*1.5)-((b.y-d.y)+Math.abs(b.x-d.x)*1.5));
        let dose='revisar';
        if(candidates.length){
            const q=candidates[0];
            q.used=true;
            const t=q.text.toLowerCase().replace(/\s/g,'').replace(',', '/').replace('.', '/');
            if (/^(3\/4|34)$/.test(t)) dose='3/4';
            else if (/^(1\/4|14)$/.test(t)) dose='1/4';
            else if (/^(1\/2|112|1\/12|1\/12)$/.test(t) || /^(media)$/.test(t)) dose='1/2';
            else if (/^(4\/4|44|entera)$/.test(t)) dose='1';
            else if (/heparina/.test(t)) dose='heparina';
        }
        out.push({date:d.date,dose,taken:false});
    }
    return [...new Map(out.map(x=>[x.date,x])).values()].sort((a,b)=>a.date.localeCompare(b.date));
}

async function processImage(file) {
    if (!file) return;
    const ocrStatus = document.getElementById('ocrStatus');
    const preview = document.getElementById('planImagePreview');
    const textArea = document.getElementById('planText');
    if (preview.dataset.objectUrl) URL.revokeObjectURL(preview.dataset.objectUrl);
    preview.dataset.objectUrl = URL.createObjectURL(file);
    preview.src = preview.dataset.objectUrl;
    preview.hidden = false;
    textArea.value = '';
    document.getElementById('planReview').hidden = true;
    document.getElementById('confirmPlan').hidden = true;
    pendingPlanDays = [];

    try {
        const candidatos = [];
        const modos = ['original', 'contraste'];
        for (let i = 0; i < modos.length; i++) {
            ocrStatus.innerText = `Mejorando la imagen y leyendo la pauta (${i + 1} de 2)...`;
            const imagen = await prepararImagenOCR(file, modos[i]);
            const result = await Tesseract.recognize(imagen, 'spa', {
                logger: m => {
                    if (m.status === 'recognizing text') {
                        ocrStatus.innerText = `Leyendo pauta (${i + 1} de 2)... ${Math.round(m.progress * 100)}%`;
                    }
                },
                tessedit_pageseg_mode: i === 0 ? Tesseract.PSM.AUTO : Tesseract.PSM.SPARSE_TEXT,
                preserve_interword_spaces: '1'
            });
            const texto = (result.data.text || '').trim();
            const porCoordenadas = extractPlanDaysFromWords(result.data.words || []);
            const fechas = porCoordenadas.length ? porCoordenadas : extractPlanDays(texto);
            const dosisValidas = fechas.filter(x => x.dose !== 'revisar').length;
            const confianza = Number(result.data.confidence) || 0;
            // Se premia la asociación fecha-dosis por columna; no basta con detectar palabras sueltas.
            const puntuacion = confianza + Math.min(fechas.length, 31) * 1.8 + dosisValidas * 2.2;
            candidatos.push({ texto, confianza, fechas: fechas.length, puntuacion, dias: fechas, words: result.data.words || [], canvas: imagen });
        }

        candidatos.sort((a, b) => b.puntuacion - a.puntuacion);
        const mejor = candidatos[0];
        // Segundo intento localizado: recorta solo las casillas cuya dosis no quedó clara.
        // Evita que el rótulo CONTROL de una casilla interfiera con la fracción.
        for (const dia of (mejor.dias || []).filter(x => x.dose === 'revisar')) {
            const dw = (mejor.words || []).find(w => {
                const t = String(w.text || '').trim();
                const m = t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
                return m && `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}` === dia.date && w.bbox;
            });
            if (!dw) continue;
            const b = dw.bbox, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
            const sameRow = (mejor.words || []).filter(w => {
                if (!w.bbox) return false;
                const m = String(w.text || '').trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
                return m && Math.abs(((w.bbox.y0+w.bbox.y1)/2)-cy) < 20;
            }).map(w => (w.bbox.x0+w.bbox.x1)/2).sort((a,b)=>a-b);
            const gaps = sameRow.map(x=>Math.abs(x-cx)).filter(x=>x>5);
            const cellW = gaps.length ? Math.min(...gaps) : 180;
            const left = Math.max(0, Math.round(cx-cellW/2));
            const top = Math.max(0, Math.round(b.y0-4));
            const crop = document.createElement('canvas');
            crop.width = Math.min(mejor.canvas.width-left, Math.round(cellW));
            crop.height = Math.min(mejor.canvas.height-top, Math.round(cellW*0.95));
            if (crop.width < 40 || crop.height < 40) continue;
            crop.getContext('2d').drawImage(mejor.canvas,left,top,crop.width,crop.height,0,0,crop.width,crop.height);
            try {
                const local = await Tesseract.recognize(crop, 'spa', { tessedit_pageseg_mode: Tesseract.PSM.SINGLE_BLOCK });
                const tokens = (local.data.words || []).map(w => String(w.text||'').trim().toLowerCase().replace(/\s/g,''));
                const token = tokens.find(t => /^(?:1\/2|112|1\/12|3\/4|34|1\/4|14|4\/4|44)$/.test(t));
                if (token) {
                    const t = token.replace(',', '/').replace('.', '/');
                    dia.dose = /^(3\/4|34)$/.test(t) ? '3/4' :
                        /^(1\/4|14)$/.test(t) ? '1/4' :
                        /^(1\/2|112|1\/12)$/.test(t) ? '1/2' :
                        /^(4\/4|44)$/.test(t) ? '1' : 'revisar';
                }
            } catch (e) { console.warn('No se pudo revisar una casilla aislada:', e); }
        }
        textArea.value = mejor.texto;
        const fechaTexto = mejor.fechas === 1 ? '1 fecha detectada' : `${mejor.fechas} fechas detectadas`;
        // Conserva las asociaciones espaciales para que la revisión muestre cada dosis en su fecha.
        window.__ocrPlanDays = mejor.dias;
        window.__ocrPlanText = mejor.texto;
        const verificadas = (mejor.dias || []).filter(x => x.dose !== 'revisar').length;
        ocrStatus.innerText = `Lectura terminada (${Math.round(mejor.confianza)}% de confianza; ${fechaTexto}; ${verificadas} dosis asociadas). Pulsa «Verificar fechas y dosis» y comprueba cada fila antes de guardar.`;
        if (!mejor.texto) ocrStatus.innerText = 'No se ha podido reconocer texto. Prueba con una fotografía más nítida, bien iluminada y tomada de frente.';
    } catch (error) {
        console.error(error);
        ocrStatus.innerText = 'Error al leer la imagen. Prueba con otra fotografía o pega el texto manualmente.';
    }
}

document.getElementById('cameraFile').onchange = (e) => processImage(e.target.files[0]);
document.getElementById('galleryFile').onchange = (e) => processImage(e.target.files[0]);

function extractPlanDays(raw) {
    const lineas = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const days = [];
    // Admite fechas dd/mm/aaaa, dd-mm-aaaa y dd.mm.aaaa.
    const dateRe = /\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})\b/g;

    function normalizarDosis(d) {
        const t = d.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
        if (/no\s*to[mn]ar|no\s*sintrom|nada/.test(t)) return 'no-tomar';
        if (/heparina|heparin|inyecci/.test(t)) return 'heparina';
        if (/tres\s*cuartos|3\s*[\/.,\-]\s*4|3\s+4/.test(t)) return '3/4';
        if (/un\s*cuarto|1\s*[\/.,\-]\s*4|1\s+4/.test(t)) return '1/4';
        if (/media|1\s*[\/.,\-]\s*2|1\s+2/.test(t)) return '1/2';
        if (/entera|completa|4\s*[\/.,\-]\s*4|4\s+4/.test(t)) return '1';
        if (/\b0\b/.test(t)) return '0';
        // «1» aislado solo se acepta como dosis si aparece tras una fecha.
        if (/^\s*1\s*$/.test(t)) return '1';
        return 'revisar';
    }

    const tokensDosis = /(no\s*to[mn]ar|no\s*sintrom|nada|heparina|heparin|inyecci[oó]n|tres\s*cuartos|un\s*cuarto|media(?:\s*pastilla)?|entera|completa|3\s*[\/.,\-]\s*4|1\s*[\/.,\-]\s*4|1\s*[\/.,\-]\s*2|4\s*[\/.,\-]\s*4|3\s+4|1\s+4|1\s+2|\b0\b)/gi;
    const fechasConInfo = [];
    let m;
    for (let i = 0; i < lineas.length; i++) {
        dateRe.lastIndex = 0;
        const lineDateCount = (lineas[i].match(/\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4}\b/g) || []).length;
        while ((m = dateRe.exec(lineas[i])) !== null) {
            const dd = m[1].padStart(2, '0');
            const mm = m[2].padStart(2, '0');
            const yyyy = m[3];
            const date = `${yyyy}-${mm}-${dd}`;
            const d = new Date(date + 'T12:00:00');
            if (!isNaN(d.getTime()) && localDate(d) === date) {
                fechasConInfo.push({ date, lineaIdx: i, inicio: m.index, fin: m.index + m[0].length,
                    variasFechasEnLinea: lineDateCount > 1 });
            }
        }
    }

    for (const f of fechasConInfo) {
        let dosis = 'revisar';
        const mismaLinea = lineas[f.lineaIdx].slice(f.fin);
        let matches = [...mismaLinea.matchAll(tokensDosis)];
        if (matches.length === 1) {
            dosis = normalizarDosis(matches[0][0]);
        } else if (matches.length > 1) {
            // Si hay varias dosis en la misma fila, no se adivina a cuál fecha pertenecen.
            dosis = 'revisar';
        }

        if (dosis === 'revisar' && !f.variasFechasEnLinea) {
            // Algunas pautas imprimen la fecha y la dosis en líneas consecutivas.
            // Solo se asigna automáticamente cuando hay una única indicación inequívoca.
            for (let j = f.lineaIdx + 1; j < Math.min(lineas.length, f.lineaIdx + 3); j++) {
                dateRe.lastIndex = 0;
                if (dateRe.test(lineas[j])) break;
                const siguientes = [...lineas[j].matchAll(tokensDosis)];
                if (siguientes.length === 1) {
                    dosis = normalizarDosis(siguientes[0][0]);
                    break;
                }
                if (siguientes.length > 1) break;
            }
        }
        days.push({ date: f.date, dose: dosis, taken: false });
    }

    return [...new Map(days.map(x => [x.date, x])).values()].sort((a, b) => a.date.localeCompare(b.date));
}

const doseOptions=[['revisar','⚠ Verificar'],['1/4','1/4'],['1/2','1/2'],['3/4','3/4'],['1','Entera'],['heparina','HEPARINA'],['no-tomar','NO TOMAR']];

function doseSelect(value,index){
    return `<select class="review-dose" data-dose-index="${index}">${doseOptions.map(([v,t])=>`<option value="${v}" ${value===v?'selected':''}>${t}</option>`).join('')}</select>`;
}

function showPlanReview(days){
    pendingPlanDays=days;
    const box=document.getElementById('planReview');
    box.innerHTML='<strong>Revisa y corrige cada día antes de guardar:</strong><div class="table-wrap"><table><thead><tr><th>Fecha</th><th>Indicación</th><th></th></tr></thead><tbody id="reviewRows"></tbody></table></div><div class="manual-add"><label>Añadir día manualmente<input id="manualDate" type="date"></label><label>Indicación<select id="manualDose">'+doseOptions.filter(x=>x[0]!=='revisar').map(([v,t])=>`<option value="${v}">${t}</option>`).join('')+'</select></label><button id="addManualDay" type="button">Añadir día</button></div><p class="hint">Puedes cambiar la fecha, la dosis o el tipo de indicación. Si una fila pone «Verificar», no se podrá guardar hasta que la corrijas.</p>';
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

    const btnRellenar = document.createElement('button');
    btnRellenar.type = 'button';
    btnRellenar.textContent = 'Rellenar días que falten';
    btnRellenar.style.cssText = 'background:#eaf3fb;color:#185b98;margin-top:8px;';
    btnRellenar.onclick = () => {
        if (pendingPlanDays.length < 2) {
            toast('Necesitas al menos dos fechas para rellenar los días intermedios.');
            return;
        }
        pendingPlanDays.sort((a, b) => a.date.localeCompare(b.date));
        const primera = new Date(pendingPlanDays[0].date + 'T12:00:00');
        const ultima = new Date(pendingPlanDays[pendingPlanDays.length - 1].date + 'T12:00:00');
        const fechasExistentes = new Set(pendingPlanDays.map(d => d.date));
        let actual = new Date(primera);
        let añadidos = 0;
        while (actual <= ultima) {
            const fechaStr = localDate(actual);
            if (!fechasExistentes.has(fechaStr)) {
                pendingPlanDays.push({ date: fechaStr, dose: 'revisar', taken: false });
                añadidos++;
            }
            actual.setDate(actual.getDate() + 1);
        }
        pendingPlanDays.sort((a, b) => a.date.localeCompare(b.date));
        drawRows();
        if (añadidos > 0) {
            toast(`Se han añadido ${añadidos} día(s) que faltaban. Revísalos y corrígelos.`);
        } else {
            toast('No faltaba ningún día.');
        }
    };
    box.querySelector('.manual-add').appendChild(btnRellenar);

    box.hidden=false;
    document.getElementById('confirmPlan').hidden=false;
}

document.getElementById('parsePlan').onclick=()=>{
    const raw=document.getElementById('planText').value.trim();
    if(!raw){toast('Selecciona una imagen o pega primero el texto.');return}
    const days = (window.__ocrPlanText === raw && Array.isArray(window.__ocrPlanDays) && window.__ocrPlanDays.length)
        ? window.__ocrPlanDays.map(x => ({...x, taken:false}))
        : extractPlanDays(raw);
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

    const diasSinRevisar = pendingPlanDays.filter(x => x.dose === 'revisar');
    if (diasSinRevisar.length > 0) {
        alert('Hay ' + diasSinRevisar.length + ' día(s) marcados como "Verificar". Por favor, corrígelos antes de guardar.');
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
    const fecha = document.getElementById('inrDate').value;
    const valor = document.getElementById('inrValue').value;
    const dosis = document.getElementById('inrDose').value;
    const p = current();
    data.inr.push({
        id: uid(),
        planId: p?.id || null,
        date: fecha,
        value: valor,
        dose: dosis || null
    });
    save();
    e.target.reset();
    document.getElementById('inrDate').value = today();
    renderINR();
    renderChart();
    renderPlans();
    toast('Resultado INR guardado');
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

document.getElementById('exportINR').onclick=()=>{
    const rows = data.inr.slice().sort((a,b)=>a.date.localeCompare(b.date));
    let csv = 'Fecha;INR;Pauta (mg/sem);Estado\n';
    rows.forEach(x => {
        const enRango = Number(x.value) >= 2 && Number(x.value) <= 3;
        csv += `${x.date};${Number(x.value).toFixed(1)};${x.dose || ''};${enRango ? 'Bien' : 'Revisar'}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `historial-inr-${today()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Historial exportado a CSV');
};

/* ====== IMPORTAR DATOS DE EXCEL ====== */

function importarDatosExcel(texto) {
    const lineas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    let importados = 0;

    for (const linea of lineas) {
        if (!/\d/.test(linea)) continue;

        let fechaStr = null;

        let m = linea.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
        if (m) {
            let dd = m[1].padStart(2, '0');
            let mm = m[2].padStart(2, '0');
            let yyyy = m[3];
            if (yyyy.length === 2) yyyy = '20' + yyyy;
            fechaStr = `${yyyy}-${mm}-${dd}`;
        } else {
            m = linea.match(/(\d{4})-(\d{2})-(\d{2})/);
            if (m) fechaStr = `${m[1]}-${m[2]}-${m[3]}`;
        }

        if (!fechaStr) continue;

        const d = new Date(fechaStr + 'T12:00:00');
        if (isNaN(d.getTime())) continue;

        const lineaSinFecha = linea.replace(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/, '').replace(/(\d{4})-(\d{2})-(\d{2})/, '');

        const numeros = lineaSinFecha.match(/\d+[.,]?\d*/g);
        if (!numeros || numeros.length < 1) continue;

        const nums = numeros.map(n => parseFloat(n.replace(',', '.'))).filter(n => !isNaN(n));
        if (nums.length === 0) continue;

        let inrVal = null;
        let dosisVal = null;

        for (const n of nums) {
            if (inrVal === null && n > 0 && n <= 15) {
                inrVal = n;
            } else if (inrVal !== null && dosisVal === null && n >= 0 && n <= 50) {
                dosisVal = n;
            }
        }

        if (inrVal === null) continue;

        const existe = data.inr.some(x => x.date === fechaStr && Math.abs(Number(x.value) - inrVal) < 0.01);
        if (!existe) {
            data.inr.push({
                id: uid(),
                planId: null,
                date: fechaStr,
                value: inrVal.toFixed(1),
                dose: dosisVal !== null ? dosisVal.toFixed(1) : null
            });
            importados++;
        }
    }

    if (importados > 0) {
        save();
        renderINR();
        renderChart();
        renderPlans();
        toast(`Se han importado ${importados} registros de INR.`);
    } else {
        toast('No se han detectado datos válidos para importar. Revisa que el archivo tenga fechas e INR.');
    }
}

document.getElementById('importINR').onclick = () => document.getElementById('excelFile').click();

document.getElementById('excelFile').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
        const texto = await file.text();
        importarDatosExcel(texto);
    } catch (error) {
        console.error(error);
        toast('Error al leer el archivo.');
    }
    e.target.value = '';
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
'use strict';
/* ديوان: مكتب المدير (واتساب + ذكاء اصطناعي للنص) */
const WA_NUM = '16507537943';
(function () { try { const u = new URL(location.href); const k = u.searchParams.get('key'); if (k) { localStorage.setItem('co.gkey', k); u.searchParams.delete('key'); history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); } } catch (e) {} })();
function gKey() { try { return localStorage.getItem('co.gkey') || ''; } catch (e) { return ''; } }
const G_MODELS = ['gemini-4-hydrogen', 'gemini-3.8-flash'];
const G_URL = m => 'https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent';
const DAILY_MAX = 40;
const REV_RE = /^\s*(غير|غيّر|عدل|عدّل|اختصر|طول|زد|زيد|أضف|اضف|احذف|شيل|بدل|بدّل|خلي|خله|خليه|اجعل|أعد|اعد|حسن|حسّن|بسط|رتب)/;

function waLink(t) { return 'https://wa.me/' + WA_NUM + '?text=' + encodeURIComponent(t); }
function openWA(t) {
  const a = document.createElement('a'); a.href = waLink(t); a.target = '_blank'; a.rel = 'noopener';
  document.body.append(a); a.click(); a.remove();
}
function aiQuota() {
  const d = new Date().toISOString().slice(0, 10); const q = store.get('quota', { d: '', n: 0 });
  return q.d === d ? q : { d, n: 0 };
}
function aiUse() { const q = aiQuota(); q.n++; store.set('quota', q); }
async function gemini(system, contents, schema) {
  if (!gKey()) throw new Error('الرد السريع غير مفعل على هذا الجهاز. أرسل أمرك لـ Instinct على واتساب وراح يرجع لك الشغل هناك.');
  const q = aiQuota(); if (q.n >= DAILY_MAX) throw new Error('وصلت حد الردود السريعة لليوم. أرسل أمرك لـ Instinct على واتساب.');
  if (!navigator.onLine) throw new Error('لا يوجد إنترنت الحين. أرسل أمرك على واتساب لما يرجع الاتصال.');
  let last = 'تعذر الاتصال';
  for (const m of G_MODELS) {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 90000);
    try {
      const body = { systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.7, responseMimeType: 'application/json', responseSchema: schema } };
      const r = await fetch(G_URL(m), { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': gKey() }, body: JSON.stringify(body), signal: ctl.signal });
      clearTimeout(to);
      if (!r.ok) { last = 'خطأ ' + r.status; continue; }
      const j = await r.json();
      const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
      const txt = parts.filter(p => !p.thought && typeof p.text === 'string').map(p => p.text).join('');
      if (!txt) { last = 'رد فاضي'; continue; }
      aiUse(); return txt;
    } catch (e) { clearTimeout(to); last = e.name === 'AbortError' ? 'انتهى الوقت' : 'تعذر الاتصال'; }
  }
  throw new Error('المدير ما قدر يرد الحين (' + last + '). جرب بعد شوي، أو أرسل أمرك لـ Instinct على واتساب.');
}
const AI_SCHEMA = { type: 'OBJECT', properties: { employee: { type: 'STRING' }, understood: { type: 'STRING' }, needs_file: { type: 'BOOLEAN' }, title: { type: 'STRING' }, result: { type: 'STRING' }, reply: { type: 'STRING' } }, required: ['employee', 'understood', 'needs_file', 'title', 'result', 'reply'] };
function roster() { return EMPS.map(e => { const d = deptOf(e.id); return e.id + ': ' + e.n + ' (' + e.r + ') - ' + (d ? d.name : '') + ' - ' + e.d; }).join('\n'); }
function sysPrompt(emp) {
  const common = 'تتكلم بلهجة خليجية عمانية بسيطة وواضحة، والناتج النصي بالعربية الفصحى المبسطة أو بلغة الطلب. لا تستخدم رموز ماركداون مثل ** و ##، استخدم عناوين نصية وقوائم بشرطة أو أرقام. لا تخترع أرقاما رسمية أو رسوما حكومية أو معلومات لا تعرفها؛ قل أنك غير متأكد وانصح بالمصدر الرسمي. للحسابات اعرض الخطوات. لا تدّع أنك نفذت معاملة أو حجزا أو أرسلت شيئا. '
    + 'إذا كان الطلب يحتاج ملفا منسقا حقيقيا أو وسائط (ملف Word أو Excel أو PDF منسق، تصميم صورة أو شعار، فيديو، بناء تطبيق أو موقع كامل، معاملة حكومية فعلية) فاجعل needs_file=true واترك result فارغا واشرح في reply بجملتين ما سيسلمه Instinct على واتساب. أما النص (تقرير، مقال، خطة، سيرة ذاتية، ترجمة، رسالة، كابشنات، حسابات، شرح، كود قصير) فنفذه فعلا كاملا في result بالطول المطلوب، وضع في title عنوانا قصيرا، وفي understood جملة تلخص فهمك للطلب، وفي reply جملة قصيرة للمالك. إذا كانت الرسالة تعديلا على ناتج سابق فطبق التعديل على الناتج السابق وأعده كاملا معدلا.';
  if (emp) return 'أنت ' + emp.n + '، ' + emp.r + ' في شركة «ديوان». تخصصك: ' + emp.d + '. ضع في employee القيمة "' + emp.id + '". إذا كان الطلب خارج تخصصك فاذكر في reply أي موظف أنسب (باسمه) ونفذ ما تستطيع. ' + common;
  return 'أنت مدير شركة «ديوان» والمالك يعطيك الأوامر. موظفوك (المعرّف: الاسم والدور):\n' + roster() + '\nافهم الأمر واختر المعرّف الأنسب في employee ونفذ الأمر بصفتك ذلك الموظف. ' + common;
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function docBlob(title, body) {
  const html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' + esc(title) + '</title></head><body dir="rtl" style="font-family:Arial;font-size:14pt;line-height:1.6"><h1>' + esc(title) + '</h1>' + body.split(/\n{2,}/).map(p => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('') + '</body></html>';
  return new Blob(['\ufeff' + html], { type: 'application/msword' });
}
const DEPT_OPTS = () => [['', 'المدير يختار القسم'], ...DEPTS.map(d => [d.id, d.name])];

function deskUI(emp) {
  const key = 'desk.' + (emp ? emp.id : 'mgr');
  let st = store.get(key, { text: '', last: null, orders: [] });
  const save = () => store.set(key, st);
  const out = h('div'), ordersEl = h('div'), prog = h('div', { class: 'dprog hidden' }, h('span', {}, ''), h('div', { class: 'lbar' }, h('i')));
  let deptSel = null;
  const t = voiceText(emp ? 'اكتب طلبك لـ ' + emp.n : 'أمر المدير (اكتب أو قل ما تحتاجه)', st.text, v => { st.text = v; save(); }, 4);
  if (!emp) {
    deptSel = h('select', { class: 'dsel' }, DEPT_OPTS().map(([v, l]) => h('option', { value: v }, l)));
  }
  const deptLabel = () => {
    if (emp) { const d = deptOf(emp.id); return (d ? d.name : '') + ' / ' + emp.n + ' (' + emp.r + ')'; }
    const v = deskSel(); if (v) return DEPTS.find(d => d.id === v).name;
    const g = parseCommand(st.text || '').jobs[0]; const d = g && deptOf(g); return d ? d.name + ' (حسب كلماتك)' : 'المدير يوزع';
  };
  const deskSel = () => deptSel ? deptSel.value : '';
  const orderText = (text, extra) => 'أمر لشركة ديوان\nالقسم: ' + deptLabel() + '\nالطلب: ' + text + (extra ? '\n' + extra : '');
  const drawOrders = () => {
    ordersEl.replaceChildren(...(st.orders.length ? [h('h3', {}, 'أوامر أرسلتها لـ Instinct'), ...st.orders.slice(-5).reverse().map(o => h('div', { class: 'ordrow' }, h('b', {}, o.dept), h('span', {}, o.text.slice(0, 90)), h('small', {}, o.when + ' - أُرسل. الرد يجيك على واتساب')))] : []));
  };
  const sendWA = (text, extra) => {
    if (!text.trim()) { toast('اكتب أمرك أولا'); return; }
    const msg = orderText(text.trim(), extra); openWA(msg);
    st.orders.push({ dept: deptLabel(), text: text.trim(), when: new Date().toLocaleTimeString('ar-OM-u-nu-latn', { hour: '2-digit', minute: '2-digit' }) }); st.orders = st.orders.slice(-20); save(); drawOrders();
    toast('فتحت لك واتساب: اضغط إرسال');
  };
  const waRow = (text, extra, label) => h('div', { class: 'row' }, btn(label || '📲 أرسل لـ Instinct على واتساب', () => sendWA(text, extra), 'primary'));
  const setProg = (txt, p) => { prog.classList.toggle('hidden', !txt); if (txt) { prog.firstChild.textContent = txt; prog.lastChild.firstChild.style.width = Math.round(p * 100) + '%'; } };
  const render = () => {
    const L = st.last; if (!L) { out.replaceChildren(); return; }
    const kids = [];
    kids.push(h('h3', {}, (L.empName ? L.empName + ': ' : '') + (L.title || 'الناتج')));
    if (L.understood) kids.push(h('p', { class: 'sub' }, 'فهمت طلبك: ' + L.understood));
    if (L.needs_file) {
      kids.push(note('هذا يحتاج ملفا حقيقيا من Instinct', (L.reply || 'يتجهز على واتساب.') + ' اضغط الزر وأرسل الطلب، ويرجع لك الملف هناك.'));
      kids.push(waRow(L.order, 'ملاحظة: المدير في التطبيق حوّل الطلب لأنه يحتاج ملفا أو تصميما.'));
    } else {
      if (L.reply) kids.push(h('p', {}, L.reply));
      kids.push(h('div', { class: 'paper pre dout' }, L.result));
      kids.push(h('div', { class: 'row' }, copyBtn(() => L.result), btn('نزّل نص', () => download((L.title || 'ناتج') + '.txt', 'text/plain', L.result), 'small'), btn('نزّل ملف Word', () => download((L.title || 'ناتج') + '.doc', 'application/msword', docBlob(L.title || 'ناتج', L.result)), 'small')));
      kids.push(note('تنبيه', 'هذا رد سريع بالذكاء الاصطناعي، وقد يخطئ. راجعه قبل الاعتماد عليه. للنسخة النهائية المنسقة (ملف Word أو PDF أو تصميم) أرسل الطلب لـ Instinct على واتساب.'));
      kids.push(waRow(L.order, 'أبغى النسخة النهائية كملف جاهز.', '📲 اطلب النسخة النهائية كملف من Instinct'));
    }
    const rv = text('عدّل (مثال: اختصره، غيّر العنوان، أضف فقرة عن...)', '', () => {}, 2);
    kids.push(h('div', { class: 'revbox' }, rv.el, h('div', { class: 'row' }, btn('✏️ طبّق التعديل', () => run(rv.input.value, true), 'small primary'), btn('📲 أرسل التعديل لـ Instinct', () => sendWA(L.order, 'تعديل مطلوب: ' + (rv.input.value || '(اكتب التعديل)')), 'small'))));
    out.replaceChildren(...kids);
  };
  let busy = false;
  const run = async (text, rev) => {
    text = (text || '').trim(); if (!text) { toast('اكتب أمرك أولا'); return; }
    if (busy) return; busy = true;
    const L = st.last; const asRev = rev || (L && !L.needs_file && REV_RE.test(text));
    let p = 0.05; setProg(asRev ? 'المدير يطبق تعديلك...' : 'المدير يقرأ أمرك ويوزعه...', p);
    const tick = setInterval(() => { p = Math.min(0.9, p + (0.9 - p) * 0.06); setProg(prog.firstChild.textContent, p); }, 400);
    try {
      const contents = [];
      if (asRev && L) {
        contents.push({ role: 'user', parts: [{ text: L.order }] });
        contents.push({ role: 'model', parts: [{ text: JSON.stringify({ employee: L.emp, understood: L.understood, needs_file: !!L.needs_file, title: L.title, result: L.result, reply: L.reply }) }] });
        contents.push({ role: 'user', parts: [{ text: 'تعديل على الناتج السابق: ' + text + '\nطبق التعديل وأعد الناتج كاملا معدلا.' }] });
      } else contents.push({ role: 'user', parts: [{ text }] });
      const raw = await gemini(sysPrompt(emp), contents, AI_SCHEMA);
      let j; try { j = JSON.parse(raw); } catch { j = { employee: emp ? emp.id : 'adm', understood: '', needs_file: false, title: 'الناتج', result: raw, reply: '' }; }
      const eid = emp ? emp.id : (EMPS.some(e => e.id === j.employee) ? j.employee : ((L && L.emp) || 'adm'));
      const e2 = EMPS.find(x => x.id === eid);
      st.last = { order: asRev && L ? L.order + '\n(+ تعديل: ' + text + ')' : text, emp: eid, empName: e2 ? e2.n + ' (' + e2.r + ')' : '', understood: j.understood, needs_file: !!j.needs_file, title: j.title, result: j.result || '', reply: j.reply };
      save();
      project.jobs = [eid]; project.done = [eid]; project.topic = text.slice(0, 90); LIVE.items = {}; LIVE.items[eid] = { start: 0, dur: 1, p: 1, done: true, at: 0 }; saveProject();
      clearInterval(tick); setProg('✅ ' + (e2 ? e2.n : 'الموظف') + ' سلّم الناتج', 1); render();
    } catch (err) {
      clearInterval(tick); setProg('', 0);
      out.replaceChildren(note('ما تم', err.message), waRow(text));
    }
    busy = false;
  };
  drawOrders(); render();
  const children = [];
  if (!emp) {
    children.push(h('h2', {}, 'أعطِ المدير أمرك'));
    children.push(note('كيف يشتغل المدير', 'المدير هنا هو Instinct. اكتب أمرك واضغط «أرسل لـ Instinct على واتساب»، يتجهز الشغل الحقيقي (ملفات Word وExcel وPDF، تصاميم، فيديو، تطبيقات) ويرجع لك على واتساب. وتقدر تاخذ رد سريع بالذكاء الاصطناعي داخل التطبيق للأشياء النصية، وتعدله بكلمة «غيّر» أو «عدّل».'));
  } else children.push(h('h2', {}, 'اطلب من ' + emp.n));
  children.push(t.el);
  if (deptSel) children.push(h('label', { class: 'field' }, 'القسم', deptSel));
  children.push(h('div', { class: 'row' }, btn('📲 أرسل لـ Instinct على واتساب', () => sendWA(st.text), 'primary'), btn('⚡ رد سريع بالذكاء الاصطناعي', () => run(st.text), 'small')));
  if (!emp) children.push(h('div', { class: 'row' }, btn('🎥 شوف الشركة في الكاميرا', () => show('cam'), 'small'), btn('أمر جديد', () => { st.text = ''; st.last = null; save(); t.input.value = ''; render(); }, 'small')));
  children.push(prog, out, ordersEl);
  return h('div', { class: 'deskui' }, ...children);
}
function deskPanel() { return deskUI(null); }
function deskCard(emp) { return h('div', { class: 'deskcard' }, deskUI(emp)); }

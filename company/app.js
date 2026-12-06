'use strict';
/* ---------- helpers ---------- */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else if (k === 'style') e.style.cssText = v;
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  kids.flat(9).forEach(c => { if (c == null || c === false) return; e.append(c.nodeType ? c : document.createTextNode(String(c))); });
  return e;
}
const store = {
  get(k, d) { try { const v = localStorage.getItem('co.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('co.' + k, JSON.stringify(v)); } catch {} },
};
const project = Object.assign({ text: '', topic: '', name: '', dist: '', days: '', income: '', jobs: [], done: [] }, store.get('project', {}));
const saveProject = () => store.set('project', project);
const btn = (label, onclick, cls) => h('button', { type: 'button', class: 'btn ' + (cls || ''), onclick }, label);
function chips(options, value, onchange) {
  const wrap = h('div', { class: 'row' });
  const draw = v => { wrap.replaceChildren(...options.map(o => btn(o.label, () => { onchange(o.value); draw(o.value); }, 'small' + (o.value === v ? ' sel' : '')))); };
  draw(value); return wrap;
}
function field(label, input) { return h('label', { class: 'field' }, label, input); }
function text(label, value, oninput, area) {
  const i = area ? h('textarea', { rows: area }) : h('input', { type: 'text', autocomplete: 'off' });
  i.value = value || ''; i.addEventListener('input', () => oninput(i.value));
  return { el: field(label, i), input: i };
}
function toast(msg) { const t = h('div', { class: 'note', role: 'status' }, msg); document.querySelector('#app').append(t); setTimeout(() => t.remove(), 2500); }
function copyBtn(get, label) {
  return btn(label || 'انسخ', async () => {
    try { await navigator.clipboard.writeText(get()); toast('تم النسخ'); }
    catch { const t = h('textarea'); t.value = get(); document.body.append(t); t.select(); try { document.execCommand('copy'); toast('تم النسخ'); } catch { toast('تعذر النسخ'); } t.remove(); }
  }, 'small');
}
function download(name, mime, content) {
  const blob = content instanceof Blob ? content : new Blob(['\ufeff' + content], { type: mime + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function note(title, body) { return h('div', { class: 'note' }, h('b', {}, title), body); }
function facts(items) { return h('div', { class: 'facts' }, items.map(([a, b]) => h('div', {}, h('span', {}, a), h('b', {}, b)))); }
const num = v => { const n = parseFloat(String(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.')); return Number.isFinite(n) ? n : 0; };

/* voice (speech to text, runs in the browser; availability depends on the browser) */
function micButton(target) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const msg = h('p', { class: 'sub' });
  let rec = null, on = false;
  const b = btn('🎤 تكلم', () => {
    if (!SR) { msg.textContent = 'متصفحك لا يدعم تحويل الصوت إلى نص. جرب Chrome على أندرويد أو الكمبيوتر.'; return; }
    if (on && rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = 'ar-SA'; rec.continuous = true; rec.interimResults = false;
    rec.onresult = e => { let t = ''; for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) t += e.results[i][0].transcript + ' '; if (t) { target.value = (target.value ? target.value + ' ' : '') + t.trim(); target.dispatchEvent(new Event('input')); } };
    rec.onerror = e => { on = false; b.classList.remove('sel'); msg.textContent = (e.error === 'not-allowed' || e.error === 'service-not-allowed') ? 'الميكروفون ممنوع. اسمح له من إعدادات المتصفح.' : 'خطأ في الميكروفون: ' + e.error; };
    rec.onend = () => { on = false; b.classList.remove('sel'); b.textContent = '🎤 تكلم'; };
    try { rec.start(); on = true; b.classList.add('sel'); b.textContent = '⏹ إيقاف'; msg.textContent = 'أسمعك. تكلم بالعربي.'; } catch { msg.textContent = 'تعذر تشغيل الميكروفون.'; }
  }, 'small');
  return h('div', {}, b, msg);
}
function voiceText(label, value, oninput, rows) {
  const t = text(label, value, oninput, rows || 3);
  return { el: h('div', {}, t.el, micButton(t.input)), input: t.input };
}

/* ---------- Excel ---------- */
const COLS = ['A', 'B', 'C', 'D', 'E', 'F'], ROWS = 10;
const REF = '[A-F](?:10|[1-9])';
function calc(src) {
  const t = src.replace(/\s+/g, ''); let i = 0;
  const expr = () => { let v = term(); while (t[i] === '+' || t[i] === '-') { const o = t[i++]; const r = term(); v = o === '+' ? v + r : v - r; } return v; };
  const term = () => { let v = fac(); while (t[i] === '*' || t[i] === '/') { const o = t[i++]; const r = fac(); v = o === '*' ? v * r : v / r; } return v; };
  const fac = () => {
    if (t[i] === '-') { i++; return -fac(); }
    if (t[i] === '+') { i++; return fac(); }
    if (t[i] === '(') { i++; const v = expr(); if (t[i] !== ')') throw 0; i++; return v; }
    const m = /^\d*\.?\d+/.exec(t.slice(i)); if (!m) throw 0; i += m[0].length; return parseFloat(m[0]);
  };
  try { const v = expr(); return i === t.length ? v : null; } catch { return null; }
}
function evalCell(raw, get) {
  const t = raw.trim(); if (!t.startsWith('=')) return t;
  let f = t.slice(1).toUpperCase();
  const range = (a, b) => { const out = []; const c1 = a.charCodeAt(0), c2 = b.charCodeAt(0), r1 = +a.slice(1), r2 = +b.slice(1);
    for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) out.push(get(String.fromCharCode(c) + r)); return out; };
  f = f.replace(new RegExp(`(SUM|AVERAGE|MAX|MIN|COUNT)\\((${REF}):(${REF})\\)`, 'g'), (_m, fn, a, b) => {
    const v = range(a, b); if (!v.length) return '0';
    if (fn === 'SUM') return String(v.reduce((x, y) => x + y, 0));
    if (fn === 'AVERAGE') return String(v.reduce((x, y) => x + y, 0) / v.length);
    if (fn === 'COUNT') return String(v.length);
    return String(fn === 'MAX' ? Math.max(...v) : Math.min(...v));
  });
  f = f.replace(new RegExp(REF, 'g'), id => String(get(id)));
  if (!/^[0-9+\-*/().\s]+$/.test(f)) return '#خطأ';
  const r = calc(f); return r === null || !Number.isFinite(r) ? '#خطأ' : String(Math.round(r * 1e6) / 1e6);
}
function toolExcel() {
  const cells = store.get('sheet', { A1: 'البند', B1: 'السعر', C1: 'الكمية', D1: 'الإجمالي', A2: 'قلم', B2: '2', C2: '5', D2: '=B2*C2', A3: 'دفتر', B3: '3', C3: '4', D3: '=B3*C3', A5: 'المجموع', D5: '=SUM(D2:D4)' });
  const stack = new Set();
  const val = (id) => { if (stack.has(id)) return '#حلقة'; stack.add(id); const r = evalCell(cells[id] || '', k => { const v = parseFloat(val(k)); return Number.isFinite(v) ? v : 0; }); stack.delete(id); return r; };
  const inputs = {};
  const grid = h('div', { class: 'grid' }, h('span'), COLS.map(c => h('b', {}, c)));
  for (let r = 1; r <= ROWS; r++) {
    grid.append(h('b', {}, r));
    for (const c of COLS) {
      const id = c + r; const i = h('input', { 'aria-label': id, dir: 'auto', autocomplete: 'off' });
      i.value = val(id); inputs[id] = i;
      i.addEventListener('focus', () => { i.value = cells[id] || ''; });
      i.addEventListener('input', () => { cells[id] = i.value; store.set('sheet', cells); });
      i.addEventListener('blur', () => { refresh(); });
      grid.append(i);
    }
  }
  const refresh = () => { for (const id in inputs) if (document.activeElement !== inputs[id]) inputs[id].value = val(id); };
  const csv = () => { const lines = []; for (let r = 1; r <= ROWS; r++) lines.push(COLS.map(c => '"' + String(val(c + r)).replace(/"/g, '""') + '"').join(',')); return lines.join('\r\n'); };
  const clear = () => { for (const k in cells) delete cells[k]; store.set('sheet', cells); for (const id in inputs) inputs[id].value = ''; };
  return h('div', {},
    h('h2', {}, 'جدول حسابات'),
    h('p', {}, 'اكتب أرقاما أو معادلات مثل =B2*C2 أو =SUM(D2:D4). المعادلات المدعومة: + - * / و SUM و AVERAGE و MAX و MIN و COUNT. اضغط على الخلية لترى معادلتها.'),
    h('div', { class: 'sheet' }, grid),
    h('div', { class: 'row' }, btn('نزّل CSV (يفتح في إكسل)', () => download('جدول.csv', 'text/csv', csv()), 'primary small'), copyBtn(csv, 'انسخ'), btn('امسح الجدول', () => { if (confirm('تمسح كل الخلايا؟')) clear(); }, 'small')),
    h('p', { class: 'sub' }, 'الجدول يُحفظ على جهازك فقط. ملف CSV يفتح في إكسل وجداول جوجل وليس ملف xlsx.'));
}

/* ---------- Word ---------- */
function toolWord() {
  const st = store.get('word', { type: 'letter', to: '', from: '', date: '', body: '' }); if (!st.body && project.topic) st.body = project.topic; if (!st.from && project.name) st.from = project.name;
  const types = [{ value: 'letter', label: 'خطاب رسمي' }, { value: 'leave', label: 'طلب إجازة' }, { value: 'resign', label: 'استقالة' }, { value: 'report', label: 'تقرير قصير' }];
  const out = h('div', { class: 'paper pre' });
  const make = () => {
    const t = st.to || 'الجهة المحترمة', f = st.from || 'مقدم الطلب', d = st.date || new Date().toLocaleDateString('ar-OM-u-nu-latn');
    if (st.type === 'leave') return `التاريخ: ${d}\n\nالسيد/ ${t}\nتحية طيبة وبعد،\n\nأتقدم بطلب إجازة ${st.body || '(المدة والسبب)'}.\nأرجو التكرم بالموافقة.\n\nمع الشكر والتقدير،\n${f}`;
    if (st.type === 'resign') return `التاريخ: ${d}\n\nالسيد/ ${t}\nتحية طيبة وبعد،\n\nأتقدم باستقالتي من عملي${st.body ? ' (' + st.body + ')' : ''}، وأشكركم على الفرصة التي أتيحت لي.\n\nمع خالص التقدير،\n${f}`;
    if (st.type === 'report') return `تقرير\nالتاريخ: ${d}\nإعداد: ${f}\nإلى: ${t}\n\nالملخص:\n${st.body || '(اكتب الملخص)'}\n\nالتوصيات:\n- \n- `;
    return `التاريخ: ${d}\n\nالسيد/ ${t}\nتحية طيبة وبعد،\n\n${st.body || 'اكتب موضوع الخطاب هنا.'}\n\nوتفضلوا بقبول فائق الاحترام والتقدير،\n${f}`;
  };
  const upd = () => { out.textContent = make(); store.set('word', st); };
  const body = voiceText('الموضوع أو التفاصيل', st.body, v => { st.body = v; upd(); }, 4);
  const doc = () => '<html dir="rtl" lang="ar"><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif;font-size:14pt;line-height:1.8">' + make().replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/\n/g, '<br>') + '</body></html>';
  upd();
  return h('div', {},
    h('h2', {}, 'مستندات جاهزة'),
    chips(types, st.type, v => { st.type = v; upd(); }),
    text('إلى', st.to, v => { st.to = v; upd(); }).el,
    text('من', st.from, v => { st.from = v; upd(); }).el,
    text('التاريخ (اختياري)', st.date, v => { st.date = v; upd(); }).el,
    body.el, out,
    h('div', { class: 'row' }, btn('نزّل ملف Word', () => download('مستند.doc', 'application/msword', doc()), 'primary small'), copyBtn(make), btn('اطبع أو احفظ PDF', () => printHtml(h('div', { class: 'pre' }, make())), 'small')),
    h('p', { class: 'sub' }, 'القوالب جاهزة تتبدل بما تكتبه. الملف بصيغة doc يفتح في Word ومعظم البرامج.'));
}
function printHtml(node) {
  const root = document.getElementById('print-root'); root.replaceChildren(node);
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); root.replaceChildren(); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); setTimeout(() => window.print(), 50);
}

/* ---------- Designer: CV + poster + photo colors ---------- */
let customPal = store.get('pal', null);
const cvInit = { name: '', title: '', phone: '', email: '', summary: '', exp: '', edu: '', skills: '' };
const lines = s => (s || '').split('\n').map(x => x.trim()).filter(Boolean);
function toolCV() {
  const cv = Object.assign({}, cvInit, store.get('cv', {})); if (!cv.name && project.name) cv.name = project.name;
  const prev = h('div', { class: 'paper' });
  const sec = (title, s) => s && lines(s).length ? [h('h4', {}, title), h('ul', {}, lines(s).map(x => h('li', {}, x)))] : [];
  const build = () => h('div', {}, h('h3', {}, cv.name || 'اسمك هنا'), cv.title && h('p', { class: 'sub' }, cv.title), (cv.phone || cv.email) && h('p', { class: 'sub', dir: 'auto' }, [cv.phone, cv.email].filter(Boolean).join(' | ')),
    cv.summary && [h('h4', {}, 'نبذة'), h('p', {}, cv.summary)], sec('الخبرات', cv.exp), sec('الدراسة', cv.edu), sec('المهارات', cv.skills));
  const upd = () => { prev.replaceChildren(build()); store.set('cv', cv); };
  const f = (label, k, rows) => text(label, cv[k], v => { cv[k] = v; upd(); }, rows).el;
  upd();
  const plain = () => [cv.name, cv.title, [cv.phone, cv.email].filter(Boolean).join(' | '), cv.summary && '\nنبذة\n' + cv.summary, cv.exp && '\nالخبرات\n' + lines(cv.exp).map(x => '- ' + x).join('\n'), cv.edu && '\nالدراسة\n' + lines(cv.edu).map(x => '- ' + x).join('\n'), cv.skills && '\nالمهارات\n' + lines(cv.skills).map(x => '- ' + x).join('\n')].filter(Boolean).join('\n');
  return h('div', {}, h('h2', {}, 'السيرة الذاتية'),
    h('p', {}, 'الخبرات والدراسة والمهارات: كل سطر عنصر. الاحتفاظ بالبيانات على جهازك فقط.'),
    f('الاسم', 'name'), f('المسمى الوظيفي', 'title'), f('الجوال', 'phone'), f('البريد', 'email'), f('نبذة', 'summary', 3), f('الخبرات', 'exp', 4), f('الدراسة', 'edu', 3), f('المهارات', 'skills', 3),
    prev,
    h('div', { class: 'row' }, btn('اطبع أو احفظ PDF', () => printHtml(build()), 'primary small'), copyBtn(plain, 'انسخ النص'), btn('امسح البيانات', () => { if (confirm('تمسح بيانات السيرة؟')) { Object.assign(cv, cvInit); store.set('cv', cv); show('design'); } }, 'small')),
    h('p', { class: 'sub' }, 'زر الطباعة يفتح نافذة الطباعة، اختر "حفظ كـ PDF".'));
}
const PALS = [{ v: 'teal', l: 'أخضر', bg: '#1f6f5c', fg: '#ffffff' }, { v: 'navy', l: 'كحلي', bg: '#16264a', fg: '#ffffff' }, { v: 'sand', l: 'رملي', bg: '#f1e3cf', fg: '#3b2f20' }, { v: 'red', l: 'أحمر', bg: '#b3262e', fg: '#ffffff' }, { v: 'dark', l: 'أسود', bg: '#1b1b1d', fg: '#f5f5f5' }];
function toolPoster() {
  const st = { title: project.topic || 'عنوان التصميم', sub: 'سطر فرعي يوضح الفكرة', pal: customPal ? 'photo' : 'teal', shape: 'post' };
  const SH = { post: [1080, 1080], story: [1080, 1920], card: [1600, 900] };
  const cv = h('canvas', { class: 'poster' });
  const pals = () => customPal ? [...PALS, { v: 'photo', l: 'من الصورة', bg: customPal.bg, fg: customPal.fg }] : PALS;
  const wrap = (ctx, t, w) => { const words = t.split(/\s+/), ls = []; let l = ''; for (const wd of words) { const n = l ? l + ' ' + wd : wd; if (ctx.measureText(n).width > w && l) { ls.push(l); l = wd; } else l = n; } if (l) ls.push(l); return ls; };
  const draw = () => {
    const [W, H] = SH[st.shape]; cv.width = W; cv.height = H; const ctx = cv.getContext('2d'); const p = pals().find(x => x.v === st.pal) || PALS[0];
    ctx.fillStyle = p.bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = p.fg; ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ts = Math.round(W * 0.085); ctx.font = `bold ${ts}px sans-serif`; const tl = wrap(ctx, st.title, W * 0.8);
    const ss = Math.round(W * 0.042); const th = tl.length * ts * 1.3; const total = th + 60 + ss * 1.5; let y = (H - total) / 2 + ts * 0.65;
    tl.forEach(l => { ctx.fillText(l, W / 2, y); y += ts * 1.3; });
    ctx.fillRect(W / 2 - 60, y - ts * 0.3 + 10, 120, 8); y += 60;
    ctx.globalAlpha = .9; ctx.font = `${ss}px sans-serif`; wrap(ctx, st.sub, W * 0.8).forEach(l => { ctx.fillText(l, W / 2, y); y += ss * 1.5; }); ctx.globalAlpha = 1;
  };
  const palRow = h('div'); const drawPals = () => palRow.replaceChildren(chips(pals().map(x => ({ value: x.v, label: x.l })), st.pal, v => { st.pal = v; draw(); }));
  drawPals(); draw();
  return h('div', {}, h('h2', {}, 'مصمم البوستات'),
    text('العنوان', st.title, v => { st.title = v; draw(); }).el, text('السطر الفرعي', st.sub, v => { st.sub = v; draw(); }).el,
    h('p', { class: 'sub' }, 'اللون'), palRow, h('p', { class: 'sub' }, 'الشكل'),
    chips([{ value: 'post', label: 'بوست مربع' }, { value: 'story', label: 'ستوري' }, { value: 'card', label: 'بطاقة' }], 'post', v => { st.shape = v; draw(); }),
    cv, h('div', { class: 'row' }, btn('نزّل الصورة PNG', () => cv.toBlob(b => download('تصميم.png', 'image/png', b), 'image/png'), 'primary small')),
    h('p', { class: 'sub' }, 'تصميم بسيط: خلفية بلون وكتابة. ليس برنامج رسم، ولا يعيد رسم صور.'));
}
function analyze(img) {
  const W = 48, H = Math.max(1, Math.round(48 * img.height / img.width)); const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data; const bk = new Map(); let lum = 0, n = 0, sat = 0;
  for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; lum += .299 * r + .587 * g + .114 * b; n++; sat += Math.max(r, g, b) - Math.min(r, g, b); const k = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5); const e = bk.get(k) || { n: 0, r: 0, g: 0, b: 0 }; e.n++; e.r += r; e.g += g; e.b += b; bk.set(k, e); }
  const sorted = [...bk.values()].sort((a, b) => b.n - a.n).map(e => [e.r / e.n, e.g / e.n, e.b / e.n]); const picked = [];
  for (const c of sorted) { if (picked.every(p => Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) + Math.abs(p[2] - c[2]) > 90)) picked.push(c); if (picked.length === 5) break; }
  const hx = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const colors = picked.map(hx); const main = picked[0];
  return { colors, bg: colors[0], fg: (.299 * main[0] + .587 * main[1] + .114 * main[2]) > 150 ? '#1f1f1f' : '#ffffff', brightness: lum / n, sat: sat / n };
}
function toolPhoto() {
  const out = h('div'); const file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'hidden' });
  file.addEventListener('change', () => {
    const f = file.files[0]; if (!f) return; const url = URL.createObjectURL(f); const img = new Image();
    img.onerror = () => out.replaceChildren(note('تعذر فتح الصورة', 'جرب صورة ثانية.'));
    img.onload = () => { const a = analyze(img); customPal = { bg: a.bg, fg: a.fg }; store.set('pal', customPal);
      const mood = `${a.brightness > 150 ? 'فاتح' : a.brightness < 90 ? 'غامق' : 'متوسط الإضاءة'}، ${a.sat > 70 ? 'ألوان قوية' : 'ألوان هادئة'}`;
      out.replaceChildren(h('img', { class: 'shot', src: url, alt: 'صورتك' }), facts([['الطابع', mood], ['اللون الأساسي', a.bg]]), h('div', { class: 'swatches' }, a.colors.map(c => h('span', { style: 'background:' + c }, c))), h('div', { class: 'row' }, copyBtn(() => a.colors.join(' '), 'انسخ الألوان')), note('تم', 'طُبّقت الألوان كخيار "من الصورة" في مصمم البوستات (افتح قسم التصميم من جديد).')); };
    img.src = url;
  });
  return h('div', {}, h('h2', {}, 'صوّر وخذ الألوان'), h('p', {}, 'صوّر تصميما أعجبك وتطلع ألوانه الأساسية وطابعه (فاتح أو غامق). الصورة تبقى على جهازك ولا تُرفع.'), file, btn('📷 صوّر أو اختر صورة', () => file.click(), 'primary'), out,
    note('كم قريب من الشبه؟', 'الأداة تستخرج الألوان والطابع فقط. لا تفهم شكل التصميم ولا تعيد رسمه.'));
}

/* ---------- Social ---------- */
function toolSocial() {
  const st = { topic: project.topic || '', tone: 'fun', tags: '' }; const out = h('div');
  const caps = t => ({ fun: [`${t} 😄 وش رأيكم؟ اكتبوا لي بالتعليقات!`, `جديد اليوم: ${t}. جربوه وقولوا لي.`, `${t}... تتوقعون وش صار؟ 👀`], motiv: [`${t}. كل خطوة تقربك من هدفك، ابدأ الحين 💪`, `لا تنتظر الوقت المثالي. ${t}، وابدأ اليوم.`, `${t}. قليل كل يوم أفضل من كثير مرة وحدة.`], pro: [`يسعدنا أن نقدم لكم: ${t}. للمزيد تابعونا.`, `${t}. نشارككم اليوم هذه الفكرة، وننتظر آراءكم.`, `${t}. تعرفوا على التفاصيل في المنشور.`] }[st.tone]);
  const upd = () => { const hs = st.tags.split(/[\s,،]+/).filter(Boolean).map(x => x.startsWith('#') ? x : '#' + x).join(' '); out.replaceChildren(...caps(st.topic || 'موضوع البوست').map(c => { const full = hs ? c + '\n' + hs : c; return h('div', { class: 'paper pre' }, full, h('div', { class: 'row' }, copyBtn(() => full))); })); };
  upd();
  return h('div', {}, h('h2', {}, 'مولد الكابشنات'), voiceText('موضوع البوست', st.topic, v => { st.topic = v; upd(); }, 2).el, chips([{ value: 'fun', label: 'مرح' }, { value: 'motiv', label: 'تحفيزي' }, { value: 'pro', label: 'رسمي' }], 'fun', v => { st.tone = v; upd(); }), text('هاشتاقات (افصلها بمسافة)', '', v => { st.tags = v; upd(); }).el, out,
    h('p', { class: 'sub' }, 'هذه قوالب جاهزة يتبدل فيها الموضوع، وليست كتابة بالذكاء الاصطناعي.'));
}

/* ---------- Coach ---------- */
function toolCoach() {
  const st = { dist: ['5', '10', '21', '42'].includes(project.dist) ? project.dist : '10', level: 'beg' }; const out = h('div');
  const upd = () => {
    const T = +st.dist, weeks = T === 5 ? 8 : T === 10 ? 10 : T === 21 ? 12 : 16;
    const start = st.level === 'beg' ? Math.max(2, Math.round(T * .35)) : st.level === 'mid' ? Math.max(3, Math.round(T * .5)) : Math.max(4, Math.round(T * .6));
    const days = st.level === 'beg' ? 3 : st.level === 'mid' ? 4 : 5;
    const rows = []; for (let w = 1; w <= weeks; w++) { let long = start + (T * .95 - start) * (Math.min(w, weeks - 2) / (weeks - 2)); if (w % 4 === 0 && w < weeks - 1) long *= .8; if (w === weeks - 1) long = T * .6; if (w === weeks) long = T * .4; long = Math.round(long * 2) / 2; const easy = Math.max(2, Math.round(long * .5)); rows.push(`الأسبوع ${w}: ${days - 1} أيام جري خفيف (${easy} كم) + جري طويل ${long} كم${w === weeks ? ' - أسبوع السباق، والسباق في آخره' : w === weeks - 1 ? ' - تخفيف' : w % 4 === 0 ? ' - أسبوع راحة' : ''}`); }
    const t = rows.join('\n'); out.replaceChildren(facts([['المدة', weeks + ' أسبوعا'], ['أيام الجري', days + ' في الأسبوع'], ['الجري الطويل', `من ${start} إلى ${Math.round(T * .95)} كم`]]), h('div', { class: 'paper pre' }, t), h('div', { class: 'row' }, copyBtn(() => t, 'انسخ الخطة'), btn('نزّل نصا', () => download('خطة-جري.txt', 'text/plain', t), 'small')));
  };
  upd();
  return h('div', {}, h('h2', {}, 'مولد خطة التدريب'), h('p', { class: 'sub' }, 'المسافة (كم)'), chips(['5', '10', '21', '42'].map(x => ({ value: x, label: x })), st.dist, v => { st.dist = v; upd(); }), h('p', { class: 'sub' }, 'المستوى'), chips([{ value: 'beg', label: 'مبتدئ' }, { value: 'mid', label: 'متوسط' }, { value: 'adv', label: 'متقدم' }], 'beg', v => { st.level = v; upd(); }), out,
    note('تنبيه', 'خطة عامة بسيطة وليست طبية ولا مصممة لحالتك. إذا عندك إصابة أو مرض أو ألم، استشر طبيبا، وخفف الحمل إذا شعرت بتعب غير طبيعي.'));
}

/* ---------- Writer ---------- */
function toolWriter() {
  const st = { k: 'req', to: '', me: project.name || '', b: project.topic || '' }; const out = h('div', { class: 'paper pre' });
  const M = { req: (t, m, b) => `السلام عليكم ${t || 'المحترم'}،\n\nأتواصل معكم بخصوص: ${b || 'الموضوع'}.\nأرجو التكرم بإفادتي في أقرب فرصة.\n\nشاكرا لكم،\n${m}`, thx: (t, m, b) => `السلام عليكم ${t || ''}،\n\nأشكرك جزيل الشكر على ${b || 'مساعدتك'}، وأقدر وقتك وجهدك.\n\nمع خالص التقدير،\n${m}`, fu: (t, m, b) => `السلام عليكم ${t || ''}،\n\nأتابع معكم بخصوص: ${b || 'الموضوع السابق'}. هل من مستجدات؟\n\nمع الشكر،\n${m}`, en: (t, m, b) => `Dear ${t || 'Sir or Madam'},\n\nI am writing regarding: ${b || '(topic)'}.\nI would appreciate your reply at your earliest convenience.\n\nBest regards,\n${m}` };
  const make = () => M[st.k](st.to, st.me, st.b); const upd = () => { out.textContent = make(); }; upd();
  return h('div', {}, h('h2', {}, 'نماذج الرسائل'), chips([{ value: 'req', label: 'طلب' }, { value: 'thx', label: 'شكر' }, { value: 'fu', label: 'متابعة' }, { value: 'en', label: 'إنجليزي (قالب)' }], 'req', v => { st.k = v; upd(); }),
    text('إلى', '', v => { st.to = v; upd(); }).el, text('اسمك', st.me, v => { st.me = v; upd(); }).el, voiceText('الموضوع', st.b, v => { st.b = v; upd(); }, 2).el, out, h('div', { class: 'row' }, copyBtn(make, 'انسخ الرسالة')),
    h('p', { class: 'sub' }, 'قوالب جاهزة فقط. التطبيق لا يترجم ولا يكتب بالذكاء الاصطناعي.'));
}

/* ---------- Accountant ---------- */
function toolAcc() {
  const st = { income: '', rows: store.get('budget', [{ n: 'إيجار', v: '' }, { n: 'طعام', v: '' }, { n: 'مواصلات', v: '' }, { n: 'فواتير', v: '' }]) }; st.income = store.get('income', '') || project.income || '';
  const res = h('div'); const list = h('div');
  const upd = () => { store.set('budget', st.rows); store.set('income', st.income); const inc = num(st.income), sp = st.rows.reduce((a, r) => a + num(r.v), 0), left = inc - sp; res.replaceChildren(facts([['المصروفات', String(Math.round(sp * 100) / 100)], ['المتبقي', String(Math.round(left * 100) / 100)], ['نسبة المتبقي', inc > 0 ? Math.round(left / inc * 100) + '٪' : 'أدخل الدخل']]), inc > 0 ? h('p', {}, `قاعدة شائعة: 50٪ للأساسيات و30٪ للرغبات و20٪ للادخار. المبلغ المقترح للادخار: ${Math.round(inc * .2 * 100) / 100}`) : null, inc > 0 && left < 0 ? note('تنبيه', 'مصروفاتك أكبر من دخلك.') : null); };
  const draw = () => list.replaceChildren(...st.rows.map((r, i) => h('div', { class: 'two' }, text('البند', r.n, v => { r.n = v; upd(); }).el, text('المبلغ', r.v, v => { r.v = v; upd(); }).el)));
  draw(); upd();
  const csv = () => ['الدخل,' + num(st.income), ...st.rows.map(r => `"${r.n.replace(/"/g, '""')}",${num(r.v)}`)].join('\r\n');
  return h('div', {}, h('h2', {}, 'حاسبة الميزانية'), text('الدخل الشهري', st.income, v => { st.income = v; upd(); }).el, list, h('div', { class: 'row' }, btn('أضف بندا', () => { st.rows.push({ n: '', v: '' }); draw(); }, 'small')), res, h('div', { class: 'row' }, btn('نزّل CSV', () => download('ميزانية.csv', 'text/csv', csv()), 'small primary')),
    h('p', { class: 'sub' }, 'الأرقام تُحفظ على جهازك فقط. هذه حاسبة بسيطة وليست استشارة مالية.'));
}

/* ---------- Travel ---------- */
const PACK = ['جواز السفر أو الهوية', 'التذاكر والحجوزات', 'شاحن الجوال وبطارية متنقلة', 'أدوية شخصية', 'ملابس حسب الطقس', 'محول كهرباء إذا لزم', 'نسخة من الحجوزات (صورة)', 'محفظة وبطاقات وبعض النقد'];
function toolTravel() {
  const st = { days: project.days || '5', ppl: '1', fl: '', ht: '', dl: '' }; const res = h('div');
  const upd = () => { const D = num(st.days), P = Math.max(1, num(st.ppl)), total = num(st.fl) * P + num(st.ht) * Math.max(0, D - 1) + num(st.dl) * D * P; res.replaceChildren(facts([['الإجمالي', String(Math.round(total))], ['للشخص', String(Math.round(total / P))], ['ليالي الفندق', String(Math.max(0, D - 1))]]), h('p', { class: 'sub' }, 'الحساب تقديري ويفترض غرفة واحدة، وعدد الليالي هو الأيام ناقص واحد.')); };
  upd(); const done = store.get('pack', []);
  const list = h('div'); const drawList = () => list.replaceChildren(...PACK.map(x => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: done.includes(x) ? true : false, onchange: e => { const i = done.indexOf(x); if (e.target.checked && i < 0) done.push(x); if (!e.target.checked && i >= 0) done.splice(i, 1); store.set('pack', done); drawList(); } }), h('span', { class: done.includes(x) ? 'done' : '' }, x))));
  drawList();
  return h('div', {}, h('h2', {}, 'ميزانية السفر وقائمة التجهيز'), text('عدد الأيام', st.days, v => { st.days = v; upd(); }).el, text('عدد المسافرين', '1', v => { st.ppl = v; upd(); }).el, text('سعر التذكرة للشخص', '', v => { st.fl = v; upd(); }).el, text('سعر الفندق لليلة (للغرفة)', '', v => { st.ht = v; upd(); }).el, text('مصروف يومي للشخص', '', v => { st.dl = v; upd(); }).el, res, h('h2', {}, 'قائمة التجهيز'), list,
    h('p', { class: 'sub' }, 'لا يبحث التطبيق عن رحلات ولا يحجز.'));
}

/* ---------- Career ---------- */
const QS = { gen: ['حدثني عن نفسك.', 'لماذا تريد هذه الوظيفة؟', 'ما نقاط قوتك وضعفك؟', 'حدثني عن موقف صعب وكيف تعاملت معه.', 'أين ترى نفسك بعد خمس سنوات؟', 'ما توقعاتك للراتب؟', 'هل لديك أسئلة لنا؟'], tech: ['اشرح مشروعا تفتخر به وما دورك فيه.', 'كيف تتعلم أداة جديدة بسرعة؟', 'كيف تتعامل مع خطأ وجدته في عملك بعد التسليم؟', 'كيف تقدّر وقت إنجاز مهمة؟'], sales: ['كيف تتعامل مع عميل غاضب؟', 'كيف أقنعت عميلا متردد؟', 'كيف تحقق هدفا شهريا؟'] };
const CVCHK = ['اسمك وبيانات التواصل واضحة وصحيحة', 'نبذة قصيرة (سطرين إلى ثلاثة)', 'الخبرات من الأحدث للأقدم، ومع كل واحدة إنجاز بالأرقام', 'المهارات المطلوبة في الوظيفة موجودة', 'صفحة واحدة أو صفحتان', 'لا أخطاء إملائية', 'بدون صورة شخصية إلا إذا طُلبت'];
function toolCareer() {
  const st = { k: 'gen', i: 0 }; const q = h('div', { class: 'paper' });
  const upd = () => { const l = QS[st.k]; q.replaceChildren(h('h4', {}, `سؤال ${st.i % l.length + 1} من ${l.length}`), h('p', {}, l[st.i % l.length])); }; upd();
  const done = store.get('cvchk', []); const list = h('div'); const dl = () => list.replaceChildren(...CVCHK.map(x => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: done.includes(x) ? true : false, onchange: e => { const i = done.indexOf(x); if (e.target.checked && i < 0) done.push(x); if (!e.target.checked && i >= 0) done.splice(i, 1); store.set('cvchk', done); dl(); } }), h('span', { class: done.includes(x) ? 'done' : '' }, x)))); dl();
  return h('div', {}, h('h2', {}, 'تدرب على المقابلة'), chips([{ value: 'gen', label: 'عامة' }, { value: 'tech', label: 'تقنية' }, { value: 'sales', label: 'مبيعات' }], 'gen', v => { st.k = v; st.i = 0; upd(); }), q, h('div', { class: 'row' }, btn('السؤال التالي', () => { st.i++; upd(); }, 'primary')), h('p', {}, 'نصيحة: أجب بطريقة STAR: الموقف، المهمة، ما فعلته، النتيجة.'), h('h2', {}, 'قائمة مراجعة السيرة'), list,
    h('p', { class: 'sub' }, 'أسئلة وقوائم عامة جاهزة، وليست تقييما لسيرتك.'));
}

/* ---------- Tech ---------- */
const KB = [{ k: 'pc', t: 'الكمبيوتر بطيء', s: ['أعد التشغيل، ثم افتح مدير المهام وشوف أي برنامج ياكل المعالج أو الذاكرة.', 'احذف البرامج التي لا تستعملها وافرغ مساحة القرص (اترك 15 بالمئة على الأقل).', 'افحص الفيروسات ببرنامج الحماية الموجود.', 'إذا القرص قديم (HDD) فتبديله بـ SSD يفرق كثيرا.'] },
  { k: 'pc', t: 'الكمبيوتر لا يشتغل', s: ['تأكد من الشاحن والكيبل والمقبس، وجرب مقبسا ثانيا.', 'افصل كل الأجهزة الخارجية وجرب التشغيل.', 'في اللابتوب: اضغط زر التشغيل 15 ثانية مع فصل الشاحن، ثم أعد التوصيل.', 'إذا في أصوات صفير أو شاشة سوداء، اذكرها للفني.'] },
  { k: 'pc', t: 'ما في إنترنت', s: ['أعد تشغيل الراوتر 30 ثانية وانتظر دقيقتين.', 'جرب جهازا ثانيا على نفس الشبكة لتعرف هل المشكلة في الجهاز أو الشبكة.', 'انسَ الشبكة في الجهاز وأعد الاتصال.', 'إذا كل الأجهزة ما تتصل، اتصل بمزود الخدمة.'] },
  { k: 'car', t: 'السيارة لا تدور', s: ['إذا الأضواء ضعيفة أو تسمع طقطقة: البطارية على الأغلب ضعيفة. جرب توصيل كيبلات من سيارة ثانية.', 'إذا الأضواء قوية والمحرك لا يدور: قد يكون المارش. جرب وضع Park أو Neutral.', 'تأكد أن في بنزين.', 'إذا ما اشتغلت، لا تكرر المحاولة كثيرا واطلب سطحة.'] },
  { k: 'car', t: 'لمبة فحص المحرك', s: ['لمبة ثابتة: السيارة تتحمل، افحصها قريبا بجهاز OBD (الورشة أو جهاز رخيص).', 'لمبة تومض: لا تكمل القيادة بسرعة، اقصد ورشة بأسرع وقت.', 'تأكد أن غطاء خزان البنزين مقفل جيدا.'] },
  { k: 'car', t: 'حرارة المحرك مرتفعة', s: ['أوقف السيارة في مكان آمن وأطفئ المحرك.', 'لا تفتح غطاء الردياتير وهو ساخن أبدا.', 'انتظر حتى يبرد وافحص مستوى ماء الردياتير.', 'إذا يتكرر، افحص المروحة وتسرب الماء في الورشة.'] },
  { k: 'car', t: 'صوت في الفرامل', s: ['صرير خفيف: غالبا تلبس في الفحمات.', 'صوت حديد على حديد أو اهتزاز في الدواسة: لا تؤجل، افحص الفرامل فورا.', 'إذا لمبة الفرامل مضاءة أوقف القيادة وافحص مستوى الزيت.'] }];
function toolTech() {
  const out = h('div', { class: 'paper' }); const show1 = i => { const it = KB[i]; out.replaceChildren(h('h4', {}, it.t), h('ol', {}, it.s.map(x => h('li', {}, x)))); }; show1(0);
  return h('div', {}, h('h2', {}, 'قائمة فحص أولية'), h('p', {}, 'اختر العطل لتظهر خطوات الفحص الأولى. قائمة عامة جاهزة، وليست تشخيصا لحالتك بالضبط.'), chips(KB.map((x, i) => ({ value: i, label: (x.k === 'car' ? 'سيارة: ' : 'كمبيوتر: ') + x.t })), 0, show1), out,
    note('سلامة', 'في السيارات لا تعمل تحت سيارة مرفوعة بجاك فقط، ولا تلمس أسلاك الكهرباء. إذا الحالة خطرة اطلب مختصا. التطبيق لا يقرأ الصور ولا يشخص الأعطال.'));
}

/* ---------- Admin (device notes) ---------- */
function toolAdmin() {
  const items = store.get('tasks', []); const list = h('div');
  const draw = () => { store.set('tasks', items); list.replaceChildren(...items.map((t, i) => h('div', { class: 'check' }, h('input', { type: 'checkbox', checked: t.d ? true : false, onchange: e => { t.d = e.target.checked; draw(); } }), h('span', { class: t.d ? 'done' : '', style: 'flex:1' }, t.t), btn('حذف', () => { items.splice(i, 1); draw(); }, 'small')))); if (!items.length) list.replaceChildren(h('p', { class: 'sub' }, 'لا توجد مهام.')); };
  draw(); const t = voiceText('مهمة جديدة', '', () => {}, 2);
  return h('div', {}, h('h2', {}, 'الإدارة: قائمة مهامك'), t.el, h('div', { class: 'row' }, btn('أضف المهمة', () => { const v = t.input.value.trim(); if (v) { items.push({ t: v, d: false }); t.input.value = ''; draw(); } }, 'primary')), list, facts([['المهام المتبقية', String(items.filter(x => !x.d).length)], ['المنجزة', String(items.filter(x => x.d).length)]]),
    h('p', { class: 'sub' }, 'المهام تُحفظ على جهازك فقط، ولا تُرسل لأحد.'));
}

/* ---------- Meeting minutes (منيرة) ---------- */
function toolMeet() {
  const st = store.get('meet', { title: project.topic || '', date: '', who: '', agenda: '', notes: '' });
  const out = h('div', { class: 'paper pre' });
  const make = () => {
    const d = st.date || new Date().toLocaleDateString('ar-OM-u-nu-latn');
    return 'محضر اجتماع: ' + (st.title || '(عنوان الاجتماع)') + '\nالتاريخ: ' + d + '\nالحضور: ' + (st.who || '(أسماء الحضور)') + '\n\nجدول الأعمال:\n' + (lines(st.agenda).length ? lines(st.agenda).map((x, i) => (i + 1) + '. ' + x).join('\n') : '(بنود الاجتماع، سطر لكل بند)') + '\n\nالقرارات والملاحظات:\n' + (st.notes || '(تكتب أثناء الاجتماع)');
  };
  const doc = () => '<html dir="rtl" lang="ar"><head><meta charset="utf-8"></head><body style="font-family:Arial,sans-serif;font-size:14pt;line-height:1.8">' + make().replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/\n/g, '<br>') + '</body></html>';
  const upd = () => { out.textContent = make(); store.set('meet', st); };
  upd();
  return h('div', {}, h('h2', {}, 'محضر وجدول اجتماع'),
    text('عنوان الاجتماع', st.title, v => { st.title = v; upd(); }).el,
    text('التاريخ (اختياري)', st.date, v => { st.date = v; upd(); }).el,
    text('الحضور', st.who, v => { st.who = v; upd(); }).el,
    text('جدول الأعمال (سطر لكل بند)', st.agenda, v => { st.agenda = v; upd(); }, 3).el,
    text('القرارات والملاحظات', st.notes, v => { st.notes = v; upd(); }, 3).el,
    out,
    h('div', { class: 'row' }, btn('نزّل ملف Word', () => download('محضر-اجتماع.doc', 'application/msword', doc()), 'primary small'), copyBtn(make), btn('اطبع أو احفظ PDF', () => printHtml(h('div', { class: 'pre' }, make())), 'small')),
    h('p', { class: 'sub' }, 'قالب جاهز يتبدل بما تكتبه، ويُحفظ على جهازك.'));
}

/* ---------- Focus timer (يوسف) ---------- */
function toolFocus() {
  const modes = [{ value: 25, label: 'تركيز ٢٥ دقيقة' }, { value: 5, label: 'راحة ٥ دقائق' }, { value: 15, label: 'راحة طويلة ١٥ دقيقة' }];
  let mins = 25, secs = 25 * 60, iv = null, done = 0, ac = null;
  const disp = h('div', { class: 'focusdisp' }, '25:00');
  const state = h('p', { class: 'sub', style: 'text-align:center' }, 'جاهز');
  const fmt = x => String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
  const beep = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(); const g = ac.createGain(); o.connect(g); g.connect(ac.destination); o.frequency.value = 880; g.gain.value = 0.08; o.start(); setTimeout(() => { o.frequency.value = 660; }, 180); setTimeout(() => o.stop(), 400); } catch (e) {} };
  const setMode = m => { mins = m; secs = m * 60; disp.textContent = fmt(secs); state.textContent = m === 25 ? 'جلسة تركيز' : 'راحة'; };
  const tick = () => {
    if (!document.body.contains(disp)) { clearInterval(iv); iv = null; return; }
    if (secs > 0) { secs--; disp.textContent = fmt(secs); return; }
    clearInterval(iv); iv = null; beep();
    if (mins === 25) { done++; state.textContent = 'انتهت الجلسة! خذ راحة (' + done + ' جلسة اليوم)'; setMode(5); } else { state.textContent = 'انتهت الراحة، ارجع للتركيز'; setMode(25); }
  };
  const startB = btn('ابدأ', () => { if (!iv) { iv = setInterval(tick, 1000); state.textContent = mins === 25 ? 'تركيز شغال' : 'راحة شغالة'; } }, 'primary');
  return h('div', {}, h('h2', {}, 'مؤقت التركيز'),
    chips(modes, 25, v => { clearInterval(iv); iv = null; setMode(v); }),
    disp, state,
    h('div', { class: 'row' }, startB, btn('إيقاف مؤقت', () => { clearInterval(iv); iv = null; state.textContent = 'متوقف مؤقتا'; }, 'small'), btn('صفّر', () => { clearInterval(iv); iv = null; setMode(mins); state.textContent = 'جاهز'; }, 'small')),
    h('p', { class: 'sub' }, '٢٥ دقيقة شغل ثم ٥ راحة. المؤقت يشتغل ما دامت الصفحة مفتوحة، ويصفر إذا طلعت من مكتب يوسف.'));
}

/* ---------- Sanad office (مكتب سند) ---------- */
const SANAD = {
  sid: { title: 'الهوية والبلاغات', intro: 'خدمات شرطة عمان السلطانية المتاحة في بوابة مراكز سند.', items: [
    { n: 'بطاقة شخصية للعمانيين', w: 'تقديم طلب إصدار أو تجديد البطاقة الشخصية للمواطن إلكترونيا.', q: 'البطاقة القديمة أو بيانات الهوية، صورة شخصية حديثة، رقم هاتف لمتابعة المعاملة. أي إجراء يخص البصمة أو التحقق الشخصي يحتاج حضورك لدى الشرطة.' },
    { n: 'بطاقة المقيم', w: 'تقديم طلب إصدار أو تجديد بطاقة المقيم.', q: 'جواز السفر ونسخة من البطاقة الحالية، وبيانات الكفيل أو جهة العمل، ورقم هاتف. التحقق الشخصي والبصمة لدى الشرطة إن طُلبت.' },
    { n: 'إعلان فقدان جواز سفر', w: 'استمارة إعلان عن فقدان جواز سفر.', q: 'بيانات صاحب الجواز ورقمه إن وُجد، وتاريخ ومكان الفقدان، وإثبات الهوية.' },
    { n: 'إعلان فقدان سند ملكية', w: 'استمارة إعلان عن فقدان سند ملكية.', q: 'بيانات المالك وبيانات الأرض أو العقار، وتاريخ الفقدان، وإثبات الهوية.' },
    { n: 'الإعلان القضائي', w: 'استمارة الإعلان القضائي المدرجة في البوابة.', q: 'نص الإعلان وبيانات صاحب الطلب. اسأل المركز عن تفاصيل خدمات القضاء لأنها تتوسع حاليا.' },
  ] },
  smun: { title: 'البلدية والمرافق', intro: 'خدمات بلدية مسقط وشركات المياه والكهرباء. تصاريح البناء غير متاحة عبر سند وتُقدَّم للبلدية مباشرة.', items: [
    { n: 'توثيق عقد إيجار', w: 'توثيق عقود الإيجار لدى بلدية مسقط.', q: 'عقد الإيجار، هوية المؤجر والمستأجر، وبيانات العقار. سجّل رقم هاتفك لمتابعة المعاملة.' },
    { n: 'تراخيص بلدية وتصاريح مواقف', w: 'التراخيص البلدية وتصاريح المواقف.', q: 'بيانات المنشأة أو المركبة والهوية. ترخيص اللافتة التجارية يأتي بعد ترخيص النشاط في منصة استثمر بسهولة.' },
    { n: 'دفع مخالفات المرور والمواقف', w: 'الاستعلام عن مخالفات المرور والمواقف ودفعها أو تجديدها.', q: 'رقم المركبة أو رقم المخالفة، والرسم الحكومي الذي تحدده الجهة.' },
    { n: 'مظلات المواقف وحفر الطرق', w: 'تصاريح مظلات مواقف السيارات وتصاريح حفر الطرق لخطوط الخدمات.', q: 'بيانات الموقع والمنفذ والمخطط عند الحاجة.' },
    { n: 'خدمات المياه والصرف الصحي', w: 'توصيل الصرف الصحي، توصيل المياه المعالجة، نقل التوصيل، وشهادة عدم ممانعة (حيا).', q: 'بيانات المالك أو المستأجر ورقم العقار والموقع وهوية صاحب الطلب.' },
    { n: 'خدمات شركة مسقط للكهرباء', w: 'تسجيل أو تحديث بيانات العميل، توصيل أولي، نقل عداد، فحص العداد، تغيير التعرفة، قطع أو إعادة الخدمة، وبلاغات الفوترة.', q: 'رقم الحساب أو العداد وهوية صاحب الحساب وبيانات العقار.' },
    { n: 'خدمات كهرباء مزون', w: 'طلب توصيل الخدمة (جديدة أو مبدئي)، تغيير التعرفة، وفصل أو إعادة الخدمة.', q: 'رقم الحساب أو بيانات العقار والهوية.' },
  ] },
  stax: { title: 'الضرائب والتجارة والعمل', intro: 'خدمات جهاز الضرائب ووزارة التجارة ووزارة العمل عبر مراكز سند.', items: [
    { n: 'إقرارات ضريبة الدخل', w: 'تقديم إقرار ضريبة الدخل للشركات والمنشآت.', q: 'رقم التسجيل الضريبي، القوائم المالية أو بيانات الدخل والمصاريف للفترة.' },
    { n: 'إقرارات القيمة المضافة', w: 'تقديم إقرار ضريبة القيمة المضافة الدوري.', q: 'رقم التسجيل الضريبي، فواتير المبيعات والمشتريات للفترة.' },
    { n: 'التسجيل الضريبي', w: 'تسجيل منشأة لدى جهاز الضرائب.', q: 'بيانات المنشأة والسجل التجاري وهوية المفوض.' },
    { n: 'السجل التجاري والمعاملات المرتبطة به', w: 'خدمات السجل التجاري لدى وزارة التجارة والصناعة وترويج الاستثمار.', q: 'بيانات المنشأة وهوية المالك أو المفوض. اسأل المركز عن المعاملة المحددة.' },
    { n: 'استقدام عمالة منزلية', w: 'تقديم طلبات استقدام العمالة المنزلية. منذ 13 يونيو 2018 صار هذا المسار عبر سند فقط.', q: 'هوية صاحب الطلب (المواطن) وبيانات الأسرة والعمل المطلوب. الشروط والرسوم تحددها وزارة العمل.' },
  ] },
  sfin: { title: 'المستهلك والمالية والتأمين', intro: 'خدمات هيئة حماية المستهلك ووزارة المالية وخدمات التأمين والائتمان المدرجة في البوابة.', items: [
    { n: 'شكاوى المستهلك وبلاغات الغش التجاري', w: 'استقبال الشكاوى عن سلع وخدمات لا تطابق المواصفات، وبلاغات الغش التجاري وشكاوى التجارة الإلكترونية (هيئة حماية المستهلك).', q: 'وصف الشكوى، اسم البائع أو المنشأة، فاتورة الشراء أو إثبات الدفع إن وجد، وصور أو رسائل مؤيدة.' },
    { n: 'نظام رقم المستفيد', w: 'خدمات نظام رقم المستفيد في وزارة المالية، تقديمها وتتبعها عبر مكاتب سند.', q: 'بيانات المستفيد والهوية. التفاصيل تحددها وزارة المالية.' },
    { n: 'تأمين ظفار: السيارات والسفر', w: 'تأمين السيارات وتأمين السفر.', q: 'بيانات المركبة أو الرحلة وهوية المؤمَّن عليه.' },
    { n: 'تأمين ظفار: الصحي والحياة', w: 'تأمين طبي فردي، تأمين صحي بأسعار معقولة، تأمين الحياة ضد الحوادث الشخصية، وتأمين الحياة المؤقت.', q: 'هوية المؤمَّن عليه وتاريخ الميلاد وبيانات الاتصال.' },
    { n: 'تأمين ظفار: المنزل والمساعد المنزلي', w: 'تأمين المنزل للمالك وللمستأجر، والتأمين الطبي والفردي للمساعد المنزلي.', q: 'بيانات العقار أو المساعد المنزلي وهوية صاحب الطلب.' },
    { n: 'تقرير ملاءة الائتماني', w: 'تقرير ملاءة الائتماني للأفراد وللشركات.', q: 'هوية الفرد، أو سجل تجاري وتفويض للشركة.' },
    { n: 'قرض المستهلك وقرض السيارة', w: 'تقديم طلب قرض مستهلك أو قرض سيارة (جديدة أو مستعملة) عبر البوابة.', q: 'هوية، إثبات دخل أو تعريف بالراتب، وبيانات السيارة للقرض الخاص بها. الموافقة للجهة المقرضة وحدها.' },
    { n: 'خدمات منظومة الحماية الاجتماعية (PASI)', w: 'الخدمات المدرجة تحت منظومة الحماية الاجتماعية في البوابة.', q: 'اسأل المركز عن المعاملة المحددة ومتطلباتها.' },
  ] },
};
function toolSanad(key) {
  const g = SANAD[key]; let q = '';
  const list = h('div');
  const draw = () => {
    const f = q.trim(); const rows = g.items.filter(s => !f || (s.n + ' ' + s.w).includes(f));
    list.replaceChildren(...(rows.length ? rows.map(s => h('details', { class: 'paper' }, h('summary', {}, h('b', {}, s.n)), h('p', {}, s.w), h('p', { class: 'sub' }, h('b', {}, 'ما تحتاجه عادة: '), s.q))) : [h('p', { class: 'sub' }, 'لا توجد خدمة بهذا الاسم في هذا المكتب.')]));
  };
  draw();
  return h('div', {}, h('h2', {}, 'مكتب سند: ' + g.title), h('p', { class: 'sub' }, g.intro),
    note('نعرض الخدمة ومتطلباتها فقط', 'المكتب هنا دليل للخدمات، وما ينفذ معاملة حكومية. التقديم الفعلي يكون عبر مركز سند المرخص أو بوابة الجهة الرسمية، والرسوم والشروط الأخيرة تحددها الجهة نفسها. المتطلبات المذكورة تقريبية فتأكد منها قبل ما تروح.'),
    text('ابحث عن خدمة', '', v => { q = v; draw(); }).el, list,
    h('p', { class: 'sub' }, 'المصادر: البوابة الإلكترونية لمراكز سند (sanad.om)، بلدية مسقط، هيئة حماية المستهلك، وزارة المالية. القائمة راجعناها في ديسمبر 2026، ومراكز سند تتوسع باستمرار.'));
}

/* ---------- Manager (keyword router) ---------- */
function toolNone() { return h('p', { class: 'sub' }, 'هذا الموظف يشتغل بالطلب: اكتب ما تحتاجه فوق.'); }
const EMPS = [
  { id: 'adm', n: 'نايف', r: 'مدير المكتب', d: 'قائمة مهامك اليومية', tool: toolAdmin, re: /مهمة|مهام|تذكير|مشاوير/ },
  { id: 'app', n: 'ياسر', r: 'مخطط التطبيقات', d: 'يجهز خطة تطبيق: شاشات ومزايا', tool: toolApp, re: /تطبيق|برنامج|موقع|برمجة/ },
  { id: 'excel', n: 'خالد', r: 'موظف إكسل', d: 'جداول ومعادلات', tool: toolExcel, re: /اكسل|إكسل|excel|جدول|معادل|حساب/i },
  { id: 'word', n: 'سارة', r: 'موظفة وورد', d: 'خطابات وطلبات وتقارير', tool: toolWord, re: /وورد|word|خطاب|تقرير|استقال|اجازة|إجازة/i },
  { id: 'design', n: 'ليلى', r: 'مصممة', d: 'سيرة ذاتية وPDF وبوستات وألوان الصور', tool: () => h('div', {}, toolCV(), toolPoster(), toolPhoto()), re: /تصميم|بوست|pdf|سيرة|cv|شعار|بطاقة/i },
  { id: 'social', n: 'نورة', r: 'مديرة السوشال ميديا', d: 'كابشنات وهاشتاقات', tool: toolSocial, re: /انستقرام|تويتر|كابشن|سوشال|هاشتاق|بوست/i },
  { id: 'coach', n: 'سالم', r: 'مدرب الجري', d: 'خطط تدريب 5 و10 و21 و42 كم', tool: toolCoach, re: /جري|ماراثون|تدريب|سباق/ },
  { id: 'writer', n: 'هدى', r: 'كاتبة', d: 'نماذج رسائل وإيميلات', tool: toolWriter, re: /ترجم|ايميل|إيميل|رسالة/ },
  { id: 'acc', n: 'عمر', r: 'المحاسب', d: 'ميزانية ومصاريف', tool: toolAcc, re: /ميزانية|مصاريف|فواتير|محاسب|راتب/ },
  { id: 'travel', n: 'ريم', r: 'مخططة السفر', d: 'ميزانية سفر وقائمة تجهيز', tool: toolTravel, re: /سفر|رحلة|فندق|حجز/ },
  { id: 'career', n: 'فهد', r: 'مستشار وظيفي', d: 'مقابلات ومراجعة السيرة', tool: toolCareer, re: /مقابلة|وظيفة|دراسة|جامعة/ },
  { id: 'tech', n: 'ماجد', r: 'دعم فني', d: 'فحص أولي لأعطال الكمبيوتر والسيارات', tool: toolTech, re: /عطل|سيارة|كمبيوتر|لابتوب|لمبة|محرك|انترنت|إنترنت/ },
  { id: 'meet', n: 'منيرة', r: 'منظمة الاجتماعات', d: 'محضر وجدول أعمال الاجتماع', tool: toolMeet, re: /اجتماع|محضر|أجندة|اجندة/ },
  { id: 'focus', n: 'يوسف', r: 'منظم الوقت', d: 'مؤقت تركيز وراحة', tool: toolFocus, re: /مؤقت|تركيز|منبه|بومودورو/ },
  { id: 'sec', n: 'بدر', r: 'سكرتير تنفيذي', d: 'صياغة مراسلات رسمية وملخصات وجدولة', tool: toolNone, re: /سكرتير|مراسلة رسمية/ },
  { id: 'fin', n: 'جابر', r: 'محلل مالي', d: 'تحليل دخل ومصروف وخطط ادخار', tool: toolNone, re: /ادخار|تحليل مالي|استثمار/ },
  { id: 'inv', n: 'سلمى', r: 'مدققة فواتير وأسعار', d: 'مقارنة أسعار وعروض وتدقيق فواتير', tool: toolNone, re: /مقارنة أسعار|تدقيق|عرض سعر/ },
  { id: 'fit', n: 'عائشة', r: 'لياقة وتغذية عامة', d: 'برامج لياقة وأكل صحي عام (ليست طبيبة)', tool: toolNone, re: /لياقة|تغذية|دايت|رجيم/ },
  { id: 'web', n: 'حمود', r: 'مطور ويب', d: 'أكواد HTML وجافاسكربت وشرحها', tool: toolNone, re: /كود|html|javascript|css/i },
  { id: 'data', n: 'زينب', r: 'محللة بيانات', d: 'تنظيف بيانات وصيغ إكسل وملخصات', tool: toolNone, re: /بيانات|تحليل/ },
  { id: 'sid', n: 'هلال', r: 'سند: الهوية والبلاغات', d: 'بطاقة شخصية وبطاقة مقيم وإعلانات فقدان', tool: () => toolSanad('sid'), re: /بطاقة شخصية|بطاقة المقيم|بطاقة مقيم|فقدان|جواز/ },
  { id: 'smun', n: 'أمل', r: 'سند: البلدية والمرافق', d: 'عقود إيجار ومخالفات ومياه وكهرباء', tool: () => toolSanad('smun'), re: /بلدية|عقد إيجار|ايجار|إيجار|مخالفة|مخالفات|مواقف|كهرباء|مزون|صرف صحي|مياه/ },
  { id: 'stax', n: 'طارق', r: 'سند: الضرائب والتجارة والعمل', d: 'ضرائب وسجل تجاري واستقدام عمالة منزلية', tool: () => toolSanad('stax'), re: /ضريبة|ضرائب|سجل تجاري|استقدام|عمالة|خادمة/ },
  { id: 'sfin', n: 'شيماء', r: 'سند: المستهلك والمالية والتأمين', d: 'شكاوى وتأمين وقروض وتقرير ملاءة', tool: () => toolSanad('sfin'), re: /سند|شكوى|مستهلك|تأمين|قرض|ملاءة|رقم المستفيد/ },
];
function toolApp() {
  const st = { name: project.topic || '', kind: 'tools' }; const out = h('div');
  const KINDS = { tools: ['أداة', ['شاشة رئيسية فيها الأزرار الأساسية', 'شاشة الإدخال', 'شاشة النتيجة مع زر نسخ وتنزيل', 'شاشة الإعدادات'], ['إدخال بيانات', 'حساب أو تجهيز نتيجة', 'حفظ على الجهاز']], shop: ['متجر', ['الرئيسية وعرض المنتجات', 'صفحة المنتج', 'السلة', 'إتمام الطلب', 'حسابي'], ['قائمة منتجات', 'سلة', 'طلبات', 'بحث']], info: ['تعريفي', ['الرئيسية', 'من نحن', 'الخدمات', 'تواصل معنا'], ['نبذة', 'قائمة خدمات', 'أزرار اتصال وواتساب']], track: ['متابعة', ['لوحة المتابعة', 'إضافة عنصر', 'قائمة العناصر', 'تقارير بسيطة'], ['تسجيل يومي', 'تذكيرات', 'رسم تقدم']] };
  const upd = () => { const k = KINDS[st.kind], nm = st.name || 'تطبيقي'; const t = `خطة تطبيق: ${nm}\nالنوع: ${k[0]}\n\nالشاشات:\n${k[1].map((x, i) => (i + 1) + '. ' + x).join('\n')}\n\nالمزايا:\n${k[2].map(x => '- ' + x).join('\n')}\n\nالخطوة التالية: ابدأ بأبسط شاشتين وجربهما على جوالك قبل ما تضيف الباقي.`;
    out.replaceChildren(h('div', { class: 'paper pre' }, t), h('div', { class: 'row' }, copyBtn(() => t, 'انسخ الخطة'), btn('نزّل نصا', () => download('خطة-تطبيق.txt', 'text/plain', t), 'small')), note('بصراحة', 'ياسر يجهز لك الخطة فقط ولا يبني التطبيق هنا. لبناء التطبيق الفعلي اطلب ذلك من مساعدك في واتساب.')); };
  upd();
  return h('div', {}, h('h2', {}, 'مخطط التطبيقات'), text('اسم التطبيق أو فكرته', st.name, v => { st.name = v; upd(); }).el, chips(Object.entries(KINDS).map(([v, a]) => ({ value: v, label: a[0] })), 'tools', v => { st.kind = v; upd(); }), out);
}
function digits(t) { return t.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }
function parseCommand(raw) {
  const t = digits(raw); const f = {};
  let m = /اسمي\s+([^\s،,.]+(?:\s[^\s،,.]+)?)/.exec(t); if (m) f.name = m[1];
  m = /(5|10|21|42)\s*(كم|k|كيلو)/i.exec(t); if (m) f.dist = m[1];
  m = /(\d+)\s*(ايام|أيام|يوم)/.exec(t); if (m) f.days = m[1];
  m = /(?:راتب|دخل|راتبي)\D{0,8}(\d+)/.exec(t); if (m) f.income = m[1];
  const jobs = EMPS.filter(e => e.re.test(raw)).map(e => e.id);
  if (project.pal && !jobs.includes('design')) jobs.push('design');
  return { jobs, f };
}
// ===== Live dispatch =====
const LIVE = { items: {}, timer: null, t0: 0, subs: [] };
function liveRun(jobs) {
  if (LIVE.timer) clearInterval(LIVE.timer);
  LIVE.items = {}; LIVE.t0 = performance.now(); project.done = []; saveProject();
  jobs.forEach((id, i) => { LIVE.items[id] = { start: 0.35 + i * 0.3, dur: 1.5 + ((id.length * 7 + i * 5) % 9) / 6, p: 0, done: false }; });
  LIVE.timer = setInterval(liveTick, 70); liveTick();
}
function liveTick() {
  const s = (performance.now() - LIVE.t0) / 1000; let all = true;
  for (const id in LIVE.items) {
    const it = LIVE.items[id]; if (it.done) continue;
    it.p = Math.max(0, Math.min(1, (s - it.start) / it.dur));
    if (it.p >= 1) { it.done = true; it.at = s; if (!project.done.includes(id)) project.done.push(id); saveProject(); } else all = false;
  }
  LIVE.sec = s; LIVE.all = all;
  LIVE.subs = LIVE.subs.filter(fn => fn(s) !== false);
  if (all) { clearInterval(LIVE.timer); LIVE.timer = null; }
}
function liveStatus(it, id) {
  if (!it) return 'بانتظار الأمر';
  if (it.done) return 'جاهز ✓';
  if (it.p <= 0) return 'استلم الأمر...';
  const w = ['يقرأ الأمر', 'يشتغل على المهمة', 'يكتب الناتج', 'يراجع'];
  return w[Math.min(3, Math.floor(it.p * 4))] + '...';
}
function deliverable(id) {
  const T = project.topic || 'موضوع الأمر', nm = project.name || '', n = x => Math.round(x);
  const cap = [`${T} 😄 وش رأيكم؟ اكتبوا لي بالتعليقات!`, `${T}. كل خطوة تقربك من هدفك، ابدأ الحين 💪`, `يسعدنا أن نقدم لكم: ${T}. للمزيد تابعونا.`].join('\n\n');
  const D = {
    excel: ['جدول حسابات جاهز', 'البند\tالمبلغ\nالإيجار\t\nالطعام\t\nالمواصلات\t\nالفواتير\t\nأخرى\t\nالإجمالي\t=SUM(B2:B6)\n\nانسخه والصقه في إكسل أو جوجل شيتس.'],
    word: ['مسودة مستند', `بسم الله الرحمن الرحيم\n\nالموضوع: ${T}\n\nتحية طيبة،\nأتقدم إليكم بخصوص الموضوع أعلاه، وأرجو التكرم بالنظر فيه.\n\nوتفضلوا بقبول فائق الاحترام.\n${nm ? 'مقدمه: ' + nm : 'الاسم: ........'}\nالتاريخ: ........`],
    design: ['ملف التصميم', project.pal ? `ألوان الصورة: خلفية ${project.pal.bg}، نص ${project.pal.fg}، وألوان إضافية ${project.pal.colors.join(' ')}.\nافتح مكتب ليلى لتطبيقها على سيرة أو بوستر.` : `عنوان البوستر: ${T}\nاقتراح: خلفية بلون واحد، عنوان كبير، سطر صغير للتفاصيل.\nافتح مكتب ليلى تصمم السيرة أو البوستر وتنزله PDF.`],
    social: ['كابشنات جاهزة', cap],
    coach: (() => { const Tk = +project.dist || 10, wk = Tk === 5 ? 8 : Tk === 10 ? 10 : Tk === 21 ? 12 : 16, st = Math.max(2, Math.round(Tk * .35)); return ['خطة جري ' + Tk + ' كم', `المدة: ${wk} أسبوعا، 3 أيام جري في الأسبوع.\nالأسبوع 1: جري خفيف + جري طويل ${st} كم\nالأسبوع ${Math.ceil(wk / 2)}: جري طويل ${Math.round(Tk * .65)} كم\nالأسبوع ${wk}: أسبوع السباق\n\nخطة عامة وليست طبية. الخطة الكاملة في مكتب سالم.`]; })(),
    writer: ['مسودة رسالة', `السلام عليكم،\n\nأكتب لكم بخصوص: ${T}.\nأرجو منكم إفادتي بما يلزم، وأنا جاهز لأي معلومة إضافية.\n\nشكرا لكم،\n${nm || '........'}`],
    acc: (() => { const I = +project.income; return ['ميزانية شهرية', I ? `الدخل: ${I}\nاحتياجات (50%): ${n(I * .5)}\nرغبات (30%): ${n(I * .3)}\nادخار (20%): ${n(I * .2)}` : 'ما ذكرت الراتب في الأمر. اكتب مثلا: راتبي 600 وأعطيك الميزانية بقاعدة 50/30/20.']; })(),
    travel: ['ميزانية الرحلة', `المدة: ${project.days || '5'} أيام، ${Math.max(0, (+project.days || 5) - 1)} ليالي.\nبنود الميزانية: التذكرة + الفندق × الليالي + مصروف يومي × الأيام.\nأدخل الأسعار في مكتب ريم ويطلع الإجمالي.`],
    career: ['أسئلة المقابلة', (QS.gen || []).slice(0, 3).map((q, i) => (i + 1) + '. ' + q).join('\n') + '\n\nأجب بطريقة STAR.'],
    tech: ['خطوات الفحص الأولى', (KB[0] ? KB[0].t + ':\n' + KB[0].s.map((x, i) => (i + 1) + '. ' + x).join('\n') : '')],
    meet: ['محضر اجتماع', `الموضوع: ${T}\nالتاريخ: ........\nالحضور: ........\n\nجدول الأعمال:\n1. ........\n\nالقرارات:\n- ........\n\nالمهام (من / ماذا / متى):\n- ........`],
    adm: ['قائمة مهامك', 'المهمة الأولى: ' + T + '\nثم: راجع ما أنجزه الفريق\nثم: حدد موعد المتابعة\n\nأضفها وتابعها في مكتب نايف.'],
    app: ['خطة تطبيق', 'اسم/فكرة: ' + T + '\nالشاشات: رئيسية، إدخال، نتيجة، إعدادات\nالمزايا: إدخال، تجهيز النتيجة، حفظ على الجهاز\nالتفاصيل في مكتب ياسر. يجهز الخطة فقط ولا يبني التطبيق.'],
    focus: ['جلسة تركيز', `جلسة بومودورو: 25 دقيقة عمل على "${T}" ثم 5 دقائق راحة، كرر 4 مرات ثم راحة طويلة.\nالمؤقت الجاهز في مكتب يوسف.`]
  };
  if (D[id]) return D[id];
  if (SANAD[id]) return ['دليل خدمات سند: ' + SANAD[id].title, SANAD[id].items.slice(0, 3).map(s => '• ' + s.n + ': ' + s.w + '\n  تحتاج عادة: ' + s.q).join('\n') + '\n\nدليل فقط، ولا ينفذ معاملة.'];
  return ['ناتج', T];
}
function liveBoard() {
  const wrap = h('div', { class: 'live' }); const rows = {};
  const bar = h('div', { class: 'lbar' }, h('i')); const cnt = h('b', {}, ''); const tm = h('span', { class: 'sub' }, '');
  const head = h('div', { class: 'lhead' }, h('div', {}, cnt), tm, bar);
  wrap.append(head);
  let lastD = null;
  DEPTS.flatMap(d => d.emps.filter(i => project.jobs.includes(i)).map(i => [d, i])).forEach(([d, id]) => {
    if (d !== lastD) { lastD = d; const hd = h('div', { class: 'ldept' }, d.name); hd.style.background = d.color; wrap.append(hd); }
    const e = EMPS.find(x => x.id === id); const av = h('span', { class: 'lav' }, e.n[0]); av.style.background = ECOLORS[id] || '#6b2fc9';
    const st = h('span', { class: 'lst' }, ''); const pb = h('div', { class: 'lbar sm' }, h('i')); const slot = h('div');
    const row = h('div', { class: 'lrow', style: '--ec:' + colOf(id) }, h('div', { class: 'ltop' }, av, h('div', { class: 'lname' }, h('b', {}, e.n), h('small', {}, e.r)), st), pb, slot);
    rows[id] = { row, av, st, pb, slot, shown: false }; wrap.append(row);
  });
  const upd = s => {
    let d = 0; const m = project.jobs.length;
    project.jobs.forEach(id => {
      const R = rows[id], it = LIVE.items[id]; const fin = (it && it.done) || (!it && project.done.includes(id)); if (fin) d++;
      const p = fin ? 1 : it ? it.p : 0; R.pb.firstChild.style.width = Math.round(p * 100) + '%';
      R.st.textContent = fin ? 'جاهز ✓' : liveStatus(it, id); R.st.className = 'lst ' + (fin ? 'f' : it && it.p > 0 ? 'w' : ''); R.row.classList.toggle('on', !fin && it && it.p > 0); R.row.classList.toggle('fin', !!fin);
      if (fin && !R.shown) {
        R.shown = true; const [t, body] = deliverable(id);
        R.slot.append(h('div', { class: 'ldone' }, h('h4', {}, '📄 ' + t), h('div', { class: 'paper pre' }, body), h('div', { class: 'row' }, copyBtn(() => body), btn('نزّل', () => download(t + '.txt', 'text/plain', body), 'small'), btn('افتح مكتبه', () => show(id), 'small primary'))));
      }
    });
    cnt.textContent = d === m ? `✅ أنجزوا كل المهام: ${m} من ${m}` : `⚙️ شغالين الحين: أنجزوا ${d} من ${m}`;
    head.firstChild.style.color = d === m ? '#0d7a6b' : '#6b2fc9';
    bar.firstChild.style.width = Math.round(d / m * 100) + '%';
    tm.textContent = LIVE.timer ? `الوقت: ${(s || 0).toFixed(1)} ث` : (d === m && LIVE.sec ? `خلصوا في ${LIVE.sec.toFixed(1)} ثانية` : '');
    return document.body.contains(wrap) || !s ? true : false;
  };
  upd(0); LIVE.subs.push(upd);
  return wrap;
}
function managerPanel() { return deskPanel(); }
function managerPanelOld() {
  const out = h('div'); const imgOut = h('div');
  const t = voiceText('أمر المدير (اكتب أو قل ما تحتاجه)', project.text, v => { project.text = v; }, 4);
  const file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'hidden' });
  file.addEventListener('change', () => { const f = file.files[0]; if (!f) return; const url = URL.createObjectURL(f); const img = new Image(); img.onerror = () => imgOut.replaceChildren(note('تعذر فتح الصورة', 'جرب صورة ثانية.')); img.onload = () => { const a = analyze(img); project.pal = { bg: a.bg, fg: a.fg, colors: a.colors }; customPal = { bg: a.bg, fg: a.fg }; store.set('pal', customPal); saveProject(); drawImg(url); }; img.src = url; });
  const drawImg = url => imgOut.replaceChildren(...[url ? h('img', { class: 'shot', src: url, alt: 'صورة الأمر' }) : null, project.pal ? h('div', { class: 'swatches' }, project.pal.colors.map(c => h('span', { style: 'background:' + c }, c))) : null, project.pal ? h('p', { class: 'sub' }, 'المدير أخذ ألوان الصورة وسيعطيها للمصممة.') : null].filter(Boolean));
  const board = () => {
    const { jobs, f } = parseCommand(project.text || ''); Object.assign(project, { topic: (project.text || '').trim().slice(0, 90), name: f.name || project.name, dist: f.dist || '', days: f.days || '', income: f.income || '', jobs, done: [] }); saveProject();
    if (project.jobs.length) liveRun(project.jobs);
    drawBoard();
  };
  const drawBoard = () => {
    if (!project.text.trim() && !project.pal) { out.replaceChildren(note('اكتب أمرا أولا', 'مثال: اعمل لي بوست عن ماراثون الجري وخطة تدريب 10 كم.')); return; }
    if (!project.jobs.length) { out.replaceChildren(note('ما عرفت القسم', 'اذكر كلمات مثل: إكسل، خطاب، سيرة، بوست، تدريب جري، ميزانية، سفر، مقابلة، عطل، اجتماع، مؤقت. أو اختر الموظف من الهيكل.')); return; }
    const detail = { excel: 'يجهز جدولا لحساباتك', word: 'يجهز مستندا بموضوع الأمر', design: project.pal ? 'يصمم بألوان صورتك' : 'يجهز التصميم أو السيرة', social: 'يجهز كابشنات بموضوع الأمر', coach: project.dist ? 'يجهز خطة ' + project.dist + ' كم' : 'يجهز خطة تدريب', writer: 'يجهز رسالة بموضوع الأمر', acc: project.income ? 'يبدأ ميزانية بدخل ' + project.income : 'يجهز ميزانية', travel: project.days ? 'ميزانية رحلة ' + project.days + ' أيام' : 'ميزانية رحلة', career: 'يجهز أسئلة مقابلة وقائمة سيرة', tech: 'يعطيك خطوات الفحص الأولى', meet: 'يجهز محضر وجدول الاجتماع', focus: 'يشغل لك مؤقت تركيز', sid: 'يعرض خدمات الهوية ومتطلباتها', smun: 'يعرض خدمات البلدية والمرافق', stax: 'يعرض خدمات الضرائب والتجارة والعمل', sfin: 'يعرض خدمات المستهلك والمالية والتأمين' };
    out.replaceChildren(h('h2', {}, 'توزيع المدير'), h('p', { class: 'sub' }, 'المدير قرأ أمرك ووزعه على ' + project.jobs.length + ' موظف. كل واحد يشتغل على نصيبه ويطلع ناتجه تحت اسمه، والكل يقرأ نفس ملف المشروع.'),
      facts([['الموضوع', project.topic || '-'], ['الاسم', project.name || '-'], ['ألوان الصورة', project.pal ? project.pal.bg : '-']]),
      liveBoard(), h('div', { class: 'row' }, btn('📹 شوفهم في الكاميرا', () => show('cam'), 'small primary')),
      h('p', { class: 'sub' }, ''));
  };
  drawImg(null); if (project.jobs.length) drawBoard();
  return h('div', {}, h('h2', {}, 'أعطِ المدير أمرك'), t.el, h('div', { class: 'row' }, btn('📷 أضف صورة', () => file.click(), 'small')), file, imgOut,
    h('div', { class: 'row' }, btn('وزّع المهام', board, 'primary'), btn('أمر جديد', () => { Object.assign(project, { text: '', topic: '', dist: '', days: '', income: '', jobs: [], done: [], pal: null }); saveProject(); show('org'); }, 'small')), out,
    h('p', { class: 'sub' }, 'المدير يقرأ الكلمات المفتاحية ويستخرج الاسم والمسافة والأيام والراتب إن ذكرتها، ويأخذ ألوان الصورة. هذا ليس ذكاء اصطناعي: لا يفهم الجمل ولا محتوى الصورة.'));
}
function toolManager() { return managerPanel(); }

/* ---------- Company camera (top-down floor plan) ---------- */
const DEPTS = [
  { id: 'admin', name: 'قسم الإدارة', color: '#0f766e', tint: '#e0f4f1', emps: ['adm', 'meet', 'focus', 'sec'] },
  { id: 'content', name: 'قسم المحتوى والتصميم', color: '#c026d3', tint: '#fbeafe', emps: ['design', 'social', 'word', 'writer'] },
  { id: 'money', name: 'قسم المالية والحسابات', color: '#047857', tint: '#e3f5ec', emps: ['excel', 'acc', 'fin', 'inv'] },
  { id: 'life', name: 'قسم التخطيط والتدريب', color: '#ea580c', tint: '#fdeedd', emps: ['coach', 'travel', 'career', 'fit'] },
  { id: 'dev', name: 'قسم التطبيقات والدعم الفني', color: '#7e22ce', tint: '#f1e6fb', emps: ['app', 'tech', 'web', 'data'] },
  { id: 'sanad', name: 'مكتب سند للخدمات الحكومية والإلكترونية', color: '#0369a1', tint: '#e3f0f8', emps: ['sid', 'smun', 'stax', 'sfin'] },
];
const ECOLORS = { adm: '#0f766e', app: '#7e22ce', design: '#c026d3', social: '#e11d48', word: '#7c3aed', writer: '#4f46e5', excel: '#047857', acc: '#0d9488', travel: '#0284c7', career: '#65a30d', coach: '#ea580c', tech: '#ca8a04', meet: '#0891b2', focus: '#dc2626', sec: '#14b8a6', fin: '#16a34a', inv: '#0e7490', fit: '#f97316', web: '#6d28d9', data: '#a21caf', sid: '#2563eb', smun: '#db2777', stax: '#92400e', sfin: '#475569' };
const SVGNS = 'http://www.w3.org/2000/svg';
function sv(tag, attrs, ...kids) {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v);
  }
  kids.flat(9).forEach(c => { if (c == null || c === false) return; e.append(c.nodeType ? c : document.createTextNode(String(c))); });
  return e;
}
let camClock = null;
function deptOf(id) { return DEPTS.find(d => d.emps.includes(id)); }
function colOf(id) { return ECOLORS[id] || '#6b2fc9'; }
function deskCluster(cx, cy, emp, delay, dcol) {
  const hasJob = project.jobs.includes(emp.id) && !project.done.includes(emp.id);
  const isDone = project.done.includes(emp.id); const ec = colOf(emp.id); const jb = project.jobs.includes(emp.id);
  return sv('g', { onclick: () => show(emp.id), style: 'cursor:pointer' },
    sv('rect', { x: cx - 51, y: cy - 36, width: 102, height: 138, rx: 10, fill: ec, opacity: 0.14 }),
    sv('rect', { x: cx - 46, y: cy - 28, width: 92, height: 50, rx: 8, fill: '#b08968', stroke: ec, 'stroke-width': 3 }),
    sv('rect', { x: cx - 16, y: cy - 21, width: 32, height: 20, rx: 3, fill: '#374151' }),
    sv('rect', { x: cx - 12, y: cy - 17, width: 24, height: 12, rx: 2, fill: hasJob ? '#86efac' : '#93c5fd', 'class': 'scr-' + emp.id }),
    sv('circle', { cx: cx + 31, cy: cy - 8, r: 5, fill: '#fff', stroke: '#9ca3af' }),
    sv('rect', { x: cx - 19, y: cy + 30, width: 38, height: 16, rx: 8, fill: ec }),
    sv('circle', { cx: cx, cy: cy + 40, r: 17, fill: '#111', stroke: ec, 'stroke-width': 4, 'class': 'cam-p pp-' + emp.id, style: 'animation-delay:' + delay + 's' }),
    sv('text', { x: cx, y: cy + 45, 'text-anchor': 'middle', 'font-size': 13, fill: '#fff', style: 'pointer-events:none' }, emp.n[0]),
    sv('text', { x: cx, y: cy + 74, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 'bold', fill: ec }, emp.n),
    hasJob ? sv('circle', { cx: cx + 40, cy: cy + 18, r: 6, fill: '#16a34a', 'class': 'cam-live dot-' + emp.id }) : sv('circle', { cx: cx + 40, cy: cy + 18, r: 6, fill: isDone ? '#0d9488' : '#cbd5e1', 'class': 'dot-' + emp.id }),
    sv('rect', { x: cx - 36, y: cy + 84, width: 72, height: 8, rx: 4, fill: '#e5e7eb', 'class': 'rb-' + emp.id, style: 'display:' + (jb ? 'block' : 'none') }),
    sv('rect', { x: cx - 36, y: cy + 84, width: isDone ? 72 : 0, height: 8, rx: 4, fill: isDone ? '#0d9488' : '#16a34a', 'class': 'rf-' + emp.id, style: 'display:' + (jb ? 'block' : 'none') }));
}
function camView() {
  const W = 480, rh = 206, step = 218, y0 = 222, H = y0 + DEPTS.length * step + 6;
  const svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'camsvg', role: 'img', 'aria-label': 'مبنى الشركة من فوق' });
  svg.append(sv('rect', { x: 4, y: 4, width: W - 8, height: H - 8, rx: 16, fill: '#f6f4f1', stroke: '#d6d0c8', 'stroke-width': 3 }));
  svg.append(sv('circle', { cx: 28, cy: 28, r: 7, fill: '#dc2626', 'class': 'cam-rec' }));
  svg.append(sv('text', { x: 42, y: 34, 'font-size': 14, fill: '#6b7280', 'font-family': 'monospace', 'text-anchor': 'start', direction: 'ltr' }, 'REC'));
  svg.append(sv('text', { x: W - 18, y: 34, 'text-anchor': 'end', 'font-size': 14, fill: '#6b7280', 'font-family': 'monospace', id: 'camclock', direction: 'ltr' }, ''));
  svg.append(sv('text', { x: W / 2, y: 34, 'text-anchor': 'middle', 'font-size': 14, fill: '#6b7280' }, 'كاميرا الشركة - من فوق'));
  // manager department
  const mc = '#6b2fc9';
  svg.append(sv('g', { onclick: () => show('mgr'), style: 'cursor:pointer' },
    sv('rect', { x: 12, y: 50, width: W - 24, height: 160, rx: 12, fill: '#efe7fb', stroke: mc, 'stroke-width': 3 }),
    sv('rect', { x: 12, y: 50, width: W - 24, height: 38, rx: 12, fill: mc }),
    sv('text', { x: W / 2, y: 75, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 'bold', fill: '#fff' }, 'قسم المدير'),
    sv('rect', { x: 60, y: 108, width: 110, height: 50, rx: 8, fill: '#b08968', stroke: mc, 'stroke-width': 3 }),
    sv('rect', { x: 100, y: 114, width: 32, height: 20, rx: 3, fill: '#374151' }),
    sv('rect', { x: 104, y: 118, width: 24, height: 12, rx: 2, fill: '#c4b5fd' }),
    sv('rect', { x: 97, y: 166, width: 38, height: 16, rx: 8, fill: mc }),
    sv('circle', { cx: 116, cy: 176, r: 17, fill: '#111', stroke: mc, 'stroke-width': 4, 'class': 'cam-p' }),
    sv('text', { x: 116, y: 181, 'text-anchor': 'middle', 'font-size': 13, fill: '#fff', style: 'pointer-events:none' }, 'م'),
    sv('text', { x: 116, y: 204, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 'bold', fill: mc }, 'المدير'),
    sv('rect', { x: 210, y: 112, width: 238, height: 44, rx: 22, fill: mc }),
    sv('text', { x: 329, y: 140, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 'bold', fill: '#fff' }, 'أعطِ المدير أمرك'),
    sv('text', { id: 'camcount', x: 329, y: 182, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 'bold', fill: mc }, '')));
  DEPTS.forEach((d, di) => {
    const x = 12, ry = y0 + di * step, n = d.emps.length;
    const room = sv('g', {},
      sv('rect', { x: x, y: ry, width: W - 24, height: rh, rx: 12, fill: d.tint, stroke: d.color, 'stroke-width': 3 }),
      sv('g', { onclick: () => show('dept-' + d.id), style: 'cursor:pointer' },
        sv('rect', { x: x, y: ry, width: W - 24, height: 44, rx: 12, fill: d.color }),
        sv('text', { x: W / 2, y: ry + 20, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 'bold', fill: '#fff' }, d.name),
        sv('text', { x: W / 2, y: ry + 37, 'text-anchor': 'middle', 'font-size': 11, fill: '#fff', id: 'rs-' + d.id }, 'اضغط لعرض خدمات القسم')));
    d.emps.forEach((eid, i) => room.append(deskCluster(x + 66 + (4 - n) * 54 + i * 108, ry + 90, EMPS.find(e => e.id === eid), (di * 4 + i) * 0.35, d.color)));
    svg.append(room);
  });
  if (camClock) clearInterval(camClock);
  const clk = () => { const el = document.getElementById('camclock'); if (el) { el.textContent = new Date().toLocaleTimeString('ar-OM-u-nu-latn', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); return; } if (!document.querySelector('.camsvg')) { clearInterval(camClock); camClock = null; } };
  camClock = setInterval(clk, 1000); setTimeout(clk, 50);
  const camTick = () => {
    if (!document.querySelector('.camsvg')) return false; let d = 0;
    EMPS.forEach(e => {
      const id = e.id, jb = project.jobs.includes(id), it = LIVE.items[id]; const fin = jb && ((it && it.done) || (!it && project.done.includes(id))); if (fin) d++;
      const p = fin ? 1 : it ? it.p : 0, work = jb && !fin && it && it.p > 0;
      document.querySelectorAll('.rf-' + id).forEach(r => { r.setAttribute('width', Math.round(72 * p)); r.setAttribute('fill', fin ? '#0d9488' : '#16a34a'); });
      document.querySelectorAll('.dot-' + id).forEach(r => { r.setAttribute('fill', fin ? '#0d9488' : jb ? '#16a34a' : '#cbd5e1'); r.setAttribute('class', 'dot-' + id + (work ? ' cam-live' : '')); });
      document.querySelectorAll('.scr-' + id).forEach(r => r.setAttribute('fill', fin ? '#5eead4' : work ? '#86efac' : jb ? '#fde68a' : '#93c5fd'));
    });
    DEPTS.forEach(dp => { const js = dp.emps.filter(i => project.jobs.includes(i)); const dn = js.filter(i => (LIVE.items[i] && LIVE.items[i].done) || (!LIVE.items[i] && project.done.includes(i))).length; const el = document.getElementById('rs-' + dp.id); if (el) el.textContent = js.length ? (dn === js.length ? '✓ أنجزوا ' + dn + ' من ' + js.length : '⚙ يشتغلون: أنجزوا ' + dn + ' من ' + js.length) : 'لا مهام الحين - اضغط لعرض الخدمات'; });
    const ct = document.getElementById('camcount'); if (ct) ct.textContent = project.jobs.length ? (d === project.jobs.length ? '✓ المنجز ' + d + ' من ' + project.jobs.length : '⚙ شغالين: المنجز ' + d + ' من ' + project.jobs.length) : 'جاهزون لأمرك';
    return true;
  };
  LIVE.subs.push(camTick); camTick();
  return h('div', {},
    h('div', { class: 'row' }, btn('📲 أعطِ المدير أمرك', () => show('mgr'), 'primary'), inboxBtn()), h('div', { class: 'legend' }, h('span', { class: 'lg g' }, 'أخضر: يشتغل'), h('span', { class: 'lg t' }, 'فيروزي: أنجز'), h('span', { class: 'lg y' }, 'أصفر: بانتظار'), h('span', { class: 'lg s' }, 'رمادي: مستريح')),
    svg,
    h('p', { class: 'sub' }, 'اضغط اسم القسم لخدماته، واضغط أي موظف لمكتبه، واضغط قسم المدير لتعطيه أمرك. كل موظف يستلم طلبك ويرد عليك هنا بالذكاء الاصطناعي في النصوص، والملفات والتصاميم يجهزها Instinct ويوصلك الناتج في «طلباتي».'));
}
function deptView(id) {
  const d = DEPTS.find(x => x.id === id);
  if (!d) return org();
  return h('div', { class: 'ecol', style: '--ec:' + d.color },
    h('div', { class: 'ebanner', style: 'background:' + d.color }, h('h1', {}, d.name)),
    d.id === 'sanad' ? note('دليل خدمات سند', 'مكتب سند الحقيقي في عمان مركز مرخص ينجز معاملات حكومية نيابة عنك. هنا نعرض لك الخدمات وما تحتاجه عادة، والتنفيذ يتم عبر مركز سند أو بوابة الجهة الرسمية.') : null,
    h('p', { class: 'sub' }, 'خدمات القسم وموظفوه الأربعة:'),
    ...d.emps.map(eid => { const e = EMPS.find(x => x.id === eid); return h('div', { class: 'paper' }, h('h3', {}, e.n + ' - ' + e.r), h('p', {}, e.d), h('div', { class: 'row' }, btn('افتح مكتبه', () => show(e.id), 'small primary'))); }),
    h('div', { class: 'row' }, btn('🎥 ارجع للكاميرا', () => show('cam'), 'small primary')));
}

/* ---------- Views ---------- */
const app = document.getElementById('app');
let curView = null; const navStack = [];
function goBack() { if (navStack.length) show(navStack.pop(), true); else show('cam', true); }
window.addEventListener('hashchange', () => { const v = location.hash.slice(1) || 'cam'; if (v !== curView) { if (navStack.length && navStack[navStack.length - 1] === v) navStack.pop(); show(v, true); } });
function show(view, isBack) {
  window.scrollTo(0, 0);
  if (!isBack && curView && curView !== view) navStack.push(curView);
  curView = view; if (location.hash.slice(1) !== (view === 'cam' ? '' : view)) location.hash = view === 'cam' ? '' : view;
  const emp = EMPS.find(e => e.id === view);
  let body;
  if (view === 'org') body = org();
  else if (view === 'mgr') body = h('div', { class: 'ecol', style: '--ec:#6b2fc9' }, h('div', { class: 'ebanner', style: 'background:#6b2fc9' }, h('h1', {}, 'قسم المدير'), h('p', {}, 'يستلم أمرك ويوزعه على كل الأقسام')), toolManager());
  else if (view === 'admin') body = toolAdmin();
  else if (view === 'inbox') body = inboxView();
  else if (view === 'cam') body = camView();
  else if (view === 'home') body = camView();
  else if (view.indexOf('dept-') === 0) body = deptView(view.slice(5));
  else if (emp) body = h('div', { class: 'ecol', style: '--ec:' + colOf(emp.id) }, h('div', { class: 'ebanner', style: 'background:' + colOf(emp.id) }, h('h1', {}, emp.n + ' - ' + emp.r), h('p', {}, emp.d + (deptOf(emp.id) ? ' | ' + deptOf(emp.id).name : ''))), project.jobs.includes(emp.id) ? note('أمر المدير', [project.topic, project.pal ? ' (مع ألوان صورتك)' : '']) : null, deskCard(emp), emp.tool());
  else body = org();
  app.replaceChildren(...[header(view === 'cam'), view !== 'cam' ? h('div', { class: 'topbar' }, btn('↩ رجوع', goBack, 'small back'), inboxBtn(), btn('🎥 الكاميرا', () => show('cam'), 'small primary'), view !== 'org' ? btn('الهيكل', () => show('org'), 'small') : null) : null, body, view !== 'cam' ? h('div', { class: 'row' }, btn('↩ رجوع', goBack, 'small back')) : null, footer()].filter(Boolean));
}
function header(c) { if (c) return h('div', { class: 'chead' }, h('img', { src: 'hero.svg', alt: '' }), h('div', {}, h('b', {}, 'ديوان'), h('span', {}, 'شركتك في جيبك')), btn('الهيكل', () => show('org'), 'small')); return h('div', { class: 'hero' }, h('img', { src: 'hero.svg', alt: 'شخص أسود يحمل أدوات عملية' }), h('div', {}, h('h1', {}, 'ديوان'), h('p', { class: 'sub' }, 'شركتك في جيبك: أعطِ المدير أمرك والشغل يرجع لك على واتساب.'))); }
function footer() {
  return h('div', { class: 'foot' }, note('بصراحة عن التطبيق', 'الموظفون هنا يردون بالذكاء الاصطناعي (Gemini) في الأعمال النصية، وقد يخطئون فراجع الناتج. الملفات الجاهزة (Word وExcel وPDF) والتصاميم والفيديو والتطبيقات والبحث على الإنترنت يجهزها Instinct: أرسل الطلب بزر واتساب، ويوصلك الناتج في «طلباتي» وعلى واتساب. نص طلبك يُرسل لخدمة Google للذكاء الاصطناعي عند الرد السريع. الحفظ على جهازك.'),
    installBtn());
}
let deferred = null; window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; const b = document.getElementById('inst'); if (b) b.classList.remove('hidden'); });
function installBtn() { const b = h('button', { id: 'inst', type: 'button', class: 'btn primary ' + (deferred ? '' : 'hidden'), onclick: async () => { if (deferred) { deferred.prompt(); deferred = null; b.classList.add('hidden'); } } }, 'ثبّت التطبيق على جوالك'); return h('div', {}, b, h('p', { class: 'sub' }, 'للتثبيت: في Chrome اختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية". في آيفون: زر المشاركة ثم "إضافة إلى الشاشة الرئيسية".')); }
function org() {
  return h('div', {}, managerPanel(), h('div', { class: 'row' }, btn('🎥 كاميرا الشركة: شوف المبنى من فوق', () => show('cam'), 'primary')), h('h2', {}, 'هيكل الشركة'),
    h('div', { class: 'org' },
      h('button', { type: 'button', class: 'node top', onclick: () => show('mgr') }, h('b', {}, 'المدير'), h('span', {}, 'يستلم أمرك ويوزعه')),
      h('div', { class: 'vline' }),
      h('button', { type: 'button', class: 'node', onclick: () => show('admin') }, h('b', {}, 'الإدارة'), h('span', {}, 'قائمة مهامك')),
      h('div', { class: 'vline' }),
      h('div', { class: 'node dept' }, h('b', {}, 'قسم الموظفين'), h('div', { class: 'emps' }, EMPS.map(e => h('button', { type: 'button', class: 'node', style: 'border:2px solid ' + colOf(e.id) + ';background:' + colOf(e.id) + '18', onclick: () => show(e.id) }, h('b', {}, e.n), h('span', {}, e.r)))))));
}


/* ديوان: مكتب المدير + موظفون بالذكاء الاصطناعي عبر وسيط آمن + صندوق طلباتي */
const WA_NUM = '16507537943';
const PROXY = 'https://script.google.com/macros/s/AKfycbyZLEIa5oCvb6breDPpcU6srhYPhGTDK-wLI5Z8YYoip74TuYN_P4b4W7z4cS-HB0sT/exec';
const DAILY_MAX = 60;
const REV_RE = /^\s*(غير|غيّر|عدل|عدّل|اختصر|طول|زد|زيد|أضف|اضف|احذف|شيل|بدل|بدّل|خلي|خله|خليه|اجعل|أعد|اعد|حسن|حسّن|بسط|رتب)/;
function devId() {
  let d = store.get('dev', '');
  if (!/^[A-Za-z0-9]{20,}$/.test(d)) { const a = new Uint8Array(15); crypto.getRandomValues(a); d = Array.from(a, x => x.toString(36).padStart(2, '0')).join('').slice(0, 24).replace(/[^a-z0-9]/g, 'x'); store.set('dev', d); }
  return d;
}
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
  const q = aiQuota(); if (q.n >= DAILY_MAX) throw new Error('وصلت حد الردود لليوم على هذا الجهاز. أرسل أمرك لـ Instinct على واتساب.');
  if (!navigator.onLine) throw new Error('لا يوجد إنترنت الحين. جرب لما يرجع الاتصال.');
  let last = 'تعذر الاتصال';
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 55000);
    try {
      const r = await fetch(PROXY, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'ai', cid: devId(), system, contents, schema }), signal: ctl.signal, redirect: 'follow' });
      clearTimeout(to);
      const j = await r.json();
      if (j && j.ok && j.text) { aiUse(); return j.text; }
      const e = (j && j.error) || '';
      if (e === 'limit_hour') throw new Error('كثرت الطلبات في هذي الساعة. جرب بعد شوي.');
      if (e === 'limit_day') throw new Error('وصل الحد اليومي للخدمة. جرب بكرة أو أرسل أمرك على واتساب.');
      last = e || 'رد فاضي';
    } catch (err) { clearTimeout(to); if (err.message && /ساعة|الحد|حد/.test(err.message)) throw err; last = err.name === 'AbortError' ? 'انتهى الوقت' : 'تعذر الاتصال'; }
  }
  throw new Error('الموظف ما قدر يرد الحين (' + last + '). جرب بعد شوي، أو أرسل طلبك لـ Instinct على واتساب.');
}
const AI_SCHEMA = { type: 'OBJECT', properties: { employee: { type: 'STRING' }, understood: { type: 'STRING' }, needs_file: { type: 'BOOLEAN' }, title: { type: 'STRING' }, result: { type: 'STRING' }, reply: { type: 'STRING' } }, required: ['employee', 'understood', 'needs_file', 'title', 'result', 'reply'] };
const PERSONA = {
  adm: 'أنت مدير مكتب منظم وعملي: ترتب المهام بالأولوية وتعطي جداول يومية وأسبوعية وقوائم متابعة واضحة بمواعيد وخطوات قابلة للتنفيذ.',
  meet: 'أنت منظمة اجتماعات: تكتب جداول أعمال ومحاضر اجتماعات وقرارات ومهام (من/ماذا/متى) بصياغة مهنية مختصرة.',
  focus: 'أنت منظم وقت: تبني خطط تركيز وراحة (بومودورو وغيرها) وجداول دراسة وعمل واقعية حسب وقت الشخص.',
  sec: 'أنت سكرتير تنفيذي: تصيغ مراسلات رسمية وإيميلات مهنية وملخصات ومحاضر وردودا مؤدبة بنبرة مناسبة للمتلقي.',
  design: 'أنت مصممة ومستشارة بصرية: تقترحين ألوانا وخطوطا وتخطيطا وهوية، وتكتبين محتوى سيرة ذاتية احترافية كنص. أي ملف تصميم فعلي (صورة، شعار، PDF منسق) يحتاج needs_file=true.',
  social: 'أنت مديرة سوشال ميديا: تكتبين كابشنات جذابة وهاشتاقات وأفكار محتوى وخطة نشر أسبوعية بنبرة تناسب المنصة والجمهور.',
  word: 'أنت موظفة وورد: تكتبين خطابات وتقارير ومستندات رسمية كاملة بعناوين وفقرات مرتبة، وتلتزمين بالطول المطلوب (مثلا أربع صفحات تقريبا = نحو 1600 كلمة). النص الجاهز يمكن تنزيله كملف Word من التطبيق.',
  writer: 'أنت كاتبة ومترجمة محترفة بين العربية والإنجليزية: تكتبين وتحررين وتترجمين بدقة وأسلوب سليم، وتحافظين على المعنى والنبرة.',
  excel: 'أنت خبير إكسل وجداول: تعطي المعادلات الجاهزة (بالإنجليزية داخل الصيغة) مع شرح بالعربي، وتبني جداول كنص بأعمدة واضحة. أي ملف Excel فعلي يحتاج needs_file=true.',
  acc: 'أنت محاسب: تحسب الميزانيات والمصاريف والأرباح خطوة بخطوة وتعرض الأرقام بجدول نصي واضح. لا تعطي استشارات ضريبية رسمية، وانصح بمراجعة مختص للقرارات الكبيرة.',
  fin: 'أنت محلل مالي شخصي: تحلل الدخل والمصروف وتبني خطط ادخار وسداد ديون بأرقام واقعية، وتوضح الافتراضات. لا توصي بأسهم أو استثمارات محددة.',
  inv: 'أنت مدققة فواتير وأسعار: تقارنين العروض وتدققين الحسابات وتكشفين الأخطاء والتكاليف المخفية وتعرضين مقارنة واضحة.',
  coach: 'أنت مدرب جري: تبني خطط تدريب لسباقات 5 و10 و21 و42 كم حسب مستوى الشخص وأيامه، مع تدرج وراحة وإحماء ونصائح تعافي وتغذية عامة.',
  travel: 'أنت مخططة سفر: تبنين برنامج رحلة يوما بيوم بميزانية تقديرية وقائمة تجهيز. لا تؤكدي أسعار أو مواعيد لا تعرفينها، وانصحي بالتحقق من المصادر الحالية.',
  career: 'أنت مستشار وظيفي: تحسن السير الذاتية وتدرب على المقابلات بأسئلة وإجابات نموذجية وتنصح في المسار الوظيفي والدراسة.',
  fit: 'أنت مدربة لياقة وتغذية عامة (لست طبيبة): تبنين برامج تمرين وأكل صحي عام، وتنبهين لاستشارة طبيب لأي حالة صحية.',
  tech: 'أنت فني دعم: تفحص أعطال الكمبيوتر والجوال والسيارة بخطوات تشخيص مرتبة من الأسهل للأصعب مع تنبيهات السلامة، وتقول متى يجب الذهاب لمختص.',
  app: 'أنت مخطط تطبيقات: تحول الفكرة لمتطلبات وشاشات وتدفق استخدام وهيكل بيانات وخطوات بناء، ويمكنك كتابة أكواد صغيرة. بناء التطبيق الكامل ونشره يحتاج needs_file=true.',
  web: 'أنت مطور ويب: تكتب أكواد HTML وCSS وجافاسكربت نظيفة مع شرح مختصر بالعربي. المشاريع الكاملة المنشورة تحتاج needs_file=true.',
  data: 'أنت محللة بيانات: تنظفين البيانات وتلخصينها وتقترحين صيغ إكسل وتحليلات ورسوما، وتشرحين النتيجة ببساطة.',
  sid: 'أنت موظفة في مكتب سند لخدمات الهوية والبلاغات في سلطنة عمان: ترشدين لخطوات بطاقة الهوية وبطاقة المقيم والجواز وإعلانات الفقدان والمستندات المعتادة. أنت دليل فقط ولا تنفذين معاملة. لا تذكري رسوما أو مددا إلا إن كنت متأكدة، وانصحي بمراجعة الجهة الرسمية (شرطة عمان السلطانية أو مركز سند).',
  smun: 'أنت موظفة في مكتب سند لخدمات البلدية والمرافق في سلطنة عمان: عقود الإيجار والمخالفات والمياه والكهرباء. أنت دليل فقط. لا تذكري رسوما أو مددا إلا إن كنت متأكدة، وانصحي بالتحقق من الجهة الرسمية.',
  stax: 'أنت موظف في مكتب سند لخدمات الضرائب والسجل التجاري والعمل في سلطنة عمان. أنت دليل فقط. لا تذكر رسوما أو نسبا إلا إن كنت متأكدا، وانصح بالتحقق من الجهة الرسمية (جهاز الضرائب، وزارة التجارة، وزارة العمل).',
  sfin: 'أنت موظفة في مكتب سند لخدمات المستهلك والمالية والتأمين في سلطنة عمان: الشكاوى والتأمين والقروض وتقرير الملاءة. أنت دليل فقط. لا تذكري أرقاما رسمية إلا إن كنت متأكدة، وانصحي بالتحقق من الجهة الرسمية.'
};
function roster() { return EMPS.map(e => { const d = deptOf(e.id); return e.id + ': ' + e.n + ' (' + e.r + ') - ' + (d ? d.name : '') + ' - ' + e.d; }).join('\n'); }
function sysPrompt(emp) {
  const common = 'تتكلم مع المالك بلهجة خليجية عمانية بسيطة وودية في reply، والناتج في result بالعربية الفصحى المبسطة أو بلغة الطلب. أنت تشتغل كمساعد حقيقي: افهم الطلب بدقة، نفذه كاملا بجودة عالية وبالطول المطلوب، ولا تكتفي بإعادة صياغة الطلب. المحادثة مستمرة: إذا كانت الرسالة تعديلا أو متابعة (غير، عدل، اختصر، زد، بدل، كمّل...) فطبقها على آخر ناتج وأعد الناتج كاملا معدلا. إذا نقصت معلومة أساسية لا يمكن تخمينها فاسأل سؤالا واحدا قصيرا في reply واترك result فارغا؛ وإلا نفذ مباشرة بافتراضات معقولة اذكرها. '
    + 'لا تستخدم رموز ماركداون مثل ** و ##؛ استخدم عناوين نصية وقوائم بشرطة أو أرقام وجداول نصية بسيطة. لا تخترع أرقاما رسمية أو أسعارا أو روابط أو معلومات لا تعرفها؛ قل أنك غير متأكد. للحسابات اعرض الخطوات. لا تدّع أنك نفذت معاملة أو حجزا أو أرسلت شيئا أو بحثت في الإنترنت. '
    + 'الحدود: إذا كان الطلب يحتاج أدوات خارجية (ملف Word أو Excel أو PDF منسق، تصميم صورة أو شعار، فيديو، بناء ونشر تطبيق، بحث حي في الإنترنت، معاملة فعلية) فاجعل needs_file=true واترك result فارغا، واشرح في reply بجملتين أن Instinct سينفذه ويصل الناتج لصندوق «طلباتي» في التطبيق. النصوص (تقرير، مقال، خطة، سيرة ذاتية، ترجمة، رسالة، كابشنات، حسابات، شرح، كود قصير) تنفذها فعلا في result. ضع في title عنوانا قصيرا، وفي understood جملة تلخص فهمك.';
  if (emp) return 'أنت ' + emp.n + '، ' + emp.r + ' في شركة «ديوان». ' + (PERSONA[emp.id] || emp.d) + ' ضع في employee القيمة "' + emp.id + '". إذا كان الطلب خارج تخصصك فنفذ ما تستطيع واذكر في reply أي موظف أنسب باسمه. ' + common;
  return 'أنت مدير شركة «ديوان» والمالك يعطيك الأوامر. موظفوك (المعرّف: الاسم والدور):\n' + roster() + '\nافهم الأمر واختر المعرّف الأنسب في employee ونفذ الأمر بصفة ذلك الموظف وبخبرته. خبرات الموظفين:\n' + Object.keys(PERSONA).map(k => k + ' = ' + PERSONA[k]).join('\n') + '\n' + common;
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function docBlob(title, body) {
  const html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' + esc(title) + '</title></head><body dir="rtl" style="font-family:Arial;font-size:14pt;line-height:1.6"><h1>' + esc(title) + '</h1>' + body.split(/\n{2,}/).map(p => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join('') + '</body></html>';
  return new Blob(['\ufeff' + html], { type: 'application/msword' });
}
const DEPT_OPTS = () => [['', 'المدير يختار القسم'], ...DEPTS.map(d => [d.id, d.name])];

/* ---------- طلباتي (inbox) ---------- */
const INBOX = { items: [], seen: store.get('seen', 0), btns: [], loaded: false, announced: store.get('announced', 0) };
function inboxNew() { return INBOX.items.filter(i => i.ts > INBOX.seen).length; }
function inboxBtn() {
  const b = h('button', { type: 'button', class: 'btn small inbx', onclick: () => show('inbox') }, '');
  INBOX.btns.push(b); paintInbox(); return b;
}
function paintInbox() {
  const n = inboxNew(); INBOX.btns = INBOX.btns.filter(b => document.body.contains(b) || !INBOX.loaded || true);
  INBOX.btns.forEach(b => { b.textContent = '📥 طلباتي' + (n ? ' (' + n + ' جديد)' : ''); b.classList.toggle('badge', n > 0); });
}
async function fetchInbox(quiet) {
  try {
    const r = await fetch(PROXY + '?action=list&inbox=' + devId(), { redirect: 'follow' });
    const j = await r.json(); if (!j || !j.ok) return;
    INBOX.items = (j.items || []).slice().sort((a, b) => b.ts - a.ts); INBOX.loaded = true;
    const n = inboxNew(); const newest = INBOX.items[0] ? INBOX.items[0].ts : 0;
    if (n && newest > INBOX.announced && !quiet) { toast('📥 وصلك ناتج جديد في «طلباتي»'); }
    if (newest > INBOX.announced) { INBOX.announced = newest; store.set('announced', newest); }
    paintInbox();
    if (curView === 'inbox') drawInbox();
  } catch (e) {}
}
setInterval(() => { if (document.visibilityState === 'visible') fetchInbox(); }, 45000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') fetchInbox(); });
setTimeout(() => fetchInbox(), 600);
let inboxHost = null;
function drawInbox() {
  if (!inboxHost) return;
  const kids = [];
  if (!INBOX.loaded) kids.push(h('p', { class: 'sub' }, 'جاري التحميل...'));
  else if (!INBOX.items.length) kids.push(note('ما في نتائج بعد', 'لما يخلص Instinct من طلب أرسلته على واتساب، يوصل ناتجه هنا (نص أو ملف للتنزيل). ردود الموظفين السريعة تطلع لك مباشرة في مكتب الموظف.'));
  INBOX.items.forEach(it => {
    const when = new Date(it.ts).toLocaleString('ar-OM-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' });
    const nw = it.ts > INBOX.seenAtOpen;
    kids.push(h('div', { class: 'paper inbit' + (nw ? ' fresh' : '') },
      h('h3', {}, (nw ? '🆕 ' : '') + it.title), h('p', { class: 'sub' }, [it.dept, when].filter(Boolean).join(' - ')),
      it.order ? h('p', { class: 'sub' }, 'طلبك: ' + it.order) : null,
      it.result ? h('div', { class: 'paper pre dout' }, it.result) : null,
      (it.links || []).length ? h('div', { class: 'row' }, it.links.map(l => h('a', { class: 'btn small primary', href: l.url, target: '_blank', rel: 'noopener' }, '⬇ ' + l.name))) : null,
      it.result ? h('div', { class: 'row' }, copyBtn(() => it.result), btn('نزّل ملف Word', () => download(it.title + '.doc', 'application/msword', docBlob(it.title, it.result)), 'small')) : null));
  });
  inboxHost.replaceChildren(...kids);
}
function inboxView() {
  INBOX.seenAtOpen = INBOX.seen;
  const newest = INBOX.items[0] ? INBOX.items[0].ts : 0; if (newest > INBOX.seen) { INBOX.seen = newest; store.set('seen', newest); }
  inboxHost = h('div'); drawInbox(); paintInbox(); fetchInbox(true);
  return h('div', { class: 'ecol', style: '--ec:#6b2fc9' }, h('div', { class: 'ebanner', style: 'background:#6b2fc9' }, h('h1', {}, 'طلباتي'), h('p', {}, 'هنا يوصلك شغل Instinct الجاهز')),
    h('div', { class: 'row' }, btn('🔄 تحديث', () => fetchInbox(true), 'small'), btn('📲 أعطِ المدير طلبا جديدا', () => show('mgr'), 'small primary')), inboxHost);
}

function deskUI(emp) {
  const key = 'desk.' + (emp ? emp.id : 'mgr');
  let st = store.get(key, { text: '', last: null, orders: [], hist: [] });
  if (!st.hist) st.hist = [];
  const save = () => store.set(key, st);
  const out = h('div'), ordersEl = h('div'), prog = h('div', { class: 'dprog hidden' }, h('span', {}, ''), h('div', { class: 'lbar' }, h('i')));
  let deptSel = null;
  const t = voiceText(emp ? 'اكتب طلبك لـ ' + emp.n : 'أمر المدير (اكتب أو قل ما تحتاجه)', st.text, v => { st.text = v; save(); }, 4);
  if (!emp) deptSel = h('select', { class: 'dsel' }, DEPT_OPTS().map(([v, l]) => h('option', { value: v }, l)));
  const deskSel = () => deptSel ? deptSel.value : '';
  const deptLabel = () => {
    if (emp) { const d = deptOf(emp.id); return (d ? d.name : '') + ' / ' + emp.n + ' (' + emp.r + ')'; }
    const v = deskSel(); if (v) return DEPTS.find(d => d.id === v).name;
    const g = parseCommand(st.text || '').jobs[0]; const d = g && deptOf(g); return d ? d.name + ' (حسب كلماتك)' : 'المدير يوزع';
  };
  const orderText = (text, extra) => 'أمر لشركة ديوان\nالقسم: ' + deptLabel() + '\nالطلب: ' + text + (extra ? '\n' + extra : '') + '\nصندوق التسليم داخل التطبيق: ' + devId();
  const drawOrders = () => {
    ordersEl.replaceChildren(...(st.orders.length ? [h('h3', {}, 'أوامر أرسلتها لـ Instinct'), ...st.orders.slice(-5).reverse().map(o => h('div', { class: 'ordrow' }, h('b', {}, o.dept), h('span', {}, o.text.slice(0, 90)), h('small', {}, o.when + ' - أُرسل. الناتج يوصلك في «طلباتي» وعلى واتساب')))] : []));
  };
  const sendWA = (text, extra) => {
    if (!text.trim()) { toast('اكتب أمرك أولا'); return; }
    openWA(orderText(text.trim(), extra));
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
      kids.push(note('هذا يحتاج شغلا حقيقيا من Instinct', (L.reply || 'يتجهز على واتساب.') + ' اضغط الزر وأرسل الطلب، ويوصلك الناتج في «طلباتي» وعلى واتساب.'));
      kids.push(waRow(L.order, 'ملاحظة: الموظف في التطبيق حوّل الطلب لأنه يحتاج ملفا أو أدوات خارجية.'));
    } else if (!L.result) {
      kids.push(h('div', { class: 'paper' }, L.reply || ''));
    } else {
      if (L.reply) kids.push(h('p', {}, L.reply));
      kids.push(h('div', { class: 'paper pre dout' }, L.result));
      kids.push(h('div', { class: 'row' }, copyBtn(() => L.result), btn('نزّل نص', () => download((L.title || 'ناتج') + '.txt', 'text/plain', L.result), 'small'), btn('نزّل ملف Word', () => download((L.title || 'ناتج') + '.doc', 'application/msword', docBlob(L.title || 'ناتج', L.result)), 'small')));
      kids.push(h('p', { class: 'sub' }, 'ناتج ذكاء اصطناعي، راجعه قبل الاعتماد عليه. تبغى ملفا منسقا جاهزا؟ اطلبه من Instinct وهو يوصلك في «طلباتي».'));
      kids.push(waRow(L.order, 'أبغى النسخة النهائية كملف جاهز.', '📲 اطلب النسخة النهائية كملف من Instinct'));
    }
    const rv = text('كمّل مع ' + (emp ? emp.n : 'الموظف') + ' (مثال: اختصره، غيّر العنوان، أضف فقرة عن...)', '', () => {}, 2);
    kids.push(h('div', { class: 'revbox' }, rv.el, h('div', { class: 'row' }, btn('✏️ أرسل التعديل', () => { run(rv.input.value); rv.input.value = ''; }, 'small primary'), btn('📲 أرسل التعديل لـ Instinct', () => sendWA(L.order, 'تعديل مطلوب: ' + (rv.input.value || '(اكتب التعديل)')), 'small'), btn('محادثة جديدة', () => { st.last = null; st.hist = []; save(); render(); }, 'small'))));
    out.replaceChildren(...kids);
  };
  let busy = false;
  const run = async text => {
    text = (text || '').trim(); if (!text) { toast('اكتب أمرك أولا'); return; }
    if (busy) return; busy = true;
    const L = st.last; const isFollow = !!(L && st.hist.length) && (REV_RE.test(text) || text.length < 60 || !emp);
    if (!isFollow) st.hist = [];
    let p = 0.05; setProg(emp ? emp.n + ' يقرأ طلبك...' : 'المدير يقرأ أمرك ويوزعه...', p);
    const t0r = Date.now(); const tick = setInterval(() => { p = Math.min(0.92, p + (0.92 - p) * 0.05); setProg(Date.now() - t0r > 20000 ? (emp ? emp.n : 'المدير') + ' يشتغل على شغل كبير، ثواني بعد...' : prog.firstChild.textContent, p); }, 400);
    try {
      const contents = st.hist.slice(-8).concat([{ role: 'user', parts: [{ text }] }]);
      const raw = await gemini(sysPrompt(emp), contents, AI_SCHEMA);
      let j; try { j = JSON.parse(raw); } catch { j = { employee: emp ? emp.id : 'adm', understood: '', needs_file: false, title: 'الناتج', result: raw, reply: '' }; }
      const eid = emp ? emp.id : (EMPS.some(e => e.id === j.employee) ? j.employee : ((L && L.emp) || 'adm'));
      const e2 = EMPS.find(x => x.id === eid);
      st.hist = st.hist.concat([{ role: 'user', parts: [{ text }] }, { role: 'model', parts: [{ text: JSON.stringify(j) }] }]).slice(-10);
      st.last = { order: isFollow && L ? L.order + '\n(+ ' + text + ')' : text, emp: eid, empName: e2 ? e2.n + ' (' + e2.r + ')' : '', understood: j.understood, needs_file: !!j.needs_file, title: j.title, result: j.result || '', reply: j.reply };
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
    children.push(note('كيف يشتغل المدير', 'اكتب أمرك والمدير يختار الموظف المناسب ويرد عليك هنا مباشرة بالنصوص (تقارير، خطط، ترجمة، حسابات، سير ذاتية...)، وتكمل معه وتعدل بكلمة «غيّر» أو «اختصر». الملفات الجاهزة والتصاميم والفيديو والتطبيقات يجهزها Instinct ويوصلك الناتج في «طلباتي» وعلى واتساب.'));
  } else children.push(h('h2', {}, 'اطلب من ' + emp.n));
  children.push(t.el);
  if (deptSel) children.push(h('label', { class: 'field' }, 'القسم (للإرسال لـ Instinct)', deptSel));
  children.push(h('div', { class: 'row' }, btn(emp ? '⚡ اسأل ' + emp.n : '⚡ نفّذ الآن', () => run(st.text), 'primary'), btn('📲 أرسل لـ Instinct (ملفات وتصاميم)', () => sendWA(st.text), 'small')));
  if (!emp) children.push(h('div', { class: 'row' }, inboxBtn(), btn('🎥 شوف الشركة في الكاميرا', () => show('cam'), 'small'), btn('أمر جديد', () => { st.text = ''; st.last = null; st.hist = []; save(); t.input.value = ''; render(); }, 'small')));
  children.push(prog, out, ordersEl);
  return h('div', { class: 'deskui' }, ...children);
}
function deskPanel() { return deskUI(null); }
function deskCard(emp) { return h('div', { class: 'deskcard' }, deskUI(emp)); }

show(EMPS.some(e => '#' + e.id === location.hash) || ['#mgr', '#admin', '#cam', '#inbox'].includes(location.hash) || location.hash.indexOf('#dept-') === 0 ? location.hash.slice(1) : 'cam');
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

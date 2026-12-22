// Inti aplikasi: util, login, navigasi, beranda, profil.
let USER = null, ITEMS = [];
const app = document.getElementById('app'), layer = document.getElementById('layer');
const $ = (s, el=document) => el.querySelector(s), $$ = (s, el=document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2,'0');
const ymd = (d=new Date()) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const niceDate = (s, o={day:'numeric',month:'long',year:'numeric'}) => s ? new Date(s.length===10 ? s+'T00:00' : s).toLocaleDateString('id-ID', o) : '';
const list = type => ITEMS.filter(i => i.type === type).sort((a,b) => b.created_at.localeCompare(a.created_at));
const get = id => ITEMS.find(i => i.id === id);
const one = type => list(type)[0]?.data || {};

let toastTimer;
function toast(msg, ms=3200){ const t=$('#toast'); t.textContent=msg; t.style.display='block'; clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.style.display='none', ms); }
const fail = e => { console.error(e); toast(e?.message || 'Ada yang gagal. Coba lagi ya.', 5000); };

async function save(type, data, id){
  const old = id && get(id), now = new Date().toISOString();
  const row = {id: id || uid(), type, data, created_at: old?.created_at || now, updated_at: now};
  await DB.put(row);
  if (old) Object.assign(old, row); else ITEMS.push(row);
  return row;
}
const saveOne = (type, data) => save(type, data, list(type)[0]?.id);
async function remove(id){ await DB.del(id); ITEMS = ITEMS.filter(i => i.id !== id); }
const dropPhotos = paths => Promise.all(paths.filter(Boolean).map(p => DB.removePhoto(p).catch(console.warn)));

// Foto dikecilkan sebelum disimpan supaya hemat tempat.
function shrink(file, max=1400){ return new Promise((ok,no) => {
  const img = new Image(), u = URL.createObjectURL(file);
  img.onload = () => { const k = Math.min(1, max/Math.max(img.width,img.height)), c = document.createElement('canvas');
    c.width = img.width*k; c.height = img.height*k; const x = c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height);
    x.drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg',.82)); };
  img.onerror = () => no(new Error('Foto ini tidak bisa dibaca. Coba format JPG atau PNG.')); img.src = u;
}); }
// Foto yang belum disimpan berupa data URL; yang sudah disimpan berupa path.
const isNew = p => p && p.startsWith('data:');
const src = p => isNew(p) ? `src="${p}"` : `data-photo="${esc(p)}"`;
const persist = async p => isNew(p) ? DB.upload(p) : p;
function hydrate(root=document){ $$('img[data-photo]',root).forEach(async i => { const p=i.dataset.photo; i.removeAttribute('data-photo'); try { i.src = await DB.url(p); } catch(e){ i.alt='Foto tidak bisa dimuat'; } }); }

const draftKey = k => `draft:${USER.id}:${k}`;
const readDraft = k => { try { return JSON.parse(localStorage.getItem(draftKey(k))); } catch { return null; } };
function writeDraft(k, v){
  try { localStorage.setItem(draftKey(k), JSON.stringify(v)); return true; }
  catch { try { localStorage.setItem(draftKey(k), JSON.stringify({...v, photos:(v.photos||[]).filter(p=>!isNew(p))})); toast('Draf teks tersimpan, tapi foto baru terlalu besar untuk draf. Tekan Simpan ya.'); } catch {} return false; }
}
const clearDraft = k => { try { localStorage.removeItem(draftKey(k)); } catch {} };

const MASCOT = `<svg viewBox="0 0 200 170" aria-hidden="true"><ellipse cx="100" cy="158" rx="58" ry="7" fill="#7C6FF033"/><path d="M50 140C24 140 12 122 12 105c0-19 15-31 32-31C47 45 71 28 100 28c31 0 54 20 56 48 19 0 34 13 34 32s-17 32-37 32z" fill="#fff"/><path d="M96 29c-4-14 8-24 20-19-2 10-8 17-20 19z" fill="#8F83F5"/><circle cx="76" cy="90" r="9" fill="#2E2A55"/><circle cx="125" cy="90" r="9" fill="#2E2A55"/><circle cx="79" cy="87" r="3" fill="#fff"/><circle cx="128" cy="87" r="3" fill="#fff"/><ellipse cx="60" cy="108" rx="10" ry="6" fill="#FFB8C6"/><ellipse cx="142" cy="108" rx="10" ry="6" fill="#FFB8C6"/><path d="M87 108q14 14 27 0" stroke="#2E2A55" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;

/* ---------- Awal & login ---------- */
async function start(){
  try {
    USER = await DB.user();
    if (!USER) return localStorage.getItem('seen-intro') ? auth('masuk') : intro(0);
    ITEMS = await DB.all();
    if (!one('profile').nickname) return askName();
    addEventListener('hashchange', route); route(); startReminders();
  } catch(e){ app.innerHTML = `<div class="hero">${MASCOT}<h1>Belum bisa tersambung</h1><p>${esc(e.message)}<br>Cek internet, atau cek isi config.js.</p><button class="btn" onclick="location.reload()">Coba lagi</button></div>`; }
}
function intro(n){
  const s = [['Kenalan dengan temanmu','Tempat pelan-pelan menyimpan hari, wajah, dan cerita yang penting buatmu.'],
             ['Simpan momenmu','Jurnal, foto polaroid, dan surat untuk dirimu, siap dibuka kapan pun.'],
             ['Saat terasa bingung','Tombol SOS membantumu kembali ke sini, sekarang, dan menghubungi orang terpercaya.']][n];
  app.innerHTML = `<div class="hero">${MASCOT}<h1>${s[0]}</h1><p>${s[1]}</p><div class="dots">${[0,1,2].map(i=>`<i class="${i===n?'on':''}"></i>`).join('')}</div><button class="btn wide" id="next">${n<2?'Lanjut':'Mulai'}</button><button class="btn ghost wide" id="skip">Lewati</button></div>`;
  const done = () => { localStorage.setItem('seen-intro','1'); auth('daftar'); };
  $('#next').onclick = () => n<2 ? intro(n+1) : done(); $('#skip').onclick = done;
}
function auth(mode){
  const reg = mode === 'daftar';
  app.innerHTML = `<div class="hero">${MASCOT}<h1>${reg?'Buat akun':'Selamat datang kembali'}</h1></div>
  ${DEMO?'<div class="banner"><b>Mode coba.</b> Belum tersambung ke server: login hanya simulasi dan data tersimpan di perangkat ini saja.</div>':''}
  <form id="f"><label class="field">Email<input name="email" type="email" required autocomplete="email"></label>
  <label class="field">Password<input name="pass" type="password" minlength="6" required autocomplete="${reg?'new':'current'}-password"></label>
  <button class="btn wide">${reg?'Daftar':'Masuk'}</button></form>
  <button class="btn ghost wide" id="g">Lanjut dengan Google</button>
  <p class="row between" style="margin-top:14px"><button id="sw">${reg?'Sudah punya akun? <b>Masuk</b>':'Belum punya akun? <b>Daftar</b>'}</button>${reg?'':'<button id="forgot" class="mute">Lupa password</button>'}</p>`;
  $('#f').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target);
    try { await DB[reg?'signUp':'signIn'](f.get('email'), f.get('pass')); await start(); } catch(err){ fail(err); } };
  $('#g').onclick = async () => { try { await DB.google(); if (DEMO) await start(); } catch(e){ fail(e); } };
  $('#sw').onclick = () => auth(reg?'masuk':'daftar');
  if (!reg) $('#forgot').onclick = async () => { const email = $('[name=email]').value; if (!email) return toast('Isi email dulu ya.');
    try { await DB.resetPassword(email); toast(DEMO?'Mode coba: tidak ada email yang dikirim.':'Cek email kamu untuk ganti password.'); } catch(e){ fail(e); } };
}
function askName(){
  app.innerHTML = `<div class="hero">${MASCOT}<h1>Mau dipanggil apa?</h1><p>Nama ini dipakai untuk menyapamu.</p></div><form id="f"><label class="field">Nama panggilan<input name="nick" required maxlength="24"></label><button class="btn wide">Simpan</button></form>`;
  $('#f').onsubmit = async e => { e.preventDefault(); const nickname = new FormData(e.target).get('nick').trim(); if (!nickname) return;
    try { await saveOne('profile', {...one('profile'), nickname}); location.hash = '#today'; await start(); } catch(err){ fail(err); } };
}

/* ---------- Kerangka halaman ---------- */
function greeting(){ const h = new Date().getHours(); return h>=4&&h<11 ? 'Good morning' : h>=11&&h<17 ? 'Good afternoon' : 'Good evening'; }
function header(){
  const p = one('profile');
  return `${DEMO?'<div class="banner"><b>Mode coba:</b> data hanya tersimpan di perangkat ini.</div>':''}<div class="top"><div class="hi"><small id="greet">${greeting()},</small><strong>${esc(p.nickname)}</strong></div>
  <button class="round" id="me" aria-label="Profil">${p.photo?`<img ${src(p.photo)} alt="">`:esc(p.nickname[0].toUpperCase())}</button></div>`;
}
const subHeader = (title, back='#home') => `<div class="top"><a class="round" href="${back}" aria-label="Kembali" style="text-decoration:none;color:inherit">‹</a><h1>${title}</h1><span style="width:46px"></span></div>`;
function nav(on){
  return `<nav><button data-go="today" class="${on==='today'?'on':''}"><span>📅</span>Hari ini</button>
  <button data-go="home" class="home ${on==='home'?'on':''}"><span><i>🏠</i></span>Home</button>
  <button data-go="sos" class="${on==='sos'?'on':''}"><span>🆘</span>SOS</button></nav>`;
}
function paint(html, on){
  app.innerHTML = html + nav(on); hydrate();
  $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  const me = $('#me'); if (me) me.onclick = profileSheet;
}
const go = h => { if (location.hash === '#'+h) route(); else location.hash = h; };
function route(){
  if (!USER) return;
  closeSheet();
  const [page, a, b] = (location.hash.slice(1) || 'today').split('/');
  scrollTo(0,0);
  (PAGES[page] || PAGES.today)(a, b);
}
function sheet(html){ layer.innerHTML = `<div class="sheet">${html}<button class="btn ghost wide" id="close">Tutup</button></div>`; $('#close').onclick = closeSheet; hydrate(layer); }
function closeSheet(){ layer.innerHTML = ''; }

/* ---------- Beranda ---------- */
const FEATURES = [
  ['journal','📝',"How's Today?",'Tulis jurnal'], ['moments','📸','Save a moment','Polaroid kenangan'],
  ['who','🪪','Who am I?','Biodata & orang terpercaya'], ['letters','💌','Letters to myself','Surat untukku'],
  ['meds','💊','Medication log','Obat & jadwal'], ['therapy','🎨','Therapy','Gambar, lukis, musik'],
  ['sos','🆘','SOS grounding','Saat bingung atau cemas']];
const dayOf = i => i.data.date || ymd(new Date(i.created_at));
const ACTS = ['journal','moment','letter','art','grounding'];
const medSlots = day => list('med').filter(m => m.data.active !== false).flatMap(m => m.data.times.map(t => ({m, t, taken:(m.data.taken?.[day]||[]).includes(t)})));
const doneCount = day => ITEMS.filter(i => ACTS.includes(i.type) && dayOf(i)===day).length + list('med').reduce((n,m)=>n+(m.data.taken?.[day]?.length||0),0);
let overview = 'day';
function today(){
  const now = new Date(), t = ymd(now);
  const week = [...Array(7)].map((_,i) => { const d = new Date(now); d.setDate(now.getDate()-now.getDay()+i); return d; });
  const count = (type, days) => list(type).filter(i => days.includes(dayOf(i))).length;
  const days = overview==='day' ? [t] : week.map(d=>ymd(d));
  const slots = medSlots(t), max = Math.max(1, ...week.map(d=>doneCount(ymd(d))));
  const goals = [['Tulis jurnal', count('journal',[t])>0], ['Simpan satu momen', count('moment',[t])>0],
    ['Latihan grounding', count('grounding',[t])>0], ...(slots.length?[[`Obat (${slots.filter(s=>s.taken).length}/${slots.length})`, slots.every(s=>s.taken)]]:[])];
  const pct = Math.round(goals.filter(g=>g[1]).length/goals.length*100);
  paint(`${header()}
  <div class="card tint"><h3 style="margin-bottom:10px">Hari ini, ${niceDate(t,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</h3>
    <div class="week">${week.map(d=>`<div class="day ${ymd(d)===t?'on':''}">${d.toLocaleDateString('id-ID',{weekday:'short'})}<b>${d.getDate()}</b></div>`).join('')}</div></div>
  <h2>Overview</h2>
  <div class="tabs"><button data-ov="day" class="${overview==='day'?'on':''}">Daily</button><button data-ov="week" class="${overview==='week'?'on':''}">Weekly</button></div>
  <div class="stats"><div class="stat"><b>${count('journal',days)}</b>Jurnal</div><div class="stat"><b>${count('moment',days)}</b>Momen</div><div class="stat"><b>${days.reduce((n,d)=>n+list('med').reduce((k,m)=>k+(m.data.taken?.[d]?.length||0),0),0)}</b>Obat diminum</div></div>
  ${overview==='week'?`<div class="card" style="margin-top:10px"><h3>Aktivitas minggu ini</h3><div class="bars">${week.map(d=>`<div class="bar"><i style="height:${doneCount(ymd(d))/max*85}%"></i>${d.toLocaleDateString('id-ID',{weekday:'short'})}</div>`).join('')}</div></div>`:''}
  <h2>Kartu fitur</h2><div class="strip">${FEATURES.map(f=>`<button class="tile" data-go="${f[0]}"><div class="ico">${f[1]}</div>${f[2]}</button>`).join('')}</div>
  <h2>Daily progress</h2><div class="card row" style="flex-wrap:nowrap;gap:18px"><div class="ring" style="--p:${pct}%"><span>${pct}%</span></div><div>${goals.map(g=>`<div class="check ${g[1]?'done':''}"><b>${g[1]?'✓':''}</b>${g[0]}</div>`).join('')}</div></div>
  <p class="mute">Tidak harus 100%. Satu langkah kecil juga cukup.</p>`, 'today');
  $$('[data-ov]').forEach(b => b.onclick = () => { overview = b.dataset.ov; today(); });
}
function home(){
  paint(`${header()}<h2 style="margin-top:0">Fitur</h2><div class="grid2">${FEATURES.map(f=>`<button class="feature ${f[0]==='sos'?'sos':''}" data-go="${f[0]}"><div class="ico">${f[1]}</div>${f[2]}<small>${f[3]}</small></button>`).join('')}</div>`, 'home');
}

/* ---------- Profil ---------- */
function profileSheet(){
  const p = one('profile'); let photo = p.photo;
  sheet(`<h2 style="margin-top:0">Profil</h2><p class="mute">${esc(USER.email)}</p>
  <form id="pf"><div id="pv">${photo?`<img class="photo" ${src(photo)} alt="Foto profil">`:''}</div>
  <label class="field">Foto profil<input type="file" accept="image/*" id="pfile"></label>
  <button type="button" class="btn small danger" id="pdel">Hapus foto</button>
  <label class="field" style="margin-top:12px">Nama panggilan<input name="nick" required maxlength="24" value="${esc(p.nickname)}"></label>
  <label class="field">Password baru (kosongkan kalau tidak diganti)<input name="pass" type="password" minlength="6" autocomplete="new-password"></label>
  <button class="btn wide">Simpan profil</button></form>
  <button class="btn ghost wide" id="backup">Unduh cadangan semua data</button>
  <button class="btn ghost wide" id="notif">Izinkan notifikasi pengingat</button>
  <button class="btn ghost wide" id="out">Keluar</button>
  <button class="btn danger wide" id="wipe">Hapus akun & semua data</button>`);
  $('#pfile').onchange = async e => { try { photo = await shrink(e.target.files[0], 600); $('#pv').innerHTML = `<img class="photo" src="${photo}" alt="Foto profil">`; } catch(err){ fail(err); } };
  $('#pdel').onclick = () => { photo = null; $('#pv').innerHTML=''; };
  $('#pf').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target);
    try { const next = await persist(photo); await saveOne('profile', {...p, nickname:f.get('nick').trim()||p.nickname, photo:next});
      if (p.photo && p.photo !== next) await dropPhotos([p.photo]);
      if (f.get('pass')) await DB.setPassword(f.get('pass'));
      route(); toast('Profil tersimpan.'); } catch(err){ fail(err); } };
  $('#backup').onclick = backup;
  $('#notif').onclick = async () => { if (!('Notification' in window)) return toast('Browser ini belum mendukung notifikasi.'); toast((await Notification.requestPermission())==='granted'?'Notifikasi diizinkan.':'Notifikasi tidak diizinkan.'); };
  $('#out').onclick = async () => { try { await DB.signOut(); location.hash=''; location.reload(); } catch(e){ fail(e); } };
  $('#wipe').onclick = async () => { if (prompt('Semua jurnal, foto, dan surat akan hilang permanen. Ketik HAPUS untuk lanjut.') !== 'HAPUS') return;
    try { await DB.deleteAccount(); Object.keys(localStorage).filter(k=>k.startsWith('draft:')).forEach(k=>localStorage.removeItem(k)); location.hash=''; location.reload(); } catch(e){ fail(e); } };
}
async function backup(){
  toast('Menyiapkan cadangan…', 20000);
  try {
    const photos = {};
    const collect = async v => {
      if (typeof v === 'string' && (v.startsWith('local/') || v.startsWith(USER.id+'/'))) {
        const u = await DB.url(v), b = await (await fetch(u)).blob();
        photos[v] = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
      } else if (v && typeof v === 'object') for (const x of Object.values(v)) await collect(x);
    };
    for (const i of ITEMS) await collect(i.data);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({exported:new Date().toISOString(), items:ITEMS, photos})], {type:'application/json'}));
    a.download = `cadangan-temaningat-${ymd()}.json`; a.click(); toast('Cadangan terunduh. Simpan di tempat aman ya.');
  } catch(e){ fail(e); }
}

/* ---------- Pengingat obat (hanya saat aplikasi terbuka) ---------- */
const reminded = new Set();
function startReminders(){
  const tick = () => {
    const g = $('#greet'); if (g) g.textContent = greeting()+',';
    const now = new Date(), day = ymd(now), hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    medSlots(day).filter(s => !s.taken && s.t === hm).forEach(s => {
      const key = day+s.m.id+s.t; if (reminded.has(key)) return; reminded.add(key);
      const text = `Waktunya ${s.m.data.name} ${s.m.data.dose||''}`;
      toast('💊 '+text, 15000);
      try { if (Notification.permission === 'granted') new Notification('TemanIngat', {body:text, icon:'icon.svg'}); } catch {}
    });
  };
  tick(); setInterval(tick, 20000);
}

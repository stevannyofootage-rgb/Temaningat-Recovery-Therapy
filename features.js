// Semua fitur.
const empty = text => `<div class="empty">${MASCOT}<p class="mute">${text}</p></div>`;
const confirmDel = what => confirm(`Hapus ${what}? Ini tidak bisa dibatalkan.`);
// Cegah simpan dobel saat tombol ditekan berkali-kali.
function onSubmit(form, fn){ let busy=false; form.onsubmit = async e => { e.preventDefault(); if (busy) return; busy=true; try { await fn(new FormData(form)); } catch(err){ fail(err); } busy=false; }; }

/* ---------- How's Today? (jurnal) ---------- */
const strip = html => new DOMParser().parseFromString(String(html||'').replace(/<(br|\/div|\/p)[^>]*>/gi,' $&'),'text/html').body.textContent || '';
function clean(html){
  const doc = new DOMParser().parseFromString(String(html||''),'text/html');
  const tags = ['B','I','U','DIV','P','BR','SPAN','FONT','STRONG','EM'], css = ['color','font-family','font-size','font-weight','font-style','text-decoration','text-decoration-line'];
  const walk = node => [...node.childNodes].forEach(c => {
    if (c.nodeType === 3) return;
    if (c.nodeType !== 1 || ['SCRIPT','STYLE','IFRAME','OBJECT','SVG','TEMPLATE'].includes(c.tagName.toUpperCase())) return c.remove();
    walk(c);
    if (!tags.includes(c.tagName)) return c.replaceWith(...c.childNodes);
    const keep = css.map(p => [p, c.style.getPropertyValue(p)]).filter(x => x[1] && !/url|expression/i.test(x[1]));
    [...c.attributes].forEach(a => { if (!['face','size','color'].includes(a.name)) c.removeAttribute(a.name); });
    keep.forEach(([p,v]) => c.style.setProperty(p,v));
  });
  walk(doc.body); return doc.body.innerHTML;
}
const STICKERS = ['🌷','☁️','⭐','🌙','🍀','🫶','🌈','🐣'];
function journal(id){
  if (id) return journalEdit(id);
  paint(`${subHeader("How's Today?")}<a class="btn wide" href="#journal/new">+ Tulis jurnal baru</a>${readDraft('journal:new')?'<p class="banner" style="margin-top:10px">Ada draf yang belum disimpan. Tekan tombol di atas untuk melanjutkan.</p>':''}
  <input class="search" id="q" placeholder="Cari judul atau isi…" aria-label="Cari jurnal" style="margin:10px 0 14px"><div id="rows"></div>`, 'home');
  const draw = () => { const q = $('#q').value.toLowerCase();
    const rows = list('journal').filter(j => (j.data.title+' '+strip(j.data.html)).toLowerCase().includes(q));
    $('#rows').innerHTML = rows.map(j => `<a href="#journal/${j.id}" class="card item" style="color:inherit;text-decoration:none">${j.data.photos?.[0]?`<img class="thumb" ${src(j.data.photos[0])} alt="">`:'<div class="ico" style="margin:0">📝</div>'}<div class="grow"><h3>${esc(j.data.sticker||'')} ${esc(j.data.title||'Tanpa judul')}</h3><div class="mute">${niceDate(j.data.date)} · ${esc(strip(j.data.html).slice(0,60))}</div></div></a>`).join('') || empty(q?'Tidak ketemu.':'Belum ada jurnal. Satu kalimat juga boleh.');
    hydrate($('#rows')); };
  $('#q').oninput = draw; draw();
}
function journalEdit(id){
  const old = id!=='new' && get(id); if (id!=='new' && !old) return go('journal');
  const key = 'journal:'+id, draft = readDraft(key);
  const d = draft || (old ? structuredClone(old.data) : {title:'', html:'', sticker:'', photos:[], date:ymd()});
  paint(`${subHeader(old?'Edit jurnal':'Jurnal baru','#journal')}
  <p class="mute" id="status">${draft?'Draf dipulihkan dari perangkat ini.':'Draf tersimpan otomatis di perangkat ini.'}</p>
  <label class="field">Judul<input id="title" value="${esc(d.title)}"></label>
  <div class="toolbar"><select id="font" aria-label="Font"><option value="">Font</option><option>Urbanist</option><option>Lora</option><option>Caveat</option><option>monospace</option></select>
  <select id="size" aria-label="Ukuran"><option value="">Ukuran</option><option value="2">Kecil</option><option value="3">Normal</option><option value="5">Besar</option><option value="6">Sangat besar</option></select>
  <input type="color" id="color" value="#242142" aria-label="Warna teks" style="width:48px;padding:4px"><button data-cmd="bold"><b>B</b></button><button data-cmd="italic"><i>I</i></button><button data-cmd="underline"><u>U</u></button></div>
  <div class="editor" id="ed" contenteditable="true" role="textbox" aria-label="Isi jurnal">${clean(d.html)}</div>
  <label class="field">Tambah foto (boleh banyak)<input type="file" id="files" accept="image/*" multiple></label><div class="strip" id="photos"></div>
  <h3 style="margin:10px 0 4px">Stiker <span class="mute">(satu per jurnal)</span></h3><div class="row stickers">${STICKERS.map(s=>`<button data-st="${s}" class="${d.sticker===s?'on':''}">${s}</button>`).join('')}</div>
  <button class="btn wide" id="save">Simpan jurnal</button>
  ${draft?'<button class="btn ghost wide" id="drop">Buang draf</button>':''}${old?'<button class="btn danger wide" id="del">Hapus jurnal</button>':''}`, 'home');
  const ed = $('#ed');
  const keep = () => { d.title = $('#title').value; d.html = ed.innerHTML; if (writeDraft(key, d)) $('#status').textContent = 'Draf tersimpan di perangkat ini. Tekan Simpan agar masuk akun.'; };
  let range;
  document.onselectionchange = () => { const s = getSelection(); if (s.rangeCount && ed.contains(s.anchorNode)) range = s.getRangeAt(0).cloneRange(); };
  const cmd = (name, val) => { ed.focus(); if (range) { const s = getSelection(); s.removeAllRanges(); s.addRange(range); } document.execCommand('styleWithCSS', false, name!=='fontSize'); document.execCommand(name, false, val); keep(); };
  $$('[data-cmd]').forEach(b => { b.onmousedown = e => e.preventDefault(); b.onclick = () => cmd(b.dataset.cmd); });
  $('#font').onchange = e => { if (e.target.value) cmd('fontName', e.target.value); e.target.value=''; };
  $('#size').onchange = e => { if (e.target.value) cmd('fontSize', e.target.value); e.target.value=''; };
  $('#color').onchange = e => cmd('foreColor', e.target.value);
  ed.oninput = $('#title').oninput = keep;
  ed.onpaste = e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); };
  const photos = () => {
    $('#photos').innerHTML = d.photos.map((p,i) => `<div class="slide"><img ${src(p)} alt="Foto ${i+1}"><div class="row">${i?`<button data-left="${i}" aria-label="Geser ke kiri">‹</button>`:''}<button data-rm="${i}" aria-label="Hapus foto">✕</button></div></div>`).join('');
    hydrate($('#photos'));
    $$('[data-rm]').forEach(b => b.onclick = () => { d.photos.splice(+b.dataset.rm,1); photos(); keep(); });
    $$('[data-left]').forEach(b => b.onclick = () => { const i=+b.dataset.left; [d.photos[i-1],d.photos[i]]=[d.photos[i],d.photos[i-1]]; photos(); keep(); });
  };
  photos();
  $('#files').onchange = async e => { try { for (const f of e.target.files) d.photos.push(await shrink(f)); photos(); keep(); } catch(err){ fail(err); } e.target.value=''; };
  $$('[data-st]').forEach(b => b.onclick = () => { d.sticker = d.sticker===b.dataset.st ? '' : b.dataset.st; $$('[data-st]').forEach(x=>x.classList.toggle('on', x.dataset.st===d.sticker)); keep(); });
  let busy = false;
  $('#save').onclick = async () => {
    if (busy) return; busy = true; toast('Menyimpan…');
    try {
      const saved = []; for (const p of d.photos) saved.push(await persist(p));
      const before = old?.data?.photos || [];
      await save('journal', {title:$('#title').value.trim(), html:clean(ed.innerHTML), sticker:d.sticker, photos:saved, date:d.date}, old?.id);
      await dropPhotos(before.filter(p => !saved.includes(p)));
      clearDraft(key); go('journal'); toast('Jurnal tersimpan.');
    } catch(err){ fail(err); busy = false; }
  };
  if (draft) $('#drop').onclick = () => { clearDraft(key); route(); };
  if (old) $('#del').onclick = async () => { if (!confirmDel('jurnal ini')) return; try { const p = old.data.photos||[]; await remove(old.id); await dropPhotos(p); clearDraft(key); go('journal'); } catch(e){ fail(e); } };
}

/* ---------- Form sederhana dengan satu foto (momen & terapi) ---------- */
function photoForm({item, type, html, build, after}){
  let photo = item?.data.photo || null;
  sheet(`<form id="f">${html}<div id="pv">${photo?`<img class="photo" ${src(photo)} alt="">`:''}</div>
    <label class="field">Foto<input type="file" accept="image/*" id="file"></label><button class="btn wide">Simpan</button></form>
    ${item?'<button class="btn danger wide" id="del">Hapus</button>':''}`);
  $('#file').onchange = async e => { try { photo = await shrink(e.target.files[0]); $('#pv').innerHTML = `<img class="photo" src="${photo}" alt="">`; } catch(err){ fail(err); } };
  onSubmit($('#f'), async f => {
    if (!photo) return toast('Pilih fotonya dulu ya.');
    const next = await persist(photo), before = item?.data.photo;
    await save(type, {...build(f), photo:next}, item?.id);
    if (before && before !== next) await dropPhotos([before]);
    closeSheet(); after(); toast('Tersimpan.');
  });
  if (item) $('#del').onclick = async () => { if (!confirmDel('ini')) return; try { await remove(item.id); await dropPhotos([item.data.photo]); closeSheet(); after(); } catch(e){ fail(e); } };
}

/* ---------- Save a moment ---------- */
function moments(folder='all'){
  const folders = list('folder').reverse(), current = get(folder);
  const rows = list('moment').filter(m => folder==='all' || m.data.folderId===folder).sort((a,b)=>b.data.date.localeCompare(a.data.date));
  paint(`${subHeader('Save a moment')}
  <div class="strip"><a class="chip ${!current?'on':''}" href="#moments" style="color:${!current?'#fff':'inherit'};text-decoration:none">Semua</a>
  ${folders.map(f=>`<a class="chip ${f.id===folder?'on':''}" href="#moments/${f.id}" style="color:${f.id===folder?'#fff':'inherit'};text-decoration:none">📁 ${esc(f.data.name)}</a>`).join('')}<button class="chip" id="nf">+ Folder</button></div>
  ${current?'<div class="row" style="margin-top:8px"><button class="btn ghost small" id="rf">Ubah nama folder</button><button class="btn danger small" id="df">Hapus folder</button></div>':''}
  <button class="btn wide" id="add" style="margin-bottom:18px">+ Simpan momen</button>
  <div class="grid2">${rows.map(m=>`<button class="polaroid" data-id="${m.id}"><img ${src(m.data.photo)} alt=""><p>${esc(m.data.title)}</p><small>${niceDate(m.data.date)}</small></button>`).join('')}</div>
  ${rows.length?'':empty('Belum ada momen di sini.')}`, 'home');
  const form = item => {
    const m = item?.data || {date:ymd(), folderId:current?.id||''};
    photoForm({item, type:'moment', after:route,
      html:`<label class="field">Judul<input name="title" required value="${esc(m.title)}"></label><label class="field">Tanggal<input type="date" name="date" required value="${esc(m.date)}"></label>
      <label class="field">Folder<select name="folderId"><option value="">Tanpa folder</option>${folders.map(f=>`<option value="${f.id}" ${f.id===m.folderId?'selected':''}>${esc(f.data.name)}</option>`).join('')}</select></label>
      <label class="field">Cerita<textarea name="story">${esc(m.story)}</textarea></label>`,
      build:f => ({title:f.get('title'), date:f.get('date'), folderId:f.get('folderId'), story:f.get('story')})});
  };
  $('#add').onclick = () => form();
  $$('[data-id]').forEach(b => b.onclick = () => { const m = get(b.dataset.id);
    sheet(`<div class="polaroid" style="transform:none"><img ${src(m.data.photo)} alt=""><p>${esc(m.data.title)}</p><small>${niceDate(m.data.date)}</small></div><p class="card" style="margin-top:12px;white-space:pre-wrap">${esc(m.data.story)||'Belum ada cerita.'}</p><button class="btn wide" id="edit">Edit</button>`);
    $('#edit').onclick = () => form(m); });
  $('#nf').onclick = async () => { const name = prompt('Nama folder baru:')?.trim(); if (!name) return; try { const f = await save('folder',{name}); go('moments/'+f.id); } catch(e){ fail(e); } };
  if (current) {
    $('#rf').onclick = async () => { const name = prompt('Nama baru:', current.data.name)?.trim(); if (!name) return; try { await save('folder',{name},current.id); route(); } catch(e){ fail(e); } };
    $('#df').onclick = async () => { if (!confirm('Hapus folder ini? Foto di dalamnya TIDAK ikut terhapus, hanya pindah ke "Semua".')) return;
      try { for (const m of list('moment').filter(m=>m.data.folderId===current.id)) await save('moment',{...m.data, folderId:''}, m.id); await remove(current.id); go('moments'); } catch(e){ fail(e); } };
  }
}

/* ---------- Who am I? ---------- */
const BIO = [['fullName','Nama lengkap'],['birth','Tanggal lahir','date'],['birthplace','Tempat lahir'],['address','Alamat rumah','area'],['phone','Nomor HP-ku','tel'],['blood','Golongan darah'],['allergy','Alergi'],['condition','Kondisi kesehatan','area'],['doctor','Psikolog / psikiater (nama & nomor)'],['job','Pekerjaan / sekolah'],['likes','Hal yang aku suka','area'],['story','Hal penting tentang hidupku','area']];
const wa = phone => phone.replace(/\D/g,'').replace(/^0/,'62');
const contactCard = (c,i,edit) => `<div class="card"><h3>${esc(c.name)} <span class="mute">${esc(c.relation)}</span></h3><p>${esc(c.phone)}</p><div class="row" style="margin-top:8px"><a class="btn small" href="tel:${esc(c.phone.replace(/[^\d+]/g,''))}">Telepon</a><a class="btn ghost small" href="https://wa.me/${wa(c.phone)}" target="_blank" rel="noopener">WhatsApp</a>${edit?`<button class="btn danger small" data-rmc="${i}">Hapus</button>`:''}</div></div>`;
function who(edit){
  const w = one('whoami'), trusted = w.trusted || [];
  if (edit) {
    let photo = w.photo;
    paint(`${subHeader('Edit biodata','#who')}<form id="f"><div id="pv">${photo?`<img class="photo" ${src(photo)} alt="">`:''}</div><label class="field">Foto diriku<input type="file" accept="image/*" id="file"></label>
    ${BIO.map(([k,l,t])=>`<label class="field">${l}${t==='area'?`<textarea name="${k}">${esc(w[k])}</textarea>`:`<input name="${k}" type="${t||'text'}" value="${esc(w[k])}">`}</label>`).join('')}<button class="btn wide">Simpan</button></form>`, 'home');
    $('#file').onchange = async e => { try { photo = await shrink(e.target.files[0]); $('#pv').innerHTML=`<img class="photo" src="${photo}" alt="">`; } catch(err){ fail(err); } };
    onSubmit($('#f'), async f => { const next = await persist(photo); await saveOne('whoami', {...one('whoami'), ...Object.fromEntries(BIO.map(([k])=>[k,f.get(k)])), photo:next});
      if (w.photo && w.photo!==next) await dropPhotos([w.photo]); go('who'); toast('Tersimpan.'); });
    return;
  }
  paint(`${subHeader('Who am I?')}${w.photo?`<img class="photo" ${src(w.photo)} alt="Foto diriku">`:''}
  <div class="card tint"><h3>Namaku ${esc(w.fullName || one('profile').nickname)}</h3><p>Aku aman membaca ini pelan-pelan.</p></div>
  <div class="card">${BIO.filter(([k])=>w[k]).map(([k,l,t])=>`<p style="margin-bottom:10px;white-space:pre-wrap"><span class="mute">${l}</span><br>${esc(t==='date'?niceDate(w[k]):w[k])}</p>`).join('') || '<p class="mute">Belum diisi. Isi saat kamu merasa tenang, boleh dibantu orang yang kamu percaya.</p>'}</div>
  <a class="btn wide" href="#who/edit">Edit biodata</a>
  <h2>Orang yang aku percaya</h2>${trusted.map((c,i)=>contactCard(c,i,true)).join('')}
  <form id="tf" class="card"><label class="field">Nama<input name="name" required></label><label class="field">Hubungan<input name="relation" placeholder="Ibu, kakak, sahabat…"></label><label class="field">Nomor HP<input name="phone" type="tel" required></label><button class="btn wide">+ Tambah orang</button></form>`, 'home');
  onSubmit($('#tf'), async f => { await saveOne('whoami', {...w, trusted:[...trusted, Object.fromEntries(f)]}); route(); });
  $$('[data-rmc]').forEach(b => b.onclick = async () => { if (!confirmDel('kontak ini')) return; try { await saveOne('whoami', {...w, trusted:trusted.filter((_,i)=>i!==+b.dataset.rmc)}); route(); } catch(e){ fail(e); } });
}

/* ---------- Letters to myself ---------- */
function letters(id){
  if (!id) return paint(`${subHeader('Letters to myself')}<a class="btn wide" href="#letters/new" style="margin-bottom:14px">+ Tulis surat</a>${readDraft('letter:new')?'<p class="banner">Ada draf surat baru yang belum disimpan.</p>':''}
    ${list('letter').map(l=>`<a class="card letter item" href="#letters/${l.id}" style="color:inherit;text-decoration:none"><div class="ico" style="margin:0">💌</div><div class="grow"><h3>${esc(l.data.title||'Tanpa judul')}</h3><div class="mute">${niceDate(l.data.date)}${l.data.draft?' · Draf':''}</div></div></a>`).join('') || empty('Tulis sesuatu untuk dirimu di hari lain.')}`, 'home');
  const old = id!=='new' && get(id); if (id!=='new' && !old) return go('letters');
  const key = 'letter:'+id, draft = readDraft(key), d = draft || old?.data || {title:'',body:'',date:ymd()};
  paint(`${subHeader(old?'Suratku':'Surat baru','#letters')}<p class="mute">${draft?'Draf dipulihkan dari perangkat ini.':'Draf tersimpan otomatis di perangkat ini.'}</p>
  <label class="field">Judul<input id="t" value="${esc(d.title)}"></label><label class="field">Isi surat<textarea id="b" class="letter" rows="14" placeholder="Hai, ini aku…">${esc(d.body)}</textarea></label>
  <button class="btn wide" data-s="0">Simpan surat</button><button class="btn ghost wide" data-s="1">Simpan sebagai draf di akun</button>${old?'<button class="btn danger wide" id="del">Hapus surat</button>':''}`, 'home');
  $('#t').oninput = $('#b').oninput = () => writeDraft(key, {title:$('#t').value, body:$('#b').value, date:d.date});
  let busy=false;
  $$('[data-s]').forEach(btn => btn.onclick = async () => { if (busy) return; busy=true;
    try { await save('letter', {title:$('#t').value, body:$('#b').value, date:d.date, draft:btn.dataset.s==='1'}, old?.id); clearDraft(key); go('letters'); toast('Surat tersimpan.'); } catch(e){ fail(e); busy=false; } });
  if (old) $('#del').onclick = async () => { if (!confirmDel('surat ini')) return; try { await remove(old.id); clearDraft(key); go('letters'); } catch(e){ fail(e); } };
}

/* ---------- Medication log ---------- */
function meds(){
  const day = ymd(), slots = medSlots(day).sort((a,b)=>a.t.localeCompare(b.t));
  paint(`${subHeader('Medication log')}<p class="banner">Pengingat hanya berbunyi saat aplikasi ini terbuka. Untuk obat penting, pasang juga alarm di HP.</p>
  <h2>Jadwal hari ini</h2>${slots.map((s,i)=>`<div class="card item"><div class="ico" style="margin:0">💊</div><div class="grow"><h3>${s.t} · ${esc(s.m.data.name)}</h3><div class="mute">${esc(s.m.data.dose)} · ${s.taken?'Sudah diminum':'Belum'}</div></div><button class="btn small ${s.taken?'ghost':''}" data-take="${i}">${s.taken?'Batalkan':'Minum ✓'}</button></div>`).join('') || '<p class="mute">Belum ada jadwal.</p>'}
  <h2>Daftar obat</h2>${list('med').map(m=>`<button class="card item" data-med="${m.id}"><div class="grow"><h3>${esc(m.data.name)} <span class="mute">${esc(m.data.dose)}</span></h3><div class="mute">${m.data.times.join(', ')} · ${m.data.active===false?'Dihentikan':'Aktif'}</div>${m.data.note?`<div>${esc(m.data.note)}</div>`:''}</div>✎</button>`).join('')}
  <button class="btn wide" id="add">+ Tambah obat</button>`, 'home');
  $$('[data-take]').forEach(b => b.onclick = async () => { const s = slots[+b.dataset.take], taken = {...(s.m.data.taken||{})}; const set = new Set(taken[day]||[]);
    if (s.taken) set.delete(s.t); else if (!confirm(`Catat ${s.m.data.name} jam ${s.t} sudah diminum?`)) return; else set.add(s.t);
    taken[day] = [...set]; try { await save('med', {...s.m.data, taken}, s.m.id); route(); } catch(e){ fail(e); } });
  const form = item => {
    const m = item?.data || {times:['08:00']};
    sheet(`<form id="f"><label class="field">Nama obat<input name="name" required value="${esc(m.name)}"></label><label class="field">Dosis (sesuai resep)<input name="dose" value="${esc(m.dose)}"></label>
    <label class="field">Jam minum (pisahkan dengan koma)<input name="times" required value="${m.times.join(', ')}" placeholder="08:00, 20:00"></label>
    <label class="field">Status<select name="active"><option value="1">Aktif</option><option value="0" ${m.active===false?'selected':''}>Dihentikan</option></select></label>
    <label class="field">Catatan<textarea name="note">${esc(m.note)}</textarea></label><button class="btn wide">Simpan</button></form>${item?'<button class="btn danger wide" id="del">Hapus obat</button>':''}`);
    onSubmit($('#f'), async f => { const times = f.get('times').split(',').map(x=>x.trim().replace('.',':').padStart(5,'0'));
      if (!times.every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) return toast('Tulis jam seperti 08:00 ya.');
      await save('med', {name:f.get('name'), dose:f.get('dose'), times:[...new Set(times)], active:f.get('active')==='1', note:f.get('note'), taken:m.taken||{}}, item?.id); closeSheet(); route(); });
    if (item) $('#del').onclick = async () => { if (!confirmDel('obat ini beserta riwayatnya')) return; try { await remove(item.id); closeSheet(); route(); } catch(e){ fail(e); } };
  };
  $('#add').onclick = () => form();
  $$('[data-med]').forEach(b => b.onclick = () => form(get(b.dataset.med)));
}

/* ---------- Therapy ---------- */
const ART = {draw:['✏️','Menggambar'], paint:['🖌️','Melukis'], color:['🖍️','Mewarnai']};
function therapy(kind){
  if (kind==='music') return music();
  if (!ART[kind]) return paint(`${subHeader('Therapy')}<div class="grid2">${Object.entries(ART).map(([k,v])=>`<button class="feature" data-go="therapy/${k}"><div class="ico">${v[0]}</div>${v[1]}<small>Unggah karyamu</small></button>`).join('')}<button class="feature" data-go="therapy/music"><div class="ico">🎧</div>Musik<small>Hujan, piano, Spotify, YouTube</small></button></div>`, 'home');
  const rows = list('art').filter(a=>a.data.kind===kind);
  paint(`${subHeader(ART[kind][1],'#therapy')}<button class="btn wide" id="add" style="margin-bottom:14px">+ Unggah karya</button>
  ${rows.map(a=>`<button class="card" data-id="${a.id}" style="width:100%;text-align:left"><img class="photo" ${src(a.data.photo)} alt="Karya"><p style="white-space:pre-wrap">${esc(a.data.note)}</p><p class="mute">${niceDate(a.data.date)}</p></button>`).join('') || empty('Belum ada karya. Tidak perlu bagus, yang penting milikmu.')}`, 'home');
  const form = item => photoForm({item, type:'art', after:route,
    html:`<label class="field">Keterangan (satu paragraf)<textarea name="note" maxlength="800">${esc(item?.data.note)}</textarea></label>`,
    build:f => ({kind, note:f.get('note').replace(/\s*\n+\s*/g,' ').trim(), date:item?.data.date||ymd()})});
  $('#add').onclick = () => form();
  $$('[data-id]').forEach(b => b.onclick = () => form(get(b.dataset.id)));
}

// Suara dibuat langsung oleh browser: tanpa file, tanpa internet.
const Sound = (() => {
  let ctx, stopper, now = null;
  const noise = (c, brown) => { const b = c.createBuffer(1, c.sampleRate*4, c.sampleRate), d = b.getChannelData(0); let last=0;
    for (let i=0;i<d.length;i++){ const w=Math.random()*2-1; if (brown){ last=(last+.02*w)/1.02; d[i]=last*3.5; } else d[i]=w; }
    const s=c.createBufferSource(); s.buffer=b; s.loop=true; return s; };
  function play(kind){
    stop(); ctx = ctx || new (window.AudioContext||window.webkitAudioContext)(); ctx.resume(); const c=ctx, out=c.createGain(); out.gain.value=.5; out.connect(c.destination);
    const nodes=[]; let timer;
    const chain = (...n) => { n.reduce((a,b)=>(a.connect(b),b)).connect(out); };
    const filter = (type,f) => { const x=c.createBiquadFilter(); x.type=type; x.frequency.value=f; return x; };
    if (kind==='rain'){ const s=noise(c); chain(s, filter('highpass',500), filter('lowpass',5000)); out.gain.value=.18; s.start(); nodes.push(s); }
    if (kind==='waves'){ const s=noise(c,true), g=c.createGain(), l=c.createOscillator(), la=c.createGain(); g.gain.value=.5; l.frequency.value=.11; la.gain.value=.4; l.connect(la).connect(g.gain); chain(s, filter('lowpass',700), g); s.start(); l.start(); nodes.push(s,l); }
    if (kind==='calm'){ [174,261,348].forEach((f,i)=>{ const o=c.createOscillator(), g=c.createGain(); o.frequency.value=f; g.gain.value=.12/(i+1); chain(o,g); o.start(); nodes.push(o); }); }
    if (kind==='piano'){ const scale=[261.6,293.7,329.6,392,440,523.3,587.3];
      const note=()=>{ const o=c.createOscillator(), g=c.createGain(), t=c.currentTime; o.type='triangle'; o.frequency.value=scale[Math.random()*scale.length|0]; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.35,t+.02); g.gain.exponentialRampToValueAtTime(.001,t+3); chain(o,g); o.start(t); o.stop(t+3.1); };
      note(); timer=setInterval(note,1300); }
    stopper=()=>{ clearInterval(timer); nodes.forEach(n=>n.stop()); out.disconnect(); }; now=kind;
  }
  function stop(){ stopper?.(); stopper=null; now=null; }
  return {play, stop, get now(){ return now; }};
})();
function embed(url){
  try { const u = new URL(url.trim()), host = u.hostname.replace(/^(www|m|music)\./,''), ok = /^[\w-]+$/;
    if (host==='youtu.be' || host==='youtube.com') { const list = u.searchParams.get('list');
      const v = host==='youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v') || u.pathname.match(/\/(?:shorts|live|embed)\/([\w-]+)/)?.[1];
      if (v && ok.test(v)) return {src:`https://www.youtube-nocookie.com/embed/${v}`, h:220};
      if (list && ok.test(list)) return {src:`https://www.youtube-nocookie.com/embed/videoseries?list=${list}`, h:220}; }
    if (host==='open.spotify.com') { const m = u.pathname.match(/\/(track|playlist|album|episode|show)\/(\w+)/); if (m) return {src:`https://open.spotify.com/embed/${m[1]}/${m[2]}`, h:m[1]==='track'?152:352}; }
  } catch {}
  return null;
}
function music(){
  const sounds = [['rain','🌧️','Suara hujan'],['piano','🎹','Piano lembut'],['waves','🌊','Ombak'],['calm','🫧','Nada tenang']];
  paint(`${subHeader('Musik relaksasi','#therapy')}<div class="grid2">${sounds.map(s=>`<button class="feature" data-snd="${s[0]}" style="${Sound.now===s[0]?'background:var(--soft)':''}"><div class="ico">${s[1]}</div>${s[2]}<small>${Sound.now===s[0]?'Sedang diputar · ketuk untuk stop':'Ketuk untuk putar'}</small></button>`).join('')}</div>
  <h2>Spotify / YouTube</h2><div class="row"><a class="btn ghost small" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=musik+relaksasi+hujan+piano">Cari di YouTube</a><a class="btn ghost small" target="_blank" rel="noopener" href="https://open.spotify.com/search/relaxing%20piano%20rain">Cari di Spotify</a></div>
  <form id="f" style="margin-top:10px"><label class="field">Nama<input name="name" required placeholder="Lagu yang menenangkan"></label><label class="field">Tempel link Spotify / YouTube<input name="url" type="url" required></label><button class="btn wide" style="margin-bottom:14px">+ Tambah</button></form>
  ${list('track').map(t=>{ const e = embed(t.data.url); return `<div class="card"><div class="row between" style="margin-bottom:8px"><h3>${esc(t.data.name)}</h3><button class="btn danger small" data-rmt="${t.id}">Hapus</button></div>${e?`<iframe src="${e.src}" height="${e.h}" allow="autoplay; encrypted-media; fullscreen" loading="lazy" title="${esc(t.data.name)}"></iframe>`:''}</div>`; }).join('')}`, 'home');
  $$('[data-snd]').forEach(b => b.onclick = () => { Sound.now===b.dataset.snd ? Sound.stop() : Sound.play(b.dataset.snd); route(); });
  onSubmit($('#f'), async f => { if (!embed(f.get('url'))) return toast('Link belum dikenali. Pakai link lagu, playlist, atau video.'); await save('track', Object.fromEntries(f)); route(); });
  $$('[data-rmt]').forEach(b => b.onclick = async () => { if (!confirmDel('lagu ini')) return; try { await remove(b.dataset.rmt); route(); } catch(e){ fail(e); } });
}

/* ---------- SOS grounding ---------- */
const STEPS = [[5,'benda yang kamu LIHAT','👀'],[4,'hal yang bisa kamu SENTUH','✋'],[3,'suara yang kamu DENGAR','👂'],[2,'aroma yang kamu CIUM','👃'],[1,'rasa di MULUT-mu','👅']];
function sos(step){
  const w = one('whoami'), nick = one('profile').nickname, now = new Date();
  if (step !== undefined) {
    const i = +step, s = STEPS[i];
    if (!s) {
      paint(`${subHeader('Selesai','#sos')}<div class="hero">${MASCOT}<h1>Kamu sudah kembali ke sini</h1><p>Pelan-pelan saja, ${esc(nick)}. Tidak perlu memaksa diri mengingat sekarang.</p></div><a class="btn wide" href="#sos">Kembali ke SOS</a>`, 'sos');
      if (!list('grounding').some(g=>g.data.date===ymd())) save('grounding',{date:ymd()}).catch(fail);
      return;
    }
    return paint(`${subHeader(`Langkah ${i+1} dari 5`,'#sos')}<div class="card tint" style="text-align:center"><div style="font-size:52px">${s[2]}</div><h1>Sebutkan ${s[0]} ${s[1]}</h1></div>
    ${[...Array(s[0])].map((_,n)=>`<label class="field">${n+1}.<input placeholder="Boleh ditulis, boleh diucapkan saja"></label>`).join('')}<a class="btn wide" href="#sos/${i+1}">Lanjut</a>`, 'sos');
  }
  const moment = list('moment'), m = moment[Math.random()*moment.length|0], letter = list('letter').find(l=>!l.data.draft);
  paint(`${subHeader('SOS grounding')}
  <div class="card tint"><h3>Kamu sedang di sini, sekarang.</h3><p>Namamu <b>${esc(w.fullName||nick)}</b>. Hari ini ${now.toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}, sekitar jam ${pad(now.getHours())}:${pad(now.getMinutes())}.</p><p style="margin-top:8px">Bingung atau lupa itu menakutkan. Kamu boleh berhenti dulu, duduk, dan minta ditemani.</p></div>
  <a class="btn wide" href="#sos/0">Mulai latihan 5-4-3-2-1</a>
  <h2>Kontak darurat</h2>${(w.trusted||[]).map((c,i)=>contactCard(c,i)).join('') || '<div class="card">Belum ada orang terpercaya. <a href="#who">Tambahkan di Who am I?</a></div>'}
  <div class="card"><h3>Bantuan 24 jam</h3><p class="mute">112 untuk darurat. 119 ekstensi 8 untuk krisis kesehatan jiwa (Healing119).</p><div class="row" style="margin-top:8px"><a class="btn small" href="tel:112">Telepon 112</a><a class="btn small" href="tel:119">Telepon 119, pilih 8</a><a class="btn ghost small" href="https://www.healing119.id" target="_blank" rel="noopener">healing119.id</a></div></div>
  <h2>Napas pelan</h2><div class="card"><div class="breath">Napas</div><p class="mute" style="text-align:center">Tarik saat lingkaran membesar, buang saat mengecil.</p></div>
  <h2>Bantu ingatan</h2>
  <a class="card item" href="#who" style="color:inherit;text-decoration:none"><div class="ico" style="margin:0">🪪</div><div class="grow"><h3>Baca siapa aku</h3><div class="mute">Biodata dan orang yang kamu percaya</div></div></a>
  ${m?`<div class="polaroid" style="margin:14px 0"><img ${src(m.data.photo)} alt=""><p>${esc(m.data.title)}</p><small>${niceDate(m.data.date)}</small><div>${esc(m.data.story)}</div></div>`:''}
  ${letter?`<a class="card letter item" href="#letters/${letter.id}" style="color:inherit;text-decoration:none"><div class="ico" style="margin:0">💌</div><div class="grow"><h3>Baca suratmu</h3><div class="mute">${esc(letter.data.title)}</div></div></a>`:''}
  <button class="btn ghost wide" data-go="therapy/music">Putar suara menenangkan</button>`, 'sos');
}

const PAGES = {today, home, journal, moments, who, letters, meds, therapy, sos};

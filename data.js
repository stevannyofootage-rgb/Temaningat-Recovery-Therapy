// Lapisan data: Supabase (online) atau IndexedDB (mode coba).
const CFG = window.CONFIG || {};
const DEMO = !(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
const uid = () => crypto.randomUUID ? crypto.randomUUID()
  : ([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));

const Local = (() => {
  let db;
  const open = () => db ? Promise.resolve(db) : new Promise((ok, no) => {
    const r = indexedDB.open('temaningat', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('items', {keyPath:'id'}); r.result.createObjectStore('photos'); };
    r.onsuccess = () => ok(db = r.result); r.onerror = () => no(r.error);
  });
  const run = async (store, mode, fn) => { const d = await open(); return new Promise((ok, no) => {
    const t = d.transaction(store, mode), req = fn(t.objectStore(store));
    t.oncomplete = () => ok(req.result); t.onerror = t.onabort = () => no(t.error);
  }); };
  return {
    user: async () => localStorage.getItem('demo-user') ? {id:'demo', email:localStorage.getItem('demo-user')} : null,
    signIn: async email => localStorage.setItem('demo-user', email),
    signUp: async email => localStorage.setItem('demo-user', email),
    google: async () => localStorage.setItem('demo-user', 'akun-google-coba'),
    signOut: async () => localStorage.removeItem('demo-user'),
    all: () => run('items','readonly', s => s.getAll()),
    put: row => run('items','readwrite', s => s.put(row)),
    del: id => run('items','readwrite', s => s.delete(id)),
    upload: async dataUrl => { const k = 'local/' + uid(); await run('photos','readwrite', s => s.put(dataUrl, k)); return k; },
    url: k => run('photos','readonly', s => s.get(k)),
    removePhoto: k => run('photos','readwrite', s => s.delete(k)),
    resetPassword: async () => {}, setPassword: async () => {},
    deleteAccount: async () => { await run('items','readwrite', s => s.clear()); await run('photos','readwrite', s => s.clear()); localStorage.clear(); }
  };
})();

const Cloud = () => {
  const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
  const must = r => { if (r.error) throw r.error; return r.data; };
  const urls = {};
  let me;
  const bucket = () => sb.storage.from('photos');
  const here = () => location.origin + location.pathname;
  sb.auth.onAuthStateChange(ev => { if (ev === 'PASSWORD_RECOVERY') setTimeout(async () => {
    const p = prompt('Tulis password baru (minimal 6 karakter):');
    if (p) { const r = await sb.auth.updateUser({password:p}); alert(r.error ? r.error.message : 'Password sudah diganti.'); }
  }, 0); });
  return {
    user: async () => (me = (await sb.auth.getSession()).data.session?.user || null),
    signIn: async (email, password) => must(await sb.auth.signInWithPassword({email, password})),
    signUp: async (email, password) => { const d = must(await sb.auth.signUp({email, password, options:{emailRedirectTo:here()}}));
      if (!d.session) throw new Error('Cek email kamu untuk konfirmasi, lalu masuk di sini.'); },
    google: async () => must(await sb.auth.signInWithOAuth({provider:'google', options:{redirectTo:here()}})),
    signOut: async () => must(await sb.auth.signOut()),
    all: async () => { let out = [], from = 0;
      for (;;) { const page = must(await sb.from('items').select('id,type,data,created_at,updated_at').order('created_at').order('id').range(from, from+999));
        out = out.concat(page); if (page.length < 1000) return out; from += 1000; } },
    put: async row => must(await sb.from('items').upsert({...row, user_id:me.id})),
    del: async id => must(await sb.from('items').delete().eq('id', id)),
    upload: async dataUrl => { const blob = await (await fetch(dataUrl)).blob(); const path = `${me.id}/${uid()}.jpg`;
      must(await bucket().upload(path, blob, {contentType:'image/jpeg'})); return path; },
    url: async path => urls[path] || (urls[path] = must(await bucket().createSignedUrl(path, 60*60*24)).signedUrl),
    removePhoto: async path => must(await bucket().remove([path])),
    resetPassword: async email => must(await sb.auth.resetPasswordForEmail(email, {redirectTo:here()})),
    setPassword: async password => must(await sb.auth.updateUser({password})),
    deleteAccount: async () => {
      for (;;) { const files = must(await bucket().list(me.id, {limit:100})); if (!files.length) break;
        must(await bucket().remove(files.map(f => `${me.id}/${f.name}`))); }
      must(await sb.rpc('delete_my_account')); await sb.auth.signOut({scope:'local'});
    }
  };
};
const DB = DEMO ? Local : Cloud();

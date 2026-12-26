/* Tokoku - logika aplikasi. Login Google + data online (Firebase Firestore), sinkron di semua perangkat. */
(function () {
'use strict';

/* =====================================================================
   1. PENYIMPANAN
   ===================================================================== */
var KEYS = { lama: 'sw3:data:real' };   /* data versi lama (sebelum online) yang mungkin ada di browser ini */
var mem = {};
function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; } }

var S = { db: null, user: null, view: 'dashboard', cart: [], kmode: 'eceran', k: { pembeli: '', diskon: '', bayar: 0 },
  ver: 0, cache: {}, lap: null, stokMode: 'masuk', stokPre: null, trx: null, riw: null,
  fb: null, tokoId: null, members: [], afterLoad: null };

function D() { return S.db; }

/* =====================================================================
   2. HELPER UMUM
   ===================================================================== */
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var nf = new Intl.NumberFormat('id-ID');
function fmt(n) { return nf.format(Math.round(n)); }
function rp(n) { return (n < 0 ? '-' : '') + 'Rp ' + nf.format(Math.abs(Math.round(n))); }
function pnum(s) { var t = String(s == null ? '' : s).replace(/[^\d]/g, ''); return t ? parseInt(t, 10) : 0; }
function sum(a, f) { var t = 0; a.forEach(function (x) { t += f(x); }); return t; }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function p2(n) { return n < 10 ? '0' + n : '' + n; }
function dkey(t) { var d = new Date(t); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
function mkey(t) { return dkey(t).slice(0, 7); }
function startOf(k) { var a = k.split('-'); return new Date(+a[0], +a[1] - 1, +a[2], 0, 0, 0, 0).getTime(); }
function endOf(k) { var a = k.split('-'); return new Date(+a[0], +a[1] - 1, +a[2], 23, 59, 59, 999).getTime(); }
function fdt(t) { var d = new Date(t); return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); }
function fd(k) { var a = k.split('-'); return a[2] + '/' + a[1] + '/' + a[0]; }
var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function fbulan(mk) { var a = mk.split('-'); return BULAN[+a[1] - 1] + ' ' + a[0]; }
function addDays(k, n) { var a = k.split('-'); var d = new Date(+a[0], +a[1] - 1, +a[2] + n); return dkey(d.getTime()); }
function lastDayOfMonth(mk) { var a = mk.split('-'); return dkey(new Date(+a[0], +a[1], 0).getTime()); }
function today() { return dkey(Date.now()); }
function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

/* terbilang rupiah */
var SATU = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
function tb(n) {
  n = Math.floor(n);
  if (n < 12) return SATU[n];
  if (n < 20) return tb(n - 10) + ' belas';
  if (n < 100) return tb(Math.floor(n / 10)) + ' puluh' + (n % 10 ? ' ' + tb(n % 10) : '');
  if (n < 200) return 'seratus' + (n > 100 ? ' ' + tb(n - 100) : '');
  if (n < 1000) return tb(Math.floor(n / 100)) + ' ratus' + (n % 100 ? ' ' + tb(n % 100) : '');
  if (n < 2000) return 'seribu' + (n > 1000 ? ' ' + tb(n - 1000) : '');
  if (n < 1e6) return tb(Math.floor(n / 1e3)) + ' ribu' + (n % 1e3 ? ' ' + tb(n % 1e3) : '');
  if (n < 1e9) return tb(Math.floor(n / 1e6)) + ' juta' + (n % 1e6 ? ' ' + tb(n % 1e6) : '');
  if (n < 1e12) return tb(Math.floor(n / 1e9)) + ' miliar' + (n % 1e9 ? ' ' + tb(n % 1e9) : '');
  return tb(Math.floor(n / 1e12)) + ' triliun' + (n % 1e12 ? ' ' + tb(n % 1e12) : '');
}
function terbilang(n) { return n > 0 ? cap(tb(n)) + ' rupiah' : ''; }

/* =====================================================================
   3. UI KECIL: toast, modal, konfirmasi, flash tombol
   ===================================================================== */
function toast(msg, type) {
  var ex = $('#toasts').children;
  for (var i = 0; i < ex.length; i++) if (ex[i].textContent === msg) return;
  while (ex.length >= 3) $('#toasts').removeChild(ex[0]);
  var el = document.createElement('div');
  el.className = 'toast ' + (type || '');
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(function () {
    el.classList.add('out');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
  }, type === 'err' ? 4500 : 2800);
}
var flashTimers = new WeakMap();
function flash(btn, ok, text, ms) {
  if (!btn) return;
  if (btn.dataset.orig == null) btn.dataset.orig = btn.innerHTML;
  clearTimeout(flashTimers.get(btn));
  btn.classList.remove('ok', 'err');
  btn.classList.add(ok ? 'ok' : 'err');
  btn.innerHTML = text || (ok ? 'Berhasil ✓' : 'Gagal ✕');
  flashTimers.set(btn, setTimeout(function () {
    btn.classList.remove('ok', 'err');
    if (btn.dataset.orig != null) { btn.innerHTML = btn.dataset.orig; delete btn.dataset.orig; }
  }, ms || 1300));
}
var modalOnClose = null;
function openModal(html, wide) {
  var m = $('#modal');
  m.className = 'modal' + (wide ? ' wide' : '');
  m.innerHTML = html;
  $('#overlay').hidden = false;
  document.body.style.overflow = 'hidden';
  var f = m.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),select');
  if (f && window.innerWidth > 720) setTimeout(function () { if (m.contains(document.activeElement)) return; try { f.focus(); } catch (e) { } }, 30);
}
function closeModal() {
  $('#overlay').hidden = true;
  $('#modal').innerHTML = '';
  document.body.style.overflow = '';
  if (modalOnClose) { var f = modalOnClose; modalOnClose = null; f(); }
}
function confirmBox(o) {
  return new Promise(function (resolve) {
    var done = false;
    openModal('<h3>' + esc(o.judul || 'Konfirmasi') + '</h3><div>' + (o.html || esc(o.pesan || '')) + '</div>' +
      '<div class="mbtn"><button class="btn" type="button" data-cf="0">' + esc(o.batal || 'Batal') + '</button>' +
      '<button class="btn ' + (o.bahaya ? 'bad solid' : 'pri') + '" type="button" data-cf="1"' + (o.ketik ? ' disabled' : '') + '>' + esc(o.ya || 'Ya') + '</button></div>');
    if (o.ketik) {
      $('#modal > div').insertAdjacentHTML('beforeend', '<label class="fld" style="margin-top:.8em"><span>Ketik <b>' + esc(o.ketik) + '</b> untuk melanjutkan</span><input id="cfKetik" class="inp" autocomplete="off" autocapitalize="characters"></label>');
      $('#cfKetik').addEventListener('input', function () { $('#modal [data-cf="1"]').disabled = this.value.trim().toUpperCase() !== o.ketik; });
    }
    modalOnClose = function () { if (!done) { done = true; resolve(false); } };
    $$('#modal [data-cf]').forEach(function (b) {
      b.onclick = function () { if (done) return; done = true; modalOnClose = null; closeModal(); resolve(b.getAttribute('data-cf') === '1'); };
    });
  });
}

/* input rupiah: pemisah ribuan + terbilang */
function moneyField(id, label, val, hint) {
  return '<label class="fld"><span>' + label + '</span><div class="money-w"><i>Rp</i><input id="' + id + '" class="money" inputmode="numeric" autocomplete="off" value="' + (val ? fmt(val) : '') + '" placeholder="0"></div>' +
    '<small class="tb">' + (val ? terbilang(val) : '') + '</small>' + (hint ? '<small>' + hint + '</small>' : '') + '</label>';
}
function fmtMoneyEl(el) {
  var raw = el.value, pos = el.selectionStart == null ? raw.length : el.selectionStart;
  var before = raw.slice(0, pos).replace(/\D/g, '').length;
  var n = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (n.length > 13) n = n.slice(0, 13);
  var f = n ? nf.format(+n) : '';
  el.value = f;
  var i = 0, c = 0;
  if (before > 0) { for (i = 0; i < f.length; i++) { if (/\d/.test(f.charAt(i))) c++; if (c === before) { i++; break; } } }
  try { el.setSelectionRange(i, i); } catch (e) { }
  var t = el.closest('.fld'); t = t && t.querySelector('.tb');
  if (t) t.textContent = n ? terbilang(+n) : '';
}
function setMoney(el, n) { el.value = n ? fmt(n) : ''; var t = el.closest('.fld'); t = t && t.querySelector('.tb'); if (t) t.textContent = n ? terbilang(n) : ''; }
function getMoney(sel, root) { var e = $(sel, root); return e ? pnum(e.value) : 0; }

/* =====================================================================
   4. DATA: pembuatan, muat, simpan, validasi
   ===================================================================== */
function newDB(nama) {
  return { v: 1, toko: { nama: nama || 'Toko Saya', alamat: '', telp: '', footer: 'Terima kasih sudah berbelanja' },
    barang: [], gerak: [], nota: [], utang: [], kas: [], biaya: [], presets: { dus: 48, renceng: 10 }, lastBackup: 0, created: Date.now() };
}
function validDB(x) {
  return x && typeof x === 'object' && Array.isArray(x.barang) && Array.isArray(x.gerak) && Array.isArray(x.nota) && x.toko && typeof x.toko === 'object';
}
function normBarang(b) { b.kode = b.kode || ''; b.units = b.units || []; b.min = b.min || 0; b.modal = b.modal || 0; b.jualG = b.jualG || 0; b.exp = b.exp || ''; return b; }
function normDB(x) {
  x.utang = x.utang || []; x.kas = x.kas || []; x.biaya = x.biaya || [];
  x.presets = x.presets || { dus: 48, renceng: 10 };
  x.lastBackup = x.lastBackup || 0;
  x.barang.forEach(normBarang);
  return x;
}
function legacyDB() {
  var raw = lsGet(KEYS.lama); if (!raw) return null;
  try { var x = JSON.parse(raw); if (validDB(x) && (x.barang.length || x.nota.length)) return normDB(x); } catch (e) { }
  return null;
}

/* ---------- sinkronisasi ke Firestore ----------
   Data toko tinggal di:  toko/{id}  (info toko)  dan subkoleksi barang, gerak, nota.
   S.db tetap berupa objek di memori; save() mengirim hanya yang berubah (selisih dengan SYNC.shadow),
   sedangkan listener onSnapshot memperbarui S.db saat ada perubahan dari perangkat lain. */
var SYNC = { cols: ['barang', 'gerak', 'nota', 'utang', 'kas', 'biaya'], shadow: { barang: {}, gerak: {}, nota: {}, utang: {}, kas: {}, biaya: {} }, metaShadow: '', unsub: [], pending: 0 };
function cj(o) {   /* JSON dengan urutan kunci tetap, agar bisa dibandingkan */
  if (o === undefined) return 'null';
  if (o === null || typeof o !== 'object') return JSON.stringify(o);
  if (Array.isArray(o)) return '[' + o.map(cj).join(',') + ']';
  return '{' + Object.keys(o).sort().filter(function (k) { return o[k] !== undefined; }).map(function (k) { return JSON.stringify(k) + ':' + cj(o[k]); }).join(',') + '}';
}
function clean(o) { return JSON.parse(JSON.stringify(o)); }
function metaOf(d) { return { toko: d.toko, presets: d.presets, lastBackup: d.lastBackup || 0 }; }
function tokoRef() { return S.fb.db.collection('toko').doc(S.tokoId); }
function setSync() {
  var el = $('#sync'); if (!el) return;
  var off = typeof navigator !== 'undefined' && navigator.onLine === false;
  var st = off ? 'off' : (SYNC.pending > 0 ? 'wait' : 'ok');
  el.className = 'sync' + (st === 'ok' ? '' : ' ' + st);
  var t = st === 'off' ? 'Offline: perubahan disimpan di perangkat dan dikirim saat online' : (st === 'wait' ? 'Menyimpan…' : 'Tersinkron');
  el.title = t; el.setAttribute('aria-label', t);
}
function commitOps(ops) {
  for (var i = 0; i < ops.length; i += 400) {
    (function (chunk) {
      var b = S.fb.db.batch();
      chunk.forEach(function (o) { if (o.t === 'set') b.set(o.r, o.d); else if (o.t === 'del') b.delete(o.r); else b.update(o.r, o.d); });
      SYNC.pending++; setSync();
      b.commit().then(function () { SYNC.pending--; setSync(); }, function (e) {
        SYNC.pending--; setSync();
        var nm = {}; chunk.forEach(function (o) { try { var pt = String(o.r.path || '').split('/'); nm[pt.length > 2 ? pt[2] : 'toko'] = 1; } catch (x) { } });
        var ls = Object.keys(nm); toast(errMsg(e) + (ls.length ? ' [menyimpan: ' + ls.join(', ') + ']' : ''), 'err');
      });
    })(ops.slice(i, i + 400));
  }
}
function save() {
  S.ver++; S.cache = {};
  if (!S.fb || !S.tokoId || !S.db) return true;
  var ops = [], ref = tokoRef(), d = S.db;
  SYNC.cols.forEach(function (c) {
    var cur = {}, sh = SYNC.shadow[c];
    d[c].forEach(function (it) { cur[it.id] = it; });
    Object.keys(cur).forEach(function (id) {
      var j = cj(cur[id]);
      if (sh[id] !== j) { sh[id] = j; ops.push({ t: 'set', r: ref.collection(c).doc(id), d: clean(cur[id]) }); }
    });
    Object.keys(sh).forEach(function (id) { if (!cur[id]) { delete sh[id]; ops.push({ t: 'del', r: ref.collection(c).doc(id) }); } });
  });
  var mj = cj(metaOf(d));
  if (mj !== SYNC.metaShadow) { SYNC.metaShadow = mj; ops.push({ t: 'upd', r: ref, d: clean(metaOf(d)) }); }
  if (ops.length) commitOps(ops);
  return true;
}
function stopSync() {
  SYNC.unsub.forEach(function (f) { try { f(); } catch (e) { } });
  SYNC.unsub = []; SYNC.shadow = { barang: {}, gerak: {}, nota: {}, utang: {}, kas: {}, biaya: {} }; SYNC.metaShadow = ''; SYNC.pending = 0;
  clearTimeout(uiT);
}
function startSync(tokoId, done) {
  stopSync();
  S.tokoId = tokoId; S.db = newDB(''); S.db.created = 0; S.ver++; S.cache = {};
  var ref = tokoRef(), got = {}, fin = false;
  var own = S.user && S.user.role === 'pemilik', cols = SYNC.cols.filter(function (c) { return c !== 'biaya' || own; });
  function ok(k) { got[k] = 1; if (!fin && Object.keys(got).length >= 2 + cols.length) { fin = true; done(); } }
  function fail(e, w) { var m = errMsg(e) + (w ? ' [bagian: ' + w + ']' : ''); if (fin) { toast(m, 'err'); return; } fin = true; stopSync(); showError(m); }
  SYNC.unsub.push(ref.onSnapshot(function (sn) {
    if (!sn.exists) { fail(new Error('Data toko tidak ditemukan.')); return; }
    var x = sn.data() || {}, d = S.db;
    d.toko = x.toko || d.toko; d.presets = x.presets || d.presets; d.lastBackup = x.lastBackup || 0; d.created = x.created || 0;
    SYNC.metaShadow = cj(metaOf(d));
    S.ver++; S.cache = {}; ok('toko'); uiChanged();
  }, function (e) { fail(e, 'toko/' + tokoId); }));
  cols.forEach(function (c) {
    SYNC.unsub.push(ref.collection(c).onSnapshot(function (snap) {
      var d = S.db, old = {}, arr = [], nsh = {};
      d[c].forEach(function (it) { old[it.id] = it; });
      snap.forEach(function (doc) {
        var data = doc.data(); data.id = doc.id;
        if (c === 'barang') normBarang(data);
        var j = cj(data); nsh[doc.id] = j;
        arr.push(old[doc.id] && cj(old[doc.id]) === j ? old[doc.id] : data);
      });
      if (c === 'barang') arr.sort(function (a, b) { return String(a.nama).localeCompare(String(b.nama), 'id'); });
      else arr.sort(function (a, b) { return (a.t || 0) - (b.t || 0); });
      SYNC.shadow[c] = nsh; d[c] = arr;
      S.ver++; S.cache = {}; ok(c); uiChanged();
    }, function (e) { fail(e, 'toko/' + c); }));
  });
  SYNC.unsub.push(ref.collection('anggota').onSnapshot(function (snap) {
    var arr = [];
    snap.forEach(function (doc) { var m = doc.data(); m.id = doc.id; m.email = m.email || doc.id; arr.push(m); });
    arr.sort(function (a, b) { return (a.role === b.role ? 0 : (a.role === 'pemilik' ? -1 : 1)) || String(a.nama).localeCompare(String(b.nama), 'id'); });
    S.members = arr;
    var me = S.user && arr.filter(function (m) { return m.id === S.user.email; })[0];
    if (fin && S.user && (!me || me.aktif === false)) { aksesDicabut(S.user.email); return; }
    if (me && S.user) {
      var ubah = S.user.role !== me.role || S.user.nama !== (me.nama || S.user.nama);
      S.user.role = me.role === 'pemilik' ? 'pemilik' : 'kasir'; S.user.nama = me.nama || S.user.nama;
      if (fin && ubah) { if (!NAVOK(S.view)) S.view = 'dashboard'; render(false); }
    }
    ok('anggota'); uiChanged();
  }, function (e) { fail(e, 'toko/anggota'); }));
}
var uiT = 0;
function uiChanged() {   /* data berubah dari perangkat lain: segarkan tampilan tanpa mengganggu yang sedang diketik */
  clearTimeout(uiT);
  uiT = setTimeout(function () {
    if (!S.user || !$('#app') || $('#app').hidden || !$('#overlay').hidden) return;
    var a = document.activeElement, typing = a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && $('#view').contains(a);
    try { renderHeader(); pushNotif(); } catch (e) { }
    var v = S.view;
    if (v === 'kasir') { if ($('#kSearch')) { renderPList(); renderCart(); } }
    else if (v === 'barang') { renderBarangRows(); }
    else if (v === 'dashboard' || v === 'transaksi' || v === 'laporan' || v === 'pengguna') { if (!typing) render(false); }
  }, 80);
}
function setDB(db) { S.db = db; S.ver++; S.cache = {}; }
function errMsg(e) {
  var c = String((e && e.code) || '');
  var M = {
    'auth/unauthorized-domain': 'Gagal: alamat website ini belum diizinkan login. Di Firebase buka Authentication > Settings > Authorized domains, lalu tambahkan stock-tokoku.github.io.',
    'auth/network-request-failed': 'Gagal: tidak ada koneksi internet. Cek sinyal atau WiFi lalu coba lagi.',
    'unavailable': 'Gagal: server tidak terjangkau. Cek koneksi internet lalu coba lagi.',
    'permission-denied': 'Gagal: akses ditolak server. Aturan Firestore belum dipasang atau email ini belum ditambahkan di Pengguna oleh pemilik toko.',
    'unauthenticated': 'Gagal: sesi login habis. Masuk ulang.',
    'auth/popup-closed-by-user': 'Login Google ditutup sebelum selesai. Tekan tombol Google lagi dan pilih akun sampai selesai.',
    'auth/cancelled-popup-request': 'Login Google dibatalkan. Tekan tombol Google lagi.',
    'auth/popup-blocked': 'Gagal: popup login diblokir browser. Izinkan popup untuk website ini, lalu tekan tombol Google lagi.',
    'auth/invalid-credential': 'Email atau password salah. Kalau kamu biasa masuk dengan Google atau belum pernah membuat password Tokoku, tekan "Lanjutkan dengan Google". Lupa password? Tekan "Lupa password?".',
    'auth/wrong-password': 'Password salah. Kalau lupa, tekan "Lupa password?". Kalau biasa masuk dengan Google, tekan "Lanjutkan dengan Google".',
    'auth/user-not-found': 'Email ini belum terdaftar. Tekan "Belum punya akun?" untuk mendaftar.',
    'auth/invalid-login-credentials': 'Email atau password salah. Kalau biasa masuk dengan Google, tekan "Lanjutkan dengan Google".',
    'auth/email-already-in-use': 'Email ini sudah terdaftar. Tekan "Sudah punya akun? Masuk", atau pakai "Lupa password?". Kalau dulu daftar dengan Google, masuk lewat tombol Google.',
    'auth/weak-password': 'Password terlalu lemah. Pakai minimal 8 karakter dengan huruf dan angka.',
    'auth/invalid-email': 'Format email tidak benar. Contoh: nama@gmail.com.',
    'auth/missing-email': 'Email belum diisi.',
    'auth/missing-password': 'Password belum diisi.',
    'auth/too-many-requests': 'Gagal: terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi, atau pakai "Lupa password?".',
    'auth/user-disabled': 'Gagal: akun ini dinonaktifkan. Hubungi pemilik toko.',
    'auth/requires-recent-login': 'Demi keamanan, masuk ulang dulu lalu coba lagi.',
    'auth/credential-already-in-use': 'Password sudah pernah diatur untuk akun ini.',
    'auth/provider-already-linked': 'Password sudah pernah diatur untuk akun ini.',
    'auth/account-exists-with-different-credential': 'Email ini sudah terdaftar dengan cara masuk lain. Coba tombol Google atau form email.',
    'auth/operation-not-allowed': 'Gagal: metode login ini belum diaktifkan di Firebase (Authentication > Sign-in method).',
    'auth/invalid-api-key': 'Gagal: konfigurasi Firebase salah (apiKey). Cek firebase-config.js.',
    'auth/internal-error': 'Gagal: kesalahan di server login. Coba lagi sebentar lagi.',
    'auth/web-storage-unsupported': 'Gagal: browser memblokir penyimpanan. Matikan mode privat atau izinkan cookie, lalu coba lagi.',
    'auth/timeout': 'Gagal: waktu habis. Cek koneksi lalu coba lagi.',
    'resource-exhausted': 'Gagal: batas pemakaian harian server tercapai. Coba lagi besok.',
    'not-found': 'Gagal: data tidak ditemukan di server.',
    'failed-precondition': 'Gagal: server belum siap (kemungkinan butuh pengaturan di Firebase). Coba lagi.'
  };
  if (M[c]) return M[c];
  return 'Gagal' + (c ? ' (kode: ' + c + ')' : '') + '. Coba lagi, dan kirim kode ini ke pengembang kalau terus gagal.';
}

function stok() {
  if (S.cache.ver === S.ver && S.cache.st) return S.cache.st;
  var m = {};
  D().barang.forEach(function (b) { m[b.id] = { masuk: 0, keluar: 0, sisa: 0 }; });
  D().gerak.forEach(function (g) { var x = m[g.barangId]; if (!x) return; if (g.jenis === 'masuk') x.masuk += g.qty; else x.keluar += g.qty; });
  Object.keys(m).forEach(function (k) { m[k].sisa = m[k].masuk - m[k].keluar; });
  S.cache = { ver: S.ver, st: m };
  return m;
}
function barangById(id) { return D().barang.filter(function (b) { return b.id === id; })[0]; }
function unitsOf(b) { var u = [{ nama: b.satuan, isi: 1 }]; (b.units || []).forEach(function (x) { u.push({ nama: x.nama, isi: x.isi }); }); return u; }
function unitsDesc(b) { return unitsOf(b).sort(function (a, c) { return c.isi - a.isi; }); }
function isiOf(b, nama) { var u = unitsOf(b).filter(function (x) { return x.nama === nama; })[0]; return u ? u.isi : 1; }
function breakdown(b, q) {
  var r = Math.abs(q), out = [];
  unitsDesc(b).forEach(function (u) { var n = Math.floor(r / u.isi); if (n > 0) { out.push(fmt(n) + ' ' + u.nama); r -= n * u.isi; } });
  return out.length ? out.join(' + ') : '0 ' + b.satuan;
}
function qtyHTML(b, q) {
  var h = '<b>' + fmt(q) + '</b> ' + esc(b.satuan);
  if ((b.units || []).length && Math.abs(q) >= Math.min.apply(null, b.units.map(function (u) { return u.isi; }))) h += '<br><small>' + esc(breakdown(b, q)) + '</small>';
  return h;
}
function statusStok(b, sisa) { return sisa <= 0 ? 'habis' : (sisa <= b.min ? 'menipis' : 'aman'); }
function statusBadge(s) { return s === 'habis' ? '<span class="badge bad">Habis</span>' : (s === 'menipis' ? '<span class="badge warn">Menipis</span>' : '<span class="badge ok">Aman</span>'); }
function hargaJual(b, mode) { return mode === 'grosir' ? (b.jualG || b.jual) : b.jual; }

/* ---------- transaksi penjualan ---------- */
function alokDiskon(n) {
  var res = [], used = 0;
  n.items.forEach(function (it, i) {
    var a = (i === n.items.length - 1) ? (n.diskon - used) : (n.subtotal ? Math.round(n.diskon * it.sub / n.subtotal) : 0);
    used += a; res.push(a);
  });
  return res;
}
function buatNota(lines, o) {
  var d = D(), st = stok(), need = {}, items = [], subtotal = 0, i;
  if (!lines.length) return { err: 'Keranjang masih kosong.' };
  for (i = 0; i < lines.length; i++) {
    var l = lines[i], b = barangById(l.barangId);
    if (!b || b.arsip) return { err: 'Barang tidak ditemukan atau sudah diarsipkan.' };
    if (!(l.jumlah > 0) || Math.floor(l.jumlah) !== l.jumlah) return { err: 'Jumlah ' + b.nama + ' harus bilangan bulat lebih dari 0.' };
    var isi = isiOf(b, l.unit), qty = l.jumlah * isi;
    need[b.id] = (need[b.id] || 0) + qty;
    var harga = isi * hargaJual(b, o.mode), sub = harga * l.jumlah;
    items.push({ barangId: b.id, nama: b.nama, unit: l.unit, jumlah: l.jumlah, isi: isi, qty: qty, harga: harga, modal: b.modal, sub: sub, satuan: b.satuan });
    subtotal += sub;
  }
  for (var id in need) {
    if (need[id] > st[id].sisa) { var bb = barangById(id); return { err: 'Stok ' + bb.nama + ' tidak cukup (sisa ' + fmt(st[id].sisa) + ' ' + bb.satuan + ', diminta ' + fmt(need[id]) + ').' }; }
  }
  var diskonP = o.mode === 'grosir' ? Math.min(100, Math.max(0, o.diskonP || 0)) : 0;
  var diskon = Math.round(subtotal * diskonP / 100), total = subtotal - diskon;
  if (!(o.bayar >= total)) return { err: 'Uang bayar kurang ' + rp(total - o.bayar) + '.' };
  var t = o.t || Date.now(), key = dkey(t).replace(/-/g, '');
  var n = d.nota.filter(function (x) { return dkey(x.t) === dkey(t); }).length + 1;
  var nota = { id: uid(), no: 'NT' + key + '-' + ('00' + n).slice(-3) + (S.fb ? '-' + Math.random().toString(36).slice(2, 4).toUpperCase() : ''), t: t, kasir: o.kasir, kasirId: o.kasirId, mode: o.mode, pembeli: o.mode === 'grosir' ? (o.pembeli || '') : '',
    items: items, subtotal: subtotal, diskonP: diskonP, diskon: diskon, total: total, bayar: o.bayar, kembali: o.bayar - total, batal: false };
  d.nota.push(nota);
  items.forEach(function (it) {
    d.gerak.push({ id: uid(), t: t, barangId: it.barangId, jenis: 'keluar', qty: it.qty, alasan: 'Penjualan', ket: nota.no, harga: it.modal, user: o.kasir, ref: nota.id });
  });
  S.cache = {};
  return { nota: nota };
}
function batalNota(n, alasan) {
  if (n.kasbon) D().utang.push({ id: uid(), t: Date.now(), pelanggan: n.kasbon, jenis: 'bayar', jml: n.total, ket: 'Nota ' + n.no + ' dibatalkan', sistem: true, notaId: n.id, user: S.user.nama, userId: S.user.id });
  n.batal = true; n.tBatal = Date.now(); n.alasanBatal = alasan || ''; n.olehBatal = S.user.nama;
  n.items.forEach(function (it) {
    D().gerak.push({ id: uid(), t: Date.now(), barangId: it.barangId, jenis: 'masuk', qty: it.qty, alasan: 'Pembatalan nota', ket: n.no, harga: it.modal, user: S.user.nama, ref: n.id });
  });
}

/* ---------- laporan ---------- */
function calc(from, to) {
  var d = D(), r = { notas: [], pemasukan: 0, subtotal: 0, diskon: 0, hpp: 0, laba: 0, terjual: 0, pembelian: 0, trx: 0, items: {}, days: {} };
  function day(k) { return r.days[k] || (r.days[k] = { trx: 0, pemasukan: 0, hpp: 0, pembelian: 0 }); }
  d.nota.forEach(function (n) {
    if (n.batal || n.t < from || n.t > to) return;
    r.trx++; r.notas.push(n); r.pemasukan += n.total; r.subtotal += n.subtotal; r.diskon += n.diskon;
    var al = alokDiskon(n), dy = day(dkey(n.t));
    dy.trx++; dy.pemasukan += n.total;
    n.items.forEach(function (it, i) {
      var h = it.qty * it.modal;
      r.hpp += h; dy.hpp += h; r.terjual += it.qty;
      var x = r.items[it.barangId] || (r.items[it.barangId] = { id: it.barangId, nama: it.nama, satuan: it.satuan, qty: 0, pendapatan: 0, hpp: 0 });
      x.qty += it.qty; x.pendapatan += it.sub - al[i]; x.hpp += h;
    });
  });
  d.gerak.forEach(function (g) {
    if (g.jenis === 'masuk' && g.alasan === 'Pembelian' && g.t >= from && g.t <= to) {
      var v = g.qty * g.harga; r.pembelian += v; day(dkey(g.t)).pembelian += v;
    }
  });
  r.laba = r.pemasukan - r.hpp;
  r.terlaris = Object.keys(r.items).map(function (k) { return r.items[k]; }).sort(function (a, b) { return b.qty - a.qty || b.pendapatan - a.pendapatan; });
  return r;
}

/* =====================================================================
   5. LOGIN GOOGLE, TOKO, DAN HAK AKSES
   ===================================================================== */
var GOOGLE_G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
var authSeq = 0;

var verTimer = 0;
function authCard(html) { clearInterval(verTimer); $('#app').hidden = true; $('#auth').hidden = false; $('#authCard').innerHTML = html; }
function showLoading(t) { authCard('<div class="center"><div class="spinner" role="status"></div><p class="mut">' + esc(t || 'Memuat…') + '</p></div>'); }
var EYE = '<svg class="ic e1" aria-hidden="true"><use href="#i-eye"/></svg><svg class="ic e2" aria-hidden="true"><use href="#i-eye-off"/></svg>';
function pwBox(id, label, ac) {
  return '<label class="fld"><span>' + label + '</span><div class="pw fi">' + ico('lock') + '<input id="' + id + '" type="password" autocomplete="' + ac + '" autocapitalize="none" spellcheck="false">' +
    '<button type="button" class="pw-eye" data-act="pw-eye" aria-label="Lihat password" aria-pressed="false">' + EYE + '</button></div></label>';
}
function mailBox(id, v) {
  return '<label class="fld"><span>Email</span><div class="fi">' + ico('mail') + '<input id="' + id + '" type="email" inputmode="email" autocomplete="email" autocapitalize="none" spellcheck="false" value="' + esc(v || '') + '" placeholder="nama@gmail.com"></div></label>';
}
function pwErr(p) { return p.length < 8 ? 'Password minimal 8 karakter.' : !/[a-zA-Z]/.test(p) || !/\d/.test(p) ? 'Password harus berisi huruf dan angka.' : ''; }
function pwScore(p) {
  var n = 0; if (p.length >= 6) n++; if (p.length >= 8 && /[a-z]/.test(p) && /[A-Z0-9]/.test(p)) n++; if (p.length >= 10 && /\d/.test(p) && /[a-zA-Z]/.test(p)) n++; if (p.length >= 12 && /[^a-zA-Z0-9]/.test(p)) n++;
  return p ? Math.max(1, n) : 0;
}
function updPw(inp) {
  var host = inp.closest('.fld'), id = inp.id, meter = host.nextElementSibling && host.nextElementSibling.classList.contains('pwm') ? host.nextElementSibling : null;
  var pairs = { dfPass2: 'dfPass', gpBaru2: 'gpBaru' }, base = { dfPass: 1, gpBaru: 1 };
  if (base[id]) {
    var v = inp.value, sc = pwScore(v);
    if (!v) { if (meter) meter.parentNode.removeChild(meter); }
    else {
      if (!meter) { host.insertAdjacentHTML('afterend', '<div class="pwm"><i></i><i></i><i></i><i></i><span></span></div>'); meter = host.nextElementSibling; }
      meter.className = 'pwm l' + sc; meter.querySelector('span').textContent = ['', 'Lemah', 'Cukup', 'Kuat', 'Sangat kuat'][sc];
    }
    var c2 = $('#' + (id === 'dfPass' ? 'dfPass2' : 'gpBaru2')); if (c2 && c2.value) updPw(c2);
  } else if (pairs[id]) {
    var b = $('#' + pairs[id]), mm = host.nextElementSibling && host.nextElementSibling.classList.contains('match') ? host.nextElementSibling : null;
    if (!inp.value) { if (mm) mm.parentNode.removeChild(mm); return; }
    if (!mm) { host.insertAdjacentHTML('afterend', '<div class="pwm match"><span></span></div>'); mm = host.nextElementSibling; }
    var same = b && b.value === inp.value; mm.className = 'pwm match ' + (same ? 'ok' : 'bad'); mm.querySelector('span').textContent = same ? 'Password cocok' : 'Password belum sama';
  }
}
var loginNote = '', gagal = { n: 0, until: 0 };
function showLogin(msg, email) {
  msg = msg || loginNote; loginNote = '';
  authCard('<h2>Masuk</h2>' +
    '<form data-form="login-email" novalidate>' + mailBox('leEmail', email) + pwBox('lePass', 'Password', 'current-password') +
    '<label class="chk" style="margin:.1em 0 .6em"><input type="checkbox" id="leIngat" checked> Ingat saya di perangkat ini</label>' +
    '<div class="msg err" id="authMsg">' + esc(msg) + '</div><button class="btn pri lg" type="submit" id="authBtn">Masuk</button></form>' +
    '<div class="auth-links"><button class="btn link" type="button" data-act="ke-lupa">Lupa password?</button><button class="btn link" type="button" data-act="ke-daftar">Belum punya akun?</button></div>' +
    '<div class="or"><span>atau</span></div>' +
    '<button class="btn gbtn lg" type="button" data-act="login-google" id="gBtn">' + GOOGLE_G + '<span>Lanjutkan dengan Google</span></button>');
}
function showDaftar(msg) {
  authCard('<h2>Daftar</h2><p class="mut">Isi nama dan password, lalu pilih akun Google kamu. Akun Google dipakai untuk memastikan email ini benar milikmu.</p>' +
    '<form data-form="daftar" novalidate>' +
    '<label class="fld"><span>Nama</span><div class="fi">' + ico('user') + '<input id="dfNama" autocomplete="name" placeholder="Nama kamu"></div></label>' +
    pwBox('dfPass', 'Password', 'new-password') + pwBox('dfPass2', 'Ulangi password', 'new-password') +
    '<small class="mut">Minimal 8 karakter, ada huruf dan angka.</small>' +
    '<div class="msg err" id="authMsg">' + esc(msg || '') + '</div>' +
    '<button class="btn gbtn lg" type="submit" id="authBtn">' + GOOGLE_G + '<span>Daftar dengan Google</span></button></form>' +
    '<div class="auth-links"><button class="btn link" type="button" data-act="ke-login">Sudah punya akun? Masuk</button></div>');
}
function daftarGoogle(btn) {
  var nm = $('#dfNama').value.trim(), p1 = $('#dfPass').value, p2 = $('#dfPass2').value;
  var err = !nm ? 'Nama wajib diisi.' : pwErr(p1) ? pwErr(p1) : p1 !== p2 ? 'Ulangi password belum sama.' : '';
  if (err) { $('#authMsg').textContent = err; flash(btn, false); return; }
  loginGoogle(btn, { mode: 'daftar', nama: nm, pass: p1 });
}
function showLupa(msg, ok) {
  authCard('<h2>Lupa password</h2><p class="mut">Pilih akun Google emailmu untuk membuktikan ini kamu. Setelah itu kamu bisa membuat password baru, dan password lama otomatis diganti.</p>' +
    '<div class="msg ' + (ok ? 'ok' : 'err') + '" id="authMsg">' + esc(msg || '') + '</div>' +
    '<button class="btn gbtn lg" type="button" data-act="reset-google">' + GOOGLE_G + '<span>Lanjut dengan Google</span></button>' +
    '<div class="auth-links"><button class="btn link" type="button" data-act="ke-login">&larr; Kembali</button></div>');
}
function showPasswordBaru(u, judul, msg) {
  authCard('<h2>' + esc(judul) + '</h2><p class="mut">Akun: <span class="mail">' + esc(u.email) + '</span></p>' +
    '<form data-form="pw-reset" novalidate>' + pwBox('pbPass', 'Password baru', 'new-password') + pwBox('pbPass2', 'Ulangi password baru', 'new-password') +
    '<small class="mut">Minimal 8 karakter, ada huruf dan angka.</small>' +
    '<div class="msg err" id="authMsg">' + esc(msg || '') + '</div>' +
    '<button class="btn pri lg" type="submit" id="authBtn">Simpan password</button></form>' +
    '<div class="auth-links"><button class="btn link" type="button" data-act="lewati-pw">Lewati, masuk tanpa password</button></div>');
}
function simpanPasswordBaru(btn) {
  var u = S.fb.auth.currentUser; if (!u) { showLogin(); return; }
  var p1 = $('#pbPass').value, p2 = $('#pbPass2').value, err = pwErr(p1) ? pwErr(p1) : p1 !== p2 ? 'Ulangi password belum sama.' : '';
  if (err) { $('#authMsg').textContent = err; flash(btn, false); return; }
  btnBusy(btn, 'Menyimpan…');
  setPasswordBaru(u, p1).then(function () { toast('Password baru tersimpan.', 'ok'); onUser(u, true); })
    .catch(function (e) { btnFree(btn); $('#authMsg').textContent = errMsg(e); flash(btn, false); });
}
function showVerifikasi(u, msg, ok) {
  authCard('<h2>Verifikasi email</h2><p class="mut">Email <span class="mail">' + esc(u.email) + '</span> belum terverifikasi.</p>' +
    '<button class="btn pri lg" type="button" data-act="login-google" id="authBtn">' + GOOGLE_G + '<span>Verifikasi lewat Google (tanpa link)</span></button>' +
    '<p class="mut" style="font-size:.88em;margin:.5em 0 1em">Cara tercepat: pilih akun Google dengan email yang sama. Tidak perlu menunggu email.</p>' +
    '<div class="or"><span>atau pakai link email</span></div>' +
    '<p class="mut" style="font-size:.88em">Link dikirim dari <b>noreply@' + esc((window.TOKOKU_FIREBASE && window.TOKOKU_FIREBASE.authDomain) || 'firebaseapp.com') + '</b>. Cek folder <b>Spam</b> dan <b>Promosi</b>; bisa telat beberapa menit. Halaman ini lanjut sendiri setelah diklik.</p>' +
    '<div class="msg ' + (ok ? 'ok' : 'err') + '" id="authMsg">' + esc(msg || '') + '</div>' +
    '<div class="mbtn"><button class="btn" type="button" data-act="kirim-ulang">Kirim ulang email</button><button class="btn" type="button" data-act="sudah-verif">Saya sudah klik link</button></div>' +
    '<div class="auth-links"><button class="btn link" type="button" data-act="logout">Ganti akun</button></div>');
  verTimer = setInterval(function () {
    var cu = S.fb && S.fb.auth.currentUser;
    if (!cu) { clearInterval(verTimer); return; }
    cu.reload().then(function () { if (cu.emailVerified) { clearInterval(verTimer); return cu.getIdToken(true).then(function () { onUser(cu); }); } }).catch(function () { });
  }, 3000);
}
function showError(msg) {
  authCard('<h2>Belum bisa dimuat</h2><div class="hint warn">' + esc(msg) + '</div><div class="mbtn"><button class="btn" data-act="logout" type="button">Keluar</button><button class="btn pri" data-act="coba-lagi" type="button">Coba lagi</button></div>');
}
function showNoAccess(u) {
  var nm = String(u.displayName || u.email || '').split(' ')[0];
  authCard('<h2>Halo, ' + esc(nm) + '</h2><p class="mut"><span class="mail">' + esc(u.email) + '</span><br>Belum terhubung ke toko. Kasir: minta pemilik menambahkan email ini.</p>' +
    '<button class="btn pri lg" type="button" data-act="toko-baru-form">Buat toko baru</button>' +
    '<div class="mbtn"><button class="btn" data-act="logout" type="button">Ganti akun</button><button class="btn" data-act="coba-lagi" type="button">Cek lagi</button></div>');
}
function showDisabled(email) {
  authCard('<h2>Akun dinonaktifkan</h2><p class="mut">Akun <span class="mail">' + esc(email) + '</span> dinonaktifkan oleh pemilik toko. Hubungi pemilik untuk mengaktifkannya lagi.</p>' +
    '<div class="mbtn"><button class="btn" data-act="logout" type="button">Ganti akun</button><button class="btn pri" data-act="coba-lagi" type="button">Cek lagi</button></div>');
}
function showBuatToko(u) {
  var leg = legacyDB();
  authCard('<h2>Buat toko</h2><form data-form="toko-baru" novalidate>' +
    '<label class="fld"><span>Nama toko</span><input id="ntToko" placeholder="Contoh: Toko Sari" autocomplete="off" value="' + esc(leg ? (leg.toko.nama || '') : '') + '"></label>' +
    '<label class="fld"><span>Nama Anda (pemilik)</span><input id="ntNama" value="' + esc(u.displayName || '') + '" autocomplete="off"></label>' +
    (leg ? '<label class="chk"><input type="checkbox" id="ntImpor" checked> Impor data lama dari browser ini (' + leg.barang.length + ' barang, ' + leg.nota.length + ' nota)</label>' : '') +
    '<div class="msg err" id="authMsg"></div><button class="btn pri lg" type="submit" id="authBtn">Buat toko &amp; mulai</button></form>' +
    '<div class="auth-links"><button class="btn link" type="button" data-act="coba-lagi">&larr; Kembali</button></div>');
}
function aksesDicabut(email) { stopSync(); S.user = null; S.tokoId = null; S.cart = []; closeModal(); showDisabled(email); }

function fbInit() {
  try {
    if (!window.firebase || !window.TOKOKU_FIREBASE) return false;
    if (!firebase.apps.length) firebase.initializeApp(window.TOKOKU_FIREBASE);
    var auth = firebase.auth(), db = firebase.firestore();
    try { auth.useDeviceLanguage(); } catch (e) { }
    try { var p = db.enablePersistence({ synchronizeTabs: true }); if (p && p.catch) p.catch(function () { }); } catch (e) { }
    S.fb = { auth: auth, db: db };
    return true;
  } catch (e) { return false; }
}
function onUser(u, lewati) {
  var seq = ++authSeq;
  stopSync(); S.user = null; S.tokoId = null; S.members = [];
  if (!u) { showLogin(); return; }
  var gm = lewati ? null : gMode; if (!lewati) gMode = null;
  showLoading('Memeriksa akses…');
  /* segarkan data akun dan token dulu: token lama bisa masih bertanda "belum terverifikasi" padahal sudah masuk dengan Google */
  Promise.resolve(u.reload ? u.reload() : null).catch(function () { })
    .then(function () { return u.getIdToken ? u.getIdToken(true) : null; }).catch(function () { })
    .then(function () { return u.getIdTokenResult ? u.getIdTokenResult() : null; }).catch(function () { return null; })
    .then(function (tr) {
      if (seq !== authSeq) return;
      /* masuk lewat Google = email sudah dibuktikan Google; masuk lewat password harus terverifikasi */
      var viaGoogle = !!tr && tr.signInProvider === 'google.com';
      if (!(u.emailVerified || viaGoogle)) { kirimVerif(u); return; }
      if (gm && gm.mode === 'reset') { showPasswordBaru(u, 'Buat password baru'); return; }
      if (gm && gm.mode === 'daftar') {
        return Promise.resolve(u.updateProfile({ displayName: gm.nama })).then(function () { return setPasswordBaru(u, gm.pass); })
          .then(function () { toast('Akun siap. Password tersimpan.', 'ok'); })
          .catch(function (e) { toast(errMsg(e), 'err'); })
          .then(function () { if (seq === authSeq) cekAkses(u, seq); });
      }
      cekAkses(u, seq);
    });
}
function kirimVerif(u) {
  var k = 'tokoku:verif:' + u.uid, sent = false;
  try { sent = sessionStorage.getItem(k) === '1'; } catch (e) { }
  if (sent) { showVerifikasi(u, 'Email ini belum terverifikasi. Klik link di email dari Firebase (cek Spam), atau kirim ulang.', false); return; }
  Promise.resolve(u.sendEmailVerification()).then(function () {
    try { sessionStorage.setItem(k, '1'); } catch (e) { }
    showVerifikasi(u, 'Link verifikasi dikirim ke ' + u.email + '. Klik link itu, lalu halaman ini lanjut sendiri.', true);
  }).catch(function (e) { showVerifikasi(u, errMsg(e), false); });
}
function diagAkun(u) {
  return Promise.resolve(u.getIdTokenResult ? u.getIdTokenResult() : null).catch(function () { return null; }).then(function (tr) {
    var c = (tr && tr.claims) || {};
    return ' (masuk lewat: ' + ((tr && tr.signInProvider) || '?') + ', email terverifikasi: ' + (c.email_verified ? 'ya' : 'tidak') + ', akun: ' + (u.uid || '').slice(0, 6) + ')';
  });
}
function cekAkses(u, seq, ulang) {
  var email = String(u.email || '').toLowerCase();
  S.fb.db.collection('akses').doc(email).get().then(function (sn) {
    if (seq !== authSeq) return;
    if (!sn.exists) { showNoAccess(u); return; }
    openToko(u, sn.data().tokoId, seq);
  }).catch(function (e) {
    if (seq !== authSeq) return;
    if (!ulang && e && e.code === 'permission-denied' && u.getIdToken) {
      /* token mungkin belum siap saat pertama kali: segarkan lalu coba sekali lagi */
      Promise.resolve(u.getIdToken(true)).catch(function () { }).then(function () { return new Promise(function (r) { setTimeout(r, 700); }); })
        .then(function () { if (seq === authSeq) cekAkses(u, seq, true); });
      return;
    }
    diagAkun(u).then(function (d) { if (seq === authSeq) showError(errMsg(e) + ' [bagian: akses/' + email + ']' + d); });
  });
}
function openToko(u, tokoId, seq) {
  var email = String(u.email || '').toLowerCase();
  S.fb.db.collection('toko').doc(tokoId).collection('anggota').doc(email).get().then(function (sn) {
    if (seq !== authSeq) return;
    if (!sn.exists) { showNoAccess(u); return; }
    var m = sn.data();
    if (m.aktif === false) { showDisabled(email); return; }
    S.user = { id: u.uid, email: email, nama: m.nama || u.displayName || email, role: m.role === 'pemilik' ? 'pemilik' : 'kasir', foto: u.photoURL || '' };
    startSync(tokoId, function () {
      if (seq !== authSeq) return;
      if (S.afterLoad) { var f = S.afterLoad; S.afterLoad = null; f(); }
      enterApp();
    });
  }).catch(function (e) { if (seq === authSeq) { if (e && e.code === 'permission-denied') showNoAccess(u); else showError(errMsg(e) + ' [bagian: anggota/' + email + ']'); } });
}
function buatToko(btn) {
  var u = S.fb.auth.currentUser; if (!u) return;
  var toko = $('#ntToko').value.trim(), nama = $('#ntNama').value.trim(), imp = $('#ntImpor') && $('#ntImpor').checked;
  var err = !toko ? 'Nama toko wajib diisi.' : !nama ? 'Nama pemilik wajib diisi.' : '';
  if (err) { $('#authMsg').textContent = err; flash(btn, false); return; }
  btn.disabled = true; btn.textContent = 'Membuat toko…';
  var email = String(u.email).toLowerCase(), db = S.fb.db, ref = db.collection('toko').doc(), id = ref.id, d0 = newDB(toko), leg = imp ? legacyDB() : null;
  if (leg) { d0.toko = leg.toko; d0.toko.nama = toko; d0.presets = leg.presets; }
  var seq = ++authSeq;
  ref.set({ ownerUid: u.uid, ownerEmail: email, toko: d0.toko, presets: d0.presets, lastBackup: 0, created: Date.now() })
    .then(function () { return ref.collection('anggota').doc(email).set({ email: email, nama: nama, role: 'pemilik', aktif: true, uid: u.uid, dibuat: Date.now() }); })
    .then(function () { return db.collection('akses').doc(email).set({ tokoId: id, email: email }); })
    .then(function () {
      if (leg) S.afterLoad = function () { S.db.barang = leg.barang; S.db.gerak = leg.gerak; S.db.nota = leg.nota; save(); toast('Data lama berhasil diimpor.', 'ok'); };
      openToko(u, id, seq);
    })
    .catch(function (e) { btn.disabled = false; btn.innerHTML = 'Buat toko &amp; mulai'; $('#authMsg').textContent = errMsg(e); flash(btn, false); });
}
var gMode = null; /* null | {mode:'daftar', nama, pass} | {mode:'reset'} : dipakai sekali setelah login Google berhasil */
function loginGoogle(btn, mode) {
  if (!S.fb) return;
  var p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
  gMode = mode || null;
  if (btn) btn.disabled = true;
  S.fb.auth.signInWithPopup(p).catch(function (e) {
    var c = e && e.code;
    if (c === 'auth/popup-blocked' || c === 'auth/operation-not-supported-in-this-environment') { gMode = null; S.fb.auth.signInWithRedirect(p); return; }
    var m = gMode; gMode = null;
    if (m && m.mode === 'daftar') showDaftar(errMsg(e)); else if (m && m.mode === 'reset') showLupa(errMsg(e)); else showLogin(errMsg(e));
  });
}
/* pasang password baru ke akun yang sedang masuk (menggantikan password lama kalau ada) */
function setPasswordBaru(u, pw) {
  var punya = u.providerData.some(function (x) { return x.providerId === 'password'; });
  return punya ? u.updatePassword(pw) : u.linkWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, pw));
}
function btnBusy(btn, t) { if (btn) { btn.disabled = true; btn.dataset.o = btn.innerHTML; btn.textContent = t; } }
function btnFree(btn) { if (btn) { btn.disabled = false; if (btn.dataset.o) btn.innerHTML = btn.dataset.o; } }
function persist(remember) {
  try { return S.fb.auth.setPersistence(firebase.auth.Auth.Persistence[remember ? 'LOCAL' : 'SESSION']); } catch (e) { return Promise.resolve(); }
}
function loginEmail(btn) {
  var em = $('#leEmail').value.trim(), pw = $('#lePass').value, ing = !$('#leIngat') || $('#leIngat').checked;
  if (!em) { $('#authMsg').textContent = 'Email belum diisi.'; flash(btn, false); return; }
  if (!pw) { $('#authMsg').textContent = 'Password belum diisi. Kalau belum punya password Tokoku, pakai "Lanjutkan dengan Google".'; flash(btn, false); return; }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { $('#authMsg').textContent = 'Format email tidak benar. Contoh: nama@gmail.com.'; flash(btn, false); return; }
  var sisa = Math.ceil((gagal.until - Date.now()) / 1000);
  if (sisa > 0) { $('#authMsg').textContent = 'Gagal 5 kali berturut-turut. Tunggu ' + sisa + ' detik, atau pakai "Lupa password?".'; flash(btn, false); return; }
  btnBusy(btn, 'Masuk…');
  Promise.resolve(persist(ing)).then(function () { return S.fb.auth.signInWithEmailAndPassword(em, pw); }).then(function () { gagal.n = 0; }).catch(function (e) {
    if (e && /wrong-password|invalid-credential|user-not-found/.test(e.code || '')) { if (++gagal.n >= 5) { gagal.until = Date.now() + 30000; gagal.n = 0; } }
    showLogin(errMsg(e), em);
  });
}
function cekVerifikasi(btn) {
  var u = S.fb.auth.currentUser; if (!u) return;
  btnBusy(btn, 'Memeriksa…');
  u.reload().then(function () { return u.getIdToken(true); }).then(function () {
    if (u.emailVerified) onUser(u); else { btnFree(btn); showVerifikasi(u, 'Email belum terverifikasi. Klik link di email dulu.', false); }
  }).catch(function (e) { btnFree(btn); $('#authMsg').textContent = errMsg(e); });
}
function gantiPassword(btn) {
  var u = S.fb.auth.currentUser, p1 = $('#gpBaru').value, p2 = $('#gpBaru2').value;
  var err = pwErr(p1) ? pwErr(p1) : p1 !== p2 ? 'Ulangi password belum sama.' : '';
  if (err) { $('#gpMsg').textContent = err; flash(btn, false); return; }
  var punya = u.providerData.some(function (p) { return p.providerId === 'password'; });
  function go() { return punya ? u.updatePassword(p1) : u.linkWithCredential(firebase.auth.EmailAuthProvider.credential(u.email, p1)); }
  function ulang() { var gp = new firebase.auth.GoogleAuthProvider(); return u.reauthenticateWithPopup(gp); }
  btn.disabled = true;
  go().catch(function (e) {
    if (e && e.code === 'auth/requires-recent-login' && u.providerData.some(function (p) { return p.providerId === 'google.com'; })) return ulang().then(go);
    throw e;
  }).then(function () { btn.disabled = false; $('#gpBaru').value = ''; $('#gpBaru2').value = ''; $$('#gpBaru, #gpBaru2').forEach(function (x) { updPw(x); }); $('#gpMsg').textContent = ''; flash(btn, true, 'Tersimpan ✓'); toast('Password berhasil diatur. Sekarang bisa masuk dengan email dan password.', 'ok'); })
    .catch(function (e) { btn.disabled = false; $('#gpMsg').textContent = errMsg(e); flash(btn, false); });
}
function logout() {
  S.cart = []; S.k = { pembeli: '', diskon: '', bayar: 0 };
  closeModal(); stopSync(); S.user = null; S.tokoId = null;
  if (S.fb) S.fb.auth.signOut().catch(function () { }); else showLogin();
}
function enterApp() {
  idleReset(); setTimeout(function () { try { pushNotif(); } catch (e) { } }, 1500);
  $('#auth').hidden = true; $('#app').hidden = false;
  var h = (location.hash || '').replace('#', '');
  S.view = NAVOK(h) ? h : 'dashboard';
  if (location.hash !== '#' + S.view) { try { history.replaceState(null, '', '#' + S.view); } catch (e) { location.hash = S.view; } }
  setSync();
  render(true);
}

/* =====================================================================
   7. NAVIGASI & RENDER
   ===================================================================== */
var NAV = [
  { id: 'dashboard', t: 'Dashboard', r: ['pemilik', 'kasir'] },
  { id: 'kasir', t: 'Kasir', r: ['pemilik', 'kasir'] },
  { id: 'barang', t: 'Barang', r: ['pemilik', 'kasir'] },
  { id: 'stok', t: 'Stok', r: ['pemilik'] },
  { id: 'belanja', t: 'Belanja', r: ['pemilik'] },
  { id: 'transaksi', t: 'Transaksi', r: ['pemilik', 'kasir'] },
  { id: 'kasbon', t: 'Kasbon', r: ['pemilik', 'kasir'] },
  { id: 'biaya', t: 'Pengeluaran', r: ['pemilik'] },
  { id: 'laporan', t: 'Laporan', r: ['pemilik'] },
  { id: 'pengguna', t: 'Pengguna', r: ['pemilik'] },
  { id: 'pengaturan', t: 'Pengaturan', r: ['pemilik', 'kasir'] },
  { id: 'keuangan', t: 'Keuangan', r: ['pemilik', 'kasir'], hub: true },
  { id: 'profil', t: 'Profil', r: ['pemilik', 'kasir'], hub: true }
];
var NAVGRP = { dashboard: 'Utama', kasir: 'Utama', barang: 'Barang', stok: 'Barang', belanja: 'Barang', transaksi: 'Keuangan', kasbon: 'Keuangan', biaya: 'Keuangan', laporan: 'Keuangan', pengguna: 'Toko', pengaturan: 'Toko' };
var NAVICON = { dashboard: 'home', kasir: 'cart', barang: 'box', stok: 'swap', transaksi: 'receipt', laporan: 'chart', biaya: 'wallet', belanja: 'list', kasbon: 'book', keuangan: 'wallet', profil: 'user', pengguna: 'users', pengaturan: 'settings' };
var BN = [
  { id: 'dashboard', t: 'Beranda', ic: 'home', g: ['dashboard'] },
  { id: 'kasir', t: 'Kasir', ic: 'cart', g: ['kasir'] },
  { id: 'barang', t: 'Stok', ic: 'box', g: ['barang', 'stok', 'belanja'] },
  { id: 'keuangan', t: 'Keuangan', ic: 'wallet', g: ['keuangan', 'transaksi', 'kasbon', 'biaya', 'laporan'] },
  { id: 'profil', t: 'Profil', ic: 'user', g: ['profil', 'pengaturan', 'pengguna'] }
];
function NAVOK(id) { return !!S.user && NAV.some(function (n) { return n.id === id && n.r.indexOf(S.user.role) >= 0; }); }
function isOwner() { return S.user && S.user.role === 'pemilik'; }
function ico(n, c) { return '<svg class="ic' + (c ? ' ' + c : '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
function salam() {
  var n = new Date(), h = n.getHours(), w = h < 11 ? 'Selamat pagi' : (h < 15 ? 'Selamat siang' : (h < 18 ? 'Selamat sore' : 'Selamat malam'));
  return w + ', ' + String(S.user.nama).split(' ')[0] + ' · ' + HARI[n.getDay()] + ', ' + n.getDate() + ' ' + BULAN[n.getMonth()] + ' ' + n.getFullYear();
}
function stat(cls, icon, label, val, sub, num, isRp) {
  return '<div class="stat ' + cls + '"><div class="ico">' + ico(icon) + '</div><div class="sb"><div class="l">' + label + '</div><div class="v"' +
    (num != null ? ' data-count="' + num + '"' + (isRp ? ' data-rp="1"' : '') : '') + '>' + val + '</div><div class="s">' + sub + '</div></div></div>';
}
function cartCount() { return sum(S.cart, function (c) { return c.jumlah; }); }
function updBadge() {
  var n = cartCount(), b = $('#cartBadge');
  if (b) { if (n) b.textContent = n; else b.parentNode.removeChild(b); }
  else if (n) { var a = $('#bnav a[href="#kasir"]'); if (a) a.insertAdjacentHTML('beforeend', '<i class="nb" id="cartBadge">' + n + '</i>'); }
}
function renderHeader() {
  var namaToko = D().toko.nama || 'Tokoku';
  $('#brandName').textContent = namaToko;
  document.title = namaToko + ' — Kasir & Manajemen Stok';
  var items = NAV.filter(function (n) { return !n.hub && n.r.indexOf(S.user.role) >= 0; });
  var lastG = '';
  $('#nav').innerHTML = items.map(function (n) {
    var g = NAVGRP[n.id], head = g !== lastG ? '<span class="nav-h">' + g + '</span>' : ''; lastG = g;
    return head + '<a href="#' + n.id + '" data-act="go" class="' + (n.id === S.view ? 'on' : '') + '">' + ico(NAVICON[n.id]) + n.t + '</a>';
  }).join('');
  var cc = cartCount();
  $('#bnav').innerHTML = BN.map(function (n) {
    return '<a href="#' + n.id + '" data-act="go" class="bn' + (n.g.indexOf(S.view) >= 0 ? ' on' : '') + '">' + ico(n.ic) + '<span>' + n.t + '</span>' + (n.id === 'kasir' && cc ? '<i class="nb" id="cartBadge">' + cc + '</i>' : '') + '</a>';
  }).join('');
  renderBell();
}
var VIEWS = {};
var enterT = 0;
function animateCounts(root) {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  $$('[data-count]', root).forEach(function (el) {
    var end = +el.getAttribute('data-count'), isRp = el.hasAttribute('data-rp'), t0 = null, txt = el.textContent;
    if (!(end > 0)) return;
    function step(ts) {
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / 800), e = 1 - Math.pow(1 - p, 3);
      el.textContent = p >= 1 ? txt : (isRp ? rp(end * e) : fmt(end * e));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  });
}
function render(resetScroll) {
  if (!S.user) { showAuth(); return; }
  if (!NAVOK(S.view)) S.view = 'dashboard';
  renderHeader();
  var v = VIEWS[S.view], view = $('#view');
  view.innerHTML = v.html();
  clearTimeout(enterT);
  view.classList.toggle('enter', !!resetScroll);
  if (resetScroll) enterT = setTimeout(function () { view.classList.remove('enter'); }, 900);
  if (v.after) v.after();
  if (resetScroll) { animateCounts(view); window.scrollTo(0, 0); }
}
function showAuth() { if (S.fb && S.fb.auth.currentUser) onUser(S.fb.auth.currentUser); else showLogin(); }
function refresh() { var y = window.scrollY; render(false); window.scrollTo(0, y); }
window.addEventListener('hashchange', function () {
  if (!S.user) return;
  var h = location.hash.replace('#', '');
  if (NAVOK(h)) { S.view = h; render(true); }
});

/* =====================================================================
   8. DASHBOARD
   ===================================================================== */
function miniBars(days) {
  var max = Math.max.apply(null, days.map(function (x) { return x.v; }).concat([1]));
  return '<div class="bars">' + days.map(function (x) {
    return '<div class="bar" title="' + esc(x.t + ': ' + rp(x.v)) + '"><b>' + (x.v ? (x.v >= 1000 ? Math.round(x.v / 1000) + 'rb' : x.v) : '') + '</b><i style="height:' + Math.max(1, Math.round(x.v / max * 100)) + '%"></i><span>' + esc(x.l) + '</span></div>';
  }).join('') + '</div>';
}
function emptyBox(icon, t) { return '<div class="empty2">' + ico(icon) + '<span>' + esc(t) + '</span></div>'; }
VIEWS.dashboard = {
  html: function () {
    var d = D(), st = stok(), tk = today();
    var r = calc(startOf(tk), endOf(tk));
    var aktif = d.barang.filter(function (b) { return !b.arsip; });
    var low = aktif.filter(function (b) { return statusStok(b, st[b.id].sisa) !== 'aman'; }).sort(function (a, b) { return st[a.id].sisa - st[b.id].sisa; });
    var habis = low.filter(function (b) { return st[b.id].sisa <= 0; }).length;
    var owner = isOwner();
    var h = '<div class="ph"><div><h1>Dashboard</h1><div class="gr">' + esc(salam()) + '</div></div><div class="acts"><a class="btn pri" href="#kasir">' + ico('cart') + 'Buka Kasir</a>' + (owner ? '<a class="btn" href="#stok">' + ico('swap') + 'Stok</a>' : '') + '</div></div>';
    var pel = utangList(), piutang = sum(pel, function (c) { return c.saldo; });
    if (owner && !d.barang.length) h += '<div class="card start"><h2>Mulai pakai Tokoku</h2><div class="start-steps"><a href="#barang" class="ss"><i>1</i><span><b>Isi barang</b><small>Tambah satu per satu atau impor dari Excel</small></span></a><a href="#pengguna" class="ss"><i>2</i><span><b>Tambah kasir</b><small>Masukkan email Google kasir</small></span></a><a href="#kasir" class="ss"><i>3</i><span><b>Mulai jualan</b><small>Buka kasir dan cetak nota</small></span></a></div></div>';
    h += '<div class="cards">' + stat('', 'wallet', 'Penjualan hari ini', rp(r.pemasukan), r.trx + ' transaksi', r.pemasukan, true);
    if (owner) h += stat('ok', 'trend', 'Keuntungan kotor', rp(r.laba), 'Penjualan dikurangi modal', r.laba, true);
    h += stat(low.length ? 'warn' : 'ok', low.length ? 'alert' : 'check', 'Stok menipis / habis', low.length, habis + ' habis' + (owner ? ' · nilai stok ' + rp(sum(aktif, function (b) { return Math.max(0, st[b.id].sisa) * b.modal; })) : ''), low.length) +
      stat(piutang ? 'warn' : '', 'book', 'Kasbon belum lunas', rp(piutang), pel.length + ' pelanggan', piutang, true) + '</div>';
    h += '<div class="grid2 dash">';
    var days = [], bln = null;
    if (owner) {
      for (var i = 6; i >= 0; i--) { var k = addDays(tk, -i), rr = calc(startOf(k), endOf(k)); days.push({ l: k.slice(8), t: fd(k), v: rr.pemasukan }); }
      bln = calc(startOf(tk.slice(0, 7) + '-01'), endOf(tk));
      var tot7 = sum(days, function (x) { return x.v; });
      h += '<div class="card fill"><div class="chd"><h2>Penjualan 7 hari</h2><span class="mut">' + rp(tot7) + '</span></div>' + (tot7 ? miniBars(days) : emptyBox('chart', 'Belum ada penjualan minggu ini')) + '</div>';
    }
    var recent = d.nota.slice().sort(function (a, b) { return b.t - a.t; }).filter(function (n) { return owner || n.kasirId === S.user.id; }).slice(0, 5);
    h += '<div class="card fill"><div class="chd"><h2>Transaksi terbaru</h2><a href="#transaksi">Semua</a></div>';
    if (!recent.length) h += emptyBox('receipt', 'Belum ada transaksi');
    else h += '<div class="tw"><table class="rt"><thead><tr><th>No. nota</th><th>Waktu</th><th class="r">Total</th></tr></thead><tbody>' + recent.map(function (n) {
      return '<tr><td data-l="Nota"><a href="#" data-act="nota-lihat" data-id="' + n.id + '">' + esc(n.no) + '</a> ' + (n.mode === 'grosir' ? '<span class="badge pri">Grosir</span>' : '') + (n.batal ? ' <span class="badge bad">Batal</span>' : '') + '</td><td data-l="Waktu">' + fdt(n.t) + '</td><td class="r" data-l="Total">' + rp(n.total) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
    h += '</div>';
    h += '<div class="card fill"><div class="chd"><h2>Stok menipis</h2><a href="#barang">Semua barang</a></div>';
    if (!low.length) h += emptyBox('check', 'Semua stok aman');
    else h += '<div class="tw"><table class="rt"><thead><tr><th>Barang</th><th class="r">Sisa</th><th class="r">Minimum</th></tr></thead><tbody>' + low.slice(0, 5).map(function (b) {
      var s = st[b.id].sisa;
      return '<tr class="' + (s <= 0 ? 'out' : 'low') + '"><td data-l="Barang"><b>' + esc(b.nama) + '</b></td><td class="r" data-l="Sisa">' + fmt(s) + ' ' + esc(b.satuan) + ' ' + statusBadge(statusStok(b, s)) + '</td><td class="r" data-l="Minimum">' + fmt(b.min) + '</td></tr>';
    }).join('') + '</tbody></table></div>' + (low.length > 5 ? '<small class="more-s">dan ' + (low.length - 5) + ' barang lain</small>' : '');
    h += '</div>';
    if (owner) {
      h += '<div class="card fill"><div class="chd"><h2>Terlaris bulan ini</h2><a href="#laporan">Laporan</a></div>' + (bln.terlaris.length ? '<div class="tw"><table class="rt"><thead><tr><th>Barang</th><th class="r">Terjual</th><th class="r">Pendapatan</th></tr></thead><tbody>' + bln.terlaris.slice(0, 5).map(function (x) {
        var b = barangById(x.id);
        return '<tr><td data-l="Barang">' + esc(x.nama) + '</td><td class="r" data-l="Terjual">' + (b ? esc(breakdown(b, x.qty)) : fmt(x.qty) + ' ' + esc(x.satuan)) + '</td><td class="r" data-l="Pendapatan">' + rp(x.pendapatan) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : emptyBox('trend', 'Belum ada penjualan bulan ini')) + '</div>';
    }
    return h + '</div>';
  }
};

/* =====================================================================
   9. BARANG
   ===================================================================== */
var barangUI = { q: '', f: 'semua', arsip: false };
VIEWS.barang = {
  html: function () {
    var owner = isOwner();
    return '<div class="ph"><h1>Data Barang</h1>' + (owner ? '<button class="btn pri" data-act="barang-tambah" type="button">+ Tambah</button>' : '') + '</div>' + (owner ? '<div class="fchips"><a class="chip" href="#stok">' + ico('swap') + 'Stok masuk/keluar</a><a class="chip" href="#belanja">' + ico('list') + 'Belanja</a><button class="chip" data-act="harga-massal" type="button">' + ico('trend') + 'Ubah harga</button><button class="chip" data-act="impor-barang" type="button">' + ico('layers') + 'Impor</button></div>' : '') +
      '<div class="card"><div class="tools"><input id="bSearch" class="inp" placeholder="Cari nama barang…" value="' + esc(barangUI.q) + '" autocomplete="off">' +
      '<select id="bFilter" class="inp"><option value="semua">Semua stok</option><option value="menipis">Menipis / habis</option><option value="habis">Habis saja</option></select>' +
      (owner ? '<label class="chk" style="margin:0"><input type="checkbox" id="bArsip"' + (barangUI.arsip ? ' checked' : '') + '> Tampilkan arsip</label>' : '') + '</div>' +
      '<div class="tw"><table class="rt"><thead><tr><th>Nama barang</th><th>Satuan</th><th class="r">Stok</th><th class="r">Minimum</th>' + (owner ? '<th class="r">Harga modal</th>' : '') + '<th class="r">Harga jual</th><th class="r">Harga grosir</th><th>Status</th>' + (owner ? '<th>Aksi</th>' : '') + '</tr></thead><tbody id="bList"></tbody></table></div></div>';
  },
  after: function () { $('#bFilter').value = barangUI.f; renderBarangRows(); }
};
function expSisa(b) {
  if (!b.exp || b.arsip) return null;
  var a = b.exp.split('-'), t = today().split('-');
  return Math.round((new Date(+a[0], +a[1] - 1, +a[2]) - new Date(+t[0], +t[1] - 1, +t[2])) / 86400000);
}
function expBadge(b) {
  var n = expSisa(b); if (n === null) return '';
  if (n < 0) return '<br><span class="badge bad">Kedaluwarsa ' + fd(b.exp) + '</span>';
  if (n <= 30) return '<br><span class="badge warn">Kedaluwarsa ' + (n === 0 ? 'hari ini' : n + ' hari lagi') + '</span>';
  return '<br><small>Exp ' + fd(b.exp) + '</small>';
}
function renderBarangRows() {
  var d = D(), st = stok(), owner = isOwner(), q = barangUI.q.trim().toLowerCase();
  var rows = d.barang.filter(function (b) {
    if (b.arsip && !(owner && barangUI.arsip)) return false;
    if (q && b.nama.toLowerCase().indexOf(q) < 0 && String(b.kode || '').toLowerCase().indexOf(q) < 0) return false;
    var s = statusStok(b, st[b.id].sisa);
    if (barangUI.f === 'menipis' && s === 'aman') return false;
    if (barangUI.f === 'habis' && s !== 'habis') return false;
    return true;
  }).sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); });
  var cols = owner ? 9 : 7;
  $('#bList').innerHTML = rows.length ? rows.map(function (b) {
    var s = st[b.id].sisa, ss = statusStok(b, s);
    var us = (b.units || []).map(function (u) { return '1 ' + esc(u.nama) + ' = ' + fmt(u.isi) + ' ' + esc(b.satuan); }).join('<br>');
    return '<tr class="' + (b.arsip ? '' : ss === 'habis' ? 'out' : ss === 'menipis' ? 'low' : '') + '"><td data-l="Barang"><b>' + esc(b.nama) + '</b>' + (b.arsip ? ' <span class="badge mut">Arsip</span>' : '') + expBadge(b) + '</td>' +
      '<td data-l="Satuan">' + esc(b.satuan) + (us ? '<br><small>' + us + '</small>' : '') + '</td>' +
      '<td class="r" data-l="Stok">' + qtyHTML(b, s) + '</td><td class="r" data-l="Minimum">' + fmt(b.min) + '</td>' +
      (owner ? '<td class="r" data-l="Modal">' + rp(b.modal) + '</td>' : '') +
      '<td class="r" data-l="Harga jual">' + rp(b.jual) + '<small>/' + esc(b.satuan) + '</small></td>' +
      '<td class="r" data-l="Grosir">' + (b.jualG ? rp(b.jualG) + '<small>/' + esc(b.satuan) + '</small>' : '<small>sama</small>') + '</td>' +
      '<td data-l="Status">' + (b.arsip ? '<span class="badge mut">Tidak aktif</span>' : statusBadge(ss)) + '</td>' +
      (owner ? '<td class="acts-c">' + (b.arsip ? '<button class="btn sm" data-act="barang-aktif" data-id="' + b.id + '" type="button">Aktifkan</button>' :
        '<button class="btn sm" data-act="stok-cepat" data-id="' + b.id + '" type="button">+ Stok</button><button class="btn sm" data-act="barang-edit" data-id="' + b.id + '" type="button">Edit</button>') +
        '<button class="btn sm bad" data-act="barang-hapus" data-id="' + b.id + '" type="button">Hapus</button></td>' : '') + '</tr>';
  }).join('') : '<tr><td colspan="' + cols + '" class="empty nol">' + (d.barang.length ? 'Tidak ada barang yang cocok.' : (owner ? 'Belum ada barang. Klik "+ Tambah Barang".' : 'Belum ada barang.')) + '</td></tr>';
}

/* --- kotak jumlah per satuan (dus / renceng / pcs) --- */
function qtyBoxHTML(b, vals) {
  vals = vals || {};
  return unitsDesc(b).map(function (u) {
    return '<label class="q"><span>' + esc(u.nama) + (u.isi > 1 ? '<small>= ' + fmt(u.isi) + ' ' + esc(b.satuan) + '</small>' : '<small>satuan dasar</small>') + '</span>' +
      '<input type="number" min="0" step="1" inputmode="numeric" class="qi" data-n="' + esc(u.nama) + '" data-isi="' + u.isi + '" placeholder="0" value="' + (vals[u.nama] || '') + '"></label>';
  }).join('');
}
function readQty(box) {
  var tot = 0, bad = false;
  $$('.qi', box).forEach(function (i) {
    var v = i.value.trim(); if (v === '') return;
    var n = Number(v); if (!isFinite(n) || n < 0 || Math.floor(n) !== n) { bad = true; return; }
    tot += n * (+i.getAttribute('data-isi'));
  });
  return { qty: tot, bad: bad };
}
function keepVals(box) { var m = {}; $$('.qi', box).forEach(function (i) { if (i.value !== '') m[i.getAttribute('data-n')] = i.value; }); return m; }

function unitRowHTML(u, base) {
  return '<div class="urow"><input class="u-nama" list="dlGrosir" placeholder="mis. dus" value="' + esc(u ? u.nama : '') + '" autocomplete="off"><span>=</span>' +
    '<input class="u-isi" type="number" min="2" step="1" inputmode="numeric" placeholder="isi" value="' + (u ? u.isi : '') + '"' + (u ? ' data-manual="1"' : '') + '><span class="u-sat">' + esc(base) + '</span>' +
    '<button class="btn sm bad" type="button" data-act="u-del" aria-label="Hapus satuan">&times;</button></div>';
}
function readUnitsRaw() {
  var base = ($('#mSatuan').value || '').trim(), res = [];
  $$('#mUnits .urow').forEach(function (r) { var n = r.querySelector('.u-nama').value.trim(), i = Number(r.querySelector('.u-isi').value); if (n && i >= 2 && Math.floor(i) === i) res.push({ nama: n, isi: i }); });
  return { satuan: base || 'pcs', units: res };
}
function modalHint() {
  var r = readUnitsRaw(), m = getMoney('#mModal', $('#modal')), j = getMoney('#mJual', $('#modal')), jg = getMoney('#mJualG', $('#modal'));
  var out = [];
  r.units.forEach(function (u) { out.push('1 ' + esc(u.nama) + ' = ' + fmt(u.isi) + ' ' + esc(r.satuan) + (m ? ' · modal ' + rp(m * u.isi) : '') + (j ? ' · jual ' + rp(j * u.isi) : '')); });
  var warn = j && m && j < m ? '<br><b>Perhatian:</b> harga jual lebih kecil dari harga modal.' : '';
  if (jg && j && jg > j) warn += '<br><b>Perhatian:</b> harga grosir lebih mahal dari harga eceran.';
  var el = $('#mHint'); if (!el) return;
  el.hidden = !(out.length || warn);
  el.className = 'hint' + (warn ? ' warn' : '');
  el.innerHTML = out.join('<br>') + warn;
}
function rebuildStokAwal() {
  var box = $('#mQty'); if (!box) return;
  var r = readUnitsRaw(), keep = keepVals(box);
  box.innerHTML = qtyBoxHTML({ satuan: r.satuan, units: r.units }, keep);
  updStokAwalTot();
}
function updStokAwalTot() {
  var box = $('#mQty'); if (!box) return;
  var r = readUnitsRaw(), q = readQty(box);
  $('#mQtyTot').innerHTML = q.bad ? '<span style="color:var(--bad)">Jumlah harus bilangan bulat.</span>' : 'Total stok awal: <b>' + fmt(q.qty) + ' ' + esc(r.satuan) + '</b>' + (r.units.length && q.qty ? ' (' + esc(breakdown({ satuan: r.satuan, units: r.units }, q.qty)) + ')' : '');
}
function hargaMassal() {
  openModal('<form data-form="harga-massal" novalidate><h3>Ubah harga jual semua barang</h3>' +
    '<p class="mut">Naikkan atau turunkan harga jual (eceran dan grosir) semua barang aktif sekaligus. Harga modal tidak berubah.</p>' +
    '<label class="fld"><span>Persen perubahan (isi minus untuk turun, contoh 5 atau -3)</span><input id="hmPersen" type="number" step="0.5" inputmode="decimal" placeholder="5" autocomplete="off"></label>' +
    '<label class="fld"><span>Dibulatkan ke</span><select id="hmBulat"><option value="1">Tidak dibulatkan</option><option value="100" selected>Rp 100 terdekat</option><option value="500">Rp 500 terdekat</option><option value="1000">Rp 1.000 terdekat</option></select></label>' +
    '<div class="hint" id="hmInfo">Isi persen untuk melihat contoh.</div><div class="msg err" id="hmMsg"></div>' +
    '<div class="mbtn"><button class="btn" type="button" data-act="modal-close">Batal</button><button class="btn pri" type="submit" id="hmSave">Terapkan</button></div></form>', true);
}
function hmHitung(v, p, k) { var x = v * (1 + p / 100); return k > 1 ? Math.round(x / k) * k : Math.round(x); }
function hmInfo() {
  var p = parseFloat($('#hmPersen').value), k = +$('#hmBulat').value, a = D().barang.filter(function (b) { return !b.arsip; });
  $('#hmInfo').innerHTML = isNaN(p) ? 'Isi persen untuk melihat contoh.' : a.length ? 'Contoh: <b>' + esc(a[0].nama) + '</b> ' + rp(a[0].jual) + ' menjadi <b>' + rp(hmHitung(a[0].jual, p, k)) + '</b>. Berlaku untuk ' + a.length + ' barang.' : 'Belum ada barang.';
}
function saveHargaMassal(btn) {
  var p = parseFloat($('#hmPersen').value), k = +$('#hmBulat').value, msg = $('#hmMsg');
  if (isNaN(p) || p === 0) { msg.textContent = 'Isi persen perubahan, tidak boleh 0.'; flash(btn, false); return; }
  if (p < -50 || p > 100) { msg.textContent = 'Persen harus antara -50 dan 100.'; flash(btn, false); return; }
  var a = D().barang.filter(function (b) { return !b.arsip; });
  if (!a.length) { msg.textContent = 'Belum ada barang.'; flash(btn, false); return; }
  a.forEach(function (b) { b.jual = Math.max(1, hmHitung(b.jual, p, k)); if (b.jualG) b.jualG = Math.max(1, hmHitung(b.jualG, p, k)); });
  if (!save()) { flash(btn, false); return; }
  closeModal(); refresh(); toast('Harga ' + a.length + ' barang ' + (p > 0 ? 'dinaikkan ' : 'diturunkan ') + Math.abs(p) + '%.', 'ok');
}
function formBarang(b, dup) {
  var edit = !!b && !dup; b = b || { nama: '', satuan: 'pcs', modal: 0, jual: 0, jualG: 0, min: 5, units: [] };
  var h = '<form data-form="barang" data-id="' + (edit ? b.id : '') + '" novalidate><h3>' + (edit ? 'Edit Barang' : 'Tambah Barang') + '</h3>' +
    '<label class="fld"><span>Nama barang</span><input id="mNama" value="' + esc(b.nama) + '" placeholder="Contoh: Indomie Goreng" autocomplete="off"></label>' +
    '<label class="fld"><span>Kode barcode (opsional)</span><div class="kode-w"><input id="mKode" value="' + esc(b.kode || '') + '" placeholder="Scan atau ketik kode" autocomplete="off" inputmode="text"><button type="button" class="btn" data-act="scan-form">' + ico('scan') + 'Scan</button></div></label><div id="mScanBox"></div>' +
    '<label class="fld"><span>Satuan dasar (satuan terkecil yang dijual eceran)</span><input id="mSatuan" list="dlSatuan" value="' + esc(b.satuan) + '" autocomplete="off"></label>' +
    '<div class="sub">Satuan grosir (opsional)</div><div id="mUnits">' + (b.units || []).map(function (u) { return unitRowHTML(u, b.satuan); }).join('') + '</div>' +
    '<button class="btn sm" type="button" data-act="u-add">+ Tambah satuan grosir</button>' +
    '<div class="hint" id="mHint" hidden style="margin-top:.7em"></div>' +
    '<div class="sub">Harga (per satuan dasar)</div>' +
    '<div class="row2">' + moneyField('mModal', 'Harga modal', b.modal) + moneyField('mJual', 'Harga jual eceran', b.jual) + '</div>' +
    moneyField('mJualG', 'Harga jual grosir (opsional, kosongkan jika sama dengan eceran)', b.jualG) +
    '<label class="fld"><span>Stok minimum (peringatan, dalam satuan dasar)</span><input id="mMin" type="number" min="0" step="1" inputmode="numeric" value="' + b.min + '"></label>' +
    '<label class="fld"><span>Tanggal kedaluwarsa (opsional)</span><input id="mExp" type="date" value="' + esc(b.exp || '') + '"></label>' +
    (edit ? '' : '<div class="sub">Stok awal</div><div class="qbox" id="mQty"></div><div class="hint" id="mQtyTot"></div>') +
    '<div class="msg err" id="mMsg"></div><div class="mbtn"><button class="btn" type="button" data-act="modal-close">Batal</button><button class="btn pri" type="submit" id="mSave">Simpan</button></div></form>';
  openModal(h, true);
  modalHint();
  if (!edit) rebuildStokAwal();
}
function saveBarang(form, btn) {
  var id = form.getAttribute('data-id'), d = D(), msg = $('#mMsg');
  var nama = $('#mNama').value.trim(), satuan = $('#mSatuan').value.trim(), kode = ($('#mKode').value || '').trim();
  var exp = ($('#mExp').value || '').trim(), modal = getMoney('#mModal', form), jual = getMoney('#mJual', form), jualG = getMoney('#mJualG', form), min = Number($('#mMin').value || 0);
  var err = '';
  var units = [];
  if (!nama) err = 'Nama barang wajib diisi.';
  else if (d.barang.some(function (x) { return x.id !== id && !x.arsip && x.nama.toLowerCase() === nama.toLowerCase(); })) err = 'Nama barang sudah ada.';
  else if (!satuan) err = 'Satuan dasar wajib diisi.';
  if (!err) {
    var names = [satuan.toLowerCase()];
    $$('#mUnits .urow').forEach(function (r) {
      if (err) return;
      var n = r.querySelector('.u-nama').value.trim(), iv = r.querySelector('.u-isi').value.trim(), i = Number(iv);
      if (!n && !iv) return;
      if (!n) { err = 'Nama satuan grosir belum diisi.'; return; }
      if (!(i >= 2) || Math.floor(i) !== i) { err = 'Isi "' + n + '" harus bilangan bulat minimal 2.'; return; }
      if (names.indexOf(n.toLowerCase()) >= 0) { err = 'Nama satuan "' + n + '" dobel.'; return; }
      names.push(n.toLowerCase()); units.push({ nama: n, isi: i });
    });
  }
  if (!err && kode && d.barang.some(function (x) { return x.id !== id && !x.arsip && x.kode && x.kode === kode; })) err = 'Kode barcode ini sudah dipakai barang lain.';
  if (!err && !(jual > 0)) err = 'Harga jual wajib diisi.';
  if (!err && !(min >= 0 && Math.floor(min) === min)) err = 'Stok minimum harus bilangan bulat.';
  var awal = 0;
  if (!err && !id) { var q = readQty($('#mQty')); if (q.bad) err = 'Stok awal harus bilangan bulat.'; awal = q.qty; }
  if (err) { msg.textContent = err; flash(btn, false); return; }
  units.forEach(function (u) { d.presets[u.nama.toLowerCase()] = u.isi; });
  var b;
  if (id) {
    b = barangById(id); b.nama = nama; b.kode = kode; b.satuan = satuan; b.units = units; b.modal = modal; b.jual = jual; b.jualG = jualG; b.min = min; b.exp = exp;
  } else {
    b = { id: uid(), nama: nama, kode: kode, satuan: satuan, units: units, modal: modal, jual: jual, jualG: jualG, min: min, exp: exp, arsip: false };
    d.barang.push(b);
    if (awal > 0) d.gerak.push({ id: uid(), t: Date.now(), barangId: b.id, jenis: 'masuk', qty: awal, alasan: 'Stok awal', ket: '', harga: modal, user: S.user.nama });
  }
  if (!save()) { flash(btn, false); return; }
  btn.disabled = true; flash(btn, true, 'Tersimpan ✓', 700);
  setTimeout(function () { closeModal(); refresh(); toast(id ? 'Barang diperbarui.' : 'Barang ditambahkan.', 'ok'); }, 650);
}
/* ---------- impor barang dari Excel/CSV ---------- */
function parseTabel(txt) {
  txt = String(txt || '').replace(/^\ufeff/, '');
  var first = txt.split(/\r?\n/)[0] || '', cnt = { '\t': 0, ';': 0, ',': 0 };
  first.replace(/[\t;,]/g, function (c) { cnt[c]++; return c; });
  var dl = cnt['\t'] >= cnt[';'] && cnt['\t'] >= cnt[','] && cnt['\t'] ? '\t' : (cnt[';'] >= cnt[','] ? ';' : ',');
  var rows = [], row = [], cell = '', q = false, i, c;
  for (i = 0; i < txt.length; i++) {
    c = txt.charAt(i);
    if (q) { if (c === '"') { if (txt.charAt(i + 1) === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === dl) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt.charAt(i + 1) === '\n') i++; row.push(cell); cell = ''; rows.push(row); row = []; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
}
function angka(v) { var n = String(v == null ? '' : v).replace(/[^\d]/g, ''); return n ? Number(n) : 0; }
var KOL = { nama: /^(nama|barang|nama barang|produk)$/, satuan: /^(satuan|unit)$/, modal: /^(harga[ _]?modal|modal|harga[ _]?beli|beli|hpp)$/, jual: /^(harga[ _]?jual|jual|harga|eceran|harga[ _]?eceran)$/, jualG: /^(harga[ _]?grosir|grosir)$/, stok: /^(stok|stok[ _]?awal|qty|jumlah)$/, min: /^(stok[ _]?minimum|minimum|min)$/, kode: /^(kode|barcode|kode[ _]?barcode|kode[ _]?barang|sku)$/ };
function imporBaca(txt) {
  var rows = parseTabel(txt), map = { nama: 0, satuan: 1, modal: 2, jual: 3, jualG: 4, stok: 5, min: 6, kode: 7 }, d = D();
  if (!rows.length) return { ok: [], skip: [], err: [] };
  var head = rows[0].map(function (x) { return String(x).trim().toLowerCase(); }), found = {}, hasHead = false;
  head.forEach(function (h, ix) { Object.keys(KOL).forEach(function (k) { if (KOL[k].test(h) && found[k] === undefined) { found[k] = ix; hasHead = true; } }); });
  if (hasHead && found.nama !== undefined) { map = {}; Object.keys(KOL).forEach(function (k) { map[k] = found[k]; }); rows = rows.slice(1); }
  var ada = {}; d.barang.forEach(function (b) { if (!b.arsip) ada[b.nama.toLowerCase()] = 1; });
  var out = { ok: [], skip: [], err: [] };
  rows.slice(0, 500).forEach(function (r, ix) {
    function g(k) { return map[k] === undefined ? '' : String(r[map[k]] == null ? '' : r[map[k]]).trim(); }
    var nama = g('nama'), no = ix + (hasHead ? 2 : 1);
    if (!nama) { out.err.push('Baris ' + no + ': nama kosong'); return; }
    var jual = angka(g('jual'));
    if (!(jual > 0)) { out.err.push('Baris ' + no + ' (' + nama + '): harga jual kosong'); return; }
    if (ada[nama.toLowerCase()]) { out.skip.push(nama); return; }
    ada[nama.toLowerCase()] = 1;
    var min = g('min') === '' ? 5 : angka(g('min'));
    out.ok.push({ nama: nama.slice(0, 120), satuan: (g('satuan') || 'pcs').slice(0, 30), modal: angka(g('modal')), jual: jual, jualG: angka(g('jualG')), min: min, stok: angka(g('stok')), kode: g('kode').slice(0, 40) });
  });
  return out;
}
var imp = null;
function imporModal() {
  imp = null;
  openModal('<h3>Impor barang</h3>' +
    '<div class="imp-steps"><div><i>1</i><span>Unduh template, isi di Excel, simpan sebagai CSV</span><button class="btn sm" type="button" data-act="impor-templ">Unduh template</button></div>' +
    '<div><i>2</i><span>Pilih file CSV, atau tempel baris dari Excel di bawah</span><label class="btn sm" style="cursor:pointer">Pilih file<input type="file" id="impFile" accept=".csv,.tsv,.txt,text/csv,text/plain" hidden></label></div></div>' +
    '<textarea id="impTxt" class="inp" rows="5" placeholder="nama; satuan; harga modal; harga jual; harga grosir; stok awal; stok minimum; kode barcode" spellcheck="false"></textarea>' +
    '<div id="impRes"></div><div class="mbtn"><button class="btn" type="button" data-act="modal-close">Batal</button><button class="btn pri" type="button" data-act="impor-cek" id="impBtn">Periksa</button></div>', true);
}
function imporCek() {
  var r = imporBaca($('#impTxt').value);
  imp = r;
  var h = '';
  if (!r.ok.length && !r.skip.length && !r.err.length) h = '<div class="msg err">Belum ada data. Pilih file atau tempel dulu.</div>';
  else {
    h = '<div class="imp-sum"><span class="badge ok">' + r.ok.length + ' siap diimpor</span>' + (r.skip.length ? '<span class="badge mut">' + r.skip.length + ' sudah ada (dilewati)</span>' : '') + (r.err.length ? '<span class="badge bad">' + r.err.length + ' bermasalah</span>' : '') + '</div>';
    if (r.ok.length) h += '<div class="tw imp-tbl"><table class="rt"><thead><tr><th>Nama</th><th>Satuan</th><th class="r">Modal</th><th class="r">Jual</th><th class="r">Stok</th></tr></thead><tbody>' + r.ok.slice(0, 8).map(function (x) { return '<tr><td data-l="Nama">' + esc(x.nama) + '</td><td data-l="Satuan">' + esc(x.satuan) + '</td><td class="r" data-l="Modal">' + rp(x.modal) + '</td><td class="r" data-l="Jual">' + rp(x.jual) + '</td><td class="r" data-l="Stok">' + fmt(x.stok) + '</td></tr>'; }).join('') + '</tbody></table></div>' + (r.ok.length > 8 ? '<small>dan ' + (r.ok.length - 8) + ' barang lain</small>' : '');
    if (r.err.length) h += '<div class="msg err" style="display:block;margin-top:.5em">' + r.err.slice(0, 5).map(esc).join('<br>') + (r.err.length > 5 ? '<br>…' : '') + '</div>';
  }
  $('#impRes').innerHTML = h;
  var b = $('#impBtn');
  if (r.ok.length) { b.textContent = 'Impor ' + r.ok.length + ' barang'; b.setAttribute('data-act', 'impor-ok'); }
  else { b.textContent = 'Periksa'; b.setAttribute('data-act', 'impor-cek'); }
}
function imporOk(btn) {
  if (!imp || !imp.ok.length) return;
  var d = D(), n = imp.ok.length, t = Date.now();
  imp.ok.forEach(function (x) {
    var kd = x.kode && !d.barang.some(function (o) { return !o.arsip && o.kode === x.kode; }) ? x.kode : '';
    var b = { id: uid(), nama: x.nama, kode: kd, satuan: x.satuan, units: [], modal: x.modal, jual: x.jual, jualG: x.jualG, min: x.min, arsip: false };
    d.barang.push(b);
    if (x.stok > 0) d.gerak.push({ id: uid(), t: t, barangId: b.id, jenis: 'masuk', qty: x.stok, alasan: 'Stok awal', ket: 'Impor', harga: x.modal, user: S.user.nama });
  });
  if (!save()) { flash(btn, false); return; }
  imp = null; closeModal(); refresh(); toast(n + ' barang berhasil diimpor.', 'ok');
}
function hapusBarang(id) {
  var b = barangById(id); if (!b) return;
  var pakai = D().gerak.some(function (g) { return g.barangId === id && g.ref; }) || D().nota.some(function (n) { return n.items.some(function (i) { return i.barangId === id; }); });
  confirmBox({ judul: pakai ? 'Arsipkan barang?' : 'Hapus barang?', bahaya: true, ya: pakai ? 'Arsipkan' : 'Hapus',
    html: pakai ? '<b>' + esc(b.nama) + '</b> sudah punya riwayat penjualan, jadi tidak dihapus permanen. Barang diarsipkan: tidak tampil di kasir, laporan lama tetap utuh. Bisa diaktifkan lagi.'
      : 'Barang <b>' + esc(b.nama) + '</b> dan seluruh catatan stoknya akan dihapus permanen.' }).then(function (ok) {
    if (!ok) return;
    if (pakai) b.arsip = true; else { D().barang = D().barang.filter(function (x) { return x.id !== id; }); D().gerak = D().gerak.filter(function (g) { return g.barangId !== id; }); }
    save(); refresh(); toast(pakai ? 'Barang diarsipkan.' : 'Barang dihapus.', 'ok');
  });
}

/* =====================================================================
   10. STOK MASUK / KELUAR + RIWAYAT STOK
   ===================================================================== */
var ALASAN_MASUK = ['Pembelian', 'Retur dari pelanggan', 'Koreksi stok'];
var ALASAN_KELUAR = ['Kadaluarsa', 'Rusak', 'Dipakai sendiri', 'Hilang', 'Koreksi stok', 'Lainnya'];
VIEWS.stok = {
  html: function () {
    var d = D(), m = S.stokMode;
    var opts = d.barang.filter(function (b) { return !b.arsip; }).sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); });
    if (!S.riw) S.riw = { q: '', jenis: '', dari: addDays(today(), -30), sampai: today() };
    var h = '<div class="ph"><h1>Stok Masuk / Keluar</h1></div><div class="card"><div class="seg" id="sSeg"><button type="button" data-act="smode" data-v="masuk" class="masuk' + (m === 'masuk' ? ' on' : '') + '">Barang Masuk</button><button type="button" data-act="smode" data-v="keluar" class="keluar' + (m === 'keluar' ? ' on' : '') + '">Barang Keluar</button></div>' +
      '<form data-form="stok" novalidate style="margin-top:1em">';
    if (!opts.length) h += '<div class="empty">Belum ada barang. Tambah barang dulu di menu Barang.</div></form></div>';
    else {
      h += '<div class="row2"><label class="fld"><span>Barang</span><select id="sBarang">' + opts.map(function (b) { return '<option value="' + b.id + '">' + esc(b.nama) + '</option>'; }).join('') + '</select></label>' +
        '<label class="fld"><span>Tanggal</span><input id="sTgl" type="date" value="' + today() + '" max="' + today() + '"></label></div>' +
        '<div class="hint" id="sInfo"></div>' +
        '<div class="fld"><span style="font-weight:600;font-size:.88rem;display:block;margin-bottom:.3em">Jumlah (isi salah satu atau beberapa)</span><div class="qbox" id="sQty"></div><div class="hint" id="sTot" style="margin-top:.6em"></div></div>' +
        '<div id="sMasukW">' + moneyField('sHarga', 'Harga modal per satuan dasar', 0) + '<div class="hint" id="sBeli"></div>' +
        '<label class="chk"><input type="checkbox" id="sUpd" checked> Perbarui harga modal barang dengan harga ini</label></div>' +
        '<div class="row2"><label class="fld"><span>Alasan</span><select id="sAlasan"></select></label><label class="fld"><span id="sKetL">Keterangan / supplier (opsional)</span><input id="sKet" autocomplete="off"></label></div>' +
        '<div class="msg" id="sMsg"></div><button class="btn pri lg" type="submit" id="sSave">Simpan</button></form></div>';
      h += '<div class="card"><h2>Riwayat stok</h2><div class="tools"><input id="rQ" class="inp" placeholder="Cari barang…" value="' + esc(S.riw.q) + '">' +
        '<select id="rJenis" class="inp"><option value="">Masuk &amp; keluar</option><option value="masuk">Masuk saja</option><option value="keluar">Keluar saja</option></select>' +
        '<input id="rDari" type="date" class="inp" value="' + S.riw.dari + '"><input id="rSampai" type="date" class="inp" value="' + S.riw.sampai + '"></div>' +
        '<div class="tw"><table class="rt"><thead><tr><th>Waktu</th><th>Barang</th><th>Jenis</th><th class="r">Jumlah</th><th class="r">Saldo</th><th>Alasan</th><th>Oleh</th></tr></thead><tbody id="rList"></tbody></table></div></div>';
    }
    return h;
  },
  after: function () {
    if (!$('#sBarang')) return;
    if (S.stokPre && barangById(S.stokPre) && !barangById(S.stokPre).arsip) $('#sBarang').value = S.stokPre;
    S.stokPre = null;
    $('#rJenis').value = S.riw.jenis;
    stokPilih();
    renderRiwayat($('#rList'), S.riw, true);
  }
};
function stokPilih() {
  var b = barangById($('#sBarang').value); if (!b) return;
  var m = S.stokMode, st = stok()[b.id];
  $('#sQty').innerHTML = qtyBoxHTML(b);
  $('#sMasukW').hidden = m !== 'masuk';
  $('#sAlasan').innerHTML = (m === 'masuk' ? ALASAN_MASUK : ALASAN_KELUAR).map(function (a) { return '<option>' + a + '</option>'; }).join('');
  $('#sKetL').textContent = m === 'masuk' ? 'Keterangan / supplier (opsional)' : 'Keterangan (opsional)';
  $('#sSave').textContent = m === 'masuk' ? 'Simpan Barang Masuk' : 'Simpan Barang Keluar';
  $('#sSave').dataset.orig = $('#sSave').textContent;
  setMoney($('#sHarga'), b.modal);
  $('#sInfo').innerHTML = 'Stok sekarang: <b>' + fmt(st.sisa) + ' ' + esc(b.satuan) + '</b>' + (b.units.length ? ' (' + esc(breakdown(b, st.sisa)) + ')' : '') + ' · Minimum ' + fmt(b.min);
  stokHitung();
}
function stokHitung() {
  var b = barangById($('#sBarang').value); if (!b) return;
  var q = readQty($('#sQty')), m = S.stokMode, sisa = stok()[b.id].sisa;
  var after = m === 'masuk' ? sisa + q.qty : sisa - q.qty;
  $('#sTot').innerHTML = q.bad ? '<span style="color:var(--bad)">Jumlah harus bilangan bulat.</span>' :
    (m === 'masuk' ? 'Menambah ' : 'Mengurangi ') + '<b>' + fmt(q.qty) + ' ' + esc(b.satuan) + '</b>' + (b.units.length && q.qty ? ' (' + esc(breakdown(b, q.qty)) + ')' : '') + ' → stok menjadi <b>' + fmt(after) + ' ' + esc(b.satuan) + '</b>';
  if (m === 'masuk') { var h = getMoney('#sHarga'); $('#sBeli').innerHTML = 'Total pembelian: <b>' + rp(h * q.qty) + '</b>'; }
}
function saveStok(btn) {
  var b = barangById($('#sBarang').value), m = S.stokMode, msg = $('#sMsg');
  var q = readQty($('#sQty')), tgl = $('#sTgl').value || today(), alasan = $('#sAlasan').value, ket = $('#sKet').value.trim();
  var err = '';
  if (!b) err = 'Pilih barang.';
  else if (q.bad) err = 'Jumlah harus bilangan bulat.';
  else if (!(q.qty > 0)) err = 'Isi jumlah barang dulu.';
  else if (m === 'keluar' && q.qty > stok()[b.id].sisa) err = 'Stok tidak cukup. Sisa ' + fmt(stok()[b.id].sisa) + ' ' + b.satuan + '.';
  else if (tgl > today()) err = 'Tanggal tidak boleh di masa depan.';
  var harga = m === 'masuk' ? getMoney('#sHarga') : b ? b.modal : 0;
  if (!err && m === 'masuk' && alasan === 'Pembelian' && !(harga > 0)) err = 'Isi harga modal untuk pembelian.';
  if (err) { msg.className = 'msg err'; msg.textContent = err; flash(btn, false); return; }
  var t = tgl === today() ? Date.now() : startOf(tgl) + 12 * 3600000;
  D().gerak.push({ id: uid(), t: t, barangId: b.id, jenis: m, qty: q.qty, alasan: alasan, ket: ket, harga: harga, user: S.user.nama });
  var info = '';
  if (m === 'masuk' && $('#sUpd').checked && harga > 0 && harga !== b.modal) { b.modal = harga; info = ' Harga modal diperbarui.'; }
  if (!save()) { flash(btn, false); return; }
  var txt = (m === 'masuk' ? '+' : '-') + fmt(q.qty) + ' ' + b.satuan + ' ' + b.nama;
  flash(btn, true, 'Tersimpan ✓', 900);
  toast(txt + ' tercatat.' + info, 'ok');
  $$('#sQty .qi').forEach(function (i) { i.value = ''; }); $('#sKet').value = '';
  var st = stok()[b.id];
  $('#sInfo').innerHTML = 'Stok sekarang: <b>' + fmt(st.sisa) + ' ' + esc(b.satuan) + '</b>' + (b.units.length ? ' (' + esc(breakdown(b, st.sisa)) + ')' : '') + ' · Minimum ' + fmt(b.min);
  stokHitung(); msg.textContent = '';
  renderRiwayat($('#rList'), S.riw, true);
}
function saldoMap() {
  var g = D().gerak.slice().sort(function (a, b) { return a.t - b.t || 0; }), run = {}, map = {};
  g.forEach(function (x) { run[x.barangId] = (run[x.barangId] || 0) + (x.jenis === 'masuk' ? x.qty : -x.qty); map[x.id] = run[x.barangId]; });
  return map;
}
function renderRiwayat(tbody, f, limit) {
  var d = D(), q = (f.q || '').toLowerCase(), sm = saldoMap();
  var from = f.dari ? startOf(f.dari) : 0, to = f.sampai ? endOf(f.sampai) : Infinity;
  var rows = d.gerak.filter(function (g) { var b = barangById(g.barangId); return b && g.t >= from && g.t <= to && (!f.jenis || g.jenis === f.jenis) && (!q || b.nama.toLowerCase().indexOf(q) >= 0); }).sort(function (a, b) { return b.t - a.t; });
  var total = rows.length; if (limit) rows = rows.slice(0, 150);
  tbody.innerHTML = rows.length ? rows.map(function (g) {
    var b = barangById(g.barangId);
    return '<tr><td data-l="Waktu" class="nowrap">' + fdt(g.t) + '</td><td data-l="Barang"><b>' + esc(b.nama) + '</b></td><td data-l="Jenis"><span class="badge ' + (g.jenis === 'masuk' ? 'ok' : 'bad') + '">' + (g.jenis === 'masuk' ? 'Masuk' : 'Keluar') + '</span></td>' +
      '<td class="r" data-l="Jumlah">' + (g.jenis === 'masuk' ? '+' : '-') + fmt(g.qty) + ' ' + esc(b.satuan) + (b.units.length ? '<br><small>' + esc(breakdown(b, g.qty)) + '</small>' : '') + '</td>' +
      '<td class="r" data-l="Saldo">' + fmt(sm[g.id]) + '</td><td data-l="Alasan">' + esc(g.alasan) + (g.ket ? '<br><small>' + esc(g.ket) + '</small>' : '') + '</td><td data-l="Oleh">' + esc(g.user || '') + '</td></tr>';
  }).join('') + (total > rows.length ? '<tr><td colspan="7" class="empty nol">Menampilkan ' + rows.length + ' dari ' + total + ' catatan. Persempit filter tanggal.</td></tr>' : '') :
    '<tr><td colspan="7" class="empty nol">Belum ada catatan pada filter ini.</td></tr>';
}

/* =====================================================================
   11. KASIR
   ===================================================================== */
function calcCart() {
  var st = stok(), need = {}, lines = [], sub = 0;
  S.cart.forEach(function (c, i) {
    var b = barangById(c.barangId); if (!b || b.arsip) return;
    var isi = isiOf(b, c.unit), harga = isi * hargaJual(b, S.kmode), jml = c.jumlah, qty = jml * isi;
    need[b.id] = (need[b.id] || 0) + qty;
    lines.push({ i: i, b: b, c: c, isi: isi, harga: harga, sub: harga * jml, qty: qty });
    sub += harga * jml;
  });
  lines.forEach(function (l) { l.err = need[l.b.id] > st[l.b.id].sisa ? 'Stok tidak cukup (sisa ' + fmt(st[l.b.id].sisa) + ' ' + l.b.satuan + ')' : (!(l.c.jumlah >= 1) || Math.floor(l.c.jumlah) !== l.c.jumlah ? 'Jumlah harus bilangan bulat' : ''); });
  var dp = S.kmode === 'grosir' ? Math.min(100, Math.max(0, parseFloat(String(S.k.diskon).replace(',', '.')) || 0)) : 0;
  var diskon = Math.round(sub * dp / 100);
  return { lines: lines, subtotal: sub, diskonP: dp, diskon: diskon, total: sub - diskon, hasErr: lines.some(function (l) { return l.err; }) };
}
VIEWS.kasir = {
  html: function () {
    var g = S.kmode === 'grosir';
    return '<div class="ph"><h1>Kasir</h1><div class="seg"><button type="button" data-act="kmode" data-v="eceran" class="' + (!g ? 'on' : '') + '">Eceran</button><button type="button" data-act="kmode" data-v="grosir" class="' + (g ? 'on' : '') + '">Grosir</button></div></div>' +
      '<div class="pos"><section class="card"><div class="srow"><input id="kSearch" class="inp" placeholder="Cari nama atau scan barcode…" autocomplete="off"><button type="button" class="btn" data-act="scan-kasir" aria-label="Scan barcode">' + ico('scan') + '<span>Scan</span></button></div><div class="plist" id="kList"></div></section>' +
      '<section class="card" id="kCartCard"><h2>Keranjang <small id="kMode">' + (g ? '(harga grosir)' : '(harga eceran)') + '</small></h2>' +
      '<div id="kGrosirW"' + (g ? '' : ' hidden') + '><div class="row2"><label class="fld"><span>Nama pembeli</span><input id="kPembeli" value="' + esc(S.k.pembeli) + '" autocomplete="off"></label><label class="fld"><span>Diskon (%)</span><input id="kDiskon" type="number" min="0" max="100" step="0.5" inputmode="decimal" value="' + esc(S.k.diskon) + '"></label></div></div>' +
      '<div id="kCart"></div>' +
      '<div id="kTotals"></div>' +
      moneyField('kBayar', 'Uang bayar', S.k.bayar) +
      '<div class="quick" id="kQuick"></div><div class="tot"><span>Kembalian</span><b id="kKembali">Rp 0</b></div><div class="msg" id="kMsg"></div>' +
      '<button class="btn pri lg" id="kBayarBtn" data-act="bayar" type="button">Bayar &amp; Cetak Nota</button>' +
      '<button class="btn" style="width:100%;margin-top:.5em" data-act="kasbon-kasir" type="button">' + ico('book') + 'Catat sebagai kasbon</button>' +
      '<button class="btn bad" style="width:100%;margin-top:.5em" data-act="kosong" type="button">Kosongkan keranjang</button></section></div>' +
      '<div class="kbar" id="kBar" hidden><span id="kBarTxt"></span><button class="btn" type="button" data-act="ke-keranjang">Lihat keranjang</button></div>';
  },
  after: function () { renderPList(); renderCart(); }
};
function renderPList() {
  var q = ($('#kSearch') ? $('#kSearch').value : '').trim().toLowerCase(), st = stok();
  var list = D().barang.filter(function (b) { return !b.arsip && (!q || b.nama.toLowerCase().indexOf(q) >= 0 || String(b.kode || '').toLowerCase() === q); }).sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); }).slice(0, 60);
  $('#kList').innerHTML = list.length ? list.map(function (b) {
    var s = st[b.id].sisa;
    return '<button type="button" class="pc" data-act="add" data-id="' + b.id + '"' + (s <= 0 ? ' disabled' : '') + '><span class="n">' + esc(b.nama) + '</span><span class="p">' + rp(hargaJual(b, S.kmode)) + '<small>/' + esc(b.satuan) + '</small></span><span class="s">' + (s <= 0 ? 'Stok habis' : 'Stok ' + fmt(s) + ' ' + esc(b.satuan)) + (s > 0 && s <= b.min ? ' · menipis' : '') + '</span></button>';
  }).join('') : '<div class="empty" style="grid-column:1/-1">' + (D().barang.length ? 'Barang tidak ditemukan.' : 'Belum ada barang. Pemilik dapat menambah di menu Barang.') + '</div>';
}
function renderCart() {
  var c = calcCart();
  $('#kCart').innerHTML = c.lines.length ? c.lines.map(function (l) {
    return '<div class="cl' + (l.err ? ' bad' : '') + '"><div class="cl-h"><span>' + esc(l.b.nama) + '</span><span>' + rp(l.sub) + '</span></div>' +
      '<div class="cl-b"><input type="number" min="1" step="1" inputmode="numeric" class="c-qty" data-i="' + l.i + '" value="' + l.c.jumlah + '"><select class="c-unit" data-i="' + l.i + '">' +
      unitsOf(l.b).map(function (u) { return '<option value="' + esc(u.nama) + '"' + (u.nama === l.c.unit ? ' selected' : '') + '>' + esc(u.nama) + (u.isi > 1 ? ' (' + fmt(u.isi) + ' ' + esc(l.b.satuan) + ')' : '') + '</option>'; }).join('') +
      '</select><small>@ ' + rp(l.harga) + '</small><button type="button" class="btn sm bad" data-act="del" data-i="' + l.i + '" aria-label="Hapus">&times;</button></div>' +
      (l.isi > 1 ? '<small>= ' + fmt(l.qty) + ' ' + esc(l.b.satuan) + '</small>' : '') + (l.err ? '<div class="msg err" style="margin:.2em 0 0">' + esc(l.err) + '</div>' : '') + '</div>';
  }).join('') : '<div class="empty">Keranjang kosong. Klik barang di sebelah kiri.</div>';
  renderTotals();
}
function renderTotals() {
  var c = calcCart(), g = S.kmode === 'grosir';
  $('#kTotals').innerHTML = '<div class="tot"><span>Subtotal</span><span>' + rp(c.subtotal) + '</span></div>' +
    (g ? '<div class="tot"><span>Diskon ' + (c.diskonP ? c.diskonP + '%' : '') + '</span><span>-' + rp(c.diskon) + '</span></div>' : '') +
    '<div class="tot g"><span>Total</span><span>' + rp(c.total) + '</span></div>';
  updBadge();
  var bar = $('#kBar');
  if (bar) { var nItem = sum(c.lines, function (l) { return l.c.jumlah; }); bar.hidden = !c.lines.length; $('#kBarTxt').innerHTML = nItem + ' item &middot; <b>' + rp(c.total) + '</b>'; }
  var bayar = S.k.bayar || 0, kem = bayar - c.total;
  $('#kKembali').textContent = rp(Math.max(0, kem));
  $('#kKembali').style.color = kem < 0 && bayar > 0 ? 'var(--bad)' : '';
  var qb = [c.total, 5000, 10000, 20000, 50000, 100000].filter(function (v, i, a) { return v > 0 && a.indexOf(v) === i; });
  var ceil = function (n, s) { return Math.ceil(n / s) * s; };
  if (c.total > 0) { qb = [c.total]; [5000, 10000, 20000, 50000, 100000].forEach(function (s) { var v = ceil(c.total, s); if (qb.indexOf(v) < 0 && qb.length < 5) qb.push(v); }); }
  $('#kQuick').innerHTML = qb.map(function (v, i) { return '<button type="button" class="btn sm" data-act="quick" data-v="' + v + '">' + (i === 0 ? 'Uang pas' : fmt(v)) + '</button>'; }).join('');
}
function addToCart(id) {
  var b = barangById(id); if (!b) return;
  var us = unitsDesc(b), unit = S.kmode === 'grosir' ? us[0].nama : b.satuan;
  var ex = S.cart.filter(function (c) { return c.barangId === id && c.unit === unit; })[0];
  if (ex) ex.jumlah++; else S.cart.push({ barangId: id, unit: unit, jumlah: 1 });
  renderCart();
  var idx = S.cart.indexOf(ex || S.cart[S.cart.length - 1]), ls = $$('#kCart .cl');
  if (ls[idx]) ls[idx].classList.add('pop');
  var pcs = $$('#pList .pc, .plist .pc').filter(function (e) { return e.getAttribute('data-id') === id; })[0];
  if (pcs) { pcs.classList.add('hit'); setTimeout(function () { pcs.classList.remove('hit'); }, 450); }
  var l = calcCart().lines.filter(function (x) { return x.b.id === id; });
  if (l.some(function (x) { return x.err; })) toast('Stok ' + b.nama + ' tidak cukup untuk jumlah itu.', 'warn');
}
function bayar(btn) {
  var c = calcCart(), msg = $('#kMsg'), bayarN = S.k.bayar || 0;
  function gagal(t) { msg.className = 'msg err'; msg.textContent = t; flash(btn, false); }
  if (!c.lines.length) return gagal('Keranjang masih kosong.');
  if (c.hasErr) return gagal('Perbaiki dulu barang yang stoknya tidak cukup.');
  if (bayarN < c.total) return gagal('Uang bayar kurang ' + rp(c.total - bayarN) + '.');
  var res = buatNota(S.cart.map(function (x) { return { barangId: x.barangId, unit: x.unit, jumlah: x.jumlah }; }),
    { mode: S.kmode, pembeli: S.k.pembeli.trim(), diskonP: c.diskonP, bayar: bayarN, kasir: S.user.nama, kasirId: S.user.id });
  if (res.err) return gagal(res.err);
  if (!save()) { return gagal('Gagal menyimpan data.'); }
  btn.disabled = true; msg.textContent = '';
  flash(btn, true, 'Pembayaran berhasil ✓', 700);
  var nota = res.nota;
  setTimeout(function () {
    S.cart = []; S.k = { pembeli: '', diskon: '', bayar: 0 };
    btn.disabled = false;
    if (S.view === 'kasir') render(false);
    showNota(nota, true);
  }, 650);
}

/* ----- QR code (byte mode, koreksi galat M, versi 1-10) ----- */
var QR = (function () {
  var EPB = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26], NB = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  function utf8(str) {
    var out = [], i, c;
    str = unescape(encodeURIComponent(str));
    for (i = 0; i < str.length; i++) { c = str.charCodeAt(i); out.push(c); }
    return out;
  }
  function rawModules(v) {
    var r = (16 * v + 128) * v + 64;
    if (v >= 2) { var n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
    return r;
  }
  function dataCw(v) { return Math.floor(rawModules(v) / 8) - EPB[v - 1] * NB[v - 1]; }
  function gmul(x, y) { var z = 0, i; for (i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 255; }
  function rsDiv(deg) {
    var r = [], i, j, root = 1; for (i = 0; i < deg - 1; i++) r.push(0); r.push(1);
    for (i = 0; i < deg; i++) { for (j = 0; j < r.length; j++) { r[j] = gmul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = gmul(root, 2); }
    return r;
  }
  function rsRem(data, div) {
    var r = div.map(function () { return 0; });
    data.forEach(function (b) { var f = b ^ r.shift(); r.push(0); div.forEach(function (c, i) { r[i] ^= gmul(c, f); }); });
    return r;
  }
  function bit(x, i) { return ((x >>> i) & 1) !== 0; }
  function make(text) {
    var bytes = utf8(text), ver, i, j;
    for (ver = 1; ver <= 10; ver++) { if (dataCw(ver) * 8 >= 4 + (ver < 10 ? 8 : 16) + bytes.length * 8) break; }
    if (ver > 10) return null;
    var bits = [];
    function put(val, len) { for (var k = len - 1; k >= 0; k--) bits.push((val >>> k) & 1); }
    put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach(function (b) { put(b, 8); });
    var cap = dataCw(ver) * 8;
    put(0, Math.min(4, cap - bits.length)); put(0, (8 - bits.length % 8) % 8);
    for (var pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) put(pad, 8);
    var data = []; for (i = 0; i < bits.length; i += 8) { var by = 0; for (j = 0; j < 8; j++) by = (by << 1) | bits[i + j]; data.push(by); }
    /* blok + koreksi galat */
    var nb = NB[ver - 1], el = EPB[ver - 1], raw = Math.floor(rawModules(ver) / 8), ns = nb - raw % nb, sl = Math.floor(raw / nb);
    var blocks = [], div = rsDiv(el), k = 0;
    for (i = 0; i < nb; i++) {
      var dat = data.slice(k, k + sl - el + (i < ns ? 0 : 1)); k += dat.length;
      var ecc = rsRem(dat, div); if (i < ns) dat.push(0); blocks.push(dat.concat(ecc));
    }
    var all = [];
    for (i = 0; i < blocks[0].length; i++) blocks.forEach(function (bl, jj) { if (i !== sl - el || jj >= ns) all.push(bl[i]); });
    /* matriks */
    var size = ver * 4 + 17, m = [], fn = [];
    for (i = 0; i < size; i++) { m.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    function setF(x, y, d) { m[y][x] = d; fn[y][x] = true; }
    for (i = 0; i < size; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
    function finder(x, y) { for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var d = Math.max(Math.abs(dx), Math.abs(dy)), xx = x + dx, yy = y + dy; if (xx >= 0 && xx < size && yy >= 0 && yy < size) setF(xx, yy, d !== 2 && d !== 4); } }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    var ap = [];
    if (ver > 1) { var na = Math.floor(ver / 7) + 2, step = Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2; ap = [6]; for (var pos = size - 7; ap.length < na; pos -= step) ap.splice(1, 0, pos); }
    for (i = 0; i < ap.length; i++) for (j = 0; j < ap.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === ap.length - 1) || (i === ap.length - 1 && j === 0)) continue;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) setF(ap[i] + dx, ap[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    function fmt(mask) {
      var d = (0 << 3) | mask, rem = d, q;
      for (q = 0; q < 10; q++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      var b = ((d << 10) | rem) ^ 0x5412;
      for (q = 0; q <= 5; q++) setF(8, q, bit(b, q)); setF(8, 7, bit(b, 6)); setF(8, 8, bit(b, 7)); setF(7, 8, bit(b, 8));
      for (q = 9; q < 15; q++) setF(14 - q, 8, bit(b, q));
      for (q = 0; q < 8; q++) setF(size - 1 - q, 8, bit(b, q));
      for (q = 8; q < 15; q++) setF(8, size - 15 + q, bit(b, q));
      setF(8, size - 8, true);
    }
    fmt(0);
    if (ver >= 7) {
      var rm = ver, q2; for (q2 = 0; q2 < 12; q2++) rm = (rm << 1) ^ ((rm >>> 11) * 0x1F25);
      var vb = (ver << 12) | rm;
      for (q2 = 0; q2 < 18; q2++) { var c = bit(vb, q2), a = size - 11 + q2 % 3, b2 = Math.floor(q2 / 3); setF(a, b2, c); setF(b2, a, c); }
    }
    /* isi data */
    var idx = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) for (j = 0; j < 2; j++) {
        var x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
        if (!fn[y][x] && idx < all.length * 8) { m[y][x] = bit(all[idx >>> 3], 7 - (idx & 7)); idx++; }
      }
    }
    function applyMask(mask) {
      for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
        var inv;
        switch (mask) {
          case 0: inv = (x + y) % 2 === 0; break; case 1: inv = y % 2 === 0; break; case 2: inv = x % 3 === 0; break; case 3: inv = (x + y) % 3 === 0; break;
          case 4: inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break; case 5: inv = x * y % 2 + x * y % 3 === 0; break;
          case 6: inv = (x * y % 2 + x * y % 3) % 2 === 0; break; default: inv = ((x + y) % 2 + x * y % 3) % 2 === 0;
        }
        if (!fn[y][x] && inv) m[y][x] = !m[y][x];
      }
    }
    function penalty() {
      var p = 0, y, x, run, c, dark = 0;
      function line(get) {
        for (var a = 0; a < size; a++) {
          run = 1; c = get(a, 0);
          for (var b = 1; b < size; b++) { var v = get(a, b); if (v === c) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { run = 1; c = v; } }
          for (b = 0; b + 10 < size + 0 && b <= size - 11; b++) {
            var s1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], s2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1], o1 = true, o2 = true;
            for (var t = 0; t < 11; t++) { var vv = get(a, b + t) ? 1 : 0; if (vv !== s1[t]) o1 = false; if (vv !== s2[t]) o2 = false; }
            if (o1) p += 40; if (o2) p += 40;
          }
        }
      }
      line(function (a, b) { return m[a][b]; }); line(function (a, b) { return m[b][a]; });
      for (y = 0; y < size - 1; y++) for (x = 0; x < size - 1; x++) { c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3; }
      for (y = 0; y < size; y++) for (x = 0; x < size; x++) if (m[y][x]) dark++;
      p += Math.floor(Math.abs(dark * 100 / (size * size) - 50) / 5) * 10;
      return p;
    }
    var best = 0, bp = 1e9;
    for (var mk = 0; mk < 8; mk++) { applyMask(mk); fmt(mk); var pe = penalty(); if (pe < bp) { bp = pe; best = mk; } applyMask(mk); }
    applyMask(best); fmt(best);
    return m;
  }
  function svg(text, quiet) {
    var m = make(text); if (!m) return '';
    var n = m.length, q = quiet == null ? 2 : quiet, d = '', y, x, x0;
    for (y = 0; y < n; y++) { x = 0; while (x < n) { if (m[y][x]) { x0 = x; while (x < n && m[y][x]) x++; d += 'M' + (x0 + q) + ' ' + (y + q) + 'h' + (x - x0) + 'v1h-' + (x - x0) + 'z'; } else x++; } }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (n + q * 2) + ' ' + (n + q * 2) + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  return { make: make, svg: svg };
})();

/* =====================================================================
   12. NOTA & CETAK
   ===================================================================== */
function qrNota(n, t) {
  if (t.qrOff) return '';
  var teks = t.qr ? t.qr : 'Nota ' + n.no + ' | ' + t.nama + ' | Rp ' + fmt(n.total) + ' | ' + fdt(n.t);
  var sv = QR.svg(teks, 1);
  return sv ? '<div class="qr">' + sv + '</div><div class="c qrc">' + (t.qr ? 'Scan QR' : 'Scan untuk cek nota') + '</div><hr>' : '';
}
function notaHTML(n) {
  var t = D().toko;
  var h = '<div class="nota">' + (n.batal ? '<div class="stamp">DIBATALKAN</div>' : '') + '<h4>' + esc(t.nama) + '</h4>' +
    '<div class="c">' + (t.alamat ? esc(t.alamat) + '<br>' : '') + (t.telp ? 'Telp ' + esc(t.telp) : '') + '</div><hr>' +
    '<div class="ln"><span>No</span><span>' + esc(n.no) + '</span></div><div class="ln"><span>Tanggal</span><span>' + fdt(n.t) + '</span></div>' +
    '<div class="ln"><span>Kasir</span><span>' + esc(n.kasir) + '</span></div><div class="ln"><span>Jenis</span><span>' + (n.mode === 'grosir' ? 'GROSIR' : 'ECERAN') + '</span></div>' +
    (n.pembeli ? '<div class="ln"><span>Pembeli</span><span>' + esc(n.pembeli) + '</span></div>' : '') + (n.kasbon ? '<div class="ln"><span>Status</span><span>KASBON - ' + esc(n.kasbon) + '</span></div>' : '') + '<hr>';
  n.items.forEach(function (it) {
    h += '<div class="it"><div>' + esc(it.nama) + '</div><div class="ln"><span>' + fmt(it.jumlah) + ' ' + esc(it.unit) + ' x ' + fmt(it.harga) + '</span><span>' + fmt(it.sub) + '</span></div>' +
      (it.isi > 1 ? '<small>(' + fmt(it.qty) + ' ' + esc(it.satuan) + ')</small>' : '') + '</div>';
  });
  h += '<hr><div class="ln"><span>Subtotal</span><span>' + fmt(n.subtotal) + '</span></div>' +
    (n.diskon ? '<div class="ln"><span>Diskon ' + n.diskonP + '%</span><span>-' + fmt(n.diskon) + '</span></div>' : '') +
    '<div class="ln"><b>TOTAL</b><b>' + fmt(n.total) + '</b></div><div class="ln"><span>Bayar</span><span>' + fmt(n.bayar) + '</span></div><div class="ln"><span>Kembali</span><span>' + fmt(n.kembali) + '</span></div><hr>' +
    qrNota(n, t) + '<div class="c">' + esc(t.footer || 'Terima kasih') + '</div></div>';
  return h;
}
function showNota(n, baru) {
  var owner = isOwner();
  openModal((baru ? '<div class="okmark"><svg viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="24"/><path d="M15 27l8 8 15-17"/></svg></div>' : '') + '<h3>' + (baru ? 'Pembayaran berhasil' : 'Nota ' + esc(n.no)) + '</h3>' + notaHTML(n) +
    '<div class="mbtn"><button class="btn" type="button" data-act="modal-close">Tutup</button>' +
    (owner && !n.batal ? '<button class="btn bad" type="button" data-act="nota-batal" data-id="' + n.id + '">Batalkan nota</button>' : '') +
    '<button class="btn pri" type="button" data-act="nota-print" data-id="' + n.id + '">Cetak nota</button></div>');
}
function cetak(html, cls) {
  var pa = $('#printArea');
  pa.innerHTML = html; if (cls) pa.className = cls;
  var done = function () { pa.innerHTML = ''; pa.className = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(function () { try { window.print(); } catch (e) { toast('Browser tidak bisa mencetak.', 'err'); } }, 60);
}

/* =====================================================================
   13. TRANSAKSI
   ===================================================================== */
VIEWS.transaksi = {
  html: function () {
    if (!S.trx) S.trx = { dari: today().slice(0, 8) + '01', sampai: today(), q: '', mode: '', status: '' };
    var f = S.trx;
    return '<div class="ph"><h1>Riwayat Transaksi</h1></div><div class="card"><div class="tools">' +
      '<input id="tQ" class="inp" placeholder="Cari no. nota / pembeli…" value="' + esc(f.q) + '"><input id="tDari" type="date" class="inp" value="' + f.dari + '"><input id="tSampai" type="date" class="inp" value="' + f.sampai + '">' +
      '<select id="tMode" class="inp"><option value="">Eceran &amp; grosir</option><option value="eceran">Eceran</option><option value="grosir">Grosir</option></select>' +
      '<select id="tStatus" class="inp"><option value="">Semua status</option><option value="ok">Berhasil</option><option value="batal">Dibatalkan</option></select></div>' +
      '<div id="tSum" class="hint"></div><div class="tw"><table class="rt"><thead><tr><th>No. nota</th><th>Waktu</th><th>Kasir</th><th>Jenis</th><th>Pembeli</th><th class="r">Total</th><th>Status</th><th></th></tr></thead><tbody id="tList"></tbody></table></div></div>';
  },
  after: function () { $('#tMode').value = S.trx.mode; $('#tStatus').value = S.trx.status; renderTrx(); }
};
function renderTrx() {
  var f = S.trx, q = f.q.trim().toLowerCase(), from = f.dari ? startOf(f.dari) : 0, to = f.sampai ? endOf(f.sampai) : Infinity, owner = isOwner();
  var rows = D().nota.filter(function (n) {
    if (!owner && n.kasirId !== S.user.id) return false;
    if (n.t < from || n.t > to) return false;
    if (f.mode && n.mode !== f.mode) return false;
    if (f.status === 'ok' && n.batal) return false; if (f.status === 'batal' && !n.batal) return false;
    return !q || n.no.toLowerCase().indexOf(q) >= 0 || (n.pembeli || '').toLowerCase().indexOf(q) >= 0;
  }).sort(function (a, b) { return b.t - a.t; });
  var okRows = rows.filter(function (n) { return !n.batal; });
  $('#tSum').innerHTML = '<b>' + rows.length + '</b> transaksi · Total penjualan berhasil: <b>' + rp(sum(okRows, function (n) { return n.total; })) + '</b>' + (!owner ? ' <small>(hanya transaksi Anda)</small>' : '');
  $('#tList').innerHTML = rows.length ? rows.slice(0, 300).map(function (n) {
    return '<tr' + (n.batal ? ' class="out"' : '') + '><td data-l="Nota"><b>' + esc(n.no) + '</b></td><td data-l="Waktu" class="nowrap">' + fdt(n.t) + '</td><td data-l="Kasir">' + esc(n.kasir) + '</td>' +
      '<td data-l="Jenis">' + (n.mode === 'grosir' ? '<span class="badge pri">Grosir</span>' : '<span class="badge mut">Eceran</span>') + '</td><td data-l="Pembeli">' + esc(n.pembeli || '-') + '</td>' +
      '<td class="r" data-l="Total">' + rp(n.total) + '</td><td data-l="Status">' + (n.batal ? '<span class="badge bad">Dibatalkan</span>' : '<span class="badge ok">Berhasil</span>') + '</td>' +
      '<td class="acts-c"><button class="btn sm" type="button" data-act="nota-lihat" data-id="' + n.id + '">Lihat / Cetak</button></td></tr>';
  }).join('') + (rows.length > 300 ? '<tr><td colspan="8" class="empty nol">Menampilkan 300 transaksi terbaru. Persempit filter tanggal.</td></tr>' : '') : '<tr><td colspan="8" class="empty nol">Tidak ada transaksi pada filter ini.</td></tr>';
}

/* =====================================================================
   14. LAPORAN
   ===================================================================== */
function lapRange() {
  var L = S.lap;
  if (L.tipe === 'harian') return { a: L.tgl, b: L.tgl, judul: 'Laporan Harian ' + fd(L.tgl) };
  if (L.tipe === 'bulanan') return { a: L.bln + '-01', b: lastDayOfMonth(L.bln), judul: 'Laporan Bulanan ' + fbulan(L.bln) };
  var a = L.dari, b = L.sampai; if (a > b) { var t = a; a = b; b = t; }
  return { a: a, b: b, judul: 'Laporan ' + fd(a) + ' s.d. ' + fd(b) };
}
VIEWS.laporan = {
  html: function () {
    if (!S.lap) S.lap = { tipe: 'harian', tgl: today(), bln: today().slice(0, 7), dari: today().slice(0, 8) + '01', sampai: today() };
    var L = S.lap;
    var h = '<div class="ph"><h1>Laporan</h1><div class="acts"><button class="btn" type="button" data-act="lap-csv">Unduh CSV</button><button class="btn pri" type="button" data-act="lap-print">Cetak laporan</button></div></div>' +
      '<div class="card"><div class="filter"><div class="seg">' + [['harian', 'Harian'], ['bulanan', 'Bulanan'], ['rentang', 'Rentang']].map(function (x) { return '<button type="button" data-act="lap-tipe" data-v="' + x[0] + '" class="' + (L.tipe === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (L.tipe === 'harian') h += '<label class="fld"><span>Tanggal</span><input type="date" id="lTgl" value="' + L.tgl + '" max="' + today() + '"></label>' +
      '<button class="btn sm" type="button" data-act="lap-set" data-v="hari">Hari ini</button><button class="btn sm" type="button" data-act="lap-set" data-v="kemarin">Kemarin</button>';
    else if (L.tipe === 'bulanan') h += '<label class="fld"><span>Bulan</span><input type="month" id="lBln" value="' + L.bln + '"></label>' +
      '<button class="btn sm" type="button" data-act="lap-set" data-v="bulan">Bulan ini</button><button class="btn sm" type="button" data-act="lap-set" data-v="bulanlalu">Bulan lalu</button>';
    else h += '<label class="fld"><span>Dari</span><input type="date" id="lDari" value="' + L.dari + '"></label><label class="fld"><span>Sampai</span><input type="date" id="lSampai" value="' + L.sampai + '"></label>' +
      '<button class="btn sm" type="button" data-act="lap-set" data-v="7hari">7 hari terakhir</button><button class="btn sm" type="button" data-act="lap-set" data-v="30hari">30 hari</button>';
    h += '</div></div><div id="lapArea">' + lapHTML() + '</div>';
    return h;
  }
};
function lapHTML() {
  var R = lapRange(), r = calc(startOf(R.a), endOf(R.b)), d = D();
  var margin = r.pemasukan ? Math.round(r.laba / r.pemasukan * 1000) / 10 : 0;
  var biaya = sum((d.biaya || []).filter(function (e) { return e.tgl >= R.a && e.tgl <= R.b; }), function (e) { return e.jml; });
  var h = '<div class="rpt"><h2 style="margin:.2em 0 .1em">' + esc(R.judul) + '</h2><div class="mut" style="margin-bottom:.8em">' + esc(d.toko.nama) + '</div>' +
    '<div class="cards">' + stat('', 'wallet', 'Pemasukan (penjualan)', rp(r.pemasukan), r.trx + ' transaksi' + (r.diskon ? ' · diskon ' + rp(r.diskon) : ''), r.pemasukan, true) +
    stat('warn', 'box', 'Pembelian barang', rp(r.pembelian), 'Barang masuk berjenis pembelian', r.pembelian, true) +
    stat('warn', 'wallet', 'Pengeluaran toko', rp(biaya), 'Listrik, gaji, sewa, dll', biaya, true) +
    stat('ok', 'trend', 'Untung bersih', rp(r.laba - biaya), 'Untung kotor dikurangi pengeluaran', r.laba - biaya, true) +
    stat('', 'layers', 'Jumlah barang terjual', fmt(r.terjual), 'dalam satuan dasar (pcs, sachet, botol, dst.)', r.terjual) +
    stat('ok', 'trend', 'Keuntungan kotor', rp(r.laba), 'Pemasukan ' + rp(r.pemasukan) + ' &minus; modal ' + rp(r.hpp) + ' (' + margin + '%)', r.laba, true) + '</div>';
  var dayKeys = []; for (var k = R.a; k <= R.b; k = addDays(k, 1)) { dayKeys.push(k); if (dayKeys.length > 400) break; }
  if (dayKeys.length > 1 && dayKeys.length <= 62) {
    h += '<div class="card"><h3>Grafik pemasukan per hari</h3>' + miniBars(dayKeys.map(function (k) { return { l: k.slice(8), t: fd(k), v: (r.days[k] || { pemasukan: 0 }).pemasukan }; })) + '</div>';
  }
  if (dayKeys.length > 1) {
    var act = Object.keys(r.days).sort();
    h += '<div class="card"><h3>Rekap per hari</h3>' + (act.length ? '<div class="tw"><table class="rt"><thead><tr><th>Tanggal</th><th class="r">Transaksi</th><th class="r">Pemasukan</th><th class="r">Modal</th><th class="r">Keuntungan kotor</th><th class="r">Pembelian</th></tr></thead><tbody>' + act.map(function (k) {
      var x = r.days[k]; return '<tr><td data-l="Tanggal">' + fd(k) + '</td><td class="r" data-l="Transaksi">' + x.trx + '</td><td class="r" data-l="Pemasukan">' + rp(x.pemasukan) + '</td><td class="r" data-l="Modal">' + rp(x.hpp) + '</td><td class="r" data-l="Keuntungan">' + rp(x.pemasukan - x.hpp) + '</td><td class="r" data-l="Pembelian">' + rp(x.pembelian) + '</td></tr>';
    }).join('') + '<tr><td class="b" data-l="Total">Total</td><td class="r b" data-l="Transaksi">' + r.trx + '</td><td class="r b" data-l="Pemasukan">' + rp(r.pemasukan) + '</td><td class="r b" data-l="Modal">' + rp(r.hpp) + '</td><td class="r b" data-l="Keuntungan">' + rp(r.laba) + '</td><td class="r b" data-l="Pembelian">' + rp(r.pembelian) + '</td></tr></tbody></table></div>' : '<div class="empty">Tidak ada aktivitas.</div>') + '</div>';
  }
  h += '<div class="card"><h3>Barang terlaris</h3>' + (r.terlaris.length ? '<div class="tw"><table class="rt"><thead><tr><th>#</th><th>Barang</th><th class="r">Terjual</th><th class="r">Pendapatan</th><th class="r">Keuntungan</th></tr></thead><tbody>' + r.terlaris.slice(0, 15).map(function (x, i) {
    var b = barangById(x.id);
    return '<tr><td data-l="#">' + (i + 1) + '</td><td data-l="Barang"><b>' + esc(x.nama) + '</b></td><td class="r" data-l="Terjual">' + fmt(x.qty) + ' ' + esc(x.satuan) + (b && b.units.length ? '<br><small>' + esc(breakdown(b, x.qty)) + '</small>' : '') + '</td><td class="r" data-l="Pendapatan">' + rp(x.pendapatan) + '</td><td class="r" data-l="Keuntungan">' + rp(x.pendapatan - x.hpp) + '</td></tr>';
  }).join('') + '</tbody></table></div>' : '<div class="empty">Belum ada penjualan pada periode ini.</div>') + '</div>';
  var gr = d.gerak.filter(function (g) { return g.t >= startOf(R.a) && g.t <= endOf(R.b) && barangById(g.barangId); }).sort(function (a, b) { return b.t - a.t; });
  var sm = saldoMap();
  h += '<div class="card"><h3>Riwayat stok (' + gr.length + ' catatan)</h3>' + (gr.length ? '<div class="tw"><table class="rt"><thead><tr><th>Waktu</th><th>Barang</th><th>Jenis</th><th class="r">Jumlah</th><th class="r">Saldo</th><th>Alasan</th></tr></thead><tbody>' + gr.slice(0, 120).map(function (g) {
    var b = barangById(g.barangId);
    return '<tr><td data-l="Waktu" class="nowrap">' + fdt(g.t) + '</td><td data-l="Barang">' + esc(b.nama) + '</td><td data-l="Jenis">' + (g.jenis === 'masuk' ? 'Masuk' : 'Keluar') + '</td><td class="r" data-l="Jumlah">' + (g.jenis === 'masuk' ? '+' : '-') + fmt(g.qty) + ' ' + esc(b.satuan) + '</td><td class="r" data-l="Saldo">' + fmt(sm[g.id]) + '</td><td data-l="Alasan">' + esc(g.alasan) + (g.ket ? ' · ' + esc(g.ket) : '') + '</td></tr>';
  }).join('') + '</tbody></table></div>' + (gr.length > 120 ? '<small>Menampilkan 120 terbaru. CSV memuat semuanya.</small>' : '') : '<div class="empty">Tidak ada pergerakan stok.</div>') + '</div></div>';
  return h;
}
function csvCell(v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function unduh(nama, isi, tipe) {
  var blob = new Blob([isi], { type: tipe }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function lapCSV() {
  var R = lapRange(), r = calc(startOf(R.a), endOf(R.b)), rows = [];
  rows.push([R.judul]); rows.push([D().toko.nama]); rows.push([]);
  rows.push(['RINGKASAN']); rows.push(['Pemasukan', r.pemasukan]); rows.push(['Pembelian', r.pembelian]); rows.push(['Jumlah barang terjual (satuan dasar)', r.terjual]); rows.push(['Modal barang terjual', r.hpp]); rows.push(['Keuntungan kotor', r.laba]); rows.push(['Jumlah transaksi', r.trx]); rows.push([]);
  rows.push(['REKAP PER HARI']); rows.push(['Tanggal', 'Transaksi', 'Pemasukan', 'Modal', 'Keuntungan kotor', 'Pembelian']);
  Object.keys(r.days).sort().forEach(function (k) { var x = r.days[k]; rows.push([fd(k), x.trx, x.pemasukan, x.hpp, x.pemasukan - x.hpp, x.pembelian]); });
  rows.push([]); rows.push(['BARANG TERLARIS']); rows.push(['Barang', 'Terjual (satuan dasar)', 'Satuan', 'Pendapatan', 'Keuntungan']);
  r.terlaris.forEach(function (x) { rows.push([x.nama, x.qty, x.satuan, x.pendapatan, x.pendapatan - x.hpp]); });
  rows.push([]); rows.push(['RIWAYAT STOK']); rows.push(['Waktu', 'Barang', 'Jenis', 'Jumlah (satuan dasar)', 'Alasan', 'Keterangan', 'Oleh']);
  D().gerak.filter(function (g) { return g.t >= startOf(R.a) && g.t <= endOf(R.b) && barangById(g.barangId); }).sort(function (a, b) { return a.t - b.t; }).forEach(function (g) { rows.push([fdt(g.t), barangById(g.barangId).nama, g.jenis, g.qty, g.alasan, g.ket || '', g.user || '']); });
  unduh('laporan-' + R.a + (R.a !== R.b ? '_sd_' + R.b : '') + '.csv', '﻿' + rows.map(function (r2) { return r2.map(csvCell).join(';'); }).join('\r\n'), 'text/csv;charset=utf-8');
}

/* =====================================================================
   15. PENGGUNA (anggota toko, login Google)
   ===================================================================== */
function ownersAktif() { return S.members.filter(function (m) { return m.role === 'pemilik' && m.aktif !== false; }); }
function memberById(id) { return S.members.filter(function (m) { return m.id === id; })[0]; }
/* ----- hub HP: Keuangan & Profil ----- */
function hubItem(href, icon, t, sub, extra) {
  return '<a class="hub-i" href="' + href + '"' + (extra || '') + '>' + ico(icon) + '<span><b>' + t + '</b><small>' + sub + '</small></span><i class="chev" aria-hidden="true">&rsaquo;</i></a>';
}
VIEWS.keuangan = {
  html: function () {
    var owner = isOwner();
    return '<div class="ph"><div><h1>Keuangan</h1><div class="gr">Nota, utang pelanggan, pengeluaran, dan laporan</div></div></div><div class="hub">' +
      hubItem('#transaksi', 'receipt', 'Transaksi', 'Riwayat nota dan cetak ulang struk') +
      hubItem('#kasbon', 'book', 'Kasbon', 'Utang pelanggan dan cicilan') +
      (owner ? hubItem('#biaya', 'wallet', 'Pengeluaran', 'Catat biaya toko') + hubItem('#laporan', 'chart', 'Laporan', 'Penjualan, untung, dan barang terlaris') : '') + '</div>';
  }
};
VIEWS.profil = {
  html: function () {
    var u = S.user, owner = isOwner(), ini = String(u.nama || u.email || '?').trim().charAt(0).toUpperCase();
    return '<div class="ph"><div><h1>Profil</h1></div></div>' +
      '<div class="card prof"><div class="av">' + esc(ini) + '</div><div><b>' + esc(u.nama || '') + '</b><span class="mut">' + esc(u.email || '') + '</span><span class="badge pri">' + (owner ? 'Pemilik' : 'Kasir') + '</span></div></div><div class="hub">' +
      (owner ? hubItem('#pengguna', 'users', 'Pengguna', 'Tambah dan atur kasir') : '') +
      hubItem('#pengaturan', 'settings', 'Pengaturan', 'Akun, toko, keamanan, dan data', ' data-act="prof-set" data-v="akun"') +
      '<button type="button" class="hub-i" data-act="bell">' + ico('bell') + '<span><b>Notifikasi</b><small>Stok menipis, kasbon, kedaluwarsa</small></span><i class="chev" aria-hidden="true">&rsaquo;</i></button>' +
      '</div><div class="card"><div class="row"><div><b>Tampilan</b><span class="mut">Mode gelap nyaman dipakai malam hari</span></div><select id="temaSel" class="inp sm"><option value="terang"' + (temaNow() === 'terang' ? ' selected' : '') + '>Terang</option><option value="gelap"' + (temaNow() === 'gelap' ? ' selected' : '') + '>Gelap</option></select></div></div>' +
      '<button type="button" class="btn bad lg" data-act="logout" style="width:100%">' + ico('logout') + 'Keluar</button>';
  }
};
VIEWS.pengguna = {
  html: function () {
    return '<div class="ph"><h1>Pengguna</h1><div class="acts"><button class="btn pri" type="button" data-act="user-tambah">+ Tambah Pengguna</button></div></div>' +
      '<div class="card">' +
      '<div class="tw"><table class="rt"><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
      S.members.map(function (u) {
        var me = u.id === S.user.email, on = u.aktif !== false;
        return '<tr><td data-l="Nama"><b>' + esc(u.nama || '-') + '</b>' + (me ? ' <span class="badge pri">Anda</span>' : '') + '</td><td data-l="Email">' + esc(u.email) + '</td><td data-l="Peran">' + (u.role === 'pemilik' ? 'Pemilik' : 'Kasir') + '</td>' +
          '<td data-l="Status">' + (on ? '<span class="badge ok">Aktif</span>' : '<span class="badge mut">Nonaktif</span>') + '</td><td class="acts-c"><button class="btn sm" type="button" data-act="user-edit" data-id="' + esc(u.id) + '">Edit</button>' +
          (me ? '' : '<button class="btn sm' + (on ? ' bad' : '') + '" type="button" data-act="user-toggle" data-id="' + esc(u.id) + '">' + (on ? 'Nonaktifkan' : 'Aktifkan') + '</button>') +
          (me ? '' : '<button class="btn sm bad" type="button" data-act="user-hapus" data-id="' + esc(u.id) + '">Hapus</button>') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
  }
};
function formUser(u) {
  var edit = !!u; u = u || { nama: '', email: '', role: 'kasir' };
  var me = edit && u.id === S.user.email;
  openModal('<form data-form="user" data-id="' + (edit ? esc(u.id) : '') + '" novalidate><h3>' + (edit ? 'Edit Pengguna' : 'Tambah Pengguna') + '</h3>' +
    (edit ? '' : '<div class="hint">Masukkan email Google orang ini. Setelah disimpan, dia tinggal masuk dengan Google dan langsung terhubung ke toko Anda.</div>') +
    '<label class="fld"><span>Email Google</span><input id="uEmail" type="email" inputmode="email" value="' + esc(u.email) + '"' + (edit ? ' disabled' : '') + ' autocomplete="off" autocapitalize="none" placeholder="nama@gmail.com"></label>' +
    '<label class="fld"><span>Nama</span><input id="uNama" value="' + esc(u.nama) + '" autocomplete="off"></label>' +
    '<label class="fld"><span>Peran</span><select id="uRole"' + (me ? ' disabled' : '') + '><option value="kasir"' + (u.role !== 'pemilik' ? ' selected' : '') + '>Kasir</option><option value="pemilik"' + (u.role === 'pemilik' ? ' selected' : '') + '>Pemilik</option></select></label>' +
    '<div class="msg err" id="uMsg"></div><div class="mbtn"><button class="btn" type="button" data-act="modal-close">Batal</button><button class="btn pri" type="submit" id="uSave">Simpan</button></div></form>');
}
function saveUser(form, btn) {
  var id = form.getAttribute('data-id'), db = S.fb.db, ref = tokoRef().collection('anggota');
  var nama = $('#uNama').value.trim(), role = $('#uRole').value, em = String($('#uEmail').value || '').trim().toLowerCase(), me = id && id === S.user.email;
  var err = '';
  if (!id) err = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em) ? 'Masukkan email Google yang benar.' : (memberById(em) ? 'Email ini sudah terdaftar di toko.' : '');
  if (!err && !nama) err = 'Nama wajib diisi.';
  if (!err && id) { var cur = memberById(id); if (cur && cur.role === 'pemilik' && role !== 'pemilik' && ownersAktif().length < 2) err = 'Harus ada minimal satu pemilik aktif.'; }
  if (err) { $('#uMsg').textContent = err; flash(btn, false); return; }
  btn.disabled = true;
  var p = id ? ref.doc(id).update(me ? { nama: nama } : { nama: nama, role: role })
    : db.collection('akses').doc(em).set({ tokoId: S.tokoId, email: em }).then(function () { return ref.doc(em).set({ email: em, nama: nama, role: role, aktif: true, dibuat: Date.now() }); });
  p.then(function () {
    flash(btn, true, 'Tersimpan ✓', 600);
    setTimeout(function () { closeModal(); refresh(); toast(id ? 'Pengguna disimpan.' : 'Pengguna ditambahkan. Dia bisa masuk dengan Google atau email.', 'ok'); }, 550);
  }).catch(function (e) {
    btn.disabled = false;
    $('#uMsg').textContent = !id && e && e.code === 'permission-denied' ? 'Gagal menambah. Email ini mungkin sudah terdaftar di toko lain.' : errMsg(e);
    flash(btn, false);
  });
}

/* =====================================================================
   15b. BARCODE, BELANJA, KASBON, TUTUP KASIR, NOTIFIKASI
   ===================================================================== */
var scan = { stream: null, timer: 0, last: '', lastT: 0 };
function stopScan() { clearInterval(scan.timer); scan.timer = 0; if (scan.stream) { try { scan.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { } scan.stream = null; } }
function cariKode(c) { c = String(c || '').trim(); if (!c) return null; return D().barang.filter(function (b) { return !b.arsip && b.kode && b.kode === c; })[0] || null; }
function startScan(box, onCode) {
  stopScan();
  if (!window.BarcodeDetector || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    box.innerHTML = '<div class="msg err" style="display:block">Scan kamera belum didukung browser ini. Pakai Chrome di Android, atau ketik kode, atau pakai scanner USB.</div>'; return;
  }
  box.innerHTML = '<div class="scanv"><video playsinline muted></video><i class="scan-line"></i></div><div class="scan-t">Arahkan kamera ke barcode</div>';
  var v = box.querySelector('video'), det;
  try { det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'] }); } catch (e) { det = new BarcodeDetector(); }
  navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }).then(function (st) {
    scan.stream = st; v.srcObject = st; try { v.play(); } catch (e) { }
    scan.timer = setInterval(function () {
      if (v.readyState < 2) return;
      det.detect(v).then(function (r) {
        if (!r || !r.length) return;
        var c = r[0].rawValue, n = Date.now();
        if (c === scan.last && n - scan.lastT < 2500) return;
        scan.last = c; scan.lastT = n;
        try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { }
        onCode(c);
      }).catch(function () { });
    }, 250);
  }).catch(function () { box.innerHTML = '<div class="msg err" style="display:block">Kamera tidak bisa dibuka. Izinkan akses kamera untuk situs ini.</div>'; });
  modalOnClose = stopScan;
}
function scanKasir() {
  openModal('<h3>Scan barcode</h3><div id="scanBox"></div><div id="scanLog" class="scan-log"></div><div class="mbtn"><button class="btn pri" type="button" data-act="modal-close">Selesai</button></div>');
  startScan($('#scanBox'), function (c) {
    var b = cariKode(c), lg = $('#scanLog');
    if (!b) { lg.insertAdjacentHTML('afterbegin', '<div class="bad">Kode ' + esc(c) + ' belum terdaftar</div>'); toast('Kode ' + c + ' belum terdaftar.', 'warn'); return; }
    if (stok()[b.id].sisa <= 0) { lg.insertAdjacentHTML('afterbegin', '<div class="bad">' + esc(b.nama) + ' stok habis</div>'); toast(b.nama + ' stoknya habis.', 'warn'); return; }
    addToCart(b.id); lg.insertAdjacentHTML('afterbegin', '<div class="ok">+ ' + esc(b.nama) + '</div>');
  });
}

/* ----- daftar belanja ----- */
function belanjaRows() {
  var d = D(), st = stok();
  return d.barang.filter(function (b) { return !b.arsip && statusStok(b, st[b.id].sisa) !== 'aman'; }).sort(function (a, b) { return st[a.id].sisa - st[b.id].sisa; }).map(function (b) {
    var sisa = st[b.id].sisa, need = Math.max(1, (b.min || 0) * 3 - sisa), big = unitsDesc(b)[0];
    return { b: b, sisa: sisa, unit: big.nama, jml: Math.max(1, Math.ceil(need / big.isi)) };
  });
}
VIEWS.belanja = {
  html: function () {
    var rows = belanjaRows();
    var h = '<div class="ph"><div><h1>Daftar Belanja</h1><div class="gr">Barang yang stoknya menipis atau habis</div></div>' + (rows.length ? '<div class="acts"><button class="btn pri" type="button" data-act="bel-wa">' + ico('sync') + 'WhatsApp</button><button class="btn" type="button" data-act="bel-salin">Salin</button><button class="btn" type="button" data-act="bel-cetak">Cetak</button></div>' : '') + '</div>';
    if (!rows.length) return h + '<div class="card fill">' + emptyBox('check', 'Semua stok aman, belum ada yang perlu dibeli') + '</div>';
    return h + '<div class="card"><div id="belList">' + rows.map(function (r) {
      var b = r.b;
      return '<div class="bl-row' + (r.sisa <= 0 ? ' out' : '') + '" data-id="' + b.id + '"><label class="bl-on"><input type="checkbox" class="bl-c" checked><span><b>' + esc(b.nama) + '</b><small>Sisa ' + esc(breakdown(b, Math.max(0, r.sisa))) + ' · minimum ' + fmt(b.min) + ' ' + esc(b.satuan) + '</small></span></label>' +
        '<div class="bl-q"><input type="number" min="1" step="1" inputmode="numeric" class="bl-j" value="' + r.jml + '"><select class="bl-u">' + unitsOf(b).map(function (u) { return '<option value="' + esc(u.nama) + '"' + (u.nama === r.unit ? ' selected' : '') + '>' + esc(u.nama) + '</option>'; }).join('') + '</select></div></div>';
    }).join('') + '</div><small class="mut">Jumlah disarankan sampai stok 3x minimum. Ubah sesuai kebutuhan, lalu kirim ke supplier.</small></div>';
  }
};
function belanjaTeks() {
  var out = [], n = 0;
  $$('#belList .bl-row').forEach(function (r) {
    if (!r.querySelector('.bl-c').checked) return;
    var b = barangById(r.getAttribute('data-id')), j = r.querySelector('.bl-j').value, u = r.querySelector('.bl-u').value;
    if (b && Number(j) > 0) out.push((++n) + '. ' + b.nama + ' - ' + j + ' ' + u);
  });
  return out.length ? 'Daftar belanja ' + D().toko.nama + ' (' + fd(today()) + ')\n' + out.join('\n') : '';
}

/* ----- kasbon ----- */
function utangList() {
  var m = {}, hasil = [], tk = today();
  D().utang.slice().sort(function (a, b) { return a.t - b.t; }).forEach(function (e) {
    var k = String(e.pelanggan || '').trim().toLowerCase(); if (!k) return;
    var c = m[k] || (m[k] = { key: k, nama: String(e.pelanggan).trim(), hp: '', saldo: 0, tempo: '', entri: [], utang: [], bayar: 0 });
    c.entri.push(e); if (e.hp) c.hp = e.hp;
    if (e.jenis === 'utang') { c.saldo += e.jml; c.utang.push(e); } else { c.saldo -= e.jml; c.bayar += e.jml; }
  });
  Object.keys(m).forEach(function (k) {
    var c = m[k]; if (c.saldo <= 0) return;
    var paid = c.bayar;
    for (var i = 0; i < c.utang.length; i++) { var u = c.utang[i], rem = u.jml - Math.min(paid, u.jml); paid = Math.max(0, paid - u.jml); if (rem > 0) { c.tempo = u.jt || ''; break; } }
    c.telat = !!c.tempo && c.tempo < tk; c.hariIni = c.tempo === tk;
    hasil.push(c);
  });
  return hasil.sort(function (a, b) { return (a.tempo || '9999').localeCompare(b.tempo || '9999') || b.saldo - a.saldo; });
}
function pelanggan(key) { return utangList().filter(function (c) { return c.key === key; })[0] || null; }
VIEWS.kasbon = {
  html: function () {
    var list = utangList(), total = sum(list, function (c) { return c.saldo; }), telat = list.filter(function (c) { return c.telat; }).length;
    var h = '<div class="ph"><div><h1>Kasbon</h1><div class="gr">Catatan utang pelanggan</div></div><div class="acts"><button class="btn pri" type="button" data-act="utang-baru">+ Catat utang</button></div></div>';
    h += '<div class="cards">' + stat('warn', 'book', 'Total belum lunas', rp(total), 'dari semua pelanggan', total, true) + stat('', 'users', 'Pelanggan berutang', list.length, 'orang', list.length) +
      stat(telat ? 'bad' : 'ok', telat ? 'alert' : 'check', 'Lewat jatuh tempo', telat, telat ? 'perlu ditagih' : 'tidak ada', telat) + '</div>';
    h += '<div class="card">';
    if (!list.length) return h + emptyBox('book', 'Belum ada kasbon') + '</div>';
    h += '<div class="tw"><table class="rt"><thead><tr><th>Pelanggan</th><th class="r">Sisa utang</th><th>Jatuh tempo</th><th>Aksi</th></tr></thead><tbody>' + list.map(function (c) {
      return '<tr><td data-l="Pelanggan"><b>' + esc(c.nama) + '</b>' + (c.hp ? '<br><small>' + esc(c.hp) + '</small>' : '') + '</td><td class="r" data-l="Sisa utang"><b>' + rp(c.saldo) + '</b></td><td data-l="Jatuh tempo">' + (c.tempo ? (c.telat ? '<span class="badge bad">Lewat ' + esc(fd(c.tempo)) + '</span>' : (c.hariIni ? '<span class="badge warn">Hari ini</span>' : esc(fd(c.tempo)))) : '-') + '</td>' +
        '<td class="acts-c"><button class="btn sm pri" type="button" data-act="utang-bayar" data-n="' + esc(c.key) + '">Bayar</button><button class="btn sm" type="button" data-act="utang-detail" data-n="' + esc(c.key) + '">Rincian</button></td></tr>';
    }).join('') + '</tbody></table></div></div>';
    return h;
  }
};
function formUtang(nama) {
  var tmp = addDays(today(), 7), pel = utangList();
  var all = {}; D().utang.forEach(function (e) { all[e.pelanggan] = 1; });
  openModal('<form data-form="utang" novalidate><h3>Catat utang</h3>' +
    '<label class="fld"><span>Nama pelanggan</span><input id="uPel" list="dlPel" value="' + esc(nama || '') + '" autocomplete="off"></label><datalist id="dlPel">' + Object.keys(all).map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
    '<label class="fld"><span>No. HP / WhatsApp (opsional)</span><input id="uHp" inputmode="tel" autocomplete="off"></label>' +
    moneyField('uJml', 'Jumlah utang', 0) +
    '<label class="fld"><span>Jatuh tempo</span><input id="uJt" type="date" value="' + tmp + '"></label>' +
    '<label class="fld"><span>Catatan (opsional)</span><input id="uKet" autocomplete="off" placeholder="Contoh: beras 5 kg"></label>' +
    '<div class="msg err" id="uMsg"></div><div class="mbtn"><button class="btn" type="button" data-act="modal-close">Batal</button><button class="btn pri" type="submit" id="uOk">Simpan</button></div></form>');
}
function saveUtang(btn) {
  var nama = $('#uPel').value.trim(), jml = getMoney('#uJml'), jt = $('#uJt').value, msg = $('#uMsg');
  var err = !nama ? 'Nama pelanggan wajib diisi.' : !(jml > 0) ? 'Jumlah utang wajib diisi.' : !jt ? 'Jatuh tempo wajib diisi.' : '';
  if (err) { msg.textContent = err; flash(btn, false); return; }
  var ex = utangList().concat([]).filter(function (c) { return c.key === nama.toLowerCase(); })[0];
  D().utang.push({ id: uid(), t: Date.now(), pelanggan: ex ? ex.nama : nama, hp: $('#uHp').value.trim(), jenis: 'utang', jml: jml, jt: jt, ket: $('#uKet').value.trim(), user: S.user.nama, userId: S.user.id });
  save(); closeModal(); refresh(); toast('Utang ' + nama + ' dicatat.', 'ok');
}
function formBayar(key) {
  var c = pelanggan(key); if (!c) { toast('Pelanggan ini sudah lunas.', 'ok'); return; }
  openModal('<form data-form="utang-bayar" data-n="' + esc(key) + '" novalidate><h3>Pembayaran ' + esc(c.nama) + '</h3><div class="kv"><div><span>Sisa utang</span><b>' + rp(c.saldo) + '</b></div></div>' +
    moneyField('ubJml', 'Jumlah dibayar', 0) + '<button type="button" class="btn sm" data-act="utang-lunas" data-v="' + c.saldo + '">Bayar lunas</button>' +
    '<div class="msg err" id="ubMsg"></div><div class="mbtn"><button class="btn" type="button" data-act="modal-close">Batal</button><button class="btn pri" type="submit">Catat pembayaran</button></div></form>');
}
function saveBayar(form, btn) {
  var c = pelanggan(form.getAttribute('data-n')), jml = getMoney('#ubJml'), msg = $('#ubMsg');
  if (!c) { closeModal(); return; }
  if (!(jml > 0)) { msg.textContent = 'Isi jumlah yang dibayar.'; flash(btn, false); return; }
  if (jml > c.saldo) { msg.textContent = 'Melebihi sisa utang (' + rp(c.saldo) + ').'; flash(btn, false); return; }
  D().utang.push({ id: uid(), t: Date.now(), pelanggan: c.nama, jenis: 'bayar', jml: jml, ket: jml === c.saldo ? 'Lunas' : 'Cicilan', user: S.user.nama, userId: S.user.id });
  save(); closeModal(); refresh(); toast(jml === c.saldo ? c.nama + ' lunas.' : 'Pembayaran dicatat. Sisa ' + rp(c.saldo - jml) + '.', 'ok');
}
function detailUtang(key) {
  var c = pelanggan(key); if (!c) return;
  var wa = c.hp ? 'https://wa.me/' + String(c.hp).replace(/\D/g, '').replace(/^0/, '62') + '?text=' + encodeURIComponent('Halo ' + c.nama + ', mengingatkan kasbon di ' + D().toko.nama + ' sebesar ' + rp(c.saldo) + (c.tempo ? ' (jatuh tempo ' + fd(c.tempo) + ')' : '') + '. Terima kasih.') : '';
  openModal('<h3>' + esc(c.nama) + '</h3><div class="kv"><div><span>Sisa utang</span><b>' + rp(c.saldo) + '</b></div>' + (c.hp ? '<div><span>HP</span><b>' + esc(c.hp) + '</b></div>' : '') + '</div>' +
    '<div class="tw imp-tbl"><table class="rt"><thead><tr><th>Tanggal</th><th>Keterangan</th><th class="r">Jumlah</th></tr></thead><tbody>' + c.entri.slice().reverse().map(function (e) {
      return '<tr><td data-l="Tanggal">' + fdt(e.t) + '</td><td data-l="Ket">' + esc(e.ket || (e.jenis === 'utang' ? 'Utang' : 'Bayar')) + '</td><td class="r" data-l="Jumlah"><b style="color:var(--' + (e.jenis === 'utang' ? 'bad' : 'ok') + ')">' + (e.jenis === 'utang' ? '+' : '-') + rp(e.jml) + '</b></td></tr>';
    }).join('') + '</tbody></table></div>' +
    '<div class="mbtn"><button class="btn" type="button" data-act="modal-close">Tutup</button>' + (wa ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(wa) + '">Ingatkan WA</a>' : '') + '<button class="btn pri" type="button" data-act="utang-bayar" data-n="' + esc(c.key) + '">Bayar</button></div>', true);
}
function kasbonKasir() {
  var c = calcCart();
  if (!c.lines.length) { toast('Keranjang masih kosong.', 'warn'); return; }
  if (c.hasErr) { toast('Perbaiki dulu barang yang stoknya tidak cukup.', 'warn'); return; }
  var all = {}; D().utang.forEach(function (e) { all[e.pelanggan] = 1; });
  openModal('<form data-form="kasbon-nota" novalidate><h3>Catat sebagai kasbon</h3><div class="kv"><div><span>Total belanja</span><b>' + rp(c.total) + '</b></div></div>' +
    '<label class="fld"><span>Nama pelanggan</span><input id="kbPel" list="dlPel" autocomplete="off" value="' + esc(S.k.pembeli || '') + '"></label><datalist id="dlPel">' + Object.keys(all).map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
    '<label class="fld"><span>No. HP (opsional)</span><input id="kbHp" inputmode="tel" autocomplete="off"></label>' +
    '<label class="fld"><span>Jatuh tempo</span><input id="kbJt" type="date" value="' + addDays(today(), 7) + '"></label>' +
    '<div class="msg err" id="kbMsg"></div><div class="mbtn"><button class="btn" type="button" data-act="modal-close">Batal</button><button class="btn pri" type="submit">Simpan &amp; cetak nota</button></div></form>');
}
function saveKasbonNota(btn) {
  var nama = $('#kbPel').value.trim(), jt = $('#kbJt').value, msg = $('#kbMsg');
  if (!nama) { msg.textContent = 'Nama pelanggan wajib diisi.'; flash(btn, false); return; }
  if (!jt) { msg.textContent = 'Jatuh tempo wajib diisi.'; flash(btn, false); return; }
  var c = calcCart();
  var res = buatNota(S.cart.map(function (x) { return { barangId: x.barangId, unit: x.unit, jumlah: x.jumlah }; }),
    { mode: S.kmode, pembeli: S.k.pembeli.trim() || nama, diskonP: c.diskonP, bayar: c.total, kasir: S.user.nama, kasirId: S.user.id });
  if (res.err) { msg.textContent = res.err; flash(btn, false); return; }
  var n = res.nota, ex = utangList().filter(function (x) { return x.key === nama.toLowerCase(); })[0];
  n.kasbon = ex ? ex.nama : nama;
  D().utang.push({ id: uid(), t: Date.now(), pelanggan: n.kasbon, hp: $('#kbHp').value.trim(), jenis: 'utang', jml: n.total, jt: jt, ket: 'Nota ' + n.no, notaId: n.id, user: S.user.nama, userId: S.user.id });
  save(); S.cart = []; S.k = { pembeli: '', diskon: '', bayar: 0 };
  closeModal(); if (S.view === 'kasir') render(false); showNota(n, true);
}

/* ----- tutup kasir ----- */
function kasInfo() {
  var d = D(), u = S.user, tk = today();
  var mine = d.kas.filter(function (k) { return k.kasirId === u.id; }).sort(function (a, b) { return b.t - a.t; }), last = mine[0];
  var ts = Math.max(last ? last.t : 0, startOf(tk));
  var tunai = sum(d.nota.filter(function (n) { return !n.batal && !n.kasbon && n.kasirId === u.id && n.t > ts; }), function (n) { return n.total; });
  var pel = sum(d.utang.filter(function (e) { return e.jenis === 'bayar' && !e.sistem && e.userId === u.id && e.t > ts; }), function (e) { return e.jml; });
  return { ts: ts, last: last, tunai: tunai, pel: pel, awal: last ? last.hitung : 0 };
}
VIEWS.kas = {
  html: function () {
    var d = D(), i = kasInfo(), owner = isOwner();
    var h = '<div class="ph"><div><h1>Tutup Kasir</h1><div class="gr">Cocokkan uang di laci dengan penjualan</div></div></div><div class="setwrap">';
    h += '<div class="card"><form data-form="tutup-kas" novalidate id="tkForm" data-tunai="' + i.tunai + '" data-pel="' + i.pel + '"><div class="kv"><div><span>Dihitung sejak</span><b>' + fdt(i.ts) + '</b></div><div><span>Penjualan tunai</span><b>' + rp(i.tunai) + '</b></div>' + (i.pel ? '<div><span>Pelunasan kasbon</span><b>' + rp(i.pel) + '</b></div>' : '') + '</div>' +
      moneyField('tkAwal', 'Uang awal di laci (modal kembalian)', i.awal) + moneyField('tkHitung', 'Uang di laci sekarang (hasil hitung)', 0) +
      '<div class="kasbox" id="tkBox"></div>' +
      '<label class="fld"><span>Catatan (opsional)</span><input id="tkKet" autocomplete="off"></label><div class="msg err" id="tkMsg"></div><button class="btn pri lg" type="submit">Simpan tutup kasir</button></form></div>';
    var rows = d.kas.filter(function (k) { return owner || k.kasirId === S.user.id; }).sort(function (a, b) { return b.t - a.t; }).slice(0, 20);
    h += '<div class="card"><h2>Riwayat</h2>' + (rows.length ? '<div class="tw"><table class="rt"><thead><tr><th>Waktu</th>' + (owner ? '<th>Kasir</th>' : '') + '<th class="r">Seharusnya</th><th class="r">Dihitung</th><th class="r">Selisih</th></tr></thead><tbody>' + rows.map(function (k) {
      return '<tr><td data-l="Waktu">' + fdt(k.t) + '</td>' + (owner ? '<td data-l="Kasir">' + esc(k.kasir) + '</td>' : '') + '<td class="r" data-l="Seharusnya">' + rp(k.expected) + '</td><td class="r" data-l="Dihitung">' + rp(k.hitung) + '</td><td class="r" data-l="Selisih"><span class="badge ' + (k.selisih === 0 ? 'ok' : (k.selisih > 0 ? 'warn' : 'bad')) + '">' + (k.selisih > 0 ? '+' : '') + rp(k.selisih) + '</span></td></tr>';
    }).join('') + '</tbody></table></div>' : emptyBox('clock', 'Belum ada catatan tutup kasir')) + '</div></div>';
    return h;
  },
  after: function () { kasLive(); }
};
function kasLive() {
  var f = $('#tkForm'); if (!f) return;
  var tunai = +f.getAttribute('data-tunai'), pel = +f.getAttribute('data-pel'), awal = getMoney('#tkAwal'), hitung = getMoney('#tkHitung');
  var exp = awal + tunai + pel, sel = hitung - exp, has = $('#tkHitung').value !== '';
  $('#tkBox').className = 'kasbox' + (has ? (sel === 0 ? ' ok' : (sel > 0 ? ' warn' : ' bad')) : '');
  $('#tkBox').innerHTML = '<div><span>Seharusnya ada di laci</span><b>' + rp(exp) + '</b></div>' + (has ? '<div><span>Selisih</span><b>' + (sel > 0 ? '+' : '') + rp(sel) + '</b></div><div class="kt">' + (sel === 0 ? 'Pas, tidak ada selisih.' : (sel > 0 ? 'Uang lebih dari seharusnya.' : 'Uang kurang dari seharusnya.')) + '</div>' : '');
}
function saveKas(form, btn) {
  var tunai = +form.getAttribute('data-tunai'), pel = +form.getAttribute('data-pel'), awal = getMoney('#tkAwal'), msg = $('#tkMsg');
  if ($('#tkHitung').value === '') { msg.textContent = 'Isi uang di laci hasil hitung (boleh 0).'; flash(btn, false); return; }
  var hitung = getMoney('#tkHitung'), exp = awal + tunai + pel, i = kasInfo();
  D().kas.push({ id: uid(), t: Date.now(), tgl: today(), kasir: S.user.nama, kasirId: S.user.id, mulai: i.ts, awal: awal, tunai: tunai, pelunasan: pel, expected: exp, hitung: hitung, selisih: hitung - exp, ket: $('#tkKet').value.trim() });
  save(); render(false); toast('Tutup kasir tersimpan.' + (hitung === exp ? ' Uang pas.' : ' Selisih ' + rp(hitung - exp) + '.'), hitung === exp ? 'ok' : 'warn');
}

/* ----- notifikasi ----- */
function alerts() {
  var d = D(), st = stok(), out = [], tk = today(), owner = isOwner();
  var aktif = d.barang.filter(function (b) { return !b.arsip; });
  var habis = aktif.filter(function (b) { return st[b.id].sisa <= 0; }).length, tipis = aktif.filter(function (b) { return st[b.id].sisa > 0 && statusStok(b, st[b.id].sisa) !== 'aman'; }).length;
  if (habis) out.push({ k: 'habis', lv: 'bad', ic: 'alert', t: habis + ' barang habis', s: 'Segera isi stok', href: '#' + (owner ? 'belanja' : 'barang') });
  if (tipis) out.push({ k: 'tipis', lv: 'warn', ic: 'alert', t: tipis + ' barang hampir habis', s: 'Stok di bawah minimum', href: '#' + (owner ? 'belanja' : 'barang') });
  var ex = aktif.filter(function (b) { var n = expSisa(b); return n !== null && n < 0 && st[b.id].sisa > 0; }).length, ex2 = aktif.filter(function (b) { var n = expSisa(b); return n !== null && n >= 0 && n <= 30 && st[b.id].sisa > 0; }).length;
  if (ex) out.push({ k: 'exp', lv: 'bad', ic: 'alert', t: ex + ' barang sudah kedaluwarsa', s: 'Tarik dari rak', href: '#barang' });
  if (ex2) out.push({ k: 'exp2', lv: 'warn', ic: 'alert', t: ex2 + ' barang segera kedaluwarsa', s: 'Dalam 30 hari ke depan', href: '#barang' });
  var pel = utangList(), telat = pel.filter(function (c) { return c.telat; }).length, hi = pel.filter(function (c) { return c.hariIni; }).length;
  if (telat) out.push({ k: 'telat', lv: 'bad', ic: 'book', t: telat + ' kasbon lewat jatuh tempo', s: 'Saatnya menagih', href: '#kasbon' });
  if (hi) out.push({ k: 'hariini', lv: 'warn', ic: 'book', t: hi + ' kasbon jatuh tempo hari ini', s: 'Jangan lupa ditagih', href: '#kasbon' });
  return out;
}
function renderBell() {
  var b = $('#bellN'); if (!b) return;
  var n = S.user ? alerts().length : 0;
  b.hidden = !n; b.textContent = n;
}
function bellModal() {
  var a = alerts();
  openModal('<h3>Notifikasi</h3>' + (a.length ? '<div class="al-list">' + a.map(function (x) {
    return '<a class="al ' + x.lv + '" href="' + x.href + '" data-act="more-go"><i>' + ico(x.ic) + '</i><span><b>' + esc(x.t) + '</b><small>' + esc(x.s) + '</small></span></a>';
  }).join('') + '</div>' : emptyBox('check', 'Tidak ada pemberitahuan')) + '<div class="mbtn"><button class="btn" type="button" data-act="modal-close">Tutup</button></div>');
}
function notifOn() { try { return localStorage.getItem('tokoku:notif') === '1' && !!window.Notification && Notification.permission === 'granted'; } catch (e) { return false; } }
function showNotif(t, body) {
  try {
    var opt = { body: body, tag: 'tokoku-' + t };
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
      navigator.serviceWorker.getRegistration().then(function (r) { if (r && r.showNotification) r.showNotification('Tokoku: ' + t, opt); else new Notification('Tokoku: ' + t, opt); }).catch(function () { });
    } else new Notification('Tokoku: ' + t, opt);
  } catch (e) { }
}
function pushNotif() {
  if (!S.user || !notifOn()) return;
  var seen = {}, day = today();
  try { seen = JSON.parse(localStorage.getItem('tokoku:seen') || '{}'); } catch (e) { }
  if (seen.d !== day) seen = { d: day };
  var ch = false;
  alerts().forEach(function (a) { if (seen[a.k] === a.t) return; seen[a.k] = a.t; ch = true; showNotif(a.t, a.s); });
  if (ch) { try { localStorage.setItem('tokoku:seen', JSON.stringify(seen)); } catch (e) { } }
}
setInterval(function () { try { renderBell(); pushNotif(); } catch (e) { } }, 300000);

/* ----- pengeluaran toko ----- */
var KAT_BIAYA = ['Listrik & air', 'Gaji', 'Sewa', 'Transport', 'Kemasan', 'Lainnya'];
VIEWS.biaya = {
  html: function () {
    var d = D(), tk = today(), bln = tk.slice(0, 7), all = d.biaya.slice().sort(function (a, b) { return b.t - a.t; });
    var bulan = all.filter(function (e) { return String(e.tgl).slice(0, 7) === bln; }), kat = {};
    bulan.forEach(function (e) { kat[e.kat] = (kat[e.kat] || 0) + e.jml; });
    var top = Object.keys(kat).sort(function (a, b) { return kat[b] - kat[a]; })[0];
    var h = '<div class="ph"><div><h1>Pengeluaran</h1><div class="gr">Biaya operasional toko</div></div><div class="acts"><button class="btn pri" type="button" data-act="biaya-baru">+ Catat pengeluaran</button></div></div>';
    h += '<div class="cards">' + stat('warn', 'wallet', 'Hari ini', rp(sum(all.filter(function (e) { return e.tgl === tk; }), function (e) { return e.jml; })), 'pengeluaran', 0) +
      stat('', 'wallet', 'Bulan ini', rp(sum(bulan, function (e) { return e.jml; })), bulan.length + ' catatan', 0) +
      stat('', 'layers', 'Terbesar bulan ini', top || '-', top ? rp(kat[top]) : 'belum ada', 0) + '</div><div class="card">';
    if (!all.length) return h + emptyBox('wallet', 'Belum ada pengeluaran dicatat') + '</div>';
    h += '<div class="tw"><table class="rt"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Catatan</th><th class="r">Jumlah</th><th></th></tr></thead><tbody>' + all.slice(0, 40).map(function (e) {
      return '<tr><td data-l="Tanggal">' + esc(fd(e.tgl)) + '</td><td data-l="Kategori"><span class="badge pri">' + esc(e.kat) + '</span></td><td data-l="Catatan">' + esc(e.ket || '-') + '</td><td class="r" data-l="Jumlah"><b>' + rp(e.jml) + '</b></td><td class="acts-c"><button class="btn sm bad" type="button" data-act="biaya-hapus" data-id="' + e.id + '">Hapus</button></td></tr>';
    }).join('') + '</tbody></table></div></div>';
    return h;
  }
};
function formBiaya() {
  openModal('<form data-form="biaya" novalidate><h3>Catat pengeluaran</h3>' + moneyField('bJml', 'Jumlah', 0) +
    '<label class="fld"><span>Kategori</span><select id="bKat" class="inp">' + KAT_BIAYA.map(function (k) { return '<option>' + esc(k) + '</option>'; }).join('') + '</select></label>' +
    '<label class="fld"><span>Tanggal</span><input id="bTgl" type="date" value="' + today() + '"></label>' +
    '<label class="fld"><span>Catatan (opsional)</span><input id="bKet" autocomplete="off"></label>' +
    '<div class="msg err" id="bMsg"></div><div class="mbtn"><button class="btn" type="button" data-act="modal-close">Batal</button><button class="btn pri" type="submit">Simpan</button></div></form>');
}
function saveBiaya(btn) {
  var jml = getMoney('#bJml'), tgl = $('#bTgl').value;
  if (!(jml > 0)) { $('#bMsg').textContent = 'Jumlah wajib diisi.'; flash(btn, false); return; }
  if (!tgl) { $('#bMsg').textContent = 'Tanggal wajib diisi.'; flash(btn, false); return; }
  D().biaya.push({ id: uid(), t: Date.now(), tgl: tgl, kat: $('#bKat').value, jml: jml, ket: $('#bKet').value.trim(), user: S.user.nama });
  save(); closeModal(); refresh(); toast('Pengeluaran dicatat.', 'ok');
}

/* =====================================================================
   16. PENGATURAN, BACKUP, RESTORE
   ===================================================================== */
function avatarHTML() {
  if (S.user.foto) return '<img src="' + esc(S.user.foto) + '" alt="" referrerpolicy="no-referrer">';
  return esc(String(S.user.nama || '?').charAt(0).toUpperCase());
}
function temaNow() { try { return localStorage.getItem('tokoku:tema') || 'terang'; } catch (e) { return 'terang'; } }
function setTema(v) {
  try { localStorage.setItem('tokoku:tema', v); } catch (e) { }
  applyTema();
  var m = document.querySelector('meta[name=theme-color]'); if (m) m.content = (v === 'gelap' ? '#0b1220' : '#164aa6');
}
function applyTema() { var v = temaNow(); document.documentElement.setAttribute('data-tema', v === 'gelap' ? 'gelap' : 'terang'); }
applyTema();
var setTab = 'akun';
function idleMin() { try { var v = localStorage.getItem('tokoku:idle'); return v === null ? 30 : +v; } catch (e) { return 30; } }
VIEWS.pengaturan = {
  html: function () {
    var d = D(), owner = isOwner(), kb = Math.round(JSON.stringify(d).length / 102.4) / 10;
    var tabs = [['akun', 'Akun', 'user']].concat(owner ? [['toko', 'Toko', 'home']] : []).concat([['aman', 'Keamanan', 'shield']]).concat(owner ? [['data', 'Data', 'layers']] : []);
    if (!tabs.some(function (t) { return t[0] === setTab; })) setTab = 'akun';
    var h = '<div class="ph"><h1>Pengaturan</h1></div><div class="tabs" role="tablist">' + tabs.map(function (t) {
      return '<button type="button" role="tab" class="tab' + (t[0] === setTab ? ' on' : '') + '" data-act="stab" data-v="' + t[0] + '" aria-selected="' + (t[0] === setTab) + '">' + ico(t[2]) + '<span>' + t[1] + '</span></button>';
    }).join('') + '</div><div class="setwrap">';
    var cu = S.fb && S.fb.auth.currentUser, prov = cu ? cu.providerData.map(function (p) { return p.providerId; }) : [], adaPw = prov.indexOf('password') >= 0;
    if (setTab === 'akun') {
      h += '<div class="card"><div class="me big"><div class="av">' + avatarHTML() + '</div><div><b>' + esc(S.user.nama) + '</b><span class="mut">' + esc(S.user.email) + '</span><span class="badge pri">' + (owner ? 'Pemilik' : 'Kasir') + '</span></div></div></div>' +
        '<div class="card"><div class="row"><div><b>Notifikasi di perangkat</b><span class="mut">' + (window.Notification ? 'Stok menipis dan kasbon muncul saat Tokoku terbuka, termasuk di latar belakang' : 'Browser ini tidak mendukung notifikasi') + '</span></div>' + (window.Notification ? '<button class="btn' + (notifOn() ? '' : ' pri') + '" type="button" data-act="notif-toggle">' + (notifOn() ? 'Matikan' : 'Aktifkan') + '</button>' : '') + '</div></div>' +
        '<div class="card"><div class="row"><div><b>Tampilan</b><span class="mut">Mode gelap nyaman dipakai malam hari</span></div><select id="temaSel" class="inp sm"><option value="terang"' + (temaNow() === 'terang' ? ' selected' : '') + '>Terang</option><option value="gelap"' + (temaNow() === 'gelap' ? ' selected' : '') + '>Gelap</option></select></div></div>' +
        '<div class="card"><div class="row"><div><b>Keluar</b><span class="mut">Akhiri sesi di perangkat ini</span></div><button class="btn" type="button" data-act="logout">' + ico('logout') + 'Keluar</button></div></div>';
    } else if (setTab === 'toko' && owner) {
      h += '<div class="card"><h2>Info toko &amp; nota</h2><form data-form="toko" novalidate><label class="fld"><span>Nama toko</span><input id="tNama" value="' + esc(d.toko.nama) + '"></label>' +
        '<label class="fld"><span>Alamat</span><input id="tAlamat" value="' + esc(d.toko.alamat) + '"></label><label class="fld"><span>Telepon</span><input id="tTelp" value="' + esc(d.toko.telp) + '" inputmode="tel"></label>' +
        '<label class="fld"><span>Catatan kaki nota</span><input id="tFooter" value="' + esc(d.toko.footer) + '"></label>' +
        '<label class="chk"><input type="checkbox" id="tQrOn"' + (d.toko.qrOff ? '' : ' checked') + '> Tampilkan kode QR di struk</label>' +
        '<label class="fld"><span>Isi QR (opsional)</span><input id="tQr" value="' + esc(d.toko.qr || '') + '" maxlength="190" placeholder="Contoh: link WhatsApp atau Instagram toko" autocomplete="off"><small class="mut">Kosongkan untuk QR berisi nomor dan total nota. Maksimal 190 huruf.</small></label><div class="msg err" id="tMsg"></div><button class="btn pri" type="submit" id="tSave">Simpan</button></form></div>';
    } else if (setTab === 'aman') {
      var im = idleMin();
      h += '<div class="card"><h2>Cara masuk</h2><div class="chips">' + (prov.indexOf('google.com') >= 0 ? '<span class="badge ok">Google</span>' : '') + (adaPw ? '<span class="badge ok">Email &amp; password</span>' : '<span class="badge mut">Belum ada password</span>') + '</div>' +
        '<form data-form="pw-baru" novalidate><div class="sub" style="margin-top:.8em;border:0;padding:0">' + (adaPw ? 'Ganti password' : 'Buat password') + '</div>' +
        pwBox('gpBaru', 'Password baru', 'new-password') + pwBox('gpBaru2', 'Ulangi password baru', 'new-password') +
        '<div class="msg err" id="gpMsg"></div><button class="btn pri" type="submit">Simpan password</button></form></div>' +
        '<div class="card"><div class="row"><div><b>Kunci otomatis</b><span class="mut">Keluar sendiri jika tidak dipakai</span></div><select id="idleSel" class="inp sm">' +
        [[0, 'Nonaktif'], [15, '15 menit'], [30, '30 menit'], [60, '1 jam']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === im ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></div>';
    } else if (setTab === 'data' && owner) {
      var leg = legacyDB();
      h += '<div class="card"><h2>Backup</h2><div class="kv"><div><span>Backup terakhir</span><b>' + (d.lastBackup ? fdt(d.lastBackup) : 'Belum pernah') + '</b></div><div><span>Isi data</span><b>' + d.barang.length + ' barang · ' + d.nota.length + ' nota</b></div><div><span>Ukuran</span><b>' + kb + ' KB</b></div></div>' +
        '<div class="tools"><button class="btn pri" type="button" data-act="backup">' + ico('layers') + 'Unduh backup</button><button class="btn" type="button" data-act="restore-pick">Pulihkan dari file</button>' +
        (leg ? '<button class="btn" type="button" data-act="impor-lama">Impor data lama</button>' : '') + '</div></div>' +
        '<div class="card danger"><div class="row"><div><b>Hapus semua data</b><span class="mut">Barang, stok, dan transaksi di semua perangkat</span></div><button class="btn bad" type="button" data-act="reset-data">Hapus</button></div></div>';
    }
    return h + '</div>';
  }
};
function doBackup() {
  var d = D(); d.lastBackup = Date.now(); save();
  var o = { app: 'stok-warung', versi: 2, tanggal: new Date().toISOString(), data: { toko: d.toko, presets: d.presets, lastBackup: d.lastBackup, barang: d.barang, gerak: d.gerak, nota: d.nota, utang: d.utang || [], kas: d.kas || [], biaya: d.biaya || [] } };
  var n = new Date();
  unduh('tokoku-backup-' + dkey(n.getTime()).replace(/-/g, '') + '-' + p2(n.getHours()) + p2(n.getMinutes()) + '.json', JSON.stringify(o, null, 1), 'application/json');
  toast('Backup diunduh. Simpan file ini di tempat aman.', 'ok');
  if (S.user && !$('#app').hidden) refresh();
}
function restoreData(x, tgl) {
  confirmBox({ judul: 'Pulihkan data dari backup?', bahaya: true, ya: 'Ya, ganti data', ketik: 'PULIHKAN',
    html: (tgl ? 'Backup tanggal <b>' + esc(fdt(tgl)) + '</b> berisi ' : 'Data berisi ') + x.barang.length + ' barang, ' + x.nota.length + ' nota, ' + x.gerak.length + ' catatan stok.<br><br><b>Semua data toko saat ini (di semua perangkat) akan diganti.</b> Pastikan sudah backup data sekarang.' }).then(function (ok) {
    if (!ok) return;
    x = normDB(x); var d = S.db;
    d.toko = x.toko; d.presets = x.presets; d.barang = x.barang; d.gerak = x.gerak; d.nota = x.nota; d.utang = x.utang || []; d.kas = x.kas || []; d.biaya = x.biaya || [];
    save(); S.cart = []; render(false); toast('Data berhasil dipulihkan.', 'ok');
  });
}
function doRestoreFile(file) {
  var rd = new FileReader();
  rd.onerror = function () { toast('File tidak bisa dibaca.', 'err'); };
  rd.onload = function () {
    var o; try { o = JSON.parse(rd.result); } catch (e) { toast('File bukan backup yang valid (JSON rusak).', 'err'); return; }
    if (!o || o.app !== 'stok-warung' || !validDB(o.data)) { toast('File ini bukan backup Tokoku.', 'err'); return; }
    restoreData(o.data, o.tanggal ? new Date(o.tanggal).getTime() : 0);
  };
  rd.readAsText(file);
}

/* =====================================================================
   17. PENANGAN EVENT
   ===================================================================== */
var ACT = {
  'go': function () { },
  'logout': function () { logout(); },
  'prof-set': function (t) { setTab = t.dataset.v || 'akun'; },
  'modal-close': function () { closeModal(); },
  'login-google': function (t) { loginGoogle(t); },
  'daftar-google': function (t) { daftarGoogle(t); },
  'reset-google': function (t) { loginGoogle(t, { mode: 'reset' }); },
  'ke-login': function () { showLogin(); },
  'ke-daftar': function () { showDaftar(); },
  'ke-lupa': function () { showLupa(); },
  'kirim-ulang': function () { var u = S.fb.auth.currentUser; if (u) u.sendEmailVerification().then(function () { showVerifikasi(u, 'Email verifikasi dikirim ulang.', true); }, function (e) { showVerifikasi(u, errMsg(e), false); }); },
  'sudah-verif': function (t) { cekVerifikasi(t); },
  'lewati-pw': function () { var u = S.fb.auth.currentUser; if (u) onUser(u, true); },
  'pw-eye': function (t) {
    var inp = t.parentNode.querySelector('input'), show = inp.type === 'password';
    inp.type = show ? 'text' : 'password'; t.setAttribute('aria-pressed', show ? 'true' : 'false'); t.setAttribute('aria-label', show ? 'Sembunyikan password' : 'Lihat password'); inp.focus();
  },
  'coba-lagi': function () { if (S.fb) onUser(S.fb.auth.currentUser); },
  'toko-baru-form': function () { if (S.fb && S.fb.auth.currentUser) showBuatToko(S.fb.auth.currentUser); },
  'impor-lama': function () { var x = legacyDB(); if (x) restoreData(x, 0); else toast('Tidak ada data lama di browser ini.', 'warn'); },
  'restore-pick': function () { $('#fileRestore').value = ''; $('#fileRestore').click(); },
  'backup': function () { doBackup(); },
  'bell': function () { bellModal(); },
  'biaya-baru': function () { formBiaya(); },
  'biaya-hapus': function (t) { confirmBox({ judul: 'Hapus pengeluaran?', bahaya: true, ya: 'Hapus', html: 'Catatan ini akan dihapus.' }).then(function (ok) { if (!ok) return; var d = D(); d.biaya = d.biaya.filter(function (e) { return e.id !== t.dataset.id; }); save(); refresh(); toast('Dihapus.', 'ok'); }); },
  'scan-kasir': function () { scanKasir(); },
  'scan-form': function () { startScan($('#mScanBox'), function (c) { $('#mKode').value = c; stopScan(); $('#mScanBox').innerHTML = ''; toast('Kode terbaca: ' + c, 'ok'); }); },
  'bel-wa': function () { var t = belanjaTeks(); if (!t) { toast('Belum ada barang yang dipilih.', 'warn'); return; } window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener'); },
  'bel-salin': function () {
    var t = belanjaTeks(); if (!t) { toast('Belum ada barang yang dipilih.', 'warn'); return; }
    function fb() { var a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); toast('Daftar disalin.', 'ok'); } catch (e) { toast('Tidak bisa menyalin.', 'err'); } a.remove(); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('Daftar disalin.', 'ok'); }, fb); else fb();
  },
  'bel-cetak': function () { var t = belanjaTeks(); if (!t) { toast('Belum ada barang yang dipilih.', 'warn'); return; } cetak('<div class="nota"><h4>' + esc(t.split('\n')[0]) + '</h4><hr>' + t.split('\n').slice(1).map(function (l) { return '<div>&#9744; ' + esc(l) + '</div>'; }).join('') + '</div>'); },
  'utang-baru': function () { formUtang(''); },
  'utang-bayar': function (t) { formBayar(t.dataset.n); },
  'utang-lunas': function (t) { setMoney($('#ubJml'), +t.dataset.v); },
  'utang-detail': function (t) { detailUtang(t.dataset.n); },
  'kasbon-kasir': function () { kasbonKasir(); },
  'notif-toggle': function () {
    if (!window.Notification) { toast('Browser ini tidak mendukung notifikasi.', 'warn'); return; }
    var on = false; try { on = localStorage.getItem('tokoku:notif') === '1'; } catch (e) { }
    if (on) { try { localStorage.setItem('tokoku:notif', '0'); } catch (e) { } render(false); toast('Notifikasi perangkat dimatikan.', 'ok'); return; }
    Notification.requestPermission().then(function (p) {
      if (p === 'granted') { try { localStorage.setItem('tokoku:notif', '1'); } catch (e) { } render(false); toast('Notifikasi perangkat aktif.', 'ok'); showNotif('Notifikasi aktif', 'Kamu akan diberi tahu soal stok dan kasbon.'); }
      else toast('Izin ditolak. Aktifkan lewat pengaturan situs di browser.', 'warn');
    });
  },
  'stab': function (t) { setTab = t.dataset.v; render(false); },
  'barang-tambah': function () { formBarang(null); },
  'harga-massal': function () { hargaMassal(); },
  'impor-barang': function () { imporModal(); },
  'impor-templ': function () { unduh('template-barang-tokoku.csv', '\ufeffnama;satuan;harga_modal;harga_jual;harga_grosir;stok_awal;stok_minimum;kode_barcode\r\nIndomie Goreng;pcs;2800;3500;3300;100;20;8998866200318\r\nTeh Botol;botol;3000;4000;3800;48;10;\r\n', 'text/csv'); },
  'impor-cek': function () { imporCek(); },
  'impor-ok': function (t) { imporOk(t); },
  'barang-edit': function (t) { formBarang(barangById(t.dataset.id)); },
  'barang-hapus': function (t) { hapusBarang(t.dataset.id); },
  'barang-aktif': function (t) { var b = barangById(t.dataset.id); b.arsip = false; save(); refresh(); toast('Barang diaktifkan lagi.', 'ok'); },
  'stok-cepat': function (t) { S.stokPre = t.dataset.id; S.stokMode = 'masuk'; location.hash = '#stok'; if (S.view === 'stok') render(true); },
  'u-add': function () { $('#mUnits').insertAdjacentHTML('beforeend', unitRowHTML(null, $('#mSatuan').value.trim() || 'pcs')); var n = $$('#mUnits .u-nama'); n[n.length - 1].focus(); },
  'u-del': function (t) { t.closest('.urow').remove(); rebuildStokAwal(); modalHint(); },
  'smode': function (t) { S.stokMode = t.dataset.v; $$('#sSeg button').forEach(function (b) { b.classList.toggle('on', b === t); }); stokPilih(); $('#sMsg').textContent = ''; },
  'kmode': function (t) {
    S.kmode = t.dataset.v; $$('[data-act=kmode]').forEach(function (b) { b.classList.toggle('on', b === t); });
    $('#kGrosirW').hidden = S.kmode !== 'grosir'; $('#kMode').textContent = S.kmode === 'grosir' ? '(harga grosir)' : '(harga eceran)';
    renderPList(); renderCart();
  },
  'add': function (t) { addToCart(t.dataset.id); },
  'del': function (t) { S.cart.splice(+t.dataset.i, 1); renderCart(); },
  'ke-keranjang': function () { var e = $('#kCartCard'); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'kosong': function () { if (!S.cart.length) return; S.cart = []; renderCart(); },
  'quick': function (t) { S.k.bayar = +t.dataset.v; setMoney($('#kBayar'), S.k.bayar); renderTotals(); },
  'bayar': function (t) { bayar(t); },
  'nota-lihat': function (t, e) { e.preventDefault(); var n = D().nota.filter(function (x) { return x.id === t.dataset.id; })[0]; if (n) showNota(n, false); },
  'nota-print': function (t) { var n = D().nota.filter(function (x) { return x.id === t.dataset.id; })[0]; if (n) cetak(notaHTML(n)); },
  'nota-batal': function (t) {
    var n = D().nota.filter(function (x) { return x.id === t.dataset.id; })[0]; if (!n || n.batal) return;
    confirmBox({ judul: 'Batalkan nota ' + n.no + '?', bahaya: true, ya: 'Ya, batalkan', html: 'Nota dibatalkan dan <b>stok barang dikembalikan</b>. Nota tidak masuk laporan penjualan. Tindakan ini tidak bisa dibatalkan.' }).then(function (ok) {
      if (!ok) return; batalNota(n, ''); save(); refresh(); toast('Nota dibatalkan, stok dikembalikan.', 'ok');
    });
  },
  'lap-tipe': function (t) { S.lap.tipe = t.dataset.v; render(false); },
  'lap-set': function (t) {
    var L = S.lap, v = t.dataset.v, tk = today();
    if (v === 'hari') L.tgl = tk; else if (v === 'kemarin') L.tgl = addDays(tk, -1);
    else if (v === 'bulan') L.bln = tk.slice(0, 7);
    else if (v === 'bulanlalu') { var a = tk.slice(0, 7).split('-'); var dd = new Date(+a[0], +a[1] - 2, 1); L.bln = dd.getFullYear() + '-' + p2(dd.getMonth() + 1); }
    else if (v === '7hari') { L.dari = addDays(tk, -6); L.sampai = tk; } else if (v === '30hari') { L.dari = addDays(tk, -29); L.sampai = tk; }
    render(false);
  },
  'lap-print': function () { var R = lapRange(); cetak('<div class="rpt">' + $('#lapArea').innerHTML + '</div>'); void R; },
  'lap-csv': function () { lapCSV(); },
  'user-tambah': function () { formUser(null); },
  'user-edit': function (t) { var u = memberById(t.dataset.id); if (u) formUser(u); },
  'user-reset': function (t) {
    var u = S.members.filter(function (x) { return x.id === t.dataset.id; })[0]; if (!u || !S.fb) return;
    confirmBox({ judul: 'Kirim reset password?', ya: 'Kirim', html: 'Link reset dikirim ke <b>' + esc(u.email) + '</b>. Hanya pemilik email itu yang bisa membukanya.' }).then(function (ok) {
      if (!ok) return;
      S.fb.auth.sendPasswordResetEmail(u.email).then(function () { toast('Link reset dikirim ke ' + u.email + '.', 'ok'); }, function (e) { toast(errMsg(e), 'err'); });
    });
  },
  'user-toggle': function (t) {
    var u = memberById(t.dataset.id); if (!u) return;
    var on = u.aktif !== false;
    if (on && u.role === 'pemilik' && ownersAktif().length < 2) { toast('Harus ada minimal satu pemilik aktif.', 'err'); return; }
    tokoRef().collection('anggota').doc(u.id).update({ aktif: !on }).then(function () { toast(on ? 'Pengguna dinonaktifkan.' : 'Pengguna diaktifkan.', 'ok'); }, function (e) { toast(errMsg(e), 'err'); });
  },
  'user-hapus': function (t) {
    var u = memberById(t.dataset.id); if (!u) return;
    if (u.role === 'pemilik' && ownersAktif().filter(function (x) { return x.id !== u.id; }).length < 1) { toast('Harus ada minimal satu pemilik aktif.', 'err'); return; }
    confirmBox({ judul: 'Hapus pengguna?', bahaya: true, ya: 'Hapus', html: 'Akses <b>' + esc(u.nama || u.email) + '</b> (' + esc(u.email) + ') dihapus. Riwayat transaksi lama tetap tersimpan dengan nama kasir.' }).then(function (ok) {
      if (!ok) return;
      S.fb.db.collection('akses').doc(u.id).delete().then(function () { return tokoRef().collection('anggota').doc(u.id).delete(); })
        .then(function () { toast('Pengguna dihapus.', 'ok'); }, function (e) { toast(errMsg(e), 'err'); });
    });
  },
  'reset-data': function () {
    openModal('<h3>Hapus semua data?</h3><p>Semua barang, stok, transaksi, kasbon, pengeluaran, dan catatan kas akan dihapus permanen. Akun pengguna tetap ada. Ketik <b>HAPUS</b> untuk melanjutkan.</p>' +
      '<input id="rKonf" class="inp" autocomplete="off" placeholder="HAPUS"><div class="msg err" id="rMsg"></div><div class="mbtn"><button class="btn" type="button" data-act="modal-close">Batal</button><button class="btn bad solid" type="button" data-act="reset-ok" id="rOk">Hapus semua</button></div>');
  },
  'reset-ok': function (t) {
    if ($('#rKonf').value.trim() !== 'HAPUS') { $('#rMsg').textContent = 'Ketik HAPUS (huruf besar) untuk konfirmasi.'; flash(t, false, 'Gagal ✕'); return; }
    var d = D(); d.barang = []; d.gerak = []; d.nota = []; d.utang = []; d.kas = []; d.biaya = []; save(); closeModal(); S.cart = []; refresh(); toast('Semua data barang & transaksi dihapus.', 'ok');
  }
};
document.addEventListener('click', function (e) {
  if (e.target.id === 'overlay') { closeModal(); return; }
  var t = e.target.closest('[data-act]'); if (!t) return;
  var a = t.getAttribute('data-act');
  if (ACT[a]) { ACT[a](t, e); }
});
document.addEventListener('submit', function (e) {
  var f = e.target.closest('form[data-form]'); if (!f) return;
  e.preventDefault();
  var btn = f.querySelector('button[type=submit]'); if (btn && btn.disabled) return;
  var n = f.getAttribute('data-form');
  if (n === 'toko-baru') buatToko(btn);
  else if (n === 'login-email') loginEmail(btn);
  else if (n === 'daftar') daftarGoogle(btn);
  else if (n === 'pw-reset') simpanPasswordBaru(btn);
  else if (n === 'pw-baru') gantiPassword(btn);
  else if (n === 'barang') saveBarang(f, btn);
  else if (n === 'stok') saveStok(btn);
  else if (n === 'user') saveUser(f, btn);
  else if (n === 'utang') saveUtang(btn);
  else if (n === 'biaya') saveBiaya(btn);
  else if (n === 'utang-bayar') saveBayar(f, btn);
  else if (n === 'kasbon-nota') saveKasbonNota(btn);
  else if (n === 'tutup-kas') saveKas(f, btn);
  else if (n === 'harga-massal') saveHargaMassal(btn);
  else if (n === 'toko') {
    var nama = $('#tNama').value.trim(); if (!nama) { $('#tMsg').textContent = 'Nama toko wajib diisi.'; flash(btn, false); return; }
    var t = D().toko; t.nama = nama; t.alamat = $('#tAlamat').value.trim(); t.telp = $('#tTelp').value.trim(); t.footer = $('#tFooter').value.trim(); t.qrOff = !$('#tQrOn').checked; t.qr = $('#tQr').value.trim();
    save(); $('#tMsg').textContent = ''; flash(btn, true, 'Tersimpan ✓'); renderHeader();
  }
});
document.addEventListener('input', function (e) {
  var t = e.target;
  if (t.classList.contains('money')) {
    fmtMoneyEl(t);
    if (t.id === 'kBayar') { S.k.bayar = pnum(t.value); renderTotals(); }
    else if (t.id === 'sHarga') stokHitung();
    else if (t.id === 'tkAwal' || t.id === 'tkHitung') kasLive();
    else if (t.closest('#modal') && t.id.indexOf('m') === 0) modalHint();
    return;
  }
  var id = t.id;
  if (id === 'hmPersen') hmInfo();
  else if (id === 'bSearch') { barangUI.q = t.value; renderBarangRows(); }
  else if (id === 'kSearch') renderPList();
  else if (id === 'tkAwal' || id === 'tkHitung') kasLive();
  else if (id === 'kPembeli') S.k.pembeli = t.value;
  else if (id === 'kDiskon') { S.k.diskon = t.value; renderTotals(); }
  else if (id === 'rQ') { S.riw.q = t.value; renderRiwayat($('#rList'), S.riw, true); }
  else if (id === 'tQ') { S.trx.q = t.value; renderTrx(); }
  else if (t.classList.contains('qi')) { if ($('#sQty') && $('#sQty').contains(t)) stokHitung(); else updStokAwalTot(); }
  else if (t.classList.contains('u-nama')) {
    var row = t.closest('.urow'), isi = row.querySelector('.u-isi');
    if (!isi.dataset.manual) { var p = D().presets[t.value.trim().toLowerCase()]; isi.value = p || ''; }
    rebuildStokAwal(); modalHint();
  } else if (t.classList.contains('u-isi')) { t.dataset.manual = '1'; rebuildStokAwal(); modalHint(); }
  else if (id === 'mSatuan') { $$('#mUnits .u-sat').forEach(function (x) { x.textContent = t.value.trim() || 'pcs'; }); rebuildStokAwal(); modalHint(); }
});
var idleT = 0;
function idleReset() {
  clearTimeout(idleT);
  var m = idleMin();
  if (!m || !S.user) return;
  idleT = setTimeout(function () { if (S.user) { loginNote = 'Sesi berakhir karena tidak aktif.'; logout(); } }, m * 60000);
}
['click', 'keydown', 'touchstart', 'mousemove', 'scroll'].forEach(function (ev) { document.addEventListener(ev, function () { if (S.user) idleReset(); }, { passive: true, capture: true }); });
document.addEventListener('visibilitychange', function () { if (!document.hidden && S.user) idleReset(); });
document.addEventListener('change', function (e) {
  if (e.target && e.target.id === 'impFile' && e.target.files[0]) { var rd = new FileReader(); rd.onload = function () { $('#impTxt').value = rd.result; imporCek(); }; rd.readAsText(e.target.files[0]); return; }
  if (e.target && e.target.id === 'idleSel') { try { localStorage.setItem('tokoku:idle', e.target.value); } catch (x) { } idleReset(); toast('Disimpan.', 'ok'); return; }
  var t = e.target, id = t.id;
  if (id === 'hmBulat') { hmInfo(); return; }
  if (id === 'temaSel') { setTema(t.value); return; }
  /* lepas fokus dulu agar render ulang tidak memicu 'change' susulan di tengah proses */
  if (document.activeElement === t && t.matches && t.matches('.c-qty,.c-unit,#lTgl,#lBln,#lDari,#lSampai')) { t.blur(); }
  if (id === 'bFilter') { barangUI.f = t.value; renderBarangRows(); }
  else if (id === 'bArsip') { barangUI.arsip = t.checked; renderBarangRows(); }
  else if (id === 'sBarang') stokPilih();
  else if (id === 'rJenis') { S.riw.jenis = t.value; renderRiwayat($('#rList'), S.riw, true); }
  else if (id === 'rDari' || id === 'rSampai') { S.riw[id === 'rDari' ? 'dari' : 'sampai'] = t.value; renderRiwayat($('#rList'), S.riw, true); }
  else if (id === 'tDari' || id === 'tSampai' || id === 'tMode' || id === 'tStatus') { S.trx[{ tDari: 'dari', tSampai: 'sampai', tMode: 'mode', tStatus: 'status' }[id]] = t.value; renderTrx(); }
  else if (id === 'lTgl') { if (t.value) { S.lap.tgl = t.value; render(false); } }
  else if (id === 'lBln') { if (t.value) { S.lap.bln = t.value; render(false); } }
  else if (id === 'lDari' || id === 'lSampai') { if (t.value) { S.lap[id === 'lDari' ? 'dari' : 'sampai'] = t.value; render(false); } }
  else if (id === 'fileRestore') { if (t.files && t.files[0]) doRestoreFile(t.files[0]); }
  else if (t.classList.contains('c-qty')) {
    var c = S.cart[+t.getAttribute('data-i')]; if (!c) return;
    var v = Number(t.value); if (!(v >= 1) || Math.floor(v) !== v) { toast('Jumlah harus bilangan bulat minimal 1.', 'warn'); v = Math.max(1, Math.floor(v) || 1); }
    c.jumlah = v; renderCart();
  } else if (t.classList.contains('c-unit')) {
    var c2 = S.cart[+t.getAttribute('data-i')]; if (!c2) return;
    var dup = S.cart.filter(function (x, i) { return i !== +t.getAttribute('data-i') && x.barangId === c2.barangId && x.unit === t.value; })[0];
    if (dup) { dup.jumlah += c2.jumlah; S.cart.splice(+t.getAttribute('data-i'), 1); } else c2.unit = t.value;
    renderCart();
  }
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && !$('#overlay').hidden) closeModal();
  if (e.key === 'Enter' && e.target && e.target.id === 'kSearch') {
    e.preventDefault();
    var kv = $('#kSearch').value.trim(), bk = kv && cariKode(kv);
    if (bk) { if (stok()[bk.id].sisa > 0) addToCart(bk.id); else toast(bk.nama + ' stoknya habis.', 'warn'); $('#kSearch').value = ''; renderPList(); return; }
    var b = $$('.plist .pc').filter(function (x) { return !x.disabled; })[0];
    if (b) addToCart(b.getAttribute('data-id'));
  }
});
/* =====================================================================
   18. MULAI
   ===================================================================== */
function cekCss() {
  var ok = false;
  try { ok = getComputedStyle(document.documentElement).getPropertyValue('--pri').trim() !== ''; } catch (e) { }
  if (ok) return;
  var d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:999;background:#fde8e8;color:#9c1f1f;padding:12px 14px;font:600 14px/1.4 sans-serif;text-align:center';
  d.textContent = 'Tampilan belum termuat: file style.css tidak ditemukan. Buka index.html dari folder yang berisi style.css dan fonts.css, atau pakai file tokoku.html.';
  document.body.appendChild(d);
}
function boot() {
  var bm = document.getElementById('bootMsg'); if (bm) bm.parentNode.removeChild(bm);
  cekCss();
  window.addEventListener('online', setSync); window.addEventListener('offline', setSync);
  showLoading('Menyambungkan…');
  if (!fbInit()) { showError('Firebase tidak bisa dimuat. Pastikan perangkat terhubung internet dan file firebase-config.js ada di folder yang sama.'); return; }
  try { if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { }); } catch (e) { }
  S.fb.auth.getRedirectResult().catch(function (e) { showLogin(errMsg(e)); });
  S.fb.auth.onAuthStateChanged(onUser);
}
document.addEventListener('input', function (e) { var t = e.target; if (t && /^(dfPass|dfPass2|gpBaru|gpBaru2)$/.test(t.id)) updPw(t); });
window.__sw = { S: S, notaHTML: notaHTML, calc: calc, stok: stok, save: save, SYNC: SYNC };
boot();
})();

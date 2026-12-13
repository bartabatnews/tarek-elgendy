/* لوحة تحكم موقع طارق الجندي — بيانات الموقع كلها في مستودع GitHub */
(function () {
  var OWNER = 'bartabatnews', REPO = 'tarek-elgendy', BRANCH = 'main';
  var API = 'https://api.github.com';
  var $ = function (id) { return document.getElementById(id); };
  var KEY = '', EMAIL = '';
  try { KEY = localStorage.getItem('tg_key') || ''; EMAIL = localStorage.getItem('tg_email') || 'mohamedhanymo082@gmail.com'; } catch (e) {}

  var S = { posts: [], drafts: [], deleted: [], settings: {}, config: {}, log: [], requests: [], sha: {} };
  var editingId = null, imgs = [];
  var ME = '', ROLE = 'admin', ADMINS = { owner: '', admins: [] };
  var FB = { apiKey: 'AIzaSyCJKlMZhQ1s4V5TyvN74zwV91LeXQIDESc', authDomain: 'bartabat-news.firebaseapp.com', projectId: 'bartabat-news', appId: '1:204672825201:web:0859dd4dc83e207c57a8d0' };
  var OWNER_EMAIL = 'mohamedhanymo082@gmail.com';
  var fapp = null, fauth = null, fdb = null;
  if (window.firebase) {
    try {
      fapp = firebase.initializeApp(FB);
      fauth = firebase.auth(fapp);
      fdb = firebase.firestore(fapp);
    } catch (e) {}
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  function say(id, t, bad) { var el = $(id); if (!el) return; el.textContent = t || ''; el.className = 'msg ' + (bad ? 'bad' : 'ok'); }
  function setStatus(t) { var el = $('status'); if (el) el.textContent = t; }

  function gh(path, opts) {
    if (ROLE !== 'owner' || !fauth || !fauth.currentUser || !fauth.currentUser.emailVerified) return Promise.reject(new Error('الدخول لصاحب الموقع فقط.'));
    opts = opts || {};
    opts.headers = Object.assign({ 'Authorization': 'Bearer ' + KEY, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json' }, opts.headers || {});
    return fetch(API + path, opts).then(function (r) {
      return r.text().then(function (t) {
        var d = null; try { d = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) throw new Error((d && d.message) || ('HTTP ' + r.status));
        return d;
      });
    });
  }
  function b64(str) { return btoa(unescape(encodeURIComponent(str))); }
  function unb64(s) {
    var bin = atob((s || '').replace(/\n/g, '')), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }
  function readFile(name, fallback) {
    return gh('/repos/' + OWNER + '/' + REPO + '/contents/data/' + name + '?ref=' + BRANCH + '&t=' + Date.now())
      .then(function (d) { S.sha[name] = d.sha; var t = unb64(d.content); return t ? JSON.parse(t) : fallback; })
      .catch(function () { S.sha[name] = null; return fallback; });
  }
  function writeFile(name, obj, message) {
    var body = { message: message, content: b64(JSON.stringify(obj, null, 1)), branch: BRANCH };
    if (S.sha[name]) body.sha = S.sha[name];
    return gh('/repos/' + OWNER + '/' + REPO + '/contents/data/' + name, { method: 'PUT', body: JSON.stringify(body) })
      .then(function (d) { if (d && d.content) S.sha[name] = d.content.sha; return d; });
  }
  function uploadImage(path, b64data, message) {
    return gh('/repos/' + OWNER + '/' + REPO + '/contents/' + path, { method: 'PUT', body: JSON.stringify({ message: message, content: b64data, branch: BRANCH }) });
  }

  /* ---------- الدخول (فايربيز: إيميل + كلمة سر) ---------- */
  function errText(e) {
    var c = (e && (e.code || e.message)) || '';
    if (/invalid-credential|wrong-password|user-not-found|invalid-email|invalid-login/.test(c)) return 'الإيميل أو كلمة السر غلط.';
    if (/too-many/.test(c)) return 'محاولات كتير. استنى شوية وجرب تاني.';
    if (/network|offline/.test(c)) return 'مفيش اتصال بالإنترنت.';
    if (/email-already-in-use/.test(c)) return 'الإيميل ده مسجل قبل كده.';
    if (/permission|insufficient/.test(c)) return 'مش مسموح لك بالعملية دي.';
    return 'حصلت مشكلة: ' + c;
  }

  function loadAdmins() {
    if (!fdb) return Promise.resolve(ADMINS);
    return fdb.collection('tarek_admins').get().then(function (snap) {
      var list = [];
      snap.forEach(function (d) { var v = d.data() || {}; if (v.email === d.id) list.push({ email: d.id }); });
      ADMINS = { owner: OWNER_EMAIL, admins: list };
      return ADMINS;
    }).catch(function () { ADMINS = { owner: OWNER_EMAIL, admins: ADMINS.admins || [] }; return ADMINS; });
  }

  function isAdminEmail(email) {
    var em = String(email || '').toLowerCase();
    if (!em) return Promise.resolve(false);
    if (em === OWNER_EMAIL) return Promise.resolve(true);
    if (!fdb) return Promise.resolve(false);
    return fdb.collection('tarek_admins').doc(em).get().then(function (d) { return d.exists && d.data().email === em; }).catch(function () { return false; });
  }

  function enter(user) {
    ME = user.email || '';
    ROLE = (ME.toLowerCase() === OWNER_EMAIL) ? 'owner' : 'admin';
    $('login').hidden = true; $('denied').hidden = true; $('app').hidden = false;
    $('who').textContent = ME + (ROLE === 'owner' ? ' (صاحب الموقع)' : ' (مشرف)');
    if (ROLE !== 'owner') {
      ['sync', 'settings'].forEach(function (t) { var b = document.querySelector('#tabs button[data-tab="' + t + '"]'); if (b) b.hidden = true; });
      ['b-syncnow','imp-url','b-import','p-pin','b-backup','b-draft'].forEach(function (id) { var el = $(id); if (el) (el.closest('label') || el).hidden = true; });
      var last = document.querySelector('#tabs button[data-tab="home"]'); if (last) last.click();
    } else if (!KEY) {
      var k = window.prompt('الصق مفتاح النشر مرة واحدة على الجهاز ده (بيتخزن هنا بس):');
      if (k) { KEY = k.trim(); try { localStorage.setItem('tg_key', KEY); } catch (e) {} }
    }
    if (ROLE === 'owner') loadAdmins().then(renderAdmins);
    loadAll();
  }

  if (fauth) {
    fauth.onAuthStateChanged(function (user) {
      if (!user) { $('app').hidden = true; $('denied').hidden = true; $('login').hidden = false; return; }
      user.reload().then(function () {
        if (!user.emailVerified) {
          $('login').hidden = true; $('app').hidden = true; $('denied').hidden = false;
          $('denied-text').textContent = 'لازم تأكّد إيميلك الأول. اطلب رسالة التأكيد وافتح الرابط، وبعدها ادخل تاني.';
          $('b-verify-email').hidden = false;
          return null;
        }
        return user.getIdToken(true).then(function () { return isAdminEmail(user.email); });
      }).then(function (ok) {
        if (ok === null || fauth.currentUser !== user) return;
        $('b-verify-email').hidden = true;
        $('denied-text').textContent = 'الإيميل ده مش مضاف كمشرف على الموقع. اطلب من صاحب الموقع يضيفك.';
        if (ok) enter(user);
        else { $('login').hidden = true; $('app').hidden = true; $('denied').hidden = false; }
      }).catch(function () { $('app').hidden = true; $('login').hidden = false; say('l-msg', 'مش قادر أتحقق من الحساب دلوقتي. جرّب تاني.', true); });
    });
    $('b-verify-email').addEventListener('click', function () {
      var u = fauth.currentUser; if (!u || u.emailVerified) return;
      u.sendEmailVerification().then(function () { say('verify-msg', 'راجع بريدك واضغط رابط التأكيد. بعد كده اعمل خروج وادخل تاني.'); })
        .catch(function (e) { say('verify-msg', errText(e), true); });
    });
    $('f-login').addEventListener('submit', function (ev) {
      ev.preventDefault();
      say('l-msg', 'جاري الدخول…');
      fauth.signInWithEmailAndPassword($('l-email').value.trim(), $('l-pass').value)
        .then(function () { say('l-msg', ''); })
        .catch(function (e) { say('l-msg', errText(e), true); });
    });
    $('b-forgot').addEventListener('click', function () {
      var em = $('l-email').value.trim();
      if (!em) { say('l-msg', 'اكتب الإيميل الأول وبعدها اضغط «نسيت كلمة السر».', true); return; }
      fauth.sendPasswordResetEmail(em)
        .then(function () { say('l-msg', 'اتبعت لك إيميل فيه رابط تحدّد منه كلمة السر. شوف الوارد أو الرسائل المزعجة.'); })
        .catch(function (e) { say('l-msg', errText(e), true); });
    });
    var out = function () { fauth.signOut(); };
    $('logout').addEventListener('click', out);
    if ($('b-out-denied')) $('b-out-denied').addEventListener('click', out);
  } else {
    $('login').hidden = false;
    say('l-msg', 'مش قادر أحمّل الدخول. اتأكد من النت وجرّب تحديث الصفحة.', true);
  }

  /* ---------- تبويبات ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) {
    b.addEventListener('click', function () {
      Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      ['home', 'new', 'posts', 'sync', 'settings'].forEach(function (t) { $('tab-' + t).hidden = (t !== b.dataset.tab); });
      window.scrollTo(0, 0);
    });
  });
  /* ---------- المشرفون (إيميل + كلمة سر من فايربيز) ---------- */
  function renderAdmins() {
    var box = $('adm-list'); if (!box) return;
    var list = (ADMINS.admins || []).filter(function (a) { return String(a.email || '').toLowerCase() !== OWNER_EMAIL; });
    box.innerHTML = '';
    var ownerRow = document.createElement('div'); ownerRow.className = 'adm-row';
    var ol = document.createElement('div'); ol.innerHTML = '<b dir="ltr">' + esc(OWNER_EMAIL) + '</b> <span class="mini">(صاحب الموقع)</span>';
    ownerRow.appendChild(ol); box.appendChild(ownerRow);
    list.forEach(function (a) {
      var row = document.createElement('div'); row.className = 'adm-row';
      var l = document.createElement('div'); l.innerHTML = '<b dir="ltr">' + esc(a.email) + '</b>';
      row.appendChild(l);
      if (ROLE === 'owner') {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'btn red'; b.textContent = 'إزالة';
        b.addEventListener('click', function () { removeAdmin(a.email); });
        row.appendChild(b);
      }
      box.appendChild(row);
    });
    if ($('adm-add')) $('adm-add').hidden = (ROLE !== 'owner');
    if ($('adm-note')) $('adm-note').hidden = (ROLE === 'owner');
  }

  function addAdmin() {
    if (ROLE !== 'owner') { say('adm-msg', 'إضافة المشرفين لصاحب الموقع بس.', true); return; }
    var em = ($('adm-email').value || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { say('adm-msg', 'اكتب إيميل صح، زي name@gmail.com.', true); return; }
    if (em === OWNER_EMAIL) { say('adm-msg', 'ده إيميلك إنت، وهو صاحب الموقع أصلاً.', true); return; }
    say('adm-msg', 'جاري إضافة المشرف…');
    var tmp = Array.from(crypto.getRandomValues(new Uint8Array(18))).map(function (x) { return x.toString(36); }).join('') + 'Aa1!';
    var secApp = null;
    var p;
    try {
      secApp = firebase.initializeApp(FB, 'sec' + Date.now());
      var sa = firebase.auth(secApp);
      p = sa.createUserWithEmailAndPassword(em, tmp)
        .then(function () { return sa.sendPasswordResetEmail(em); })
        .then(function () { return sa.signOut(); })
        .catch(function (e) {
          if (/email-already-in-use/.test((e && e.code) || '')) return fauth.sendPasswordResetEmail(em);
          throw e;
        });
    } catch (e) { p = Promise.reject(e); }
    p.then(function () {
      return fdb.collection('tarek_admins').doc(em).set({ email: em });
    }).then(function () {
      $('adm-email').value = '';
      return loadAdmins();
    }).then(function () {
      renderAdmins();
      say('adm-msg', 'تمت الإضافة. اتبعت لـ ' + em + ' إيميل يحدّد منه كلمة السر.');
    }).catch(function (e) { say('adm-msg', errText(e), true); }).finally(function () { if (secApp) secApp.delete().catch(function () {}); });
  }

  function removeAdmin(em) {
    if (ROLE !== 'owner') { say('adm-msg', 'إزالة المشرفين لصاحب الموقع بس.', true); return; }
    if (!confirm('إزالة ' + em + ' من المشرفين؟')) return;
    say('adm-msg', 'جاري الإزالة…');
    fdb.collection('tarek_admins').doc(em).delete()
      .then(function () { return loadAdmins(); })
      .then(function () { renderAdmins(); say('adm-msg', 'اتشال.'); })
      .catch(function (e) { say('adm-msg', errText(e), true); });
  }

  if ($('b-addadm')) $('b-addadm').addEventListener('click', addAdmin);

  function goTab(t) { var b = document.querySelector('#tabs button[data-tab="' + t + '"]'); if (b) b.click(); }

  /* ---------- تحميل ---------- */
  var RAW = 'https://raw.githubusercontent.com/bartabatnews/tarek-elgendy/main/data/';

  function loadAllEditor() {
    setStatus('جاري التحميل…');
    Promise.all([
      fetch(RAW + 'posts.json?t=' + Date.now()).then(function (r) { return r.json(); }).catch(function () { return []; }),
      fdb.collection('tarek_posts').get(),
      fdb.collection('tarek_deleted').get()
    ]).then(function (r) {
      var map = Object.create(null);
      (r[0] || []).forEach(function (p) { map[p.id] = p; });
      r[1].forEach(function (d) {
        var v = d.data(), old = map[d.id];
        if (old) return;
        if (!Object.prototype.hasOwnProperty.call(v, 'photos')) return;
        map[d.id] = Object.assign({}, old || {id:d.id, origin:'site', date:''}, {
          title:v.title, text:v.text, cat:v.cat, video_url:v.video_url,
          images:(old && old.images) || []
        });
      });
      r[2].forEach(function (d) { if (d.data().removed === true) delete map[d.id]; });
      S.posts = Object.keys(map).map(function (k) { return map[k]; });
      S.posts.sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
      S.posts.sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0); });
      S.drafts = [];
      S.deleted = []; S.settings = {}; S.config = {}; S.log = []; S.requests = [];
      setStatus('جاهز');
      renderHome(); renderPosts(); renderDrafts();
    }).catch(function (e) { setStatus('خطأ في التحميل'); say('h-last', 'مش قادر أحمّل البيانات: ' + e.message, true); });
  }

  function loadAll() {
    if (ROLE !== 'owner') return loadAllEditor();
    setStatus('جاري التحميل…');
    Promise.all([
      readFile('posts.json', []), readFile('drafts.json', []), readFile('deleted.json', []),
      readFile('settings.json', {}), readFile('config.json', {}), readFile('sync_log.json', []), readFile('requests.json', [])
    ]).then(function (r) {
      S.posts = (r[0] || []).slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
      S.posts.sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0); });
      S.drafts = r[1] || []; S.deleted = r[2] || [];
      S.settings = r[3] || {}; S.config = r[4] || {}; S.log = r[5] || []; S.requests = r[6] || [];
      setStatus('جاهز');
      renderHome(); renderPosts(); renderDrafts(); renderDeleted(); renderSync(); renderSettings();
    }).catch(function (e) { setStatus('خطأ في التحميل'); say('h-last', 'مش قادر أحمّل البيانات: ' + e.message, true); });
  }

  /* ---------- الرئيسية ---------- */
  function renderHome() {
    $('c-posts').textContent = S.posts.length;
    $('c-drafts').textContent = S.drafts.length;
    $('c-deleted').textContent = S.deleted.length;
    var tips = 0; try { tips = S.requests.filter(function (x) { return x.type === 'tip' && x.unread; }).length; } catch (e) {}
    $('c-tips').textContent = tips;
    var on = S.settings.sync_enabled !== false;
    $('h-sync').textContent = on ? 'شغالة' : 'متوقفة';
    $('h-sync').className = 'pill';
    var last = S.log[0];
    $('h-last').textContent = last ? ('آخر محاولة: ' + when(last.at) + ' — ' + (last.result || '')) : 'لسه ما اشتغلتش';
    var box = $('h-posts'); box.innerHTML = '';
    S.posts.slice(0, 5).forEach(function (p) { box.appendChild(postRow(p, { compact: true })); });
    if (!S.posts.length) box.textContent = 'مفيش منشورات.';
  }
  $('b-syncnow').addEventListener('click', function () {
    var req = S.requests.slice();
    req.push({ type: 'sync', at: new Date().toISOString(), by: EMAIL });
    say('h-req', 'جاري تسجيل الطلب…');
    writeFile('requests.json', req, 'طلب مزامنة فورية').then(function () {
      S.requests = req;
      say('h-req', 'تم. المزامنة هتشتغل في الدورة الجاية (خلال نص ساعة على الأكثر).');
    }).catch(function (e) { say('h-req', 'فشل: ' + e.message, true); });
  });

  function when(iso) {
    try { return new Date(iso).toLocaleString('ar-EG', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); } catch (e) { return iso || ''; }
  }
  function arDate(iso) {
    try { return new Date(iso).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return iso; }
  }

  /* ---------- صف منشور ---------- */
  function postRow(p, opt) {
    opt = opt || {};
    var row = document.createElement('div'); row.className = 'arow';
    if (!opt.compact) {
      var cb = document.createElement('input'); cb.type = 'checkbox'; cb.className = 'sel'; cb.dataset.id = p.id;
      row.appendChild(cb);
    }
    var t = document.createElement('div'); t.className = 't';
    var title = document.createElement('b'); title.textContent = (p.pinned ? '📌 ' : '') + (p.title || p.text || '').slice(0, 70);
    var meta = document.createElement('span'); meta.textContent = '[' + (p.cat || '') + '] ' + arDate(p.date) + (p.origin === 'site' ? ' · من اللوحة' : ' · من فيسبوك');
    t.appendChild(title); t.appendChild(meta);
    row.appendChild(t);
    if (!opt.compact) {
      var e = document.createElement('button'); e.type = 'button'; e.textContent = 'تعديل'; e.addEventListener('click', function () { editPost(p.id); });
      var d = document.createElement('button'); d.type = 'button'; d.className = 'del'; d.textContent = 'حذف'; d.addEventListener('click', function () { delPost(p.id); });
      var dup = document.createElement('button'); dup.type = 'button'; dup.textContent = 'تكرار'; dup.addEventListener('click', function () { duplicate(p.id); });
      row.appendChild(e); if (ROLE === 'owner') row.appendChild(dup); row.appendChild(d);
    }
    return row;
  }

  /* ---------- المحرر ---------- */
  function resetEditor() {
    editingId = null; imgs = [];
    $('ed-title').textContent = 'منشور جديد';
    $('p-title').value = ''; $('p-text').value = ''; $('p-video').value = ''; $('p-pin').checked = false;
    $('p-cat').value = 'أخبار'; $('p-prev').innerHTML = ''; $('p-preview').hidden = true; say('p-msg', '');
  }
  $('b-clear').addEventListener('click', resetEditor);

  function editPost(id) {
    var p = S.posts.filter(function (x) { return x.id === id; })[0] || S.drafts.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    editingId = id; imgs = (p.images || []).slice();
    $('ed-title').textContent = 'تعديل منشور';
    $('p-title').value = p.title || ''; $('p-text').value = p.text || ''; $('p-video').value = p.video_url || '';
    $('p-pin').checked = !!p.pinned; $('p-cat').value = p.cat || 'أخبار';
    $('p-prev').innerHTML = '';
    imgs.forEach(function (src) { var i = document.createElement('img'); i.src = src; $('p-prev').appendChild(i); });
    say('p-msg', 'بتعدّل منشور موجود.');
    goTab('new'); window.scrollTo(0, 0);
  }

  $('p-img').addEventListener('change', function (ev) {
    var files = [].slice.call(ev.target.files).slice(0, 3 - imgs.length);
    files.forEach(function (f) {
      var r = new FileReader();
      r.onload = function () {
        var im = new Image();
        im.onload = function () {
          var m = 1000, k = Math.min(1, m / Math.max(im.width, im.height));
          var c = document.createElement('canvas');
          c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          var url = c.toDataURL('image/jpeg', 0.72);
          imgs.push(url);
          var p = document.createElement('img'); p.src = url; $('p-prev').appendChild(p);
        };
        im.src = r.result;
      };
      r.readAsDataURL(f);
    });
    ev.target.value = '';
  });

  $('b-preview').addEventListener('click', function () {
    var box = $('p-preview');
    box.innerHTML = '';
    var h = document.createElement('h4'); h.textContent = $('p-title').value || '(بدون عنوان)';
    var p = document.createElement('p'); p.textContent = $('p-text').value;
    box.appendChild(h); box.appendChild(p);
    imgs.forEach(function (s) { var i = document.createElement('img'); i.src = s; box.appendChild(i); });
    box.hidden = false;
  });

  function collect() {
    var title = $('p-title').value.trim(), text = $('p-text').value.trim();
    if (!title && !text) { say('p-msg', 'اكتب عنوان أو نص الأول.', true); return null; }
    var now = new Date();
    var iso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    return {
      id: editingId || ('site-' + Date.now().toString(36)),
      date: iso, ai: false, comment: '', source: null,
      title: title || text.slice(0, 60), text: text, duration: null, live: false,
      video: !!$('p-video').value.trim(), video_url: $('p-video').value.trim(),
      images: imgs.slice(), origin: 'site', cat: $('p-cat').value,
      reactions: 0, comments: 0, pinned: $('p-pin').checked
    };
  }

  function saveImages(id) {
    var chain = Promise.resolve(), paths = [];
    imgs.forEach(function (dataUrl, i) {
      if (dataUrl.indexOf('data:') !== 0) { paths.push(dataUrl); return; }
      var path = 'img/' + id + '-' + (i + 1) + '.jpg';
      paths.push(path);
      chain = chain.then(function () { return uploadImage(path, dataUrl.split(',')[1], 'صورة: ' + path); });
    });
    return chain.then(function () { return paths; });
  }

  function publishEditor(draft) {
    if (draft) return;
    var post = collect(); if (!post) return;
    var photos = imgs.filter(function (u) { return u.indexOf('data:image/jpeg;base64,') === 0; });
    if (photos.some(function (u) { return u.length > 280000; })) { say('p-msg', 'الصورة كبيرة. اختار صورة أصغر.', true); return; }
    var payload = { title: post.title, text: post.text, cat: post.cat, video_url: post.video_url, photos: photos };
    $('b-publish').disabled = true;
    say('p-msg', 'جاري الحفظ…');
    fdb.collection('tarek_posts').doc(post.id).set(payload)
      .then(function () { resetEditor(); loadAllEditor(); say('p-msg', 'اتحفظ للتحديث القادم.'); })
      .catch(function (e) { say('p-msg', 'فشل: ' + errText(e), true); })
      .finally(function () { $('b-publish').disabled = false; });
  }

  function publish(draft) {
    if (ROLE !== 'owner') return publishEditor(draft);
    var post = collect(); if (!post) return;
    $('b-publish').disabled = true; $('b-draft').disabled = true;
    say('p-msg', draft ? 'جاري حفظ المسودة…' : 'جاري النشر…');
    var wasNew = !editingId;
    saveImages(post.id).then(function (paths) {
      post.images = paths;
      if (draft) {
        var ds = S.drafts.filter(function (x) { return x.id !== post.id; }); ds.unshift(post);
        return writeFile('drafts.json', ds, 'مسودة: ' + post.title.slice(0, 40)).then(function () { S.drafts = ds; });
      }
      var ps = S.posts.filter(function (x) { return x.id !== post.id; }); ps.unshift(post);
      return writeFile('posts.json', ps, (wasNew ? 'منشور جديد: ' : 'تعديل منشور: ') + post.title.slice(0, 40)).then(function () {
        S.posts = ps;
        if (!wasNew) return null;
        var ds2 = S.drafts.filter(function (x) { return x.id !== post.id; });
        if (ds2.length !== S.drafts.length) return writeFile('drafts.json', ds2, 'شيل المسودة بعد النشر').then(function () { S.drafts = ds2; });
      });
    }).then(function () {
      say('p-msg', draft ? 'اتحفظت كمسودة.' : 'اتنشر. الموقع هيتحدّث خلال دقيقة.');
      resetEditor(); renderHome(); renderPosts(); renderDrafts(); renderDeleted();
    }).catch(function (e) { say('p-msg', 'فشل: ' + e.message, true); })
      .then(function () { $('b-publish').disabled = false; $('b-draft').disabled = false; });
  }
  $('b-publish').addEventListener('click', function () { publish(false); });
  $('b-draft').addEventListener('click', function () { publish(true); });

  /* ---------- قائمة المنشورات ---------- */
  function renderPosts() {
    var q = ($('q') && $('q').value || '').trim();
    var box = $('posts'); box.innerHTML = '';
    var list = S.posts.filter(function (p) { return !q || ((p.title || '') + ' ' + (p.text || '')).indexOf(q) >= 0; });
    if (!list.length) { box.textContent = q ? 'مفيش نتايج للبحث.' : 'مفيش منشورات.'; return; }
    list.forEach(function (p) { box.appendChild(postRow(p)); });
  }
  if ($('q')) $('q').addEventListener('input', renderPosts);

  function renderDrafts() {
    var box = $('drafts'); if (!box) return;
    box.innerHTML = '';
    $('dr-count').textContent = S.drafts.length ? '(' + S.drafts.length + ')' : '';
    if (!S.drafts.length) { box.textContent = 'مفيش مسودات.'; return; }
    S.drafts.forEach(function (p) {
      var row = document.createElement('div'); row.className = 'arow';
      var t = document.createElement('div'); t.className = 't';
      var b = document.createElement('b'); b.textContent = (p.title || p.text || '').slice(0, 60);
      var s = document.createElement('span'); s.textContent = 'مسودة · ' + arDate(p.date) + ' · ' + (p.cat || '');
      t.appendChild(b); t.appendChild(s);
      var e = document.createElement('button'); e.type = 'button'; e.textContent = 'فتح';
      e.addEventListener('click', function () { editPost(p.id); });
      var pub = document.createElement('button'); pub.type = 'button'; pub.textContent = 'نشر';
      pub.addEventListener('click', function () { publishDraft(p.id); });
      var d = document.createElement('button'); d.type = 'button'; d.className = 'del'; d.textContent = 'حذف';
      d.addEventListener('click', function () { dropDraft(p.id); });
      row.appendChild(t); row.appendChild(e); row.appendChild(pub); row.appendChild(d);
      box.appendChild(row);
    });
  }
  function publishDraft(id) {
    var p = S.drafts.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    var ps = S.posts.slice(); ps.unshift(p);
    var ds = S.drafts.filter(function (x) { return x.id !== id; });
    setStatus('جاري النشر…');
    writeFile('posts.json', ps, 'نشر مسودة: ' + (p.title || '').slice(0, 40))
      .then(function () { return writeFile('drafts.json', ds, 'شيل المسودة بعد النشر'); })
      .then(function () { S.posts = ps; S.drafts = ds; setStatus('اتنشر'); renderHome(); renderPosts(); renderDrafts(); })
      .catch(function (e) { say('pl-msg', 'فشل: ' + e.message, true); });
  }
  function dropDraft(id) {
    if (!confirm('حذف المسودة؟')) return;
    var ds = S.drafts.filter(function (x) { return x.id !== id; });
    writeFile('drafts.json', ds, 'حذف مسودة').then(function () { S.drafts = ds; renderHome(); renderDrafts(); })
      .catch(function (e) { say('pl-msg', 'فشل: ' + e.message, true); });
  }

  function delPostEditor(id) {
    if (!confirm('متأكد تحذف المنشور ده؟')) return;
    setStatus('جاري الحذف…');
    var p = S.posts.filter(function (x) { return x.id === id; })[0] || {};
    fdb.collection('tarek_deleted').doc(id).set({ removed: true })
      .then(function () {
        S.posts = S.posts.filter(function (x) { return x.id !== id; });
        setStatus('اتحذف'); renderHome(); renderPosts();
      })
      .catch(function (e) { setStatus('فشل الحذف'); say('pl-msg', errText(e), true); });
  }

  function delPost(id) {
    if (ROLE !== 'owner') return delPostEditor(id);
    if (!confirm('متأكد تحذف المنشور ده؟')) return;
    var p = S.posts.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    setStatus('جاري الحذف…');
    var ps = S.posts.filter(function (x) { return x.id !== id; });
    var dl = S.deleted.slice(); dl.unshift(p);
    var chain = writeFile('posts.json', ps, 'حذف منشور: ' + id);
    if (p.origin === 'facebook') {
      chain = chain.then(function () {
        S.settings.deleted_ids = (S.settings.deleted_ids || []).concat([id]);
        return writeFile('settings.json', S.settings, 'تسجيل حذف: ' + id);
      });
    }
    chain.then(function () { return writeFile('deleted.json', dl, 'أرشيف المحذوف'); })
      .then(function () { S.posts = ps; S.deleted = dl; setStatus('اتحذف'); renderHome(); renderPosts(); renderDeleted(); })
      .catch(function (e) { setStatus('فشل الحذف'); say('pl-msg', 'فشل الحذف: ' + e.message, true); });
  }

  $('b-bulkdel').addEventListener('click', function () {
    var ids = [].slice.call(document.querySelectorAll('#posts .sel:checked')).map(function (c) { return c.dataset.id; });
    if (!ids.length) { say('pl-msg', 'اختار منشور واحد على الأقل.', true); return; }
    if (!confirm('حذف ' + ids.length + ' منشور؟')) return;
    if (ROLE !== 'owner') {
      say('pl-msg', 'جاري الحذف…');
      Promise.all(ids.map(function (id) {
        return fdb.collection('tarek_deleted').doc(id).set({ removed: true });;
      })).then(function () {
        S.posts = S.posts.filter(function (p) { return ids.indexOf(p.id) < 0; });
        say('pl-msg', 'اتحذفوا.'); renderHome(); renderPosts();
      }).catch(function (e) { say('pl-msg', errText(e), true); });
      return;
    }
    var ps = S.posts.filter(function (p) { return ids.indexOf(p.id) < 0; });
    var dl = S.deleted.slice();
    S.posts.forEach(function (p) { if (ids.indexOf(p.id) >= 0) dl.unshift(p); });
    var fb = ids.filter(function (id) { var p = S.posts.filter(function (x) { return x.id === id; })[0]; return p && p.origin === 'facebook'; });
    say('pl-msg', 'جاري الحذف…');
    writeFile('posts.json', ps, 'حذف ' + ids.length + ' منشور').then(function () {
      if (fb.length) { S.settings.deleted_ids = (S.settings.deleted_ids || []).concat(fb); return writeFile('settings.json', S.settings, 'تسجيل حذف جماعي'); }
    }).then(function () { return writeFile('deleted.json', dl, 'أرشيف المحذوف'); })
      .then(function () { S.posts = ps; S.deleted = dl; say('pl-msg', 'اتحذفوا.'); renderHome(); renderPosts(); renderDeleted(); })
      .catch(function (e) { say('pl-msg', 'فشل: ' + e.message, true); });
  });

  function duplicate(id) {
    var p = S.posts.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    editingId = null; imgs = (p.images || []).slice();
    $('ed-title').textContent = 'منشور جديد (نسخة)';
    $('p-title').value = (p.title || '') + ' — نسخة';
    $('p-text').value = p.text || ''; $('p-video').value = p.video_url || ''; $('p-cat').value = p.cat || 'أخبار';
    $('p-pin').checked = false; $('p-prev').innerHTML = '';
    imgs.forEach(function (s) { var i = document.createElement('img'); i.src = s; $('p-prev').appendChild(i); });
    goTab('new');
  }

  $('b-backup').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), posts: S.posts, drafts: S.drafts, deleted: S.deleted, settings: S.settings, config: S.config }, null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'tarek-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    say('pl-msg', 'اتنزلت نسخة احتياطية على جهازك.');
  });

  function renderDeleted() {
    var box = $('deleted'); box.innerHTML = '';
    $('del-count').textContent = S.deleted.length ? '(' + S.deleted.length + ')' : '';
    if (!S.deleted.length) { box.textContent = 'مفيش حاجة محذوفة.'; return; }
    S.deleted.slice(0, 80).forEach(function (p) {
      var row = document.createElement('div'); row.className = 'arow';
      var t = document.createElement('div'); t.className = 't';
      var b = document.createElement('b'); b.textContent = (p.title || p.text || '').slice(0, 60);
      var s = document.createElement('span'); s.textContent = arDate(p.date) + ' · ' + (p.cat || '');
      t.appendChild(b); t.appendChild(s);
      var r = document.createElement('button'); r.type = 'button'; r.textContent = 'استرجاع';
      r.addEventListener('click', function () { restore(p.id); });
      row.appendChild(t); row.appendChild(r); box.appendChild(row);
    });
  }
  function restore(id) {
    var p = S.deleted.filter(function (x) { return x.id === id; })[0]; if (!p) return;
    var ps = S.posts.slice(); ps.unshift(p);
    var dl = S.deleted.filter(function (x) { return x.id !== id; });
    S.settings.deleted_ids = (S.settings.deleted_ids || []).filter(function (x) { return x !== id; });
    setStatus('جاري الاسترجاع…');
    writeFile('posts.json', ps, 'استرجاع منشور: ' + id)
      .then(function () { return writeFile('deleted.json', dl, 'شيل من المحذوف'); })
      .then(function () { return writeFile('settings.json', S.settings, 'شيل من قائمة الحذف'); })
      .then(function () { S.posts = ps; S.deleted = dl; setStatus('رجع'); renderHome(); renderPosts(); renderDeleted(); })
      .catch(function (e) { say('pl-msg', 'فشل الاسترجاع: ' + e.message, true); });
  }

  /* ---------- المزامنة ---------- */
  function renderSync() {
    $('sync-on').checked = S.settings.sync_enabled !== false;
    var last = S.log[0];
    $('sync-info').textContent = last ? ('آخر محاولة: ' + when(last.at) + ' — ' + (last.result || '') + (last.new_posts ? (' · ' + last.new_posts + ' منشور جديد') : '')) : 'لسه ما اشتغلتش.';
    var box = $('sync-log'); box.innerHTML = '';
    if (!S.log.length) { box.textContent = 'مفيش سجل لسه.'; return; }
    S.log.slice(0, 20).forEach(function (r) {
      var d = document.createElement('div');
      d.textContent = when(r.at) + ' — ' + (r.result || '') + (r.new_posts ? (' · ' + r.new_posts + ' جديد') : '') + (r.note ? (' · ' + r.note) : '');
      box.appendChild(d);
    });
  }
  $('sync-on').addEventListener('change', function () {
    var on = $('sync-on').checked;
    S.settings.sync_enabled = on;
    S.settings.updated_at = new Date().toISOString();
    say('s-msg', 'جاري الحفظ…');
    writeFile('settings.json', S.settings, (on ? 'تشغيل' : 'إيقاف') + ' المزامنة')
      .then(function () { say('s-msg', on ? 'المزامنة شغالة.' : 'المزامنة اتوقفت.'); renderHome(); })
      .catch(function (e) { say('s-msg', 'فشل الحفظ: ' + e.message, true); $('sync-on').checked = !on; });
  });

  /* ---------- الإعدادات ---------- */
  function renderSettings() {
    $('st-name').value = S.config.site_name || 'طارق الجندي';
    $('st-desc').value = S.config.site_desc || 'كل ما ينشره طارق الجندي على فيسبوك: أخبار برطباط ومغاغة والمنيا.';
    $('st-fb').value = S.config.fb_url || 'https://www.facebook.com/tarek.elgendy.940';
    $('st-mode').value = S.config.new_posts_mode || 'live';
  }
  $('b-savecfg').addEventListener('click', function () {
    S.config.site_name = $('st-name').value.trim();
    S.config.site_desc = $('st-desc').value.trim();
    S.config.fb_url = $('st-fb').value.trim();
    S.config.new_posts_mode = $('st-mode').value;
    say('st-msg', 'جاري الحفظ…');
    writeFile('config.json', S.config, 'إعدادات الموقع')
      .then(function () { say('st-msg', 'اتحفظت. هتظهر بعد إعادة بناء الموقع في المزامنة الجاية.'); })
      .catch(function (e) { say('st-msg', 'فشل: ' + e.message, true); });
  });

  /* ---------- استيراد لينك ---------- */
  $('b-import').addEventListener('click', function () {
    var u = $('imp-url').value.trim();
    if (!u || u.indexOf('facebook.com') < 0) { say('imp-msg', 'حط لينك فيسبوك صحيح.', true); return; }
    var req = S.requests.slice();
    req.push({ type: 'import', url: u, at: new Date().toISOString(), by: EMAIL });
    writeFile('requests.json', req, 'طلب استيراد منشور').then(function () {
      S.requests = req; $('imp-url').value = '';
      say('imp-msg', 'اتسجل. المزامنة الجاية هتحاول تجيب المنشور من اللينك.');
    }).catch(function (e) { say('imp-msg', 'فشل: ' + e.message, true); });
  });


  /* ---------- مساعد الكتابة ---------- */
  var AI_API = 'https://text.pollinations.ai/openai';
  var AI_WORKER = 'https://bartabat-ai.mohamedhanymo082.workers.dev/';
  function isGuard(t) { return /ملف المعلومات/.test(t || '') && /مش هقدر أرد/.test(t || ''); }
  function aiCall(messages) {
    var MK = 'معلومات الموقع:\nKB-SITE:tarek-elgendy\n';
    messages = messages.map(function (m, i) { return (i === 0 && m.role === 'system' && String(m.content).indexOf('KB-SITE:') < 0) ? { role: 'system', content: MK + m.content } : m; });
    function viaWorker() {
      var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 40000);
      return fetch(AI_WORKER, { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: messages }) })
        .then(function (r) { clearTimeout(tm); if (!r.ok) throw new Error('w' + r.status); return r.json(); })
        .then(function (j) { var t = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content; if (!t || isGuard(t)) throw new Error('guard'); return t; });
    }
    function viaPoll(n) {
      var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 45000);
      return fetch(AI_API, { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: 'openai-fast', messages: messages }) })
        .then(function (r) {
          clearTimeout(tm);
          if (r.ok) return r.json().then(function (j) { var t = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content; if (!t) throw new Error('empty'); return t; });
          return r.text().then(function (txt) {
            var m = /Retry after (\d+)s/.exec(txt || ''), sec = m ? parseInt(m[1], 10) + 2 : 0;
            if (n < 1 && sec && sec <= 50) return new Promise(function (res) { setTimeout(res, sec * 1000); }).then(function () { return viaPoll(n + 1); });
            throw new Error('p' + r.status);
          });
        });
    }
    return viaWorker().catch(function () { return viaPoll(0); });
  }
  function aiBusy(on) {
    ['b-ai-write', 'b-ai-title', 'b-ai-clean'].forEach(function (id) { var b = $(id); if (b) b.disabled = on; });
  }
  function cleanJson(t) {
    var s = (t || '').replace(/```json/gi, '').replace(/```/g, '').trim();
    var i = s.indexOf('{'), k = s.lastIndexOf('}');
    if (i >= 0 && k > i) s = s.slice(i, k + 1);
    return s;
  }
  function siteCtx() {
    var lines = S.posts.slice(0, 25).map(function (p) { return '- [' + (p.cat || '') + '] ' + String(p.date || '').slice(0, 10) + ' | ' + (p.title || ''); });
    return 'منشورات الموقع الحالية (للسياق، متكررهاش):\n' + lines.join('\n');
  }
  $('b-ai-write').addEventListener('click', function () {
    var req = $('ai-req').value.trim();
    if (!req) { say('ai-msg', 'اكتب طلبك الأول.', true); return; }
    aiBusy(true); say('ai-msg', 'بيكتب…');
    var sys = 'أنت مساعد تحرير لموقع إخباري مصري ريفي (قرية برطباط، مركز مغاغة، المنيا). بتكتب بالعربي الفصيح البسيط أو المصري الخفيف، من غير مبالغات ولا كلام إنشائي.\n' +
      'المطلوب: ترجع JSON بس بالشكل ده: {"title": "عنوان قصير واضح", "text": "نص المنشور في فقرات", "cat": "أخبار|تعليم|رياضة|مناسبات|ثقافة|دين|فيديو"}.\n' +
      'ممنوع تألّف أسماء أو أرقام أو تواريخ مش موجودة في الطلب. لو الطلب ناقص معلومة مهمة، اكتبها في النص كسؤال للإدارة بين قوسين.\n\n' + siteCtx();
    aiCall([{ role: 'system', content: sys }, { role: 'user', content: req }]).then(function (out) {
      var d = null;
      try { d = JSON.parse(cleanJson(out)); } catch (e) {}
      if (!d || !d.text) { say('ai-msg', 'المساعد رد بشكل مش مفهوم. جرب تاني.', true); aiBusy(false); return; }
      $('p-title').value = d.title || '';
      $('p-text').value = d.text || '';
      if (d.cat) $('p-cat').value = d.cat;
      say('ai-msg', 'جاهز في المحرر تحت — راجعه وبعدين اضغط نشر أو حفظ كمسودة.');
      $('p-preview').hidden = true;
      aiBusy(false);
    }).catch(function (e) { say('ai-msg', 'المساعد مشغول دلوقتي. جرب تاني بعد شوية.', true); aiBusy(false); });
  });
  $('b-ai-title').addEventListener('click', function () {
    var t = $('p-text').value.trim();
    if (!t) { say('ai-msg', 'اكتب النص الأول.', true); return; }
    aiBusy(true); say('ai-msg', 'بيقترح عنوان…');
    aiCall([{ role: 'system', content: 'اقترح عنوان عربي قصير وواضح (٦-١٢ كلمة) للمنشور ده، وارجع العنوان بس من غير أي كلام تاني.' }, { role: 'user', content: t.slice(0, 1500) }])
      .then(function (out) { $('p-title').value = (out || '').replace(/^["«]|["»]$/g, '').trim().slice(0, 140); say('ai-msg', 'العنوان اتحط.'); aiBusy(false); })
      .catch(function () { say('ai-msg', 'المساعد مشغول دلوقتي.', true); aiBusy(false); });
  });
  $('b-ai-clean').addEventListener('click', function () {
    var t = $('p-text').value.trim();
    if (!t) { say('ai-msg', 'اكتب النص الأول.', true); return; }
    aiBusy(true); say('ai-msg', 'بينضّف النص…');
    aiCall([{ role: 'system', content: 'نظّف النص العربي ده: صحّح الإملاء والهمزات وعلامات الترقيم، وخليه فقرات قصيرة واضحة، من غير ما تغيّر المعنى أو تزوّد معلومات. ارجع النص بس.' }, { role: 'user', content: t.slice(0, 4000) }])
      .then(function (out) { if (out) { $('p-text').value = out.trim(); say('ai-msg', 'النص اتنضّف.'); } else say('ai-msg', 'مفيش رد.', true); aiBusy(false); })
      .catch(function () { say('ai-msg', 'المساعد مشغول دلوقتي.', true); aiBusy(false); });
  });

  resetEditor();
})();

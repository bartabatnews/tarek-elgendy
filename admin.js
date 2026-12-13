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
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  function say(id, t, bad) { var el = $(id); if (!el) return; el.textContent = t || ''; el.className = 'msg ' + (bad ? 'bad' : 'ok'); }
  function setStatus(t) { var el = $('status'); if (el) el.textContent = t; }

  function gh(path, opts) {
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

  /* ---------- الدخول ---------- */
  function whoami(token) {
    return fetch(API + '/user', { headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json' } })
      .then(function (r) { return r.ok ? r.json() : null; });
  }
  function repoInfo(token) {
    return fetch(API + '/repos/' + OWNER + '/' + REPO, { headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json' } })
      .then(function (r) { return r.ok ? r.json() : null; });
  }
  function loadAdmins() {
    return fetch('data/admins.json?t=' + Date.now()).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { ADMINS = (d && Array.isArray(d.admins)) ? d : { owner: '', admins: [] }; return ADMINS; })
      .catch(function () { ADMINS = { owner: '', admins: [] }; return ADMINS; });
  }
  function admEntry(login) {
    var l = String(login || '').toLowerCase();
    return (ADMINS.admins || []).filter(function (a) { return String(a.login || '').toLowerCase() === l; })[0] || null;
  }

  function signIn(k, email) {
    say('l-msg', 'جاري التحقق…');
    return Promise.all([whoami(k), repoInfo(k), loadAdmins()]).then(function (res) {
      var u = res[0], repo = res[1];
      if (!u || !repo) { say('l-msg', 'المفتاح مش صح، أو مش عنده صلاحية على الموقع.', true); return false; }
      var perms = repo.permissions || {};
      var isOwner = !!perms.admin;
      var listed = !!admEntry(u.login);
      if (!isOwner && !listed) { say('l-msg', 'حساب ' + u.login + ' مش مضاف كمشرف على الموقع. اطلب من صاحب الموقع يضيفك الأول.', true); return false; }
      if (!isOwner && !perms.push) { say('l-msg', 'المفتاح ده مقدرش يكتب على الموقع. اعمل مفتاح جديد وفعّل عليه Contents: Read and write.', true); return false; }
      KEY = k; ME = u.login; ROLE = isOwner ? 'owner' : 'admin';
      EMAIL = email || EMAIL;
      try { localStorage.setItem('tg_key', KEY); localStorage.setItem('tg_email', EMAIL); } catch (e) {}
      enter();
      return true;
    }).catch(function () { say('l-msg', 'مش قادر أوصل لجيت هاب. اتأكد من النت.', true); return false; });
  }

  $('f-login').addEventListener('submit', function (ev) {
    ev.preventDefault();
    signIn($('l-key').value.trim(), $('l-email').value.trim());
  });
  $('logout').addEventListener('click', function () { try { localStorage.removeItem('tg_key'); } catch (e) {} KEY = ''; location.reload(); });

  function enter() {
    $('login').hidden = true; $('app').hidden = false;
    var e = admEntry(ME);
    $('who').textContent = (e && e.name ? e.name : EMAIL) + (ME ? ' · @' + ME : '') + (ROLE === 'owner' ? ' · صاحب الموقع' : ' · مشرف');
    renderAdmins();
    loadAll();
  }
  if (KEY) signIn(KEY, EMAIL);

  /* ---------- تبويبات ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (b) {
    b.addEventListener('click', function () {
      Array.prototype.forEach.call(document.querySelectorAll('#tabs button'), function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      ['home', 'new', 'posts', 'sync', 'settings'].forEach(function (t) { $('tab-' + t).hidden = (t !== b.dataset.tab); });
      window.scrollTo(0, 0);
    });
  });
  /* ---------- المشرفون ---------- */
  function renderAdmins() {
    var box = $('adm-list'); if (!box) return;
    var list = ADMINS.admins || [];
    box.innerHTML = list.length ? list.map(function (a) {
      var own = a.role === 'owner';
      return '<div class="adm-row"><div><b>' + esc(a.name || a.login) + '</b> <span class="mini" dir="ltr">@' + esc(a.login) + '</span></div>' +
        (own ? '<span class="pill">صاحب الموقع</span>' : (ROLE === 'owner' ? '<button class="btn red" type="button" data-del="' + esc(a.login) + '">إزالة</button>' : '')) + '</div>';
    }).join('') : '<p class="mini">لسه مفيش مشرفين تانيين.</p>';
    if ($('adm-add')) $('adm-add').hidden = (ROLE !== 'owner');
    if ($('adm-note')) $('adm-note').hidden = (ROLE === 'owner');
    Array.prototype.forEach.call(box.querySelectorAll('button[data-del]'), function (b) {
      b.addEventListener('click', function () { removeAdmin(b.getAttribute('data-del')); });
    });
  }

  function adminErr(e) {
    var m = (e && e.message) || '';
    if (/Resource not accessible|403/i.test(m)) {
      return 'مفتاح النشر بتاعك مش مسموح له يضيف مشرفين. افتح GitHub ← Settings ← Developer settings ← مفتاحك، وضيف صلاحية Administration: Read and write، وبعدها جرّب تاني.';
    }
    if (/Not Found|404/i.test(m)) return 'مفيش حساب GitHub بالاسم ده. اكتب اسم الحساب (مش الإيميل) واتأكد منه.';
    return 'فشل: ' + m;
  }

  function addAdmin() {
    if (ROLE !== 'owner') { say('adm-msg', 'إدارة المشرفين لصاحب الموقع بس.', true); return; }
    var login = ($('adm-login').value || '').trim().replace(/^@+/, '');
    var name = ($('adm-name').value || '').trim();
    if (!/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/.test(login)) { say('adm-msg', 'اكتب اسم حساب GitHub صح — حروف إنجليزي وأرقام وشرطات، زي ahmed2026.', true); return; }
    if (admEntry(login)) { say('adm-msg', 'الحساب ده مضاف بالفعل.', true); return; }
    say('adm-msg', 'جاري الإضافة…');
    gh('/repos/' + OWNER + '/' + REPO + '/collaborators/' + encodeURIComponent(login), { method: 'PUT', body: JSON.stringify({ permission: 'push' }) })
      .then(function () { return readFile('admins.json', { owner: ME, admins: [] }); })
      .then(function (data) {
        data = data || { owner: ME, admins: [] };
        data.owner = data.owner || ME;
        data.admins = (data.admins || []).filter(function (a) { return String(a.login || '').toLowerCase() !== login.toLowerCase(); });
        data.admins.push({ login: login, name: name || login, role: 'admin', added: new Date().toISOString().slice(0, 10), by: ME });
        ADMINS.admins = data.admins;
        return writeFile('admins.json', data, 'مشرفين: إضافة ' + login);
      })
      .then(function (data) { ADMINS.admins = (data && data.admins) || ADMINS.admins; })
      .then(function () {
        $('adm-login').value = ''; $('adm-name').value = '';
        renderAdmins();
        say('adm-msg', 'تمت الإضافة. هيوصله إيميل دعوة من GitHub على إيميل حسابه، وبعد ما يقبلها يدخل اللوحة بمفتاحه هو.');
      })
      .catch(function (e) {
        say('adm-msg', adminErr(e), true);
      });
  }

  function removeAdmin(login) {
    if (ROLE !== 'owner') { say('adm-msg', 'إدارة المشرفين لصاحب الموقع بس.', true); return; }
    if (!confirm('تشيل ' + login + ' من المشرفين؟ مش هيقدر يدخل اللوحة تاني.')) return;
    say('adm-msg', 'جاري الإزالة…');
    gh('/repos/' + OWNER + '/' + REPO + '/collaborators/' + encodeURIComponent(login), { method: 'DELETE' })
      .catch(function () { return null; })
      .then(function () { return readFile('admins.json', { owner: ME, admins: [] }); })
      .then(function (data) {
        data = data || { owner: ME, admins: [] };
        data.admins = (data.admins || []).filter(function (a) { return String(a.login || '').toLowerCase() !== login.toLowerCase(); });
        ADMINS.admins = data.admins;
        return writeFile('admins.json', data, 'مشرفين: إزالة ' + login);
      })
      .then(function (data) { ADMINS.admins = (data && data.admins) || ADMINS.admins; })
      .then(function () { renderAdmins(); say('adm-msg', 'اتشال.'); })
      .catch(function (e) { say('adm-msg', adminErr(e), true); });
  }

  function inviteText() {
    var last = (ADMINS.admins || []).filter(function (a) { return a.role !== 'owner'; }).slice(-1)[0];
    var who = last ? (last.name || last.login) : 'المشرف الجديد';
    return 'أهلاً ' + who + ' — إنت بقيت مشرف على موقع طارق الجندي.\n' +
      '١) هيوصلك إيميل دعوة من GitHub، اقبله (لازم يكون عندك حساب GitHub).\n' +
      '٢) افتح لوحة التحكم: https://bartabatnews.github.io/tarek-elgendy/admin.html\n' +
      '٣) اعمل مفتاح نشر من هنا: https://github.com/settings/personal-access-tokens/new — اختر المستودع bartabatnews/tarek-elgendy وفعّل Contents: Read and write، وبعدها انسخ المفتاح.\n' +
      '٤) في اللوحة اكتب إيميلك والصق المفتاح واضغط دخول.';
  }
  if ($('b-invite')) $('b-invite').addEventListener('click', function () {
    var t = inviteText();
    var done = function () { say('adm-msg', 'الرسالة اتنسخت — ابعتها للمشرف على واتساب.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done).catch(function () { say('adm-msg', t); });
    else say('adm-msg', t);
  });

  if ($('b-addadm')) $('b-addadm').addEventListener('click', addAdmin);

  function goTab(t) { var b = document.querySelector('#tabs button[data-tab="' + t + '"]'); if (b) b.click(); }

  /* ---------- تحميل ---------- */
  function loadAll() {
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
      row.appendChild(e); row.appendChild(dup); row.appendChild(d);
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

  function publish(draft) {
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

  function delPost(id) {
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

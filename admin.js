/* لوحة تحكم موقع طارق الجندي — كل البيانات في مستودع GitHub */
(function () {
  var OWNER = 'bartabatnews', REPO = 'tarek-elgendy', TIPS_REPO = 'tarek-tips', BRANCH = 'main';
  var API = 'https://api.github.com';
  var $ = function (id) { return document.getElementById(id); };
  var KEY = '';
  try { KEY = localStorage.getItem('tg_key') || ''; } catch (e) {}
  var EMAIL = '';
  try { EMAIL = localStorage.getItem('tg_email') || 'mohamedhanymo082@gmail.com'; } catch (e) {}
  var postsCache = null, settingsCache = null, postsSha = null, settingsSha = null;

  function say(id, txt, bad) {
    var el = $(id); if (!el) return;
    el.textContent = txt; el.className = 'msg ' + (bad ? 'bad' : 'ok');
  }
  function gh(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({
      'Authorization': 'Bearer ' + KEY,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json'
    }, opts.headers || {});
    return fetch(API + path, opts).then(function (r) {
      return r.text().then(function (t) {
        var d = null; try { d = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) { var msg = (d && d.message) || ('HTTP ' + r.status); throw new Error(msg); }
        return d;
      });
    });
  }
  function getFile(repo, path) {
    return gh('/repos/' + OWNER + '/' + repo + '/contents/' + path + '?ref=' + BRANCH + '&t=' + Date.now())
      .then(function (d) {
        var bin = atob(d.content.replace(/\n/g, ''));
        var bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return { sha: d.sha, text: new TextDecoder('utf-8').decode(bytes) };
      });
  }
  function putFile(repo, path, contentB64, sha, message) {
    var body = { message: message, content: contentB64, branch: BRANCH };
    if (sha) body.sha = sha;
    return gh('/repos/' + OWNER + '/' + repo + '/contents/' + path, { method: 'PUT', body: JSON.stringify(body) });
  }
  function b64(str) { return btoa(unescape(encodeURIComponent(str))); }
  function toB64(str) { return btoa(unescape(encodeURIComponent(str))); }

  /* ---------------- الدخول ---------------- */
  function verify(token) {
    return fetch(API + '/repos/' + OWNER + '/' + REPO, {
      headers: { 'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json' }
    }).then(function (r) { return r.ok; });
  }
  $('f-login').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var k = $('l-key').value.trim();
    say('l-msg', 'جاري التحقق…');
    verify(k).then(function (ok) {
      if (!ok) { say('l-msg', 'المفتاح مش صح، أو مش عنده صلاحية على الموقع.', true); return; }
      KEY = k; EMAIL = $('l-email').value.trim() || EMAIL;
      try { localStorage.setItem('tg_key', KEY); localStorage.setItem('tg_email', EMAIL); } catch (e) {}
      enter();
    }).catch(function () { say('l-msg', 'مش قادر أوصل لجيت هاب. اتأكد من النت.', true); });
  });
  $('logout').addEventListener('click', function () {
    try { localStorage.removeItem('tg_key'); } catch (e) {}
    KEY = ''; location.reload();
  });

  function enter() {
    $('login').hidden = true; $('app').hidden = false;
    $('who').textContent = EMAIL;
    loadPosts(); loadSettings(); loadTips();
  }
  if (KEY) verify(KEY).then(function (ok) { if (ok) enter(); });

  /* ---------------- المنشورات ---------------- */
  function loadPosts() {
    $('posts').textContent = '…';
    getFile(REPO, 'data/posts.json').then(function (f) {
      postsSha = f.sha;
      postsCache = JSON.parse(f.text);
      renderPosts();
    }).catch(function (e) { $('posts').textContent = 'مش قادر أحمّل المنشورات: ' + e.message; });
  }
  function arDate(iso) {
    try {
      var d = new Date(iso);
      return d.toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    } catch (e) { return iso; }
  }
  function renderPosts() {
    var box = $('posts'); box.innerHTML = '';
    $('posts-count').textContent = '(' + postsCache.length + ')';
    postsCache.slice(0, 60).forEach(function (p) {
      var row = document.createElement('div'); row.className = 'arow';
      var t = document.createElement('div'); t.className = 't';
      t.textContent = '[' + p.cat + '] ' + (p.title || '').slice(0, 80) + ' — ' + arDate(p.date) + (p.origin === 'site' ? ' · من الموقع' : ' · من فيسبوك');
      var b = document.createElement('button'); b.type = 'button'; b.className = 'del'; b.textContent = 'حذف';
      b.addEventListener('click', function () { delPost(p); });
      row.append(t, b); box.appendChild(row);
    });
    if (!postsCache.length) box.textContent = 'مفيش منشورات.';
  }
  function delPost(p) {
    if (!confirm('متأكد تحذف: ' + (p.title || '').slice(0, 60) + '؟')) return;
    var rest = postsCache.filter(function (x) { return x.id !== p.id; });
    $('status').textContent = 'جاري الحذف…';
    putFile(REPO, 'data/posts.json', toB64(JSON.stringify(rest, null, 1)), postsSha, 'حذف منشور: ' + p.id)
      .then(function () {
        postsCache = rest;
        if (p.origin === 'facebook') {
          return getFile(REPO, 'data/settings.json').then(function (f) {
            var st = JSON.parse(f.text);
            st.deleted_ids = (st.deleted_ids || []).concat([p.id]);
            return putFile(REPO, 'data/settings.json', toB64(JSON.stringify(st, null, 1)), f.sha, 'تسجيل حذف: ' + p.id);
          });
        }
      })
      .then(function () { $('status').textContent = 'اتحذف. الموقع هيتحدّث خلال دقيقة.'; loadPosts(); loadSettings(); })
      .catch(function (e) { $('status').textContent = 'فشل الحذف: ' + e.message; });
  }

  /* ---------------- نشر منشور ---------------- */
  var imgs = [];
  $('p-img').addEventListener('change', function (ev) {
    imgs = []; $('p-prev').innerHTML = '';
    var files = [].slice.call(ev.target.files).slice(0, 3);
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
          var p = document.createElement('img'); p.src = url; p.style.cssText = 'width:90px;height:90px;object-fit:cover;border:1px solid var(--rule)';
          $('p-prev').appendChild(p);
        };
        im.src = r.result;
      };
      r.readAsDataURL(f);
    });
  });

  $('f-post').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var title = $('p-title').value.trim(), text = $('p-text').value.trim(), cat = $('p-cat').value;
    var vid = $('p-video').value.trim();
    if (!title || !text) return;
    $('p-go').disabled = true; say('p-msg', 'جاري النشر…');
    var id = 'site-' + Date.now().toString(36);
    var now = new Date();
    var iso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    var paths = [], chain = Promise.resolve();
    imgs.forEach(function (dataUrl, i) {
      var b = atob(dataUrl.split(',')[1]);
      var bytes = new Uint8Array(b.length);
      for (var j = 0; j < b.length; j++) bytes[j] = b.charCodeAt(j);
      var path = 'img/' + id + '-' + (i + 1) + '.jpg';
      paths.push(path);
      chain = chain.then(function () {
        return putFile(REPO, path, btoa(String.fromCharCode.apply(null, bytes)), null, 'صورة: ' + path);
      });
    });
    chain.then(function () {
      return getFile(REPO, 'data/posts.json');
    }).then(function (f) {
      var list = JSON.parse(f.text);
      var post = {
        id: id, date: iso, ai: false, comment: '', source: null, title: title, text: text,
        duration: null, live: false, video: !!vid, video_url: vid, images: paths,
        origin: 'site', cat: cat, reactions: 0, comments: 0
      };
      list.unshift(post);
      return putFile(REPO, 'data/posts.json', toB64(JSON.stringify(list, null, 1)), f.sha, 'منشور جديد: ' + title.slice(0, 50));
    }).then(function () {
      say('p-msg', 'اتنشر. الموقع هيتحدّث خلال دقيقة.');
      $('f-post').reset(); imgs = []; $('p-prev').innerHTML = '';
      loadPosts();
    }).catch(function (e) {
      say('p-msg', 'فشل النشر: ' + e.message, true);
    }).then(function () { $('p-go').disabled = false; });
  });

  /* ---------------- المزامنة ---------------- */
  function loadSettings() {
    getFile(REPO, 'data/settings.json').then(function (f) {
      settingsSha = f.sha;
      settingsCache = JSON.parse(f.text);
      $('sync-on').checked = settingsCache.sync_enabled !== false;
      var last = settingsCache.last_sync ? new Date(settingsCache.last_sync).toLocaleString('ar-EG') : 'لسه ما اشتغلتش';
      $('sync-info').textContent = 'آخر مزامنة: ' + last + ' · آخر منشور اتزامن: ' + (settingsCache.last_post || '—');
    }).catch(function () { $('sync-info').textContent = 'مش قادر أقرأ إعدادات المزامنة.'; });
  }
  $('sync-on').addEventListener('change', function () {
    var on = $('sync-on').checked;
    var st = settingsCache || {};
    st.sync_enabled = on;
    st.updated_at = new Date().toISOString();
    say('s-msg', 'جاري الحفظ…');
    putFile(REPO, 'data/settings.json', toB64(JSON.stringify(st, null, 1)), settingsSha, (on ? 'تشغيل' : 'إيقاف') + ' المزامنة')
      .then(function () { settingsCache = st; say('s-msg', on ? 'المزامنة شغالة.' : 'المزامنة اتوقفت. مش هيظهر أي منشور جديد من فيسبوك.'); })
      .catch(function (e) { say('s-msg', 'فشل الحفظ: ' + e.message, true); $('sync-on').checked = !on; });
  });

  /* ---------------- الرسائل ---------------- */
  function loadTips() {
    getFile(TIPS_REPO, 'tips.json').then(function (f) {
      var tips = JSON.parse(f.text || '[]');
      renderTips(tips, f.sha);
    }).catch(function () { $('tips').textContent = 'لسه مفيش رسائل.'; });
  }
  function renderTips(tips, sha) {
    var box = $('tips'); box.innerHTML = '';
    var unread = tips.filter(function (t) { return t.unread; }).length;
    $('tips-count').textContent = tips.length ? '(' + tips.length + (unread ? ' · ' + unread + ' جديد' : '') + ')' : '';
    if (!tips.length) { box.textContent = 'لسه مفيش رسائل.'; return; }
    tips.slice(0, 50).forEach(function (t) {
      var row = document.createElement('div'); row.className = 'arow';
      var d = document.createElement('div'); d.className = 't';
      d.innerHTML = '<b>' + (t.name || 'زائر') + '</b>' + (t.unread ? '<span class="badge-unread">جديد</span>' : '') +
        ' <span class="mini">' + (t.date || '') + '</span><br>' + String(t.text || '').replace(/[<>&]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]; });
      if (t.phone) d.innerHTML += '<br><span class="mini" dir="ltr">' + String(t.phone).replace(/[<>&]/g, '') + '</span>';
      var b = document.createElement('button'); b.type = 'button'; b.className = 'del'; b.textContent = 'حذف';
      b.addEventListener('click', function () {
        if (!confirm('حذف الرسالة؟')) return;
        var rest = tips.filter(function (x) { return x.id !== t.id; });
        putFile(TIPS_REPO, 'tips.json', toB64(JSON.stringify(rest, null, 1)), sha, 'حذف رسالة').then(function () { loadTips(); })
          .catch(function (e) { alert('فشل الحذف: ' + e.message); });
      });
      row.append(d, b); box.appendChild(row);
    });
    // علّم الكل كمقروء بعد العرض
    if (unread) {
      var marked = tips.map(function (t) { t.unread = false; return t; });
      putFile(TIPS_REPO, 'tips.json', toB64(JSON.stringify(marked, null, 1)), sha, 'تعليم الرسائل كمقروءة').catch(function () {});
    }
  }
})();

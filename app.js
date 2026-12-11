/* موقع طارق الجندي — سكربت خفيف بدون مكتبات */
(function () {
  var root = document.documentElement;

  /* ---------- الوضع الليلي ---------- */
  try {
    var t = localStorage.getItem('tg_theme');
    if (t !== 'light' && t !== 'dark') t = (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
    root.setAttribute('data-theme', t);
  } catch (e) { root.setAttribute('data-theme', 'light'); }
  function paintTheme() {
    var b = document.getElementById('theme-btn');
    if (!b) return;
    var dark = root.getAttribute('data-theme') === 'dark';
    b.textContent = dark ? '☀️ الوضع الفاتح' : '🌙 الوضع الداكن';
    b.setAttribute('aria-pressed', dark ? 'true' : 'false');
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('#theme-btn');
    if (!b) return;
    var n = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', n);
    try { localStorage.setItem('tg_theme', n); } catch (e) {}
    paintTheme();
  });
  paintTheme();

  /* ---------- تنبيه صغير ---------- */
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.style.cssText = 'position:fixed;inset-inline:0;bottom:22px;margin:auto;width:max-content;max-width:90%;background:#1b1610;color:#fff;padding:10px 18px;border-radius:999px;font-size:15px;z-index:99;opacity:0;transition:opacity .2s';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.opacity = '0'; }, 2200);
  }

  /* ---------- مشاركة واتساب ونسخ الرابط ---------- */
  document.addEventListener('click', function (ev) {
    var wa = ev.target.closest('[data-share="wa"]');
    if (wa) {
      var txt = wa.getAttribute('data-text') || document.title;
      var url = wa.getAttribute('data-url') || location.href;
      window.open('https://wa.me/?text=' + encodeURIComponent(txt + ' ' + url), '_blank', 'noopener');
      return;
    }
    var cp = ev.target.closest('[data-copy]');
    if (cp) {
      var u = cp.getAttribute('data-copy') || location.href;
      var done = function () { toast('اتنسخ الرابط'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(u).then(done, function () { fallback(u); });
      } else { fallback(u); }
      function fallback(v) {
        var i = document.createElement('input'); i.value = v; document.body.appendChild(i);
        i.select(); try { document.execCommand('copy'); done(); } catch (e) { toast(v); }
        document.body.removeChild(i);
      }
      return;
    }
    var nat = ev.target.closest('[data-share="native"]');
    if (nat && navigator.share) {
      navigator.share({ title: document.title, url: nat.getAttribute('data-url') || location.href }).catch(function () {});
    }
  });

  /* ---------- تشغيل فيديو فيسبوك عند الطلب (توفير بيانات) ---------- */
  document.addEventListener('click', function (ev) {
    var f = ev.target.closest('.video-facade');
    if (!f || f.dataset.on) return;
    var src = f.getAttribute('data-src');
    if (!src) return;
    f.dataset.on = '1';
    var fr = document.createElement('iframe');
    fr.src = 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(src) + '&show_text=false&width=640';
    fr.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
    fr.setAttribute('allowfullscreen', '');
    fr.setAttribute('loading', 'lazy');
    fr.title = 'فيديو من فيسبوك';
    f.innerHTML = '';
    f.appendChild(fr);
  });

  /* ---------- المزيد في صفحة الأخبار ---------- */
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('#more-btn');
    if (!b) return;
    var hidden = document.querySelectorAll('.item[data-more]');
    var n = 0;
    for (var i = 0; i < hidden.length && n < 10; i++) { hidden[i].removeAttribute('data-more'); hidden[i].hidden = false; n++; }
    if (!document.querySelector('.item[data-more]')) b.parentNode.remove();
  });

  /* ---------- البحث ---------- */
  var box = document.getElementById('q');
  if (box && document.getElementById('res')) {
    var idx = null, res = document.getElementById('res'), hint = document.getElementById('hint');
    var load = function () {
      if (idx) return Promise.resolve(idx);
      return fetch('data/search.json', { cache: 'force-cache' }).then(function (r) { return r.json(); }).then(function (d) { idx = d; return d; });
    };
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var run = function () {
      var q = box.value.trim();
      if (q.length < 2) { res.innerHTML = ''; hint.textContent = 'اكتب كلمتين على الأقل للبحث في كل المنشورات.'; return; }
      load().then(function (data) {
        var words = q.split(/\s+/).filter(Boolean);
        var hits = data.filter(function (p) {
          var hay = (p.t + ' ' + p.x).toLowerCase();
          return words.every(function (w) { return hay.indexOf(w.toLowerCase()) > -1; });
        }).slice(0, 40);
        hint.textContent = hits.length ? hits.length + ' نتيجة' : 'مفيش نتائج. جرب كلمة تانية.';
        res.innerHTML = hits.map(function (p) {
          var snip = p.x;
          var k = snip.toLowerCase().indexOf(words[0].toLowerCase());
          if (k > 60) snip = '…' + snip.slice(k - 60);
          snip = snip.slice(0, 200);
          return '<a class="hit" href="' + p.u + '"><h3>' + esc(p.t) + '</h3><p>' + esc(p.c) + ' · ' + esc(p.d) + '</p><p>' + esc(snip) + '…</p></a>';
        }).join('');
      }).catch(function () { hint.textContent = 'مش قادر أحمّل فهرس البحث.'; });
    };
    var tm = null;
    box.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(run, 220); });
    box.addEventListener('submit', function (e) { e.preventDefault(); run(); });
    var qs = new URLSearchParams(location.search).get('q');
    if (qs) { box.value = qs; run(); }
  }

  /* ---------- تطبيق قابل للتثبيت ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e;
    var b = document.getElementById('install-btn');
    if (b) { b.hidden = false; b.addEventListener('click', function () { deferred.prompt(); deferred = null; b.hidden = true; }); }
  });
})();

/* مساعد موقع طارق الجندي — مجاني، من غير أي مفاتيح في الصفحة */
(function () {
  if (/admin\.html$/.test(location.pathname)) return;
  var API = "https://text.pollinations.ai/openai";
  var GROQ = "https://bartabat-ai.mohamedhanymo082.workers.dev/";
  var base = /\/post\/|\/section\//.test(location.pathname) ? "../" : "";
  var kb = "", hist = [], busy = false, last = 0, loaded = false;

  var css = document.createElement("style");
  css.textContent =
    ".ai-fab{position:fixed;inset-inline-start:14px;bottom:14px;z-index:60;font-family:inherit;font-size:15px;padding:11px 16px;border-radius:999px;border:1px solid var(--ink);background:var(--ink);color:var(--paper);box-shadow:0 6px 18px rgba(0,0,0,.18);cursor:pointer}" +
    ".ai-box{position:fixed;inset-inline-start:10px;inset-inline-end:10px;bottom:10px;max-width:520px;margin:auto;z-index:61;background:var(--card);border:1px solid var(--ink);display:flex;flex-direction:column;max-height:78vh;box-shadow:0 10px 40px rgba(0,0,0,.25)}" +
    ".ai-box[hidden]{display:none}" +
    ".ai-head{display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-bottom:2px solid var(--ink);font-size:16px}" +
    ".ai-head button{background:none;border:0;font-size:22px;line-height:1;cursor:pointer;color:var(--ink)}" +
    ".ai-msgs{padding:10px 12px;overflow:auto;flex:1;font-size:15px;line-height:1.7}" +
    ".ai-m{margin:6px 0;padding:8px 11px;border-radius:10px;max-width:92%;white-space:pre-wrap}" +
    ".ai-m.me{background:var(--ink);color:var(--paper);margin-inline-start:auto}" +
    ".ai-m.bot{background:var(--paper);border:1px solid var(--rule)}" +
    ".ai-note{font-size:12px;color:var(--muted);padding:0 12px 6px;margin:0}" +
    ".ai-form{display:flex;gap:8px;padding:10px 12px;border-top:1px solid var(--rule)}" +
    ".ai-form input{flex:1;font-family:inherit;font-size:16px;padding:9px;border:1px solid var(--rule);background:var(--paper);color:var(--ink)}" +
    ".ai-form button{font-family:inherit;font-size:15px;padding:9px 14px;border:1px solid var(--ink);background:var(--ink);color:var(--paper);cursor:pointer}";
  document.head.appendChild(css);

  var fab = document.createElement("button");
  fab.className = "ai-fab"; fab.type = "button"; fab.setAttribute("aria-label", "اسأل عن الأخبار");
  fab.innerHTML = "✨ اسأل عن الأخبار";
  var box = document.createElement("div");
  box.className = "ai-box"; box.hidden = true;
  box.innerHTML = '<div class="ai-head"><b>مساعد الموقع</b><button type="button" aria-label="إغلاق">×</button></div>' +
    '<div class="ai-msgs" role="log" aria-live="polite"></div>' +
    '<p class="ai-note">ذكاء اصطناعي وممكن يغلط. المهم اتأكد منه، أو ابعت تصحيح من صفحة <a href="' + base + 'contact.html">تواصل</a>.</p>' +
    '<form class="ai-form"><input type="text" maxlength="400" autocomplete="off" placeholder="اسأل عن خبر أو مناسبة أو حاجة في القرية" required><button type="submit">إرسال</button></form>';
  document.body.appendChild(fab); document.body.appendChild(box);
  var msgs = box.querySelector(".ai-msgs"), form = box.querySelector("form"), inp = box.querySelector("input");

  function add(role, text) {
    var d = document.createElement("div"); d.className = "ai-m " + (role === "user" ? "me" : "bot"); d.textContent = text;
    msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d;
  }
  function nrm(s) { return (s || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي"); }
  function keys(q) {
    var stop = /^(ايه|فين|مين|كام|هل|اللي|عن|في|من|علي|على|هو|هي|ده|دي|دا|ازاي|ليه|امتي|يعني)$/;
    return nrm(q).replace(/[؟?!.,،:]/g, " ").split(/\s+/).map(function (w) { return w.replace(/^(وال|بال|لل|ال|و)(?=.{3})/, ""); }).filter(function (w) { return w.length > 2 && !stop.test(w); });
  }
  function score(line, ks) { var n = nrm(line), s = 0; ks.forEach(function (w) { if (n.indexOf(w) > -1) s++; }); return s; }
  function pick(q) {
    var ks = keys(q), lines = kb.split("\n"), scored = [], out = [], total = 0, sec = "", lastSec = "", fresh = 0;
    lines.forEach(function (ln, i) {
      if (/^== /.test(ln)) { sec = ln; return; }
      if (!ln.trim()) return;
      var always = /عن الموقع|قواعد/.test(sec);
      var isNew = !always && /منشورات/.test(sec) && /^- /.test(ln) && fresh < 4;
      if (isNew) fresh++;
      scored.push({ i: i, ln: ln, sec: sec, sc: always ? 99 : (isNew ? 98 - fresh : (i < 6 ? 60 - i : score(ln, ks))) });
    });
    scored.sort(function (a, b) { return b.sc - a.sc || a.i - b.i; });
    scored.forEach(function (o) { if (o.sc > 0 && out.length < 16 && total + o.ln.length < 4200) { out.push(o); total += o.ln.length; } });
    out.sort(function (a, b) { return a.i - b.i; });
    var res = [];
    out.forEach(function (o) { if (o.sec !== lastSec) { res.push(o.sec); lastSec = o.sec; } res.push(o.ln); });
    return res.join("\n");
  }
  var kbPromise = null;
  function loadKb() {
    if (!kbPromise) {
      kbPromise = fetch(base + "data/kb.txt?v=" + Date.now())
        .then(function (r) { return r.ok ? r.text() : ""; })
        .then(function (t) { kb = t || ""; return kb; })
        .catch(function () { kb = ""; return ""; });
    }
    return kbPromise;
  }

  fab.addEventListener("click", function () {
    box.hidden = !box.hidden;
    if (!box.hidden) {
      loadKb();
      if (!msgs.children.length) add("bot", "أهلًا بيك! اسألني عن أي خبر أو مناسبة على الموقع، أو عن حاجة في القرية، وهرد عليك من المنشورات.");
      inp.focus();
    }
  });
  box.querySelector(".ai-head button").addEventListener("click", function () { box.hidden = true; });

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var q = inp.value.trim(); if (!q || busy) return;
    if (Date.now() - last < 2500) return;
    last = Date.now(); busy = true; inp.value = ""; add("user", q);
    var wait = add("bot", "بفكر...");
    loadKb().then(function () {
    var sys = "أنت مساعد موقع «طارق الجندي»، موقع إخباري بيجمع كل اللي ينشره طارق الجندي على فيسبوك عن قرية برطباط ومركز مغاغة ومحافظة المنيا. رد بالعربية المصرية البسيطة، مختصر وواضح.\n" +
      "المنشورات اللي تحت هي مصدرك الوحيد عن القرية والأخبار. لو فيها منشور فيه كلمة من كلمات السؤال، لازم تجاوب منه وتذكر التاريخ. ممنوع تقول «مفيش منشورات» وفيه منشور مطابق. ممنوع تألّف أسماء أو أرقام أو مواعيد أو أي تفاصيل مش مكتوبة في نص المنشور نفسه. لو فعلًا مفيش أي منشور قريب من السؤال، قول إنها مش على الموقع واقترح صفحة تواصل.\n" +
      "لو السؤال عام (مش عن القرية ولا المنشورات)، جاوب من معرفتك باختصار ونبّه إنك ممكن تغلط في المعلومات الحديثة. في الأسئلة الطبية أو القانونية انصح بسؤال مختص. متدّعيش إنك إنسان.\n\nمعلومات الموقع:\nKB-SITE:tarek-elgendy\nمنشورات الموقع:\n" + (kb ? pick(q) : "(لسه بيتحمّل)");
    hist.push({ role: "user", content: q }); hist = hist.slice(-8);
    var arr = [{ role: "system", content: sys }].concat(hist);
    function local() {
      var words = keys(q), best = "", bs = 0;
      kb.split("\n").forEach(function (ln) { var sc = score(ln, words); if (sc > bs) { bs = sc; best = ln; } });
      return bs ? "المساعد مشغول دلوقتي، بس ده اللي لقيته على الموقع:\n" + best.replace(/^- /, "") : "";
    }
    function done() { busy = false; msgs.scrollTop = msgs.scrollHeight; }
    function fail() { hist.pop(); var l = local(); wait.textContent = l || "معلش، المساعد مشغول دلوقتي. جرب تاني بعد دقيقة أو ابعت تصحيح من صفحة تواصل."; done(); }
    function clean(t) { return (t || "").replace(/\u3010[^\u3011]*\u3011/g, "").trim(); }
    function isGuard(t) { return /ملف المعلومات/.test(t || "") && /مش هقدر أرد/.test(t || ""); }
    function show(a) { wait.textContent = a; hist.push({ role: "assistant", content: a }); done(); }
    function poll(n) {
      var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 45000);
      fetch(API, { method: "POST", headers: { "content-type": "application/json" }, signal: ctl.signal, body: JSON.stringify({ model: "openai-fast", messages: arr }) })
        .then(function (r) {
          clearTimeout(tm);
          if (r.ok) return r.json().then(function (j) {
            var a = clean(j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content);
            if (!a) throw new Error("empty"); show(a);
          });
          return r.text().then(function (t) {
            var m = /Retry after (\d+)s/.exec(t), sec = m ? parseInt(m[1], 10) + 2 : 0;
            if (n < 1 && sec && sec <= 50) {
              var left = sec;
              (function tick() { if (left <= 0) { poll(n + 1); return; } wait.textContent = "في زحمة، هرد عليك كمان " + left + " ثانية..."; left--; setTimeout(tick, 1000); })();
            } else fail();
          });
        })
        .catch(function () { clearTimeout(tm); fail(); });
    }
    function groq() {
      var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, 40000);
      fetch(GROQ, { method: "POST", signal: ctl.signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: arr }) })
        .then(function (r) { clearTimeout(tm); if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (j) { var a = clean(j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content); if (!a || isGuard(a)) throw new Error("guard"); show(a); })
        .catch(function () { clearTimeout(tm); poll(0); });
    }
    groq();
    });
  });
})();

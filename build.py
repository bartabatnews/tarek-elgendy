#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يبني موقع «طارق الجندي» من data/posts.json إلى صفحات HTML جاهزة."""
import json, os, re, html, datetime, unicodedata

ROOT = os.path.dirname(os.path.abspath(__file__))
SITE = "https://bartabatnews.github.io/tarek-elgendy/"
NAME = "طارق الجندي"
PAGE_URL = "https://www.facebook.com/tarek.elgendy.940"
DESC = "المنصة الرسمية: فكر • معرفة • تنمية • خدمة المجتمع. كل ما ينشره طارق الجندي على فيسبوك: أخبار برطباط ومغاغة والمنيا، تعليم، رياضة، مناسبات، ثقافة وفيديو."

try:
    _cfg = json.load(open(os.path.join(ROOT, "data", "config.json"), encoding="utf-8"))
    NAME = _cfg.get("site_name") or NAME
    DESC = _cfg.get("site_desc") or DESC
    PAGE_URL = _cfg.get("fb_url") or PAGE_URL
except Exception:
    _cfg = {}

AR_D = "٠١٢٣٤٥٦٧٨٩"
MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
WDAYS = ["الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"]

CATS = [("أخبار", "news"), ("تعليم", "education"), ("رياضة", "sport"), ("مناسبات", "occasions"),
        ("ثقافة", "culture"), ("دين", "religion"), ("فيديو", "video")]
SLUG = dict(CATS)
CAT_OF_SLUG = {s: c for c, s in CATS}


def ar(n):
    return str(n).translate(str.maketrans("0123456789", AR_D))


def ar_date(iso, with_day=True, with_time=False):
    d = datetime.datetime.fromisoformat(iso)
    s = ("%s %s %s %s" % (WDAYS[d.weekday()], ar(d.day), MONTHS[d.month - 1], ar(d.year))) if with_day else \
        ("%s %s %s" % (ar(d.day), MONTHS[d.month - 1], ar(d.year)))
    if with_time:
        h = d.hour % 12 or 12
        s += " · %s:%s %s" % (ar(h), ar("%02d" % d.minute), "م" if d.hour >= 12 else "ص")
    return s


def esc(s):
    return html.escape(s or "", quote=True)


def strip_bold(s):
    return re.sub(r"\*\*(.+?)\*\*", r"\1", s or "").replace("**", "")


def rich(line):
    """** is markup (Facebook bold), never literal: escape, then turn pairs into <strong>."""
    parts = re.split(r"(\*\*.+?\*\*)", line)
    out = "".join(p if p.startswith("**") and p.endswith("**") and len(p) > 4 else esc(p) for p in parts)
    out = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", out)
    return out.replace("**", "")


def paragraphs(text):
    out = []
    for line in (text or "").split("\n"):
        line = line.strip()
        if not line:
            continue
        out.append("<p>%s</p>" % rich(line))
    return "\n".join(out)


def shorten(s, n):
    s = re.sub(r"\s+", " ", (s or "").strip())
    if len(s) <= n:
        return s
    return s[:n].rsplit(" ", 1)[0] + "…"


def load():
    posts = json.load(open(os.path.join(ROOT, "data", "posts.json"), encoding="utf-8"))
    try:
        st = json.load(open(os.path.join(ROOT, "data", "settings.json"), encoding="utf-8"))
    except Exception:
        st = {}
    dead = set(st.get("deleted_ids", []))
    posts = [p for p in posts if p["id"] not in dead]
    posts.sort(key=lambda p: str(p.get("date") or ""), reverse=True)
    posts.sort(key=lambda p: 0 if p.get("pinned") else 1)
    return posts, st


def deck_of(p, n=230):
    if p.get("comment"):
        base = p.get("comment", "")
    else:
        lines = [l for l in (p.get("text") or "").split("\n") if l.strip()]
        base = " ".join(lines[1:]) if len(lines) > 1 else (lines[0] if lines else "")
    return strip_bold(shorten(base, n))


# ---------------------------------------------------------------- layout
def head(title, desc, prefix, canonical, extra="", og_image="img/logo.jpg", jsonld=None, kind="website"):
    jl = ""
    if jsonld:
        blocks = jsonld if isinstance(jsonld, list) else [jsonld]
        jl = "\n".join('<script type="application/ld+json">%s</script>' % json.dumps(b, ensure_ascii=False).replace("</", "<\\/") for b in blocks)
    return f"""<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{canonical}">
<meta property="og:type" content="{kind}">
<meta property="og:site_name" content="{NAME}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{canonical}">
<meta property="og:image" content="{SITE}{og_image}">
<meta property="og:locale" content="ar_EG">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#f3ecdc" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#12100d" media="(prefers-color-scheme: dark)">
<link rel="icon" href="{prefix}img/logo.jpg" sizes="any">
<link rel="apple-touch-icon" href="{prefix}img/icon-192.png">
<link rel="manifest" href="{prefix}manifest.webmanifest">
<link rel="alternate" type="application/rss+xml" title="{NAME}" href="{prefix}feed.xml">
<link rel="preload" href="{prefix}fonts/Amiri-Regular.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="{prefix}style.css">
{extra}
{jl}
</head>
<body>
<a class="skip" href="#main">تخطَّ إلى المحتوى</a>
"""


def header(prefix, active=""):
    nav = [("الرئيسية", "index.html", "home"), ("الأخبار", "news.html", "news"), ("أرشيف", "archive.html", "archive"),
           ("بحث", "search.html", "search"), ("عن الموقع", "about.html", "about"), ("تواصل", "contact.html", "contact")]
    links = "".join('<a href="%s%s"%s>%s</a>' % (prefix, u, ' class="on"' if k == active else "", t) for t, u, k in nav)
    cats = "".join('<a href="%ssection/%s.html">%s</a>' % (prefix, s, c) for c, s in CATS)
    return f"""<div class="wrap">
  <div class="top">
    <div>{ar_date(datetime.date.today().isoformat())} &nbsp;·&nbsp; <b>العدد {ar(today_edition())}</b></div>
    <div class="tools">
      <button class="tbtn" id="theme-btn" type="button" aria-pressed="false">🌙 الوضع الداكن</button>
      <button class="tbtn" id="install-btn" type="button" hidden>📱 ثبّت التطبيق</button>
      <a class="tbtn" href="{prefix}search.html">🔍 بحث</a>
    </div>
  </div>
  <div class="dbl"></div>
  <div class="mast">
    <div class="box">تصدر من <span>برطباط</span> مركز مغاغة · المنيا</div>
    <div class="title">
      <a href="{prefix}index.html"><h1>{NAME}</h1></a>
      <p>المنصة الرسمية: فكر • معرفة • تنمية • خدمة المجتمع</p>
    </div>
    <div class="box">العدد مجاني <span>أونلاين</span> تحديث كل ٣٠ دقيقة</div>
  </div>
</div>
<nav class="main" aria-label="أقسام الموقع">
  <div class="in">{links}<span style="width:1px;background:var(--rule);margin:4px 6px"></span>{cats}</div>
</nav>
<main id="main" class="wrap">
"""


def footer(prefix, last_iso=None):
    upd = ar_date(last_iso, with_time=True) if last_iso else ar_date(datetime.date.today().isoformat())
    return f"""</main>
<footer>
  <div class="in">
    <div>
      <h4>{NAME}</h4>
      <p>المنصة الرسمية تعبر عن محتوى وفكر المنيا. تنشر ما ينشره صاحب الصفحة على فيسبوك، ويُحدَّث الموقع تلقائيًا بعد نصف ساعة من كل منشور.</p>
    </div>
    <div>
      <h4>أقسام</h4>
      <p>{' · '.join(c for c, s in CATS)}</p>
    </div>
    <div>
      <h4>روابط</h4>
      <p><a href="{prefix}about.html">عن الموقع</a> · <a href="{prefix}contact.html">أرسل خبرًا</a> · <a href="{prefix}archive.html">الأرشيف</a> · <a href="{prefix}search.html">بحث</a> · <a href="{PAGE_URL}" rel="noopener" target="_blank">الصفحة على فيسبوك</a></p>
    </div>
  </div>
  <div class="fine"><span>© {ar(datetime.date.today().year)} {NAME} · برطباط، مغاغة، المنيا</span><span>آخر تحديث {upd}</span></div>
</footer>
<script src="{prefix}app.js" defer></script>
<script src="{prefix}ai.js" defer></script>
</body>
</html>
"""


def today_edition():
    d = datetime.date.today()
    return d.timetuple().tm_yday


def dateline(p, with_time=False):
    """سطر التاريخ. أي منشور مشاركة أو ذكرى: النص جوّه البوست يفضل زي ما الصفحة كتبته بالحرف،
    ومعلومة إنه إعادة نشر بتتحط هنا في سطر التاريخ مش في نص المنشور (قاعدة ثابتة)."""
    d = ar_date(p["date"], with_time=with_time)
    if p.get("reshare"):
        d = "%s · %s" % (d, p["reshare"])
    return d


def card(p, prefix, big=False):
    img = p["images"][0] if p["images"] else ""
    url = "%spost/%s.html" % (prefix, p["id"])
    badge = '<span class="badge">فيديو</span>' if p.get("video") else ""
    im = '<a href="%s"><img src="%s%s" alt="%s" loading="lazy" width="640" height="480"></a>' % (url, prefix, img, esc(p["title"])) if img else ""
    return f"""<div class="c">
      {im}
      <div class="kicker">{p['cat']} {badge}</div>
      <h3><a href="{url}">{esc(p['title'])}</a></h3>
      <p>{esc(deck_of(p, 150))}</p>
      <div class="m">{dateline(p)}</div>
    </div>"""


def item(p, prefix, more=False):
    img = p["images"][0] if p["images"] else ""
    url = "%spost/%s.html" % (prefix, p["id"])
    th = '<div class="th"><img src="%s%s" alt="%s" loading="lazy" width="480" height="360"></div>' % (prefix, img, esc(p["title"])) if img \
        else '<div class="th empty">%s</div>' % ("فيديو" if p.get("video") else "منشور")
    extra = ' data-more="1" hidden' if more else ""
    badge = ' <span class="tagline">فيديو</span>' if p.get("video") else ""
    src = (' <span class="tagline">مشاركة من %s</span>' % esc(p["source"])) if p.get("source") else ""
    return f"""<article class="item"{extra}>
      {th}
      <div>
        <div class="kicker">{p['cat']}{badge}{src}</div>
        <h3><a href="{url}">{esc(p['title'])}</a></h3>
        <p>{esc(deck_of(p, 190))}</p>
        <div class="m"><span>{dateline(p)}</span>{('<span>%s تفاعلًا</span>' % ar(p['reactions'])) if p.get('reactions') else ''}</div>
      </div>
    </article>"""


# ---------------------------------------------------------------- pages
def build_index(posts, st):
    prefix = ""
    if not posts:
        raise SystemExit("no posts")
    lead = next((p for p in posts if p["images"]), posts[0])
    rest = [p for p in posts if p["id"] != lead["id"]]
    rail = rest[:3]
    cards = rest[3:6]
    most = sorted([p for p in posts if p.get("reactions")], key=lambda p: p["reactions"] + p.get("comments", 0), reverse=True)[:5]
    briefs = [p for p in posts if not p["images"] and not p.get("video")][:4]
    months = {}
    for p in posts:
        months.setdefault(p["date"][:7], 0)
        months[p["date"][:7]] += 1
    mlist = "".join('<a href="archive.html#m-%s">%s %s <small>(%s)</small></a>' % (k, MONTHS[int(k[5:7]) - 1], ar(k[:4]), ar(v))
                    for k, v in sorted(months.items(), reverse=True)[:8])

    img = lead["images"][0] if lead["images"] else ""
    lead_html = f"""<div>
      <div class="kicker">{lead['cat']}{' <span class="badge">فيديو</span>' if lead.get('video') else ''}{(' · مشاركة من ' + esc(lead['source'])) if lead.get('source') else ''}</div>
      <h2><a href="post/{lead['id']}.html">{esc(lead['title'])}</a></h2>
      {('<figure><a href="post/%s.html"><img src="%s" alt="%s" width="900" height="600" fetchpriority="high"></a></figure>' % (lead['id'], img, esc(lead['title']))) if img else ''}
      <div class="deck">{paragraphs(shorten(lead.get('text') or lead.get('comment') or '', 320))}</div>
      <div class="byline"><span>بقلم: {NAME}</span><span>{ar_date(lead['date'])}</span>{('<span>%s تفاعلًا · %s تعليقًا</span>' % (ar(lead['reactions']), ar(lead['comments']))) if lead.get('reactions') else ''}</div>
    </div>"""

    rail_html = "".join('<a class="it" href="post/%s.html"><b>%s</b><span>%s · %s</span></a>' % (p["id"], esc(p["title"]), p["cat"], ar_date(p["date"], with_day=False)) for p in rail)
    cards_html = "".join(card(p, prefix) for p in cards)
    most_html = "".join('<a href="post/%s.html"><b>%s</b><h4>%s</h4><span>%s تفاعلًا</span></a>' % (p["id"], ar(i + 1), esc(shorten(p["title"], 70)), ar(p["reactions"]))
                        for i, p in enumerate(most))
    briefs_html = "".join('<div class="b"><b>%s</b><i>%s</i></div>' % (p["cat"], esc(shorten(p.get("text") or p["title"], 150))) for p in briefs)

    body = f"""  <div class="lead">
    {lead_html}
    <div class="vr"></div>
    <div class="rail">
      <h3>أهم ما نُشر</h3>
      {rail_html}
      <div class="quote"><p>«حين تكون القرية نقطة البداية.. يصبح المستقبل مشروعًا يستحق أن نعمل من أجله.»</p><cite>من منشورات صاحب الصفحة</cite></div>
    </div>
  </div>

  <div class="sec"><h2>آخر الأخبار</h2><span>مباشر من الصفحة</span><a class="more" href="news.html">كل الأخبار ←</a></div>
  <div class="cards">{cards_html}</div>

  <div class="sec"><h2>الأكثر تفاعلًا</h2><span>حسب التفاعل على فيسبوك</span></div>
  <div class="most">{most_html}</div>

  <div class="sec"><h2>في سطور</h2><span>مختصرات</span></div>
  <div class="briefs">{briefs_html}</div>

  <div class="sec"><h2>أرشيف الشهور</h2><a class="more" href="archive.html">كل الأرشيف ←</a></div>
  <div class="months">{mlist}</div>
"""
    jsonld = [{"@context": "https://schema.org", "@type": "WebSite", "name": NAME, "url": SITE,
               "inLanguage": "ar", "description": DESC,
               "potentialAction": {"@type": "SearchAction", "target": SITE + "search.html?q={search_term_string}",
                                   "query-input": "required name=search_term_string"},
               "publisher": {"@id": SITE + "#org"}},
              {"@context": "https://schema.org", "@type": "NewsMediaOrganization", "@id": SITE + "#org",
               "name": NAME, "url": SITE, "sameAs": [PAGE_URL],
               "logo": {"@type": "ImageObject", "url": SITE + "img/icon-192.png", "width": 192, "height": 192}},
              {"@context": "https://schema.org", "@type": "ItemList", "name": "أحدث المنشورات",
               "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": "%spost/%s.html" % (SITE, p["id"])}
                                   for i, p in enumerate(posts[:10])]}]
    html_out = head(NAME, DESC, prefix, SITE, og_image=lead["images"][0] if lead["images"] else "img/logo.jpg", jsonld=jsonld, extra='<meta name="robots" content="max-image-preview:large">')
    html_out += header(prefix, "home") + body + footer(prefix, posts[0]["date"])
    return html_out


def build_news(posts, st):
    prefix = ""
    items = "".join(item(p, prefix, more=(i >= 10)) for i, p in enumerate(posts))
    body = f"""  <div class="page-head"><h1>كل الأخبار</h1><p>{ar(len(posts))} منشورًا · الأحدث أولًا</p></div>
  <div class="list">{items}</div>
  <div class="more-wrap"><button class="btn ghost" id="more-btn" type="button">المزيد من الأخبار</button></div>
"""
    jl = {"@context": "https://schema.org", "@type": "CollectionPage", "name": "كل الأخبار | " + NAME,
          "url": SITE + "news.html", "inLanguage": "ar", "isPartOf": {"@type": "WebSite", "name": NAME, "url": SITE},
          "mainEntity": {"@type": "ItemList", "numberOfItems": len(posts),
                         "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": "%spost/%s.html" % (SITE, p["id"])}
                                             for i, p in enumerate(posts[:20])]}}
    return head("كل الأخبار | " + NAME, "كل ما نُشر على موقع %s مرتبًا من الأحدث — %s منشورًا." % (NAME, ar(len(posts))), prefix, SITE + "news.html", jsonld=jl) \
        + header(prefix, "news") + body + footer(prefix, posts[0]["date"])


DESC_FIX = {}


def build_post(p, posts, st):
    prefix = "../"
    url = "%spost/%s.html" % (SITE, p["id"])
    imgs = "".join('<img src="%s%s" alt="%s" loading="lazy" width="900" height="600">' % (prefix, i, esc(p["title"])) for i in p["images"])
    vid = ""
    if p.get("video") and p.get("video_url") and "facebook.com" in p["video_url"]:
        thumb = p["images"][0] if p["images"] else ""
        vid = f"""<div class="video-facade" data-src="{esc(p['video_url'])}" role="button" tabindex="0" aria-label="تشغيل الفيديو">
          {('<img src="%s%s" alt="" loading="lazy">' % (prefix, thumb)) if thumb else ''}
          <span class="play">▶</span><span class="lbl">فيديو · اضغط للتشغيل</span>
        </div>"""
    comment = ('<div class="deck" style="border-inline-start:3px solid var(--red);padding-inline-start:12px;margin:0 0 14px">%s</div>' % paragraphs(p["comment"])) if p.get("comment") else ""
    src = ('<span class="src">مشاركة من: %s</span>' % esc(p["source"])) if p.get("source") else ""
    ai = '<span class="tagline">محتوى ذكاء اصطناعي (كما وسمته الصفحة)</span>' if p.get("ai") else ""
    share_txt = esc(p["title"])
    share = f"""<div class="share">
      <span class="lbl">شارك الخبر:</span>
      <button class="sbtn wa" type="button" data-share="wa" data-url="{url}" data-text="{share_txt}">واتساب</button>
      <button class="sbtn" type="button" data-copy="{url}">نسخ الرابط</button>
      <button class="sbtn" type="button" data-share="native" data-url="{url}">مشاركة…</button>
      <a class="sbtn" href="{PAGE_URL}" target="_blank" rel="noopener">المنشور على فيسبوك</a>
    </div>"""
    rel = [x for x in posts if x["id"] != p["id"] and x["cat"] == p["cat"]][:3] or [x for x in posts if x["id"] != p["id"]][:3]
    rel_html = "".join('<li><a href="%s.html">%s</a> <span>· %s</span></li>' % (r["id"], esc(r["title"]), ar_date(r["date"], with_day=False)) for r in rel)
    ptitle = p["title"] or ar_date(p["date"])
    desc = DESC_FIX.get(p["id"]) or strip_bold(shorten(p.get("text") or p.get("title") or ptitle, 155))
    _logo = {"@type": "ImageObject", "url": SITE + "img/icon-192.png", "width": 192, "height": 192}
    jsonld = {"@context": "https://schema.org", "@type": "NewsArticle", "headline": ptitle,
              "url": url, "mainEntityOfPage": {"@type": "WebPage", "@id": url},
              "datePublished": p["date"], "dateModified": p["date"], "inLanguage": "ar",
              "description": strip_bold(desc), "articleSection": p["cat"], "isAccessibleForFree": True,
              "image": [SITE + i for i in p["images"][:3]] or [SITE + "img/logo.jpg"],
              "author": {"@type": "Person", "name": NAME, "url": PAGE_URL},
              "publisher": {"@type": "NewsMediaOrganization", "name": NAME, "url": SITE, "logo": _logo},
              "isPartOf": {"@type": "WebSite", "name": NAME, "url": SITE}}
    breadcrumb = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": NAME, "item": SITE},
        {"@type": "ListItem", "position": 2, "name": p["cat"], "item": "%ssection/%s.html" % (SITE, SLUG.get(p["cat"], "news"))},
        {"@type": "ListItem", "position": 3, "name": ptitle}]}
    og_extra = ('<meta property="article:published_time" content="%s">\n<meta property="article:section" content="%s">\n'
                '<meta property="article:author" content="%s">\n<meta name="robots" content="max-image-preview:large">') % (p["date"], esc(p["cat"]), esc(NAME))
    _paras = paragraphs(p['text'])
    _first = _paras.split("\n")[0] if _paras else ""
    if _first and p['title'] and _first.replace("<p>", "").replace("</p>", "").strip().startswith(p['title'].rstrip("…")[:40]):
        _paras = "\n".join(_paras.split("\n")[1:])
    body = f"""  <article class="post-full">
    <div class="kicker">{p['cat']}{' · فيديو' if p.get('video') else ''}</div>
    <h1>{esc(p['title'])}</h1>
    <div class="meta"><span>{dateline(p, with_time=True)}</span>{src}<span>{ai}</span>{('<span>%s تفاعلًا · %s تعليقًا على فيسبوك</span>' % (ar(p['reactions']), ar(p['comments']))) if p.get('reactions') else ''}</div>
    {comment}
    <div class="body">{_paras}</div>
    {vid}
    <div class="post-imgs">{imgs}</div>
    {share}
  </article>
  <div class="related wrap" style="max-width:820px;padding:0">
    <h2>اقرأ كذلك</h2>
    <ul>{rel_html}</ul>
  </div>
"""
    _pt = shorten(ptitle, 60)
    _same = sorted([x for x in posts if shorten(x["title"], 60) == _pt], key=lambda x: (x["date"], x["id"]))
    if len(_same) > 1:
        _i = _same.index(p)
        _pt = "%s · %s%s" % (_pt, ar_date(p["date"], with_day=False), (" (%s)" % ar(_i + 1)) if _i else "")
    return head(_pt + " | " + NAME, desc, prefix, url,
                og_image=p["images"][0] if p["images"] else "img/logo.jpg", jsonld=[jsonld, breadcrumb], kind="article", extra=og_extra) \
        + header(prefix) + body + footer(prefix, posts[0]["date"])


def build_section(cat, slug, posts, st):
    prefix = "../"
    sel = [p for p in posts if p["cat"] == cat or (cat == "فيديو" and p.get("video"))]
    items = "".join(item(p, prefix, more=(i >= 8)) for i, p in enumerate(sel))
    body = f"""  <div class="page-head"><h1>{cat}</h1><p>{ar(len(sel))} منشورًا</p></div>
  <div class="list">{items or '<p class="hint">لسه مفيش منشورات في القسم ده.</p>'}</div>
  <div class="more-wrap"><button class="btn ghost" id="more-btn" type="button">المزيد</button></div>
"""
    jl = {"@context": "https://schema.org", "@type": "CollectionPage", "name": cat + " | " + NAME,
          "url": "%ssection/%s.html" % (SITE, slug), "inLanguage": "ar",
          "isPartOf": {"@type": "WebSite", "name": NAME, "url": SITE},
          "mainEntity": {"@type": "ItemList", "numberOfItems": len(sel),
                         "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": "%spost/%s.html" % (SITE, p["id"])}
                                             for i, p in enumerate(sel[:20])]}}
    return head("%s | %s" % (cat, NAME), "قسم %s في موقع %s — %s منشورًا عن برطباط ومغاغة والمنيا." % (cat, NAME, ar(len(sel))), prefix,
                "%ssection/%s.html" % (SITE, slug), jsonld=jl) + header(prefix, "home") + body + footer(prefix, posts[0]["date"])


def build_archive(posts, st):
    prefix = ""
    groups = {}
    for p in posts:
        groups.setdefault(p["date"][:7], []).append(p)
    out = []
    for k in sorted(groups, reverse=True):
        rows = "".join('<li><time>%s</time><a href="post/%s.html">%s</a></li>' % (ar_date(p["date"], with_day=False), p["id"], esc(p["title"]))
                       for p in groups[k])
        out.append(f"""<section class="arc-month" id="m-{k}"><h2>{MONTHS[int(k[5:7]) - 1]} {ar(k[:4])} <small>{ar(len(groups[k]))} منشورًا</small></h2><ul>{rows}</ul></section>""")
    body = f"""  <div class="page-head"><h1>الأرشيف</h1><p>{ar(len(posts))} منشورًا في {ar(len(groups))} شهرًا</p></div>
  {''.join(out)}
"""
    return head("الأرشيف | " + NAME, "أرشيف منشورات موقع %s حسب الشهر." % NAME, prefix, SITE + "archive.html") \
        + header(prefix, "archive") + body + footer(prefix, posts[0]["date"])


def build_search(posts, st):
    prefix = ""
    body = """  <div class="page-head"><h1>بحث</h1><p>ابحث في كل المنشورات</p></div>
  <form class="searchbox" id="search-form" role="search">
    <input id="q" type="search" name="q" placeholder="اكتب كلمة… مثال: مدرسة، بطولة، كتاب" autocomplete="off" aria-label="كلمة البحث">
    <button class="btn" type="submit">ابحث</button>
  </form>
  <p class="hint" id="hint">اكتب كلمتين على الأقل للبحث في كل المنشورات.</p>
  <div class="res" id="res"></div>
"""
    return head("بحث | " + NAME, "ابحث في كل منشورات موقع %s." % NAME, prefix, SITE + "search.html",
                extra='<meta name="robots" content="noindex,follow">') \
        + header(prefix, "search") + body + footer(prefix, posts[0]["date"])


def build_about(posts, st):
    prefix = ""
    body = f"""  <div class="prose">
    <h1>عن الموقع</h1>
    <p><b>{NAME}</b> موقع إخباري يصدر من قرية برطباط، مركز مغاغة، محافظة المنيا. الموقع ينشر كل ما ينشره صاحب الصفحة على فيسبوك: أخبار القرية والمناسبات والرياضة والتعليم والثقافة والفيديو.</p>
    <h2>مين صاحب الصفحة؟</h2>
    <p>طارق الجندي، عضو الرقابة الداخلية بالبنك الزراعي المصري، ومدير وحدة بالرقابة الداخلية بالبنك الزراعي بالدقي. من أبناء قرية برطباط، ومهتم بالتنمية الريفية وحوكمة العمل المحلي.</p>
    <h2>إزاي الموقع بيتحدّث؟</h2>
    <p>الموقع مرتبط بالصفحة العامة على فيسبوك. أي منشور جديد يظهر هنا تلقائيًا بعد نحو نصف ساعة من نشره، بالنص والصور كما نُشر. والمنشورات التي تُنشر من لوحة التحكم مباشرة تظهر فورًا.</p>
    <h2>المنشورات المشتركة</h2>
    <p>بعض المنشورات مشاركات من صفحات أخرى مثل «برطباط نيوز» و«المنيا مباشر 24»، ويُذكر مصدرها مع الخبر. والمنشورات التي وسمتها الصفحة بأنها محتوى ذكاء اصطناعي يُشار إليها بوسم واضح.</p>
    <h2>على الموبايل</h2>
    <p>الموقع يشتغل كتطبيق: من متصفح الهاتف اختر «إضافة إلى الشاشة الرئيسية»، وبعد أول زيارة تقدر تقرأ آخر الأخبار حتى لو النت ضعيف أو مقطوع.</p>
    <p><a class="btn ghost" href="{PAGE_URL}" target="_blank" rel="noopener">الصفحة على فيسبوك</a></p>
  </div>
"""
    return head("عن الموقع | " + NAME, "عن موقع %s: أخبار برطباط ومغاغة والمنيا من صفحة طارق الجندي." % NAME, prefix, SITE + "about.html") \
        + header(prefix, "about") + body + footer(prefix, posts[0]["date"])


def build_contact(posts, st):
    prefix = ""
    body = """  <div class="page-head"><h1>أرسل خبرًا أو تصحيحًا</h1><p>رسالتك توصل لإدارة الموقع</p></div>
  <div class="prose" style="padding-top:8px">
    <p>لو عندك خبر من القرية، أو صورة، أو تصحيح لخبر منشور، اكتبه هنا. اكتب رقم تليفونك لو تحب نتواصل معاك.</p>
  </div>
  <form class="form" id="tip-form" method="POST" action="https://formsubmit.co/ajax/mohamedhanymo082@gmail.com">
    <input type="hidden" name="_subject" value="خبر جديد من موقع طارق الجندي">
    <input type="hidden" name="_template" value="table">
    <input type="text" name="_honey" style="display:none">
    <div class="row">
      <label>اسمك (اختياري)<input name="الاسم" maxlength="80" autocomplete="name"></label>
      <label>تليفونك (اختياري)<input name="التليفون" maxlength="20" inputmode="tel" autocomplete="tel"></label>
    </div>
    <label>الخبر أو التصحيح<textarea name="الرسالة" required maxlength="4000" placeholder="اكتب التفاصيل: إيه اللي حصل، فين، وامتى…"></textarea></label>
    <div><button class="btn" type="submit">إرسال</button></div>
    <p class="msg" id="tip-msg" role="status"></p>
    <p class="hint">أو ابعتلنا على واتساب: <a href="https://wa.me/201113316608?text=%D8%AE%D8%A8%D8%B1%20%D9%85%D9%86%20%D9%85%D9%88%D9%82%D8%B9%20%D8%B7%D8%A7%D8%B1%D9%82%20%D8%A7%D9%84%D8%AC%D9%86%D8%AF%D9%8A" target="_blank" rel="noopener">اضغط هنا</a></p>
  </form>
  <script>
  document.getElementById('tip-form').addEventListener('submit',function(e){
    e.preventDefault();
    var f=e.target, m=document.getElementById('tip-msg');
    m.className='msg';m.textContent='جاري الإرسال…';
    fetch(f.action,{method:'POST',body:new FormData(f),headers:{'Accept':'application/json'}})
      .then(function(r){return r.json()})
      .then(function(d){ if(d.success==='true'||d.success===true){f.reset();m.className='msg ok';m.textContent='وصلت رسالتك. شكرًا!';} else {throw new Error('x')} })
      .catch(function(){m.className='msg bad';m.textContent='معلش، الرسالة ما اتبعتتش. جرب تاني أو ابعت على واتساب.';});
  });
  </script>
"""
    return head("أرسل خبرًا | " + NAME, "أرسل خبرًا أو تصحيحًا لإدارة موقع %s." % NAME, prefix, SITE + "contact.html") \
        + header(prefix, "contact") + body + footer(prefix, posts[0]["date"])


def build_404(posts, st):
    prefix = ""
    body = """  <div class="prose"><h1>الصفحة مش موجودة</h1>
    <p>يمكن الرابط قديم أو الخبر اتحذف. جرّب من الرئيسية أو من البحث.</p>
    <p><a class="btn" href="index.html">الرئيسية</a> <a class="btn ghost" href="search.html">بحث</a></p></div>
"""
    return head("الصفحة مش موجودة | " + NAME, "الصفحة غير موجودة.", prefix, SITE + "404.html",
                extra='<meta name="robots" content="noindex,follow">') \
        + header(prefix) + body + footer(prefix, posts[0]["date"] if posts else None)


def build_sitemap(posts):
    newest = max((p["date"][:10] for p in posts), default="2026-12-11")
    rows = ["<url><loc>%s</loc><lastmod>%s</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>" % (SITE, newest)]
    for f in ("news.html", "archive.html"):
        rows.append("<url><loc>%s%s</loc><lastmod>%s</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>" % (SITE, f, newest))
    for c, s in CATS:
        rows.append("<url><loc>%ssection/%s.html</loc><lastmod>%s</lastmod><changefreq>daily</changefreq><priority>0.6</priority></url>" % (SITE, s, newest))
    for f in ("about.html", "contact.html"):
        rows.append("<url><loc>%s%s</loc><changefreq>monthly</changefreq><priority>0.4</priority></url>" % (SITE, f))
    for p in sorted(posts, key=lambda x: x["date"], reverse=True):
        rows.append("<url><loc>%spost/%s.html</loc><lastmod>%s</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>" % (SITE, p["id"], p["date"][:10]))
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n%s\n</urlset>\n' % "\n".join(rows)


def build_feed(posts):
    items = []
    for p in posts[:25]:
        link = "%spost/%s.html" % (SITE, p["id"])
        d = datetime.datetime.fromisoformat(p["date"])
        items.append("""<item><title>%s</title><link>%s</link><guid>%s</guid><pubDate>%s</pubDate><category>%s</category><description>%s</description></item>""" % (
            esc(p["title"]), link, link, d.strftime("%a, %d %b %Y %H:%M:%S +0200"), esc(p["cat"]),
            esc(strip_bold(shorten(p.get("text") or p["title"], 300)))))
    return """<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>%s</title><link>%s</link><description>%s</description><language>ar</language>
%s
</channel></rss>
""" % (NAME, SITE, DESC, "\n".join(items))


def build_search_index(posts):
    out = []
    for p in posts:
        out.append({"i": p["id"], "t": p["title"], "c": p["cat"], "d": ar_date(p["date"], with_day=False),
                    "x": shorten((p.get("text") or "") + " " + (p.get("comment") or ""), 600),
                    "u": "post/%s.html" % p["id"]})
    return json.dumps(out, ensure_ascii=False)


def build_manifest():
    return json.dumps({
        "name": NAME, "short_name": "طارق الجندي",
        "description": DESC, "lang": "ar", "dir": "rtl", "start_url": "./index.html", "scope": "./",
        "display": "standalone", "background_color": "#f3ecdc", "theme_color": "#8c1c13",
        "icons": [{"src": "img/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
                  {"src": "img/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"}],
        "shortcuts": [{"name": "الأخبار", "url": "./news.html"}, {"name": "بحث", "url": "./search.html"}]
    }, ensure_ascii=False, indent=1)


def build_sw(posts):
    imgs = [p["images"][0] for p in posts[:12] if p["images"]]
    shell = ["index.html", "news.html", "archive.html", "search.html", "about.html", "contact.html",
             "style.css", "app.js", "manifest.webmanifest", "img/logo.jpg", "img/icon-192.png",
             "fonts/Amiri-Regular.ttf", "fonts/Amiri-Bold.ttf", "data/search.json"]
    import hashlib as _hl
    _h = _hl.sha1()
    for _f in shell + ["ai.js", "admin.js", "admin.html"]:
        try:
            _h.update(open(os.path.join(ROOT, _f), "rb").read())
        except Exception:
            pass
    _ver = _h.hexdigest()[:8]
    return """/* خدمة العمل دون اتصال — موقع طارق الجندي */
const CACHE = 'tg-%s';
const SHELL = %s;
const IMGS = %s;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.destination === 'image') {
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { c.put(req, res.clone()); return res; }).catch(() => hit))));
    return;
  }
  e.respondWith(fetch(req).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
    return res;
  }).catch(() => caches.match(req).then(hit => hit || caches.match('index.html'))));
});
""" % (_ver, json.dumps(shell), json.dumps(imgs))


def write_kb(posts):
    lines = ["== عن الموقع ==",
             "- «طارق الجندي» موقع إخباري بيجمع كل اللي ينشره طارق الجندي على فيسبوك عن قرية برطباط ومركز مغاغة ومحافظة المنيا.",
             "- الموقع بيحدّث نفسه تلقائيًا بعد حوالي نص ساعة من كل منشور على البروفايل.",
             "- للتصحيح أو إرسال خبر: صفحة تواصل في الموقع، أو واتساب الإدارة.",
             "",
             "== قواعد ==",
             "- المنشورات تحت منقولة من بروفايله على فيسبوك زي ما هي، وممكن تكون مشاركات من صفحات تانية.",
             "- مفيش تأليف: أي معلومة مش في المنشورات متتقالش كأنها حقيقة.",
             "",
             "== منشورات الصفحة (الأحدث أولًا) =="]
    for p in posts[:120]:
        d = str(p.get("date") or "")[:10]
        t = (p.get("title") or "").strip()
        body = re.sub(r"\s+", " ", (p.get("text") or "")).strip()[:260]
        lines.append("- [%s] %s | %s | %s" % (p.get("cat", ""), d, t, body))
    open(os.path.join(ROOT, "data", "kb.txt"), "w", encoding="utf-8").write("\n".join(lines))


def main():
    posts, st = load()
    _seen = set()
    for _p in posts:
        _d = shorten(_p.get("text") or _p.get("title"), 155)
        if _d in _seen:
            DESC_FIX[_p["id"]] = shorten("%s — %s" % (_d, ar_date(_p["date"])), 155)
        _seen.add(_d)
    write_kb(posts)
    os.makedirs(os.path.join(ROOT, "post"), exist_ok=True)
    os.makedirs(os.path.join(ROOT, "section"), exist_ok=True)

    def w(path, content):
        with open(os.path.join(ROOT, path), "w", encoding="utf-8") as f:
            f.write(content)

    w("index.html", build_index(posts, st))
    w("news.html", build_news(posts, st))
    for pid in st.get("deleted_ids", []):
        if isinstance(pid, str) and re.fullmatch(r"(?:[0-9a-f]{12}|site-[0-9a-z]{1,30})", pid):
            path = os.path.join(ROOT, "post", pid + ".html")
            if os.path.isfile(path):
                os.remove(path)
    for p in posts:
        w("post/%s.html" % p["id"], build_post(p, posts, st))
    for c, s in CATS:
        w("section/%s.html" % s, build_section(c, s, posts, st))
    w("archive.html", build_archive(posts, st))
    w("search.html", build_search(posts, st))
    w("about.html", build_about(posts, st))
    w("contact.html", build_contact(posts, st))
    w("404.html", build_404(posts, st))
    w("sitemap.xml", build_sitemap(posts))
    w("feed.xml", build_feed(posts))
    w("robots.txt", "User-agent: *\nAllow: /\nDisallow: /admin.html\nSitemap: %ssitemap.xml\n" % SITE)
    w("manifest.webmanifest", build_manifest())
    w("sw.js", build_sw(posts))
    w("data/search.json", build_search_index(posts))
    w(".nojekyll", "")
    print("built: %d posts, %d pages" % (len(posts), 9 + len(posts) + len(CATS)))


if __name__ == "__main__":
    main()

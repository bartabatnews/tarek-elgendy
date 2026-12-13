#!/usr/bin/env python3
"""Merge posts published from the Firebase admin panel into data/posts.json.

Reads the public Firestore collections (tarek_posts, tarek_deleted), applies them
over the repo copy, writes any base64 images to img/, and reports whether
anything changed so the workflow can skip an empty commit.
"""
import base64
import io
import hashlib
import json
import re
import os
import sys
import urllib.request
from datetime import datetime
from urllib.parse import quote, urlsplit
from zoneinfo import ZoneInfo

from PIL import Image

PROJECT = "bartabat-news"
KEY = "AIzaSyCJKlMZhQ1s4V5TyvN74zwV91LeXQIDESc"
BASE = "https://firestore.googleapis.com/v1/projects/%s/databases/(default)/documents/" % PROJECT
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def fetch_docs(coll):
    out = []
    url = "%s%s?key=%s&pageSize=300" % (BASE, coll, KEY)
    while url:
        with urllib.request.urlopen(url, timeout=30) as r:
            data = json.load(r)
        for d in data.get("documents", []) or []:
            out.append((d["name"].rsplit("/", 1)[-1], d.get("fields", {}), d["updateTime"]))
        url = data.get("nextPageToken") and ("%s%s?key=%s&pageSize=300&pageToken=%s" % (BASE, coll, KEY, quote(data["nextPageToken"], safe="")))
    return out


def plain(field):
    """Turn a Firestore REST value into a plain Python value."""
    if "stringValue" in field:
        return field["stringValue"]
    if "booleanValue" in field:
        return field["booleanValue"]
    if "integerValue" in field:
        return int(field["integerValue"])
    if "doubleValue" in field:
        return float(field["doubleValue"])
    if "nullValue" in field:
        return None
    if "timestampValue" in field:
        return field["timestampValue"]
    if "arrayValue" in field:
        return [plain(v) for v in (field["arrayValue"].get("values") or [])]
    if "mapValue" in field:
        return {k: plain(v) for k, v in (field["mapValue"].get("fields") or {}).items()}
    return None


def doc_to_dict(fields):
    return {k: plain(v) for k, v in fields.items()}


ID = re.compile(r"(?:[0-9a-f]{12}|site-[0-9a-z]{1,30})", re.ASCII)
CATS = {"أخبار", "تعليم", "رياضة", "مناسبات", "ثقافة", "دين", "فيديو"}
FIELDS = {"title", "text", "cat", "video_url", "photos"}


def checked_post(pid, doc, updated):
    if not ID.fullmatch(pid) or set(doc) != FIELDS:
        raise ValueError("unexpected ID or fields")
    title, text, cat, url, photos = (doc[k] for k in ("title", "text", "cat", "video_url", "photos"))
    if not all(isinstance(v, str) for v in (title, text, cat, url)) or not title.strip() or len(title) > 140 or len(text) > 12000 or cat not in CATS or len(url) > 1024:
        raise ValueError("invalid post fields")
    if url:
        u = urlsplit(url)
        if u.scheme != "https" or u.netloc not in {"facebook.com", "www.facebook.com", "m.facebook.com"} or not u.path.startswith("/") or any(ord(c) < 33 or c.isspace() for c in url):
            raise ValueError("invalid video URL")
    if not isinstance(photos, list) or len(photos) > 3:
        raise ValueError("invalid photo list")
    decoded = []
    prefix = "data:image/jpeg;base64,"
    for photo in photos:
        if not isinstance(photo, str) or len(photo) > 280000 or not photo.startswith(prefix):
            raise ValueError("invalid photo data")
        raw = base64.b64decode(photo[len(prefix):], validate=True)
        with Image.open(io.BytesIO(raw), formats=["JPEG"]) as im:
            if not (1 <= im.width <= 1000 and 1 <= im.height <= 1000):
                raise ValueError("invalid photo dimensions")
            buf = io.BytesIO()
            im.convert("RGB").save(buf, format="JPEG", quality=78)
            decoded.append(buf.getvalue())
    when = datetime.fromisoformat(re.sub(r"(\.\d{6})\d+", r"\1", updated).replace("Z", "+00:00")).astimezone(ZoneInfo("Africa/Cairo")).strftime("%Y-%m-%dT%H:%M:%S")
    return {"title":title, "text":text, "cat":cat, "video":bool(url), "video_url":url}, decoded, when


def main():
    from pathlib import Path
    data = Path(ROOT, "data")
    paths = {k:data/(k+".json") for k in ("posts", "settings", "firestore_applied")}
    posts = json.loads(paths["posts"].read_text())
    settings = json.loads(paths["settings"].read_text())
    applied = json.loads(paths["firestore_applied"].read_text()) if paths["firestore_applied"].exists() else {}
    # Finish remote reads before applying anything.
    deletes = fetch_docs("tarek_deleted")
    incoming = fetch_docs("tarek_posts")
    by_id = {p["id"]: p for p in posts}
    blocked = set(settings.get("deleted_ids", []))
    pending = {}
    for pid, fields, version in deletes:
        if not ID.fullmatch(pid) or doc_to_dict(fields) != {"removed": True}:
            continue
        if applied.get("delete:"+pid) == version:
            continue
        if pid in by_id:
            del by_id[pid]
            blocked.add(pid)
        applied["delete:"+pid] = version
    for pid, fields, version in incoming:
        if pid in blocked or applied.get("post:"+pid) == version:
            continue
        try:
            patch, photos, when = checked_post(pid, doc_to_dict(fields), version)
        except (ValueError, OSError, OverflowError, Image.DecompressionBombError):
            print("Ignored an editor record that failed validation")
            continue
        old = by_id.get(pid)
        if not old and not pid.startswith("site-"):
            continue
        target = dict(old or dict(id=pid, date=when, origin="site", ai=False, source=None, comment="", duration=None, live=False, reactions=0, comments=0, pinned=False, images=[]))
        target.update(patch)
        target["images"] = list(target["images"])
        photos = [raw for raw in dict.fromkeys(photos) if "img/editor-" + pid + "-" + hashlib.sha256(raw).hexdigest()[:24] + ".jpg" not in target["images"]]
        if photos and len(target["images"]) + len(photos) > 3:
            print("Ignored a record with more than three photos")
            continue
        for raw in photos:
            rel = "img/editor-" + pid + "-" + hashlib.sha256(raw).hexdigest()[:24] + ".jpg"
            if rel not in target["images"]:
                target["images"].append(rel)
                pending[rel] = raw
        by_id[pid] = target
        applied["post:"+pid] = version
    if blocked != set(settings.get("deleted_ids", [])):
        settings["deleted_ids"] = sorted(blocked)
    updated_posts = list(by_id.values())
    if updated_posts != posts:
        updated_posts.sort(key=lambda p: p["date"], reverse=True)
    changed = False
    for k, value in (("posts", updated_posts), ("settings", settings), ("firestore_applied", applied)):
        path = paths[k]
        if path.exists() and json.loads(path.read_text()) == value:
            continue
        if not path.exists() and not value:
            continue
        path.write_text(json.dumps(value, ensure_ascii=False, indent=1), encoding="utf-8")
        changed = True
    for rel, raw in pending.items():
        path = Path(ROOT, rel)
        if path.exists() and path.read_bytes() == raw:
            continue
        path.write_bytes(raw)
        changed = True
    return 0 if changed else 3


if __name__ == "__main__":
    sys.exit(main())

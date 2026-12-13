#!/usr/bin/env python3
"""Merge posts published from the Firebase admin panel into data/posts.json.

Reads the public Firestore collections (tarek_posts, tarek_deleted), applies them
over the repo copy, writes any base64 images to img/, and reports whether
anything changed so the workflow can skip an empty commit.
"""
import base64
import json
import os
import sys
import urllib.request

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
            out.append((d["name"].rsplit("/", 1)[-1], d.get("fields", {})))
        url = data.get("nextPageToken") and ("%s%s?key=%s&pageSize=300&pageToken=%s" % (BASE, coll, KEY, data["nextPageToken"]))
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


def main():
    posts_path = os.path.join(ROOT, "data", "posts.json")
    settings_path = os.path.join(ROOT, "data", "settings.json")
    posts = json.load(open(posts_path, encoding="utf-8"))
    settings = json.load(open(settings_path, encoding="utf-8"))
    before = json.dumps(posts, sort_keys=True, ensure_ascii=False)
    before_settings = json.dumps(settings, sort_keys=True, ensure_ascii=False)

    overlay = {}
    for doc_id, fields in fetch_docs("tarek_posts"):
        overlay[doc_id] = doc_to_dict(fields)
    dead = [doc_id for doc_id, _ in fetch_docs("tarek_deleted")]

    by_id = {p["id"]: p for p in posts}
    for pid, doc in overlay.items():
        images = doc.pop("img_b64", None) or []
        doc.pop("by", None)
        doc.pop("site", None)
        doc["id"] = pid
        written = []
        for item in images:
            data = (item or {}).get("data") or ""
            if not data.startswith("data:"):
                continue
            n = item.get("n") or (len(written) + 1)
            raw = base64.b64decode(data.split(",", 1)[1])
            rel = "img/%s-%s.jpg" % (pid, n)
            path = os.path.join(ROOT, rel)
            if (not os.path.exists(path)) or open(path, "rb").read() != raw:
                os.makedirs(os.path.dirname(path), exist_ok=True)
                with open(path, "wb") as fh:
                    fh.write(raw)
            written.append(rel)
        if written:
            doc["images"] = written
        doc.setdefault("images", (by_id.get(pid) or {}).get("images", []))
        by_id[pid] = doc

    for pid in dead:
        by_id.pop(pid, None)
    if dead:
        ids = list(settings.get("deleted_ids") or [])
        for pid in dead:
            if pid not in ids:
                ids.append(pid)
        settings["deleted_ids"] = ids

    posts = sorted(by_id.values(), key=lambda p: str(p.get("date") or ""), reverse=True)

    changed = json.dumps(posts, sort_keys=True, ensure_ascii=False) != before
    changed_settings = json.dumps(settings, sort_keys=True, ensure_ascii=False) != before_settings
    if changed:
        json.dump(posts, open(posts_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if changed_settings:
        json.dump(settings, open(settings_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("overlay=%d deleted=%d changed=%s settings_changed=%s" % (len(overlay), len(dead), changed, changed_settings))
    return 0 if (changed or changed_settings) else 3


if __name__ == "__main__":
    sys.exit(main())

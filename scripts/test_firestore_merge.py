import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import firestore_merge as m

STAMP = '2026-12-13T17:00:00Z'
POST = dict(title='Test', text='Local', cat='أخبار', video_url='', photos=[])


def encoded(post):
    return {k: {'stringValue': v} if isinstance(v, str) else {'arrayValue': {}} for k, v in post.items()}


class MergeTests(unittest.TestCase):
    def test_accept_editor_fields_and_reject_extra(self):
        fields, photos, date = m.checked_post('site-localtest', POST, STAMP)
        self.assertEqual(fields['text'], 'Local')
        self.assertEqual(photos, [])
        self.assertEqual(date, '2026-12-13T19:00:00')
        for field in ('id', 'date', 'pinned', 'images', 'origin', 'reactions'):
            with self.subTest(field=field), self.assertRaises(ValueError):
                m.checked_post('site-localtest', {**POST, field: 'not an editorial field'}, STAMP)

    def test_rejected_record_has_no_side_effect_and_revision_is_applied_once(self):
        with tempfile.TemporaryDirectory() as tmp:
            data = Path(tmp, 'data'); data.mkdir()
            (data/'posts.json').write_text('[]'); (data/'settings.json').write_text('{}')
            rows = [('site-rejected', encoded({**POST, 'pinned': 'not allowed'}), STAMP), ('site-localtest', encoded(POST), STAMP)]
            with patch.object(m,'ROOT',tmp), patch.object(m,'fetch_docs',side_effect=lambda c: rows if c == 'tarek_posts' else []):
                self.assertEqual(m.main(), 0)
                posts = json.loads((data/'posts.json').read_text()); self.assertEqual(len(posts),1)
                self.assertEqual(posts[0]['id'],'site-localtest'); self.assertFalse(posts[0]['pinned'])
                posts[0]['title'] = 'Owner edit'; (data/'posts.json').write_text(json.dumps(posts))
                self.assertEqual(m.main(), 3)
                self.assertEqual(json.loads((data/'posts.json').read_text())[0]['title'],'Owner edit')


if __name__ == '__main__':
    unittest.main()

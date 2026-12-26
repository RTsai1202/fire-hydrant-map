"""同步遇到殘缺來源時，不可覆蓋現有的好檔案。全部使用虛構資料。"""
import contextlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

from test_sync_data import make_kml, sync_data

A, B = (source["label"] for source in sync_data.KML_SOURCES)


def kml(prefix, count):
    return make_kml([(f"{prefix}-{i}", "120.7,24.1,0", {"消防栓編號": f"{prefix}-{i}"})
                     for i in range(count)])


class SyncGuardTests(unittest.TestCase):
    def run_sync(self, first, second, existing=True):
        """回傳 (結束代碼, 原內容, 執行後內容)。"""
        with tempfile.TemporaryDirectory() as root:
            output = Path(root) / "hydrants.geojson"
            if existing is True:
                existing = json.dumps({"type": "FeatureCollection", "features": [
                    {"type": "Feature", "properties": {"_source": label},
                     "geometry": {"type": "Point", "coordinates": [120.7, 24.1]}}
                    for label in (A, B) for _ in range(10)
                ]})
            if existing:
                output.write_text(existing, encoding="utf-8")
            downloads = {A: first, B: second}
            code = 0
            with mock.patch.object(sync_data, "OUTPUT_PATH", str(output)), \
                 mock.patch.object(sync_data, "download_kml",
                                   lambda mid, label: downloads[label]), \
                 contextlib.redirect_stdout(io.StringIO()), \
                 contextlib.redirect_stderr(io.StringIO()):
                try:
                    sync_data.main()
                except SystemExit as error:
                    code = error.code
                except Exception:
                    code = "exception"
            after = output.read_text(encoding="utf-8") if output.exists() else None
            self.assertLessEqual(len(list(Path(root).iterdir())), 1)
            return code, existing or None, after

    def assert_kept(self, first, second):
        code, before, after = self.run_sync(first, second)
        self.assertNotEqual(code, 0)
        self.assertEqual(after, before)

    def test_one_failed_download_keeps_existing_file(self):
        self.assert_kept(kml("a", 10), None)

    def test_one_empty_source_keeps_existing_file(self):
        self.assert_kept(kml("a", 10), kml("b", 0))

    def test_login_page_and_blank_response_keep_existing_file(self):
        for body in (b"<!DOCTYPE html><html><head><meta></head></html>", b"",
                     b"<html><body>Sign in</body></html>"):
            with self.subTest(body=body):
                self.assert_kept(kml("a", 10), body)

    def test_sharp_drop_in_one_source_keeps_existing_file(self):
        self.assert_kept(kml("a", 10), kml("b", 7))

    def test_small_drop_is_written(self):
        code, _, after = self.run_sync(kml("a", 10), kml("b", 8))
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(after)["_count"], 18)

    def test_first_run_or_unreadable_old_file_is_written(self):
        for existing in (None, "{broken"):
            with self.subTest(existing=existing):
                code, _, after = self.run_sync(kml("a", 1), kml("b", 1), existing)
                self.assertEqual(code, 0)
                self.assertEqual(json.loads(after)["_count"], 2)


if __name__ == "__main__":
    unittest.main()

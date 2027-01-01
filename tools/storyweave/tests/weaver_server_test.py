"""Checks for weaver_server.py: reads work, the game project can never be written, only this computer.
Run: python3 tools/storyweave/tests/weaver_server_test.py"""
import http.client
import json
import sys
import tempfile
import threading
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import weaver_server as ws  # noqa: E402


class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = Path(tempfile.mkdtemp())
        rpg = cls.tmp / "RPGMaker"
        (rpg / "ContraryQuest" / "data").mkdir(parents=True)
        (rpg / "ContraryQuest" / "data" / "System.json").write_text('{"gameTitle":"T"}')
        (rpg / "dlc").mkdir()
        (cls.tmp / "secret.txt").write_text("outside")
        folders = {"project": rpg / "ContraryQuest", "rpgmaker": rpg, "story": cls.tmp / "story",
                   "copies": cls.tmp / "copies"}
        cls.folders = {k: v.resolve() for k, v in folders.items()}
        cls.httpd, cls.url = ws.serve(cls.folders, port=ws.free_port(), open_browser=False)
        cls.port = ws.Weaver.port
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()

    def req(self, method, path, body=None, headers=None, host=None):
        c = http.client.HTTPConnection("127.0.0.1", self.port)
        h = {"Host": host or f"127.0.0.1:{self.port}"}
        h.update(headers or {})
        c.request(method, path, body=body, headers=h)
        r = c.getresponse()
        return r.status, r.read()

    def test_config_lists_folders(self):
        s, b = self.req("GET", "/weaver/config")
        roots = json.loads(b)["roots"]
        self.assertEqual(s, 200)
        self.assertEqual(roots["project"], {"name": "ContraryQuest", "writable": False, "ok": True})
        self.assertTrue(roots["story"]["writable"])

    def test_reads_files_lists_and_stats(self):
        s, b = self.req("GET", "/fs/project/data/System.json")
        self.assertEqual((s, json.loads(b)["gameTitle"]), (200, "T"))
        s, b = self.req("GET", "/fs/project/data?list")
        self.assertEqual(json.loads(b), [{"name": "System.json", "kind": "file"}])
        s, b = self.req("GET", "/fs/rpgmaker/dlc?stat")
        self.assertEqual(json.loads(b)["kind"], "directory")
        self.assertIsNone(json.loads(self.req("GET", "/fs/project/nothing.json?stat")[1])["kind"])

    def test_serves_the_tool(self):
        self.assertEqual(self.req("GET", "/index.html")[0], 200)

    def test_never_leaves_a_folder(self):
        for p in ("/fs/project/../../secret.txt", "/fs/project/%2e%2e/%2e%2e/secret.txt", "/fs/nope/x"):
            self.assertEqual(self.req("GET", p)[0], 404, p)

    def test_project_is_read_only(self):
        h = {"X-Weaver": "1"}
        self.assertEqual(self.req("PUT", "/fs/project/data/System.json", b"{}", h)[0], 403)
        self.assertEqual(self.req("PUT", "/fs/rpgmaker/ContraryQuest/data/System.json", b"{}", h)[0], 403)
        self.assertEqual(self.req("DELETE", "/fs/project/data/System.json")[0], 405)
        self.assertEqual((self.folders["project"] / "data" / "System.json").read_text(), '{"gameTitle":"T"}')

    def test_copies_inside_the_project_are_refused(self):
        folders = dict(self.folders, copies=self.folders["project"])
        old = ws.Weaver.folders
        ws.Weaver.folders = folders
        try:
            self.assertEqual(self.req("PUT", "/fs/copies/data/System.json", b"{}", {"X-Weaver": "1"})[0], 403)
        finally:
            ws.Weaver.folders = old

    def test_story_writes_need_the_header_and_this_computer(self):
        self.assertEqual(self.req("PUT", "/fs/story/a.txt", b"x")[0], 403)
        self.assertEqual(self.req("PUT", "/fs/story/a.txt", b"x", {"X-Weaver": "1"}, host="evil.example:80")[0], 403)
        self.assertEqual(self.req("GET", "/weaver/config", host="evil.example")[0], 403)
        s, _ = self.req("PUT", "/fs/story/drafts/a.txt", "héllo".encode(), {"X-Weaver": "1"})
        self.assertEqual(s, 200)
        self.assertEqual((self.folders["story"] / "drafts" / "a.txt").read_text(encoding="utf-8"), "héllo")


if __name__ == "__main__":
    unittest.main(verbosity=1)

import io
import subprocess
import unittest
from unittest.mock import patch
from zipfile import ZipFile

import promote as p


class Release(unittest.TestCase):
    def setUp(self):
        self.writes = []
        self.latest = None
        self.files = {"index.html": b"index", "app.js": b"code", "release.json": b"digest"}

    def aws(self, service, operation, *args):
        if operation == "describe-stacks":
            return {"Stacks": [{"Outputs": [{"OutputKey": n, "OutputValue": n}
                                            for n in ("Store", "Bucket")]}]}
        if operation == "describe-key-value-store":
            return {"ETag": "before", "ItemCount": int(bool(self.latest))}
        if operation == "list-keys":
            return {"Items": [{"Key": "latest", "Value": self.latest}] if self.latest else []}
        self.assertEqual(operation, "put-key")
        self.assertEqual(args[-2:], ("--if-match", "before"))
        self.latest = args[args.index("--value") + 1]

    def run_release(self, version, bad_file=None):
        def fetch(url):
            path = url.removeprefix(p.ORIGIN + "/" + version + "/") or "index.html"
            return b"broken" if path == bad_file else self.files[path]
        with patch.object(p, "aws", self.aws), patch.object(p, "fetch", fetch), patch.object(
            p, "put", lambda _, path, data: self.writes.append(path)
        ):
            p.promote(version, self.files)

    def test_release_retry_and_successor(self):
        self.run_release("v1")
        self.assertEqual(self.writes, ["v1/release.json", "v1/app.js", "v1/index.html"])
        self.writes.clear()
        self.run_release("v1")
        self.assertEqual(self.writes, [])
        self.run_release("v2")
        self.assertEqual(self.latest, "v2")
        self.assertTrue(all(name.startswith("v2/") for name in self.writes))

    def test_interrupted_upload_or_stale_cdn_keeps_previous_homepage(self):
        self.latest = "v1"
        with self.assertRaises(SystemExit):
            self.run_release("v2", "app.js")
        self.assertEqual(self.latest, "v1")

    def test_no_rollback_skip_or_replacement(self):
        self.latest = "v2"
        for version in ("v1", "v2", "v4"):
            with self.assertRaises(SystemExit):
                self.run_release(version, "release.json")
        self.assertEqual(self.writes, [])
        self.assertEqual(self.latest, "v2")

    def test_existing_key_cannot_be_overwritten(self):
        with patch.object(p, "aws", side_effect=[
            subprocess.CalledProcessError(1, "aws"), {"ChecksumSHA256": "different"}
        ]) as cli, self.assertRaises(SystemExit):
            p.put("bucket", "v1/app.js", b"code")
        args = cli.call_args_list[0].args
        self.assertEqual(args[args.index("--if-none-match") + 1], "*")

    def test_reject_bad_entries(self):
        for name in ["../index.html", "release.json", "bin/../../index.html", "config.env"]:
            data = io.BytesIO()
            with ZipFile(data, "w") as archive:
                for item in ["index.html", "manifest.webmanifest", "sw.js", "bin/player.txt", name]:
                    archive.writestr(item, b"x")
            with self.assertRaises(SystemExit):
                p.checked_files(data.getvalue())

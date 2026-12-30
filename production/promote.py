"""Promote a checked GitHub prerelease without running any of its contents."""
import base64
import hashlib
import io
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
from urllib.request import Request, urlopen
from zipfile import ZipFile

REPO = "joshduck/game-creator"
ORIGIN = "https://gamecreator.joshduck.com"
CANDIDATES = "https://game-studio-rc-4gb.pages.dev"
MIME = {
    "html": "text/html; charset=utf-8", "js": "text/javascript", "css": "text/css",
    "wasm": "application/wasm", "webmanifest": "application/manifest+json",
    "png": "image/png", "svg": "image/svg+xml", "woff2": "font/woff2",
    "txt": "text/plain; charset=utf-8", "json": "application/json",
}


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def fetch(url):
    with urlopen(Request(url, headers={"User-Agent": "GameCreatorRelease/1.0"}), timeout=25) as response:
        require(response.url == url, "Unexpected redirect for " + url)
        return response.read()


def api(endpoint):
    return json.loads(subprocess.check_output(["gh", "api", f"repos/{REPO}/{endpoint}"]))


def identity():
    # Diagnostic only. Use a non-STS audience and never log the token or claim values.
    req = Request(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=gamecreator-check",
                  headers={"Authorization": "Bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    with urlopen(req, timeout=10) as reply:
        payload = json.load(reply)["value"].split(".")[1]
    claims = json.loads(base64.urlsafe_b64decode(payload + "=="))
    expected = {
        "sub": "repo:joshduck@240284/game-creator@1506453882:environment:production",
        "actor_id": "240284", "repository_id": "1506453882", "repository_owner_id": "240284",
        "ref": "refs/heads/main", "job_workflow_ref":
            f"{REPO}/.github/workflows/publish-production.yml@refs/heads/main",
    }
    for key, value in expected.items():
        require(claims.get(key) == value, "Unexpected GitHub identity field: " + key)
    print("Owner, repository, workflow, environment and branch match the AWS trust policy.")


def checked_files(data):
    # Never extract paths or execute a script from the candidate on the runner.
    files = {}
    with ZipFile(io.BytesIO(data)) as archive:
        require(sum(i.file_size for i in archive.infolist()) <= 100 * 1024**2, "Archive too large")
        for item in archive.infolist():
            name = item.filename
            require(re.fullmatch(r"(?:assets/|bin/)?[\w-][\w.-]*\.[a-z0-9]+", name, re.ASCII)
                    and name.rsplit(".", 1)[1] in MIME and name not in files
                    and name != "release.json", "Unexpected file in candidate")
            files[name] = archive.read(item)
    require(all(files.get(n) for n in ("index.html", "sw.js", "manifest.webmanifest", "bin/player.txt")),
            "Incomplete editor")
    return files


def prepare(candidate, version, folder):
    inventory = json.loads(fetch(CANDIDATES + "/editions.json"))
    digest = next((r["sha256"] for r in inventory if r["version"] == candidate), "")
    require(re.fullmatch("[0-9a-f]{64}", digest), "Unknown candidate")
    tag = f"studio-{candidate}"
    # First publication has a plain tag. A refreshed candidate uses its archive digest.
    for name in (tag, tag + "-" + digest):
        release = api("releases/tags/" + name)
        filename = f"Game-Studio-{candidate}.zip"
        if release["prerelease"] and not release["draft"] and any(
            a["name"] == filename and a["digest"] == "sha256:" + digest for a in release["assets"]
        ):
            break
    else:
        raise SystemExit("No matching prerelease")
    sha = release["target_commitish"]
    require(re.fullmatch("[a-f0-9]{40}", sha), "Expected an exact source revision")
    runs = api("actions/workflows/studio.yml/runs?event=workflow_dispatch&branch=main"
               "&status=success&head_sha=" + sha)["workflow_runs"]
    require(any(r["head_sha"] == sha and r["conclusion"] == "success"
                and r["actor"]["id"] == r["triggering_actor"]["id"] == 240284 for r in runs),
            "Missing successful owner release check on main")
    data = subprocess.check_output(["gh", "release", "download", name, "--repo", REPO,
                                    "--pattern", filename, "--output", "-"])
    require(hashlib.sha256(data).hexdigest() == digest, "Incorrect candidate digest")
    files = checked_files(data)
    for path in ("index.html", "sw.js"):
        require(fetch(f"{CANDIDATES}/{candidate}/" + ("" if path == "index.html" else path))
                == files[path], "Live candidate does not match the archive")
    folder.mkdir()
    (folder / "candidate.zip").write_bytes(data)
    receipt = dict(version=version, candidate=candidate, commit=sha, sha256=digest)
    (folder / "release.json").write_text(json.dumps(receipt, sort_keys=True))
    print(f"Verified {candidate} at {sha} for {version}, SHA-256 {digest}")


def aws(*args):
    result = subprocess.check_output(["aws", *args, "--region", "us-east-1", "--output", "json",
                                      "--no-cli-pager"])
    return json.loads(result or b"{}")


def put(bucket, key, data):
    # Atomic create, including the reservation. A retry can only reuse identical bytes.
    checksum = base64.b64encode(hashlib.sha256(data).digest()).decode()
    with tempfile.TemporaryDirectory() as work:
        path = Path(work) / "body"
        path.write_bytes(data)
        try:
            aws("s3api", "put-object", "--bucket", bucket, "--key", key, "--body", str(path),
                "--content-type", MIME[key.rsplit(".", 1)[1]], "--if-none-match", "*",
                "--checksum-sha256", checksum, "--cache-control", "public,max-age=31536000,immutable")
        except subprocess.CalledProcessError:
            existing = aws("s3api", "head-object", "--bucket", bucket, "--key", key,
                           "--checksum-mode", "ENABLED")
            require(existing.get("ChecksumSHA256") == checksum, "Refusing to overwrite " + key)


def verify_site(version, files):
    for name, body in files.items():
        path = "" if name == "index.html" else name
        require(fetch(f"{ORIGIN}/{version}/{path}") == body, "Production mismatch for " + name)


def promote(version, files):
    stack = aws("cloudformation", "describe-stacks", "--stack-name", "gamecreator-production")
    outputs = {x["OutputKey"]: x["OutputValue"] for x in stack["Stacks"][0]["Outputs"]}

    def kv(operation, *args):
        return aws("cloudfront-keyvaluestore", operation, "--kvs-arn", outputs["Store"], *args)

    before = kv("describe-key-value-store")
    entries = kv("list-keys").get("Items", [])
    require(len(entries) == before["ItemCount"] and all(x["Key"] == "latest" for x in entries),
            "Unexpected routing state")
    last = entries[0]["Value"] if entries else "v0"
    require(re.fullmatch(r"v[0-9]+", last) and version in (last, f"v{int(last[1:]) + 1}"),
            f"Current version is {last}. Supply the next consecutive version.")
    if last != version:
        for name in ["release.json", *sorted(files.keys() - {"release.json", "index.html"}), "index.html"]:
            put(outputs["Bucket"], f"{version}/{name}", files[name])
    verify_site(version, files)
    if last != version:
        kv("put-key", "--key", "latest", "--value", version, "--if-match", before["ETag"])


def publish(candidate, version, folder):
    receipt = (folder / "release.json").read_bytes()
    info = json.loads(receipt)
    data = (folder / "candidate.zip").read_bytes()
    require(info["sha256"] == hashlib.sha256(data).hexdigest() and info["version"] == version
            and info["candidate"] == candidate, "Candidate changed during publication")
    promote(version, {**checked_files(data), "release.json": receipt})
    url = f"{ORIGIN}/{version}/"
    for _ in range(24):
        redirect = subprocess.check_output(["curl", "-sS", "--max-time", "10", "-o", "/dev/null",
                                            "-w", "%{response_code} %{redirect_url}", ORIGIN + "/"])
        if redirect.decode() == "302 " + url:
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
                print(f"[Open {version}]({url}) from {candidate}", file=summary)
            return
        time.sleep(5)
    raise SystemExit("Version verified. Check homepage propagation before retrying the same version.")


if __name__ == "__main__":
    candidate, version = os.environ["CANDIDATE"], os.environ["VERSION"]
    require(re.fullmatch("rc[1-9][0-9]{0,2}", candidate) and re.fullmatch("v[1-9][0-9]*", version),
            "Choose a candidate like rc3 and a version like v1")
    if sys.argv[1] == "identity":
        identity()
    else:
        folder = Path(os.environ["RUNNER_TEMP"]) / "production"
        {"prepare": prepare, "publish": publish}[sys.argv[1]](candidate, version, folder)

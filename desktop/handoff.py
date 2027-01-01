"""Verify a staged Studio workflow locally. Only --draft writes to GitHub."""
import argparse
import json
import re
import subprocess
import tempfile
import time
from pathlib import Path

from . import release, stage

REPO = release.REPO.removeprefix("https://github.com/")
RUN_FILE = ".github/workflows/studio.yml"


def gh(*args):
    return subprocess.check_output(["gh", *map(str, args)]).decode("utf8")


def identity(run_id):
    run = json.loads(gh("api", f"repos/{REPO}/actions/runs/{run_id}"))
    manual = run["path"] == RUN_FILE and run["event"] == "workflow_dispatch"
    head = run.get("head_commit") or {}
    combined = (run["path"] == ".github/workflows/recovery.yml" and run["event"] == "push"
                and head.get("id") == run["head_sha"]
                and "[studio-full]" in head.get("message", "").split("\n", 1)[0])
    if (run["id"] != run_id or not (manual or combined)
            or run["head_branch"] != "main" or run["conclusion"] != "success"
            or run["head_repository"]["full_name"].lower() != REPO.lower()
            or not re.fullmatch("[a-f0-9]{40}", run["head_sha"])):
        raise ValueError("Expected a successful main Studio release workflow")
    return run["head_sha"]


def fetch(run_id, dest):
    # A partial network download can never become an accepted cache entry.
    if dest.exists():
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as work:
        tmp = Path(work) / "artifacts"
        gh("run", "download", run_id, "-R", REPO, "-p", "studio-*", "-p", "install-*",
           "-p", "verified-" + release.TAG, "-D", tmp)
        tmp.rename(dest)


def verify(folder, commit):
    source = folder / "checks" / ("verified-" + release.TAG)
    with tempfile.TemporaryDirectory(dir=folder) as temp:
        # Stage from the independent hosts' receipts again, using the exact
        # native bytes and a newly reproduced browser ZIP.
        tmp = Path(temp)
        stage.stage(tmp, commit=commit, split_windows=True, checks=folder / "checks")
        for name in ("manifest.json", "RELEASE.md", "review/SHA256SUMS.txt"):
            path = source / name
            if path.is_symlink() or not path.is_file() or path.read_bytes() != (tmp / name).read_bytes():
                raise ValueError("Local review differs from workflow evidence in " + name)
        manifest = json.loads((tmp / "manifest.json").read_bytes())
        for name in ("review", "manifest.json", "RELEASE.md"):
            target = folder / name
            if not target.exists():
                (tmp / name).rename(target)
        if ((folder / "manifest.json").read_bytes() != (source / "manifest.json").read_bytes()
                or stage.digest(folder / "RELEASE.md") != manifest["notes"]
                or {p.name for p in (folder / "review").iterdir()} != set(manifest["files"])):
            raise ValueError("Unexpected cached review")
        for name, meta in manifest["files"].items():
            path = folder / "review" / name
            if path.is_symlink() or stage.digest(path) != meta["sha256"]:
                raise ValueError("Changed cached package " + name)
        return manifest


def pending(manifest, item, body):
    files = manifest["files"]
    if item is None:
        return sorted(files)
    if (not item["draft"] or item["prerelease"] or item["tag_name"] != release.TAG
            or item["target_commitish"] != manifest["commit"] or item["name"] != manifest["title"]
            or item["body"].replace("\r", "").strip() != body.strip()):
        raise ValueError("Existing release is public, unrelated or has edited notes. Review manually.")
    seen = set()
    for asset in item["assets"]:
        name = asset["name"]
        if (name not in files or name in seen or asset["state"] != "uploaded"
                or asset["size"] != files[name]["bytes"]
                or asset["digest"] != "sha256:" + files[name]["sha256"]):
            raise ValueError("Unexpected or changed release asset. Never overwrite it.")
        seen.add(name)
    return sorted(files.keys() - seen)


def find_draft():
    pages = json.loads(gh("api", "--paginate", "--slurp", f"repos/{REPO}/releases?per_page=100"))
    found = [r for page in pages for r in page if r["tag_name"] == release.TAG]
    if len(found) > 1:
        raise ValueError("Multiple releases found")
    return found[0] if found else None


def read_back(manifest, body, *, uploaded_to=None):
    """A successful GitHub write can precede its appearance in the release list."""
    for delay in (0, 2, 5, 10):
        if delay:
            time.sleep(delay)
        item = find_draft()
        if item is None:
            continue
        if uploaded_to is not None and item["id"] != uploaded_to:
            raise ValueError("Draft changed during upload. Review manually.")
        # Re-read only on absence. Conflicting metadata and digests fail at once.
        missing = pending(manifest, item, body)
        if uploaded_to is None or not missing:
            return item
    raise ValueError("Draft or uploaded files unavailable. Check GitHub before retrying the same run.")


def draft(folder, manifest):
    # Use the maintainer's existing CLI account. Never create, update or move a tag.
    tag = json.loads(gh("api", f"repos/{REPO}/git/ref/tags/{release.TAG}"))
    if tag["object"]["type"] != "commit" or tag["object"]["sha"] != manifest["commit"]:
        raise ValueError("Release tag differs from verified commit")
    body = (folder / "RELEASE.md").read_text(encoding="utf8")
    current = find_draft()
    if current is None:
        gh("release", "create", release.TAG, "-R", REPO, "--verify-tag", "--draft",
           "--target", manifest["commit"], "--title", manifest["title"], "--notes-file", folder / "RELEASE.md")
        current = read_back(manifest, body)
    names = pending(manifest, current, body)
    if names:
        gh("release", "upload", release.TAG, "-R", REPO, *(folder / "review" / n for n in names))
    read_back(manifest, body, uploaded_to=current["id"])
    print("Verified draft and all eight assets. Publication remains a separate maintainer action.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("run", type=int)
    parser.add_argument("--draft", action="store_true", help="Create or resume the private draft")
    args = parser.parse_args()
    commit = identity(args.run)
    folder = Path("build") / f"handoff-{args.run}"
    fetch(args.run, folder / "checks")
    manifest = verify(folder, commit)
    print(f"Verified {release.TAG} from {commit}. See {folder}/RELEASE.md")
    if args.draft:
        draft(folder, manifest)


if __name__ == "__main__":
    main()

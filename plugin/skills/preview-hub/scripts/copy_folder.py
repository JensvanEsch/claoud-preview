#!/usr/bin/env python3
"""Prepare a copy of a project folder for the Files view of the Preview hub.

    python3 copy_folder.py ~/shop -o /tmp/shop-copy --hub folders.txt
    python3 copy_folder.py ~/shop -o /tmp/shop-main --hub folders.txt --branch main

The first copies what is on disk now, for the branch that is checked out: every file git tracks or
would add, so without ignored files. The second copies another branch as it was last fetched, without
touching the folder. The hub keeps one copy per branch.

--hub is a file with all records of the collection `folders`, as db_query saves it with as_file, read
just before each run. Leave it out only when that collection is empty. Packs of this branch that did
not change are not written again. The script writes one index and a few packs of files, and prints
what to upload, what to write and what to delete. Files that may hold
passwords or keys are listed without their content. Uses only the Python standard library and git.
"""
import argparse
import base64
import fnmatch
import hashlib
import json
import os
import re
import subprocess
import sys
import time

PACK = 4_000_000  # content of one pack: small enough for a phone to load when a file is opened
MAX_FILE = 20_000_000  # the hub's limit is 32 MB, and packing adds a third
MAX_TOTAL = 200_000_000  # the hub has 1 GB for all projects together
CALL_FILES, CALL_BYTES = 25, 60_000_000  # limits of one upload call
MAX_BRANCHES = 5  # copies of one project; the oldest makes room, but never main or work that was not committed
MAIN = ("main", "master")

# Shown by the page as what they are, also in the rare case that every byte happens to be a character
NEVER_TEXT = (".pdf", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".bmp", ".ico", ".mp4", ".webm", ".mov", ".mp3", ".wav", ".ogg", ".m4a")

SECRET_NAMES = [
    ".env", ".env.*", "*.env", ".netrc", ".npmrc", ".pypirc", ".pgpass", ".git-credentials", ".htpasswd",
    "*.pem", "*.key", "*.p12", "*.pfx", "*.jks", "*.keystore", "*.ppk", "id_rsa*", "id_dsa*", "id_ecdsa*", "id_ed25519*",
    "secrets.*", "secret.*", "*_secrets.*", "*credentials*.json", "*credentials*.h", "*credentials*.y*ml", "service-account*.json",
]
HARMLESS_NAMES = ["*.example", "*.example.*", "*.sample", "*.sample.*", "*.template", "*.template.*", "*.pub"]
SECRET_TEXT = re.compile(
    r"-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----"
    r"|\bgh[opsur]_[A-Za-z0-9]{36}|\bgithub_pat_[A-Za-z0-9_]{60}|\bglpat-[\w-]{20}"
    r"|\b(?:AKIA|ASIA)[0-9A-Z]{16}\b|\bAIza[\w-]{35}|\bsk-ant-[\w-]{20}|\bsk_live_\w{20}|\bxox[abprs]-[\w-]{20}"
    r'|^CONFIG_\w*PASS(?:WORD|WD|PHRASE)?="[^"]+"',
    re.M,
)


def git(folder, *args):
    result = subprocess.run(["git", "-C", folder, *args], capture_output=True)
    return result.stdout if result.returncode == 0 else None


def as_text(data):
    """Return the text of a file, or None when it is not text."""
    if data[:2] in (b"\xff\xfe", b"\xfe\xff"):
        try:
            return data.decode("utf-16")
        except UnicodeDecodeError:
            return None
    if b"\0" in data:
        return None
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        control = sum(byte < 32 and byte not in (9, 10, 12, 13) for byte in data)
        return data.decode("cp1252", "replace") if control == 0 else None


def may_be_secret(name, text):
    name = name.lower()
    if any(fnmatch.fnmatch(name, pattern) for pattern in SECRET_NAMES):
        if not any(fnmatch.fnmatch(name, pattern) for pattern in HARMLESS_NAMES):
            return True
    return text is not None and SECRET_TEXT.search(text) is not None


def add_file(entries, content, path, size, read):
    """Note a file in the index, and keep its content unless it is too large or may be a secret."""
    entry = {"p": path, "s": size}
    entries.append(entry)
    if size > MAX_FILE:
        entry["x"] = "large"
        return
    data = read()
    text = as_text(data)
    if may_be_secret(os.path.basename(path), text):
        entry["x"] = "secret"
    else:
        content[path] = data if text is None or path.lower().endswith(NEVER_TEXT) else text


def read_folder(root):
    """Return the entries of the index, and the content of each file that is copied, from disk."""
    listing = git(root, "ls-files", "-z", "--cached", "--others", "--exclude-standard")
    entries, content = [], {}
    for path in sorted({os.fsdecode(p) for p in listing.split(b"\0") if p}):
        full = os.path.join(root, path)
        if os.path.islink(full):
            entries.append({"p": path, "s": 0, "x": "link", "to": os.readlink(full)})
        elif os.path.isdir(full):  # a submodule, or a repository inside this one
            entries.append({"p": path.rstrip("/"), "s": 0, "x": "repo"})
        elif os.path.isfile(full):  # a tracked file can be gone from disk

            def read(full=full):
                with open(full, "rb") as file:
                    return file.read()

            add_file(entries, content, path, os.path.getsize(full), read)
    return entries, content


def read_commit(root, commit):
    """The same as read_folder, for a commit that is not checked out."""
    entries, content = [], {}
    listing = git(root, "ls-tree", "-r", "-z", "--long", "--full-tree", commit)
    for line in sorted(listing.split(b"\0"), key=lambda x: os.fsdecode(x.partition(b"\t")[2])):
        if not line:
            continue
        about, _, path = line.partition(b"\t")
        mode, kind, blob, size = about.decode().split()
        path = os.fsdecode(path)
        if kind == "commit":
            entries.append({"p": path, "s": 0, "x": "repo"})
        elif mode == "120000":
            entries.append({"p": path, "s": 0, "x": "link", "to": os.fsdecode(git(root, "cat-file", "blob", blob))})
        else:
            add_file(entries, content, path, int(size), lambda blob=blob: git(root, "cat-file", "blob", blob))
    return entries, content


def make_packs(entries, content):
    """Group the files into packs, and note in each entry which pack holds it."""
    packs, group, size = {}, [], 0

    def close():
        nonlocal group, size
        if group:
            files = {e["p"]: c if isinstance(c := content[e["p"]], str) else {"b": base64.b64encode(c).decode("ascii")} for e in group}
            body = json.dumps({"format": "preview-pack/1", "files": files}, separators=(",", ":")).encode("ascii")
            key = hashlib.sha256(body).hexdigest()[:12]
            packs[key] = body
            for entry in group:
                entry["k"] = key
        group, size = [], 0

    # Text goes first and together, because that is what is opened most. A big file gets a pack of its own,
    # so that it is not uploaded again when a file next to it changes.
    copied = [e for e in entries if e["p"] in content]
    for want_text in (True, False):
        for entry in copied:
            if isinstance(content[entry["p"]], str) != want_text or entry["s"] > PACK / 4:
                continue
            if size + entry["s"] > PACK:
                close()
            group.append(entry)
            size += entry["s"]
        close()
    for entry in copied:
        if entry["s"] > PACK / 4:
            group = [entry]
            close()
    return packs


def github_name(root):
    """Return owner/name of the project on GitHub, never the whole address: that can hold a token."""
    address = (git(root, "remote", "get-url", "origin") or b"").decode("utf-8", "replace").strip()
    match = re.search(r"github\.com[:/]([\w.-]+/[\w.-]+?)(?:\.git)?/?$", address)
    return match.group(1) if match else ""


def read_hub(path, project):
    """Return the copies of this project on the hub, from a listing of the whole collection."""
    if not path:
        return []
    with open(path, encoding="utf-8") as file:
        text = file.read().strip()
    records = json.loads(text) if text.startswith("[") else [json.loads(line) for line in text.splitlines() if line.strip()]
    # Older records have the project as their id, and no field for it
    return [r for r in records if r["data"].get("project", r["id"]) == project]


def is_finished(root, data, main_commit):
    """Whether everything in the copy of a branch is also in the copy of main."""
    if not main_commit or not data.get("commit") or data.get("changed"):
        return False
    return git(root, "merge-base", "--is-ancestor", data["commit"], main_commit) is not None


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", help="the project folder, a git repository")
    parser.add_argument("-o", "--output", required=True, help="new or empty folder for the files to upload")
    parser.add_argument("--hub", help="file with all records of the collection folders")
    parser.add_argument("--branch", help="copy this branch as it was last fetched, instead of what is on disk")
    parser.add_argument("--project", help="the project id on the hub, if it is not the name of the repository")
    args = parser.parse_args()

    root = git(args.folder, "rev-parse", "--show-toplevel")
    if root is None:
        sys.exit(f"{args.folder}: not a git repository")
    root = os.fsdecode(root).rstrip("\n")
    output = os.path.abspath(args.output)
    if os.path.isdir(output) and os.listdir(output):
        sys.exit(f"{output}: not empty")
    if (output + os.sep).startswith(root + os.sep):
        sys.exit("Write the copy outside the project folder, or it becomes part of the next one.")

    def fetched(name):
        found = (git(root, "rev-parse", "--verify", "--quiet", f"refs/{at}/{name}^{{commit}}") for at in ("remotes/origin", "heads"))
        return next((c.decode().strip() for c in found if c), None)

    changed = 0
    if args.branch:
        branch, commit = args.branch, fetched(args.branch)
        if commit is None:
            sys.exit(f"{branch}: no such branch here. Fetch it first: git fetch origin {branch}")
        entries, content = read_commit(root, commit)
    else:
        branch = (git(root, "branch", "--show-current") or b"").decode("utf-8", "replace").strip()
        commit = "HEAD"
        changed = sum(bool(line) for line in (git(root, "status", "--porcelain", "-z", "--no-renames") or b"").split(b"\0"))
        entries, content = read_folder(root)

    repo = github_name(root)
    project = args.project or (repo.split("/")[-1] or os.path.basename(root)).lower()
    copies = read_hub(args.hub, project)
    mine = [c for c in copies if c["data"].get("branch", "") == branch]
    others = [c for c in copies if c not in mine]
    name = f"{project}--{re.sub('[^a-z0-9]+', '-', branch.lower()).strip('-')[:60] or 'no-branch'}"
    while any(c["id"] == name for c in others):  # two branches can have the same letters
        name += "-2"
    old = next((c for c in mine if c["id"] == name), None)

    total = sum(e["s"] for e in entries if e["p"] in content)
    for entry in sorted(entries, key=lambda e: -e["s"]):  # over the limit: leave out the biggest files
        if total <= MAX_TOTAL:
            break
        if content.pop(entry["p"], None) is not None:
            entry["x"] = "large"
            total -= entry["s"]
    packs = make_packs(entries, content)

    index = json.dumps({"format": "preview-folder/1", "files": entries}, separators=(",", ":")).encode("ascii")
    have = {key: asset for c in mine for key, asset in c["data"].get("packs", {}).items()}
    new = {key: body for key, body in packs.items() if key not in have}
    os.makedirs(output, exist_ok=True)
    uploads = [("index", index), *new.items()]
    for file_name, body in uploads:
        with open(os.path.join(output, file_name + ".json"), "wb") as file:
            file.write(body)

    left_out = [e for e in entries if e.get("x") in ("secret", "large")]
    print(f"Branch {branch or '(none)'}: {len(entries)} files, {total / 1e6:.1f} MB copied, {len(packs) - len(new)} of {len(packs)} packs already on the hub")
    for entry in left_out:
        reason = "may hold a password or key" if entry["x"] == "secret" else f"too large, {entry['s'] / 1e6:.0f} MB"
        print(f"  listed without content: {entry['p']} ({reason})")

    call, count, size = 1, 0, 0
    print("\nUpload call 1:")
    for file_name, body in uploads:
        if count == CALL_FILES or size + len(body) > CALL_BYTES:
            call, count, size = call + 1, 0, 0
            print(f"Upload call {call}:")
        count, size = count + 1, size + len(body)
        print(f"  {os.path.join(output, file_name + '.json')}  ({len(body) / 1e6:.1f} MB)")

    now = int(time.time() * 1000)
    record = {
        "project": project,
        "branch": branch,
        "index": "<id of index.json>",
        "packs": {key: have.get(key, f"<id of {key}.json>") for key in packs},
        "files": len(entries),
        "bytes": sum(e["s"] for e in entries),
        "commit": (git(root, "rev-parse", "--short=7", commit) or b"").decode().strip(),
        "changed": changed,
        "repo": repo,
        "copiedAt": now,
        "changedAt": now if changed else int((git(root, "log", "-1", "--format=%ct", commit) or b"0").decode()) * 1000 or now,
    }
    # Copies that go: an older record of this branch, branches that main now contains, and the oldest above the limit
    main_commit = next((d["commit"] for d in [record, *(c["data"] for c in others)] if d.get("branch") in MAIN), None)
    side = [c for c in others if c["data"].get("branch") not in MAIN]
    gone = [c for c in mine if c is not old] + [c for c in side if is_finished(root, c["data"], main_commit)]
    rest = [c for c in others if c not in gone]
    oldest = sorted((c for c in rest if c in side and not c["data"].get("changed")), key=lambda c: c["data"].get("copiedAt", 0))
    gone += oldest[:max(0, len(rest) + 1 - MAX_BRANCHES)]
    ops = [{"op": "set", "path": f"folders/{name}", **({"ifVersion": old["version"]} if old else {}), "data": record}]
    ops += [{"op": "delete", "path": f"folders/{c['id']}", "ifVersion": c["version"]} for c in gone]
    print("\nThen write this, in one call, with the returned ids filled in:")
    print(json.dumps(ops, indent=1))
    for c in gone:
        if c not in mine:
            print(f"This removes the copy of branch {c['data'].get('branch')}, not the branch itself.")
    replaced = [c["data"] for c in ([old] if old else []) + gone]
    used = set(record["packs"].values())
    stale = [asset for data in replaced for asset in [data.get("index"), *data.get("packs", {}).values()] if asset and asset not in used]
    if stale:
        print("\nAfter that write has succeeded, delete these files of the old copies:")
        print("\n".join("  " + asset for asset in dict.fromkeys(stale)))

    main_name = next((name for name in MAIN if fetched(name)), None)
    if main_name and branch != main_name:
        there = next((c["data"].get("commit") for c in copies if c["data"].get("branch") == main_name), None)
        if there is None or not fetched(main_name).startswith(there):
            print(f"\nThe hub has {'no' if there is None else 'an older'} copy of {main_name}. Read the records again, then run this with --branch {main_name}.")


if __name__ == "__main__":
    main()

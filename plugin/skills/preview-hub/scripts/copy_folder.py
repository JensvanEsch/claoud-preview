#!/usr/bin/env python3
"""Prepare a copy of a project folder for the Files view of the Preview hub.

    python3 copy_folder.py ~/shop -o /tmp/shop-copy
    python3 copy_folder.py ~/shop -o /tmp/shop-copy --old old.json

The copy holds what is on disk now: every file git tracks or would add, so without ignored files.
It writes one index and a few packs of files, and prints what to upload and which record to write.
With --old, the current folders/<project> record, packs that did not change are not written again.
Files that may hold passwords or keys are listed without their content. Uses only the Python
standard library and git.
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


def read_folder(root):
    """Return the entries of the index, and the content of each file that is copied."""
    listing = git(root, "ls-files", "-z", "--cached", "--others", "--exclude-standard")
    entries, content = [], {}
    for path in sorted({os.fsdecode(p) for p in listing.split(b"\0") if p}):
        full = os.path.join(root, path)
        if os.path.islink(full):
            entries.append({"p": path, "s": 0, "x": "link", "to": os.readlink(full)})
        elif os.path.isdir(full):  # a submodule, or a repository inside this one
            entries.append({"p": path.rstrip("/"), "s": 0, "x": "repo"})
        elif os.path.isfile(full):  # a tracked file can be gone from disk
            entry = {"p": path, "s": os.path.getsize(full)}
            entries.append(entry)
            if entry["s"] > MAX_FILE:
                entry["x"] = "large"
                continue
            with open(full, "rb") as file:
                data = file.read()
            text = as_text(data)
            if may_be_secret(os.path.basename(path), text):
                entry["x"] = "secret"
            else:
                content[path] = data if text is None or path.lower().endswith(NEVER_TEXT) else text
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


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", help="the project folder, a git repository")
    parser.add_argument("-o", "--output", required=True, help="new or empty folder for the files to upload")
    parser.add_argument("--old", help="JSON file with the data of the current folders/<project> record")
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
    old = {}
    if args.old:
        with open(args.old, encoding="utf-8") as file:
            old = json.load(file)

    entries, content = read_folder(root)
    total = sum(e["s"] for e in entries if e["p"] in content)
    for entry in sorted(entries, key=lambda e: -e["s"]):  # over the limit: leave out the biggest files
        if total <= MAX_TOTAL:
            break
        if content.pop(entry["p"], None) is not None:
            entry["x"] = "large"
            total -= entry["s"]
    packs = make_packs(entries, content)

    index = json.dumps({"format": "preview-folder/1", "files": entries}, separators=(",", ":")).encode("ascii")
    have = old.get("packs", {})
    new = {key: body for key, body in packs.items() if key not in have}
    os.makedirs(output, exist_ok=True)
    uploads = [("index", index), *new.items()]
    for name, body in uploads:
        with open(os.path.join(output, name + ".json"), "wb") as file:
            file.write(body)

    left_out = [e for e in entries if e.get("x") in ("secret", "large")]
    print(f"{len(entries)} files, {total / 1e6:.1f} MB copied, {len(packs) - len(new)} of {len(packs)} packs already on the hub")
    for entry in left_out:
        reason = "may hold a password or key" if entry["x"] == "secret" else f"too large, {entry['s'] / 1e6:.0f} MB"
        print(f"  listed without content: {entry['p']} ({reason})")

    call, count, size = 1, 0, 0
    print("\nUpload call 1:")
    for name, body in uploads:
        if count == CALL_FILES or size + len(body) > CALL_BYTES:
            call, count, size = call + 1, 0, 0
            print(f"Upload call {call}:")
        count, size = count + 1, size + len(body)
        print(f"  {os.path.join(output, name + '.json')}  ({len(body) / 1e6:.1f} MB)")

    changed = git(root, "status", "--porcelain", "-z", "--no-renames") or b""
    record = {
        "index": "<id of index.json>",
        "packs": {key: f"<id of {key}.json>" for key in new} | {key: {"__delete__": True} for key in have if key not in packs},
        "files": len(entries),
        "bytes": sum(e["s"] for e in entries),
        "branch": (git(root, "branch", "--show-current") or b"").decode("utf-8", "replace").strip(),
        "commit": (git(root, "rev-parse", "--short=7", "HEAD") or b"").decode().strip(),
        "changed": sum(bool(line) for line in changed.split(b"\0")),
        "repo": github_name(root),
        "copiedAt": int(time.time() * 1000),
    }
    print(f"\nThen {'update' if old else 'set'} folders/<project> with this data:")
    print(json.dumps(record, indent=1))
    stale = ([old["index"]] if "index" in old else []) + [have[key] for key in have if key not in packs]
    if stale:
        print("\nAfter that write has succeeded, delete these files of the old copy:")
        print("\n".join("  " + asset for asset in stale))


if __name__ == "__main__":
    main()

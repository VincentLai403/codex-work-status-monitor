"""Create the single-folder first-install ZIP from the signed Windows package.

Run with Python 3.11+ and Node.js 24. Pass the release asset directory.
Keep the package used by in-app updates and its manifest byte-for-byte intact.
"""
from pathlib import Path
import hashlib
import json
import subprocess
import sys
import zipfile

if __name__ != "__main__":
    raise SystemExit("Run as a script")
if len(sys.argv) != 2:
    raise SystemExit("Usage: python checks/first-download.py PATH_TO_ASSETS")

root = Path(__file__).resolve().parents[1]
plugin = root / "plugins/status-icon"
assets = Path(sys.argv[1]).resolve(strict=True)
manifest = assets / "latest.json"
version = json.loads((plugin / "plugin.json").read_text("utf-8"))["version"]
if not assets.is_dir() or not manifest.is_file() or manifest.is_symlink():
    raise SystemExit("Expected a release directory with a signed latest.json")
verify = """
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {readFileSync} from 'node:fs'
const [plugin, dir, version] = process.argv.slice(1)
const {authentic, treeHash, digest, fileName} = await import(pathToFileURL(join(plugin,'auth.mjs')))
const rel=JSON.parse(readFileSync(join(dir,'latest.json'),'utf8'))
if(!authentic(rel)||rel.v!==version||treeHash(plugin)!==rel.tree)throw Error('Check signature and version')
const content=readFileSync(join(dir,fileName(version)))
if(content.length!==rel.size||digest(content)!==rel.sha)throw Error('Check Windows release file')
"""
subprocess.run(["node", "--input-type=module", "-e", verify, str(plugin), str(assets), version], check=True)
release = json.loads(manifest.read_text("utf-8"))
stem = "codex-status-monitor-" + version
update = assets / (stem + "-windows-x64.zip")
source = assets / (stem + "-source.zip")
setup = assets / (stem + "-windows-x64-setup.zip")
checksums = assets / "SHA256SUMS.txt"
prefix = "工作状态监视/"
if any(f.exists() or f.is_symlink() for f in [setup, checksums]):
    raise SystemExit("Use a fresh directory with just the two ZIPs and latest.json")
if not source.is_file() or source.is_symlink() or update.is_symlink():
    raise SystemExit("Both ZIPs must be regular files")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def require(ok):
    if not ok:
        raise ValueError("Unexpected package content")


def market_entry(path):
    return (path.startswith(("plugins/", ".agents/", "docs/"))
            or path in {"LICENSE", "README.md", "ARTWORK.md", "CHANGELOG.md"})


require(digest(update) == release["sha"])
with zipfile.ZipFile(source) as src, zipfile.ZipFile(update) as old:
    names = old.namelist()
    require(len(names) == len(set(names)) == 45)
    require(set(names) == {x for x in src.namelist() if market_entry(x)})
    require(".agents/plugins/marketplace.json" in names)
    require("plugins/status-icon/.codex-plugin/plugin.json" in names)
    require(all(not n.startswith("/") and "\\" not in n and ":" not in n
                and not set(n.split("/")).intersection({"", ".", ".."}) for n in names))
    for name in names:
        path = (root / name).resolve(strict=True)
        require(path.is_relative_to(root) and not path.is_symlink())
        require(old.read(name) == src.read(name) == path.read_bytes())
    with zipfile.ZipFile(setup, "x", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as new:
        for name in names:
            item = zipfile.ZipInfo(prefix + name)
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            new.writestr(item, old.read(name), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(setup) as test:
        require(test.testzip() is None and test.namelist() == [prefix + n for n in names])
        for name in names:
            require(test.read(prefix + name) == old.read(name))
            require(test.getinfo(prefix + name).flag_bits & 0x800)

require(digest(update) == release["sha"])
with checksums.open("x", encoding="ascii", newline="\n") as sums:
    for path in [setup, update, source]:
        sums.write(digest(path) + "  " + path.name + "\n")
print(setup.name, len(names), "verified entries, one top-level folder")

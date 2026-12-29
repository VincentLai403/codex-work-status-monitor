"""Build offline archives from explicit allow lists and verify every extracted file."""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

root=Path(__file__).resolve().parent.parent
plugin=root/'plugins/status-icon'
out=Path(sys.argv[1]).resolve()
out.mkdir(parents=True,exist_ok=True)
items="""LICENSE ARTWORK.md plugin.json mcp.json .codex-plugin/plugin.json .mcp.json
assets/icon.svg assets/icon-dark.svg assets/sprites.bin
desktop/colour.cjs desktop/composite.cjs desktop/confirmation.cjs desktop/manager.mjs desktop/skip.cjs desktop/raster.cjs desktop/window.cjs
desktop/vendor/koffi.node desktop/vendor/LICENSE.txt
hooks/hooks.json hooks/record.cjs preferences.mjs questions.cjs review.mjs server.mjs github.mjs auth.mjs update-key.json runtime.mjs updates.mjs signals.cjs store.cjs
skills/status-icon-setup/SKILL.md ui/app.js ui/gif.js ui/motion.js ui/panel.tpl ui/style.css""".split()
assert {p.relative_to(plugin).as_posix() for p in plugin.rglob('*') if p.is_file()}==set(items)
# The first release owns the transport. Refuse to make a normal update that
# would require toggling the plugin or changing its startup command.
transport={
    '.mcp.json': '2d93d461d5e185a86c08d4e24debd07da82063a4fc0fdf1f48c3bc8846d7416d',
    'mcp.json': '2bd3240b8ef079075dbdc715f71aa8ddfb887843779ff51f9586f2eeeb494e6e',
    'server.mjs': 'ac315ba80d56343919ac02d846711e004f35d03ffe4bba6e522078386332ddaa',
}
for name,sha in transport.items():
    if hashlib.sha256((plugin/name).read_bytes()).hexdigest()!=sha:
        raise ValueError('Unsupported change to the installed Codex transport: '+name)
if hashlib.sha256('\n'.join(sorted(items)).encode()).hexdigest()!='8d23340829aec909777a6a71c37e080cb6c17c0cf12240fa672bd8ac133964a3':
    raise ValueError('Incompatible installation layout')
def data(f):
    return json.loads(f.read_text(encoding='utf-8-sig'))
version=data(plugin/'plugin.json')['version']
assert re.fullmatch(r'\d+\.\d+\.\d+',version)
assert version==data(plugin/'.codex-plugin/plugin.json')['version']
# A source ZIP has the packaged README only. A repository build also checks
# both GitHub homepages, including the order and coverage of earlier releases.
history=re.findall(r'^## (\d+\.\d+\.\d+)\b',(root/'CHANGELOG.md').read_text('utf-8'),re.M)
if not history or history[0]!=version or len(set(history))!=len(history):
    raise ValueError('Update CHANGELOG.md before building '+version)
pages=[root/'README.md']
if (root/'.github').is_dir():
    pages.extend([root/'.github/README.md',root/'.github/README.en.md'])
for page in pages:
    section=page.read_text('utf-8').rsplit('\n## ',1)[-1]
    rows=re.findall(r'^\| \*\*v(\d+\.\d+\.\d+)[^|\n]*\|[ \t]*[^ |\t\n][^\n]*\|$',section,re.M)
    if rows!=history:
        raise ValueError('Update version history at the bottom of '+str(page))
spec=data(root/'.agents/plugins/marketplace.json')
assert spec['plugins'][0]['source']['path']=='./plugins/status-icon'
assert spec['plugins'][0]['name']==data(plugin/'plugin.json')['name']=='status-icon'
assert hashlib.sha256((plugin/'desktop/vendor/koffi.node').read_bytes()).hexdigest()=='eb0587c804bb76262968bf83028528da4dc2d4322f558845cce205c709e2ba20'
assert len(data(plugin/'hooks/hooks.json')['hooks'])==9
assert re.match(r'---\nname: status-icon-setup\ndescription: "[^"\n]+"\n---\n',(plugin/'skills/status-icon-setup/SKILL.md').read_text(encoding='utf-8'))

if not __debug__:
    raise RuntimeError('Run with normal Python assertions enabled')
if any(out.iterdir()):
    raise ValueError('Use an empty release directory')
legal=['LICENSE','ARTWORK.md']
for name in legal:
    assert (root/name).read_bytes()==(plugin/name).read_bytes(),name
docs=['README.md','CHANGELOG.md','docs/USAGE.md','docs/DEVELOPMENT.md','docs/demo.gif']
tests="""cadence.mjs demo.mjs effort.mjs first-download.py first-install.mjs gif-fixture.mjs native.mjs notice.mjs
questions.mjs release.py sign-release.mjs release-update.mjs sprites.mjs ui.mjs upgrade-install.mjs upgrade.mjs verify.mjs wait.mjs""".split()
market=legal+docs+['.agents/plugins/marketplace.json']+['plugins/status-icon/'+n for n in items]
source=market+['.gitignore','.gitattributes']+['checks/'+n for n in tests]
assert 'Copyright (c) 2026 VinCL' in (root/'LICENSE').read_text(encoding='utf-8')
assert data(plugin/'plugin.json')['author']['name']==data(plugin/'.codex-plugin/plugin.json')['author']['name']=='VinCL'
assert (root/'docs/demo.gif').read_bytes()[:6]==b'GIF89a'
assert len(set(source))==len(source)
patterns=re.compile(r'[A-Za-z]:[/\\](?:Users|Documents and Settings)[/\\]|sk-[a-zA-Z0-9]{24}|-----BEGIN [A-Z ]*PRIVATE KEY-----|gh[pousr]_[a-zA-Z0-9]{25}|github_pat_[A-Za-z0-9_]{30}|[.]status-icon-test-')
for name in source:
    fn=root/name
    assert fn.is_file() and not fn.is_symlink() and fn.resolve()==fn, name
    if fn.suffix=='.json':
        data(fn)
    if fn.suffix not in ['.node','.bin','.gif']:
        raw=fn.read_text(encoding='utf-8-sig')
        assert not patterns.search(raw),name

def create(filename,paths,target,origin=root):
    assert not target.exists(), 'Use a new verification directory'
    archive=out/filename
    expected={}
    with zipfile.ZipFile(archive,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name in paths:
            fn=origin/name
            assert fn.relative_to(root).as_posix() in source
            entry=zipfile.ZipInfo(name)
            entry.create_system=3
            entry.external_attr=0o100644<<16
            expected[name]=fn.read_bytes()
            z.writestr(entry,expected[name],compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None and z.namelist()==paths
        z.extractall(target)
        for name in paths:
            assert (target/name).read_bytes()==expected[name]
    digest=hashlib.sha256(archive.read_bytes()).hexdigest()
    print(filename,len(paths),'files',archive.stat().st_size,'bytes',digest[:16])
    return digest+'  '+filename+'\n'

stem='codex-status-monitor-'+version
sums=create(stem+'-windows-x64.zip',market,out/'本地 安装验证')
sums+=create(stem+'-source.zip',source,out/'source')
create(stem+'-plugin-check.zip',items,out/'single',origin=plugin)
with (out/'SHA256SUMS.txt').open('x',encoding='ascii',newline='\n') as f:
    f.write(sums)

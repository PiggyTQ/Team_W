"""Publish the same first-party browser exercises on the site and in offline ZIPs."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
AUTHORING = ROOT / 'practice-labs'
TARGET = ROOT / 'public/practice-labs'
CATALOG = ROOT / 'course-packs/growth/catalog.json'
ACTIONS = {'click', 'fill', 'focus', 'press', 'select', 'wait', 'assert'}


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))


def bilingual(value):
    return isinstance(value, dict) and all(isinstance(value.get(lang), str) and value[lang].strip()
                                          for lang in ('zh', 'en'))


def validate(lab, identity):
    if not (bilingual(lab.get('title')) and bilingual(lab.get('brief')) and
            lab.get('steps') and all(map(bilingual, lab['steps'])) and lab.get('cases')):
        raise ValueError(f'{identity}: missing bilingual task content')
    seen = set()
    for case in lab['cases']:
        width = case.get('width', 600)
        if (case.get('id') in seen or not re.fullmatch(r'[a-z0-9-]+', case.get('id', '')) or
                not bilingual(case.get('title')) or not isinstance(width, int) or not 320 <= width <= 1000):
            raise ValueError(f'{identity}: invalid browser case')
        seen.add(case['id'])
        actions = case.get('actions', [])
        if not actions or not any(action.get('type') == 'assert' for action in actions):
            raise ValueError(f'{identity}: case must check a browser result')
        for action in actions:
            kind = action.get('type')
            if kind not in ACTIONS:
                raise ValueError(f'{identity}: unknown browser action {kind}')
            if kind == 'wait':
                if not isinstance(action.get('ms'), int) or not 0 <= action['ms'] <= 3000:
                    raise ValueError(f'{identity}: invalid wait')
            elif not isinstance(action.get('selector'), str) or not action['selector']:
                raise ValueError(f'{identity}: missing DOM selector')


def archive_files(destination, files):
    with zipfile.ZipFile(destination, 'w', zipfile.ZIP_DEFLATED) as output:
        for name, content in sorted(files.items()):
            item = zipfile.ZipInfo(name, (2026, 12, 9, 0, 0, 0))
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            item.compress_type = zipfile.ZIP_DEFLATED
            output.writestr(item, content)
    with zipfile.ZipFile(destination) as check:
        if check.testzip() is not None or any(check.read(name) != content for name, content in files.items()):
            raise RuntimeError(f'Archive verification failed: {destination}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--project', action='append', default=[])
    args = parser.parse_args()
    projects = json.loads(CATALOG.read_bytes())['projects']
    selected = [project for project in projects if not project['legacy'] and
                (project['career'] == 'frontend' or 'frontend' in project['relatedCareers'])]
    index = AUTHORING / 'manifest.json'
    if not set(args.project) <= {project['id'] for project in selected}:
        parser.error('Select a project offered under Front-end development.')
    receipts = json.loads(index.read_bytes()) if args.project and index.exists() else {}
    for project in selected:
        identity = project['id']
        if args.project and identity not in args.project:
            continue
        if not re.fullmatch(r'[a-z][a-z-]+', identity):
            raise ValueError(f'Invalid project ID: {identity}')
        source = AUTHORING / identity / '1'
        data = json.loads((source / 'lab.json').read_bytes())
        validate(data, identity)
        starter = (source / 'starter.html').read_text(encoding='utf-8')
        data.update(id=identity, starter=starter)
        files = {
            'lab.html': (AUTHORING / 'index.html').read_bytes(),
            'runner.js': (AUTHORING / 'runner.js').read_bytes(),
            'runner.css': (AUTHORING / 'runner.css').read_bytes(),
            'lab-data.js': ('globalThis.practiceBrowserLab=' + compact(data) + ';\n').encode(),
            'starter.html': starter.encode(),
            'reference.html': (source / 'reference.html').read_bytes(),
            'START-HERE.md': (
                '# ' + data['title']['zh'] + '\n\n解压后用浏览器打开 lab.html。先运行起始代码，修正并运行检查，再下载你的 index.html。'
                '对照参考时可打开 reference.html。浏览器实验无需安装、账号或网络。\n\n'
                'base-practice.zip 是对应项目的完整任务包。需要提交原任务结果、交接文件或本机验证时，另行解压并按内层 START-HERE.md 操作。\n\n'
                '# ' + data['title']['en'] + '\n\nOpen lab.html in a browser after extracting. Run the starter, edit it and run the checks. '
                'Download your index.html, then compare reference.html. The browser lab needs no installation, account or network.\n\n'
                'base-practice.zip contains the original full project. Extract it separately and follow its START-HERE.md for the original deliverables and local verification.\n'
            ).encode()
        }
        destination = TARGET / identity / '1'
        destination.mkdir(parents=True, exist_ok=True)
        for name, content in files.items():
            (destination / name).write_bytes(content)
        base = ROOT / 'public/practice-bundles' / identity / str(project['version']) / 'practice.zip'
        archive = destination / 'browser-lab.zip'
        archive_files(archive, {**files, 'base-practice.zip': base.read_bytes()})
        receipts[identity] = {'version': 1, 'courseVersion': project['version'],
                              'cases': len(data['cases']), 'sha256': hashlib.sha256(archive.read_bytes()).hexdigest()}
    index.write_text(json.dumps(receipts, indent=2) + '\n', encoding='utf-8')
    print(f'{len(receipts)} browser labs and offline ZIPs verified.')


if __name__ == '__main__':
    main()

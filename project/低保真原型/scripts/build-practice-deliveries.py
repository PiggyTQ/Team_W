"""Build checked transport ZIPs from immutable, versioned material."""
import argparse
import hashlib
import json
from pathlib import Path
import stat
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PACK = ROOT / 'course-packs/growth'
DELIVERIES = ROOT / 'public/practice-bundles'
TOOL = ROOT / 'public/practice-tools/instance-runner-1.mjs'
DELIVERY_VERSION = 2
EXTRA_FILES = {'manifest.json', TOOL.name, 'DELIVERY.json', 'START-HERE.md'}
HTTP_ROUTES = {
    'contract-api': (
        'The authorized read route is GET /objects/{id}. Use an object and its owner from the fixture.',
        '读取已授权对象使用 GET /objects/{id}，账号和对象取自给定输入。',
    ),
    'retry-concurrency': (
        'The booking route is POST /book. Use a request from the fixture or the automated HTTP variant below.',
        '预约接口是 POST /book。可使用给定输入的请求，或运行下方 HTTP 变式。',
    ),
    'service-evolution-delivery': (
        'Compare GET /v1/records and GET /v2/records on the same loopback service.',
        '在同一个本机服务上比较 GET /v1/records 和 GET /v2/records。',
    ),
    'cross-registration-service': (
        'Open /ui on the loopback address printed by the server to try the registration flow.',
        '打开服务输出的本机地址并加上 /ui，操作报名流程。',
    ),
}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def json_bytes(record):
    return (json.dumps(record, ensure_ascii=False, indent=2) + '\n').encode('utf-8')


def instructions(project, names):
    zh = [
        f"# {project['title']['zh']}",
        '',
        '解压后在此目录打开终端。使用 Node.js 24、任务书和字段说明开始。',
        '',
        '1. 阅读 assignment.md 和 input/dictionary.md。',
        '2. 运行 `node verify.mjs --reference` 复现参考结果。',
    ]
    en = [
        f"# {project['title']['en']}",
        '',
        'Extract the archive and open a terminal in this directory. Use Node.js 24, the assignment and the data dictionary.',
        '',
        '1. Read assignment.en.md and input/dictionary.md.',
        '2. Run `node verify.mjs --reference` to reproduce the reference result.',
    ]
    if project['adapter'] == 'policy-review':
        zh.append('3. 填写 result.json 后运行 `node verify.mjs`。把说明与所有阶段文件交到项目页核对。')
        en.append('3. Complete result.json and run `node verify.mjs`. Check notes and any handoff files on the project page.')
    elif 'rules.json' in names:
        zh.append('3. 按任务要求修改 rules.json，再运行 `node instance-runner-1.mjs base`。起始规则含待修条件。修正时核对 input/fixture.json 内的 rule 或 maxError。')
        en.append('3. Update rules.json using the assignment, then run `node instance-runner-1.mjs base`. The starter rule needs changes. Check rule or maxError in input/fixture.json for the required policy.')
    else:
        zh.append('3. 按任务要求补全 solution.mjs，运行 `node verify.mjs` 检查自己的结果。首次运行起始文件会报告待修项。')
        en.append('3. Implement solution.mjs and run `node verify.mjs` to check your result. The initial starter run flags work still needed.')
    if 'run-sql.mjs' in names:
        zh.append('- SQL：先运行 `node run-sql.mjs --reference` 看参考输出，编写 query.sql 后执行 `node run-sql.mjs`。')
        en.append('- SQL: run `node run-sql.mjs --reference` for the reference result. Edit query.sql, then run `node run-sql.mjs`.')
    if 'index.html' in names and 'reference/ui.html' in names and not project['id'] == 'cross-registration-service':
        zh.append('- 页面：用浏览器打开 index.html 操作起始页面，用 reference/ui.html 对照。')
        en.append('- Browser exercise: use index.html for the starter interface and reference/ui.html for the working example.')
    if 'serve.mjs' in names and project['id'] in HTTP_ROUTES:
        route_en, route_zh = HTTP_ROUTES[project['id']]
        zh.append('- 本机服务：先运行 `node serve.mjs --reference`。' + route_zh)
        en.append('- Local service: run `node serve.mjs --reference`. ' + route_en)
    variants = sorted(Path(name).stem for name in names if name.startswith('input/variants/') and name.endswith('.json'))
    for variant in variants:
        flags = {'data': ' --sql', 'api': ' --http'}.get(variant.split('-')[0], '')
        command = f"`node {TOOL.name} {variant} --reference{flags}`"
        zh.append(f'- 参考变式 {variant}：{command}。做自己的变式时用任务选定的 ID，并去掉 --reference。')
        en.append(f'- Reference variant {variant}: {command}. Use the assigned variant ID and remove --reference to check your work.')
    zh += ['', '请在当前解压目录完成任务。project.zip 是保留的归档文件。DELIVERY.json 记录材料与下载包版本。']
    en += ['', 'Work from this extracted directory. project.zip is a retained archive. DELIVERY.json records the material and download revisions.']
    return '\n'.join(zh + ['', '---', ''] + en + ['']).encode('utf-8')


def make_delivery(project, previous, node, staging):
    key = project['id'], project['version']
    folder = PACK / key[0] / str(key[1])
    manifest_bytes = (folder / 'manifest.json').read_bytes()
    manifest = json.loads(manifest_bytes)
    if (manifest['projectId'], manifest['version']) != key:
        raise ValueError(f'{key[0]}: manifest identity mismatch')
    tool_bytes = TOOL.read_bytes()
    files = {'manifest.json': manifest_bytes, TOOL.name: tool_bytes}
    for item in manifest['files']:
        name = item['path']
        candidate = (folder / name).resolve()
        if name in EXTRA_FILES or '\\' in name or ':' in name or set(name.split('/')) & {'', '.', '..'} or name in files or not candidate.is_relative_to(folder.resolve()):
            raise ValueError(f'{key[0]}: unsafe or duplicate material path {name}')
        data = candidate.read_bytes()
        if sha(data) != item['sha256'] or len(data) != item['bytes']:
            raise ValueError(f'{key[0]}: frozen material changed {name}')
        files[name] = data
    identity = {
        'projectId': key[0],
        'version': key[1],
        'deliveryVersion': DELIVERY_VERSION,
        'materialManifestSha256': sha(manifest_bytes),
        'toolSha256': sha(tool_bytes),
        'scope': 'Frozen material and runnable local learning files.',
    }
    if previous and previous['materialManifestSha256'] != identity['materialManifestSha256']:
        raise ValueError(f'{key[0]}: existing delivery has a different material digest')
    if previous and previous['deliveryVersion'] < DELIVERY_VERSION:
        identity['replaces'] = {name: previous[name] for name in ('deliveryVersion', 'sha256')}
    elif previous and previous.get('replaces'):
        identity['replaces'] = previous['replaces']
    files['DELIVERY.json'] = json_bytes(identity)
    files['START-HERE.md'] = instructions(project, files)
    archive = staging / f'{key[0]}-{key[1]}.zip'
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as output:
        for name, data in sorted(files.items()):
            info = zipfile.ZipInfo(name, date_time=(2026, 12, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            output.writestr(info, data)
    with tempfile.TemporaryDirectory(prefix='avemly-delivery-check-') as temp:
        target = Path(temp).resolve()
        with zipfile.ZipFile(archive) as source:
            if source.testzip() is not None or sum(i.file_size for i in source.infolist()) > 4 * 1024 * 1024:
                raise ValueError(f'{key[0]}: archive integrity or size check failed')
            for entry in source.infolist():
                path = (target / entry.filename).resolve()
                if not path.is_relative_to(target) or not stat.S_ISREG(entry.external_attr >> 16):
                    raise ValueError(f'{key[0]}: unsafe archive entry')
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(source.read(entry))
        for name, data in files.items():
            if (target / name).read_bytes() != data:
                raise ValueError(f'{key[0]}: extracted bytes differ for {name}')
        run = subprocess.run([node, 'verify.mjs', '--reference'], cwd=target, capture_output=True, text=True, encoding='utf-8', timeout=15)
        if run.returncode != 0:
            raise RuntimeError(f'{key[0]}: extracted reference failed: {run.stderr}')
    receipt = {
        **identity,
        'sha256': sha(archive.read_bytes()),
        'bytes': archive.stat().st_size,
        'files': len(files),
        'allExtractedMaterialHashesVerified': True,
        'actualExtractedReference': {'exit': run.returncode, 'stdout': run.stdout},
        'originalMaterialVersionUnchanged': True,
    }
    return archive, receipt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--project', action='append', default=[], help='Project ID; repeat to rebuild several projects.')
    parser.add_argument('--node', default='node', help='Node.js 24 executable.')
    parser.add_argument('--report', type=Path, help='Optional local report for the rebuilt envelopes.')
    args = parser.parse_args()
    catalog = json.loads((PACK / 'catalog.json').read_bytes())
    withdrawn = json.loads((PACK.parent / 'growth-delivery.json').read_bytes())['withdrawn']
    projects = [project for project in catalog['projects'] if not project['legacy']
                and project['version'] not in withdrawn.get(project['id'], [])]
    unknown = set(args.project) - {project['id'] for project in projects}
    if unknown:
        parser.error('Unknown downloadable projects: ' + ', '.join(sorted(unknown)))
    selected = [p for p in projects if not args.project or p['id'] in args.project]
    manifest_file = DELIVERIES / 'manifest.json'
    existing = json.loads(manifest_file.read_bytes()) if manifest_file.exists() else []
    receipts = {(r['projectId'], r['version']): r for r in existing
                if r['version'] not in withdrawn.get(r['projectId'], [])}
    with tempfile.TemporaryDirectory(prefix='avemly-delivery-stage-') as directory:
        staging = Path(directory)
        generated = [
            make_delivery(project, receipts.get((project['id'], project['version'])), args.node, staging)
            for project in selected
        ]
        for archive, receipt in generated:
            key = receipt['projectId'], receipt['version']
            destination = DELIVERIES / key[0] / str(key[1])
            destination.mkdir(parents=True, exist_ok=True)
            (destination / 'practice.zip').write_bytes(archive.read_bytes())
            with zipfile.ZipFile(archive) as source:
                (destination / 'START-HERE.md').write_bytes(source.read('START-HERE.md'))
            (destination / 'delivery-receipt.json').write_bytes(json_bytes(receipt))
            receipts[key] = receipt
    manifest_file.write_bytes(json_bytes(list(receipts.values())))
    if args.report:
        args.report.write_bytes(json_bytes([receipt for _, receipt in generated]))
    print(f'{len(generated)} complete deliveries extracted, all material bytes verified, all references executed.')


if __name__ == '__main__':
    main()

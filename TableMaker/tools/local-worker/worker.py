"""TableMaker local worker: runs a defined task on the local Ollama model through its HTTP API and checks the answer.

Claude (or any agent) calls this with Bash and reads only the small JSON result, so the inference itself uses no
Claude tokens. Every task has: a word-for-word task file (tasks/<task>.md), a JSON schema the model must fill
(Ollama structured output), an input builder, and a deterministic verifier. A result is `trusted` only when the
verifier finds nothing wrong; an untrusted result must not be acted on without checking.

  python worker.py regression-triage --run <run folder> [--model qwen3.5:4b] [--out result.json]
  python worker.py bench --runs <run folder> ... --models qwen3.5:4b,qwen2.5-coder:7b --out bench.md
  python worker.py models | unload [--model M]

Python: the Blender-bundled interpreter, run with -I (standard library only).
"""
import argparse, json, os, re, subprocess, sys, threading, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OLLAMA = os.environ.get('OLLAMA_URL', 'http://localhost:11434')
DEFAULT_MODEL = 'qwen3.5:4b'
# How long Ollama keeps the model in VRAM after a call. Short, because VPX shares the 8 GB GPU; `unload` frees it now.
KEEP_ALIVE = os.environ.get('LOCAL_WORKER_KEEP_ALIVE', '2m')


# ---------- Ollama ----------
def ollama(path, body=None, timeout=900):
    data = None if body is None else json.dumps(body).encode('utf-8')
    req = urllib.request.Request(OLLAMA + path, data=data, headers={'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode('utf-8'))


class GpuSampler(threading.Thread):
    """Samples GPU memory and load every 0.5 s with nvidia-smi while the model works."""
    def __init__(self):
        super().__init__(daemon=True); self.samples = []; self.stop = threading.Event()
    def run(self):
        while not self.stop.is_set():
            try:
                o = subprocess.run(['nvidia-smi', '--query-gpu=memory.used,utilization.gpu', '--format=csv,noheader,nounits'],
                                   capture_output=True, text=True, timeout=5).stdout.strip().split(',')
                self.samples.append((int(o[0]), int(o[1])))
            except Exception:
                pass
            self.stop.wait(0.5)


def ask(model, system, user, schema, num_ctx=16384):
    """One structured-output call. Returns (parsed JSON or None, raw text, metrics)."""
    g = GpuSampler(); g.start(); t0 = time.time()
    r = ollama('/api/chat', {'model': model, 'stream': False, 'think': False, 'format': schema, 'keep_alive': KEEP_ALIVE,
                             'options': {'temperature': 0, 'num_ctx': num_ctx},
                             'messages': [{'role': 'system', 'content': system}, {'role': 'user', 'content': user}]})
    wall = time.time() - t0; g.stop.set(); g.join()
    try:
        ps = {m['name']: m for m in ollama('/api/ps').get('models', [])}.get(model, {})
    except Exception:
        ps = {}
    ns = 1e9
    m = {'model': model, 'wall_s': round(wall, 1),
         'load_s': round(r.get('load_duration', 0) / ns, 1),
         'prompt_tokens': r.get('prompt_eval_count', 0), 'prompt_s': round(r.get('prompt_eval_duration', 0) / ns, 1),
         'output_tokens': r.get('eval_count', 0), 'output_s': round(r.get('eval_duration', 0) / ns, 1),
         'gpu_mem_peak_mb': max((s[0] for s in g.samples), default=None),
         'gpu_util_peak_pct': max((s[1] for s in g.samples), default=None),
         'model_size_mb': round(ps.get('size', 0) / 2**20), 'model_vram_mb': round(ps.get('size_vram', 0) / 2**20)}
    m['output_tok_per_s'] = round(m['output_tokens'] / m['output_s'], 1) if m['output_s'] else None
    text = r.get('message', {}).get('content', '')
    try:
        return json.loads(text), text, m
    except ValueError:
        return None, text, m


# ---------- task: regression-triage ----------
AREAS = ['stuck_ball', 'ramp', 'launch', 'path', 'game_flow', 'switch', 'display', 'dof', 'other']
TRIAGE_SCHEMA = {
    'type': 'object', 'required': ['finished', 'verdict', 'pass_count', 'fail_count', 'failures', 'dof', 'summary'],
    'properties': {
        'finished': {'type': 'boolean'}, 'verdict': {'type': 'string', 'enum': ['PASS', 'FAIL']},
        'pass_count': {'type': 'integer'}, 'fail_count': {'type': 'integer'},
        'failures': {'type': 'array', 'items': {'type': 'object', 'required': ['line', 'area', 'summary'], 'properties': {
            'line': {'type': 'string'}, 'area': {'type': 'string', 'enum': AREAS}, 'summary': {'type': 'string'}}}},
        'dof': {'type': 'object', 'required': ['present', 'result', 'events_lit', 'events_failed'], 'properties': {
            'present': {'type': 'boolean'}, 'result': {'type': 'string', 'enum': ['PASS', 'FAIL', 'NONE']},
            'events_lit': {'type': 'integer'}, 'events_failed': {'type': 'integer'}}},
        'summary': {'type': 'string'}}}


def triage_input(run):
    """Numbered trace lines (cabinet-event timestamps left out) plus the DOF report's head."""
    lines = {}
    with open(os.path.join(run, 'ramp-test.txt'), encoding='utf-8', errors='replace') as f:
        for n, l in enumerate(f, 1):
            l = l.rstrip('\n')
            if l.startswith('CABEVENT ') or not l.strip():
                continue
            lines[f'L{n}'] = l
    drv = os.path.join(run, 'driver-log.txt')
    if os.path.exists(drv):
        for n, l in enumerate(open(drv, encoding='utf-8', errors='replace'), 1):
            if re.search(r'STALL|ABORT', l):
                lines[f'D{n}'] = 'driver: ' + l.strip()
    text = '\n'.join(f'[{k}] {v}' for k, v in lines.items())
    dof = os.path.join(run, 'dof-chain.md')
    dofhead = None
    if os.path.exists(dof):
        dofhead = [l.strip() for l in open(dof, encoding='utf-8') if l.startswith('Result:') or l.startswith('- ')][:6]
        text += '\n\nDOF CHAIN\n' + '\n'.join(dofhead)
    return lines, dofhead, text


def area_of(t):
    t = t.lower()
    if t.startswith('fail path:'): return {'path'}
    if 'trapped' in t or 'stuck' in t: return {'stuck_ball'}
    if 'habitrail' in t or 'wireform' in t or 'ramp' in t:
        return {'ramp', 'launch'} if 'plunge' in t else {'ramp'}
    if 'plunge' in t or 'shooter lane' in t: return {'launch'}
    if any(k in t for k in ('game over', 'high score', 'match', 'replay', 'tilt')): return {'game_flow', 'display'} if 'backglass' in t else {'game_flow'}
    if 'fires when' in t: return {'switch'}
    if any(k in t for k in ('backglass', 'flexdmd', 'fulldmd')): return {'display'}
    if 'dof' in t or 'cabinet' in t: return {'dof'}
    return {'other'}


def triage_truth(lines, dofhead):
    fails = [k for k, v in lines.items() if v.startswith('FAIL')]
    finished = any(v == 'Finished' for v in lines.values())
    stall = any(k.startswith('D') for k in lines)
    truth = {'finished': finished and not stall, 'pass_count': sum(v.startswith('PASS') for v in lines.values()),
             'fail_count': len(fails), 'fail_lines': fails, 'areas': {k: sorted(area_of(lines[k])) for k in fails},
             'dof': {'present': False, 'result': 'NONE', 'events_lit': 0, 'events_failed': 0}}
    truth['verdict'] = 'FAIL' if fails or not truth['finished'] else 'PASS'
    if dofhead:
        r = next((l for l in dofhead if l.startswith('Result:')), '')
        lit = re.search(r'(\d+) events lit', r); fl = re.search(r'(\d+) mapped events showed nothing', r)
        truth['dof'] = {'present': True, 'result': 'PASS' if '**PASS**' in r else 'FAIL',
                        'events_lit': int(lit.group(1)) if lit else 0, 'events_failed': int(fl.group(1)) if fl else 0}
    return truth


def triage_verify(res, truth, lines):
    """Deterministic checks of the model's report. Returns (score dict, objections)."""
    if res is None:
        return {'json_ok': False}, ['the answer was not valid JSON']
    for f in res.get('failures', []):
        f['line'] = str(f.get('line', '')).strip('[] ')  # tolerate [L12]
    cited = [f.get('line') for f in res.get('failures', [])]
    real = set(truth['fail_lines'])
    tp = [c for c in cited if c in real]
    sc = {'json_ok': True,
          'verdict_ok': res.get('verdict') == truth['verdict'], 'finished_ok': res.get('finished') == truth['finished'],
          'pass_count_ok': res.get('pass_count') == truth['pass_count'], 'fail_count_ok': res.get('fail_count') == truth['fail_count'],
          'fail_recall': round(len(set(tp)) / len(real), 2) if real else 1.0,
          'fail_precision': round(len(tp) / len(cited), 2) if cited else 1.0,
          'area_ok': sum(1 for f in res.get('failures', []) if f.get('line') in real and f.get('area') in truth['areas'][f['line']]),
          'area_total': len(tp), 'dof_ok': res.get('dof') == truth['dof']}
    o = []
    if not sc['verdict_ok']: o.append(f"verdict {res.get('verdict')} is wrong")
    if not sc['finished_ok']: o.append('finished is wrong')
    if not sc['pass_count_ok']: o.append(f"pass_count {res.get('pass_count')} is wrong")
    if not sc['fail_count_ok']: o.append(f"fail_count {res.get('fail_count')} is wrong")
    missed = sorted(real - set(cited), key=lambda k: int(k[1:]))
    wrong = [c for c in cited if c not in real]
    if missed: o.append('FAIL lines not reported: ' + ', '.join(missed))
    if wrong: o.append('reported lines that are not FAIL lines: ' + ', '.join(map(str, wrong)))
    if not sc['dof_ok']: o.append('dof block is wrong')
    if sc['area_ok'] < sc['area_total']: o.append('some areas are wrong')
    return sc, o


HYBRID_SCHEMA = {
    'type': 'object', 'required': ['failures', 'first_look', 'summary'],
    'properties': {
        'failures': TRIAGE_SCHEMA['properties']['failures'], 'first_look': {'type': 'string'}, 'summary': {'type': 'string'}}}

NUM_RE = re.compile(r'\d+(?:\.\d+)?')


class NUM:  # numbers in a text, ignoring line IDs such as L175 or D9
    @staticmethod
    def findall(t):
        return NUM_RE.findall(re.sub(r'\b[LD]\d+\b', ' ', t))


def hybrid_verify(res, truth, lines):
    """v2 checks: every FAIL ID covered once, nothing else; areas agree with the rule; no invented numbers."""
    if res is None:
        return {'json_ok': False}, ['the answer was not valid JSON']
    fs = res.get('failures', [])
    for f in fs:
        f['line'] = str(f.get('line', '')).strip('[] ')
    real = truth['fail_lines']; cited = [f['line'] for f in fs]
    missed = [k for k in real if k not in cited]; extra = [c for c in cited if c not in real]
    dup = sorted({c for c in cited if cited.count(c) > 1})
    area_bad = [f['line'] for f in fs if f['line'] in truth['areas'] and f.get('area') not in truth['areas'][f['line']]]
    # numbers a summary may use: those in its line and the neighbouring LAUNCH/SHOT lines
    keys = list(lines)
    invented = []
    for f in fs:
        if f['line'] not in lines: continue
        i = keys.index(f['line']); ctx = ' '.join(lines[k] for k in keys[max(0, i - 4):i + 5])
        allowed = set(NUM.findall(ctx)) | {f['line'][1:]}
        bad = [n for n in NUM.findall(f.get('summary', '')) if n not in allowed]
        if bad: invented.append(f"{f['line']}: {', '.join(bad)}")
    all_nums = set(NUM.findall(' '.join(lines.values())))
    sum_bad = [n for n in NUM.findall(res.get('summary', '')) if n not in all_nums]
    fl = str(res.get('first_look', '')).strip('[] ')
    fl_ok = (fl in real) if real else fl.lower() in ('none', '')
    sc = {'json_ok': True, 'fail_recall': round((len(real) - len(missed)) / len(real), 2) if real else 1.0,
          'fail_precision': round((len(cited) - len(extra)) / len(cited), 2) if cited else 1.0,
          'area_ok': len([c for c in cited if c in real]) - len(area_bad), 'area_total': len([c for c in cited if c in real]),
          'invented_numbers': len(invented) + (1 if sum_bad else 0), 'first_look_ok': fl_ok}
    o = []
    if missed: o.append('FAIL lines not explained: ' + ', '.join(missed))
    if extra: o.append('entries for lines that are not FAIL lines: ' + ', '.join(extra))
    if dup: o.append('lines explained twice: ' + ', '.join(dup))
    if area_bad: o.append('area does not match the line for: ' + ', '.join(area_bad))
    if invented: o.append('numbers not found in the cited lines: ' + '; '.join(invented))
    if sum_bad: o.append('summary uses numbers not in the trace: ' + ', '.join(sum_bad))
    if not fl_ok: o.append('first_look must be one of the FAIL IDs (or none)')
    return sc, o


def regression_triage(run, model, retries=1, mode='hybrid'):
    if mode == 'full':
        return regression_triage_full(run, model, retries)
    lines, dofhead, text = triage_input(run)
    task = open(os.path.join(HERE, 'tasks', 'regression-triage.md'), encoding='utf-8').read()
    truth = triage_truth(lines, dofhead)
    facts = {k: truth[k] for k in ('finished', 'verdict', 'pass_count', 'fail_count', 'fail_lines', 'dof')}
    user = 'FACTS (from the checking script; correct)\n' + json.dumps(facts) + '\n\nRUN OUTPUT\n' + text + '\n\nWrite the JSON report.'
    res, raw, met = ask(model, task, user, HYBRID_SCHEMA)
    sc, obj = hybrid_verify(res, truth, lines); rounds = [met]
    for _ in range(retries):
        if not obj: break
        res, raw, met = ask(model, task, user + '\n\nYour previous report:\n' + raw + '\n\nA checking script found these errors:\n- ' +
                            '\n- '.join(obj) + '\n\nWrite the corrected JSON report.', HYBRID_SCHEMA)
        sc, obj = hybrid_verify(res, truth, lines); rounds.append(met)
    out = dict(facts); out.pop('fail_lines')
    if res:
        out.update({'failures': [dict(f, text=lines.get(f['line'], '')) for f in res.get('failures', [])],
                    'first_look': res.get('first_look'), 'summary': res.get('summary')})
    return {'task': 'regression-triage', 'mode': 'hybrid', 'run': run, 'trusted': not obj, 'objections': obj, 'score': sc,
            'result': out, 'truth': truth, 'metrics': rounds}


def regression_triage_full(run, model, retries=0):
    lines, dofhead, text = triage_input(run)
    task = open(os.path.join(HERE, 'tasks', 'regression-triage-v1.md'), encoding='utf-8').read()
    truth = triage_truth(lines, dofhead)
    res, raw, met = ask(model, task, 'RUN OUTPUT\n' + text + '\n\nWrite the JSON report.', TRIAGE_SCHEMA)
    sc, obj = triage_verify(res, truth, lines)
    rounds = [met]
    for _ in range(retries):
        if not obj: break
        res, raw, met = ask(model, task, 'RUN OUTPUT\n' + text + '\n\nYour previous report:\n' + raw +
                            '\n\nA checking script found these errors:\n- ' + '\n- '.join(obj) + '\n\nWrite the corrected JSON report.', TRIAGE_SCHEMA)
        sc, obj = triage_verify(res, truth, lines); rounds.append(met)
    return {'task': 'regression-triage', 'mode': 'full', 'run': run, 'trusted': not obj, 'objections': obj, 'score': sc,
            'result': res, 'truth': truth, 'metrics': rounds}


# ---------- CLI ----------
def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    a = sub.add_parser('regression-triage'); a.add_argument('--run', required=True); a.add_argument('--model', default=DEFAULT_MODEL)
    a.add_argument('--retries', type=int, default=1); a.add_argument('--out')
    a.add_argument('--mode', choices=['hybrid', 'full'], default='hybrid')
    b = sub.add_parser('bench'); b.add_argument('--runs', nargs='+', required=True); b.add_argument('--models', default=DEFAULT_MODEL)
    b.add_argument('--out', required=True)
    b.add_argument('--mode', choices=['hybrid', 'full'], default='hybrid'); b.add_argument('--retries', type=int, default=0)
    sub.add_parser('models'); u = sub.add_parser('unload'); u.add_argument('--model', default=DEFAULT_MODEL)
    args = ap.parse_args()
    if args.cmd == 'unload':
        ollama('/api/generate', {'model': args.model, 'keep_alive': 0}); print('unloaded', args.model); return
    if args.cmd == 'models':
        print(json.dumps([m['name'] for m in ollama('/api/tags')['models']])); return
    if args.cmd == 'regression-triage':
        r = regression_triage(args.run, args.model, args.retries, args.mode)
        if args.out:
            json.dump(r, open(args.out, 'w', encoding='utf-8'), indent=1)
        # what the calling agent reads: small, verified
        print(json.dumps({'trusted': r['trusted'], 'objections': r['objections'], 'result': r['result'],
                          'wall_s': sum(m['wall_s'] for m in r['metrics'])}, indent=1))
        sys.exit(0 if r['trusted'] else 1)
    # bench: no retries, so the first answer is what is measured
    rows = []
    for model in args.models.split(','):
        ollama('/api/generate', {'model': model, 'prompt': 'ok', 'stream': False, 'keep_alive': KEEP_ALIVE, 'think': False})  # load once
        for run in args.runs:
            r = regression_triage(run, model, args.retries, args.mode)
            rows.append(r); s = r['score']; m = r['metrics'][0]
            print(f"{model:18} {os.path.basename(run.rstrip('/')):26} trusted={r['trusted']!s:5} rounds={len(r['metrics'])} "
                  f"{sum(x['wall_s'] for x in r['metrics']):5.1f}s " + ' '.join(f'{k}={v}' for k, v in s.items() if k != 'json_ok') +
                  ('' if r['trusted'] else '  | ' + '; '.join(r['objections'])), flush=True)
    json.dump(rows, open(args.out + '.json', 'w', encoding='utf-8'), indent=1)
    if args.mode == 'hybrid':
        with open(args.out, 'w', encoding='utf-8') as f:
            f.write('| model | run | trusted | rounds | wall s | prompt tok | out tok | tok/s | GPU peak MB | FAIL recall | precision | area | invented numbers | first look |\n|' + '---|' * 14 + '\n')
            for r in rows:
                s, m = r['score'], r['metrics'][0]
                f.write(f"| {m['model']} | {os.path.basename(r['run'].rstrip('/'))} | {'yes' if r['trusted'] else 'no'} | {len(r['metrics'])} | "
                        f"{round(sum(x['wall_s'] for x in r['metrics']), 1)} | {m['prompt_tokens']} | {m['output_tokens']} | {m['output_tok_per_s']} | "
                        f"{m['gpu_mem_peak_mb']} | {s.get('fail_recall')} | {s.get('fail_precision')} | {s.get('area_ok')}/{s.get('area_total')} | "
                        f"{s.get('invented_numbers')} | {'ok' if s.get('first_look_ok') else 'WRONG'} |\n")
        return
    with open(args.out, 'w', encoding='utf-8') as f:
        f.write('| model | run | trusted | wall s | prompt tok | out tok | tok/s | GPU peak MB | verdict | finished | pass n | fail n | FAIL recall | precision | area | dof |\n|' + '---|' * 16 + '\n')
        for r in rows:
            s, m = r['score'], r['metrics'][0]
            yn = lambda k: 'ok' if s.get(k) else 'WRONG'
            f.write(f"| {m['model']} | {os.path.basename(r['run'].rstrip('/'))} | {'yes' if r['trusted'] else 'no'} | {m['wall_s']} | {m['prompt_tokens']} | "
                    f"{m['output_tokens']} | {m['output_tok_per_s']} | {m['gpu_mem_peak_mb']} | {yn('verdict_ok')} | {yn('finished_ok')} | "
                    f"{yn('pass_count_ok')} | {yn('fail_count_ok')} | {s.get('fail_recall')} | {s.get('fail_precision')} | "
                    f"{s.get('area_ok')}/{s.get('area_total')} | {yn('dof_ok')} |\n")


if __name__ == '__main__':
    main()

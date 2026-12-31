"""DOF chain check (VPX -> B2S -> DOF), software only: no cabinet hardware is involved.

  python -I dof-chain.py listen <out.jsonl> <stopfile>     record DOF's ArtNet output (UDP 6454) until stopfile exists
  python -I dof-chain.py report <trace.txt> <out.jsonl> <cabinet-events.json> <report.md> [DirectOutput.log]

The harness's cabinet step logs "CABEVENT <code> <seconds since midnight>" for each event it sends through B2S. An event
passes when DOF's output (any ArtNet channel) rises within 0.8 s of it. Events with no lighting effect in the table's
row are listed apart: they reach DOF but have nothing to show on the LED toys (solenoid-only or unused here).
"""
import json, os, re, socket, sys, time


def since_midnight():
    t = time.localtime()
    return t.tm_hour * 3600 + t.tm_min * 60 + t.tm_sec + (time.time() % 1)


def listen(out, stop):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.bind(('127.0.0.1', 6454))  # this PC only: no firewall prompt
    s.settimeout(0.5)
    last, n = None, 0
    with open(out, 'w') as f:
        while not os.path.exists(stop):
            try:
                pkt, _ = s.recvfrom(1024)
            except socket.timeout:
                continue
            if not pkt.startswith(b'Art-Net\0') or len(pkt) < 18:
                continue
            data = pkt[18:18 + int.from_bytes(pkt[16:18], 'big')]
            if data != last:
                f.write(json.dumps({'t': round(since_midnight(), 3), 'd': data.hex()}) + '\n')
                last, n = data, n + 1
    print(n, 'frames')


def report(trace, frames_path, events_path, out, doflog=None):
    tr = open(trace, encoding='utf-8', errors='replace').read()
    sent = [(int(m.group(1)), float(m.group(2))) for m in re.finditer(r'^CABEVENT (\d+) ([\d.]+)', tr, re.M)]
    b2s = re.search(r'^(PASS|FAIL) B2S Server is running.*$', tr, re.M)
    frames = [json.loads(l) for l in open(frames_path)] if os.path.exists(frames_path) else []
    frames = [(f['t'], bytes.fromhex(f['d'])) for f in frames]
    ev = json.load(open(events_path))
    row30 = ev['dof']['directoutputconfig30']
    live = os.environ.get('DOF_LIVE_INI')   # the row DOF really used (Gemstone's is hand-made)
    if live and os.path.exists(live):
        row30 = next((l for l in open(live, encoding='latin1') if l.startswith(row30.split(',')[0] + ',')), row30)
    names = {e['code']: e['name'] for e in ev['events']}
    names.update({p['part']: f"part {p['name']} ({p['kind']})" for p in ev['parts']})
    rows, counts = [], {'PASS': 0, 'FAIL': 0, 'no LED effect': 0, 'unexpected': 0}
    for code, t in sent:
        before = [d for ft, d in frames if ft <= t]
        base = before[-1] if before else bytes(512)
        rose = any(any(b > (base[i] if i < len(base) else 0) + 10 for i, b in enumerate(d)) for ft, d in frames if t < ft <= t + 0.8)
        mapped = re.search(rf'\bE{code if code >= 400 else code + 100}\b', row30) is not None
        r = ('PASS' if rose else 'FAIL') if mapped else ('unexpected' if rose else 'no LED effect')
        counts[r] += 1
        rows.append(f'| E{code} | {names.get(code, "")} | {"yes" if mapped else "no"} | {r} |')
    log = ''
    if doflog and os.path.exists(doflog):
        L = open(doflog, encoding='utf-8', errors='replace').read()
        keep = [l for l in L.splitlines() if re.search(r'(?i)rom|table config|ledcontrol|exception|error|warning|artnet|cabinet config|global config|no config', l)]
        log = '\n'.join(keep[:40])
    ok = b2s and b2s.group(1) == 'PASS' and counts['FAIL'] == 0 and counts['PASS'] > 0
    md = [f'# DOF chain check (software integration, no cabinet hardware)', '',
          f'Result: **{"PASS" if ok else "FAIL"}**: {counts["PASS"]} events lit DOF outputs, {counts["FAIL"]} mapped events showed nothing, '
          f'{counts["no LED effect"]} have no LED effect in this table\'s row, {counts["unexpected"]} lit without a mapping.', '',
          f'- B2S: {b2s.group(0) if b2s else "no B2S line in the trace"}',
          f'- ArtNet frames recorded: {len(frames)}', f'- Events sent: {len(sent)}', '',
          'Physical cabinet output (solenoids, shaker, real LED strips) is not tested here.', '',
          '| Event | Name | LED effect mapped | Result |', '|---|---|---|---|', *rows]
    if log:
        md += ['', '## DirectOutput.log (relevant lines)', '', '```', log, '```']
    open(out, 'w', encoding='utf-8').write('\n'.join(md) + '\n')
    print(md[2])
    return 0 if ok else 1


if __name__ == '__main__':
    if sys.argv[1] == 'listen':
        listen(sys.argv[2], sys.argv[3])
    else:
        sys.exit(report(*sys.argv[2:]))

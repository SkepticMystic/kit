#!/usr/bin/env python3
"""Summarise out/ssr-pair/*.json for m-2: per type alloc/CPU deltas of branch vs base next to the A/A of the same fixture."""
import json, math, sys, os
D = 'out/ssr-pair'
def load(a, b):
    p = f'{D}/{a}-vs-{b}.json'
    return json.load(open(p)) if os.path.exists(p) else None
def pc(r): return (r - 1) * 100
def rows(d): return {r['type']: r for r in d['rows']}
def fmt(x): return f'{x:+.1f}%'
def gm(xs): return math.exp(sum(math.log(x) for x in xs) / len(xs))

def table(aa_runs, run, title):
    out = [f'### {title}', '']
    aa = [rows(x) for x in aa_runs if x]
    r = rows(run)
    out.append('| type | resp | alloc KB base→B | alloc Δ | A/A alloc | mut. median Δ | A/A median | paired med [IQR] | gens (B/A range) | A/A gens |')
    out.append('|---|---|--:|--:|--:|--:|--:|--:|--:|--:|')
    for name in [x['type'] for x in run['rows']]:
        x = r[name]
        a_alloc = ' / '.join(fmt(pc(a[name]['alloc']['ratio'])) for a in aa)
        a_med = ' / '.join(fmt(pc(a[name]['median']['ratio'])) for a in aa)
        a_gen = ' ; '.join(f"{pc(min(a[name]['gen_ratios'])):+.0f}..{pc(max(a[name]['gen_ratios'])):+.0f}" for a in aa[:1])
        gr = x['gen_ratios']
        out.append(f"| {name} | {x['resp']} | {x['alloc'][run['A']]/1024:.1f}→{x['alloc'][run['B']]/1024:.1f} | {fmt(pc(x['alloc']['ratio']))} | {a_alloc} | {fmt(pc(x['median']['ratio']))} | {a_med} | {fmt(pc(x['paired']['median']))} [{fmt(pc(x['paired']['p25']))},{fmt(pc(x['paired']['p75']))}] | {pc(min(gr)):+.0f}..{pc(max(gr)):+.0f}% | {a_gen}% |")
    s = run['summary']
    saa = [x['summary'] for x in aa_runs if x]
    out.append('')
    out.append(f"gmean (19 types) B/A: alloc {fmt(pc(s['alloc']))} (A/A {' / '.join(fmt(pc(z['alloc'])) for z in saa)}), mutator median {fmt(pc(s['median']))} (A/A {' / '.join(fmt(pc(z['median'])) for z in saa)}), paired {fmt(pc(s['paired']))} (A/A {' / '.join(fmt(pc(z['paired'])) for z in saa)}), per-generation gmean {fmt(pc(min(s['gens'])))}..{fmt(pc(max(s['gens'])))} (A/A {' ; '.join(fmt(pc(min(z['gens'])))+'..'+fmt(pc(max(z['gens']))) for z in saa)}); responses: {sum(1 for x in run['rows'] if x['resp'].startswith('same'))}/{len(run['rows'])} identical; major-GC windows set aside {s['alloc_windows_excluded']}")
    out.append('')
    return '\n'.join(out)
# A/A run 2 of the stock fixture was run inverted (base2 as A): invert its ratios so both read base2/base
def invert(d):
    import copy
    d = copy.deepcopy(d)
    for r in d['rows']:
        for k in ('alloc', 'median', 'min'): r[k]['ratio'] = 1 / r[k]['ratio']
        r['paired'] = {k: 1 / v for k, v in r['paired'].items()}; r['paired']['p25'], r['paired']['p75'] = r['paired']['p75'], r['paired']['p25']
        r['gen_ratios'] = [1 / g for g in r['gen_ratios']]
    s = d['summary']
    for k in ('alloc', 'min', 'median', 'paired'): s[k] = 1 / s[k]
    s['gens'] = [1 / g for g in s['gens']]
    return d
if __name__ == '__main__':
    BR = 'action-json-check-method-first memo-param-matchers resolve-route-static-id ssr-relative-prefix remote-arg-revivers-once csp-lazy-nonce csp-format-directives-once csp-lazy-source-sets'.split()
    CSP = 'csp-lazy-nonce csp-format-directives-once csp-lazy-source-sets'.split()
    aa = [load('base', 'base2'), invert(load('base2', 'base'))]
    out = ['## Stock fixture (CSP mode auto, enforced + report-only, paths.relative false): A/A = base2/base, two runs (second run in inverted order)', '']
    for b in BR: out.append(table(aa, load('base', b), f'{b}: base → branch'))
    for v in ['none', 'nonce', 'hash', 'reportonly']:
        out.append(f'## CSP variant `{v}`')
        a = [load(f'base-{v}', f'base2-{v}')]
        for b in CSP: out.append(table(a, load(f'base-{v}', f'{b}-{v}'), f'{b} [{v}]: base → branch'))
    out.append('## `paths.relative: true` variant')
    a = [load('base-rel', 'base2-rel')]
    for b in ['ssr-relative-prefix', 'resolve-route-static-id']: out.append(table(a, load('base-rel', f'{b}-rel'), f'{b} [rel]: base → branch'))
    open('mine/ssr-tables.md', 'w').write('\n'.join(out))


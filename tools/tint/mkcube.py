import colorsys, sys
a = float(sys.argv[1]); N = 33
# hsl(272 85% 62%) -> rgb
P = colorsys.hls_to_rgb(272/360, .62, .85)
lum = lambda c: .3*c[0] + .59*c[1] + .11*c[2]          # W3C compositing spec
def clip(c):
    l = lum(c); n = min(c); x = max(c)
    if n < 0: c = [l + (v - l) * l / (l - n) for v in c]
    if x > 1: c = [l + (v - l) * (1 - l) / (x - l) for v in c]
    return c
def setlum(c, l): d = l - lum(c); return clip([v + d for v in c])
out = ['TITLE "hozeh tint"', f'LUT_3D_SIZE {N}']
for b in range(N):
    for g in range(N):
        for r in range(N):
            B = [r/(N-1), g/(N-1), b/(N-1)]
            C = setlum(P, lum(B))                       # mix-blend-mode: color
            o = [(1-a)*B[i] + a*C[i] for i in range(3)] # layer opacity a
            out.append(' '.join(f'{min(1,max(0,v)):.6f}' for v in o))
open('tint.cube', 'w').write('\n'.join(out) + '\n'); print('P', [round(v,4) for v in P])

// Banner: a request runs through an AI system and the model answers with my
// name, one token at a time. Usage: node scripts/build-banner.js
const fs = require('fs');
const path = require('path');
const { THEMES, r1, text, textPath, textWidth, kf, svg } = require('./lib/draw');

const W = 900;
const H = 312;
const T = 8; // seconds per loop
const Y = 58;
const X = [70, 222, 374, 526, 678, 830];
const LABELS = ['user', 'api', 'agent', 'retrieval', 'llm', 'response'];
// When the request reaches and leaves each stage, in % of the loop.
const IN = [0, 10, 17, 28, 38, 49];
const OUT = [6, 13, 24, 34, 45, 66];
const TOKENS = ['Sh', 'rin', 'ivas', ' Bh', 'ong'];

function build(theme) {
    const c = X.map((_, i) => theme.ramp(i / 5));
    const css = [];
    const body = [];
    const anim = (name, extra = '') => `animation:${name} ${T}s linear infinite${extra}`;

    // Ambient motion, so the system never looks switched off between requests.
    css.push('@keyframes flow{to{stroke-dashoffset:-14}}.flow{animation:flow 1.4s linear infinite}');
    css.push('@keyframes turn{to{transform:rotate(360deg)}}.turn{transform-origin:0 0;animation:turn 14s linear infinite}');
    css.push('@keyframes sway{from{transform:rotate(-9deg)}to{transform:rotate(9deg)}}.sway{transform-origin:0 0;animation:sway 5s ease-in-out infinite alternate}');
    css.push('@keyframes breathe{from{opacity:1}to{opacity:.3}}@keyframes blink{50%{opacity:0}}.blink{animation:blink 1.1s steps(1) infinite}');

    // Wires, and the request travelling along each one.
    for (let i = 0; i < 5; i++) {
        const a = X[i] + 48;
        const b = X[i + 1] - 48;
        body.push(`<path d="M${a} ${Y}H${b}" stroke="${theme.line}" stroke-width="1.5"/>`);
        body.push(`<path class="flow motion" d="M${a} ${Y}H${b}" stroke="${c[i]}" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.01 13.99" opacity=".7"/>`);
        body.push(`<g class="motion"><g class="p${i}" opacity="0"><path d="M-16 0H0" stroke="${c[i + 1]}" stroke-width="3" stroke-linecap="round" opacity=".45"/><circle r="4.5" fill="${c[i + 1]}"/></g></g>`);
        css.push(kf(`p${i}`, [
            [0, `opacity:0;transform:translate(${a}px,${Y}px)`],
            [OUT[i], `opacity:0;transform:translate(${a}px,${Y}px)`],
            [OUT[i] + 0.6, `opacity:1;transform:translate(${a + 9}px,${Y}px)`],
            [IN[i + 1] - 0.6, `opacity:1;transform:translate(${b - 7}px,${Y}px)`],
            [IN[i + 1], `opacity:0;transform:translate(${b}px,${Y}px)`],
            [100, `opacity:0;transform:translate(${b}px,${Y}px)`],
        ]));
        css.push(`.p${i}{${anim(`p${i}`)}}`);
    }

    // Each stage rests slightly dimmed and brightens while it is working.
    const stage = (i, inner) => {
        const start = Math.max(0.1, IN[i]);
        css.push(kf(`s${i}`, [[0, `opacity:${i ? 0.8 : 1}`], [start, `opacity:${i ? 0.8 : 1}`], [start + 1.5, 'opacity:1'], [OUT[i], 'opacity:1'], [OUT[i] + 8, 'opacity:.8'], [100, 'opacity:.8']]));
        css.push(`.s${i}{${anim(`s${i}`)}}`);
        body.push(`<g transform="translate(${X[i]} ${Y})"><g class="s${i}">${inner}</g></g>`);
        body.push(text(LABELS[i], X[i], Y + 62, 13, theme.muted, { anchor: 'middle' }));
    };

    // user: a message being typed
    css.push(kf('type', [[0, 'transform:scaleX(0)'], [5, 'transform:scaleX(1)'], [100, 'transform:scaleX(1)']]));
    css.push(`.type{transform-origin:-24px 0;${anim('type')}}`);
    stage(0, `<path d="M-28 -25H28a9 9 0 0 1 9 9V9a9 9 0 0 1 -9 9H-14L-25 28V18H-28a9 9 0 0 1 -9 -9V-16a9 9 0 0 1 9 -9Z" fill="none" stroke="${c[0]}" stroke-width="2" stroke-linejoin="round"/>
<g class="type" stroke="${c[0]}" stroke-width="4" stroke-linecap="round"><path d="M-22 -10H20"/><path d="M-22 3H4"/></g><path class="blink" d="M13 -2V8" stroke="${c[0]}" stroke-width="2.5" stroke-linecap="round"/>`);

    // api: braces open to let the request through
    const push = (name, dx) => css.push(kf(name, [[0, 'transform:none'], [IN[1], 'transform:none'], [IN[1] + 1.5, `transform:translateX(${dx}px)`], [OUT[1], `transform:translateX(${dx}px)`], [OUT[1] + 3, 'transform:none'], [100, 'transform:none']]), `.${name}{${anim(name)}}`);
    push('bl', -7);
    push('br', 7);
    stage(1, `<path class="bl" fill="${c[1]}" d="${textPath('{', -23, 16, 56, 'mono', 'middle')}"/><path class="br" fill="${c[1]}" d="${textPath('}', 23, 16, 56, 'mono', 'middle')}"/>
<g stroke="${c[1]}" stroke-width="4" stroke-linecap="round"><path d="M-9 -11H-5M2 -11H10M-9 0H-3M4 0H8M-9 11H-6M1 11H10"/></g>`);

    // agent: plan, act, observe, repeat
    css.push(kf('spin', [[0, 'transform:rotate(0)'], [IN[2], 'transform:rotate(0)'], [OUT[2], 'transform:rotate(720deg)'], [100, 'transform:rotate(720deg)']]));
    css.push(`.spin{transform-origin:0 0;${anim('spin')}}`);
    const arc = [0, 120, 240].map((deg) => {
        const p = (a, r = 26) => [r1(r * Math.cos((a * Math.PI) / 180)), r1(r * Math.sin((a * Math.PI) / 180))].join(' ');
        return `<path d="M${p(deg - 70)}A26 26 0 0 1 ${p(deg + 8)}" fill="none" stroke="${c[2]}" stroke-width="2.5" stroke-linecap="round"/><circle cx="${p(deg + 28).split(' ')[0]}" cy="${p(deg + 28).split(' ')[1]}" r="6" fill="${c[2]}"/>`;
    }).join('');
    stage(2, `<g class="turn"><g class="spin">${arc}</g></g><circle r="7" fill="none" stroke="${c[2]}" stroke-width="2.5"/>`);

    // retrieval: nearest neighbours of a query in embedding space
    const pts = [];
    for (let i = 1; i <= 30; i++) {
        const a = i * 2.39996;
        const rad = 6.2 * Math.sqrt(i) + 3 * Math.sin(i * 5.1);
        pts.push([rad * Math.cos(a) * 1.12, rad * Math.sin(a) * 0.92]);
    }
    const q = [5, -3];
    const near = [...pts].filter((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 7).sort((a, b) => Math.hypot(a[0] - q[0], a[1] - q[1]) - Math.hypot(b[0] - q[0], b[1] - q[1])).slice(0, 5);
    css.push(kf('ring', [[0, 'transform:scale(.1);opacity:0'], [IN[3], 'transform:scale(.1);opacity:0'], [IN[3] + 0.5, 'transform:scale(.2);opacity:1'], [IN[3] + 5, 'transform:scale(1);opacity:0'], [100, 'transform:scale(1);opacity:0']]));
    css.push(`.ring{transform-origin:${q[0]}px ${q[1]}px;${anim('ring')}}`);
    css.push(kf('knn', [[0, 'opacity:.35'], [IN[3] + 1.5, 'opacity:.35'], [IN[3] + 3.5, 'opacity:1'], [100, 'opacity:1']]), `.knn{${anim('knn')}}`);
    stage(3, `<g class="sway">${pts.map((p) => `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="${near.includes(p) ? 3.6 : 2.1}" fill="${near.includes(p) ? c[3] : theme.muted}"${near.includes(p) ? '' : ' opacity=".6"'}/>`).join('')}
<path class="knn" d="${near.map((p) => `M${q[0]} ${q[1]}L${r1(p[0])} ${r1(p[1])}`).join('')}" stroke="${c[3]}" stroke-width="1.8"/><circle cx="${q[0]}" cy="${q[1]}" r="4.6" fill="${theme.fg}"/>
<g class="motion"><circle class="ring" opacity="0" cx="${q[0]}" cy="${q[1]}" r="38" fill="none" stroke="${c[3]}" stroke-width="2"/></g></g>`);

    // llm: attention between two rows of tokens
    const col = [-32, -19.2, -6.4, 6.4, 19.2, 32];
    const weights = [[0, 0, 3], [1, 0, 1.2], [1, 2, 2], [2, 1, 1], [2, 4, 1.4], [3, 2, 2.6], [3, 5, 1.2], [4, 3, 1.6], [5, 3, 1], [5, 5, 3], [0, 3, 1], [4, 1, 1]];
    css.push(kf('att', [[0, 'opacity:1'], [IN[4], 'opacity:1'], [IN[4] + 0.6, 'opacity:.1'], [IN[4] + 2.4, 'opacity:1'], [100, 'opacity:1']]));
    stage(4, weights.map(([a, b, w], k) => {
        css.push(`.a${k}{${anim('att')};animation-delay:${r1((k % 6) * 0.1)}s}`);
        return `<g style="animation:breathe ${r1(1.3 + (k % 5) * 0.35)}s ease-in-out ${r1(-k * 0.4)}s infinite alternate"><path class="a${k}" d="M${col[a]} 22C${col[a]} 2 ${col[b]} -2 ${col[b]} -22" fill="none" stroke="${c[4]}" stroke-width="${w}"/></g>`;
    }).join('') + col.map((x) => `<circle cx="${x}" cy="-24" r="4.2" fill="${c[4]}"/><circle cx="${x}" cy="24" r="4.2" fill="${c[4]}"/>`).join(''));

    // response: the same bubble, mirrored, filling up with tokens
    const chips = [[-27, -16, 13], [-11, -16, 21], [13, -16, 14], [-27, -2, 22], [-2, -2, 15]];
    stage(5, `<path d="M28 -25H-28a9 9 0 0 0 -9 9V9a9 9 0 0 0 9 9H14L25 28V18H28a9 9 0 0 0 9 -9V-16a9 9 0 0 0 -9 -9Z" fill="none" stroke="${c[5]}" stroke-width="2" stroke-linejoin="round"/>
${chips.map(([x, y, w], k) => `<rect class="k${k}" x="${x}" y="${y}" width="${w}" height="10" rx="2.5" fill="${theme.ramp(k / 4)}"/>`).join('')}`);

    // The answer. Token k is emitted at the same moment its chip appears.
    const size = 91;
    const full = textWidth(TOKENS.join(''), size, 'display');
    let x = (W - full) / 2;
    const base = 236;
    TOKENS.forEach((tok, k) => {
        const at = IN[5] + 1.5 + k * 3;
        const w = textWidth(tok, size, 'display');
        const lead = tok.startsWith(' ') ? textWidth(' ', size, 'display') : 0;
        const color = theme.ramp(k / 4);
        css.push(kf(`k${k}`, [[0, 'opacity:1'], [IN[5] - 3, 'opacity:1'], [IN[5] - 1, 'opacity:.12'], [at, 'opacity:.12'], [at + 0.8, 'opacity:1'], [100, 'opacity:1']]), `.k${k}{${anim(`k${k}`)}}`);
        css.push(kf(`h${k}`, [[0, 'opacity:.27'], [at, 'opacity:.27'], [at + 0.8, 'opacity:.55'], [at + 14, 'opacity:.27'], [80 + k * 2.5, 'opacity:.27'], [84 + k * 2.5, 'opacity:.48'], [90 + k * 2.4, 'opacity:.27'], [100, 'opacity:.27']]), `.h${k}{${anim(`h${k}`)}}`);
        css.push(`.n${k}{animation:ink .35s ease-out ${r1((at / 100) * T)}s both}`);
        body.push(`<rect class="h${k}" x="${r1(x + lead + 1)}" y="${base - 80}" width="${r1(w - lead - 2 + (k === TOKENS.length - 1 ? 5 : 0))}" height="104" rx="7" fill="${color}" opacity=".27"/>`);
        body.push(`<path class="n${k}" fill="${theme.fg}" d="${textPath(tok, x, base, size, 'display')}"/>`);
        x += w;
    });
    css.push('@keyframes ink{from{opacity:.22}to{opacity:1}}');

    const left = (W - full) / 2 + 1;
    body.push(text('Applied AI + full-stack developer', left, 294, 17, theme.fg));
    body.push(text('RAG · agents · real-time systems', W - left + 4, 294, 17, theme.muted, { anchor: 'end' }));

    return svg({
        width: W, height: H, css: css.join('\n'), body: body.join('\n'),
        title: 'Shrinivas Bhong, applied AI and full-stack developer',
        desc: 'A request travels from user to API, agent, retrieval and language model. The response streams out token by token and spells Shrinivas Bhong.',
    });
}

const out = path.join(__dirname, '..', 'assets');
fs.mkdirSync(out, { recursive: true });
for (const theme of Object.values(THEMES)) {
    const file = path.join(out, `banner-${theme.name}.svg`);
    fs.writeFileSync(file, build(theme));
    console.log(path.basename(file), fs.statSync(file).size);
}

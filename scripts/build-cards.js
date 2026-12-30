// Project cards. Each one acts out what the project does.
// Usage: node scripts/build-cards.js
const fs = require('fs');
const path = require('path');
const { THEMES, r1, text, kf, svg } = require('./lib/draw');

const W = 440;
const H = 256;

const curve = (a, b) => {
    const mx = (a[0] + b[0]) / 2;
    return `M${a[0]} ${a[1]}C${mx} ${a[1]} ${mx} ${b[1]} ${b[0]} ${b[1]}`;
};

function card(theme, { name, line, title, desc, css, body }) {
    return svg({
        width: W, height: H, title, desc, css: css.join('\n'),
        body: `<rect x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" rx="10" fill="${theme.panel}" stroke="${theme.line}" stroke-width="1.5"/>
${body.join('\n')}
${text(name, 24, 208, 25, theme.fg, { font: 'display' })}
${text(line, 24, 234, 12.6, theme.muted)}`,
    });
}

// ArchSync: a service overloads, a collaborator adds a replica, load recovers.
function archsync(theme) {
    const T = 9;
    const anim = (n) => `animation:${n} ${T}s linear infinite`;
    const calm = theme.ramp(0.1);
    const hot = theme.hot;
    const N = { client: [52, 92], lb: [148, 92], a: [258, 40], b: [258, 92], c: [258, 144], db: [374, 66], cache: [374, 118] };
    const edges = [['client', 'lb'], ['lb', 'a'], ['lb', 'b'], ['lb', 'c'], ['a', 'db'], ['b', 'db'], ['b', 'cache'], ['c', 'cache']];
    const css = [
        '@keyframes flow{to{stroke-dashoffset:-22}}',
        '.f{animation:flow .9s linear infinite}.fast{animation-duration:.4s}',
        kf('heat', [[0, 'opacity:0'], [18, 'opacity:0'], [30, 'opacity:1'], [62, 'opacity:1'], [74, 'opacity:0'], [100, 'opacity:0']]),
        `.heat{${anim('heat')}}`,
        kf('pulse', [[0, 'transform:scale(1);opacity:.9'], [100, 'transform:scale(1.55,1.9);opacity:0']]),
        `.pulse{transform-origin:${N.b[0]}px ${N.b[1]}px;animation:pulse 1.1s ease-out infinite}`,
        kf('drop', [[0, 'opacity:0;transform:translate(70px,34px)'], [40, 'opacity:0;transform:translate(70px,34px)'], [43, 'opacity:1;transform:translate(70px,34px)'], [55, 'opacity:1;transform:none'], [95, 'opacity:1;transform:none'], [99, 'opacity:0;transform:none'], [100, 'opacity:0;transform:none']]),
        `.drop{${anim('drop')}}`,
        kf('cur', [[0, 'transform:translate(100px,-70px)'], [30, 'transform:translate(100px,-70px)'], [41, 'transform:translate(70px,34px)'], [43, 'transform:translate(70px,34px)'], [55, 'transform:none'], [64, 'transform:none'], [80, 'transform:translate(100px,-70px)'], [100, 'transform:translate(100px,-70px)']]),
        `.cur{${anim('cur')}}`,
        kf('wire', [[0, 'opacity:0'], [57, 'opacity:0'], [61, 'opacity:1'], [95, 'opacity:1'], [99, 'opacity:0'], [100, 'opacity:0']]),
        `.wire{${anim('wire')}}`,
    ];
    const seg = ([p, q]) => curve([N[p][0] + (p === 'client' ? 22 : 26), N[p][1]], [N[q][0] - 26, N[q][1]]);
    const body = [];
    for (const e of edges) {
        const cls = e.includes('c') ? 'wire' : '';
        body.push(`<g class="${cls}" fill="none"><path d="${seg(e)}" stroke="${theme.line}" stroke-width="1.5"/><path class="f" d="${seg(e)}" stroke="${calm}" stroke-width="5" stroke-linecap="round" stroke-dasharray="0.01 21.99"/></g>`);
    }
    body.push(`<g class="motion"><g class="heat" opacity="0" fill="none">${['lb,b', 'b,db', 'b,cache'].map((e) => `<path class="f fast" d="${seg(e.split(','))}" stroke="${hot}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="0.01 10.99"/>`).join('')}<rect class="pulse" x="${N.b[0] - 26}" y="${N.b[1] - 15}" width="52" height="30" rx="6" stroke="${hot}" stroke-width="2"/></g></g>`);
    const box = (k, color, w = 52) => `<rect x="${N[k][0] - w / 2}" y="${N[k][1] - 15}" width="${w}" height="30" rx="6" fill="${theme.panel}" stroke="${color}" stroke-width="2"/>`;
    const label = (k, s) => text(s, N[k][0], N[k][1] + 4.3, 12, theme.fg, { anchor: 'middle' });
    body.push(`<circle cx="${N.client[0]}" cy="${N.client[1]}" r="22" fill="${theme.panel}" stroke="${calm}" stroke-width="2"/>`, label('client', 'user'));
    for (const [k, s] of [['lb', 'lb'], ['a', 'api'], ['b', 'api'], ['db', 'db'], ['cache', 'cache']]) body.push(box(k, calm), label(k, s));
    body.push(`<g class="motion"><g class="heat" opacity="0"><rect x="${N.b[0] - 26}" y="${N.b[1] - 15}" width="52" height="30" rx="6" fill="${hot}"/>${text('api', N.b[0], N.b[1] + 4.3, 12, theme.name === 'dark' ? theme.bg : '#ffffff', { anchor: 'middle' })}</g></g>`);
    body.push(`<g class="drop">${box('c', theme.ramp(0.5))}${label('c', 'api')}</g>`);
    body.push(`<g class="cur"><path d="M${N.c[0] + 18} ${N.c[1] + 8}l5 17 4 -7 8 -2Z" fill="${theme.ramp(0.5)}" stroke="${theme.panel}" stroke-width="1.5" stroke-linejoin="round"/></g>`);
    return card(theme, {
        name: 'ArchSync', line: 'Sketch a system together, then stress it live.', css, body,
        title: 'ArchSync', desc: 'Animated architecture diagram. Traffic overloads one API node, a collaborator drags in a replica, and the load recovers.',
    });
}

// TraceLoom: spans fill a flamegraph, then the critical path stays lit.
function traceloom(theme) {
    const T = 7;
    const spans = [
        [0, 0, 392, 1], [1, 0, 88, 0], [1, 92, 392, 1], [2, 8, 50, 0], [2, 98, 190, 0], [2, 194, 386, 1],
        [3, 104, 146, 0], [3, 150, 184, 0], [3, 198, 226, 0], [3, 230, 380, 1], [4, 236, 296, 0], [4, 300, 376, 1],
    ];
    const css = [
        kf('dim', [[0, 'opacity:1'], [56, 'opacity:1'], [64, 'opacity:.32'], [96, 'opacity:.32'], [100, 'opacity:1']]),
        `.dim{animation:dim ${T}s linear infinite}`,
        kf('scan', [[0, 'transform:none;opacity:1'], [48, 'transform:translateX(392px);opacity:1'], [51, 'transform:translateX(392px);opacity:0'], [100, 'transform:translateX(392px);opacity:0']]),
        `.scan{animation:scan ${T}s linear infinite}`,
    ];
    css.push('@keyframes glow{from{opacity:1}to{opacity:.72}}.glow{animation:glow .9s ease-in-out infinite alternate}');
    const ghost = spans.map(([row, a, b]) => `<rect x="${24 + a}" y="${24 + row * 29}" width="${b - a}" height="25" rx="3"/>`).join('');
    const cool = [];
    const crit = [];
    spans.forEach(([row, a, b, critical], i) => {
        const s = (a / 392) * 48;
        const e = (b / 392) * 48;
        css.push(kf(`g${i}`, [[0, 'transform:scaleX(0)'], [s, 'transform:scaleX(0)'], [e, 'transform:scaleX(1)'], [100, 'transform:scaleX(1)']]));
        css.push(`.g${i}{transform-origin:${24 + a}px 0;animation:g${i} ${T}s linear infinite}`);
        const fill = critical ? theme.ramp(0.55 + row * 0.11) : theme.ramp(0.04 + row * 0.07);
        (critical ? crit : cool).push(`<rect class="g${i}" x="${24 + a}" y="${24 + row * 29}" width="${b - a}" height="25" rx="3" fill="${fill}"/>`);
    });
    return card(theme, {
        name: 'TraceLoom', line: 'Finds the slow span inside a distributed request.', css,
        body: [`<g fill="${theme.line}" opacity=".35">${ghost}</g>`, `<g class="dim" opacity=".32">${cool.join('')}</g>`, `<g class="glow">${crit.join('')}</g>`, `<g class="motion"><path class="scan" d="M24 18V171" stroke="${theme.fg}" stroke-width="1.5"/></g>`],
        title: 'TraceLoom', desc: 'Animated flamegraph. Spans fill in from left to right, then everything except the critical path dims.',
    });
}

// StrataSearch: real reciprocal rank fusion of two ranked lists (k = 60).
function stratasearch(theme) {
    const T = 8;
    const dense = ['A', 'B', 'C', 'D', 'E'];
    const sparse = ['C', 'B', 'F', 'A', 'G'];
    const score = (d) => [dense, sparse].reduce((s, l) => s + (l.includes(d) ? 1 / (60 + l.indexOf(d) + 1) : 0), 0);
    const fused = [...new Set([...dense, ...sparse])].sort((a, b) => score(b) - score(a)).slice(0, 5);
    const y = (i) => 52 + i * 26;
    const color = (d) => (d === fused[0] ? theme.hot : theme.ramp(0.08 + 0.13 * fused.indexOf(d)));
    const css = [
        kf('draw', [[0, 'stroke-dashoffset:100'], [14, 'stroke-dashoffset:100'], [38, 'stroke-dashoffset:0'], [100, 'stroke-dashoffset:0']]),
        `.draw{stroke-dasharray:100;animation:draw ${T}s ease-in-out infinite}`,
    ];
    css.push('@keyframes run{to{stroke-dashoffset:-20}}.run{animation:run .8s linear infinite}');
    css.push(kf('late', [[0, 'opacity:0'], [38, 'opacity:0'], [44, 'opacity:1'], [96, 'opacity:1'], [100, 'opacity:0']]), `.late{animation:late ${T}s linear infinite}`);
    const pop = (cls, at) => css.push(kf(cls, [[0, 'opacity:0'], [at, 'opacity:0'], [at + 4, 'opacity:1'], [96, 'opacity:1'], [100, 'opacity:0']]), `.${cls}{animation:${cls} ${T}s linear infinite}`);
    const body = [];
    const pill = (cx, i, d, cls, solid) => {
        const kept = fused.includes(d);
        const c = kept ? color(d) : theme.line;
        const ink = theme.name === 'dark' ? theme.bg : '#ffffff';
        return `<g class="${cls}"><rect x="${cx - 41}" y="${y(i) - 10}" width="82" height="20" rx="4" fill="${solid ? c : theme.panel}" stroke="${c}" stroke-width="1.5"/>${text(d, cx - 28, y(i) + 4.4, 12.5, solid ? ink : kept ? theme.fg : theme.muted, { anchor: 'middle' })}<path d="M${cx - 14} ${y(i)}h${[44, 36, 40, 28, 34][i]}" stroke="${solid ? ink : c}" stroke-width="3" stroke-linecap="round" opacity=".55"/></g>`;
    };
    for (const [s, cx] of [['vector', 65], ['fused', 220], ['keyword', 375]]) body.push(text(s, cx, 32, 12.5, theme.muted, { anchor: 'middle' }));
    [...fused].reverse().forEach((d) => {
        const to = y(fused.indexOf(d));
        const line = (x1, i, x2) => `<path class="draw" pathLength="100" d="${curve([x1, y(i)], [x2, to])}" fill="none" stroke="${color(d)}" stroke-width="${d === fused[0] ? 3.5 : 2}"/><g class="late motion"><path class="run" d="${curve([x1, y(i)], [x2, to])}" fill="none" stroke="${color(d)}" stroke-width="${d === fused[0] ? 8 : 5.5}" stroke-linecap="round" stroke-dasharray="0.01 19.99"/></g>`;
        if (dense.includes(d)) body.push(line(106, dense.indexOf(d), 179));
        if (sparse.includes(d)) body.push(line(334, sparse.indexOf(d), 261));
    });
    for (let i = 0; i < 5; i++) {
        pop(`l${i}`, 1 + i * 2);
        pop(`m${i}`, 36 + i * 3);
        body.push(pill(65, i, dense[i], `l${i}`), pill(375, i, sparse[i], `l${i}`), pill(220, i, fused[i], `m${i}`, true));
    }
    return card(theme, {
        name: 'StrataSearch', line: 'Vector and keyword search fused into one ranking.', css, body,
        title: 'StrataSearch', desc: 'Two ranked result lists, vector and keyword, merge into one list by reciprocal rank fusion. A document that was third in vector search finishes first.',
    });
}

// Quantara: the agent graph from its README, including the memory loop.
function quantara(theme) {
    const T = 8;
    const N = { route: [46, 84], discover: [130, 84], sentiment: [226, 48], risk: [226, 120], score: [314, 84], report: [396, 84] };
    const time = { route: 2, discover: 14, sentiment: 28, risk: 30, score: 46, report: 60 };
    const c = { route: 0, discover: 0.2, sentiment: 0.42, risk: 0.42, score: 0.7, report: 1 };
    const css = [];
    const body = [];
    let n = 0;
    css.push('@keyframes idle{from{opacity:.3}to{opacity:1}}');
    const send = (d, from, to, color, dashed) => {
        const id = `e${n++}`;
        css.push(kf(id, [[0, 'stroke-dashoffset:0;opacity:0'], [from, 'stroke-dashoffset:0;opacity:0'], [from + 0.5, 'stroke-dashoffset:0;opacity:1'], [to - 0.5, 'stroke-dashoffset:-98;opacity:1'], [to, 'stroke-dashoffset:-100;opacity:0'], [100, 'stroke-dashoffset:-100;opacity:0']]), `.${id}{animation:${id} ${T}s linear infinite}`);
        body.push(`<path d="${d}" fill="none" stroke="${theme.line}" stroke-width="1.5"${dashed ? ' stroke-dasharray="4 4"' : ''}/><g class="motion"><path class="${id}" opacity="0" pathLength="100" d="${d}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-dasharray="0.01 300"/></g>`);
    };
    for (const [p, q] of [['route', 'discover'], ['discover', 'sentiment'], ['discover', 'risk'], ['sentiment', 'score'], ['risk', 'score'], ['score', 'report']]) {
        send(curve(N[p], N[q]), time[p] + 3, time[q] + 0.5, theme.ramp(c[q]));
    }
    send(`M${N.score[0]} 98C${N.score[0]} 158 ${N.score[0]} 162 ${N.score[0] - 30} 162H${N.route[0] + 30}C${N.route[0]} 162 ${N.route[0]} 158 ${N.route[0]} 98`, 64, 88, theme.ramp(0.7), true);
    for (const [k, [x, y]] of Object.entries(N)) {
        const color = theme.ramp(c[k]);
        css.push(kf(`n${k}`, [[0, 'transform:scale(1)'], [time[k], 'transform:scale(1)'], [time[k] + 2, 'transform:scale(1.35)'], [time[k] + 9, 'transform:scale(1)'], [100, 'transform:scale(1)']]), `.n${k}{transform-origin:${x}px ${y}px;animation:n${k} ${T}s ease-out infinite}`);
        body.push(`<circle cx="${x}" cy="${y}" r="17" fill="${theme.panel}"/><g class="n${k}"><circle cx="${x}" cy="${y}" r="12" fill="${color}" fill-opacity=".25" stroke="${color}" stroke-width="2.2"/><circle cx="${x}" cy="${y}" r="4.5" fill="${color}" style="animation:idle .8s ease-in-out ${r1(-time[k] / 20)}s infinite alternate"/></g>`);
        body.push(text(k, x, y - 22, 12, theme.muted, { anchor: 'middle' }));
    }
    body.push(`<rect x="146" y="153" width="68" height="18" fill="${theme.panel}"/>`, text('memory', 180, 166, 12, theme.muted, { anchor: 'middle' }));
    return card(theme, {
        name: 'Quantara', line: 'Agents that analyse prediction markets together.', css, body,
        title: 'Quantara', desc: 'Animated agent graph. A query is routed to market discovery, then sentiment and risk agents run in parallel, then scoring and a report. Results feed back through memory.',
    });
}

const out = path.join(__dirname, '..', 'assets');
fs.mkdirSync(out, { recursive: true });
for (const theme of Object.values(THEMES)) {
    for (const make of [archsync, traceloom, stratasearch, quantara]) {
        const file = path.join(out, `${make.name}-${theme.name}.svg`);
        fs.writeFileSync(file, make(theme));
        console.log(path.basename(file), fs.statSync(file).size);
    }
}

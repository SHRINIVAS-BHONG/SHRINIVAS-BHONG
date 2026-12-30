// The tech stack drawn as an actual stack: four floating layers, a request
// lighting each one on its way down, and the tools of each layer beside it.
// Usage: node scripts/build-stack.js   (edit LAYERS, then rerun)
const fs = require('fs');
const path = require('path');
const { THEMES, mix, r1, text, textWidth, kf, svg } = require('./lib/draw');

const LAYERS = [
    ['Frontend', ['React', 'TypeScript', 'Tailwind CSS'], 1],
    ['Backend', ['FastAPI', 'Node.js', 'PostgreSQL', 'MongoDB', 'Redis', 'Celery', 'Docker'], 0.7],
    ['AI', ['PyTorch', 'LangGraph', 'RAG', 'pgvector', 'scikit-learn', 'NumPy', 'Pandas'], 0.4],
    ['Languages', ['Python', 'JavaScript', 'Java', 'C'], 0.08],
];
const T = 8;
const LAYOUTS = {
    '': { width: 900, height: 496, cx: 192, top: 76, gap: 110, hw: 158, hh: 66, rowX: 408, rowY: (i) => 76 + i * 110, wrap: 470 },
    '-mobile': { width: 430, height: 784, cx: 215, top: 74, gap: 74, hw: 150, hh: 62, rowX: 16, rowY: (i) => [425, 527, 645, 746][i], wrap: 398 },
};

// Artwork for each layer's surface, in a flat 100 x 100 space that is then
// tilted into perspective. Large x + y is the front corner.
const ART = {
    Frontend: (c) => `<rect x="12" y="12" width="76" height="76" rx="5" fill="none" stroke="${c}" stroke-width="2"/><path d="M12 27H88" stroke="${c}" stroke-width="2"/><g fill="${c}"><circle cx="19" cy="19.5" r="2.4"/><circle cx="27" cy="19.5" r="2.4"/><rect x="19" y="34" width="30" height="47" rx="3" opacity=".35"/><rect class="b0" x="56" y="34" width="25" height="20" rx="3"/><rect class="b1" x="56" y="61" width="25" height="20" rx="3" opacity=".7"/></g>`,
    Backend: (c) => [0, 1, 2].map((i) => `<rect x="12" y="${12 + i * 27}" width="76" height="21" rx="3" fill="${c}" fill-opacity=".22" stroke="${c}" stroke-width="1.6"/>${[0, 1, 2, 3, 4].map((k) => `<rect class="b${(i * 2 + k) % 4}" x="${20 + k * 13}" y="${19 + i * 27}" width="8" height="7" rx="1.5" fill="${c}"/>`).join('')}`).join(''),
    AI: (c, theme) => {
        let out = '';
        for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
            const heat = Math.max(0.08, Math.exp(-((i - j) ** 2) / 3) * 0.75 + 0.35 * Math.abs(Math.sin(i * 2.3 + j * 4.1)) ** 3);
            out += `<rect class="b${(i * 3 + j * 5) % 4}" x="${r1(11 + i * 11.3)}" y="${r1(11 + j * 11.3)}" width="9.8" height="9.8" rx="1.6" fill="${theme.ramp(Math.min(1, heat))}"/>`;
        }
        return out;
    },
    Languages: (c) => [[0, 34], [10, 52], [20, 40], [20, 26], [10, 46], [0, 62], [0, 22]].map(([indent, w], i) => `<rect class="b${i % 4}" x="${12 + indent}" y="${13 + i * 11.2}" width="${w}" height="5.5" rx="2.7" fill="${c}"/>`).join(''),
};

function build(theme, L) {
    const css = [
        '@keyframes blink{from{opacity:1}to{opacity:.35}}',
        ...[0, 1, 2, 3].map((k) => `.b${k}{animation:blink ${1.1 + k * 0.37}s ease-in-out -${r1(k * 0.6)}s infinite alternate}`),
        '@keyframes float{from{transform:translateY(-3px)}to{transform:translateY(4px)}}',
        '@keyframes flow{to{stroke-dashoffset:-16}}.flow{animation:flow 1s linear infinite}',
    ];
    const body = [];
    const wide = L.rowX > 200;
    const depth = 14;

    // Down through the layers (request), then back up (response).
    LAYERS.forEach((_, i) => {
        const hits = [6 + i * 11, 88 - i * 11].sort((a, b) => a - b);
        const frames = (rest, peak) => {
            const f = [[0, rest]];
            for (const h of hits) f.push([h - 4, rest], [h, peak], [h + 7, rest]);
            return [...f.filter(([p], k) => k === 0 || p > f[k - 1][0]), [100, rest]];
        };
        css.push(kf(`lit${i}`, frames('opacity:0', 'opacity:1')), `.lit${i}{animation:lit${i} ${T}s linear infinite}`);
        css.push(kf(`tile${i}`, frames('opacity:.24', theme.name === 'dark' ? 'opacity:.6' : 'opacity:.42')), `.tile${i}{animation:tile${i} ${T}s linear infinite}`);
        css.push(`.fl${i}{animation:float 2.8s ease-in-out -${r1(i * 0.7)}s infinite alternate}`);
    });

    // Layers, bottom first so upper ones sit in front.
    for (let i = LAYERS.length - 1; i >= 0; i--) {
        const [name, , heat] = LAYERS[i];
        const color = theme.ramp(heat);
        const cy = L.top + i * L.gap;
        const { cx, hw, hh } = L;
        const face = mix(theme.bg, color, theme.name === 'dark' ? 0.17 : 0.1);
        const left = mix(theme.bg, color, theme.name === 'dark' ? 0.42 : 0.5);
        const right = mix(theme.bg, color, theme.name === 'dark' ? 0.28 : 0.34);
        const top = `M${cx} ${cy - hh}L${cx + hw} ${cy}L${cx} ${cy + hh}L${cx - hw} ${cy}Z`;
        const tilt = `matrix(${hw / 100} ${hh / 100} ${-hw / 100} ${hh / 100} ${cx} ${cy - hh})`;
        // Shadow this layer casts on the one below, kept inside that layer's edges.
        if (i < LAYERS.length - 1) {
            const sy = cy + L.gap;
            const k = 0.8;
            body.push(`<path d="M${cx} ${r1(sy - hh * k)}L${r1(cx + hw * k)} ${sy}L${cx} ${r1(sy + hh * k)}L${r1(cx - hw * k)} ${sy}Z" fill="${theme.name === 'dark' ? '#000000' : '#2b1a5a'}" opacity="${theme.name === 'dark' ? 0.32 : 0.1}"/>`);
        }
        body.push(`<g class="fl${i}">
<path d="M${cx - hw} ${cy}L${cx} ${cy + hh}V${cy + hh + depth}L${cx - hw} ${cy + depth}Z" fill="${left}"/><path d="M${cx + hw} ${cy}L${cx} ${cy + hh}V${cy + hh + depth}L${cx + hw} ${cy + depth}Z" fill="${right}"/>
<path d="${top}" fill="${face}" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/>
<g class="motion"><g class="lit${i}" opacity="0"><path d="${top}" fill="${color}" fill-opacity=".38" stroke="${color}" stroke-width="4" stroke-linejoin="round"/><path d="M${cx - hw} ${cy + depth}L${cx} ${cy + hh + depth}L${cx + hw} ${cy + depth}" fill="none" stroke="${color}" stroke-width="2.5"/></g></g>
<g transform="${tilt}">${ART[name](color, theme)}</g></g>`);
    }

    // Names and tools.
    LAYERS.forEach(([name, tools, heat], i) => {
        const color = theme.ramp(heat);
        const size = 16.5;
        const lines = [[]];
        let used = 0;
        for (const tool of tools) {
            const w = textWidth(tool, size) + 22;
            if (used + w > L.wrap && used) { lines.push([]); used = 0; }
            lines[lines.length - 1].push([tool, used, w]);
            used += w + 7;
            if (w > L.wrap) throw new Error(`"${tool}" does not fit`);
        }
        const blockH = 30 + lines.length * 33;
        const y0 = L.rowY(i) - blockH / 2 + (wide ? 4 : 0);
        body.push(text(name, L.rowX, y0 + 17, 20, theme.fg, { font: 'display' }));
        if (wide) {
            const from = L.cx + L.hw + 8;
            const y = L.top + i * L.gap;
            body.push(`<path d="M${from} ${y}H${L.rowX - 16}" stroke="${theme.line}" stroke-width="1.5"/><path class="flow motion" d="M${from} ${y}H${L.rowX - 16}" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-dasharray="0.01 15.99"/>`);
        } else {
            body.push(`<path d="M${r1(L.rowX + textWidth(name, 20, 'display') + 12)} ${y0 + 10}H${L.width - 16}" stroke="${color}" stroke-width="1.5" opacity=".5"/>`);
        }
        lines.forEach((line, k) => line.forEach(([tool, x, w]) => {
            const [tx, ty] = [L.rowX + x, y0 + 30 + k * 33];
            body.push(`<rect class="tile${i}" x="${r1(tx)}" y="${r1(ty)}" width="${r1(w)}" height="28" rx="5" fill="${color}" opacity=".24"/>`);
            body.push(text(tool, tx + 11, ty + 19.8, size, theme.fg));
        }));
    });

    return svg({
        width: L.width, height: L.height, css: css.join('\n'), body: body.join('\n'),
        title: 'My tech stack',
        desc: LAYERS.map(([area, tools]) => `${area}: ${tools.join(', ')}.`).join(' '),
    });
}

const out = path.join(__dirname, '..', 'assets');
fs.mkdirSync(out, { recursive: true });
for (const theme of Object.values(THEMES)) {
    for (const [suffix, layout] of Object.entries(LAYOUTS)) {
        const file = path.join(out, `stack${suffix}-${theme.name}.svg`);
        fs.writeFileSync(file, build(theme, layout));
        console.log(path.basename(file), fs.statSync(file).size);
    }
}

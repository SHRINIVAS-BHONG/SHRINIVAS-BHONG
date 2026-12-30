// Shared drawing helpers: the plasma colour ramp, themes, outlined text and
// CSS keyframes. No dependencies, so the workflow needs no install step.
//
// GitHub shows README SVGs as plain images: no scripts, no web fonts, no links.
// Text is therefore drawn from pre-extracted outlines (glyphs.json) of Archivo
// and JetBrains Mono, both under the SIL Open Font License.
const glyphs = require('./glyphs.json');

const PLASMA = ['#0d0887', '#4c02a1', '#7e03a8', '#a82296', '#cc4778', '#e56b5d', '#f89540', '#fdc328', '#f0f921'];

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb) => '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => {
    const x = toRgb(a);
    const y = toRgb(b);
    return toHex(x.map((v, i) => v + (y[i] - v) * t));
};
const plasma = (t) => {
    const p = Math.max(0, Math.min(1, t)) * (PLASMA.length - 1);
    const i = Math.min(PLASMA.length - 2, Math.floor(p));
    return mix(PLASMA[i], PLASMA[i + 1], p - i);
};

// `ramp` keeps each theme inside the part of plasma that reads on its background.
const THEMES = {
    dark: {
        name: 'dark', bg: '#0d1117', fg: '#f0f3f6', muted: '#9198a1', line: '#3d444d', panel: '#12171f',
        ramp: (t) => mix(plasma(0.3 + t * 0.6), '#ffffff', 0.16 * (1 - t)),
        hot: '#fdc328',
    },
    light: {
        name: 'light', bg: '#ffffff', fg: '#1f2328', muted: '#59636e', line: '#c4ccd4', panel: '#fbfbfd',
        ramp: (t) => plasma(0.08 + t * 0.6),
        hot: '#e8590c',
    },
};

const r1 = (n) => String(Math.round(n * 10) / 10);

const textWidth = (str, size, font = 'mono') =>
    [...str].reduce((w, c) => w + (glyphs[font][c] || glyphs[font]['?'])[0], 0) * size / 1000;

// Returns SVG path data for a string with its baseline at (x, y).
function textPath(str, x, y, size, font = 'mono', anchor = 'start') {
    const k = size / 1000;
    const width = textWidth(str, size, font);
    let cx = x - (anchor === 'middle' ? width / 2 : anchor === 'end' ? width : 0);
    let d = '';
    for (const c of str) {
        const [advance, outline] = glyphs[font][c] || glyphs[font]['?'];
        for (const [, cmd, args] of outline.matchAll(/([MLHVQCZ])([^MLHVQCZ]*)/g)) {
            const nums = (args.match(/-?\d+/g) || []).map(Number);
            d += cmd + nums.map((n, i) => {
                const isX = cmd === 'H' || (cmd !== 'V' && i % 2 === 0);
                return r1(isX ? cx + n * k : y + n * k);
            }).join(' ');
        }
        cx += advance * k;
    }
    return d;
}

const text = (str, x, y, size, fill, { font = 'mono', anchor = 'start', attrs = '' } = {}) =>
    `<path fill="${fill}" d="${textPath(str, x, y, size, font, anchor)}"${attrs && ' ' + attrs}/>`;

// kf('name', [[0, 'opacity:0'], [40, 'opacity:1']])
const kf = (name, frames) => `@keyframes ${name}{${frames.map(([p, css]) => `${r1(p)}%{${css}}`).join('')}}`;

// Unanimated markup must already be the finished picture, because that is what
// people who prefer reduced motion get.
function svg({ width, height, title, desc, css, body, defs = '' }) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-labelledby="t d">
<title id="t">${title}</title><desc id="d">${desc}</desc>
<style>${css}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.motion{display:none}}</style>
${defs && `<defs>${defs}</defs>\n`}${body}
</svg>
`;
}

module.exports = { THEMES, plasma, mix, r1, text, textPath, textWidth, kf, svg };

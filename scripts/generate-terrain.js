// Turns the last year of GitHub contributions into a loss landscape.
// Busy weeks are deep valleys. A ball runs gradient descent with momentum and
// settles at the lowest point, which is the busiest stretch of the year.
//
// In the workflow:  GITHUB_TOKEN=... node scripts/generate-terrain.js
// Offline preview:  node scripts/generate-terrain.js --data calendar.json
const fs = require('fs');
const path = require('path');
const { THEMES, mix, r1, text, textWidth, kf, svg } = require('./lib/draw');

const USERNAME = process.env.GITHUB_USERNAME || 'SHRINIVAS-BHONG';
const W = 900;
const H = 400;
const UP_WEEK = 2; // surface samples per week
const UP_DAY = 5; // surface samples per day

async function fetchCalendar() {
    const local = process.argv.indexOf('--data');
    if (local > -1) return JSON.parse(fs.readFileSync(process.argv[local + 1], 'utf8'));
    if (!process.env.GITHUB_TOKEN) throw new Error('Set GITHUB_TOKEN, or pass --data calendar.json');
    const res = await fetch('https://api.github.com/graphql', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            query: `query($login: String!) { user(login: $login) { contributionsCollection { contributionCalendar {
                totalContributions weeks { contributionDays { contributionCount date } } } } } }`,
            variables: { login: USERNAME },
        }),
    });
    if (!res.ok) throw new Error(`GitHub API: ${res.status} ${res.statusText}`);
    const json = await res.json();
    if (json.errors) throw new Error(`GitHub API: ${JSON.stringify(json.errors)}`);
    return json.data.user.contributionsCollection.contributionCalendar;
}

// Loss at any (week, day): Gaussian-smoothed activity, flipped so busy is low.
function makeSurface(weeks) {
    const grid = weeks.map((w) => {
        const row = Array(7).fill(0);
        for (const d of w.contributionDays) row[new Date(`${d.date}T00:00:00Z`).getUTCDay()] = d.contributionCount;
        return row;
    });
    const activity = (u, v, blur) => {
        const su = 1.15 * blur;
        const sv = 1.5 * blur;
        let sum = 0;
        let norm = 0;
        const reach = Math.ceil(su * 3);
        for (let i = Math.max(0, Math.floor(u) - reach); i <= Math.min(grid.length - 1, Math.ceil(u) + reach); i++) {
            for (let j = 0; j < 7; j++) {
                const g = Math.exp(-((i - u) ** 2) / (2 * su * su) - ((j - v) ** 2) / (2 * sv * sv));
                sum += g * grid[i][j];
                norm += g;
            }
        }
        return norm ? sum / norm : 0;
    };
    const peaks = new Map();
    const peak = (blur) => {
        if (!peaks.has(blur)) {
            let m = 1e-9;
            for (let i = 0; i < grid.length; i++) for (let j = 0; j < 7; j++) m = Math.max(m, activity(i, j, blur));
            peaks.set(blur, m);
        }
        return peaks.get(blur);
    };
    return { weeks: grid.length, loss: (u, v, blur = 1) => 1 - (activity(u, v, blur) / peak(blur)) ** 0.62 };
}

function findMinimum(surface) {
    let best = { loss: Infinity };
    for (let u = 0; u <= surface.weeks - 1; u += 0.5) {
        for (let v = 0; v <= 6; v += 0.5) {
            const loss = surface.loss(u, v);
            if (loss < best.loss) best = { u, v, loss };
        }
    }
    return best;
}

// Graduated optimisation: start on a blurred surface so small dips do not trap
// the ball, then sharpen. Real descent, so it can fail; the caller tries
// several starting points and keeps the longest run that gets there.
function descend(surface, u, v) {
    const pathPts = [[u, v]];
    let mu = 0;
    let mv = 0;
    for (const blur of [14, 9, 6, 4, 2.5, 1.6, 1]) {
        for (let k = 0; k < 40; k++) {
            const e = 0.2;
            const gu = (surface.loss(u + e, v, blur) - surface.loss(u - e, v, blur)) / (2 * e);
            const gv = (surface.loss(u, v + e, blur) - surface.loss(u, v - e, blur)) / (2 * e);
            mu = 0.82 * mu - 1.6 * gu;
            mv = 0.82 * mv - 0.5 * gv;
            const cap = Math.min(1, 0.9 / (Math.hypot(mu, mv) || 1));
            u = Math.max(0, Math.min(surface.weeks - 1, u + mu * cap));
            v = Math.max(0, Math.min(6, v + mv * cap));
            pathPts.push([u, v]);
        }
    }
    return pathPts;
}

function bestRun(surface, min) {
    const last = surface.weeks - 1;
    const runs = [];
    for (const u of [0.02, 0.12, 0.25, 0.4, 0.6, 0.75, 0.88, 0.98]) for (const v of [0.6, 5.4]) {
        const run = descend(surface, u * last, v);
        const end = run[run.length - 1];
        if (Math.hypot(end[0] - min.u, end[1] - min.v) < 1) runs.push(run);
    }
    runs.sort((a, b) => Math.abs(b[0][0] - min.u) - Math.abs(a[0][0] - min.u));
    return runs[0] || null;
}

function build(theme, calendar, surface, min, run) {
    const last = surface.weeks - 1;
    const project = (u, v, loss) => [64 + (u / last) * 742 + (1 - v / 6) * 38, 104 + (v / 6) * 168 + (1 - loss) * 92];
    const at = (u, v) => project(u, v, surface.loss(u, v));
    const light = theme.name === 'light';
    const nu = last * UP_WEEK;
    const nv = 6 * UP_DAY;

    const pts = [];
    for (let j = 0; j <= nv; j++) {
        pts.push([]);
        for (let i = 0; i <= nu; i++) {
            const loss = surface.loss(i / UP_WEEK, j / UP_DAY);
            pts[j].push({ loss, p: project(i / UP_WEEK, j / UP_DAY, loss) });
        }
    }

    const body = [];
    let defs = '';
    const surfaceColor = (i, j) => {
        const s = pts[j][i];
        const west = pts[j][Math.max(0, i - 1)].loss;
        const east = pts[j][Math.min(nu, i + 1)].loss;
        const slope = Math.max(-0.32, Math.min(0.32, (east - west) * 1.5));
        const depth = 1 - s.loss;
        const color = light
            ? mix('#ece9fb', theme.ramp(depth), Math.min(1, 0.1 + depth * 1.15))
            : mix('#1c1533', theme.ramp(depth), Math.min(1, 0.1 + depth * 1.25));
        return slope > 0
            ? mix(color, '#ffffff', slope * (light ? 0.6 : 0.5))
            : mix(color, light ? '#4c02a1' : '#07040f', -slope * (light ? 0.7 : 1.5));
    };
    const line = (row) => row.map((s) => s.p.map(r1).join(' ')).join('L');
    const thread = light ? '#4c02a1' : '#ffffff';
    // Back row to front row, so nearer slopes cover farther ones. Each row is
    // one strip with a gradient running along the year.
    for (let j = 0; j < nv; j++) {
        const [x1, x2] = [pts[j][0].p[0], pts[j][nu].p[0]];
        const stops = pts[j].map((_, i) => `<stop offset="${(i / nu).toFixed(3)}" stop-color="${surfaceColor(i, j)}"/>`).join('');
        defs += `<linearGradient id="r${j}" gradientUnits="userSpaceOnUse" x1="${r1(x1)}" x2="${r1(x2)}" y1="0" y2="0">${stops}</linearGradient>`;
        body.push(`<path d="M${line(pts[j])}L${line([...pts[j + 1]].reverse())}Z" fill="url(#r${j})" stroke="url(#r${j})"/>`);
        let mesh = '';
        for (let i = 0; i <= nu; i += UP_WEEK * 2) mesh += `M${line([pts[j][i], pts[j + 1][i]])}`;
        if ((j + 1) % UP_DAY === 0) mesh += `M${line(pts[j + 1])}`;
        body.push(`<path d="${mesh}" fill="none" stroke="${thread}" stroke-opacity=".16"/>`);
    }
    // Cutaway face below the front edge.
    const front = pts[nv];
    body.push(`<path d="M${line(front)}L${r1(front[nu].p[0])} 370H${r1(front[0].p[0])}Z" fill="url(#r${nv - 1})" opacity=".25"/>`);

    // Ambient motion: light sweeping across the surface, heat pulsing in the valley.
    const css = [];
    const end = at(min.u, min.v);
    defs += `<clipPath id="surface"><path d="M${line(pts[0])}L${line([...front].reverse())}Z"/></clipPath>
<linearGradient id="beam"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity="${light ? 0.5 : 0.26}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="heat"><stop offset="0" stop-color="${light ? theme.hot : '#fff3b0'}" stop-opacity=".75"/><stop offset="1" stop-color="${theme.hot}" stop-opacity="0"/></radialGradient>`;
    css.push('@keyframes beam{from{transform:translateX(-160px)}to{transform:translateX(900px)}}.beam{animation:beam 6s linear infinite}');
    css.push('@keyframes heat{from{opacity:.15}to{opacity:1}}.heat{animation:heat 1.3s ease-in-out infinite alternate}');
    body.push(`<g class="motion" clip-path="url(#surface)"><path class="beam" d="M50 90H190L140 372H0Z" fill="url(#beam)"/><ellipse class="heat" cx="${r1(end[0])}" cy="${r1(end[1])}" rx="62" ry="80" fill="url(#heat)"/></g>`);

    // Month names along the front edge, taken from the real dates.
    let prev = null;
    let lastX = -99;
    calendar.weeks.forEach((w, i) => {
        const d = new Date(`${w.contributionDays[0].date}T00:00:00Z`);
        const m = d.getUTCMonth();
        const x = project(i, 6, 1)[0];
        if (m !== prev && i > 0 && x - lastX > 40 && x < 800) {
            body.push(text(d.toLocaleString('en', { month: 'short', timeZone: 'UTC' }), x, 392, 12.5, theme.muted));
            lastX = x;
        }
        prev = m;
    });

    if (run) {
        // Resample by arc length; time follows the optimiser's own step count.
        const smooth = run.map((_, i) => {
            const near = run.slice(Math.max(0, i - 6), i + 7);
            return [0, 1].map((k) => near.reduce((sum, p) => sum + p[k], 0) / near.length);
        });
        const xy = smooth.map(([u, v]) => at(u, v));
        xy.push(end);
        const len = [0];
        for (let i = 1; i < xy.length; i++) len.push(len[i - 1] + Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]));
        const total = len[len.length - 1] || 1;
        const d = 'M' + xy.filter((_, i) => i === 0 || i === xy.length - 1 || Math.floor(len[i] / 3) !== Math.floor(len[i - 1] / 3)).map((p) => p.map(r1).join(' ')).join('L');
        const frames = [];
        for (let k = 0; k <= 30; k++) frames.push([k * 2, len[Math.round((k / 30) * (len.length - 1))] / total * 99.8]);
        css.push(kf('roll', [...frames.map(([t, s]) => [t, `stroke-dashoffset:${r1(-s)}`]), [100, 'stroke-dashoffset:-99.8']]));
        css.push(kf('trail', [...frames.map(([t, s]) => [t, `stroke-dashoffset:${r1(100 - s)}`]), [100, 'stroke-dashoffset:0']]));
        css.push('.roll{animation:roll 9s linear infinite}.trail{animation:trail 9s linear infinite}');
        const ink = light ? '#1f2328' : '#ffffff';
        body.push(`<path class="trail" pathLength="100" stroke-dasharray="100 200" d="${d}" fill="none" stroke="${ink}" stroke-width="2" stroke-linejoin="round" opacity=".85"/>`);
        css.push(kf('land', [[0, 'transform:scale(.2);opacity:0'], [58, 'transform:scale(.2);opacity:0'], [59, 'transform:scale(.3);opacity:1'], [72, 'transform:scale(1);opacity:0'], [78, 'transform:scale(.2);opacity:0'], [79, 'transform:scale(.3);opacity:1'], [92, 'transform:scale(1);opacity:0'], [100, 'transform:scale(1);opacity:0']]));
        css.push(`.land{transform-origin:${r1(end[0])}px ${r1(end[1])}px;animation:land 9s ease-out infinite}`);
        body.push(`<g class="motion"><ellipse class="land" opacity="0" cx="${r1(end[0])}" cy="${r1(end[1])}" rx="46" ry="24" fill="none" stroke="${ink}" stroke-width="2.5"/></g>`);
        body.push(`<path class="roll" pathLength="100" stroke-dasharray="0.01 300" stroke-dashoffset="-99.8" d="${d}" fill="none" stroke="${light ? '#ffffff' : '#0d1117'}" stroke-width="18" stroke-linecap="round"/>`);
        body.push(`<path class="roll" pathLength="100" stroke-dasharray="0.01 300" stroke-dashoffset="-99.8" d="${d}" fill="none" stroke="${ink}" stroke-width="13" stroke-linecap="round"/>`);
    }

    // Readouts
    const week = calendar.weeks[Math.round(min.u)].contributionDays[0].date;
    const when = new Date(`${week}T00:00:00Z`).toLocaleString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    const num = String(calendar.totalContributions);
    body.push(text(num, 28, 54, 44, theme.fg, { font: 'display' }));
    body.push(text('contributions in the last year', 28 + textWidth(num, 44, 'display') + 14, 54, 14, theme.muted));
    const latest = calendar.weeks[calendar.weeks.length - 1].contributionDays.slice(-1)[0].date;
    const stamp = `updated ${new Date(`${latest}T00:00:00Z`).toLocaleString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' })}`;
    const sx = W - 28 - textWidth(stamp, 14) - 14;
    css.push('@keyframes ping{from{transform:scale(1);opacity:.8}to{transform:scale(3.2);opacity:0}}');
    css.push(`.ping{transform-origin:${r1(sx)}px 39px;animation:ping 1.6s ease-out infinite}`);
    body.push(text(stamp, W - 28, 44, 14, theme.muted, { anchor: 'end' }));
    body.push(`<circle class="ping motion" cx="${r1(sx)}" cy="39" r="4" fill="${theme.hot}"/><circle cx="${r1(sx)}" cy="39" r="4" fill="${theme.hot}"/>`);
    const note = `minimum: week of ${when}`;
    const half = textWidth(note, 14) / 2;
    const nx = Math.max(half + 20, Math.min(W - half - 20, end[0]));
    body.push(`<path d="M${r1(end[0])} 88V${r1(end[1] - 13)}" stroke="${theme.fg}" stroke-width="1.2" stroke-dasharray="2 4" opacity=".8"/>`);
    body.push(text(note, nx, 80, 14, theme.fg, { anchor: 'middle' }));

    return svg({
        width: W, height: H, css: css.join('\n'), body: body.join('\n'), defs,
        title: `${num} GitHub contributions in the last year, drawn as a loss landscape`,
        desc: `Busier weeks are deeper valleys. A ball runs gradient descent and settles at the busiest stretch, around the week of ${when}.`,
    });
}

(async () => {
    const calendar = await fetchCalendar();
    const surface = makeSurface(calendar.weeks);
    const min = findMinimum(surface);
    const run = bestRun(surface, min);
    console.log(`${calendar.totalContributions} contributions, minimum at week ${min.u}, day ${min.v}; descent ${run ? `starts at week ${run[0][0].toFixed(1)}` : 'did not converge, drawing without the ball'}`);
    const out = path.join(__dirname, '..', 'dist');
    fs.mkdirSync(out, { recursive: true });
    for (const theme of Object.values(THEMES)) {
        const file = path.join(out, `terrain-${theme.name}.svg`);
        fs.writeFileSync(file, build(theme, calendar, surface, min, run));
        console.log(path.basename(file), fs.statSync(file).size);
    }
})().catch((err) => {
    console.error(err.message);
    process.exit(1);
});

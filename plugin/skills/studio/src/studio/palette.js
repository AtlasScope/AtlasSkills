/* Shared between Studio's palette specimens and live documents. */
function paletteLooks(defaults) {
  return [
    ['night', 'Quiet night', 'Near-black greys and a soft blue touch. Calm and easy on the eyes.', { tint: 'Neutral', gH: 0, gC: 0, base: 0.12, sep: 0.8, hue: 232, vivid: 0.09, lift: 0.04, fill: 'ink', stC: 0.08, textk: 0.4 }],
    ['paper', 'Warm paper', 'A cream page, brown-black words and a terracotta accent, like a printed book.', { side: 'light', base: 0.55, tint: 'Sand', gH: 80, gC: 0.026, tintk: 1.3, hue: 40, vivid: 0.13, lift: -0.04, stSet: 'gentle', okH: 178, warnH: 92, badH: 18, textk: 0.6 }],
    ['ink', 'Black and white', 'Pure white, true black and one strong blue for links. Very sharp.', { side: 'light', base: 0, tint: 'Neutral', gH: 0, gC: 0, sep: 1.5, hue: 262, vivid: 0.2, lift: -0.08, fill: 'ink', stSet: 'bold', okH: 138, warnH: 60, badH: 14, stC: 0.18, textk: 1 }],
    ['electric', 'Electric', 'Black with one bright lime that jumps out.', { base: 0, tint: 'Neutral', gH: 0, gC: 0, sep: 1.2, hue: 135, vivid: 0.24, lift: 0.14, stC: 0.18, textk: 0.8 }],
    ['pastel', 'Soft pastel', 'Blush greys and lilac. Buttons are a pale wash.', { side: 'light', base: 0.35, tint: 'Rose', gH: 10, gC: 0.024, tintk: 1.2, sep: 0.7, hue: 300, vivid: 0.12, fill: 'soft', stSet: 'gentle', okH: 178, warnH: 92, badH: 18, stC: 0.08, textk: 0.2 }],
    ['jewel', 'Deep jewel', 'Deep navy with gold. Rich and a little formal.', { base: 0.45, tint: 'Navy', gH: 262, gC: 0.032, tintk: 1.8, sep: 1.3, hue: 82, vivid: 0.14, lift: 0.08, textk: 0.6 }],
    ['mono', 'Monochrome', 'Only greys. Nothing competes with your content.', { base: 0.3, tint: 'Neutral', gH: 0, gC: 0, sep: 1.1, vivid: 0, lift: 0.2, fill: 'ink', stC: 0.05, textk: 0.6 }],
    ['sky', 'Fresh sky', 'Crisp white, blue-grey panels and a sky blue accent.', { side: 'light', base: 0.12, tint: 'Blue', gH: 245, gC: 0.045, tintk: 0.6, hue: 232, vivid: 0.15, lift: -0.04, textk: 0.6 }],
    ['ember', 'Ember', 'Warm charcoal and a glowing orange. Cosy at night.', { base: 0.3, tint: 'Warm', gH: 55, gC: 0.016, tintk: 1.6, hue: 50, vivid: 0.18, lift: 0.02, stSet: 'gentle', okH: 178, warnH: 92, badH: 18 }],
    ['sage', 'Sage', 'Soft greens and stone. Quiet and natural.', { side: 'light', base: 0.5, tint: 'Green', gH: 155, gC: 0.022, tintk: 1.2, sep: 0.9, hue: 160, vivid: 0.09, lift: -0.06, stSet: 'gentle', okH: 178, warnH: 92, badH: 18, stC: 0.09, textk: 0.4 }],
    ['violet', 'Midnight violet', 'Inky purple, a bright violet and a pink main button.', { base: 0.2, tint: 'Indigo', gH: 277, gC: 0.03, tintk: 1.4, sep: 1.2, hue: 300, vivid: 0.2, lift: 0.05, fill: 'own', fillHue: 355 }],
  ].map(([id, n, d, patch]) => ({ id, n, d, patch: Object.assign({}, defaults, patch) }));
}

function paletteShades(role, hex, target) {
  const C = COLOUR;
  const color = C.isColor(role), range = C.roleRange(role, hex), fam = C.familyOf(hex, color), L = C.toOklch(hex)[0];
  const fams = (color ? C.HUES : C.TINTS);
  const famBtn = (f) => {
    const rows = C.shadeRows(role, f, range, color), row = rows[Math.min(1, rows.length - 1)][1];
    const near = row.reduce((b, x) => (Math.abs(C.toOklch(x)[0] - L) < Math.abs(C.toOklch(b)[0] - L) ? x : b));
    return `<button class="pl-fam" data-mset="${esc(target)}" data-val="${near}" aria-pressed="${f[0] === fam}" title="${esc(f[0])}"><i style="background:${C.familyPreview(role, f, range, color)}"></i>${esc(f[0])}</button>`;
  };
  const shades = C.shadeRows(role, fams.find((f) => f[0] === fam) || fams[0], range, color).map(([n, row]) => `<div class="pl-shrow"><span>${esc(n)}</span>${row.map((x) => `<button class="pl-shade" data-mset="${esc(target)}" data-val="${x}" aria-pressed="${x.toLowerCase() === hex.toLowerCase()}" aria-label="${x}" title="${x}" style="background:${x}"></button>`).join('')}</div>`).join('');
  return `<div class="pl-fams" role="group" aria-label="Colour family">${fams.map(famBtn).join('')}</div><div class="pl-shades">${shades}</div>`;
}

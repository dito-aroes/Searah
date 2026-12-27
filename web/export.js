// Export itinerary jadi PDF berbentuk tabel (dibuat di HP, tanpa pustaka), dengan link untuk dibagikan.
const PUBLIC_URL = 'https://dito-aroes.github.io/Searah/';
const shareLink = () => (location.protocol.startsWith('http') && !window.claude ? location.origin + location.pathname : PUBLIC_URL) + '#' + encode();

// Baris tabel: tiap tempat berikut cara menuju ke sana.
function tableRows() {
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Singapore' });
  const steps = S.steps.length ? S.steps : Engine.plan(route().map(withHours), Date.parse(`${day}T${S.start}:00+08:00`), S.prefs, S.via);
  const places = [...route(), ...(S.here ? [S.here] : [])];
  const rows = [];
  let way = [], from = steps[0]?.start;
  for (const s of steps) {
    if (s.kind !== 'visit') { if (s.kind !== 'wait') way.push(s); continue; }
    const p = places.find(x => String(x.name) === String(s.title));
    rows.push({ time: `${hm(s.start)}-${hm(s.start + s.minutes * MIN)}`, name: tx(s.title), sub: p ? whereIs(p) : '', way: way.map(x => tx(x.title)).join('; '), dur: `${s.minutes} m`, p });
    way = [];
  }
  // Perjalanan terakhir tanpa kunjungan = pulang.
  if (way.length) rows.push({ time: hm(way.at(-1).end), name: S.hotel?.name || tx(way.at(-1).title), sub: S.hotel ? whereIs(S.hotel) : '', way: way.map(x => tx(x.title)).join('; '), dur: '', p: S.hotel });
  return { rows, from };
}

function makePdf() {
  const { rows, from } = tableRows(), link = shareLink();
  const W = 595, H = 842, M = 36, cols = [M, M + 74, M + 254, M + 478], widths = [68, 172, 216, 45];
  // Huruf di luar Latin-1 (emoji, panah) diganti atau dibuang.
  const clean = v => String(v).replace(/→/g, '->').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7e\xa0-\xff]/g, '').trim();
  const esc = v => v.replace(/[\\()]/g, '\\$&');
  const wrap = (value, width, size) => {
    const max = Math.floor(width / (size * 0.53)), lines = [''];
    for (let word of clean(value).split(/\s+/)) {
      while (word.length > max) { lines.push(word.slice(0, max)); word = word.slice(max); lines.push(''); }
      const next = lines.at(-1) ? lines.at(-1) + ' ' + word : word;
      if (next.length > max) lines.push(word); else lines[lines.length - 1] = next;
    }
    return lines.filter(Boolean);
  };
  const pages = [];
  let page, y;
  const text = (x, ty, value, size = 9, bold = false, gray = 0) => page.ops.push(`${gray} g BT /F${bold ? 2 : 1} ${size} Tf ${x} ${ty} Td (${esc(clean(value))}) Tj ET`);
  const area = (x, ty, w, h, url) => page.links.push({ rect: [x, ty, x + w, ty + h], url });
  const header = () => {
    page.ops.push(`0.93 g ${M} ${y - 6} ${W - 2 * M} 18 re f`);
    [t('colTime'), t('colPlace'), t('colWay'), t('colDur')].forEach((v, i) => text(cols[i] + 3, y, v, 9, true));
    y -= 20;
  };
  const newPage = () => {
    page = { ops: [], links: [] }; pages.push(page); y = H - M - 4;
    if (pages.length === 1) {
      text(M, y - 8, 'Searah', 20, true); y -= 26;
      const date = new Date(from || Date.now()).toLocaleDateString(li() ? 'en-GB' : 'id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Singapore' });
      text(M, y, `${date}${S.hotel ? ' · ' + S.hotel.name : ''}`, 10, false, 0.35); y -= 17;
      page.ops.push('0 0.45 0.38 rg'); page.ops.push(`BT /F2 11 Tf ${M} ${y} Td (${esc(clean(t('openLink')))}) Tj ET`); area(M, y - 3, 260, 15, link); y -= 24;
    }
    header();
  };
  newPage();
  for (const r of rows) {
    const cells = [wrap(r.time, widths[0], 9), [...wrap(r.name, widths[1], 9.5).map(v => [v, true]), ...wrap(r.sub, widths[1], 8).map(v => [v, false])], wrap(r.way, widths[2], 8.5), wrap(r.dur, widths[3], 9)];
    const height = Math.max(...cells.map(c => c.length), 1) * 11.5 + 9;
    if (y - height < M) newPage();
    const top = y;
    cells[0].forEach((v, i) => text(cols[0] + 3, top - i * 11.5, v));
    cells[1].forEach(([v, bold], i) => text(cols[1] + 3, top - i * 11.5, v, bold ? 9.5 : 8, bold, bold ? 0 : 0.4));
    cells[2].forEach((v, i) => text(cols[2] + 3, top - i * 11.5, v, 8.5, false, 0.2));
    cells[3].forEach((v, i) => text(cols[3] + 3, top - i * 11.5, v));
    if (r.p) area(cols[1], top - height + 12, widths[1], height - 3, `https://www.google.com/maps/search/?api=1&query=${r.p.lat},${r.p.lon}`);
    y -= height;
    page.ops.push(`0.82 G 0.5 w ${M} ${y + 10} m ${W - M} ${y + 10} l S`);
  }

  // Susun objek PDF: 1 katalog, 2 daftar halaman, 3-4 font, lalu isi tiap halaman.
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const add = body => objects.push(body);
  const kids = pages.map(pg => {
    const stream = pg.ops.join('\n');
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const annots = pg.links.map(a => add(`<< /Type /Annot /Subtype /Link /Rect [${a.rect.map(n => n.toFixed(1))}] /Border [0 0 0] /A << /S /URI /URI (${esc(a.url)}) >> >>`.replace(/(\/Rect \[[^\]]*\])/, m => m.replace(/,/g, ' '))));
    return add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${content} 0 R /Annots [${annots.map(n => n + ' 0 R').join(' ')}] >>`);
  });
  objects[1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(n => n + ' 0 R').join(' ')}] >>`;
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => { const at = pdf.length; pdf += `${i + 1} 0 obj\n${body}\nendobj\n`; return at; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Uint8Array.from(pdf, c => c.charCodeAt(0) & 255);
}

$('pdf').hidden = !!window.claude;
$('pdf').onclick = async () => {
  if (!S.places.length) { $('shareMsg').textContent = t('nothing'); return; }
  const file = new File([makePdf()], 'searah-itinerary.pdf', { type: 'application/pdf' });
  // Lembar bagikan iPhone: simpan ke File, kirim WhatsApp, cetak, dll.
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Searah' }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = el('a', { href: URL.createObjectURL(file), download: file.name });
  document.body.append(a); a.click(); a.remove();
};

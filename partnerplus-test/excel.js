/* Partner+ – Excel-Export/-Import (gemeinsam für Desktop und iPad-/Web-Version) */
(function (root) {
  'use strict';
  function build(core, Core, ExcelJS) {
    const wb = new ExcelJS.Workbook();
    const head = ws => { ws.getRow(1).font = { bold: true }; ws.views = [{ state: 'frozen', ySplit: 1 }]; ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } }; };
    const x = v => (v ? 'x' : '');
    const selTxt = s => Core.SELEKTION.filter(o => (s || '').includes(o.key)).map(o => o.label).join(', ');

    let ws = wb.addWorksheet('Kontakt-Potenzial');
    ws.columns = ['Name, Vorname', 'Selektion', 'Alter', 'Beruf / Ausbildung', 'Aktuelle Tätigkeit', 'Bezug zur Person', 'Eigenkontakt', 'Empf. von', 'LP', 'Kinder (Alter)', 'Telefon', 'Kund. Seminar', 'Potenzial BIS', 'BIS', 'EFS', 'Kunde', 'VM', 'VIP', 'Bemerkungen', 'BIS Datum', 'BIS Ort', 'Geburtsdatum', 'Angelegt am'].map(h => ({ header: h, width: Math.max(10, h.length + 4) }));
    const datumTxt = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : ''; };
    const tagTxt = d => (d ? [d.getDate(), d.getMonth() + 1, d.getFullYear()].map(n => String(n).padStart(2, '0')).join('.') : '');
    const ortTxt = s => (Core.BIS_ORTE || []).filter(o => String(s || '').split(',').includes(o.key)).map(o => o.label).join(', ');
    for (const c of core.listContacts()) ws.addRow([c.name, selTxt(c.selektion), Core.kontaktAlter(c), c.beruf, c.taetigkeit, c.bezug, x(c.eigenkontakt), c.empf_von, x(c.lp), c.kinder, c.telefon, x(c.kundenseminar), x(c.pot_bis), x(c.bis), x(c.efs), x(c.kunde), x(c.vm), x(c.vip), c.bemerkungen, c.bis_datum || '', ortTxt(c.bis_ort), datumTxt(c.geburtsdatum), tagTxt(Core.angelegtAm(c))]); // 0.21
    head(ws);

    ws = wb.addWorksheet('Kundenbestand');
    ws.columns = ['Name, Vorname', 'VM Name', ...Core.PRODUCTS, 'Letzter', 'Nächster', 'Grund', 'Empf. Kunden', 'Empf. Partner', 'VIP'].map(h => ({ header: h, width: Math.max(8, h.length + 3) }));
    for (const k of core.listKunden()) ws.addRow([k.name, k.vm_name, ...Core.PRODUCTS.map(p => x(k.products.includes(p))), k.letzter, k.naechster, k.grund, k.empf_kunden, k.empf_partner, x(k.vip)]);
    head(ws);

    const year = new Date().getFullYear();
    ws = wb.addWorksheet('Potenzial FFG');
    ws.columns = ['Monat', 'Name, Vorname', 'Telefon', 'Angerufen', 'Termin', 'FFG geführt', 'Notiz'].map(h => ({ header: h, width: 16 }));
    for (let m = 1; m <= 12; m++) for (const f of core.listFfg(year, m)) ws.addRow([Core.monthName(m), f.name, f.telefon, x(f.angerufen), x(f.termin), x(f.ffg_done), f.notiz]);
    head(ws);

    ws = wb.addWorksheet('Umsatzplanung');
    ws.columns = ['Monat', 'Kunde', 'Policiert', 'Pot.', 'Produkte policiert', 'Produkte Pot.', 'Art'].map((h, i) => ({ header: h, width: i < 4 || i === 6 ? 18 : 40 }));
    const uArt = { neu: 'Neukunde', service: 'Service' }; // 0.18
    const liste = o => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(', ');
    for (const u of core.listUmsatz(year)) { const p = Core.umsatzProdukte(u); ws.addRow([Core.monthName(u.month), u.kunde, u.policiert, u.pot, liste(p.pol), liste(p.pot), uArt[u.art] || '']); }
    head(ws);


    // Wochenplan (aktuelles Jahr, alle geplanten Wochen)
    const wp = core.all('SELECT * FROM wochenplan WHERE year=? ORDER BY week, day, slot', [year]);
    if (wp.length) {
      const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
      ws = wb.addWorksheet('Wochenplan');
      ws.columns = ['KW', 'Tag', 'Zeit', 'Block', 'Text', 'Kommentar', 'Art', 'Ergebnis'].map(h => ({ header: h, width: h === 'Kommentar' ? 40 : h === 'Art' ? 30 : 16 }));
      const erg = { ok: 'stattgefunden', aus: 'ausgefallen' }; // 0.18: Ergebnis eines Termins
      const art = v => (Core.TERMIN_OPTIONEN || []).filter(o => String(v || '').split(',').includes(o.key)).map(o => o.label).join(', '); // 0.16: BIS, Analyse …
      for (const r of wp) ws.addRow([r.week, DAYS[r.day], Core.wpSlotZeit(r.slot), r.kind, r.text, r.comment, art(r.optionen), r.kind === 'termine' ? (erg[r.status] || '') : '']); // 0.15: auch Viertelstunden
      head(ws);
    }
    return wb;
  }
  function importContacts(core, Core, wb) {
    const ws = wb.worksheets.find(w => /kontakt/i.test(w.name)) || wb.worksheets[0];
    // Kopfzeile suchen (erste Zeile mit "Name")
    let headerRow = 1;
    for (let r = 1; r <= 5; r++) if (ws.getRow(r).values.some(v => typeof v === 'string' && /^name/i.test(v.trim()))) { headerRow = r; break; }
    const headers = ws.getRow(headerRow).values.map(v => (typeof v === 'string' ? v.toLowerCase().replace(/\s+/g, ' ').trim() : ''));
    const col = re => headers.findIndex(h => re.test(h));
    const map = {
      name: col(/^name/), alter_: col(/^alter/), beruf: col(/^beruf/), taetigkeit: col(/tätigkeit/), bezug: col(/bezug/), eigenkontakt: col(/eigenkontakt/),
      empf_von: col(/^empf/), lp: col(/^lp$/), kinder: col(/kinder/), telefon: col(/^tel/), kundenseminar: col(/seminar/), pot_bis: col(/^potenzial bis/), bis: col(/^bis/), efs: col(/^efs/),
      kunde: col(/^kunde$/), vm: col(/^vm$/), vip: col(/^vip/), bemerkungen: col(/bemerk/), selektion: col(/selektion/), geburtsdatum: col(/^geburts(datum|tag)/),
    };
    const flags = ['eigenkontakt', 'lp', 'kundenseminar', 'pot_bis', 'bis', 'efs', 'kunde', 'vm', 'vip'];
    const val = c => (c && typeof c === 'object' ? (c.text || c.result || '') : c);
    const existing = new Map(core.listContacts().map(c => [c.name.toLowerCase(), c.id]));
    let added = 0, updated = 0;
    ws.eachRow((row, r) => {
      if (r <= headerRow) return;
      const name = String(val(row.getCell(map.name).value) || '').trim();
      if (!name || /mustermann/i.test(name)) return;
      const c = {};
      for (const [k, idx] of Object.entries(map)) {
        if (idx < 1) continue;
        let v = val(row.getCell(idx).value);
        if (flags.includes(k)) v = v && String(v).trim() ? 1 : 0;
        else if (k === 'selektion') { const parts = String(v || '').split(/[,;]/).map(t => t.trim().toLowerCase()); v = Core.SELEKTION.filter(s => [s.label, ...(s.alt || [])].some(l => parts.includes(l.toLowerCase()))).map(s => s.key).join(''); }
        else if (k === 'alter_') v = parseInt(v, 10) || null;
        // 0.21: als Text (15.03.1985) oder als Datumszelle; leer oder unlesbar → ein vorhandenes Geburtsdatum bleibt
        else if (k === 'geburtsdatum') { v = Core.geburtsdatumLesen(row.getCell(idx).value instanceof Date ? row.getCell(idx).value.toISOString().slice(0, 10) : v); if (!v) continue; }
        else v = v == null ? '' : String(v);
        c[k] = v;
      }
      c.name = name;
      const id = existing.get(name.toLowerCase());
      if (id) { c.id = id; updated++; } else added++;
      core.saveContact(c);
    });
    return { added, updated };
  }
  const Excel = { build, importContacts };
  if (typeof module !== 'undefined' && module.exports) module.exports = Excel;
  else root.PartnerExcel = Excel;
})(typeof self !== 'undefined' ? self : this);

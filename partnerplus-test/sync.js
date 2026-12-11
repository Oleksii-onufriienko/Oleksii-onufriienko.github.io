/*
 * Partner+ – Synchronisation lokale Datenbank ⇄ Cloud (Tabelle „records“).
 * Reine Logik auf einer Core-Datenbank; der Netzwerkteil kommt von außen (cloud.js oder Test).
 *
 * Regeln:
 *  - Jede lokale Änderung steht im Ausgangskorb (_outbox, Trigger aus Migration v6).
 *  - Senden vor Empfangen. Gesendet wird je (tbl, uid) der aktuelle Stand (oder „gelöscht“).
 *  - Empfangen: alles mit rev > letzter rev (mit kleiner Überlappung), Kontakte zuerst.
 *  - Konflikt: Steht ein Datensatz noch im Ausgangskorb, gewinnt die lokale Änderung.
 *  - Beim Einspielen steht _meta 'stumm' → die Trigger legen nichts in den Ausgangskorb.
 */
(function (root) {
  'use strict';

  const ORDER = ['settings', 'contacts', 'kunden_info', 'kunden_products', 'bis_gaeste', 'ffg_plan', 'umsatz', 'wochenplan'];
  const rank = t => { const i = ORDER.indexOf(t); return i < 0 ? 99 : i; };
  const OVERLAP = 100;

  function colsOf(core, tbl) {
    core._cols = core._cols || {};
    if (!core._cols[tbl]) core._cols[tbl] = core.all(`PRAGMA table_info(${tbl})`).map(r => r.name);
    return core._cols[tbl];
  }
  const without = (row, keys) => { const o = {}; for (const k in row) if (!keys.includes(k)) o[k] = row[k]; return o; };
  const contactByUid = (core, uid) => (uid ? core.one('SELECT id, uid FROM contacts WHERE uid=?', [uid]) : null);
  const contactUid = (core, id) => { const r = core.one('SELECT uid FROM contacts WHERE id=?', [id]); return r ? r.uid : null; };
  const splitProd = uid => { const i = uid.indexOf(':'); return i < 0 ? [uid, ''] : [uid.slice(0, i), uid.slice(i + 1)]; };
  const parseWeek = uid => { const m = /^w:(\d+)-(\d+)-(\d+)-(\d+)$/.exec(uid); return m ? m.slice(1).map(Number) : null; };

  /** Aktueller lokaler Stand eines Datensatzes als data-Objekt (oder null = gelöscht). */
  function localRecord(core, tbl, uid) {
    switch (tbl) {
      case 'contacts': {
        const r = core.one('SELECT * FROM contacts WHERE uid=?', [uid]);
        return r ? without(r, ['id', 'uid']) : null;
      }
      case 'kunden_info': {
        const c = contactByUid(core, uid); if (!c) return null;
        const r = core.one('SELECT * FROM kunden_info WHERE contact_id=?', [c.id]);
        return r ? Object.assign(without(r, ['contact_id']), { contact_uid: uid }) : null;
      }
      case 'kunden_products': {
        const [cu, p] = splitProd(uid); const c = contactByUid(core, cu); if (!c) return null;
        return core.one('SELECT 1 AS x FROM kunden_products WHERE contact_id=? AND product=?', [c.id, p]) ? { contact_uid: cu, product: p } : null;
      }
      case 'bis_gaeste': case 'ffg_plan': {
        const r = core.one(`SELECT * FROM ${tbl} WHERE uid=?`, [uid]);
        return r ? Object.assign(without(r, ['id', 'uid', 'contact_id']), { contact_uid: contactUid(core, r.contact_id) }) : null;
      }
      case 'umsatz': {
        const r = core.one('SELECT * FROM umsatz WHERE uid=?', [uid]);
        return r ? without(r, ['id', 'uid']) : null;
      }
      case 'wochenplan': {
        const k = parseWeek(uid); if (!k) return null;
        return core.one('SELECT * FROM wochenplan WHERE year=? AND week=? AND day=? AND slot=?', k) || null;
      }
      case 'settings': {
        const r = core.one('SELECT key, value FROM settings WHERE key=?', [uid.slice(2)]);
        return r || null;
      }
      default: return null;
    }
  }

  /** Nur bekannte Spalten übernehmen (neuere Programmversionen dürfen mehr Felder schicken). */
  function fields(core, tbl, data, skip) {
    const cols = colsOf(core, tbl), o = {};
    for (const k of Object.keys(data || {})) if (cols.includes(k) && !skip.includes(k)) o[k] = data[k];
    return o;
  }
  function upsertBy(core, tbl, where, whereVals, f, extra) {
    const ex = core.one(`SELECT 1 AS x FROM ${tbl} WHERE ${where}`, whereVals);
    const all = Object.assign({}, f, extra);
    const cols = Object.keys(all);
    if (ex) {
      const set = Object.keys(f);
      if (set.length) core.run(`UPDATE ${tbl} SET ${set.map(c => `${c}=?`).join(',')} WHERE ${where}`, [...set.map(c => f[c]), ...whereVals]);
    } else {
      core.run(`INSERT INTO ${tbl} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map(c => all[c]));
    }
  }

  /** Einen Datensatz vom Server einspielen. Gibt true zurück, wenn er verarbeitet wurde. */
  function apply(core, rec) {
    const { tbl, uid, deleted } = rec; const data = rec.data || {};
    switch (tbl) {
      case 'contacts':
        if (deleted) { core.run('DELETE FROM contacts WHERE uid=?', [uid]); return true; }
        upsertBy(core, 'contacts', 'uid=?', [uid], fields(core, 'contacts', data, ['id', 'uid']), { uid });
        return true;
      case 'kunden_info': {
        const c = contactByUid(core, data.contact_uid || uid); if (!c) return false;
        if (deleted) { core.run('DELETE FROM kunden_info WHERE contact_id=?', [c.id]); return true; }
        upsertBy(core, 'kunden_info', 'contact_id=?', [c.id], fields(core, 'kunden_info', data, ['contact_id', 'contact_uid']), { contact_id: c.id });
        return true;
      }
      case 'kunden_products': {
        const [cu, p] = splitProd(uid); const c = contactByUid(core, cu); if (!c) return false;
        if (deleted) core.run('DELETE FROM kunden_products WHERE contact_id=? AND product=?', [c.id, p]);
        else core.run('INSERT OR IGNORE INTO kunden_products (contact_id, product) VALUES (?,?)', [c.id, p]);
        return true;
      }
      case 'bis_gaeste': case 'ffg_plan': {
        if (deleted) { core.run(`DELETE FROM ${tbl} WHERE uid=?`, [uid]); return true; }
        const c = contactByUid(core, data.contact_uid); if (!c) return false;
        upsertBy(core, tbl, 'uid=?', [uid], fields(core, tbl, data, ['id', 'uid', 'contact_id', 'contact_uid']), { uid, contact_id: c.id });
        return true;
      }
      case 'umsatz':
        if (deleted) { core.run('DELETE FROM umsatz WHERE uid=?', [uid]); return true; }
        upsertBy(core, 'umsatz', 'uid=?', [uid], fields(core, 'umsatz', data, ['id', 'uid']), { uid });
        return true;
      case 'wochenplan': {
        const k = parseWeek(uid); if (!k) return false;
        if (deleted) { core.run('DELETE FROM wochenplan WHERE year=? AND week=? AND day=? AND slot=?', k); return true; }
        upsertBy(core, 'wochenplan', 'year=? AND week=? AND day=? AND slot=?', k, fields(core, 'wochenplan', data, ['year', 'week', 'day', 'slot']), { year: k[0], week: k[1], day: k[2], slot: k[3] });
        return true;
      }
      case 'settings': {
        const key = uid.slice(2);
        if (deleted) { core.run('DELETE FROM settings WHERE key=?', [key]); return true; }
        core.run('INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [key, data.value == null ? null : String(data.value)]);
        return true;
      }
      default: return false;
    }
  }

  /** Alle Datensätze der lokalen Datenbank (für den ersten Upload). */
  function allKeys(core) {
    const keys = [];
    for (const r of core.all('SELECT key FROM settings')) keys.push(['settings', 's:' + r.key]);
    for (const r of core.all('SELECT uid FROM contacts WHERE uid IS NOT NULL')) keys.push(['contacts', r.uid]);
    for (const r of core.all('SELECT c.uid FROM kunden_info k JOIN contacts c ON c.id=k.contact_id')) keys.push(['kunden_info', r.uid]);
    for (const r of core.all('SELECT c.uid, p.product FROM kunden_products p JOIN contacts c ON c.id=p.contact_id')) keys.push(['kunden_products', r.uid + ':' + r.product]);
    for (const t of ['bis_gaeste', 'ffg_plan', 'umsatz']) for (const r of core.all(`SELECT uid FROM ${t} WHERE uid IS NOT NULL`)) keys.push([t, r.uid]);
    for (const r of core.all('SELECT year, week, day, slot FROM wochenplan')) keys.push(['wochenplan', `w:${r.year}-${r.week}-${r.day}-${r.slot}`]);
    return keys;
  }
  const toRecords = (core, keys) => keys
    .map(([tbl, uid]) => { const d = localRecord(core, tbl, uid); return { tbl, uid, data: d, deleted: !d }; })
    .sort((a, b) => rank(a.tbl) - rank(b.tbl));

  function counts(core) {
    const o = {}; for (const [tbl] of allKeys(core)) o[tbl] = (o[tbl] || 0) + 1; return o;
  }

  const meta = (core, k) => { const r = core.one('SELECT v FROM _meta WHERE k=?', [k]); return r ? r.v : null; };
  const setMeta = (core, k, v) => { if (v == null) core.run('DELETE FROM _meta WHERE k=?', [k]); else core.run('INSERT INTO _meta (k, v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', [k, String(v)]); };

  function pending(core) {
    const max = core.one('SELECT MAX(seq) AS m FROM _outbox').m || 0;
    const keys = core.all('SELECT tbl, uid FROM _outbox WHERE seq <= ? GROUP BY tbl, uid', [max]).map(r => [r.tbl, r.uid]);
    return { maxSeq: max, records: toRecords(core, keys) };
  }
  const pendingCount = core => core.one('SELECT COUNT(*) AS n FROM (SELECT DISTINCT tbl, uid FROM _outbox)').n;

  /**
   * Würde der Datensatz vom Server lokal nichts ändern? (z. B. das Echo der eigenen Änderung nach dem Senden)
   * Verglichen werden nur Felder, die der Server schickt und die es lokal gibt – genau die, die apply() schreiben würde.
   */
  function unveraendert(core, rec) {
    const cur = localRecord(core, rec.tbl, rec.uid);
    if (rec.deleted) return !cur;
    if (!cur) return false;
    const d = rec.data || {};
    for (const k of Object.keys(d)) {
      if (!(k in cur)) continue;
      const a = cur[k], b = d[k];
      if (a == null && b == null) continue;
      if (a == null || b == null || String(a) !== String(b)) return false;
    }
    return true;
  }

  /** Vom Server empfangene Datensätze einspielen (ohne Ausgangskorb). changed zählt nur echte Änderungen. */
  function applyAll(core, recs) {
    const waiting = new Set(core.all('SELECT DISTINCT tbl || char(9) || uid AS k FROM _outbox').map(r => r.k));
    const list = recs.slice().sort((a, b) => rank(a.tbl) - rank(b.tbl) || a.rev - b.rev);
    let changed = 0, maxRev = 0;
    core.run('BEGIN');
    try {
      setMeta(core, 'stumm', '1');
      for (const r of list) {
        if (r.rev > maxRev) maxRev = r.rev;
        if (waiting.has(r.tbl + '\t' + r.uid)) continue;
        if (unveraendert(core, r)) continue;
        if (apply(core, r)) changed++;
      }
      setMeta(core, 'stumm', null);
      core.run('COMMIT');
    } catch (e) { core.run('ROLLBACK'); throw e; }
    return { changed, maxRev };
  }

  /** Alles neu senden (nach Wiederherstellung einer Sicherung im Cloud-Modus). */
  function markAllDirty(core) {
    for (const [tbl, uid] of allKeys(core)) core.run('INSERT INTO _outbox (tbl, uid) VALUES (?,?)', [tbl, uid]);
    setMeta(core, 'voll', '1');
  }

  /**
   * Ein Durchgang: senden, dann empfangen.
   * net: { push(ownerId, records), pull(ownerId, sinceRev) → [{tbl,uid,data,deleted,rev}], serverKeys(ownerId) → [{tbl,uid}] }
   */
  async function run(core, net, ownerId, opts) {
    opts = opts || {};
    const p = pending(core);
    let recs = p.records;
    if (meta(core, 'voll')) {
      const local = new Set(allKeys(core).map(([t, u]) => t + '\t' + u));
      const have = new Set(recs.map(r => r.tbl + '\t' + r.uid));
      for (const k of await net.serverKeys(ownerId)) {
        const key = k.tbl + '\t' + k.uid;
        if (!local.has(key) && !have.has(key)) recs.push({ tbl: k.tbl, uid: k.uid, data: null, deleted: true });
      }
      recs = recs.sort((a, b) => rank(a.tbl) - rank(b.tbl));
    }
    if (recs.length) await net.push(ownerId, recs);
    if (p.maxSeq) core.run('DELETE FROM _outbox WHERE seq <= ?', [p.maxSeq]);
    setMeta(core, 'voll', null);
    if (opts.pushOnly) return { pushed: recs.length, pulled: 0, changed: 0 };
    const since = Math.max(0, (parseInt(meta(core, 'rev'), 10) || 0) - OVERLAP);
    const got = await net.pull(ownerId, since);
    const r = applyAll(core, got);
    if (r.maxRev > (parseInt(meta(core, 'rev'), 10) || 0)) setMeta(core, 'rev', r.maxRev);
    return { pushed: recs.length, pulled: got.length, changed: r.changed };
  }

  const Sync = { ORDER, localRecord, apply, applyAll, unveraendert, allKeys, toRecords, counts, pending, pendingCount, markAllDirty, run, meta, setMeta,
    allRecords: core => toRecords(core, allKeys(core)) };
  if (typeof module !== 'undefined' && module.exports) module.exports = Sync;
  else root.PPSync = Sync;
})(typeof self !== 'undefined' ? self : this);

/* Partner+ – Oberfläche (Deutsch / Russisch, hell / dunkel) */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MONTHS_DE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const MONTHS_RU = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  const SEL = (window.Core && window.Core.SELEKTION) || [
    { key: 'R', color: '#e03131', label: 'Heißer Kontakt', ru: 'Горячий контакт' }, { key: 'B', color: '#1c6dd0', label: 'Autorität', ru: 'Авторитет' },
    { key: 'G', color: '#2f9e44', label: 'Potenzieller Partner', ru: 'Потенциальный партнёр' }, { key: 'O', color: '#f08c00', label: 'Starker potenzieller Partner', ru: 'Сильный потенциальный партнёр' },
    { key: 'F', color: '#9c36b5', label: 'Fürsprecher', ru: 'Сторонник', info: 'Angesehen in seinem Umfeld, seine Meinung zählt', infoRu: 'Авторитет в своём кругу, его мнение важно' }];
  const now = new Date();
  const TOUCH = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  // Umgebung: Produktiv oder Test (umgebung.js, beim Bauen erzeugt). Test hat eigenen Speicher auf dem Gerät.
  const UMG = window.PP_UMGEBUNG || { ziel: 'prod' };
  const TEST = UMG.ziel === 'test';
  const LS = k => (UMG.speicher || 'pp-') + k;

  // ---------- Sprache ----------
  // lang = Sprache der Oberfläche. Beim Überfahren zeigt ein Hinweis die jeweils andere Sprache.
  let lang = 'de';
  const t = (de, ru) => (lang === 'ru' ? ru : de);
  const other = (de, ru) => (lang === 'ru' ? de : ru);
  /** Text mit Übersetzung beim Überfahren */
  const L = (de, ru) => (de === ru ? esc(de) : `<span class="tr" data-tip="${esc(other(de, ru))}">${esc(t(de, ru))}</span>`);
  /** nur das Attribut (für ganze Buttons/Links) */
  const tipA = (de, ru) => (de === ru ? '' : ` data-tip="${esc(other(de, ru))}"`);
  const MONTHS = () => (lang === 'ru' ? MONTHS_RU : MONTHS_DE);
  const mon = i => MONTHS()[i];
  const monL = i => L(MONTHS_DE[i], MONTHS_RU[i]);
  const MON = () => MONTHS().map(m => m.slice(0, 3));
  const selLabel = s => t(s.label, s.ru);

  // Schwebender Hinweis (fährt kurz ein, wird nie abgeschnitten)
  const tip = document.createElement('div'); tip.id = 'tip'; tip.className = 'tip'; tip.hidden = true; document.body.appendChild(tip);
  let tipEl = null, tipTimer = null;
  // Reicher Hinweis (Chat-Vorschau): Funktion liefert fertiges, escaptes HTML oder null → sonst reiner Text
  let tipHtml = null;
  // passt der Text nicht ins Eingabefeld? (Messung über Canvas, gleiche Schrift wie das Feld)
  const messCanvas = document.createElement('canvas');
  const abgeschnitten = el => {
    const cs = getComputedStyle(el), ctx = messCanvas.getContext('2d'); if (!ctx) return true;
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const platz = el.clientWidth - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0);
    return ctx.measureText(el.value != null ? el.value : el.textContent).width > platz + 0.5;
  };
  // getippte Bemerkung gleich als Hinweis übernehmen
  document.addEventListener('input', e => {
    const i = e.target; if (!i || !i.matches || !i.matches('input[data-f="bemerkungen"]')) return;
    if (i.value) { i.dataset.tip = i.value; i.dataset.note = '1'; i.dataset.voll = '1'; } else { delete i.dataset.tip; delete i.dataset.note; delete i.dataset.voll; }
  });
  const tipFill = el => {
    const h = tipHtml ? tipHtml(el) : null;
    if (h) { tip.innerHTML = h; tip.classList.remove('note'); tip.classList.add('rich'); }
    else { tip.textContent = el.dataset.tip; tip.classList.remove('rich'); tip.classList.toggle('note', !!el.dataset.note); }
    return !!h;
  };
  document.addEventListener('mouseover', e => {
    const el = e.target.closest('[data-tip]');
    if (el === tipEl) return;
    tipEl = el; clearTimeout(tipTimer); tip.hidden = true; tip.classList.remove('in');
    if (!el) return;
    tipTimer = setTimeout(() => {
      if (!el.isConnected || (el.dataset.voll && !abgeschnitten(el))) return;
      tipFill(el); tip.hidden = false;
      const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      let x = r.left, y = r.bottom + 6;
      if (el.closest('nav')) { x = r.right + 8; y = r.top + (r.height - h) / 2; }
      const cm = el.closest('#cellmenu'); if (cm) { const mr = cm.getBoundingClientRect(); x = mr.right + 8 + w > innerWidth - 8 ? mr.left - w - 8 : mr.right + 8; y = r.top + (r.height - h) / 2; }
      x = Math.max(8, Math.min(x, innerWidth - w - 8)); if (y + h > innerHeight - 8) y = r.top - h - 6;
      tip.style.left = x + 'px'; tip.style.top = y + 'px';
      requestAnimationFrame(() => tip.classList.add('in'));
    }, 250);
  });
  document.addEventListener('scroll', () => { tip.hidden = true; tipEl = null; }, true);
  // Touch (iPad): Finger kurz gedrückt halten zeigt die Übersetzung / den Kommentar
  let pressTimer = null, hideTimer = null;
  document.addEventListener('touchstart', e => {
    const el = e.target.closest('[data-tip]'); clearTimeout(pressTimer); if (!el) return;
    pressTimer = setTimeout(() => {
      if (el.dataset.voll && !abgeschnitten(el)) return;
      const reich = tipFill(el); tip.hidden = false;
      const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      let x = Math.max(8, Math.min(r.left, innerWidth - w - 8)), y = r.top - h - 8; if (y < 8) y = r.bottom + 8;
      tip.style.left = x + 'px'; tip.style.top = y + 'px'; requestAnimationFrame(() => tip.classList.add('in'));
      clearTimeout(hideTimer); hideTimer = setTimeout(() => { tip.hidden = true; tip.classList.remove('in'); }, reich ? 6000 : 2500);
    }, 450);
  }, { passive: true });
  document.addEventListener('click', () => { tip.hidden = true; tip.classList.remove('in'); clearTimeout(tipTimer); }, true);
  ['touchend', 'touchmove', 'touchcancel'].forEach(ev => document.addEventListener(ev, () => clearTimeout(pressTimer), { passive: true }));

  // ---------- API: Desktop (Electron) oder Browser-Vorschau ----------
  let api, info = {};
  async function makeApi() {
    if (window.desktop) return { call: (m, ...a) => window.desktop.call(m, ...a), mode: 'desktop' };
    // ---- Web / iPad: dieselbe Logik, Datenbank im Speicher des Geräts (IndexedDB) ----
    const SQL = await window.initSqlJs(window.SQLJS_WASM_B64
      ? { wasmBinary: Uint8Array.from(atob(window.SQLJS_WASM_B64), c => c.charCodeAt(0)) }
      : { locateFile: f => f });
    const store = await openStore();
    // Cloud: angemeldet → eigene Datenbank je Partner ('db:<id>'); sonst die lokale ('db', mit Beispieldaten)
    const Cloud = window.PPCloud, Sync = window.PPSync;
    const cloudOn = !!(Cloud && Sync && Cloud.loggedIn());
    // 0.14.5 (Wunsch Oleksii): mit Cloud, aber nicht angemeldet → nur die Anmeldeseite, keine Beispieldaten.
    // Die lokale Datenbank 'db' (falls vorhanden) wird dabei weder gelesen noch überschrieben; übernehmen geht nach der Anmeldung.
    const nurAnmeldung = !!(Cloud && Sync) && !cloudOn;
    const pid = cloudOn ? Cloud.partnerId() : null;
    const DBKEY = cloudOn ? 'db:' + pid : 'db', SNAPKEY = cloudOn ? 'snapshots:' + pid : 'snapshots';
    let bytes = nurAnmeldung ? null : await store.get(DBKEY);
    if (!bytes && !cloudOn && !nurAnmeldung) { // ältere Vorschau-Daten aus localStorage übernehmen
      try { const s = localStorage.getItem(LS('db')); if (s) bytes = Uint8Array.from(atob(s), c => c.charCodeAt(0)); } catch (e) { /* */ }
    }
    let db;
    try { db = bytes ? new SQL.Database(bytes) : new SQL.Database(); } catch (e) { db = new SQL.Database(); bytes = null; }
    let core = new window.Core(db);
    if (bytes && core.schemaVersion() < window.Core.MIGRATIONS.length) await snapshot('vor-update');
    core.migrate();
    if (!bytes && !cloudOn && !nurAnmeldung) core.seed(now.getFullYear());
    let timer = null;
    const persistNow = async () => { clearTimeout(timer); timer = null; if (nurAnmeldung) return; await store.set(DBKEY, db.export()); };
    const persist = () => { clearTimeout(timer); timer = setTimeout(persistNow, 250); scheduleSync(2500); };
    // ---- Synchronisation (nur angemeldet) ----
    const sync = { on: cloudOn, status: cloudOn ? 'wait' : 'local', at: null, pending: 0, msg: '' };
    let syncing = null, syncTimer = null, lastMeldung = 0, lastHinweise = 0;
    function scheduleSync(ms) { if (!cloudOn) return; clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, ms); }
    function syncNow() {
      if (!cloudOn) return Promise.resolve(sync);
      if (syncing) { scheduleSync(1500); return syncing; }
      syncing = (async () => {
        sync.status = 'busy'; hooks.status(sync);
        try {
          const r = await Sync.run(core, Cloud, pid);
          sync.status = 'ok'; sync.at = new Date().toISOString(); sync.msg = '';
          if (r.pushed || r.pulled) await persistNow();
          if (r.changed) hooks.change(r);
          if (Date.now() - lastMeldung > 10 * 60000) { lastMeldung = Date.now(); Cloud.rpc('sync_gemeldet').catch(() => {}); }
          if (Date.now() - lastHinweise > 10 * 60000) {
            lastHinweise = Date.now();
            Cloud.hinweise().then(h => hooks.hinweise(h)).catch(() => {});
            Cloud.me().then(p => hooks.me(p)).catch(() => {}); // Stufe, Admin, Bereiche können sich geändert haben
          }
        } catch (e) {
          sync.status = e.offline ? 'offline' : e.auth ? 'auth' : 'error'; sync.msg = e.message || String(e);
        }
        try { sync.pending = Sync.pendingCount(core); } catch (e) { /* */ }
        syncing = null; hooks.status(sync); return sync;
      })();
      return syncing;
    }
    if (cloudOn) {
      setInterval(() => { if (!document.hidden) { syncNow(); if (view) viewSync(); } }, 60000);
      window.addEventListener('online', () => syncNow());
      document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleSync(300); });
      setTimeout(syncNow, 400);
    }
    // ---- Daten eines Partners aus meinem Team (0.10): eigene Datenbank im Arbeitsspeicher ----
    let view = null; // { id, core, edit, fehler }
    let viewTimer = null, viewSyncing = null;
    function viewSync() {
      if (!view) return Promise.resolve();
      if (viewSyncing) { clearTimeout(viewTimer); viewTimer = setTimeout(viewSync, 1500); return viewSyncing; }
      const v = view;
      viewSyncing = (async () => {
        try { const r = await Sync.run(v.core, Cloud, v.id); v.fehler = ''; if (r.changed && view === v) hooks.change(r); }
        catch (e) { v.fehler = e.offline ? 'offline' : (e.message || String(e)); }
        viewSyncing = null;
      })();
      return viewSyncing;
    }
    // ---- Kunden meiner VM (0.15): je VM eine Kopie im Arbeitsspeicher, nur lesen (der Server erlaubt das, weil der VM in meinem Ast liegt) ----
    const vmKopien = new Map(); // id → { core, zeit }
    async function vmHolen(v, id) {
      const alt = parseInt(Sync.meta(v.core, 'rev'), 10) || 0;
      const rows = await Cloud.pull(id, Math.max(0, alt - 50));
      const r = Sync.applyAll(v.core, rows);
      const mx = r && r.maxRev ? r.maxRev : rows.reduce((m, x) => Math.max(m, x.rev || 0), 0);
      if (mx > alt) Sync.setMeta(v.core, 'rev', mx);
      v.zeit = Date.now();
    }
    const dataCount = o => Object.entries(o || {}).filter(([k]) => k !== 'settings').reduce((a, [, v]) => a + v, 0);
    window.addEventListener('pagehide', () => { if (timer) persistNow(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && timer) persistNow(); });
    await persistNow();
    // Gerät bitten, die Daten nicht automatisch zu löschen
    let persisted = false;
    try { if (navigator.storage && navigator.storage.persist) persisted = await navigator.storage.persist(); } catch (e) { /* */ }
    // Automatischer Schnappschuss pro Tag (die letzten 10 im Gerät)
    async function snapshot(reason) {
      if (nurAnmeldung) return; // nichts im Gerät ändern, solange niemand angemeldet ist
      const list = (await store.get(SNAPKEY)) || [];
      list.unshift({ ts: new Date().toISOString(), reason, data: (db || null) ? db.export() : bytes });
      while (list.length > 10) list.pop();
      await store.set(SNAPKEY, list);
    }
    const snaps = (await store.get(SNAPKEY)) || [];
    if (!snaps.length || snaps[0].ts.slice(0, 10) !== new Date().toISOString().slice(0, 10)) await snapshot('start');
    const stamp = () => new Date().toISOString().slice(0, 10);
    const replaceDb = async u8 => {
      const test = new SQL.Database(u8); const c2 = new window.Core(test);
      c2.one('SELECT COUNT(*) AS n FROM contacts'); // prüft, ob es eine gültige Partner+-Datei ist
      await snapshot('vor-wiederherstellung');
      db = test; core = c2; core.migrate();
      if (cloudOn) { core.run('DELETE FROM _outbox'); Sync.markAllDirty(core); } // Cloud bekommt genau diesen Stand
      await persistNow(); scheduleSync(300);
    };
    const web = {
      info: () => ({ dbPath: t('Speicher dieses Geräts (Browser)', 'Память этого устройства (браузер)'), version: '0.22.0' + (TEST ? ' TEST' : ''), schema: core.schemaVersion(), web: true, persisted, pwa: !!window.PP_PWA, cloud: cloudOn, anmeldung: nurAnmeldung }),
      resetDemo: async () => { if (cloudOn || nurAnmeldung) throw new Error(t('Im Cloud-Modus nicht möglich', 'В облачном режиме недоступно')); await store.del('db'); try { localStorage.removeItem(LS('db')); } catch (e) { /* */ } location.reload(); },
      // ---- Cloud ----
      cloudState: () => (cloudOn ? { partner: Cloud.session.partner, email: Cloud.session.email, sync: Object.assign({}, sync) } : null),
      syncNow: () => syncNow(),
      /** Anmelden. ready=true: Datenbank für dieses Konto gibt es schon auf dem Gerät → neu laden. */
      cloudLogin: async (email, password) => {
        const p = await Cloud.signIn(email, password);
        if (cloudOn && p.id === pid) return { ready: true, same: true, partner: p };
        if (await store.get('db:' + p.id)) return { ready: true, partner: p };
        const server = await Cloud.serverCounts(p.id);
        return { ready: false, partner: p, server: dataCount(server) ? server : null };
      },
      /** Erste Anmeldung auf diesem Gerät: 'server' (Daten holen) oder 'empty' (neu, leer). Die Daten ohne Anmeldung bleiben unberührt. */
      cloudSetup: async choice => {
        const p = Cloud.session.partner;
        const d2 = new SQL.Database();
        const c2 = new window.Core(d2); c2.migrate();
        if (choice === 'empty') {
          for (const k of ['lang', 'theme']) { const r = core.one('SELECT value FROM settings WHERE key=?', [k]); if (r) c2.saveSetting(k, r.value); }
        }
        await Sync.run(c2, Cloud, p.id);
        await store.set('db:' + p.id, d2.export());
        return Sync.counts(c2);
      },
      cloudLogout: async () => { await persistNow(); await Cloud.signOut(); return true; },
      /** Gibt es auf diesem Gerät Daten ohne Anmeldung (Schlüssel 'db')? */
      lokalInfo: async () => {
        if (!cloudOn) return null;
        const b = await store.get('db'); if (!b) return null;
        let n = 0, beispiel = false;
        try {
          const d = new SQL.Database(b); const namen = new window.Core(d).all('SELECT name FROM contacts').map(r => r.name); d.close(); n = namen.length;
          // nur die frei erfundenen Beispieldaten früherer Versionen (alle Namen aus seed) → nichts anbieten
          if (n) { const d2 = new SQL.Database(); const c2 = new window.Core(d2); c2.migrate(); c2.seed(now.getFullYear()); const muster = new Set(c2.all('SELECT name FROM contacts').map(r => r.name)); d2.close(); beispiel = namen.every(x => muster.has(x)); }
        } catch (e) { return null; }
        return { contacts: n, konto: core.one('SELECT COUNT(*) AS n FROM contacts').n, beispiel };
      },
      /** Daten ohne Anmeldung ins Konto übernehmen: ersetzt die Daten im Konto (vorher Schnappschuss), dann senden und prüfen */
      lokalUebernehmen: async () => {
        const b = await store.get('db'); if (!b) throw new Error(t('Auf diesem Gerät gibt es keine Daten ohne Anmeldung.', 'На этом устройстве нет данных без входа.'));
        await replaceDb(new Uint8Array(b));
        for (let i = 0; i < 4 && Sync.pendingCount(core); i++) await syncNow();
        if (Sync.pendingCount(core)) throw new Error(t('Übernommen, aber noch nicht alles gesendet (Verbindung?). Es wird automatisch weiter versucht.', 'Перенесено, но ещё не всё отправлено (связь?). Программа будет пробовать дальше сама.'));
        const want = Sync.counts(core), got = await Cloud.serverCounts(pid);
        const miss = Object.keys(want).filter(k => (got[k] || 0) !== want[k]);
        if (miss.length) throw new Error(t('Abgleich unvollständig: ', 'Сверка неполная: ') + miss.join(', '));
        return want;
      },
      /** Daten eines Partners aus meinem Team öffnen (edit: Server erlaubt es nur dem direkten Betreuer mit Erlaubnis) */
      ansicht: async (id, edit) => {
        const c2 = new window.Core(new SQL.Database()); c2.migrate();
        const rows = await Cloud.pull(id, 0);
        const r = Sync.applyAll(c2, rows);
        Sync.setMeta(c2, 'rev', r && r.maxRev ? r.maxRev : rows.reduce((m, x) => Math.max(m, x.rev || 0), 0));
        if (view) { clearTimeout(viewTimer); try { view.core.db.close(); } catch (e) { /* */ } }
        view = { id, core: c2, edit: !!edit, fehler: '' };
        return Sync.counts(c2);
      },
      ansichtEnde: async force => {
        if (!view) return true;
        clearTimeout(viewTimer);
        if (view.edit && Sync.pendingCount(view.core)) {
          await viewSync();
          if (Sync.pendingCount(view.core) && !force) throw Object.assign(new Error('nicht_gesendet'), { code: 'nicht_gesendet' });
        }
        try { view.core.db.close(); } catch (e) { /* */ }
        view = null; return true;
      },
      ansichtStatus: () => (view ? { id: view.id, edit: view.edit, pending: Sync.pendingCount(view.core), fehler: view.fehler } : null),
      /** Kunden (Kreuz bei „Kunde“) meiner direkten VM: [{id, kontakte, kunden} | {id, fehler}] – nur lesen */
      vmKunden: async ids => {
        ids = ids || [];
        for (const id of [...vmKopien.keys()]) if (!ids.includes(id)) { try { vmKopien.get(id).core.db.close(); } catch (e) { /* */ } vmKopien.delete(id); }
        const out = [];
        for (const id of ids) {
          let v = vmKopien.get(id);
          try {
            if (!v) { const c2 = new window.Core(new SQL.Database()); c2.migrate(); const neu = { core: c2, zeit: 0 }; await vmHolen(neu, id); vmKopien.set(id, v = neu); }
            else if (Date.now() - v.zeit > 15000) await vmHolen(v, id);
          } catch (e) { if (!v) { out.push({ id, fehler: e.offline ? 'offline' : (e.message || String(e)) }); continue; } }
          out.push({ id, kontakte: v.core.all('SELECT * FROM contacts WHERE kunde=1 ORDER BY name'), kunden: v.core.listKunden() });
        }
        return out;
      },
      me: () => Cloud.me(),
      partners: () => Cloud.partners(),
      stufen: () => Cloud.stufen(),
      partnerAnlegen: o => Cloud.rpc('partner_anlegen', { p_vorname: o.vorname, p_nachname: o.nachname, p_email: o.email, p_telefon: o.telefon || '', p_stufe: o.stufe, p_betreuer: o.betreuer || null, p_neue_wurzel: !!o.wurzel }),
      partnerAendern: o => Cloud.rpc('partner_aendern', { p_id: o.id, p_vorname: o.vorname, p_nachname: o.nachname, p_email: o.email, p_telefon: o.telefon || '' }),
      partnerStufe: (id, stufe) => Cloud.rpc('partner_stufe', { p_id: id, p_stufe: stufe }),
      einladung: (id, art) => Cloud.rpc('einladung_erstellen', { p_id: id, p_art: art || 'einladung' }),
      partnerVerschieben: (id, betreuer) => Cloud.rpc('partner_verschieben', { p_id: id, p_neuer_betreuer: betreuer }),
      partnerBereiche: (id, aus, ast) => Cloud.rpc('partner_bereiche', { p_id: id, p_aus: aus, p_ganzer_ast: !!ast }),
      partnerAdmin: (id, wert) => Cloud.rpc('partner_admin', { p_id: id, p_wert: !!wert }),
      partnerDeaktivieren: id => Cloud.rpc('partner_deaktivieren', { p_id: id }),
      partnerKennzahlen: () => Cloud.rpc('partner_kennzahlen'), // 0.15 / Migration 0006: Kontakte und Kunden je Partner in meiner Sicht
      partnerWoche: (jahr, woche) => Cloud.rpc('partner_woche', { p_jahr: jahr, p_woche: woche }), // 0.18 / Migration 0008: Wochenplan der Woche je Partner in meiner Sicht
      berichtTeam: (von, bis) => Cloud.bericht(von, bis, window.Core), // 0.22: Zahlen je Partner in meiner Sicht für einen Zeitraum (nur lesen)
      partnerZugang: (id, gesperrt) => Cloud.rpc('partner_zugang', { p_id: id, p_gesperrt: !!gesperrt }),
      geloeschteKunden: id => Cloud.rpc('geloeschte_kunden', { p_owner: id }),
      kundenWiederherstellen: (id, uids) => Cloud.rpc('kunden_wiederherstellen', { p_owner: id, p_uids: uids }),
      partnerWiederAufnehmen: (id, o) => Cloud.rpc('partner_wieder_aufnehmen', { p_id: id, p_vorname: o.vorname, p_nachname: o.nachname, p_telefon: o.telefon || '', p_stufe: o.stufe, p_betreuer: o.betreuer || null, p_neue_wurzel: !!o.wurzel }),
      protokoll: (id, limit) => Cloud.protokoll(id, limit),
      betreuerDarf: async v => { await Cloud.rpc('mein_betreuer_darf_bearbeiten', { p_wert: !!v }); return Cloud.me(); },
      betreuerName: async id => { const r = await Cloud.get('partners?select=vorname,nachname&id=eq.' + encodeURIComponent(id)); return r && r[0] ? `${r[0].vorname} ${r[0].nachname}`.trim() : ''; },
      hinweise: () => Cloud.hinweise(),
      hinweisGelesen: id => Cloud.hinweisGelesen(id),
      // ---- E-Mail ändern (0.14) ----
      partnerEmail: (id, email) => Cloud.rpc('partner_email_aendern', { p_id: id, p_email: email }),
      emailAendern: (neu, passwort) => Cloud.emailAendern(neu, passwort),
      // ---- Nachrichten zu Kunden (0.14): Faden = Kunden eines Partners (owner) + Kontakt-uid ----
      chatOwner: () => (view ? view.id : pid),
      nachrichtenUebersicht: owner => Cloud.nachrichtenUebersicht(owner),
      nachrichtenLesen: (owner, uid, gelesen) => Cloud.nachrichtenLesen(owner, uid, gelesen),
      nachrichtSchreiben: async (owner, uid, text) => {
        // Neuer Kontakt muss erst auf dem Server sein, sonst kennt ihn die Datenbank noch nicht
        if (owner === pid && Sync.pendingCount(core)) await syncNow();
        if (view && owner === view.id && view.edit && Sync.pendingCount(view.core)) await viewSync();
        return Cloud.nachrichtSchreiben(owner, uid, text);
      },
      nachrichtenUngelesen: () => Cloud.nachrichtenUngelesen(),
      lastExport: () => store.get('lastExport'),
      exportExcel: async () => {
        if (!window.ExcelJS) throw new Error(t('In dieser Vorschau nicht verfügbar', 'В этом превью недоступно'));
        const wb = window.PartnerExcel.build(core, window.Core, window.ExcelJS);
        const buf = await wb.xlsx.writeBuffer();
        return saveFile(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `PartnerPlus_${stamp()}.xlsx`);
      },
      importExcel: async () => {
        if (!window.ExcelJS) throw new Error(t('In dieser Vorschau nicht verfügbar', 'В этом превью недоступно'));
        const f = await pickFile('.xlsx'); if (!f) return null;
        const wb = new window.ExcelJS.Workbook(); await wb.xlsx.load(await f.arrayBuffer());
        await snapshot('vor-import');
        const r = window.PartnerExcel.importContacts(core, window.Core, wb); await persistNow(); return r;
      },
      backupNow: async () => {
        await persistNow();
        const name = await saveFile(new Blob([db.export()], { type: 'application/octet-stream' }), `PartnerPlus_Sicherung_${stamp()}.partnerplus`);
        if (name) await store.set('lastExport', new Date().toISOString());
        return name;
      },
      loadBackupFile: async () => {
        const f = await pickFile('.partnerplus,.sqlite,application/octet-stream'); if (!f) return null;
        await replaceDb(new Uint8Array(await f.arrayBuffer())); return f.name;
      },
      listBackups: async () => ((await store.get(SNAPKEY)) || []).map(s => ({ file: `${s.ts.slice(0, 16).replace('T', ' ')} · ${s.reason}`, id: s.ts, size: s.data ? s.data.length : 0 })),
      restoreBackup: async id => { const s = ((await store.get(SNAPKEY)) || []).find(x => x.ts === id || `${x.ts.slice(0, 16).replace('T', ' ')} · ${x.reason}` === id); if (!s) throw new Error('?'); await replaceDb(s.data); return true; },
      checkUpdates: async () => {
        if (!('serviceWorker' in navigator)) return { message: t('Updates kommen automatisch beim nächsten Öffnen.', 'Обновления приходят автоматически при следующем открытии.') };
        const reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update();
        return { message: t('Geprüft. Eine neue Version wird beim nächsten Öffnen geladen.', 'Проверено. Новая версия загрузится при следующем открытии.') };
      },
    };
    return {
      mode: 'web',
      call: async (m, ...a) => {
        if (web[m]) return web[m](...a);
        if (['openDataFolder', 'chooseDb'].includes(m)) throw new Error(t('Nur in der Desktop-App verfügbar', 'Доступно только в настольной программе'));
        const schreibt = /^(save|delete|add|set|seed|clear)/.test(m);
        // Daten eines Partners geöffnet: alles geht an seine Datenbank (Sprache/Farbe bleiben meine)
        if (view && !(m === 'saveSetting' && (a[0] === 'lang' || a[0] === 'theme'))) {
          if (schreibt && !view.edit) throw Object.assign(new Error('nur_lesen'), { code: 'nur_lesen', nurLesen: true });
          const r = view.core[m](...a);
          if (schreibt) { clearTimeout(viewTimer); viewTimer = setTimeout(viewSync, 1200); }
          return r;
        }
        const r = core[m](...a);
        if (schreibt) persist();
        return r;
      },
    };
  }
  // IndexedDB als einfacher Schlüssel-Wert-Speicher (Fallback: nur im Arbeitsspeicher)
  function openStore() {
    const mem = new Map();
    const memStore = { get: async k => mem.get(k), set: async (k, v) => { mem.set(k, v); }, del: async k => { mem.delete(k); } };
    return new Promise(resolve => {
      let req;
      try { req = indexedDB.open(UMG.idb || 'partnerplus', 1); } catch (e) { resolve(memStore); return; }
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onerror = () => resolve(memStore);
      req.onsuccess = () => {
        const idb = req.result;
        const tx = (mode, fn) => new Promise((res, rej) => { const t2 = idb.transaction('kv', mode); const r = fn(t2.objectStore('kv')); t2.oncomplete = () => res(r && r.result); t2.onerror = () => rej(t2.error); });
        resolve({ get: k => tx('readonly', s => s.get(k)), set: (k, v) => tx('readwrite', s => s.put(v, k)), del: k => tx('readwrite', s => s.delete(k)) });
      };
    });
  }
  // Datei speichern: auf iPad über das Teilen-Menü („In Dateien sichern“), sonst Download
  async function saveFile(blob, name) {
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return name; } catch (e) { if (e && e.name === 'AbortError') return null; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    return name;
  }
  function pickFile(accept) {
    return new Promise(resolve => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.style.display = 'none';
      i.onchange = () => { resolve(i.files[0] || null); i.remove(); };
      document.body.appendChild(i); i.click();
    });
  }
  const call = (m, ...a) => api.call(m, ...a).catch(e => {
    toast(errText(e));
    if (e && e.nurLesen) { setTimeout(() => { if (!editing()) render(); }, 60); return new Promise(() => {}); } // nur ansehen: Aufrufer bleibt stehen, Anzeige wird zurückgesetzt
    throw e;
  });
  // Rückmeldungen aus der Synchronisation an die Oberfläche
  const hooks = { change: () => {}, status: () => {}, hinweise: () => {}, me: () => {} };
  // Fehlercodes vom Server → Text
  const ERR = {
    offline: ['Keine Verbindung zum Internet', 'Нет соединения с интернетом'],
    invalid_credentials: ['E-Mail oder Passwort falsch', 'Неверный e-mail или пароль'],
    invalid_grant: ['E-Mail oder Passwort falsch', 'Неверный e-mail или пароль'],
    kein_partner: ['Für dieses Konto gibt es keinen Partner-Zugang', 'Для этой учётной записи нет доступа партнёра'],
    nicht_angemeldet: ['Bitte anmelden', 'Пожалуйста, войдите'],
    keine_berechtigung: ['Keine Berechtigung', 'Нет прав'],
    email_fehlt: ['E-Mail fehlt', 'Не указан e-mail'],
    email_vergeben: ['Diese E-Mail ist schon vergeben (auch ausgeschiedene Partner behalten ihre E-Mail)', 'Этот e-mail уже занят (выбывшие партнёры тоже сохраняют свой e-mail)'],
    nicht_ausgeschieden: ['Dieser Partner ist nicht ausgeschieden', 'Этот партнёр не выбывал'],
    zugang_gesperrt: ['Dein Zugang ist gesperrt. Bitte wende dich an deinen Betreuer.', 'Твой доступ закрыт. Обратись к своему Betreuer.'],
    partner_ausgeschieden: ['Dieser Zugang ist als ausgeschieden gesperrt. Bitte wende dich an deinen Betreuer.', 'Этот доступ закрыт (партнёр выбыл). Обратись к своему Betreuer.'],
    email_nach_anmeldung: ['Die E-Mail kann nach der ersten Anmeldung nicht mehr geändert werden', 'E-mail нельзя менять после первого входа'],
    stufe_unbekannt: ['Unbekannte Stufe', 'Неизвестная ступень'],
    stufe_zu_hoch: ['Die Stufe darf nicht höher sein als deine eigene', 'Ступень не может быть выше твоей'],
    vm_ohne_partner: ['Ein VM kann keine Partner haben', 'У VM не может быть партнёров'],
    fremde_struktur: ['Nur innerhalb deiner eigenen Struktur', 'Только внутри своей структуры'],
    andere_struktur_aufnehmen: ['Gehört zu einer anderen Struktur – wieder aufnehmen kann nur der Betreuer dort', 'Относится к другой структуре – снова принять может только Betreuer там'],
    hat_noch_partner: ['Hat noch eigene Partner – erst umhängen', 'У партнёра ещё есть свои партнёры, сначала перенеси их'],
    betreuer_unbekannt: ['Betreuer nicht gefunden', 'Betreuer не найден'],
    betreuer_deaktiviert: ['Betreuer ist deaktiviert', 'Betreuer отключён'],
    schon_angemeldet: ['Hat sich schon angemeldet – nutze „Passwort zurücksetzen“', 'Уже входил(а) — используй «Сбросить пароль»'],
    noch_nicht_angemeldet: ['Hat sich noch nicht angemeldet – nutze „Einladen“', 'Ещё не входил(а) — используй «Пригласить»'],
    partner_deaktiviert: ['Partner ist deaktiviert', 'Партнёр отключён'],
    link_ungueltig: ['Der Link ist ungültig oder abgelaufen. Bitte deinen Betreuer um einen neuen.', 'Ссылка недействительна или устарела. Попроси у своего Betreuer новую.'],
    password_short: ['Das Passwort braucht mindestens 10 Zeichen', 'Пароль должен быть не короче 10 знаков'],
    weak_password: ['Das Passwort ist zu schwach (mindestens 10 Zeichen)', 'Слишком слабый пароль (не короче 10 знаков)'],
    kreis: ['Ein Partner kann nicht in sein eigenes Team verschoben werden', 'Нельзя перенести партнёра внутрь его собственной команды'],
    eigentuemer_bleibt_admin: ['Der Eigentümer bleibt immer Hauptadministrator', 'Владелец всегда остаётся главным администратором'],
    letzter_admin: ['Es muss mindestens einen Hauptadministrator geben', 'Должен остаться хотя бы один главный администратор'],
    bereich_unbekannt: ['Unbekannter Bereich', 'Неизвестный раздел'],
    schon_dort: ['Ist schon in diesem Team', 'Уже в этой команде'],
    nur_lesen: ['Nur ansehen: diese Daten kannst du nicht ändern', 'Только просмотр: эти данные менять нельзя'],
    wp_gesperrt: ['Termine, die mehr als 7 Tage zurückliegen, lassen sich nicht mehr ändern – nur noch „stattgefunden / ausgefallen“.', 'Встречи старше 7 дней менять нельзя, можно только отметить, состоялась встреча или нет.'],
    nicht_gesendet: ['Änderungen sind noch nicht gesendet (keine Verbindung)', 'Изменения ещё не отправлены (нет связи)'],
    otp_expired: ['Der Code ist falsch oder abgelaufen. Fordere einen neuen an.', 'Код неверный или устарел. Запроси новый.'],
    same_password: ['Das ist dein bisheriges Passwort. Bitte wähle ein neues.', 'Это твой прежний пароль. Выбери новый.'],
    email_address_not_authorized: ['Der E-Mail-Versand ist noch nicht eingerichtet. Bitte deinen Betreuer um einen Link für ein neues Passwort.', 'Отправка писем ещё не настроена. Попроси у своего Betreuer ссылку для нового пароля.'],
    over_email_send_rate_limit: ['Zu viele E-Mails in kurzer Zeit. Bitte warte eine Minute und versuche es dann nochmal.', 'Слишком много писем за короткое время. Подожди минуту и попробуй снова.'],
    current_password_mismatch: ['Das bisherige Passwort stimmt nicht', 'Текущий пароль неверный'],
    current_password_required: ['Bitte das bisherige Passwort eingeben', 'Введи текущий пароль'],
    over_request_rate_limit: ['Zu viele Versuche in kurzer Zeit. Bitte warte eine Minute.', 'Слишком много попыток за короткое время. Подожди минуту.'],
    email_ungueltig: ['Bitte eine gültige E-Mail-Adresse eingeben', 'Введи правильный e-mail'],
    email_gleich: ['Das ist schon die aktuelle E-Mail', 'Это и так текущий e-mail'],
    passwort_falsch: ['Das Passwort stimmt nicht', 'Пароль неверный'],
    konto: ['Das Konto konnte nicht geändert werden. Bitte später nochmal versuchen.', 'Не удалось изменить учётную запись. Попробуй позже ещё раз.'],
    text_leer: ['Bitte eine Nachricht schreiben', 'Напиши сообщение'],
    text_zu_lang: ['Die Nachricht ist zu lang (höchstens 2000 Zeichen)', 'Сообщение слишком длинное (не больше 2000 знаков)'],
    kontakt_unbekannt: ['Dieser Kontakt ist noch nicht in der Cloud. Bitte kurz warten, bis synchronisiert ist.', 'Этого контакта ещё нет в облаке. Подожди немного, пока пройдёт синхронизация.'],
  };
  function errText(e) {
    if (!e) return '';
    const k = e.offline ? 'offline' : [e.code, e.message, e.body && e.body.error].find(x => x && ERR[x]);
    if (k) return t(ERR[k][0], ERR[k][1]);
    if (/Invalid login credentials/i.test(e.message || '')) return t(ERR.invalid_credentials[0], ERR.invalid_credentials[1]);
    return e.message || String(e);
  }

  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.classList.remove('hidden');
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  // ---------- Navigation ----------
  const VIEWS = [
    { id: 'kontakte', de: 'Kontakt-Potenzial', ru: 'Потенциал контактов' },
    { id: 'kunden', de: 'Kundenbestand', ru: 'Клиентская база' },
    { id: 'ffg', de: 'Potenzial FFG', ru: 'Потенциал FFG' },
    { id: 'umsatz', de: 'Umsatzplanung', ru: 'Планирование оборота' },
    { id: 'woche', de: 'Wochenplan', ru: 'План недели' },
    { sep: true },
    { id: 'auswertung', de: 'Auswertung', ru: 'Анализ' },
    { id: 'partner', de: 'Partner', ru: 'Партнёры', cloud: true },
    { id: 'daten', de: 'Daten & Backup', ru: 'Данные и бэкап' },
  ];
  // 0.17: Zeichen je Bereich – eingeklappt zeigt die Seitenleiste nur sie (Wunsch Oleksii 27.12.2026)
  const navIc = d => `<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const NAV_IC = {
    kontakte: navIc('<circle cx="7.5" cy="6.5" r="2.7"/><path d="M2.5 16.5c0-2.8 2.2-4.8 5-4.8s5 2 5 4.8"/><circle cx="14.3" cy="7.3" r="2.1"/><path d="M13.7 11.9c2.2.2 3.8 1.9 3.8 4.2"/>'),
    kunden: navIc('<path d="M10 2.3 16 4.6v4.6c0 3.9-2.5 6.9-6 8.5-3.5-1.6-6-4.6-6-8.5V4.6z"/><path d="m7.2 9.9 2 2 3.6-3.9"/>'),
    ffg: navIc('<circle cx="8" cy="6.5" r="2.9"/><path d="M2.5 16.8c0-3 2.4-5.1 5.5-5.1 1.2 0 2.3.3 3.2.9"/><path d="M15 11.5V17M12.2 14.2h5.6"/>'),
    umsatz: navIc('<path d="M3 3.5v13h14"/><path d="m5.8 12.8 3.4-3.6 2.6 2.4 4.4-5"/><path d="M13.4 6.4h2.9v2.9"/>'),
    woche: navIc('<rect x="3" y="4.2" width="14" height="12.6" rx="2"/><path d="M3 8.3h14M6.8 2.6v3M13.2 2.6v3M6.6 11.4h2M11.4 11.4h2M6.6 14h2"/>'),
    auswertung: navIc('<path d="M3 16.8h14"/><rect x="4.4" y="10" width="2.6" height="6.8" rx=".6"/><rect x="8.7" y="6" width="2.6" height="10.8" rx=".6"/><rect x="13" y="3.2" width="2.6" height="13.6" rx=".6"/>'),
    partner: navIc('<rect x="7.5" y="2.5" width="5" height="4" rx="1"/><rect x="2.5" y="13.5" width="5" height="4" rx="1"/><rect x="12.5" y="13.5" width="5" height="4" rx="1"/><path d="M10 6.5V10M5 13.5V10h10v3.5"/>'),
    daten: navIc('<ellipse cx="10" cy="5" rx="6" ry="2.5"/><path d="M4 5v10c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V5"/><path d="M4 10c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5"/>'),
    konto: navIc('<circle cx="10" cy="10" r="7.5"/><circle cx="10" cy="8.2" r="2.5"/><path d="M5.3 15.6c.9-1.9 2.6-3 4.7-3s3.8 1.1 4.7 3"/>'),
    zu: navIc('<rect x="2.5" y="3.5" width="15" height="13" rx="2.2"/><path d="M7.5 3.5v13M13.4 8l-2 2 2 2"/>'),
    auf: navIc('<rect x="2.5" y="3.5" width="15" height="13" rx="2.2"/><path d="M7.5 3.5v13M11.4 8l2 2-2 2"/>'),
  };
  // Seitenleiste eingeklappt? Je Gerät gemerkt; gilt nicht auf schmalen Bildschirmen (dort liegt die Leiste oben)
  const seiteZu = v => {
    try { if (v !== undefined) localStorage.setItem(LS('seiteZu'), v ? '1' : ''); return localStorage.getItem(LS('seiteZu')) === '1'; } catch (e) { return document.body.classList.contains('seite-zu'); }
  };
  let cloud = null; // { partner, email, sync } wenn angemeldet
  let ansicht = null; // { id, name, edit } wenn die Daten eines Partners aus meinem Team geöffnet sind
  // Vom Betreuer ausgeschaltete Bereiche (nur Oberfläche; „daten“ wird zu „Konto“, damit Abmelden immer geht)
  const bereicheAus = () => (cloud && cloud.partner && Array.isArray(cloud.partner.bereiche_aus) ? cloud.partner.bereiche_aus : []);
  const viewAn = id => !bereicheAus().includes(id) || id === 'daten';
  const datenAus = () => bereicheAus().includes('daten');
  const canPartners = () => !!(cloud && cloud.partner && (cloud.partner.is_admin || cloud.partner.stufe !== 'VM') && viewAn('partner'));
  const state = {
    view: 'kontakte', contacts: [],
    f: { chips: new Set(), colors: new Set(), ref: '', q: '', vmNur: '', neu: '', von: '', bis: '', sort: null, dir: 1, example: true },
    kb: { last: '', ohne: '', q: '', sort: null, dir: 1 }, ffgS: { q: '', sort: null, dir: 1 },
    year: now.getFullYear(), month: now.getMonth() + 1, umonth: now.getMonth() + 1,
    br: { tab: '', art: '', tag: '', von: '', bis: '', sort: null, dir: 1, auf: new Set(), zurueck: false }, // 0.22: Auswertung – Bericht für einen Zeitraum
  };
  function renderSide() {
    $('#brandSub').textContent = (TEST ? 'TEST · ' : '') + t('Prototyp 0.22.0', 'Прототип 0.22.0');
    $('#lang').innerHTML = `<button data-lang="de" class="${lang === 'de' ? 'on' : ''}" data-tip="Немецкий">DE</button><button data-lang="ru" class="${lang === 'ru' ? 'on' : ''}" data-tip="Russisch">RU</button>`;
    $('#theme').innerHTML = `<button data-theme-set="light" class="${theme === 'light' ? 'on' : ''}"${tipA('Hell', 'Светлая')}>☀<span class="seg-t"> ${esc(t('Hell', 'Светлая'))}</span></button><button data-theme-set="dark" class="${theme === 'dark' ? 'on' : ''}"${tipA('Dunkel', 'Тёмная')}>☾<span class="seg-t"> ${esc(t('Dunkel', 'Тёмная'))}</span></button>`;
    renderSeiteZu();
    renderMsgBox();
    $('#sideFoot').textContent = cloud ? '' : api.mode === 'web' ? (window.PPCloud ? '' : lokalNotiz()) : t('Daten: ', 'Данные: ') + info.dbPath;
    renderCloudBox();
  }
  function renderNav(counts) {
    // angemeldet: „Daten & Backup“ steht im Kontomenü oben rechts, nicht mehr links
    const ab = $('#topbar .acct-btn'); if (ab) ab.classList.toggle('aktiv', state.view === 'daten');
    const vs = VIEWS.filter(v => v.sep || ((!v.cloud || canPartners()) && viewAn(v.id) && !((ansicht || cloud) && v.id === 'daten')))
      .map(v => (v.id === 'daten' && datenAus() ? { id: 'daten', de: 'Konto', ru: 'Аккаунт' } : v))
      .filter((v, i, a) => !v.sep || (i > 0 && i < a.length - 1 && !a[i - 1].sep));
    // eingeklappt steht der Name des Bereichs im Hinweis (mit Übersetzung), sonst wie bisher nur die Übersetzung
    const zu = document.body.classList.contains('seite-zu');
    const hinweis = v => (zu ? ` data-tip="${esc(v.de === v.ru ? v.de : `${t(v.de, v.ru)} · ${other(v.de, v.ru)}`)}"` : tipA(v.de, v.ru));
    $('#nav').innerHTML = vs.map(v => v.sep ? '<div class="sep"></div>' :
      `<a data-view="${v.id}" class="${state.view === v.id ? 'active' : ''}"${hinweis(v)} aria-label="${esc(t(v.de, v.ru))}"><span class="nav-ic">${NAV_IC[v.id === 'daten' && datenAus() ? 'konto' : v.id] || ''}</span><span class="nav-t">${esc(t(v.de, v.ru))}</span>${counts && counts[v.id] != null ? `<span class="cnt">${counts[v.id]}</span>` : ''}</a>`).join('');
  }
  // Knopf oben in der Seitenleiste: ein- und ausklappen
  function renderSeiteZu() {
    const zu = seiteZu(), b = $('#sideZu');
    document.body.classList.toggle('seite-zu', zu);
    if (!b) return;
    b.innerHTML = zu ? NAV_IC.auf : NAV_IC.zu;
    const de = zu ? 'Menü ausklappen' : 'Menü einklappen', ru = zu ? 'Развернуть меню' : 'Свернуть меню';
    b.dataset.tip = `${t(de, ru)} · ${other(de, ru)}`; b.setAttribute('aria-label', t(de, ru)); b.setAttribute('aria-expanded', zu ? 'false' : 'true');
  }
  function seiteUmschalten(zu) {
    seiteZu(zu); tip.hidden = true; tipEl = null;
    renderSeiteZu(); refreshNav();
    window.dispatchEvent(new Event('resize')); // Tabellen und Fenster richten sich nach der neuen Breite
  }
  { const b = $('#sideZu'); if (b) b.addEventListener('click', () => seiteUmschalten(!document.body.classList.contains('seite-zu'))); }
  // eingeklappt: ein Tipp auf „Neue Nachrichten“ klappt die Leiste auf, damit man die Liste sieht
  $('#msgbox').addEventListener('click', e => { if (document.body.classList.contains('seite-zu') && e.target.closest('.mb-head')) seiteUmschalten(false); });
  $('#nav').addEventListener('click', e => { const a = e.target.closest('a[data-view]'); if (a) go(a.dataset.view); });
  $('#lang').addEventListener('click', async e => {
    const b = e.target.closest('[data-lang]'); if (!b || b.dataset.lang === lang) return;
    lang = b.dataset.lang; document.documentElement.lang = lang;
    try { localStorage.setItem(LS('lang'), lang); } catch (err) { /* */ }
    call('saveSetting', 'lang', lang).catch(() => {});
    tip.hidden = true; tipEl = null;
    renderSide(); ansichtLeiste(); await render();
  });
  // ---------- Hell / Dunkel ----------
  let theme = (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  const applyTheme = () => { document.documentElement.dataset.theme = theme; };
  $('#theme').addEventListener('click', e => {
    const b = e.target.closest('[data-theme-set]'); if (!b || b.dataset.themeSet === theme) return;
    theme = b.dataset.themeSet; applyTheme();
    try { localStorage.setItem(LS('theme'), theme); } catch (err) { /* */ }
    call('saveSetting', 'theme', theme).catch(() => {});
    renderSide();
  });
  async function go(view) { closeCellMenu(); if (view === 'umsatz' && state.view !== 'umsatz') uSprungAnwenden(); state.view = view; await render(); $('#main').scrollTop = 0; }
  function refreshNav() {
    const c = state.contacts;
    renderNav({ kontakte: c.length, kunden: c.filter(x => x.kunde).length });
    renderGeb(); // 0.21: Geburtstage oben
  }
  async function render() {
    if (info.anmeldung) { renderAnmeldung(); return; }
    state.contacts = await call('listContacts');
    refreshNav();
    if ((state.view === 'partner' && !canPartners()) || !viewAn(state.view) || (ansicht && state.view === 'daten')) state.view = (VIEWS.find(v => v.id && !v.cloud && viewAn(v.id)) || { id: 'daten' }).id;
    const fn = { kontakte: viewKontakte, kunden: viewKunden, ffg: viewFfg, umsatz: viewUmsatz, woche: viewWoche, auswertung: viewAuswertung, partner: viewPartner, daten: viewDaten }[state.view];
    await fn();
    if (ansicht && !ansicht.edit) nurLesenMarkieren();
    if (['kontakte', 'kunden', 'auswertung'].includes(state.view)) vmLaden(); // im Hintergrund; neu gezeichnet wird nur bei Änderungen
  }

  const xBtn = (field, on) => `<button class="x ${on ? 'on' : ''}" data-x="${field}" aria-label="${esc(t('ankreuzen', 'отметить'))}"></button>`;
  const dots = (sel, editable) => `<span class="dots">${SEL.map(s => editable
    ? `<button class="dot ${sel.includes(s.key) ? 'on' : ''}" style="--c:${s.color}" data-sel="${s.key}" data-tip="${esc(selTip(s))}"></button>`
    : (sel.includes(s.key) ? `<span class="dot on" style="--c:${s.color}" data-tip="${esc(selTip(s))}"></span>` : '')).join('')}</span>`;
  function selTip(s) { return selLabel(s) + (s.info ? ' – ' + t(s.info, s.infoRu || s.info) : ''); }
  // 0.16: kurze Erklärung hinter der Farbe (Fürsprecher)
  const legend = () => `<div class="legend"><b>${L('Selektion:', 'Селекция:')}</b>${SEL.map(s => `<span class="item"><span class="dot on" style="--c:${s.color}"></span>${L(s.label, s.ru)}${s.info ? `<span class="sel-info">– ${L(s.info, s.infoRu || s.info)}</span>` : ''}</span>`).join('')}<span class="muted">· ${L('Mehrere Kreise pro Person möglich.', 'Можно несколько кружков на одного человека.')}</span></div>`;
  // Sortierung per Klick auf Spaltenkopf: auf → ab → aus. Leere Werte immer ans Ende.
  function sortRows(rows, s, get) {
    if (!s.sort) return rows;
    const g = get || ((r, k) => r[k]);
    return rows.slice().sort((a, b) => {
      const x = g(a, s.sort), y = g(b, s.sort);
      const ex = x == null || x === '', ey = y == null || y === '';
      if (ex || ey) return ex === ey ? 0 : ex ? 1 : -1;
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * s.dir;
      return String(x).localeCompare(String(y), 'de', { numeric: true }) * s.dir;
    });
  }
  const sortMark = (s, k) => (s.sort === k ? (s.dir > 0 ? ' ▲' : ' ▼') : '');
  function bindSort(root, s, rerender, firstDir) {
    root.querySelectorAll('th[data-sort]').forEach(th => th.onclick = () => {
      const k = th.dataset.sort, d0 = firstDir ? firstDir(k) : 1;
      if (s.sort === k) { if (s.dir === d0) s.dir = -d0; else { s.sort = null; s.dir = 1; } } else { s.sort = k; s.dir = d0; }
      rerender();
    });
  }
  // Feste Spalten links (Klasse "sl"): Abstand je Zeile aus den Breiten davor
  // 0.20 (Wunsch Oleksii 28.12.: lange Listen wurden langsam): erst alle Breiten lesen, dann alle Abstände schreiben.
  // Vorher wechselten Lesen und Schreiben je Zeile – der Browser rechnete die ganze Tabelle für jede Zeile neu aus
  // (bei 300 Kontakten über 2 Sekunden je Neuzeichnen, bei 1000 Minuten).
  function stickCols(root) {
    const plan = [];
    root.querySelectorAll('table').forEach(tbl => {
      for (const tr of tbl.rows) {
        const cs = [...tr.cells].filter(c => c.classList.contains('sl'));
        if (cs.length) plan.push([cs, cs.map(c => c.offsetWidth)]);
      }
    });
    for (const [cs, ws] of plan) {
      let left = 0; const ls = [];
      cs.forEach((c, i) => { const l = left + 'px'; ls.push(l); if (c.style.left !== l) c.style.left = l; left += ws[i]; c.classList.toggle('sl-last', i === cs.length - 1); });
      const tr = cs[0].parentElement, tb = tr.parentElement;
      if (tb.tagName === 'TBODY' && !tr.classList.contains('example')) tb._sl = ls; // Zeilen des Tabellenkörpers: überall gleich
    }
  }
  /** Zeilen, die in einer langen Liste beim Scrollen dazukommen: dieselben Abstände wie bei den übrigen Zeilen, ohne neu zu messen (0.20) */
  function stickNeu(root, rows) {
    const ls = rows.length && rows[0].parentElement ? rows[0].parentElement._sl : null;
    if (!ls) { stickCols(root); return; }
    for (const tr of rows) {
      const cs = [...tr.cells].filter(c => c.classList.contains('sl'));
      cs.forEach((c, i) => { c.style.left = ls[i] || '0px'; if (i === cs.length - 1) c.classList.add('sl-last'); });
    }
  }
  // Mehrzeiliger Tabellenkopf: jede Kopfzeile klebt unter der vorherigen
  function stickHead(root) {
    root.querySelectorAll('table').forEach(tbl => {
      const rows = tbl.tHead ? [...tbl.tHead.rows] : [], hs = rows.map(tr => tr.offsetHeight); // erst lesen, dann schreiben (0.20)
      let top = 0;
      rows.forEach((tr, i) => { [...tr.cells].forEach(c => { if (c.rowSpan === 1 || c.parentElement === rows[0]) c.style.top = (c.parentElement === rows[0] ? 0 : top) + 'px'; }); top += hs[i]; });
    });
  }
  // Tabelle bis an den unteren Rand des Fensters
  function fitTable(root) {
    const w = root.querySelector('.tablewrap'); if (!w) return;
    const fit = () => { if (!w.isConnected) return window.removeEventListener('resize', fit); w.style.maxHeight = Math.max(240, innerHeight - w.getBoundingClientRect().top - 16) + 'px'; };
    fit(); window.addEventListener('resize', fit);
  }
  // ---------- 0.20 (Wunsch Oleksii 28.12.2026): lange Listen flüssig ----------
  // Ab VT_AB Zeilen stehen nur die Zeilen rund um den sichtbaren Bereich im Dokument. Darüber und darunter hält je eine
  // leere Zeile den Platz frei (alle Zeilen einer Tabelle sind gleich hoch); beim Scrollen kommen Zeilen dazu und fallen weg.
  // Kurze Listen werden wie bisher ganz gezeichnet.
  const VT_AB = 100, VT_PUFFER = 40, VT_SCHRITT = 8; // ab so vielen Zeilen · Zeilen über/unter dem Sichtbaren · nachgezeichnet wird in kleinen Schritten
  /** n: Anzahl der Zeilen · zeile(i): HTML der Zeile i · spalten: Spalten der Tabelle
   *  opt.mass / opt.massSpalten: weitere Zellen der Platzhalter-Zeilen (halten Spalten so breit wie ihren breitesten Inhalt) · opt.puffer
   *  Ergebnis: html (für den Tabellenkörper) · start(tbody, nach) · pruefen() · zeige(i) → Zeile i (wird bei Bedarf gezeichnet) */
  function zeilenFenster(n, zeile, spalten, opt) {
    opt = opt || {};
    const alle = (a, b) => { let h2 = ''; for (let i = a; i < b; i++) h2 += zeile(i); return h2; };
    if (n <= VT_AB) return { aktiv: false, html: alle(0, n), start() {}, pruefen() {}, zeige() { return null; } };
    const puffer = opt.puffer || VT_PUFFER, rand = Math.max(4, puffer - VT_SCHRITT);
    // die Nummer der letzten Zeile hält die Spalte „#“ gleich breit, egal welche Zeilen gerade gezeichnet sind
    const platz = cls => `<tr class="vt-platz ${cls}" aria-hidden="true"><td class="nr"><i>${n}</i></td>${opt.mass || ''}<td colspan="${Math.max(1, spalten - 1 - (opt.massSpalten || 0))}"></td></tr>`;
    let von = 0, bis = Math.min(n, 2 * puffer + 20), h = 0, tbody = null, oben = null, unten = null, nach = null, wrap = null, ziele = [];
    const hoehen = () => { for (const td of oben.cells) td.style.height = `${von * h}px`; for (const td of unten.cells) td.style.height = `${(n - bis) * h}px`; };
    const messen = () => {
      const e = oben.nextElementSibling, l = unten.previousElementSibling;
      const x = e && l && e !== unten ? (l.getBoundingClientRect().bottom - e.getBoundingClientRect().top) / (bis - von) : 0;
      if (x > 4) h = x;
    };
    const setze = (a, b) => {
      a = Math.max(0, Math.min(a, n)); b = Math.max(a, Math.min(b, n));
      if (a === von && b === bis) return;
      // steht der Cursor in einer Zeile, die verschwindet: Eingabe abschließen (dabei wird gespeichert)
      const akt = document.activeElement;
      if (akt && akt !== document.body && tbody.contains(akt)) {
        const tr = akt.closest('tr'); let i = von, x = oben.nextElementSibling;
        while (x && x !== unten && x !== tr) { x = x.nextElementSibling; i++; }
        if (x === tr && (i < a || i >= b)) akt.blur();
      }
      const neu = [];
      const ab = (x, k) => { for (; k > 0 && x && x !== unten; k--, x = x.nextElementSibling) neu.push(x); };
      if (a >= bis || b <= von) { // nichts bleibt: alle Zeilen ersetzen
        const r = document.createRange(); r.setStartAfter(oben); r.setEndBefore(unten); r.deleteContents();
        oben.insertAdjacentHTML('afterend', alle(a, b)); ab(oben.nextElementSibling, b - a);
      } else { // was stehen bleibt, wird nicht angefasst (Cursor, offene Rückfrage „Löschen?“)
        for (let i = von; i < a; i++) oben.nextElementSibling.remove();
        if (a < von) { oben.insertAdjacentHTML('afterend', alle(a, von)); ab(oben.nextElementSibling, von - a); }
        for (let i = b; i < bis; i++) unten.previousElementSibling.remove();
        if (b > bis) { const letzte = unten.previousElementSibling; unten.insertAdjacentHTML('beforebegin', alle(bis, b)); ab(letzte.nextElementSibling, b - bis); }
      }
      von = a; bis = b; hoehen();
      if (nach && neu.length) nach(neu);
    };
    const ende = () => { ziele.forEach(z => z.removeEventListener('scroll', pruefen)); window.removeEventListener('resize', groesse); ziele = []; };
    function pruefen() {
      if (!tbody) return;
      if (!tbody.isConnected) { ende(); return; }
      if (!h) { messen(); if (!h) return; hoehen(); }
      const wr = wrap ? wrap.getBoundingClientRect() : null;
      const o = Math.max(wr ? wr.top : 0, 0), u = Math.min(wr ? wr.bottom : innerHeight, innerHeight);
      if (u <= o) return; // Tabelle gerade nicht zu sehen
      const y0 = oben.getBoundingClientRect().top;
      const a = Math.floor((o - y0) / h), b = Math.ceil((u - y0) / h);
      if ((von === 0 || a - rand >= von) && (bis === n || b + rand <= bis)) return; // genug Zeilen um den sichtbaren Bereich
      setze(a - puffer, b + puffer);
    }
    function groesse() { if (!tbody || !tbody.isConnected) { ende(); return; } messen(); hoehen(); pruefen(); }
    return {
      aktiv: true,
      html: platz('vt-oben') + alle(von, bis) + platz('vt-unten'),
      /** nach dem Einsetzen ins Dokument: Zeilenhöhe messen, Platz freihalten, aufs Scrollen hören. nach(zeilen): neue Zeilen nachbearbeiten */
      start(tb, nachFn) {
        tbody = tb; nach = nachFn || null;
        oben = tbody.querySelector('tr.vt-oben'); unten = tbody.querySelector('tr.vt-unten');
        wrap = tbody.closest('.tablewrap');
        messen(); hoehen();
        ziele = [wrap, $('#main'), window].filter(Boolean);
        ziele.forEach(z => z.addEventListener('scroll', pruefen, { passive: true }));
        window.addEventListener('resize', groesse);
      },
      pruefen,
      zeige(i) {
        if (!tbody || i < 0 || i >= n) return null;
        if (i < von || i >= bis) setze(i - puffer, i + puffer + 1);
        let x = oben.nextElementSibling; for (let k = von; k < i && x; k++) x = x.nextElementSibling;
        return x && x !== unten ? x : null;
      },
    };
  }
  /** Zeile eines eigenen Kontakts in der gezeigten Liste – in einer langen Liste wird sie bei Bedarf erst gezeichnet (0.20);
   *  fid statt id: Kunde meiner VM (0.21) */
  function zeileHolen(id, fid) {
    const v = state.vt; if (!v || v.view !== state.view || !v.vt.aktiv || (fid && !v.fid)) return null;
    const i = fid ? v.fid(fid) : v.id(id); return i < 0 ? null : v.vt.zeige(i);
  }
  /** Zeile in die Mitte der Tabelle holen und kurz hervorheben. Gescrollt wird die Tabelle, nicht die ganze Seite (0.21) –
   *  nur auf schmalen Bildschirmen, wo die Seite selbst scrollt, hilft scrollIntoView nach */
  function zeileZeigen(tr) {
    const w = tr.closest('.tablewrap');
    if (w) { const a = tr.getBoundingClientRect(), b = w.getBoundingClientRect(); w.scrollTop += a.top - b.top - (b.height - a.height) / 2; }
    const r = tr.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) tr.scrollIntoView({ block: 'center' });
    tr.classList.add('blink'); setTimeout(() => tr.classList.remove('blink'), 1600);
  }
  const delBtn = attr => `<button class="del" ${attr} aria-label="${esc(t('Löschen', 'Удалить'))}">✕</button>`;
  function armDelete(btn, action) {
    if (btn.classList.contains('confirm')) { action(); return; }
    btn.classList.add('confirm'); btn.textContent = t('Löschen?', 'Удалить?');
    setTimeout(() => { if (btn.isConnected) { btn.classList.remove('confirm'); btn.textContent = '✕'; } }, 3000);
  }
  const head = (de, ru, subDe, subRu, right) => `<div class="head"><div><h1>${L(de, ru)}</h1><p class="sub" style="margin:0">${esc(t(subDe, subRu))}</p></div>${right ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${right}</div>` : ''}</div>`;

  // ---------- 0.19 (Wünsche Oleksii 27.12.): Schnell-Sortierung am Namen – Termine, Nachrichten, VM ----------
  // In Kontakt-Potenzial, Kundenbestand und Potenzial FFG dieselben kleinen Knöpfe im Kopf der Namensspalte.
  /** nächster geplanter Termin eines Kontakts als Sortierschlüssel ('' = keiner) */
  const terminSortKey = uid => { const l = uid ? kuenftig(terminMap[uid]) : []; return l.length ? `${l[0].key} ${String(l[0].von).padStart(2, '0')}` : ''; };
  /** zuerst die Zeilen mit geplantem Termin (der nächste Termin zuerst); alle anderen bleiben in ihrer Reihenfolge darunter */
  function nachTerminen(rows, uidVon) {
    return rows.map((r, i) => [r, terminSortKey(uidVon(r)), i])
      .sort((A, B) => (!A[1] || !B[1] ? (A[1] ? -1 : B[1] ? 1 : A[2] - B[2]) : A[1].localeCompare(B[1]) || A[2] - B[2])).map(x => x[0]);
  }
  /** Nach Nachrichten: zuerst Kunden mit ungelesenen, dann nach der neuesten Nachricht anderer (z. B. vom Betreuer),
   *  dann nach der neuesten überhaupt; Kunden ohne Nachrichten bleiben in ihrer Reihenfolge unten */
  function nachNachrichten(rows, kontaktVon) {
    const key = r => { const c = kontaktVon(r), x = chatAn() && c && c.uid && chatEintrag(c); return x ? [x.ungelesen > 0 ? 1 : 0, x.letzte_fremd || '', x.letzte || ''] : null; };
    return rows.map((r, i) => [r, key(r), i]).sort((A, B) => {
      const a = A[1], b = B[1];
      if (!a || !b) return a ? -1 : b ? 1 : A[2] - B[2];
      return (b[0] - a[0]) || b[1].localeCompare(a[1]) || b[2].localeCompare(a[2]) || A[2] - B[2];
    }).map(x => x[0]);
  }
  /** Nach VM: zuerst die Zeilen mit VM (gruppeVon = Name des VM, sonst ''), nach VM und Namen; die anderen in ihrer Reihenfolge */
  function nachVm(rows, gruppeVon, nameVon) {
    return rows.map((r, i) => [r, gruppeVon(r) || '', i]).sort((A, B) => {
      if (!A[1] !== !B[1]) return A[1] ? -1 : 1;
      if (A[1]) return A[1].localeCompare(B[1], 'de') || String(nameVon(A[0]) || '').localeCompare(String(nameVon(B[0]) || ''), 'de');
      return A[2] - B[2];
    }).map(x => x[0]);
  }
  const SCHNELL_SORT = ['tnext', 'chat', 'vmq']; // 'tnext' = nach geplanten Terminen
  /** Knöpfe im Kopf der Namensspalte. s: Sortier-Zustand; opt.vm / opt.chat: Knopf zeigen; opt.vmTip: eigener Text für „VM“ */
  function sortKnoepfe(s, opt) {
    const kn = (key, cls, attr, an, aus, inhalt) => `<button class="${cls}${s.sort === key ? ' on' : ''}" ${attr} data-tip="${esc(s.sort === key ? aus : an)}">${inhalt}${s.sort === key ? '<span>▼</span>' : ''}</button>`;
    return (opt.vm ? kn('vmq', 'vm-sort', 'data-vmsort', opt.vmTip || t('Nach VM sortieren: Kunden meiner VM zuerst', 'Сортировать по VM: клиенты моих VM сверху'), t('Sortierung nach VM aufheben', 'Отменить сортировку по VM'), 'VM') : '')
      + kn('tnext', 'termin-sort', 'data-terminsort', t('Nach Terminen sortieren: wer einen geplanten Termin hat, steht oben – der nächste Termin zuerst', 'Сортировать по встречам: у кого назначена встреча, те сверху, ближайшая первой'), t('Sortierung nach Terminen aufheben', 'Отменить сортировку по встречам'), CAL_SVG)
      + (opt.chat ? kn('chat', 'chat-sort', 'data-chatsort', t('Nach Nachrichten sortieren: neue und frische zuerst', 'Сортировать по сообщениям: новые и свежие сверху'), t('Sortierung nach Nachrichten aufheben', 'Отменить сортировку по сообщениям'), CHAT_SVG) : '');
  }
  /** Klicks auf die Knöpfe: noch einmal antippen hebt die Sortierung auf */
  function sortKnoepfeBinden(root, s, rerender) {
    [['[data-vmsort]', 'vmq'], ['[data-terminsort]', 'tnext'], ['[data-chatsort]', 'chat']].forEach(([sel, key]) => {
      const b = root.querySelector(sel); if (!b) return;
      b.onclick = e => { e.stopPropagation(); if (s.sort === key) s.sort = null; else { s.sort = key; s.dir = 1; } rerender(); };
    });
  }
  /** Suchfeld: Tabelle beim Tippen neu zeichnen, der Cursor bleibt im Feld */
  function sucheBinden(sel, s, view) {
    const el = $(sel); if (!el) return;
    el.addEventListener('input', async e => {
      s.q = e.target.value; const pos = e.target.selectionStart;
      await view();
      const n = $(sel); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) { /* */ } }
    });
  }
  /** alle Wörter der Suche kommen im Text vor */
  const suchTreffer = (q, text) => { const w = String(q || '').toLowerCase().split(/\s+/).filter(Boolean), s = String(text || '').toLowerCase(); return w.every(x => s.includes(x)); };
  /** 0.19 (Wunsch Oleksii 27.12.): vor dem Entfernen einer Markierung immer nachfragen */
  const markeWegFragen = (name, was) => bestaetigen(t('Markierung entfernen?', 'Снять отметку?'),
    t(`${name || 'ohne Namen'}: „${was}“ wird entfernt.`, `${name || 'без имени'}: отметка «${was}» будет снята.`), t('Entfernen', 'Снять'), true);

  // =====================================================================
  // Kontakt-Potenzial
  // =====================================================================
  const COLS = [
    { f: 'name', de: 'Name, Vorname', ru: 'Фамилия, имя', t: 'text', w: 200, ex: 'Mustermann, Max', tipDe: 'Nachname, Vorname', tipRu: 'Фамилия, имя' },
    // 0.21 (Wunsch Oleksii 29.12.2026): wann der Kontakt ins System kam – von selbst gesetzt, nicht änderbar
    { f: 'created_at', de: 'Angelegt', ru: 'Создан', t: 'dat', w: 84, ex: '15.01.2026', tipDe: 'An diesem Tag kam der Kontakt ins System – automatisch, nicht änderbar', tipRu: 'В этот день контакт появился в системе: ставится автоматически, изменить нельзя' },
    { f: 'selektion', de: 'Selektion', ru: 'Селекция', t: 'sel', w: 112, ex: 'dots', tipDe: 'Kreise anklicken – siehe Legende unten', tipRu: 'Нажмите на кружки, расшифровка внизу' },
    { f: 'alter_', de: 'Alter', ru: 'Возраст', t: 'alter', w: 52, ex: '25', tipDe: 'Antippen: Geburtsdatum oder ungefähres Alter eintragen', tipRu: 'Нажми: дата рождения или примерный возраст' },
    { f: 'beruf', de: 'Beruf / Ausbildung', ru: 'Профессия / образование', t: 'text', w: 140, ex: 'Ingenieur' },
    { f: 'taetigkeit', de: 'Aktuelle Tätigkeit', ru: 'Текущая работа', t: 'text', w: 140, ex: 'Hausmeister' },
    { f: 'bezug', de: 'Bezug zur Person', ru: 'Кем приходится', t: 'text', w: 120, ex: 'Bruder', tipDe: 'Woher kennst du die Person?', tipRu: 'Откуда вы знакомы?' },
    { f: 'eigenkontakt', de: 'Eigenkontakt', ru: 'Свой контакт', t: 'x', ex: '×', tipDe: 'Ankreuzen, wenn es dein eigener Kontakt ist', tipRu: 'Отметить, если это ваш собственный контакт' },
    { f: 'empf_von', de: 'Empf. von', ru: 'Рекоменд. от', t: 'ref', w: 130, ex: 'Musterfrau', tipDe: 'Wer hat den Kontakt empfohlen?', tipRu: 'Кто порекомендовал этот контакт?' },
    { f: 'lp', de: 'LP', ru: 'LP', t: 'x', ex: '×', tipDe: 'Lebenspartner/in vorhanden', tipRu: 'Есть спутник жизни (Lebenspartner)' },
    { f: 'kinder', de: 'Kinder (Alter)', ru: 'Дети (возраст)', t: 'text', w: 90, ex: '10 / 12 J.' },
    { f: 'telefon', de: 'Telefon', ru: 'Телефон', t: 'text', w: 165, ex: '0176 …' }, // 0.14.6: breiter, Nummern wurden abgeschnitten
    { f: 'kundenseminar', de: 'Kund. Seminar', ru: 'Семинар клиентов', t: 'x', ex: '×', tipDe: 'War auf einem Kundenseminar', tipRu: 'Был на семинаре для клиентов' },
    { f: 'pot_bis', de: 'Potenzial BIS', ru: 'Потенциал BIS', t: 'x', ex: '×', tipDe: 'Kandidat für das Berufsinformationsseminar (BIS)', tipRu: 'Кандидат на BIS (информационный семинар о профессии)' },
    { f: 'bis', de: 'BIS', ru: 'BIS', t: 'x', ex: '×', tipDe: 'Berufsinformationsseminar besucht – antippen: Datum und Ort (Online, Marburg, BBZ)', tipRu: 'Был на BIS (информационный семинар о профессии) — нажми: дата и место (Online, Marburg, BBZ)' },
    { f: 'efs', de: 'EFS', ru: 'EFS', t: 'x', ex: '×', tipDe: 'Einführungsseminar besucht (2. Teil nach dem BIS)', tipRu: 'Был на EFS (вводный семинар, вторая часть после BIS)' },
    { f: 'kunde', de: 'Kunde', ru: 'Клиент', t: 'x', ex: '×', tipDe: 'Ist Kunde → erscheint im Kundenbestand', tipRu: 'Клиент → появляется в клиентской базе' },
    { f: 'vm', de: 'VM', ru: 'VM', t: 'x', ex: '', tipDe: 'Ist Vermögensberater (VM) geworden', tipRu: 'Стал финансовым консультантом (VM)' },
    { f: 'vip', de: 'VIP', ru: 'VIP', t: 'x', ex: '×', tipDe: 'VIP-Kunde', tipRu: 'VIP-клиент' },
    { f: 'bemerkungen', de: 'Bemerkungen', ru: 'Заметки', t: 'text', w: 220, ex: 'Will Haus kaufen' },
  ];
  const colHead = col => {
    // Überfahren zeigt die andere Sprache; bei Abkürzungen die Erklärung
    const tipTxt = col.de === col.ru ? t(col.tipDe || col.de, col.tipRu || col.ru) : `${other(col.de, col.ru)}${col.tipDe ? ' · ' + t(col.tipDe, col.tipRu) : ''}`;
    return `<span class="tr" data-tip="${esc(tipTxt)}">${esc(t(col.de, col.ru))}</span>`;
  };
  const CHIPS = [
    { id: 'eigen', de: 'Eigenkontakte', ru: 'Свои контакты', test: c => c.eigenkontakt },
    { id: 'empf', de: 'Empfehlungen', ru: 'Рекомендации', test: c => (c.empf_von || '').trim() },
    { id: 'kundenseminar', de: 'Kundenseminar', ru: 'Семинар клиентов', test: c => c.kundenseminar },
    { id: 'bis', de: 'BIS', ru: 'BIS', test: c => c.bis },
    { id: 'efs', de: 'EFS', ru: 'EFS', test: c => c.efs },
    { id: 'kunde', de: 'Kunden', ru: 'Клиенты', test: c => c.kunde },
    { id: 'nichtkunde', de: 'Noch kein Kunde', ru: 'Ещё не клиент', test: c => !c.kunde },
    { id: 'vm', de: 'VM', ru: 'VM', test: c => c.vm },
    { id: 'vip', de: 'VIP', ru: 'VIP', test: c => c.vip },
    { id: 'ohnesel', de: 'Ohne Selektion', ru: 'Без селекции', test: c => !c.selektion },
    // 0.18 (Wunsch Oleksii 27.12.): „heiß“ (Selektion Rot) und kein kommender Termin im Wochenplan
    { id: 'heissohne', de: 'Heiß ohne Termin', ru: 'Горячие без встречи', test: c => !c.fremd && (c.selektion || '').includes('R') && !(c.uid && kuenftig(terminMap[c.uid]).length),
      tipDe: 'Selektion „Heiß“ (rot) und kein kommender Termin im Wochenplan', tipRu: 'Селекция «Горячий» (красный) и нет будущей встречи в Wochenplan' },
  ];
  /** Text einer Spalte für die Suche. Datumsangaben zählen nur, wenn nach einem Datum gesucht wird („15.03“) –
   *  sonst fände „26“ jeden Kontakt, der 2026 angelegt wurde (0.21) */
  const spaltenText = (c, col, q) => {
    const datum = /\d\.|\.\d/.test(q);
    if (col.t === 'dat') return datum ? angelegtText(c) : '';
    if (col.t === 'alter') { const a = window.Core.kontaktAlter(c); return `${a == null ? '' : a}${datum && c.geburtsdatum ? ' ' + fmtDatum(c.geburtsdatum) : ''}`; }
    return String(c[col.f] == null ? '' : c[col.f]);
  };
  function filtered() {
    const f = state.f;
    const vmz = vmZeilen(), vmNur = vmz.length ? f.vmNur : '';
    const nz = neuZeitraum();
    let rows = state.contacts.concat(vmz).filter(c => {
      // 0.16 (Wunsch Oleksii 21.12.): nur die Kunden eines bestimmten VM – oder nur die eigenen Kontakte
      if (vmNur === 'eigen' ? !!c.fremd : vmNur && !(c.fremd && c.fremd.id === vmNur)) return false;
      for (const id of f.chips) if (!CHIPS.find(x => x.id === id).test(c)) return false;
      for (const k of f.colors) if (!(c.selektion || '').includes(k)) return false;
      if (f.ref && (c.empf_von || '').trim() !== f.ref) return false;
      if (nz && !neuDrin(c, nz)) return false; // 0.21.1: angelegt in diesem Zeitraum
      if (f.q) { const q = f.q.toLowerCase(); if (!COLS.some(col => spaltenText(c, col, q).toLowerCase().includes(q))) return false; }
      return true;
    });
    if (f.sort === 'vmq') {
      // 0.15.2: nach dem Zeichen „VM“ – zuerst die Kunden meiner VM (nach VM, dann Name), danach die eigenen in ihrer Reihenfolge
      rows = rows.map((c, i) => [c, i]).sort((A, B) => {
        const a = A[0].fremd, b = B[0].fremd;
        if (!!a !== !!b) return a ? -1 : 1;
        if (a) return a.name.localeCompare(b.name, 'de') || String(A[0].name || '').localeCompare(String(B[0].name || ''), 'de');
        return A[1] - B[1];
      }).map(x => x[0]);
    } else if (f.sort === 'chat') {
      rows = nachNachrichten(rows, c => c);
    } else if (f.sort === 'tnext') {
      rows = nachTerminen(rows, c => c.uid); // 0.19: wer einen geplanten Termin hat, steht oben
    } else if (f.sort) {
      const k = f.sort;
      rows = rows.slice().sort((a, b) => {
        let x = a[k], y = b[k];
        if (k === 'alter_') { x = window.Core.kontaktAlter(a); y = window.Core.kontaktAlter(b); } // 0.21: das angezeigte Alter
        if (k === 'selektion') { x = (x || '').length; y = (y || '').length; }
        if (typeof x === 'number' || typeof y === 'number') return ((x || 0) - (y || 0)) * f.dir;
        return String(x || '').localeCompare(String(y || ''), 'de') * f.dir;
      });
    }
    return rows;
  }
  /** alle Filter im Kontakt-Potenzial aus (Sortierung bleibt) */
  function filterLeer() { const f = state.f; f.chips.clear(); f.colors.clear(); f.ref = ''; f.q = ''; f.vmNur = ''; f.neu = ''; f.von = ''; f.bis = ''; }
  // ---------- 0.21.1 (Wunsch Oleksii 29.12.2026): Filter „Angelegt“ – wer in dieser / letzter Woche, in diesem / letztem Monat dazukam ----------
  const NEU_PFEIL = '<svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>';
  const NEU_ARTEN = [['heute', 'Heute', 'Сегодня'], ['woche', 'Diese Woche', 'Эта неделя'], ['vwoche', 'Letzte Woche', 'Прошлая неделя'], ['monat', 'Dieser Monat', 'Этот месяц'], ['vmonat', 'Letzter Monat', 'Прошлый месяц']];
  /** gewählter Zeitraum { von, bis } (einschließlich, '' = offen) oder null = alle */
  function neuZeitraum() {
    const f = state.f; if (!f.neu) return null;
    if (f.neu !== 'zeit') return window.Core.angelegtZeitraum(f.neu);
    return f.von && f.bis && f.von > f.bis ? { von: f.bis, bis: f.von } : { von: f.von, bis: f.bis };
  }
  const neuDrin = (c, z) => { const d = window.Core.angelegtAm(c), k = d ? lokalKey(d) : ''; return !!k && (!z.von || k >= z.von) && (!z.bis || k <= z.bis); };
  /** nur die Zeilen aus dem gewählten Zeitraum (ohne Zeitraum: alle) */
  const imZeitraum = l => { const z = neuZeitraum(); return z ? l.filter(c => neuDrin(c, z)) : l; };
  const kurzTag = k => `${k.slice(8, 10)}.${k.slice(5, 7)}.`;
  /** Beschriftung der Auswahl: „diese Woche“, „01.12.–15.12.2026“, „ab 01.12.2026“ */
  function neuText() {
    const f = state.f, a = NEU_ARTEN.find(x => x[0] === f.neu);
    if (a) return t(a[1], a[2]).replace(/^./, x => x.toLowerCase());
    const z = neuZeitraum(); if (!z) return t('alle', 'все');
    if (!z.bis) return t('ab ', 'с ') + fmtDatum(z.von);
    if (!z.von) return t('bis ', 'по ') + fmtDatum(z.bis);
    return z.von === z.bis ? fmtDatum(z.von) : `${z.von.slice(0, 4) === z.bis.slice(0, 4) ? kurzTag(z.von) : fmtDatum(z.von)}–${fmtDatum(z.bis)}`;
  }
  /** so viele Kontakte kamen in dem Zeitraum dazu: eigene, dahinter die Kunden der VM (die Auswahl „Kunden von VM“ gilt auch hier) */
  function neuZahl(z) {
    const vmz = vmZeilen(), nur = vmz.length ? state.f.vmNur : '', n = l => (z ? l.filter(c => neuDrin(c, z)) : l).length;
    const e = n(state.contacts), v = nur === 'eigen' ? 0 : n(nur ? vmz.filter(c => c.fremd.id === nur) : vmz);
    return nur && nur !== 'eigen' ? `<b>${v}</b>` : `<b>${e}</b>${v ? `<small>+ ${v} VM</small>` : ''}`;
  }
  /** Fenster unter der Auswahl: Zeiträume mit Tagen und Anzahl, darunter ein eigener Zeitraum von / bis (die Liste folgt sofort) */
  function openNeuMenu(btn) {
    closeCellMenu();
    const f = state.f, menu = document.createElement('div'); menu.className = 'cellmenu neumenu'; menu.id = 'cellmenu';
    menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-label', t('Wann angelegt?', 'Когда создан контакт?'));
    const wann = (a, z) => (a === 'heute' ? kurzTag(z.von) : /monat/.test(a) ? `${mon(+z.von.slice(5, 7) - 1)} ${z.von.slice(0, 4)}` : `${kurzTag(z.von)} – ${kurzTag(z.bis)}`);
    const zeile = (a, text, tage, z) => `<button class="neu-z" data-neu="${a}"><span>${esc(text)}</span><i>${esc(tage)}</i><em>${neuZahl(z)}</em></button>`;
    menu.innerHTML = `<div class="cm-head">${esc(t('Wann angelegt?', 'Когда создан контакт?'))}</div>
      <div class="neu-liste">${zeile('', t('Alle', 'Все'), '', null)}${NEU_ARTEN.map(([a, d, r]) => { const z = window.Core.angelegtZeitraum(a); return zeile(a, t(d, r), wann(a, z), z); }).join('')}</div>
      <div class="neu-zeit"><div class="neu-zk"><span>${esc(t('Eigener Zeitraum', 'Свой период'))}</span><em id="neuN"></em></div>
        <div class="neu-vb"><label>${esc(t('von', 'с'))}<input type="date" class="inp" id="neuVon"></label><label>${esc(t('bis', 'по'))}<input type="date" class="inp" id="neuBis"></label></div></div>
      <div class="cm-foot"><button class="btn small" data-neu-zu>${esc(t('Fertig', 'Готово'))}</button></div>`;
    document.body.appendChild(menu);
    const von = menu.querySelector('#neuVon'), bis = menu.querySelector('#neuBis');
    const stand = () => {
      menu.querySelectorAll('[data-neu]').forEach(b => { const an = b.dataset.neu === f.neu; b.classList.toggle('on', an); b.setAttribute('aria-pressed', an); });
      const eigen = f.neu === 'zeit';
      menu.querySelector('.neu-zeit').classList.toggle('on', eigen);
      menu.querySelector('#neuN').innerHTML = eigen ? neuZahl(neuZeitraum()) : '';
    };
    { const z = neuZeitraum(); if (z) { von.value = f.neu === 'zeit' ? f.von : z.von; bis.value = f.neu === 'zeit' ? f.bis : z.bis; } }
    stand();
    const rc = btn.getBoundingClientRect(), mw = menu.offsetWidth, mh = menu.offsetHeight;
    menu.style.left = Math.max(8, Math.min(rc.left, innerWidth - mw - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(rc.bottom + 6, innerHeight - mh - 8)) + 'px';
    btn.setAttribute('aria-expanded', 'true');
    menu.addEventListener('click', ev => {
      if (ev.target.closest('[data-neu-zu]')) { closeCellMenu(); return; }
      const b = ev.target.closest('[data-neu]'); if (!b) return;
      f.neu = b.dataset.neu; f.von = ''; f.bis = '';
      closeCellMenu(); viewKontakte();
    });
    menu.addEventListener('change', async () => {
      const gut = i => (!i.value || +i.value.slice(0, 4) >= 1900) && !i.validity.badInput; // beim Tippen des Jahres (0002 …) noch warten
      if (!gut(von) || !gut(bis)) return;
      f.von = von.value; f.bis = bis.value; f.neu = f.von || f.bis ? 'zeit' : '';
      stand(); await viewKontakte();
    });
    menu.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); closeCellMenu(); } });
    if (!TOUCH) (menu.querySelector('[data-neu].on') || von).focus({ preventScroll: true });
  }
  /** 0.16.2: Filter im Kontakt-Potenzial ein-/ausgeblendet (auf dem Gerät gemerkt) */
  function kpFilterZu(v) {
    try { if (v !== undefined) localStorage.setItem(LS('kpFilterZu'), v ? '1' : ''); return localStorage.getItem(LS('kpFilterZu')) === '1'; } catch (e) { return !!v; }
  }
  /** 0.16: Auswahl „Kunden von VM“ (nur wenn Kunden von VM angezeigt werden) */
  /** 0.19: Erklärungen oben im Kundenbestand ein-/ausgeblendet (auf dem Gerät gemerkt) */
  function kbHinweisZu(v) {
    try { if (v !== undefined) localStorage.setItem(LS('kbHinweisZu'), v ? '1' : ''); return localStorage.getItem(LS('kbHinweisZu')) === '1'; } catch (e) { return !!v; }
  }
  function vmAuswahl() {
    const z = vmZeilen(); if (!z.length) return '';
    const f = state.f, n = {};
    z.forEach(c => { n[c.fremd.id] = (n[c.fremd.id] || 0) + 1; });
    const vms = Object.keys(Object.assign({}, vm.namen, n)).map(id => ({ id, name: vm.namen[id] || (z.find(c => c.fremd.id === id) || {}).fremd.name || 'VM' }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
    if (f.vmNur && f.vmNur !== 'eigen' && !vms.some(v => v.id === f.vmNur)) f.vmNur = '';
    return `<label class="kp-feld${f.vmNur ? ' on' : ''}"><span>${L('Kunden von VM', 'Клиенты VM')}</span><select class="inp" id="vmNur"><option value="">${esc(t('alle', 'все'))}</option><option value="eigen" ${f.vmNur === 'eigen' ? 'selected' : ''}>${esc(t('ohne Kunden von VM', 'без клиентов VM'))} (${state.contacts.length})</option>${vms.map(v => `<option value="${esc(v.id)}" ${f.vmNur === v.id ? 'selected' : ''}>${esc(v.name)} (${n[v.id] || 0})</option>`).join('')}</select></label>`;
  }
  // BIS mit Datum und Ort (0.14)
  const BIS_ORTE = (window.Core && window.Core.BIS_ORTE) || [{ key: 'online', label: 'Online' }, { key: 'marburg', label: 'Marburg' }, { key: 'bbz', label: 'BBZ' }];
  const bisOrte = c => String(c.bis_ort || '').split(',').map(x => x.trim()).filter(Boolean);
  const bisHatDaten = c => !!(String(c.bis_datum || '').trim() || bisOrte(c).length);
  const fmtDatum = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? `${m[3]}.${m[2]}.${m[1]}` : (d || ''); };
  const bisText = c => [fmtDatum(c.bis_datum), BIS_ORTE.filter(o => bisOrte(c).includes(o.key)).map(o => o.label).join(', ')].filter(Boolean).join(' · ');
  const bisTd = c => `<td class="c bis-td"${c.bis && bisHatDaten(c) ? ` data-tip="${esc('BIS: ' + bisText(c))}"` : ''}>${xBtn('bis', c.bis)}${c.bis && bisHatDaten(c) ? '<i class="bis-mk"></i>' : ''}</td>`;
  // ---------- 0.21 (Wunsch Oleksii 29.12.2026): angelegt am, Alter aus dem Geburtsdatum ----------
  const angelegtText = c => { const d = window.Core.angelegtAm(c); return d ? fmtDatum(lokalKey(d)) : ''; };
  function angelegtTd(c) {
    const d = window.Core.angelegtAm(c); if (!d) return '<td class="dat-td"></td>';
    const uhr = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    return `<td class="dat-td" data-tip="${esc(t(`Im System seit ${angelegtText(c)}, ${uhr} Uhr`, `В системе с ${angelegtText(c)}, ${uhr}`))}">${esc(angelegtText(c))}</td>`;
  }
  const alterTip = c => (c.geburtsdatum ? `${t('Geburtsdatum:', 'Дата рождения:')} ${fmtDatum(c.geburtsdatum)}` : t('Kein genaues Geburtsdatum', 'Нет точной даты рождения'));
  /** Zelle „Alter“: gezeigt wird immer das Alter; Überfahren zeigt das Geburtsdatum, Antippen öffnet die Eingabe */
  function alterTd(c) {
    const a = window.Core.kontaktAlter(c), wert = a == null ? '' : esc(a);
    if (c.fremd) return `<td class="alter-td" data-tip="${esc(alterTip(c))}"><span class="alter-btn">${wert}</span></td>`;
    return `<td class="alter-td" data-tip="${esc(alterTip(c))}"><button class="alter-btn" data-alter aria-label="${esc(`${t('Alter', 'Возраст')}: ${wert || t('nicht eingetragen', 'не указан')}`)}">${wert}</button></td>`;
  }
  const CAL_SVG = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M6 2.2a.9.9 0 0 1 .9.9V4h6.2v-.9a.9.9 0 1 1 1.8 0V4h.6A2.5 2.5 0 0 1 18 6.5v8A2.5 2.5 0 0 1 15.5 17h-11A2.5 2.5 0 0 1 2 14.5v-8A2.5 2.5 0 0 1 4.5 4h.6v-.9a.9.9 0 0 1 .9-.9zM3.8 8.5v6c0 .4.3.7.7.7h11c.4 0 .7-.3.7-.7v-6zm2.2 1.8h2.4v2.2H6z" fill="currentColor"/></svg>';
  // Termine nur in den eigenen Daten (der Wochenplan gehört mir). 0.15.2: auch mit Kunden meiner VM – sie sind auch meine Kunden
  const terminAn = () => !ansicht;
  /** Kalender am Namen: in den eigenen Daten „Termin planen“; in den Daten eines Partners (0.16.1, Wunsch Oleksii 21.12.)
   *  „Termine ansehen“ – nur ansehen, sein Wochenplan gehört ihm */
  const terminKnopf = () => (terminAn()
    ? `<button class="termin-btn" data-termin aria-label="${esc(t('Termin planen', 'Назначить встречу'))}" data-tip="${esc(t('Termin planen', 'Назначить встречу'))}">${CAL_SVG}</button>`
    : `<button class="termin-btn nur-sehen" data-termin aria-label="${esc(t('Termine ansehen', 'Посмотреть встречи'))}" data-tip="${esc(t('Termine ansehen (nur ansehen)', 'Посмотреть встречи (только просмотр)'))}">${CAL_SVG}</button>`);
  /** Zeichen „VM“ am Namen eines Kunden meiner VM (0.15.2, statt des Kürzels in der ersten Spalte) */
  const vmIc = c => `<span class="vm-ic" data-tip="${esc(t(`Kunde von ${c.fremd.name} (VM) – Daten nur ansehen${terminAn(c) ? '; Termine und Nachrichten gehen' : '; Nachrichten gehen'}`, `Клиент ${c.fremd.name} (VM) – данные только просмотр${terminAn(c) ? '; встречи и сообщения можно' : '; сообщения можно'}`))}">VM</span>`;
  const CHAT_SVG = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M3 4.5A2.5 2.5 0 0 1 5.5 2h9A2.5 2.5 0 0 1 17 4.5v6a2.5 2.5 0 0 1-2.5 2.5H9l-3.6 3.1c-.5.4-1.2.1-1.2-.6V13A2.5 2.5 0 0 1 3 10.5z" fill="currentColor"/></svg>';
  // Chat-Zustand am Kunden: alles gelesen (Haken) · meine Nachricht wartet aufs Lesen (drei Punkte)
  const CHAT_OK_SVG = '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M3 4.5A2.5 2.5 0 0 1 5.5 2h9A2.5 2.5 0 0 1 17 4.5v6a2.5 2.5 0 0 1-2.5 2.5H9l-3.6 3.1c-.5.4-1.2.1-1.2-.6V13A2.5 2.5 0 0 1 3 10.5z" fill="currentColor"/><path d="M6.6 7.6l2.2 2.2 4.4-4.4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CHAT_WAIT_SVG = '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M3 4.5A2.5 2.5 0 0 1 5.5 2h9A2.5 2.5 0 0 1 17 4.5v6a2.5 2.5 0 0 1-2.5 2.5H9l-3.6 3.1c-.5.4-1.2.1-1.2-.6V13A2.5 2.5 0 0 1 3 10.5z" fill="currentColor"/><circle cx="6.8" cy="7.5" r="1.15" fill="#fff"/><circle cx="10" cy="7.5" r="1.15" fill="#fff"/><circle cx="13.2" cy="7.5" r="1.15" fill="#fff"/></svg>';
  // Kunde eines VM (0.15): nur ansehen – Felder schreibgeschützt, Kreuze nur angezeigt; Nachrichten schreiben geht
  function fremdRow(c, i) {
    const wem = t(`Kunde von ${c.fremd.name} (VM) – nur ansehen`, `Клиент ${c.fremd.name} (VM) – только просмотр`);
    const roX = on => `<span class="x ro ${on ? 'on' : ''}"></span>`;
    // 0.15.2: laufende Nummer wie bei den eigenen, Zeichen „VM“ vor dem Kalender
    return `<tr class="fremd" data-fid="${esc(c.fid)}"><td class="nr sl">${i + 1}</td>${COLS.map(col => {
      const v = c[col.f];
      if (col.f === 'name') {
        const tb = terminKnopf();
        const cb = chatAn() ? `<button class="chat-btn" data-chat aria-label="${esc(t('Nachrichten', 'Сообщения'))}">${CHAT_SVG}</button>` : '';
        return `<td class="sl name-td mit-vm${tb && cb ? ' zwei' : ''}" style="min-width:${col.w}px"><input class="cell" data-f="name" value="${esc(v)}" readonly tabindex="-1" data-tip="${esc(wem)}">${vmIc(c)}${tb}${cb}</td>`;
      }
      if (col.t === 'dat') return angelegtTd(c);
      if (col.t === 'alter') return alterTd(c);
      if (col.f === 'bis') return `<td class="c bis-td"${c.bis && bisHatDaten(c) ? ` data-tip="${esc('BIS: ' + bisText(c))}"` : ''}>${roX(c.bis)}${c.bis && bisHatDaten(c) ? '<i class="bis-mk"></i>' : ''}</td>`;
      if (col.t === 'x') return `<td class="c">${roX(v)}</td>`;
      if (col.t === 'sel') return `<td>${dots(c.selektion || '', false)}</td>`;
      const voll = col.f === 'bemerkungen' && v ? ` data-tip="${esc(v)}" data-note="1" data-voll="1"` : '';
      return `<td style="min-width:${col.w}px"><input class="cell" value="${esc(v == null ? '' : v)}" readonly tabindex="-1"${voll}></td>`;
    }).join('')}<td></td></tr>`;
  }
  function contactRow(c, i) {
    if (c.fremd) return fremdRow(c, i);
    return `<tr data-id="${c.id}"><td class="nr sl">${i + 1}</td>${COLS.map(col => {
      const v = c[col.f];
      if (col.f === 'bis') return bisTd(c);
      if (col.t === 'dat') return angelegtTd(c);
      if (col.t === 'alter') return alterTd(c);
      if (col.f === 'name') {
        // 0.15: Kalender = Termin planen (trägt in den Wochenplan ein), daneben Nachrichten
        const tb = terminKnopf();
        const cb = chatAn() ? `<button class="chat-btn" data-chat aria-label="${esc(t('Nachrichten', 'Сообщения'))}">${CHAT_SVG}</button>` : '';
        return `<td class="sl name-td${tb && cb ? ' zwei' : ''}${tb && !cb ? ' nur-termin' : ''}" style="min-width:${col.w}px"><input class="cell" data-f="name" value="${esc(v)}">${tb}${cb}</td>`;
      }
      if (col.t === 'x') return `<td class="c">${xBtn(col.f, v)}</td>`;
      if (col.t === 'sel') return `<td>${dots(c.selektion || '', true)}</td>`;
      const list = col.t === 'ref' ? ' list="refs"' : '';
      // Bemerkungen (0.14.6): Überfahren zeigt den ganzen Text, wenn er nicht ins Feld passt
      const voll = col.f === 'bemerkungen' && v ? ` data-tip="${esc(v)}" data-note="1" data-voll="1"` : '';
      return `<td class="${col.f === 'name' ? 'sl' : ''}" style="min-width:${col.w}px"><input class="cell" data-f="${col.f}" value="${esc(v)}"${list}${voll}></td>`;
    }).join('')}<td>${delBtn('data-delc')}</td></tr>`;
  }
  async function viewKontakte() {
    const f = state.f;
    // Tabelle bleibt beim Neuzeichnen (Sortieren, Filtern, Synchronisation) an derselben Stelle stehen
    const tabKey = 'kontakte:' + (ansicht ? ansicht.id : 'ich');
    const altW = $('#main .tablewrap');
    const halt = altW && altW.dataset.v === tabKey ? { l: altW.scrollLeft, t: altW.scrollTop, m: $('#main').scrollTop } : null;
    // 0.21.1: ist unter „Angelegt“ ein Zeitraum gewählt, zählen auch die Knöpfe und „Empfohlen von“ nur diesen Zeitraum
    const basis = imZeitraum(state.contacts.concat(vmZeilen()));
    const refs = {}; if (f.ref) refs[f.ref] = 0;
    imZeitraum(state.contacts).forEach(c => { const r = (c.empf_von || '').trim(); if (r) refs[r] = (refs[r] || 0) + 1; });
    const refOpts = Object.entries(refs).sort((a, b) => b[1] - a[1]);
    if (!terminMapDa || f.chips.has('heissohne') || f.sort === 'tnext') await terminMapLaden(); // 0.18: Filter „Heiß ohne Termin“ braucht die Termine (0.19: auch die Sortierung nach Terminen)
    const rows = filtered();
    // 0.16.2 (Wunsch Oleksii 21.12.): Kopf und Filter kompakter – Titel, Hinweis und Knöpfe in einer Zeile,
    // Filter in zwei schmalen Bereichen (Kontakte + Auswahlfelder, Selektion); Knopf „Filter“ oben blendet sie aus –
    // dann bleibt nur die Suche (Zustand bleibt auf dem Gerät gespeichert)
    const aktiv = f.chips.size + f.colors.size + (f.ref ? 1 : 0) + (f.vmNur && vmZeilen().length ? 1 : 0) + (f.neu ? 1 : 0);
    const zu = kpFilterZu();
    const resetBtn = aktiv || f.q ? `<button class="btn small" id="reset">${L('Filter zurücksetzen', 'Сбросить фильтры')}</button>` : '';
    const nVm = f.neu ? rows.filter(c => c.fremd).length : 0; // eigene neue Kontakte und Kunden der VM auseinanderhalten
    const zaehler = `<span class="count"><b>${rows.length}</b> ${t('von', 'из')} ${state.contacts.length + vmZeilen().length}${nVm ? esc(t(`, davon ${nVm} von VM`, `, из них ${nVm} от VM`)) : ''}</span>`;
    const sub = t('Jeden Namen hier eintragen – egal wo du die Person kennengelernt hast. Danach nur noch ankreuzen.', 'Вносите сюда любое имя, где бы вы ни познакомились. Дальше только ставьте отметки.');
    // 0.20: lange Liste – nur die Zeilen um den sichtbaren Bereich zeichnen
    const vt = zeilenFenster(rows.length, i => contactRow(rows[i], i), COLS.length + 2);
    state.vt = { view: 'kontakte', vt, id: i => rows.findIndex(c => !c.fremd && c.id === i), fid: x => rows.findIndex(c => c.fid === x) };
    $('#main').innerHTML = `
      <div class="head kompakt"><div class="kp-titel"><h1>${L('Kontakt-Potenzial', 'Потенциал контактов')}</h1><span class="kp-sub" data-tip="${esc(sub)}" data-voll="1">${esc(sub)}</span></div>
        <div class="kp-knoepfe"><button class="btn kp-tgl${zu && aktiv ? ' on' : ''}" id="kpTgl" aria-expanded="${!zu}"${tipA(zu ? 'Filter einblenden' : 'Filter ausblenden', zu ? 'Показать фильтры' : 'Скрыть фильтры')}>${esc(t('Filter', 'Фильтры'))}${zu && aktiv ? ` (${aktiv})` : ''} ${zu ? '▾' : '▴'}</button><button class="btn" id="tglEx">${f.example ? L('Beispielzeile ausblenden', 'Скрыть строку-образец') : L('Beispielzeile zeigen', 'Показать строку-образец')}</button><button class="btn primary" id="addC">+ ${L('Neuer Kontakt', 'Новый контакт')}</button></div></div>
      <div class="kp-filter${zu ? ' zu' : ''}">
        ${zu ? '' : `<div class="toolbar kp-zeile">
          ${CHIPS.map(ch => `<button class="chip ${f.chips.has(ch.id) ? 'on' : ''}" data-chip="${ch.id}"${tipA(ch.tipDe || ch.de, ch.tipRu || ch.ru)}>${esc(t(ch.de, ch.ru))}<span class="n">${basis.filter(ch.test).length}</span></button>`).join('')}
          <button class="kp-feld kp-neu${f.neu ? ' on' : ''}" id="neuBtn" aria-haspopup="dialog" aria-expanded="${!!$('#cellmenu.neumenu')}"${tipA('Wann der Kontakt angelegt wurde: Woche, Monat oder eigener Zeitraum', 'Когда создан контакт: неделя, месяц или свой период')}><span>${L('Angelegt', 'Создан')}</span><b>${esc(neuText())}</b>${NEU_PFEIL}</button>
          <label class="kp-feld${f.ref ? ' on' : ''}"><span>${L('Empfohlen von', 'Рекомендовал')}</span><select class="inp" id="ref"><option value="">${esc(t('alle', 'все'))}</option>${refOpts.map(([n, k]) => `<option value="${esc(n)}" ${f.ref === n ? 'selected' : ''}>${esc(n)} (${k})</option>`).join('')}</select></label>
          ${vmAuswahl()}
        </div>`}
        <div class="toolbar kp-zeile tab-leiste">
          <input class="search tab-suche" id="q" type="search" placeholder="${esc(t('Suchen …', 'Поиск …'))}" value="${esc(f.q)}"${tipA('Suche in allen Spalten', 'Поиск по всем колонкам')}>
          <div class="tab-rest">${zu ? (aktiv ? `<span class="kp-aktiv">${esc(t(`${aktiv} Filter aktiv`, `Активных фильтров: ${aktiv}`))}</span>` : '')
            : `<span class="muted">${L('Selektion:', 'Селекция:')}</span>
          ${SEL.map(s => `<button class="chip ${f.colors.has(s.key) ? 'on' : ''}" data-color="${s.key}"${tipA(s.label, s.ru)}><span class="dot on" style="--c:${s.color}"></span>${esc(selLabel(s))}</button>`).join('')}`}
          ${resetBtn}${zaehler}</div>
        </div>
      </div>
      <div class="tablewrap" data-v="${esc(tabKey)}"><table class="grid" id="ct"><thead><tr><th class="nr sl">#</th>
        ${COLS.map(col => `<th class="sortable ${col.t === 'x' ? 'c' : ''}${col.f === 'name' ? ' sl' : ''}" data-sort="${col.f}"${col.t === 'dat' || col.t === 'alter' ? ` style="min-width:${col.w}px"` : ''}>${colHead(col)}${f.sort === col.f ? (f.dir > 0 ? ' ▲' : ' ▼') : ''}${col.f === 'name' ? sortKnoepfe(f, { vm: !!vmZeilen().length, chat: chatAn() }) : ''}</th>`).join('')}<th></th>
      </tr></thead><tbody>
        ${f.example ? `<tr class="example"><td class="nr sl"></td>${COLS.map((col, i) => `<td class="${col.t === 'x' ? 'c' : ''}${i === 0 ? ' lbl sl' : ''}">${i === 0 ? `<span class="tag">${L('Beispiel', 'Образец')}</span>` : ''}${col.ex === 'dots' ? dots(SEL.map(s => s.key).join(''), false) : esc(col.ex)}</td>`).join('')}<td></td></tr>` : ''}
        ${vt.html || `<tr><td colspan="${COLS.length + 2}" style="padding:24px;text-align:center" class="muted">${esc(t('Keine Kontakte für diesen Filter.', 'Нет контактов по этому фильтру.'))}</td></tr>`}
      </tbody></table></div>
      <datalist id="refs">${state.contacts.map(c => `<option value="${esc(c.name)}">`).join('')}</datalist>
      ${legend()}
      ${chatAn() ? `<div class="legend chat-legend"><b>${L('Nachrichten:', 'Сообщения:')}</b><span class="item"><span class="chat-n">2</span>${L('neu für dich', 'новые для тебя')}</span><span class="item"><span class="lg-ic offen">${CHAT_WAIT_SVG}</span>${L('deine Nachricht noch nicht gelesen', 'твоё сообщение ещё не прочитано')}</span><span class="item"><span class="lg-ic ok">${CHAT_OK_SVG}</span>${L('alles gelesen', 'всё прочитано')}</span><span class="muted">· ${L('Roter Winkel am Namen = es gibt Nachrichten.', 'Красный уголок у имени = есть сообщения.')}</span></div>` : ''}
      <div class="legend"><b>${L('Abkürzungen:', 'Сокращения:')}</b> ${esc(t('LP = Lebenspartner/in · BIS = Berufsinformationsseminar · EFS = Einführungsseminar (nach dem BIS) · VIP = VIP-Kunde · VM = Vermögensberater',
        'LP = спутник жизни (Lebenspartner) · BIS = информационный семинар о профессии · EFS = вводный семинар (после BIS) · VIP = VIP-клиент · VM = финансовый консультант (Vermögensberater)'))}</div>`;

    const m = $('#main');
    $('#q').addEventListener('input', e => { f.q = e.target.value; rerenderKeepFocus('#q'); });
    if ($('#ref')) $('#ref').addEventListener('change', e => { f.ref = e.target.value; viewKontakte(); });
    $('#kpTgl').onclick = () => { kpFilterZu(!kpFilterZu()); viewKontakte(); };
    if ($('#vmNur')) $('#vmNur').addEventListener('change', e => { f.vmNur = e.target.value; viewKontakte(); });
    $('#addC').onclick = async () => {
      filterLeer(); f.sort = null;
      await call('saveContact', { name: '' });
      { const w0 = $('#main .tablewrap'); if (w0) w0.scrollTop = 0; } // der neue Kontakt steht ganz oben: Tabelle an den Anfang (0.20)
      await render();
      const inp = m.querySelector('#ct tbody tr[data-id] input[data-f="name"]'); if (inp) inp.focus();
    };
    $('#tglEx').onclick = () => { f.example = !f.example; viewKontakte(); };
    if ($('#reset')) $('#reset').onclick = () => { filterLeer(); viewKontakte(); };
    if ($('#neuBtn')) {
      let offen = false; // der Klick neben das Fenster schließt es schon vorher (mousedown) – dann nicht gleich wieder öffnen
      $('#neuBtn').addEventListener('pointerdown', () => { offen = !!$('#cellmenu.neumenu'); });
      $('#neuBtn').onclick = e => { const war = offen; offen = false; if (!war) openNeuMenu(e.currentTarget); };
    }
    m.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { const id = b.dataset.chip; f.chips.has(id) ? f.chips.delete(id) : f.chips.add(id); viewKontakte(); });
    m.querySelectorAll('[data-color]').forEach(b => b.onclick = () => { const k = b.dataset.color; f.colors.has(k) ? f.colors.delete(k) : f.colors.add(k); viewKontakte(); });
    m.querySelectorAll('th[data-sort]').forEach(th => th.onclick = () => {
      const k = th.dataset.sort;
      if (f.sort === k) { if (f.dir === 1) f.dir = -1; else { f.sort = null; f.dir = 1; } } else { f.sort = k; f.dir = 1; }
      viewKontakte();
    });
    sortKnoepfeBinden(m, f, viewKontakte);
    const tbody = m.querySelector('#ct tbody');
    // 0.20: Zeilen, die beim Scrollen dazukommen, genauso herrichten wie die ersten
    vt.start(tbody, neu => { stickNeu(m, neu); chatDeko(neu); terminDekoZeilen(neu); if (ansicht && !ansicht.edit) nurLesenMarkieren(); });
    stickCols(m);
    if (halt) { const w = m.querySelector('.tablewrap'); w.scrollLeft = halt.l; w.scrollTop = halt.t; m.scrollTop = halt.m; vt.pruefen(); }
    chatDeko(); chatLaden(); terminDeko();
    tbody.addEventListener('change', async e => {
      const inp = e.target.closest('input[data-f]'); if (!inp) return;
      const id = +inp.closest('tr').dataset.id; const fld = inp.dataset.f;
      const val = inp.value.trim();
      const upd = await call('saveContact', { id, [fld]: val });
      Object.assign(state.contacts.find(c => c.id === id), upd);
      refreshNav();
    });
    tbody.addEventListener('click', async e => {
      const fr = e.target.closest('tr[data-fid]');
      if (fr) {
        const fc = vm.kontakte.find(x => x.fid === fr.dataset.fid);
        if (e.target.closest('[data-termin]')) { openTermin(fc); return; }
        if (e.target.closest('[data-chat]') || e.target.matches('td.hat-chat')) openChat(fc);
        return;
      }
      const tr = e.target.closest('tr[data-id]'); if (!tr) return;
      const id = +tr.dataset.id; const c = state.contacts.find(x => x.id === id);
      if (e.target.closest('[data-termin]')) { openTermin(c); return; }
      if (e.target.closest('[data-chat]') || (e.target.matches('td.hat-chat'))) { openChat(c); return; }
      if (ansicht && !ansicht.edit && e.target.closest('input[data-f="name"]') && chatAn()) { openChat(c); return; }
      const xb = e.target.closest('[data-x]');
      if (xb && xb.dataset.x === 'bis') { bisKlick(c, xb.closest('td')); return; }
      if (e.target.closest('td.alter-td')) { openAlterMenu(c, e.target.closest('td.alter-td')); return; }
      if (xb) {
        const fld = xb.dataset.x; const v = c[fld] ? 0 : 1;
        if (!v) { // 0.19 (Wunsch Oleksii 27.12.): eine vorhandene Markierung nie ohne Nachfrage entfernen
          const col = COLS.find(x => x.f === fld), was = col ? t(col.de, col.ru) : fld;
          if (fld === 'kunde') { // wer Produkte hat, bleibt Kunde
            const pr = await call('kontaktProdukte', id);
            if (pr.length) {
              const hin = await bestaetigen(t('„Kunde“ bleibt angekreuzt', 'Отметка «Клиент» остаётся'),
                t(`${c.name || 'ohne Namen'} hat im Kundenbestand ${pr.length === 1 ? 'ein Produkt' : pr.length + ' Produkte'}: ${pr.join(', ')}.\nWer ein Produkt hat, ist Kunde. Zuerst die Produkte im Kundenbestand entfernen – dann lässt sich „Kunde“ abwählen.`,
                  `У ${c.name || 'без имени'} в Kundenbestand отмечено продуктов: ${pr.length} (${pr.join(', ')}).\nУ кого есть продукт, тот клиент. Сначала сними продукты в Kundenbestand, после этого отметку «Клиент» можно снять.`),
                t('Kundenbestand öffnen', 'Открыть Kundenbestand'));
              if (hin) go('kunden');
              return;
            }
          }
          if (!(await markeWegFragen(c.name, was))) return;
        }
        Object.assign(c, await call('saveContact', { id, [fld]: v }));
        xb.classList.toggle('on', !!v); refreshNav(); updateChipCounts(); return;
      }
      const sb = e.target.closest('[data-sel]');
      if (sb) {
        const k = sb.dataset.sel; let s = c.selektion || '';
        if (s.includes(k)) { const sl = SEL.find(x => x.key === k); if (!(await markeWegFragen(c.name, `${t('Selektion', 'Селекция')}: ${sl ? selLabel(sl) : k}`))) return; }
        s = s.includes(k) ? s.replace(k, '') : SEL.map(x => x.key).filter(x => s.includes(x) || x === k).join('');
        Object.assign(c, await call('saveContact', { id, selektion: s }));
        sb.classList.toggle('on', s.includes(k)); return;
      }
      const db = e.target.closest('[data-delc]');
      if (db) armDelete(db, async () => { await call('deleteContact', id); toast(t('Kontakt gelöscht', 'Контакт удалён')); render(); });
    });
  }
  function updateChipCounts() {
    const basis = imZeitraum(state.contacts.concat(vmZeilen()));
    document.querySelectorAll('[data-chip]').forEach(b => { const ch = CHIPS.find(x => x.id === b.dataset.chip); b.querySelector('.n').textContent = basis.filter(ch.test).length; });
  }
  function rerenderKeepFocus(sel) {
    const el = $(sel); const pos = el ? el.selectionStart : 0;
    viewKontakte(); const n = $(sel); if (n) { n.focus(); n.setSelectionRange(pos, pos); }
  }

  // ---------- Termin mit einem Kontakt planen → Wochenplan (0.15) ----------
  // Kalender neben dem Namen: Fenster mit Datum, Uhrzeit, Dauer, Notiz. Eingetragen wird ein „Termin“ im Wochenplan,
  // Kommentar immer „Name, Telefon“ (+ Notiz). Überfahren des Kalenders zeigt die kommenden Termine.
  const WT_DE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'], WT_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
  /** Termine mit Kontakt (Einheiten aus kontaktTermine) → {uid: [{key, datum, von, bis, notiz, …}]}, zusammenhängende Viertel als ein Termin */
  function termineNachKontakt(rows) {
    const out = {};
    for (const r of rows || []) {
      if (r.kind !== 'termine' || !r.contact_uid) continue;
      const d = weekMonday(r.year, r.week); d.setUTCDate(d.getUTCDate() + r.day);
      const key = d.toISOString().slice(0, 10);
      const l = out[r.contact_uid] = out[r.contact_uid] || [];
      const last = l[l.length - 1];
      const komm = String(r.comment || '');
      const notiz = komm.split('\n').slice(1).join(' ').trim();
      const optionen = String(r.optionen || ''), status = String(r.status || ''); // 0.18: 'ok' = stattgefunden, 'aus' = ausgefallen
      if (last && last.key === key && last.bis === r.u - 1 && last.komm === komm && last.optionen === optionen && last.status === status) last.bis = r.u;
      else l.push({ key, datum: d, von: r.u, bis: r.u, notiz, komm, optionen, status, year: r.year, week: r.week, day: r.day });
    }
    return out;
  }
  const terminZeit = e => `${(lang === 'ru' ? WT_RU : WT_DE)[(e.datum.getUTCDay() + 6) % 7]} ${String(e.datum.getUTCDate()).padStart(2, '0')}.${String(e.datum.getUTCMonth() + 1).padStart(2, '0')}.${e.datum.getUTCFullYear()} · ${uSpanne(e.von, e.bis)}`;
  const heuteKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const lokalKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  // 0.15.2: vorbei ist ein Termin, wenn sein Tag vorbei ist oder er heute schon zu Ende ist
  const jetztMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const endeMin = e => (e.bis <= 0 ? 540 : e.bis >= 45 ? 1440 : 555 + (e.bis - 1) * 15);
  const istVorbei = e => e.key < heuteKey() || (e.key === heuteKey() && endeMin(e) <= jetztMin());
  const kuenftig = l => (l || []).filter(e => !istVorbei(e));
  const vergangen = l => (l || []).filter(istVorbei);
  /** Notiz eines Termins ohne „Service:“ = Grund im Kundenbestand */
  const notizGrund = e => String((e && e.notiz) || '').replace(/^Service\b:?\s*/i, '').trim();
  const terminArt = e => optText({ kind: 'termine', optionen: e && e.optionen }); // 0.16
  /** 0.18: Ergebnis eines vergangenen Termins als Text („✓ stattgefunden“, „✕ ausgefallen“) */
  const ST_TEXT = { ok: ['stattgefunden', 'состоялась'], aus: ['ausgefallen', 'сорвалась'] };
  const terminStatus = e => (e && ST_TEXT[e.status] ? `${e.status === 'ok' ? '✓' : '✕'} ${t(ST_TEXT[e.status][0], ST_TEXT[e.status][1])}` : '');
  const terminListeTip = (l, titel) => `${titel || t('Geplante Termine', 'Запланированные встречи')}:\n${l.slice(0, 6).map(e => terminZeit(e) + (terminArt(e) ? ` [${terminArt(e)}]` : '') + (terminStatus(e) ? ` ${terminStatus(e)}` : '') + (e.notiz ? ` – ${e.notiz}` : '')).join('\n')}${l.length > 6 ? `\n… +${l.length - 6}` : ''}`;
  let terminMap = {}, terminMapDa = false;
  async function terminMapLaden() { try { terminMap = termineNachKontakt(await api.call('kontaktTermine')); } catch (e) { terminMap = {}; } terminMapDa = true; return terminMap; }
  /** Kontakt zu einer Zeile: eigener (data-id) oder Kunde meiner VM (data-fid) */
  const zeileKontakt = tr => (tr.dataset.fid ? (vm.kontakte.find(x => x.fid === tr.dataset.fid) || vm.kunden.find(x => x.fid === tr.dataset.fid))
    : state.contacts.find(x => x.id === +(tr.dataset.kid || tr.dataset.id))); // data-kid: Zeile im Potenzial FFG (0.16)
  /** Zeilen mit Kalender/Nachrichten am Namen: Kontakt-Potenzial, Kundenbestand, Potenzial FFG */
  const DEKO_VIEWS = ['kontakte', 'kunden', 'ffg'];
  const CHAT_VIEWS = DEKO_VIEWS.concat('umsatz'); // 0.19.1: Nachrichten auch am Kunden in der Umsatzplanung (der Kalender dort: uTerminDeko)
  const DEKO_ZEILEN = '#ct tbody tr[data-id], #ct tbody tr[data-fid], table.kb tbody tr[data-id], table.kb tbody tr[data-fid], table.ffg tbody tr[data-kid], table.utab tbody tr[data-kid]';
  /** Kalender-Knöpfe in Kontakt-Potenzial und Kundenbestand: Punkt und Vorschau der kommenden Termine */
  async function terminDeko() {
    if (!DEKO_VIEWS.includes(state.view)) return;
    await terminMapLaden(); // in den Daten eines Partners: seine Termine (sein Wochenplan)
    if (state.view === 'kontakte') updateChipCounts(); // 0.18: „Heiß ohne Termin“ zählt mit den Terminen
    terminDekoZeilen();
  }
  /** die gezeichneten Zeilen aus den schon geladenen Terminen schmücken (0.20: auch für Zeilen, die beim Scrollen dazukommen) */
  function terminDekoZeilen(zeilen) {
    if (!DEKO_VIEWS.includes(state.view) || !terminMapDa) return;
    (zeilen || document.querySelectorAll(DEKO_ZEILEN)).forEach(tr => {
      const c = zeileKontakt(tr), b = tr.querySelector('.termin-btn'); if (!c || !c.uid || !b) return;
      const l = kuenftig(terminMap[c.uid]);
      if (!ansicht && !l.length && !b.classList.contains('hat-termin') && !b.dataset.note) return; // ohne Termine steht schon alles richtig da (0.20)
      b.classList.toggle('hat-termin', !!l.length);
      b.dataset.tip = ansicht
        ? (l.length ? `${terminListeTip(l)}\n${t('Klicken: alle Termine ansehen (nur ansehen)', 'Нажми: все встречи (только просмотр)')}` : t('Keine geplanten Termine (nur ansehen)', 'Нет запланированных встреч (только просмотр)'))
        : l.length ? `${terminListeTip(l)}\n${t('Klicken: neuen Termin planen', 'Нажми: назначить новую встречу')}` : t('Termin planen', 'Назначить встречу');
      if (l.length) b.dataset.note = '1'; else delete b.dataset.note;
    });
  }
  /** Service im Kundenbestand aus dem Wochenplan (Wunsch Oleksii 15.12.: jeder Service ist ein Termin):
   *  Letzter = letzter vergangener Termin, Nächster = nächster kommender, Grund = Notiz des nächsten.
   *  k: gespeicherte Werte (kunden_info); weg: Set der Tage, deren Termine gerade entfernt/verschoben wurden. */
  function serviceSoll(k, l, weg) {
    const vg = vergangen(l).filter(e => e.status !== 'aus'), kf = kuenftig(l); // 0.18: ausgefallene Termine zählen nicht als letzter Service
    const alt = { letzter: (k && k.letzter) || '', naechster: (k && k.naechster) || '', grund: (k && k.grund) || '' };
    const neu = Object.assign({}, alt);
    let lz = vg.length ? vg[vg.length - 1].key : '';
    if (alt.letzter && !(weg && weg.has(alt.letzter)) && alt.letzter > lz) lz = alt.letzter; // später von Hand eingetragen: bleibt
    neu.letzter = lz;
    if (kf.length) neu.naechster = kf[0].key;
    else if (alt.naechster && ((weg && weg.has(alt.naechster)) || vg.some(e => e.key === alt.naechster))) neu.naechster = ''; // Termin weg oder schon gewesen
    if (kf.length && notizGrund(kf[0])) neu.grund = notizGrund(kf[0]);
    return Object.assign(neu, { vg, kf });
  }
  /** Gespeicherte Service-Daten (Letzter, Nächster, Grund) der eigenen Kunden an den Wochenplan angleichen.
   *  weg: {uid: Set(Datum)} – Termine, die gerade entfernt wurden. */
  async function naechsterAbgleichen(uids, weg, kundenListe) {
    uids = [...new Set((uids || []).filter(Boolean))];
    if (ansicht || !uids.length) return;
    try {
      if (!kundenListe) await terminMapLaden();
      const kunden = kundenListe || await api.call('listKunden');
      for (const uid of uids) {
        const c = state.contacts.find(x => x.uid === uid); if (!c || !c.kunde) continue;
        const k = kunden.find(x => x.id === c.id) || {};
        const soll = serviceSoll(k, terminMap[uid], weg && weg[uid]), upd = {};
        for (const f of ['letzter', 'naechster', 'grund']) if ((k[f] || '') !== soll[f]) upd[f] = soll[f];
        if (Object.keys(upd).length) await api.call('saveKundenInfo', Object.assign({ contact_id: c.id }, upd));
      }
    } catch (e) { /* nicht schlimm: angezeigt wird ohnehin der Wochenplan */ }
  }
  /** Notiz des Termins e ändern (Grund im Kundenbestand) – alle Viertel des Termins */
  async function terminNotizSetzen(e, notiz) {
    const erste = String(e.komm || '').split('\n')[0];
    const service = /^Service\b/i.test(e.notiz || '');
    const komm = erste + (service ? `\nService${notiz ? ': ' + notiz : ''}` : notiz ? '\n' + notiz : '');
    if (komm === e.komm) return;
    const tage = await call('getWeekUnits', e.year, e.week), cells = [];
    for (let u = e.von; u <= e.bis; u++) { const z = tage[e.day][u]; if (z && z.kind === 'termine') cells.push({ day: e.day, u, kind: z.kind, text: z.text, comment: komm, contact_uid: z.contact_uid, optionen: z.optionen || '', status: z.status || '' }); }
    if (cells.length) await call('setUnits', e.year, e.week, cells);
  }
  const DAUER = [15, 30, 45, 60, 90, 120, 180, 240];
  const dauerText = m => (m < 60 ? `${m} ${t('Min.', 'мин')}` : m % 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} ${t('Std.', 'ч')}` : `${m / 60} ${t('Std.', 'ч')}`);
  /** Termin planen oder ändern (Kontakt-Potenzial, Kundenbestand). Im Fenster sieht man die ganze Woche: belegte Zeiten,
   *  der neue Termin gestrichelt; Klick in die Woche wählt Tag und Uhrzeit.
   *  opt.service: Service-Termin (Grund wird mitgespeichert) · opt.kunde: Zeile aus dem Kundenbestand
   *  opt.termin: vorhandenen Termin ändern (0.15.2) · opt.letzter: letzten Service eintragen – auch vergangene Tage (0.15.2) */
  /** Termine eines Kontakts in den Daten eines Partners: nur ansehen (0.16.1) */
  async function terminAnsehen(c) {
    if (!c || !c.uid) { toast(t('Keine Termine.', 'Встреч нет.')); return; }
    await terminMapLaden();
    const alle = terminMap[c.uid] || [], l = kuenftig(alle), vg = vergangen(alle).slice(-5).reverse();
    const name = String(c.name || '').trim() || t('ohne Namen', 'без имени');
    const wer = ansicht ? ansicht.name : '';
    const zeile = e => `<li>${esc(terminZeit(e))}${terminArt(e) ? ` <span class="tm-art">${esc(terminArt(e))}</span>` : ''}${terminStatus(e) ? ` <span class="tm-st ${e.status}">${esc(terminStatus(e))}</span>` : ''}${e.notiz ? ` <span class="muted">– ${esc(e.notiz)}</span>` : ''}</li>`;
    modal(`<header><div><b>${esc(t(`Termine: ${name}`, `Встречи: ${name}`))}</b><div class="muted small">${esc(t(`Wochenplan von ${wer} – nur ansehen`, `Wochenplan: ${wer} – только просмотр`))}</div></div><button class="btn small" data-close>✕</button></header>
      <div class="body tm-liste tm-ansehen">
        <div class="muted small">${esc(t('Geplante Termine', 'Запланированные встречи'))}</div>${l.length ? `<ul>${l.map(zeile).join('')}</ul>` : `<div class="muted">${esc(t('Keine.', 'Нет.'))}</div>`}
        ${vg.length ? `<div class="muted small" style="margin-top:10px">${esc(t('Letzte Termine', 'Прошедшие встречи'))}</div><ul>${vg.map(zeile).join('')}</ul>` : ''}
      </div>
      <footer><button class="btn primary" data-close>${L('Schließen', 'Закрыть')}</button></footer>`, 'mid');
    $('#modal .box').classList.add('tm-ansehen-box');
  }
  async function openTermin(c, opt) {
    opt = opt || {};
    if (!terminAn()) { terminAnsehen(c); return; } // Daten eines Partners: sein Wochenplan – nur ansehen
    if (!c || !c.uid || !String(c.name || '').trim()) { toast(t('Bitte zuerst einen Namen eintragen.', 'Сначала впиши имя.')); return; }
    await terminMapLaden();
    const k = opt.kunde || null;
    const alleT = (terminMap[c.uid] || []).slice().sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.von - b.von));
    const l = kuenftig(alleT);
    // Termin, mit dem das Fenster aufgeht (Kundenbestand „Letzter“/„Nächster“): frisch aus dem Wochenplan (gleicher Tag und Beginn)
    const offen = opt.termin ? alleT.find(e => e.key === opt.termin.key && e.von === opt.termin.von) || null : null;
    const name = String(c.name).trim(), tel = String(c.telefon || '').trim();
    const heute = heuteKey();
    // Grund vorbelegen: beim Service immer, sonst bei eigenen Kunden ohne geplanten Termin
    let grund0 = k ? (k.gr != null ? k.gr : k.grund || '') : '';
    if (!k && c.kunde && !c.fremd && !l.length) { try { const ki = (await api.call('listKunden')).find(x => x.id === c.id); grund0 = (ki && ki.grund) || ''; } catch (e) { /* */ } }
    // Vorschlag für einen neuen Termin: nächste volle Stunde heute, abends morgen 09:00
    const jetzt = new Date(), h1 = jetzt.getHours() + 1;
    let datum0 = heute, von0 = 1, notiz0 = opt.service || !l.length ? grund0 : '';
    if (h1 > 19) { const m = new Date(jetzt); m.setDate(m.getDate() + 1); datum0 = lokalKey(m); } else if (h1 > 9) von0 = 1 + (h1 - 9) * 4;
    if (opt.datum && opt.datum >= heute) datum0 = opt.datum;
    const neuLetzter = !!opt.letzter && !offen;
    // 0.19 (Wunsch Oleksii 27.12.): mehr als 7 Tage zurück lässt sich kein Termin mehr eintragen oder ändern
    const grenze = window.Core.wpGrenze();
    const festE = x => !!x && !!x.e && x.e.key < grenze;
    if (neuLetzter) { datum0 = (k && k.letzter && k.letzter <= heute && k.letzter >= grenze) ? k.letzter : heute; von0 = 1; notiz0 = ''; } // vergangener Service: Grund ist für den nächsten

    // 0.16.4 (Wunsch Oleksii 22.12.): alle Termine dieses Kunden in einem Fenster. Jeder Termin hat seinen eigenen Entwurf –
    // umschalten verliert nichts; „Speichern“ schreibt alle geänderten Termine (und den neuen) auf einmal.
    const eintragVon = e => {
      const sv = /^Service\b/i.test(e.notiz || '') || (!!opt.service && e === offen);
      const d = { datum: e.key, von: e.von, dauer: (e.bis - e.von + 1) * 15, optionen: optNorm(optKeys({ kind: 'termine', optionen: e.optionen })), notiz: sv ? notizGrund(e) : (e.notiz || '') };
      return { e, service: sv, letzter: !!opt.letzter && e === offen, orig: Object.assign({}, d), d };
    };
    const T = { liste: alleT.map(eintragVon), akt: 0, alleVg: false };
    const neuD = { datum: datum0, von: von0, dauer: 60, optionen: opt.service ? 'service' : '', notiz: notiz0 };
    T.liste.push({ e: null, service: !!opt.service, letzter: neuLetzter, orig: Object.assign({}, neuD), d: neuD });
    const NEU = () => T.liste.length - 1; // der neue Termin steht immer am Ende
    T.akt = offen ? alleT.indexOf(offen) : NEU();
    const akt = () => T.liste[T.akt];
    const gleich = (a, b) => a.datum === b.datum && +a.von === +b.von && (+a.von === 0 || +a.von === 45 || +a.dauer === +b.dauer)
      && (a.optionen || '') === (b.optionen || '') && String(a.notiz || '').trim() === String(b.notiz || '').trim();
    // neuer Termin: nur ein anderer Tag (z. B. mit ‹ › in eine andere Woche geblättert) zählt noch nicht als Entwurf –
    // erst Uhrzeit, Dauer, Art oder Notiz; sonst entstünde beim Umschalten aus Versehen ein Termin
    const geaendert = x => (x.e ? !gleich(x.d, x.orig) : !gleich(Object.assign({}, x.d, { datum: x.orig.datum }), x.orig));
    const dabei = (x, i) => i === T.akt || geaendert(x); // wird beim Speichern geschrieben
    /** Lage eines Entwurfs im Wochenplan: Woche, Tag, Einheiten */
    const lageVon = d => {
      const [y, mo, dd] = String(d.datum || '').split('-').map(Number); if (!y || !mo || !dd) return null;
      const tag = new Date(y, mo - 1, dd), { year, week } = isoWeek(tag), day = (tag.getDay() + 6) % 7, v = +d.von;
      let us;
      if (v === 0 || v === 45) us = [v];
      else { const n = Math.max(1, +d.dauer / 15); us = [...new Set(Array.from({ length: n }, (_, i) => Math.min(45, v + i)))]; }
      return { year, week, day, us, key: tagKey(year, week, day), y, mo, d: dd };
    };
    const wochen = {};
    const tageVon = async (year, week) => { const kk = `${year}-${week}`; if (!wochen[kk]) wochen[kk] = await call('getWeekUnits', year, week); return wochen[kk]; };
    /** Woche, wie sie nach dem Speichern aussähe – ohne Termin „ohne“: verschobene Termine stehen an ihrer neuen Stelle,
     *  alle Termine dieses Kunden sind markiert (★). tabs: Einheit → Termin (für Klick und Ziehen). */
    const basis = (tage0, year, week, ohne, tabs) => {
      const tage = tage0.map(x => x.slice());
      const hier = x => x.year === year && x.week === week;
      T.liste.forEach((x, i) => { if (x.e && hier(x.e) && (i === ohne || geaendert(x))) for (let u = x.e.von; u <= x.e.bis; u++) tage[x.e.day][u] = null; });
      T.liste.forEach((x, i) => {
        if (i === ohne) return;
        if (x.e && !geaendert(x)) {
          if (hier(x.e)) for (let u = x.e.von; u <= x.e.bis; u++) if (!wpLeer(tage[x.e.day][u])) { tage[x.e.day][u] = Object.assign({}, tage[x.e.day][u], { mark: 'kunde' }); if (tabs) tabs[`${x.e.day}-${u}`] = i; }
          return;
        }
        if (!x.e && !geaendert(x)) return; // neuer Termin, noch nicht angefasst: kommt nicht in den Wochenplan
        const p = lageVon(x.d); if (!p || !hier(p)) return;
        p.us.forEach(u => { tage[p.day][u] = { kind: 'termine', text: name, comment: '', optionen: x.d.optionen || '', mark: 'kunde' }; if (tabs) tabs[`${p.day}-${u}`] = i; });
      });
      return tage;
    };
    const WT = () => (lang === 'ru' ? WT_RU : WT_DE);
    const kurzZeit = d => { const p = lageVon(d); if (!p) return ''; return `${WT()[p.day]} ${String(p.d).padStart(2, '0')}.${String(p.mo).padStart(2, '0')}. ${p.us[0] === 0 ? t('vor 09:00', 'до 09:00') : p.us[0] === 45 ? t('nach 20:00', 'после 20:00') : uVon(p.us[0])}`; };
    const zeitVon = p => terminZeit({ datum: new Date(Date.UTC(p.y, p.mo - 1, p.d)), von: p.us[0], bis: p.us[p.us.length - 1] });
    const titelVon = x => (festE(x) ? (x.service ? t(`Service-Termin: ${name}`, `Сервисная встреча: ${name}`) : t(`Termin mit ${name}`, `Встреча: ${name}`)) : x.e ? (x.service ? t(`Service-Termin ändern: ${name}`, `Изменить сервисную встречу: ${name}`) : t(`Termin ändern: ${name}`, `Изменить встречу: ${name}`))
      : x.letzter ? t(`Letzter Service: ${name}`, `Последний сервис: ${name}`)
        : x.service ? t(`Service-Termin: ${name}`, `Сервисная встреча: ${name}`) : t(`Termin mit ${name}`, `Встреча: ${name}`));
    /** erlaubte Tage: neuer Termin ab heute; „Letzter Service“ bis heute; vergangener Termin beliebig */
    const erlaubtE = (x, key) => (x.letzter ? key <= heute && key >= grenze : x.e && istVorbei(x.e) ? key >= grenze : key >= heute);
    const vorbeiText = x => (x.letzter ? t('Der letzte Service liegt nicht in der Zukunft – und höchstens 7 Tage zurück.', 'Последний сервис не может быть в будущем и не раньше чем 7 дней назад.')
      : x.e && istVorbei(x.e) ? sperrNeuText() : t('Dieser Tag liegt in der Vergangenheit.', 'Этот день уже прошёл.'));
    const kommentarVon = x => { const nz = String(x.d.notiz || '').trim(); return `${name}${tel ? ', ' + tel : ''}` + (x.service ? `\nService${nz ? ': ' + nz : ''}` : nz ? '\n' + nz : ''); };
    const belegtText = (tg, d, us) => {
      const teile = [];
      us.forEach(u => { const z = tg[d][u], l2 = teile[teile.length - 1]; if (l2 && l2.b === u - 1 && wpGleich(l2.z, z)) l2.b = u; else teile.push({ a: u, b: u, z }); });
      return teile.map(x => `${uSpanne(x.a, x.b)} ${cellLabel(x.z) || x.z.comment || ''}`.trim()).join(', ');
    };
    /** Leiste oben: alle Termine dieses Kunden (★) und „+ Neuer Termin“ – zum Umschalten */
    const tabsHtml = () => {
      const sicht = T.liste.map((x, i) => ({ x, i })).filter(({ x, i }) => x.e && (!istVorbei(x.e) || i === T.akt || geaendert(x)));
      if (!sicht.length) return '';
      const nx = T.liste[NEU()], nG = geaendert(nx);
      return `<div class="tm-tabs" role="tablist"><span class="tm-tabs-l">${esc(t(`Termine mit ${name}:`, `Встречи с ${name}:`))}</span>${sicht.map(({ x, i }) => `<button type="button" role="tab" class="tm-tab${i === T.akt ? ' on' : ''}${geaendert(x) ? ' geaendert' : ''}" data-tab="${i}" aria-selected="${i === T.akt}"${geaendert(x) ? ` data-tip="${esc(t(`Geändert, noch nicht gespeichert – bisher ${terminZeit(x.e)}`, `Изменено, ещё не сохранено – было ${terminZeit(x.e)}`))}"` : ''}><span class="tm-stern">★</span>${esc(kurzZeit(x.d))}${x.d.optionen ? ` <small>${esc(optText({ kind: 'termine', optionen: x.d.optionen }))}</small>` : ''}${geaendert(x) ? '<b class="tm-punkt">●</b>' : ''}</button>`).join('')}<button type="button" role="tab" class="tm-tab tm-tab-neu${NEU() === T.akt ? ' on' : ''}${nG ? ' geaendert' : ''}" data-tab="${NEU()}" aria-selected="${NEU() === T.akt}">${nG ? `+ ${esc(t('Neu:', 'Новая:'))} ${esc(kurzZeit(nx.d))}<b class="tm-punkt">●</b>` : `+ ${esc(t('Neuer Termin', 'Новая встреча'))}`}</button></div>`;
    };
    // 0.20 (Wunsch Oleksii 28.12.): alle Termine dieses Kunden oben im Fenster – ändern, verschieben, löschen (mit Rückfrage)
    // und bei vergangenen Terminen gleich hier eintragen, ob sie stattgefunden haben
    const PAPIERKORB = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M7.5 2.5h5a1 1 0 0 1 1 1V5h3a.9.9 0 1 1 0 1.8h-.7l-.7 9.1a2 2 0 0 1-2 1.8H6.9a2 2 0 0 1-2-1.8l-.7-9.1h-.7a.9.9 0 1 1 0-1.8h3V3.500a1 1 0 0 1 1-1zm.8 2.500h3.400V4.300H8.300zM6 6.800l.7 9a.2.2 0 0 0 .2.200h6.200a.2.2 0 0 0 .2-.200l.7-9zm2.300 1.700c.5 0 .9.4.9.900v4.200a.9.9 0 1 1-1.800 0V9.400c0-.5.4-.9.9-.9zm3.400 0c.5 0 .9.4.9.900v4.200a.9.9 0 1 1-1.800 0V9.400c0-.5.4-.9.9-.9z" fill="currentColor"/></svg>';
    const stKnopf = (i, k, lang2) => {
      const e = T.liste[i].e, an = e.status === k;
      const tx = lang2 ? (k === 'ok' ? t('hat stattgefunden', 'состоялась') : t('ist ausgefallen', 'сорвалась')) : t(ST_TEXT[k][0], ST_TEXT[k][1]);
      const tip = an ? t('Noch einmal antippen: Angabe wieder entfernen', 'Нажми ещё раз: убрать отметку') : k === 'ok' ? t('Der Termin hat stattgefunden', 'Встреча состоялась') : t('Der Termin ist ausgefallen', 'Встреча сорвалась');
      return `<button type="button" class="cm-st tm-stk ${k}${an ? ' on' : ''}" data-st="${k}" data-sti="${i}" aria-pressed="${an}" data-tip="${esc(tip)}">${k === 'ok' ? '✓' : '✕'} ${esc(tx)}</button>`;
    };
    const zeileHtml = i => {
      const x = T.liste[i], e = x.e, vb = istVorbei(e);
      return `<li class="${i === T.akt ? 'tm-akt' : ''}${vb ? ' tm-vorbei' : ''}"><span class="tm-z-text">${vb ? '' : '<span class="tm-stern">★</span>'}${esc(terminZeit(e))}${terminArt(e) ? ` <span class="tm-art">${esc(terminArt(e))}</span>` : ''}${e.notiz ? ` <span class="muted">– ${esc(e.notiz)}</span>` : ''}${geaendert(x) ? ` <span class="tm-geaendert">${esc(t('geändert', 'изменено'))}</span>` : ''}</span>${vb ? `<span class="tm-st-wahl${e.status ? '' : ' offen'}" role="group" aria-label="${esc(t('Hat der Termin stattgefunden?', 'Состоялась ли встреча?'))}">${stKnopf(i, 'ok')}${stKnopf(i, 'aus')}</span>` : ''} <span class="tm-knoepfe"><button type="button" class="btn small tm-edit" data-edit="${i}" aria-label="${esc(festE(x) ? t('Termin ansehen', 'Посмотреть встречу') : t('Termin ändern', 'Изменить встречу'))}" data-tip="${esc(festE(x) ? t('Termin ansehen', 'Посмотреть встречу') : t('Termin ändern oder verschieben: Datum, Uhrzeit, Art, Notiz', 'Изменить или перенести встречу: дата, время, вид, заметка'))}">${festE(x) ? esc(t('Ansehen', 'Смотреть')) : `✎ ${esc(t('Ändern / verschieben', 'Изменить / перенести'))}`}</button>${festE(x) ? '' : `<button type="button" class="del tm-weg" data-weg="${i}" aria-label="${esc(t('Termin löschen', 'Удалить встречу'))}" data-tip="${esc(t('Termin löschen', 'Удалить встречу'))}">${PAPIERKORB}</button>`}</span></li>`;
    };
    const VG_KURZ = 3; // so viele vergangene Termine stehen sofort da; die übrigen mit einem Klick
    const listeHtml = () => {
      const kf = T.liste.map((x, i) => i).filter(i => T.liste[i].e && !istVorbei(T.liste[i].e));
      const vgAlle = T.liste.map((x, i) => i).filter(i => T.liste[i].e && istVorbei(T.liste[i].e)).reverse();
      if (!kf.length && !vgAlle.length) return '';
      const vg = T.alleVg ? vgAlle : vgAlle.slice(0, VG_KURZ);
      const offen = vgAlle.filter(i => !T.liste[i].e.status).length;
      return `<div class="tm-alle-kopf"><b>${esc(t(`Alle Termine mit ${name}`, `Все встречи: ${name}`))}</b><span class="muted">${esc(t(`${kf.length} geplant · ${vgAlle.length} vergangen`, `запланировано: ${kf.length} · прошло: ${vgAlle.length}`))}</span>${T.akt !== NEU() ? `<button type="button" class="btn small tm-neu" data-neu>+ ${esc(t('Neuer Termin', 'Новая встреча'))}</button>` : ''}</div>
          <div class="muted small">${esc(t('Geplante Termine', 'Запланированные встречи'))}</div>${kf.length ? `<ul>${kf.map(zeileHtml).join('')}</ul>` : `<div class="muted">${esc(t('Noch keine.', 'Пока нет.'))}</div>`}
          ${vgAlle.length ? `<div class="muted small tm-vg-kopf">${esc(t('Vergangene Termine', 'Прошедшие встречи'))}${offen ? ` <span class="tm-offen">${esc(t(`${offen} ohne Angabe – stattgefunden oder ausgefallen?`, `без отметки: ${offen} – состоялась или сорвалась?`))}</span>` : ''}</div><ul>${vg.map(zeileHtml).join('')}</ul>${vgAlle.length > VG_KURZ ? `<button type="button" class="btn small tm-mehr" data-allevg>${esc(T.alleVg ? t('Nur die letzten zeigen', 'Показать только последние') : t(`Alle ${vgAlle.length} vergangenen Termine zeigen`, `Показать все прошедшие встречи (${vgAlle.length})`))}</button>` : ''}` : ''}`;
    };
    /** Zeile „Der Termin … hat stattgefunden / ist ausgefallen“ unter den Feldern des gewählten vergangenen Termins */
    const ergebnisHtml = () => {
      const x = akt(); if (!x.e || !istVorbei(x.e)) return '';
      return `<span class="cm-lbl">${L('Der Termin …', 'Встреча …')}</span><div class="cm-st-liste">${stKnopf(T.akt, 'ok', true)}${stKnopf(T.akt, 'aus', true)}</div>`;
    };

    let box = null, form = null, err = null, btn = null, stand = null, zugEnde = 0;
    /** Teile des Fensters neu zeichnen, ohne Elemente auszutauschen, die gleich bleiben: sonst geht ein Klick verloren,
     *  wenn beim Drücken ein Feld seine Änderung meldet und das Fenster neu gezeichnet wird (0.16.4). */
    const angleichen = (alt, neu) => {
      const a = [...alt.childNodes], n = [...neu.childNodes];
      if (a.length !== n.length) { alt.replaceChildren(...n.map(x => x.cloneNode(true))); return; }
      n.forEach((nn, i) => {
        const aa = a[i];
        if (aa.nodeType !== nn.nodeType || aa.nodeName !== nn.nodeName) { aa.replaceWith(nn.cloneNode(true)); return; }
        if (aa.nodeType === 3) { if (aa.nodeValue !== nn.nodeValue) aa.nodeValue = nn.nodeValue; return; }
        if (aa.nodeType !== 1 || aa.isEqualNode(nn)) return;
        [...aa.attributes].forEach(at => { if (!nn.hasAttribute(at.name)) aa.removeAttribute(at.name); });
        [...nn.attributes].forEach(at => { if (aa.getAttribute(at.name) !== at.value) aa.setAttribute(at.name, at.value); });
        angleichen(aa, nn);
      });
    };
    const sanft = (el, html) => { const tp = document.createElement('template'); tp.innerHTML = html; angleichen(el, tp.content); };
    const scrollStand = () => [box, form, $('#modal')].map(el => (el ? el.scrollTop : 0));
    /** Eingaben des Fensters in den Entwurf des gerade gewählten Termins */
    const formLesen = () => {
      if (!form || !form.isConnected) return;
      akt().d = { datum: form.datum.value, von: +form.von.value, dauer: +form.dauer.value, optionen: optNorm([...form.querySelectorAll('input[data-opt]:checked')].map(x => x.dataset.opt)), notiz: form.notiz.value };
    };
    const wechseln = i => { formLesen(); T.akt = i; zeigen(scrollStand()); };
    const dauerSetzen = m => {
      const sel = form.dauer;
      if (![...sel.options].some(o => +o.value === m)) {
        const o = document.createElement('option'); o.value = String(m); o.textContent = dauerText(m);
        const nach = [...sel.options].find(x => +x.value > m); sel.insertBefore(o, nach || null);
      }
      sel.value = String(m);
    };

    async function vorschau() {
      formLesen();
      const x = akt(), p = lageVon(x.d);
      if (!p) return null;
      const { year, week, day, us } = p;
      const tage0 = await tageVon(year, week);
      if (!form || !form.isConnected || akt() !== x) return null;
      const tabs = {}, b = basis(tage0, year, week, T.akt, tabs);
      const tage = b.map(r => r.slice()), konfl = [];
      for (const u of us) {
        const frei = wpLeer(b[day][u]);
        if (!frei) konfl.push(u);
        // belegt: der vorhandene Eintrag bleibt lesbar (z. B. „Sport“), rot umrandet
        tage[day][u] = frei ? { kind: 'termine', text: name, comment: '', optionen: x.d.optionen || '', mark: 'neu' } : Object.assign({}, b[day][u], { mark: 'konflikt' });
      }
      form.dauer.disabled = festE(x) || (us.length === 1 && (us[0] === 0 || us[0] === 45));
      const mon = weekMonday(year, week), dd2 = i => { const z = new Date(mon); z.setUTCDate(mon.getUTCDate() + i); return `${String(z.getUTCDate()).padStart(2, '0')}.${String(z.getUTCMonth() + 1).padStart(2, '0')}.`; };
      box.querySelector('.tm-kw').textContent = `${t('KW', 'Неделя')} ${week} · ${dd2(0)}–${dd2(6)}${new Date(mon.getTime() + 6 * 864e5).getUTCFullYear()}`;
      const bisU = us[us.length - 1];
      sanft(box.querySelector('.tm-woche-grid'), wpTable(tage, true, '', { mini: true, datum: dd2, vorbei: i => !erlaubtE(x, tagKey(year, week, i)), kopf: i => (i === day ? 'tm-tag' : ''), griffe: (z, a, bb) => (z.mark === 'kunde' ? true : !!z.mark && bb === bisU) }));
      // belegt: nicht speichern (Wunsch Oleksii 15.12.) – Hinweis gleich unter dem Formular, Knopf gesperrt
      const bel = box.querySelector('.tm-belegt');
      sanft(bel, konfl.length ? `${esc(t('Diese Zeit ist schon belegt:', 'Это время уже занято:'))} <b>${esc(belegtText(b, day, konfl))}</b>. ${esc(t('Bitte eine freie Zeit wählen – in die Woche klicken oder den Termin ziehen.', 'Выбери свободное время: нажми в неделе или перетащи встречу.'))}` : '');
      bel.hidden = !konfl.length;
      btn.disabled = konfl.length > 0;
      const zeit = zeitVon(p);
      box.querySelector('.tm-info').hidden = festE(x); // 0.19: am festen Termin gibt es nichts „Neues im Wochenplan“
      sanft(box.querySelector('.tm-info'), festE(x) ? '' : `${esc(x.e ? t('Neu im Wochenplan:', 'Новое время в Wochenplan:') : t('Wird im Wochenplan als „Termin“ eingetragen:', 'Запишется в Wochenplan как «Встреча»:'))} <b>${esc(zeit)}</b>${x.e ? ` <span class="muted">(${esc(t('bisher', 'было'))} ${esc(terminZeit(x.e))})</span>` : ''}${geaendert(x) ? ` <button type="button" class="btn small tm-zurueck" data-zurueck>↺ ${esc(x.e ? t('Änderung verwerfen', 'Отменить изменение') : t('Entwurf verwerfen', 'Сбросить черновик'))}</button>` : ''}<br>${esc(t('Kommentar:', 'Комментарий:'))} <b>${esc(kommentarVon(x)).replace(/\n/g, ' · ')}</b>${x.d.optionen ? `<br>${esc(t('Art:', 'Вид:'))} <b>${esc(optText({ kind: 'termine', optionen: x.d.optionen }))}</b>` : ''}`);
      // Leiste, Liste, weitere Termine in der Woche, Knopf „Speichern“
      sanft(box.querySelector('.tm-tabs-box'), tabsHtml());
      { const li = box.querySelector('.tm-liste'), h2 = listeHtml(); sanft(li, h2); li.hidden = !h2; }
      { const eg = box.querySelector('.tm-ergebnis'), h2 = ergebnisHtml(); sanft(eg, h2); eg.hidden = !h2; }
      { const wk = box.querySelector('[data-akt-weg]'); if (wk) wk.hidden = !(x.e && !festE(x)); }
      const andere = new Set(Object.values(tabs)).size;
      const hw = box.querySelector('.tm-kunde-hinweis');
      sanft(hw, andere ? `<i class="tm-kunde-farbe"></i>${esc(andere === 1 ? t(`Weiterer Termin mit ${name} in dieser Woche`, `Ещё одна встреча с ${name} на этой неделе`) : t(`Weitere Termine mit ${name} in dieser Woche`, `Другие встречи с ${name} на этой неделе`))}: ${esc(TOUCH ? t('antippen = ändern, Finger halten und ziehen = verschieben, unten am Griff = Dauer.', 'нажми = изменить, задержи палец и тяни = перенести, ручка внизу = длительность.') : t('anklicken = ändern, ziehen = verschieben, unten am Griff = Dauer.', 'клик = изменить, перетащить = перенести, ручка внизу = длительность.'))}` : '');
      hw.hidden = !andere;
      const n = T.liste.filter((y, i) => dabei(y, i) && !festE(y)).length; // feste Termine werden nicht geschrieben
      // nur Text: ein Austausch von Elementen im Knopf ließe den Klick ins Leere gehen
      const [kd, kr] = n > 1 ? [`Alles speichern (${n})`, `Сохранить всё (${n})`] : festE(x) && !n ? ['Schließen', 'Закрыть'] : x.e ? ['Änderung speichern', 'Сохранить изменения'] : ['In den Wochenplan eintragen', 'Записать в Wochenplan'];
      if (btn.textContent !== t(kd, kr)) { btn.textContent = t(kd, kr); btn.dataset.tip = other(kd, kr); }
      return (stand = { year, week, day, us, konfl, zeit, y: p.y, mo: p.mo, d: p.d, key: p.key, tabs, basis: b });
    }

    async function loeschen(i) {
      formLesen();
      const x = T.liste[i], e = x && x.e; if (!e) return;
      if (festE(x)) { toast(sperrText()); return; }
      const sc = scrollStand();
      const ok = await bestaetigen(t('Termin löschen?', 'Удалить встречу?'), t(`${name}: ${terminZeit(e)}${terminArt(e) ? ` · ${terminArt(e)}` : ''}${e.notiz ? ` – ${e.notiz}` : ''}\nDer Termin wird aus dem Wochenplan gelöscht. Das lässt sich nicht rückgängig machen.`, `${name}: ${terminZeit(e)}${terminArt(e) ? ` · ${terminArt(e)}` : ''}${e.notiz ? ` – ${e.notiz}` : ''}\nВстреча будет удалена из Wochenplan. Отменить это нельзя.`), t('Termin löschen', 'Удалить встречу'), true);
      if (ok) {
        const us = []; for (let u = e.von; u <= e.bis; u++) us.push(u);
        await call('setUnits', e.year, e.week, us.map(u => ({ day: e.day, u, kind: '', text: '', comment: '' })));
        delete wochen[`${e.year}-${e.week}`];
        await naechsterAbgleichen([c.uid], { [c.uid]: new Set([e.key]) });
        toast(t('Termin gelöscht', 'Встреча удалена'));
        nachTermin();
        const war = akt(); T.liste.splice(i, 1); T.akt = T.liste.indexOf(war); if (T.akt < 0) T.akt = NEU(); // die übrigen Entwürfe bleiben
      }
      zeigen(sc);
    }

    /** 0.20: „stattgefunden / ausgefallen“ gleich hier eintragen – wird sofort gespeichert (auch bei Terminen, die älter als 7 Tage sind) */
    async function statusSetzen(i, st) {
      formLesen();
      const x = T.liste[i], e = x && x.e; if (!e || !istVorbei(e)) return;
      const neu = e.status === st ? '' : st; // noch einmal antippen = Angabe wieder wegnehmen
      const tage = await call('getWeekUnits', e.year, e.week), cells = [];
      for (let u = e.von; u <= e.bis; u++) { const z = tage[e.day][u]; if (z && z.kind === 'termine' && z.contact_uid === c.uid) cells.push(Object.assign({ day: e.day, u }, z, { status: neu })); }
      if (!cells.length) { toast(t('Dieser Termin steht nicht mehr im Wochenplan.', 'Этой встречи уже нет в Wochenplan.')); return; }
      await call('setUnits', e.year, e.week, cells);
      e.status = neu; delete wochen[`${e.year}-${e.week}`];
      toast(neu === 'ok' ? t('Gespeichert: Termin hat stattgefunden', 'Сохранено: встреча состоялась') : neu === 'aus' ? t('Gespeichert: Termin ist ausgefallen', 'Сохранено: встреча сорвалась') : t('Angabe entfernt', 'Отметка убрана'));
      await naechsterAbgleichen([c.uid], {}); // ein ausgefallener Termin zählt nicht als letzter Service
      nachTermin();
      if (box && box.isConnected) vorschau();
    }

    async function speichern(ev) {
      ev.preventDefault();
      formLesen();
      const mit = T.liste.map((x, i) => i).filter(i => dabei(T.liste[i], i) && !festE(T.liste[i])); // 0.19: feste Termine bleiben, wie sie sind
      if (!mit.length) { closeModal(); return; }
      for (const i of mit) { // jeden Termin prüfen; bei einem Fehler dorthin umschalten
        const x = T.liste[i], p = lageVon(x.d);
        if (!p) { if (i !== T.akt) wechseln(i); return; }
        if (!erlaubtE(x, p.key)) { if (i !== T.akt) wechseln(i); err = box.querySelector('.err:not(.tm-belegt)'); err.textContent = vorbeiText(x); err.hidden = false; toast(vorbeiText(x)); return; }
        const b = basis(await tageVon(p.year, p.week), p.year, p.week, i);
        if (p.us.some(u => !wpLeer(b[p.day][u]))) { if (i !== T.akt) wechseln(i); toast(t('Diese Zeit ist schon belegt.', 'Это время уже занято.')); return; } // Hinweis „belegt“ steht dann im Fenster
      }
      // Termine, deren Tag sich ändert, merken (für Letzter/Nächster)
      const weg = {}, merk = (uid, key) => { if (uid) (weg[uid] = weg[uid] || new Set()).add(key); };
      const schreib = {}, setz = (y, w, z) => { const kk = `${y}-${w}`; (schreib[kk] = schreib[kk] || { y, w, m: new Map() }).m.set(`${z.day}-${z.u}`, z); };
      mit.forEach(i => { const e = T.liste[i].e; if (!e) return; merk(c.uid, e.key); for (let u = e.von; u <= e.bis; u++) setz(e.year, e.week, { day: e.day, u, kind: '', text: '', comment: '' }); });
      mit.forEach(i => { const x = T.liste[i], p = lageVon(x.d), komm = kommentarVon(x); const st = x.e && x.e.status && istVorbei({ key: p.key, bis: p.us[p.us.length - 1] }) ? x.e.status : ''; p.us.forEach(u => setz(p.year, p.week, { day: p.day, u, kind: 'termine', text: name, comment: komm, contact_uid: c.uid, optionen: x.d.optionen || '', status: st })); });
      // 0.19.1 (Wunsch Oleksii 28.12.): wechselt ein Termin den Monat, zieht die Zeile in der Umsatzplanung mit um – vorher fragen
      const schritte = Object.values(schreib).map(s => [s.y, s.w, [...s.m.values()]]);
      const sc0 = scrollStand();
      if (!(await umsatzWechselFragen(schritte))) { zeigen(sc0); return; } // Abbrechen: das Fenster kommt mit allen Entwürfen zurück
      await call('setUnitsMehr', schritte);
      if (k && k.letzter && mit.some(i => T.liste[i].letzter)) merk(c.uid, k.letzter); // „Letzter“ wird neu gesetzt
      // Grund gehört zum nächsten Service: vom frühesten kommenden Service-Termin übernehmen
      if (c.id && !c.fremd) {
        const sv = mit.map(i => T.liste[i]).filter(x => x.service && !x.letzter).map(x => ({ x, p: lageVon(x.d) }))
          .filter(({ p }) => !istVorbei({ key: p.key, bis: p.us[p.us.length - 1] })).sort((a, b) => (a.p.key < b.p.key ? -1 : a.p.key > b.p.key ? 1 : a.p.us[0] - b.p.us[0]));
        if (sv.length) await call('saveKundenInfo', { contact_id: c.id, grund: String(sv[0].x.d.notiz || '').trim() });
      }
      closeModal();
      const um = await umsatzAutoText(), umT = um ? ` · ${um}` : ''; // 0.19: Analyse / Beratung / Service → Zeile in der Umsatzplanung
      if (mit.length === 1) {
        const x = T.liste[mit[0]], p = lageVon(x.d), zeit = zeitVon(p);
        toast((x.e ? t(`Termin geändert: ${zeit} (KW ${p.week})`, `Встреча изменена: ${zeit} (неделя ${p.week})`) : t(`Termin eingetragen: ${zeit} (KW ${p.week})`, `Встреча записана: ${zeit} (неделя ${p.week})`)) + umT);
      } else toast(t(`${mit.length} Termine gespeichert`, `Сохранено встреч: ${mit.length}`) + umT);
      await naechsterAbgleichen([c.uid], weg);
      nachTermin();
    }

    function zeigen(sc) {
      const x = akt(), d = x.d;
      const dauern = DAUER.includes(+d.dauer) || +d.von === 0 || +d.von === 45 ? DAUER : DAUER.concat(+d.dauer).sort((a, b) => a - b);
      const vonOpts = `<option value="0" ${+d.von === 0 ? 'selected' : ''}>${esc(t('vor 09:00', 'до 09:00'))}</option>${Array.from({ length: 44 }, (_, i) => i + 1).map(u => `<option value="${u}" ${u === +d.von ? 'selected' : ''}>${uVon(u)}</option>`).join('')}<option value="45" ${+d.von === 45 ? 'selected' : ''}>${esc(t('nach 20:00', 'после 20:00'))}</option>`;
      const zurueck = x.letzter || (x.e && istVorbei(x.e)); // vergangene Tage erlaubt
      box = modal(`<header><div><b>${esc(titelVon(x))}</b>${tel ? `<div class="muted small">${esc(tel)}</div>` : ''}</div><button class="btn small" data-close>✕</button></header>
      <form class="body form tm-form" id="tmForm">
        ${c.fremd ? `<p class="muted small tm-vm">${esc(t(`Kunde von ${c.fremd.name} (VM). Der Termin kommt in deinen Wochenplan.`, `Клиент ${c.fremd.name} (VM). Встреча записывается в твой Wochenplan.`))}</p>` : ''}
        <div class="tm-tabs-box">${tabsHtml()}</div>
        <div class="tm-liste tm-alle" hidden></div>
        ${festE(x) ? `<p class="tm-sperre">${esc(t('Dieser Termin liegt mehr als 7 Tage zurück: er lässt sich nicht mehr ändern oder löschen – nur noch, ob er stattgefunden hat.', 'Эта встреча была больше 7 дней назад: её уже нельзя изменить или удалить, можно только отметить, состоялась ли она.'))}</p>` : ''}
        ${optHaken(optKeys({ kind: 'termine', optionen: d.optionen }), 'tm-opt-form')}
        <div class="tm-felder">
          <label>${L('Datum', 'Дата')}<input class="inp" type="date" name="datum" value="${esc(d.datum)}" ${zurueck ? `min="${grenze}"${x.letzter ? ` max="${heute}"` : ''}` : `min="${heute}"`} required></label>
          <label>${L('Beginn', 'Начало')}<select class="inp" name="von">${vonOpts}</select></label>
          <label>${L('Dauer', 'Длительность')}<select class="inp" name="dauer">${dauern.map(m => `<option value="${m}" ${m === +d.dauer ? 'selected' : ''}>${esc(dauerText(m))}</option>`).join('')}</select></label>
          <label class="tm-notiz">${x.service ? L('Grund (Service)', 'Причина (сервис)') : L('Notiz (optional)', 'Заметка (необязательно)')}<input class="inp" name="notiz" maxlength="200" value="${esc(d.notiz)}" placeholder="${esc(x.service ? t('z. B. Jahresgespräch', 'например: ежегодная встреча') : t('z. B. Baufi-Angebot', 'например: Baufi'))}"></label>
        </div>
        <div class="tm-ergebnis cm-status" hidden></div>
        <div class="tm-info"></div>
        <div class="err tm-belegt" hidden></div>
        <div class="tm-woche"><div class="tm-woche-kopf"><button type="button" class="btn small" data-kw="-1" aria-label="${esc(t('Vorige Woche', 'Предыдущая неделя'))}">‹</button><b class="tm-kw"></b><button type="button" class="btn small" data-kw="1" aria-label="${esc(t('Nächste Woche', 'Следующая неделя'))}">›</button><span class="muted small">${esc(TOUCH ? t('Tippe auf eine freie Stelle, um Tag und Uhrzeit zu wählen. Termin verschieben: Finger kurz halten und ziehen; Dauer: unten am Griff ziehen.', 'Нажми на свободное место, чтобы выбрать день и время. Перенести встречу: задержи палец и тяни; длительность: тяни за ручку внизу.') : t('Klick auf eine freie Stelle wählt Tag und Uhrzeit. Termin mit der Maus verschieben; unten am Griff die Dauer ändern.', 'Клик по свободному месту выбирает день и время. Встречу можно перетащить мышью; за ручку внизу меняется длительность.'))}</span></div><div class="tm-woche-grid"></div><div class="tm-kunde-hinweis" hidden></div></div>
        <div class="err" hidden></div>
      </form>
      <footer><button type="button" class="btn danger tm-akt-weg" data-akt-weg hidden>${PAPIERKORB} ${L('Termin löschen', 'Удалить встречу')}</button><button class="btn" data-close>${L('Abbrechen', 'Отмена')}</button><button class="btn primary" type="submit" form="tmForm"></button></footer>`, 'wide');
      box.classList.add('tm-box');
      form = box.querySelector('#tmForm'); err = box.querySelector('.err:not(.tm-belegt)'); btn = box.querySelector('button[type=submit]');
      if (festE(x)) form.querySelectorAll('input, select').forEach(el => { el.disabled = true; }); // 0.19: nur ansehen
      stand = null;
      binden();
      vorschau().then(() => { if (sc) [box, form, $('#modal')].forEach((el, i) => { if (el) el.scrollTop = sc[i] || 0; }); });
    }

    function binden() {
      form.addEventListener('change', e => { const cb = e.target.closest('input[data-opt]'); if (cb) cb.closest('label').classList.toggle('on', cb.checked); });
      const neuZeichnen = () => { vorschau(); };
      form.addEventListener('input', neuZeichnen);
      form.addEventListener('change', neuZeichnen);
      // Umschalten (Leiste oben, ✎ in der Liste, „+ Neuer Termin“), Änderung verwerfen, Löschen
      form.addEventListener('click', ev => {
        const tb = ev.target.closest('[data-tab]'); if (tb) { ev.preventDefault(); if (+tb.dataset.tab !== T.akt) wechseln(+tb.dataset.tab); return; }
        const ed = ev.target.closest('[data-edit]'); if (ed) { ev.preventDefault(); wechseln(+ed.dataset.edit); return; }
        if (ev.target.closest('[data-neu]')) { ev.preventDefault(); wechseln(NEU()); return; }
        if (ev.target.closest('[data-zurueck]')) { ev.preventDefault(); akt().d = Object.assign({}, akt().orig); zeigen(scrollStand()); return; }
        const wg = ev.target.closest('[data-weg]'); if (wg) { ev.preventDefault(); loeschen(+wg.dataset.weg); return; }
        const sb = ev.target.closest('[data-st]'); if (sb) { ev.preventDefault(); statusSetzen(+sb.dataset.sti, sb.dataset.st); return; }
        if (ev.target.closest('[data-allevg]')) { ev.preventDefault(); T.alleVg = !T.alleVg; vorschau(); }
      });
      { const wk = box.querySelector('[data-akt-weg]'); if (wk) wk.onclick = () => { if (akt().e) loeschen(T.akt); }; }
      box.querySelectorAll('[data-kw]').forEach(b => b.onclick = () => {
        const [y, mo, d] = form.datum.value.split('-').map(Number); if (!y) return;
        const z = new Date(y, mo - 1, d + 7 * +b.dataset.kw); let k2 = lokalKey(z);
        const x = akt();
        if (!x.letzter && !(x.e && istVorbei(x.e)) && k2 < heute) k2 = heute;
        if ((x.letzter || (x.e && istVorbei(x.e))) && k2 < grenze && !festE(x)) k2 = grenze; // 0.19: höchstens 7 Tage zurück
        if (x.letzter && k2 > heute) k2 = heute;
        form.datum.value = k2; neuZeichnen();
      });
      // Klick in die Wochen-Vorschau: Tag und Viertelstunde übernehmen; Klick auf einen anderen Termin dieses Kunden: zu ihm umschalten
      box.querySelector('.tm-woche-grid').addEventListener('click', e => {
        if (Date.now() - zugEnde < 450) return; // nach dem Ziehen nichts weiter
        const td = e.target.closest('td.cell'); if (!td || !stand) return;
        const blk = e.target.closest('.wpb');
        if (blk && (blk.classList.contains('wp-neu') || blk.classList.contains('wp-konflikt'))) return; // der gewählte Termin selbst: ziehen statt klicken
        if (blk && blk.classList.contains('wp-kunde')) { const i = stand.tabs[`${blk.dataset.d}-${blk.dataset.u}`]; if (i !== undefined) wechseln(i); return; }
        if (blk) { const a = +blk.dataset.u, b = a + +blk.dataset.n - 1; const tx = belegtText(stand.basis, +blk.dataset.d, Array.from({ length: b - a + 1 }, (_, i) => a + i)); toast(t(`Belegt: ${tx}`, `Занято: ${tx}`)); return; }
        const d = +td.dataset.d, k2 = tagKey(stand.year, stand.week, d);
        if (!erlaubtE(akt(), k2)) { toast(vorbeiText(akt())); return; }
        const u = wpEinheitY(td.closest('table'), d, e.clientY).u; // Blöcke reichen über mehrere Stunden: die Höhe zählt
        form.datum.value = k2; form.von.value = String(u); neuZeichnen();
      });
      // 0.15.4: den gewählten Termin in der Woche ziehen (Tag, Uhrzeit) und unten am Griff die Dauer ändern;
      // 0.16.3/0.16.4: auch die anderen Termine dieses Kunden – dann wird zu ihnen umgeschaltet, mit der neuen Zeit.
      // Maus: greifen und ziehen; iPad: Finger kurz halten, dann ziehen. Auf belegte Zeit oder vergangene Tage geht es nicht.
      const wg = box.querySelector('.tm-woche-grid');
      wg.addEventListener('contextmenu', e => { if (wpZug) e.preventDefault(); });
      wg.addEventListener('pointerdown', e => {
        if (wpZug || !stand || (e.pointerType === 'mouse' && e.button !== 0)) return;
        const g = wg.querySelector('table'); if (!g) return;
        let griffEl = e.target.closest('.wp-griff');
        if (griffEl) { const r = griffEl.getBoundingClientRect(), tol = TOUCH ? 7 : 4; if (e.clientY < r.top - tol || e.clientY > r.bottom + tol || e.clientX < r.left - 12 || e.clientX > r.right + 12) griffEl = null; }
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const blk = griffEl ? griffEl.closest('.wpb') : el && el.closest ? el.closest('.wpb') : null;
        if (!blk || !g.contains(blk)) return;
        const j = blk.classList.contains('wp-kunde') ? stand.tabs[`${blk.dataset.d}-${blk.dataset.u}`] : undefined;
        if (j === undefined && !(blk.classList.contains('wp-neu') || blk.classList.contains('wp-konflikt'))) return;
        formLesen();
        const s0 = stand, xj = j === undefined ? akt() : T.liste[j], pj = j === undefined ? { day: s0.day, us: s0.us } : lageVon(xj.d);
        if (!pj) return;
        if (festE(xj)) return; // 0.19: fester Termin lässt sich nicht ziehen
        const tag0 = pj.day, a0 = pj.us[0], b0 = pj.us[pj.us.length - 1];
        const nS = a0 === 0 || a0 === 45 ? Math.max(1, (j === undefined ? +form.dauer.value : 60) / 15) : b0 - a0 + 1; // Länge in Viertelstunden (09:00–20:00)
        const bFrei = j === undefined ? s0.basis : basis(wochen[`${s0.year}-${s0.week}`], s0.year, s0.week, j);
        const frei = (d, u) => wpLeer(bFrei[d][u]);
        const p0 = wpEinheitY(g, tag0, e.clientY); if (!p0) return;
        const off = a0 === 0 || a0 === 45 ? 0 : Math.max(0, Math.min(b0 - a0, p0.u - a0));
        const z = { art: griffEl ? 'dehnen' : 'ziehen', x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, id: e.pointerId, maus: e.pointerType === 'mouse',
          aktiv: false, scharf: false, ziel: null, sperre: '', timer: 0, box: null };
        const suchen = () => {
          const g2 = wg.querySelector('table'); if (!g2) return;
          if (z.art === 'dehnen') {
            const q = wpEinheitY(g2, tag0, z.y); const nb = Math.max(a0, Math.min(44, q.u === 45 ? 44 : q.u));
            z.ziel = { d: tag0, a: a0, b: nb };
          } else {
            const el2 = document.elementFromPoint(z.x, z.y), td = el2 && el2.closest ? el2.closest('td.cell') : null;
            if (!td || !g2.contains(td)) { z.ziel = null; z.box.hidden = true; return; }
            const d = +td.dataset.d, q = wpEinheitY(g2, d, z.y);
            const a = q.u === 0 || q.u === 45 ? q.u : Math.max(1, Math.min(45 - nS, q.u - off));
            z.ziel = { d, a, b: a === 0 || a === 45 ? a : a + nS - 1 };
          }
          const q = z.ziel, key = tagKey(s0.year, s0.week, q.d), bel = [];
          for (let u = q.a; u <= q.b; u++) if (!frei(q.d, u)) bel.push(u);
          const tx = bel.length ? belegtText(bFrei, q.d, bel) : '';
          z.sperre = !erlaubtE(xj, key) ? vorbeiText(xj) : bel.length ? t(`Belegt: ${tx}`, `Занято: ${tx}`) : '';
          const rc = wpRahmen(g2, q.d, q.a, q.b);
          Object.assign(z.box.style, { left: rc.left + 'px', top: rc.top + 'px', width: rc.width + 'px', height: rc.height + 'px' });
          z.box.hidden = false; z.box.classList.toggle('konflikt', !!z.sperre);
          z.box.querySelector('span').textContent = z.art === 'dehnen' ? `${uSpanne(q.a, q.b)} · ${dauerText((q.b - q.a + 1) * 15)}` : `${WT()[q.d]} ${uSpanne(q.a, q.b)}`;
        };
        const starten = () => {
          z.aktiv = true; clearTimeout(z.timer); clearTimeout(pressTimer); tip.hidden = true; tip.classList.remove('in');
          document.body.classList.add('wp-zieht'); blk.classList.remove('wp-greif');
          if (j !== undefined) blk.classList.add('wp-quelle'); else g.querySelectorAll('.wpb.wp-neu, .wpb.wp-konflikt').forEach(x => x.classList.add('wp-quelle'));
          z.box = document.createElement('div'); z.box.className = 'wp-vorschau'; z.box.innerHTML = '<span></span>'; document.body.appendChild(z.box);
          suchen();
        };
        z.bewegen = ev => {
          if (ev.pointerId !== z.id) return;
          z.x = ev.clientX; z.y = ev.clientY;
          if (!z.aktiv) {
            const weit = Math.hypot(z.x - z.x0, z.y - z.y0);
            if (z.maus || z.scharf) { if (weit < (z.art === 'dehnen' ? 2 : 4)) return; starten(); }
            else { if (weit > 10) z.ende(null, false); return; } // Finger bewegt sich gleich: Scrollen
          }
          ev.preventDefault();
          suchen();
        };
        z.ende = (ev, fallen) => {
          if (ev && ev.pointerId !== undefined && ev.pointerId !== z.id) return;
          clearTimeout(z.timer);
          if (wpZug === z) wpZug = null;
          blk.classList.remove('wp-greif');
          if (!z.aktiv) return;
          zugEnde = Date.now();
          if (z.box) z.box.remove();
          document.body.classList.remove('wp-zieht');
          wg.querySelectorAll('.wp-quelle').forEach(x => x.classList.remove('wp-quelle'));
          if (!fallen || !z.ziel) return;
          if (z.sperre) { toast(z.sperre); return; }
          const q = z.ziel;
          if (j !== undefined) { // anderer Termin dieses Kunden: neue Zeit in seinen Entwurf, dann zu ihm umschalten
            if (z.art === 'dehnen' ? q.b === b0 : q.d === tag0 && q.a === a0) return;
            xj.d = Object.assign({}, xj.d, z.art === 'dehnen' ? { dauer: (q.b - q.a + 1) * 15 }
              : { datum: tagKey(s0.year, s0.week, q.d), von: q.a, dauer: q.a === 0 || q.a === 45 ? xj.d.dauer : (a0 === 0 || a0 === 45 ? nS * 15 : xj.d.dauer) });
            T.akt = j; zeigen(scrollStand());
            return;
          }
          if (z.art === 'dehnen') { if (q.b === b0) return; dauerSetzen((q.b - q.a + 1) * 15); }
          else {
            if (q.d === s0.day && q.a === a0) return;
            form.datum.value = tagKey(s0.year, s0.week, q.d); form.von.value = String(q.a);
            if (q.a !== 0 && q.a !== 45 && (a0 === 0 || a0 === 45)) dauerSetzen(nS * 15);
          }
          neuZeichnen();
        };
        wpZug = z;
        if (griffEl) { e.preventDefault(); z.scharf = true; } // Griff: gleich ziehen (auch mit dem Finger)
        else if (!z.maus) z.timer = setTimeout(() => { if (wpZug === z && !z.aktiv) { z.scharf = true; blk.classList.add('wp-greif'); } }, 380);
      });
      form.onsubmit = speichern;
    }

    zeigen();
  }
  /** Nach einer Termin-Änderung die offene Ansicht auffrischen */
  function nachTermin() { if (state.view === 'kunden') viewKunden(); else if (state.view === 'woche') viewWoche(); else if (state.view === 'ffg') viewFfg(); else if (state.view === 'umsatz') { uSprung = null; viewUmsatz(); } else if (state.view === 'kontakte' && state.f.chips.has('heissohne')) terminMapLaden().then(() => viewKontakte()); else terminDeko(); }

  // ---------- BIS: Datum und Ort (0.14) ----------
  // Leeres Feld antippen → Fenster mit Datum und Online / Marburg / BBZ (mehrere möglich).
  // Angekreuztes Feld: ohne Angaben sofort aus; mit Angaben erst nachfragen (Löschen / Ändern / Abbrechen).
  function bisZeigen(c, td) {
    if (!td || !td.isConnected) return;
    const n = document.createElement('tbody'); n.innerHTML = `<tr>${bisTd(c)}</tr>`;
    td.replaceWith(n.querySelector('td'));
  }
  async function bisSpeichern(c, td, werte) {
    Object.assign(c, await call('saveContact', Object.assign({ id: c.id }, werte)));
    const neu = $(`#ct tr[data-id="${c.id}"] td.bis-td`) || td;
    bisZeigen(c, neu); refreshNav(); updateChipCounts();
  }
  function bisKlick(c, td) {
    if (ansicht && !ansicht.edit) { toast(t(ERR.nur_lesen[0], ERR.nur_lesen[1])); return; }
    if (!c.bis) { openBisMenu(c, td, false); return; }
    if (!bisHatDaten(c)) { markeWegFragen(c.name, 'BIS').then(ok => { if (ok) bisSpeichern(c, td, { bis: 0 }); }); return; } // 0.19: immer nachfragen
    openBisMenu(c, td, true);
  }
  function openBisMenu(c, td, frage) {
    closeCellMenu();
    td.classList.add('sel');
    const menu = document.createElement('div'); menu.className = 'cellmenu bismenu'; menu.id = 'cellmenu';
    const heute = new Date().toISOString().slice(0, 10);
    let orte = new Set(bisOrte(c));
    const formular = () => `<div class="cm-head">BIS · ${esc(c.name || t('ohne Namen', 'без имени'))}</div>
      <label class="cm-lbl" for="bisDatum">${L('Datum', 'Дата')}</label>
      <input type="date" class="inp" id="bisDatum" value="${esc(c.bis_datum || heute)}">
      <div class="cm-lbl">${L('Wo? (mehrere möglich)', 'Где? (можно несколько)')}</div>
      <div class="bis-orte">${BIS_ORTE.map(o => `<button class="cm-opt ${orte.has(o.key) ? 'on' : ''}" data-ort="${o.key}" aria-pressed="${orte.has(o.key)}">${esc(o.label)}</button>`).join('')}</div>
      <div class="cm-foot"><button class="btn small" data-bis="abbr">${L('Abbrechen', 'Отмена')}</button><button class="btn small primary" data-bis="ok">${L('Speichern', 'Сохранить')}</button></div>`;
    const nachfrage = () => `<div class="cm-head">BIS · ${esc(c.name || '')}</div>
      <p class="bis-frage">${esc(t('Die BIS-Markierung mit Datum und Ort löschen. Sicher?', 'Удаляем отметку BIS вместе с датой и местом. Уверены?'))}</p>
      <p class="muted small">${esc(bisText(c))}</p>
      <div class="cm-foot"><button class="btn small" data-bis="abbr">${L('Abbrechen', 'Отмена')}</button><span style="display:flex;gap:6px"><button class="btn small" data-bis="aendern">${L('Ändern', 'Изменить')}</button><button class="btn small danger" data-bis="weg">${L('Löschen', 'Удалить')}</button></span></div>`;
    menu.innerHTML = frage ? nachfrage() : formular();
    document.body.appendChild(menu);
    const platz = () => {
      const rc = td.getBoundingClientRect(); const mw = menu.offsetWidth, mh = menu.offsetHeight;
      let x = rc.right + 6, y = rc.top;
      if (x + mw > innerWidth - 8) x = rc.left - mw - 6;
      if (x < 8) x = Math.max(8, Math.min(rc.left, innerWidth - mw - 8));
      if (y + mh > innerHeight - 8) y = Math.max(8, innerHeight - mh - 8);
      menu.style.left = x + 'px'; menu.style.top = y + 'px';
    };
    platz();
    menu.addEventListener('click', async ev => {
      const o = ev.target.closest('[data-ort]');
      if (o) { const k = o.dataset.ort; orte.has(k) ? orte.delete(k) : orte.add(k); o.classList.toggle('on', orte.has(k)); o.setAttribute('aria-pressed', orte.has(k)); return; }
      const b = ev.target.closest('[data-bis]'); if (!b) return;
      const a = b.dataset.bis;
      if (a === 'abbr') { closeCellMenu(); return; }
      if (a === 'aendern') { menu.innerHTML = formular(); platz(); return; }
      if (a === 'weg') { closeCellMenu(); await bisSpeichern(c, td, { bis: 0, bis_datum: '', bis_ort: '' }); return; }
      if (a === 'ok') {
        const d = menu.querySelector('#bisDatum').value || '';
        closeCellMenu();
        await bisSpeichern(c, td, { bis: 1, bis_datum: d, bis_ort: BIS_ORTE.map(x => x.key).filter(k => orte.has(k)).join(',') });
      }
    });
    menu.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'bisDatum') { ev.preventDefault(); menu.querySelector('[data-bis="ok"]').click(); } });
  }

  // ---------- Alter: Geburtsdatum oder ungefähres Alter (0.21, Wunsch Oleksii 29.12.2026) ----------
  /** Zahl mit dem passenden russischen Wort: 1 год, 2 года, 5 лет */
  const ruWort = (n, eins, zwei, fuenf) => { const a = n % 100, b = n % 10; return a > 10 && a < 20 ? fuenf : b === 1 ? eins : b > 1 && b < 5 ? zwei : fuenf; };
  const jahreText = n => `${n} ${t(n === 1 ? 'Jahr' : 'Jahre', ruWort(n, 'год', 'года', 'лет'))}`;
  function openAlterMenu(c, td) {
    if (ansicht && !ansicht.edit) { toast(t(ERR.nur_lesen[0], ERR.nur_lesen[1])); return; }
    closeCellMenu();
    const menu = document.createElement('div'); menu.className = 'cellmenu altermenu'; menu.id = 'cellmenu';
    menu.innerHTML = `<div class="cm-head">${esc(t('Alter', 'Возраст'))} · ${esc(c.name || t('ohne Namen', 'без имени'))}</div>
      <label class="cm-lbl" for="gebDatum">${L('Genaues Geburtsdatum', 'Точная дата рождения')}</label>
      <div class="al-zeile"><input class="inp" id="gebDatum" inputmode="numeric" autocomplete="off" maxlength="10" placeholder="${esc(t('TT.MM.JJJJ', 'ДД.ММ.ГГГГ'))}" value="${esc(fmtDatum(c.geburtsdatum))}"><span id="gebErg"></span></div>
      <div class="al-oder"><span>${L('oder', 'или')}</span></div>
      <label class="cm-lbl" for="alterCa">${L('Nur das Alter, ungefähr', 'Только возраст, примерно')}</label>
      <div class="al-zeile"><input class="inp" id="alterCa" inputmode="numeric" autocomplete="off" maxlength="3" value="${esc(c.geburtsdatum || c.alter_ == null ? '' : c.alter_)}"><span>${esc(t('Jahre', 'лет'))}</span></div>
      <p class="al-err" id="alterErr" hidden></p>
      <div class="cm-foot"><button class="btn small" data-al="abbr">${L('Abbrechen', 'Отмена')}</button><button class="btn small primary" data-al="ok">${L('Speichern', 'Сохранить')}</button></div>`;
    document.body.appendChild(menu);
    const rc = td.getBoundingClientRect(), mw = menu.offsetWidth, mh = menu.offsetHeight;
    let x = rc.right + 6, y = rc.top;
    if (x + mw > innerWidth - 8) x = Math.max(8, rc.left - mw - 6);
    if (y + mh > innerHeight - 8) y = Math.max(8, innerHeight - mh - 8);
    menu.style.left = x + 'px'; menu.style.top = y + 'px';
    const dat = menu.querySelector('#gebDatum'), ca = menu.querySelector('#alterCa'), erg = menu.querySelector('#gebErg'), err = menu.querySelector('#alterErr');
    const fehler = txt => { err.textContent = txt; err.hidden = !txt; };
    const zeigen = () => {
      const iso = /\d{4}$/.test(dat.value.trim()) || /^\d{4}-/.test(dat.value.trim()) || document.activeElement !== dat ? window.Core.geburtsdatumLesen(dat.value) : '';
      erg.textContent = iso ? jahreText(window.Core.alterAus(iso)) : '';
    };
    /** Eingabe lesen: { gleich } · { fehler } · { werte } (was gespeichert wird) */
    const lesen = () => {
      const d = dat.value.trim(), a = ca.value.trim();
      if (d) {
        const iso = window.Core.geburtsdatumLesen(d);
        if (!iso) return { fehler: t('Dieses Datum gibt es nicht. Bitte so eingeben: 15.03.1985', 'Такой даты нет. Введи так: 15.03.1985') };
        return iso === c.geburtsdatum ? { gleich: true } : { werte: { geburtsdatum: iso } };
      }
      if (a && !(/^\d{1,3}$/.test(a) && +a <= 120)) return { fehler: t('Bitte das Alter als Zahl eingeben, höchstens 120.', 'Введи возраст цифрой, не больше 120.') };
      const n = a ? +a : null;
      return !c.geburtsdatum && n === (c.alter_ == null ? null : c.alter_) ? { gleich: true } : { werte: { geburtsdatum: '', alter_: n } };
    };
    const speichern = async werte => {
      Object.assign(c, await call('saveContact', Object.assign({ id: c.id }, werte)));
      const z = $(`#ct tr[data-id="${c.id}"] td.alter-td`);
      if (z) { const n = document.createElement('tbody'); n.innerHTML = `<tr>${alterTd(c)}</tr>`; z.replaceWith(n.querySelector('td')); }
      refreshNav();
    };
    /** ein gespeichertes Geburtsdatum verschwindet nie ohne Nachfrage (wie bei allen Markierungen seit 0.19) */
    const nimmtDatumWeg = w => !!c.geburtsdatum && w.geburtsdatum === '';
    const fertig = async () => {
      const r = lesen();
      if (r.fehler) { fehler(r.fehler); return; }
      closeCellMenu();
      if (r.werte && nimmtDatumWeg(r.werte)) {
        const alt = fmtDatum(c.geburtsdatum), n = r.werte.alter_;
        if (!(await bestaetigen(t('Geburtsdatum entfernen?', 'Удалить дату рождения?'),
          t(`${c.name || 'ohne Namen'}: Das Geburtsdatum ${alt} wird entfernt.${n == null ? '' : ` Es bleibt nur das ungefähre Alter: ${jahreText(n)}.`}`,
            `${c.name || 'без имени'}: дата рождения ${alt} будет удалена.${n == null ? '' : ` Останется только примерный возраст: ${jahreText(n)}.`}`), t('Entfernen', 'Удалить'), true))) return;
      }
      if (r.werte) await speichern(r.werte);
      const b = $(`#ct tr[data-id="${c.id}"] [data-alter]`); if (b && !TOUCH) b.focus({ preventScroll: true });
    };
    // Tippen neben das Fenster: ein gültiger neuer Wert wird gespeichert; ein gespeichertes Geburtsdatum bleibt dabei immer stehen
    cellMenuCommit = async () => {
      const r = lesen();
      if (r.fehler) toast(t('Alter nicht gespeichert: ', 'Возраст не сохранён: ') + r.fehler);
      else if (r.werte && !nimmtDatumWeg(r.werte)) await speichern(r.werte);
    };
    dat.addEventListener('input', ev => {
      // Punkte setzen sich beim Tippen von selbst: 15031985 → 15.03.1985
      let v = dat.value.replace(/[,/ ]/g, '.').replace(/\.{2,}/g, '.');
      if (!/^delete/.test(ev.inputType || '') && dat.selectionStart === dat.value.length) {
        if (/^\d{5,8}$/.test(v)) v = `${v.slice(0, 2)}.${v.slice(2, 4)}.${v.slice(4)}`;
        else if (/^\d{2}$/.test(v) || /^\d{1,2}\.\d{2}$/.test(v)) v += '.';
      }
      if (v !== dat.value) dat.value = v;
      if (v) ca.value = '';
      fehler(''); zeigen();
    });
    dat.addEventListener('blur', () => { const iso = window.Core.geburtsdatumLesen(dat.value); if (iso) dat.value = fmtDatum(iso); zeigen(); });
    ca.addEventListener('input', () => { const v = ca.value.replace(/\D/g, ''); if (v !== ca.value) ca.value = v; if (v) { dat.value = ''; zeigen(); } fehler(''); });
    menu.addEventListener('click', ev => {
      const b = ev.target.closest('[data-al]'); if (!b) return;
      if (b.dataset.al === 'ok') fertig(); else closeCellMenu();
    });
    menu.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); fertig(); } });
    zeigen();
    if (!TOUCH) { const f = !c.geburtsdatum && c.alter_ != null ? ca : dat; f.focus(); f.select(); }
  }

  // ---------- Nachrichten zu Kunden (0.14) ----------
  // Ein Faden je Kunde: der Partner selbst und seine Betreuer darüber schreiben hinein. Nur mit Anmeldung (online).
  const chatAn = () => !!(cloud && api && api.mode === 'web' && window.PPCloud);
  const chat = { owner: null, map: {}, zeit: 0, laedt: null, ungelesen: [] };
  const chatOwner = () => (ansicht ? ansicht.id : cloud && cloud.partner ? cloud.partner.id : null);
  // ---------- Kunden meiner VM (0.15) ----------
  // Ein Partner mit Stufe VM kreuzt „Kunde“ an → sein direkter Betreuer sieht diesen Kunden im eigenen Kontakt-Potenzial
  // und Kundenbestand (leicht eingefärbt, nur ansehen; Nachrichten schreiben geht) und in seiner Auswertung.
  // Wer darüber steht und die Daten dieses Betreuers öffnet, sieht sie dort genauso (Wunsch Oleksii 15.12.);
  // in den eigenen Daten nur die Kunden der eigenen direkten VM.
  const vm = { ids: [], namen: {}, kontakte: [], kunden: [], zeit: 0, laedt: null, sig: '', zeigen: true, chat: {}, bezug: null };
  const vmBezug = () => (ansicht ? ansicht.id : cloud && cloud.partner ? cloud.partner.id : null);
  const vmAn = () => chatAn() && !!vmBezug();
  // 0.15.2 (Wunsch Oleksii 15.12.): Kunden der VM sind Kunden des direkten Betreuers – immer zeigen, kein Filter mehr
  const vmZeilen = () => (vmAn() && vm.bezug === vmBezug() ? vm.kontakte : []);
  const vmKundenZeilen = () => (vmAn() && vm.bezug === vmBezug() ? vm.kunden : []);
  const vmWessen = () => (ansicht ? t(`Kunden der VM von ${ansicht.name}`, `Клиенты VM партнёра ${ansicht.name}`) : t('Kunden meiner VM', 'Клиенты моих VM'));
  const kuerzel = n => String(n || '').split(/\s+/).filter(Boolean).map(x => x[0]).join('').slice(0, 2).toUpperCase() || 'VM';
  /** Nachrichten-Eintrag (Übersicht) zu einer Zeile: eigene Kunden oder Kunde eines VM */
  const chatEintrag = c => (c && c.fremd ? ((vm.chat[c.fremd.id] || {}).map || {})[c.uid] : chat.owner === chatOwner() ? chat.map[c.uid] : null);
  async function vmLaden(force) {
    if (!vmAn()) return;
    const bezug = vmBezug();
    if (vm.bezug !== bezug) { Object.assign(vm, { bezug, ids: [], namen: {}, kontakte: [], kunden: [], zeit: 0, sig: '', chat: {} }); force = true; }
    if (!force && Date.now() - vm.zeit < 20000) return;
    if (vm.laedt) return vm.laedt;
    vm.laedt = (async () => {
      try {
        const list = await api.call('partners');
        if (vmBezug() !== bezug) return;
        const meine = (list || []).filter(p => p.betreuer_id === bezug && p.stufe === 'VM' && p.status !== 'deaktiviert');
        vm.namen = Object.fromEntries(meine.map(p => [p.id, pname(p)]));
        const res = meine.length ? await api.call('vmKunden', meine.map(p => p.id)) : [];
        const kontakte = [], kunden = [];
        for (const r of res) {
          if (!r.kontakte) continue;
          const f = { id: r.id, name: vm.namen[r.id] || 'VM' };
          const uidVon = Object.fromEntries(r.kontakte.map(c => [c.id, c.uid]));
          for (const c of r.kontakte) kontakte.push(Object.assign({}, c, { fremd: f, fid: `${r.id}:${c.uid}` }));
          for (const k of r.kunden) kunden.push(Object.assign({}, k, { fremd: f, uid: uidVon[k.id], fid: `${r.id}:${uidVon[k.id] || k.id}`, vm_name: k.vm_name || f.name }));
        }
        // Nachrichten-Übersicht je VM (für Dreieck, Zahl und Vorschau am Namen)
        await Promise.all(meine.map(async p => { try { vm.chat[p.id] = { map: Object.fromEntries(((await api.call('nachrichtenUebersicht', p.id)) || []).map(x => [x.kontakt_uid, x])) }; } catch (e) { /* offline */ } }));
        if (vmBezug() !== bezug) return;
        const sig = JSON.stringify([kontakte, kunden, vm.chat]);
        vm.ids = meine.map(p => p.id); vm.kontakte = kontakte; vm.kunden = kunden; vm.zeit = Date.now();
        renderGeb();
        if (sig !== vm.sig) {
          vm.sig = sig;
          if (['kontakte', 'kunden', 'auswertung'].includes(state.view) && !editing()) render();
        }
      } catch (e) { /* offline: ohne Kunden der VM weiter */ }
      finally { vm.laedt = null; }
    })();
    return vm.laedt;
  }
  const fmtKurz = iso => (iso ? new Date(iso).toLocaleString(lang === 'ru' ? 'ru-RU' : 'de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  const chatTip = f => [t(`Nachrichten (${f.anzahl}) – neueste zuerst:`, `Сообщения (${f.anzahl}) — новые сверху:`),
    ...(f.verlauf || []).map(v => `${fmtKurz(v.zeit)} · ${v.eigen ? t('ich', 'я') : v.autor}: ${v.text}`),
    f.anzahl > (f.verlauf || []).length ? '…' : ''].filter(Boolean).join('\n');
  /** Datum kurz und lesbar: heute 17:42 · gestern 09:10 · 03.12. 14:05 */
  const fmtChat = iso => {
    if (!iso) return '';
    const d = new Date(iso), jetzt = new Date(), uhr = d.toLocaleTimeString(lang === 'ru' ? 'ru-RU' : 'de-DE', { hour: '2-digit', minute: '2-digit' });
    const tag = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), diff = Math.round((tag(jetzt) - tag(d)) / 864e5);
    if (diff === 0) return `${t('heute', 'сегодня')} ${uhr}`;
    if (diff === 1) return `${t('gestern', 'вчера')} ${uhr}`;
    return `${d.toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'de-DE', { day: '2-digit', month: '2-digit', year: d.getFullYear() === jetzt.getFullYear() ? undefined : '2-digit' })} ${uhr}`;
  };
  /** Zustand eines Fadens aus meiner Sicht: neu (ungelesen für mich) · offen (meine Nachricht noch nicht gelesen) · ok (alles gelesen) */
  // Ältere Server ohne Lesestatus (vor 0003) liefern kein „offen“ → Zustand unbekannt, Darstellung wie bisher
  const chatStatus = f => (!f ? '' : f.ungelesen > 0 ? 'neu' : f.offen == null ? 'da' : f.offen > 0 ? 'offen' : 'ok');
  const chatStatusHtml = f => {
    const st = chatStatus(f);
    if (st === 'neu') return `<span class="ct-st neu">${esc(t(`${f.ungelesen} neu`, `${f.ungelesen} новых`))}</span>`;
    if (st === 'offen') return `<span class="ct-st offen">${esc(t('noch nicht gelesen', 'ещё не прочитано'))}</span>`;
    if (st === 'ok') return `<span class="ct-st ok">✓ ${esc(t('alles gelesen', 'всё прочитано'))}</span>`;
    return '';
  };
  const eigenStatus = g => (g ? `<span class="m-st ok">✓ ${esc(t('gelesen', 'прочитано'))}</span>` : `<span class="m-st offen">${esc(t('nicht gelesen', 'не прочитано'))}</span>`);
  /** Chat-Vorschau beim Überfahren: Kopf mit Kunde und Zustand, je Nachricht Autor · Zeit und Text; neu = rot, eigene = blau */
  tipHtml = el => {
    if (!el.classList || !el.classList.contains('hat-chat') || !chatAn()) return null;
    const tr = el.closest('tr[data-id]'), c = tr && state.contacts.find(x => x.id === +tr.dataset.id), f = c && chat.map[c.uid];
    if (!f) return null;
    const verlauf = f.verlauf || [];
    let neu = f.ungelesen || 0;
    const msgs = verlauf.map(v => {
      const istNeu = !v.eigen && neu > 0; if (istNeu) neu--;
      return `<div class="ct-msg${v.eigen ? ' eigen' : ''}${istNeu ? ' neu' : ''}"><div class="ct-kopf"><b>${esc(v.eigen ? t('Ich', 'Я') : v.autor)}</b>${istNeu ? `<span class="ct-neu">${esc(t('neu', 'новое'))}</span>` : ''}${v.eigen && v.gelesen != null ? eigenStatus(v.gelesen) : ''}<time>${esc(fmtChat(v.zeit))}</time></div><div class="ct-text">${esc(v.text)}</div></div>`;
    }).join('');
    const mehr = f.anzahl - verlauf.length;
    return `<div class="ct-head">${CHAT_SVG}<span class="ct-titel">${esc(c.name || '—')}</span>${chatStatusHtml(f)}</div>
      <div class="ct-liste">${msgs}</div>
      <div class="ct-fuss">${esc(t(`${f.anzahl} ${f.anzahl === 1 ? 'Nachricht' : 'Nachrichten'}`, `Сообщений: ${f.anzahl}`))}${mehr > 0 ? esc(t(` (${verlauf.length} neueste gezeigt)`, ` (показаны ${verlauf.length} последних)`)) : ''} · ${esc(t('Klick öffnet den Chat', 'Клик открывает чат'))}</div>`;
  };
  /** Rotes Dreieck, Zähler und Vorschau an den Namen setzen (ohne die Tabelle neu zu zeichnen) */
  function chatDeko(zeilen) {
    if (!chatAn() || !CHAT_VIEWS.includes(state.view)) return;
    (zeilen || document.querySelectorAll(DEKO_ZEILEN)).forEach(tr => {
      const c = zeileKontakt(tr), td = tr.querySelector('td.name-td'); if (!c || !td) return;
      if (!c.fremd && chat.owner !== chatOwner()) return;
      const f = chatEintrag(c), st = chatStatus(f);
      // 0.20: nur schreiben, was sich geändert hat (bei langen Listen läuft das bei jedem Nachzeichnen)
      const merk = f ? `${st}|${f.ungelesen || 0}|${f.anzahl || 0}|${f.letzte || ''}|${f.offen == null ? '' : f.offen}` : '';
      if ((td.dataset.cst || '') === merk) return;
      td.dataset.cst = merk;
      td.classList.toggle('hat-chat', !!f);
      td.classList.toggle('chat-neu', st === 'neu'); td.classList.toggle('chat-offen', st === 'offen'); td.classList.toggle('chat-ok', st === 'ok');
      if (f) { td.dataset.tip = chatTip(f); td.dataset.note = '1'; } else { delete td.dataset.tip; delete td.dataset.note; }
      const b = td.querySelector('.chat-btn');
      if (b) b.innerHTML = st === 'neu' ? `<span class="chat-n">${f.ungelesen}</span>` : st === 'offen' ? CHAT_WAIT_SVG : st === 'ok' ? CHAT_OK_SVG : CHAT_SVG;
    });
  }
  async function chatLaden(force) {
    if (!chatAn()) return;
    const owner = chatOwner(); if (!owner) return;
    if (!force && chat.owner === owner && Date.now() - chat.zeit < 20000) return;
    if (chat.laedt) return chat.laedt;
    chat.laedt = (async () => {
      try {
        const rows = await api.call('nachrichtenUebersicht', owner);
        if (chatOwner() !== owner) return;
        chat.owner = owner; chat.zeit = Date.now();
        chat.map = Object.fromEntries((rows || []).map(r => [r.kontakt_uid, r]));
        if (state.view === 'kontakte' && state.f.sort === 'chat') viewKontakte(); else if (state.view === 'kunden' && state.kb.sort === 'chat') viewKunden(); else if (state.view === 'ffg' && state.ffgS.sort === 'chat') viewFfg(); else chatDeko();
      } catch (e) { /* offline: ohne Nachrichten weiter */ }
      finally { chat.laedt = null; }
    })();
    return chat.laedt;
  }
  async function openChat(c) {
    if (!chatAn()) return;
    const owner = c && c.fremd ? c.fremd.id : chatOwner(); if (!owner || !c || !c.uid) return;
    const fuer = c.fremd ? c.fremd.name : ansicht ? ansicht.name : '';
    const mp = () => (c.fremd ? (vm.chat[owner] = vm.chat[owner] || { map: {} }).map : chat.map); // Übersicht (kann zwischendurch neu geladen werden)
    const box = modal(`<header><div><b>${L('Nachrichten', 'Сообщения')} · ${esc(c.name || t('ohne Namen', 'без имени'))}</b>${fuer ? `<div class="muted small">${esc(t('Kunde von ', 'Клиент: '))}${esc(fuer)}</div>` : ''}</div><button class="btn small" data-close>✕</button></header>
      <div class="body chat">
        <form class="chat-neu-form" id="chatForm">
          <textarea class="inp" name="text" rows="3" maxlength="2000" placeholder="${esc(t('Nachricht schreiben …', 'Написать сообщение …'))}"></textarea>
          <div class="toolbar" style="justify-content:flex-end"><button class="btn primary" type="submit">${L('Senden', 'Отправить')}</button></div>
        </form>
        <div class="err" hidden></div>
        <div class="chat-liste"><div class="muted">…</div></div>
      </div>`, 'mid');
    const liste = box.querySelector('.chat-liste'), err = box.querySelector('.err'), form = box.querySelector('#chatForm');
    let nachr = [];
    const zeichnen = () => {
      liste.innerHTML = nachr.length ? nachr.map(n => `<div class="msg${n.eigen ? ' eigen' : ''}"><div class="msg-kopf"><b>${esc(n.eigen ? t('Ich', 'Я') : n.autor)}</b><span>${esc(fmtDT(n.zeit))}${n.eigen && n.gelesen != null ? ' · ' + eigenStatus(n.gelesen) : ''}</span></div><div class="msg-text">${esc(n.inhalt != null ? n.inhalt : n.text)}</div></div>`).join('')
        : `<div class="muted">${esc(t('Noch keine Nachrichten. Schreib die erste – sie sehen du, dein Partner und seine Betreuer.', 'Сообщений пока нет. Напиши первое — его увидят ты, партнёр и его Betreuer.'))}</div>`;
    };
    try {
      nachr = await api.call('nachrichtenLesen', owner, c.uid, true);
      zeichnen();
      const f = mp()[c.uid];
      if (f) {
        const mitStatus = nachr.some(n => n.gelesen != null);
        f.ungelesen = 0; if (mitStatus) f.offen = nachr.filter(n => n.eigen && !n.gelesen).length;
        f.verlauf = nachr.slice(0, 5).map(n => ({ zeit: n.zeit, autor: n.autor, text: n.inhalt != null ? n.inhalt : n.text, eigen: n.eigen, gelesen: n.gelesen }));
        chatDeko();
      }
      ungelesenLaden();
    } catch (e) { liste.innerHTML = `<div class="muted">${esc(errText(e))}</div>`; }
    form.onsubmit = async ev => {
      ev.preventDefault();
      const ta = form.text, btn = form.querySelector('button[type=submit]'), txt = ta.value.trim();
      err.hidden = true; if (!txt) { ta.focus(); return; }
      busy(btn, true);
      try {
        const n = await api.call('nachrichtSchreiben', owner, c.uid, txt);
        // Lesestatus nur zeigen, wenn der Server ihn kennt (0003). Ohne Empfänger (eigene Kunden, kein Betreuer darüber)
        // ist eine Nachricht eine Notiz und gilt als gelesen. Danach den Stand vom Server holen.
        const ohneEmpf = !!(cloud.partner && owner === cloud.partner.id && !cloud.partner.betreuer_id);
        const vorher = mp()[c.uid], mitStatus = nachr.some(x => x.gelesen != null) || !!(vorher && vorher.offen != null);
        if (mitStatus) n.gelesen = ohneEmpf;
        nachr.unshift(n); zeichnen(); ta.value = '';
        const f = vorher || (mp()[c.uid] = { kontakt_uid: c.uid, anzahl: 0, ungelesen: 0, verlauf: [] });
        f.anzahl++; f.letzte = n.zeit; if (mitStatus && !ohneEmpf) f.offen = (f.offen || 0) + 1;
        f.verlauf = [{ zeit: n.zeit, autor: n.autor, text: n.text, eigen: true, gelesen: n.gelesen }, ...(f.verlauf || [])].slice(0, 5);
        chatDeko(); if (!c.fremd) chatLaden(true);
      } catch (ex) { err.textContent = errText(ex); err.hidden = false; }
      busy(btn, false);
    };
    form.text.addEventListener('keydown', ev => { if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) form.requestSubmit(); });
  }
  // Ungelesene Nachrichten links im Menü (zwischen den Bereichen und Sprache/Farbe)
  async function ungelesenLaden() {
    if (!chatAn()) { chat.ungelesen = []; renderMsgBox(); return; }
    try { chat.ungelesen = (await api.call('nachrichtenUngelesen')) || []; } catch (e) { return; }
    renderMsgBox();
  }
  function renderMsgBox() {
    const el = $('#msgbox'); if (!el) return;
    const u = chatAn() ? chat.ungelesen || [] : [];
    // Immer sichtbar (Wunsch Oleksii 11.12.): ohne neue Nachrichten ruhig und grau, ohne Anmeldung mit Hinweis
    if (!api || api.mode !== 'web' || info.anmeldung) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.classList.toggle('leer', !u.length);
    if (!u.length) {
      el.innerHTML = `<div class="mb-head"${tipA('Hier erscheinen neue Nachrichten zu Kunden', 'Здесь появляются новые сообщения по клиентам')}>${CHAT_SVG}<span>${esc(t('Neue Nachrichten', 'Новые сообщения'))}</span></div>
        <div class="mb-leer">${esc(chatAn() ? t('Keine ungelesenen', 'Непрочитанных нет') : t('Nach der Anmeldung', 'После входа в аккаунт'))}</div>`;
      return;
    }
    const ich = cloud.partner.id, summe = u.reduce((a, x) => a + x.anzahl, 0), zeig = u.slice(0, 4);
    el.innerHTML = `<div class="mb-head"${tipA('Ungelesene Nachrichten zu Kunden', 'Непрочитанные сообщения по клиентам')}>${CHAT_SVG}<span>${esc(t('Neue Nachrichten', 'Новые сообщения'))}</span><span class="mb-n">${summe}</span></div>
      ${zeig.map((x, i) => `<button class="mb-item" data-mb="${i}" title="${esc(`${x.letzter_autor}: ${x.letzter_text}`)}"><span class="mb-name">${esc(x.kontakt_name || '—')}${x.anzahl > 1 ? ` <i>${x.anzahl}</i>` : ''}</span><small>${esc(x.owner_id === ich ? x.letzter_autor : t('bei ', 'у ') + x.owner_name)}</small></button>`).join('')}
      ${u.length > zeig.length ? `<div class="mb-mehr">${esc(t(`+ ${u.length - zeig.length} weitere`, `+ ещё ${u.length - zeig.length}`))}</div>` : ''}`;
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('#msgbox [data-mb]'); if (!b) return;
    const x = (chat.ungelesen || [])[+b.dataset.mb]; if (!x) return;
    busy(b, true);
    try {
      if (x.owner_id === cloud.partner.id) {
        if (ansicht) { await api.call('ansichtEnde', false); ansicht = null; terminMapDa = false; ansichtLeiste(); }
      } else if (!ansicht || ansicht.id !== x.owner_id) {
        if (!pt.list.length || !pt.byId[x.owner_id]) await ptLaden();
        const p = pt.byId[x.owner_id]; if (!p) { toast(t(ERR.keine_berechtigung[0], ERR.keine_berechtigung[1])); return; }
        await ansichtOeffnen(p, b);
      }
      state.f.chips.clear(); state.f.colors.clear(); state.f.ref = ''; state.f.q = '';
      if (state.view !== 'kontakte') state.view = 'kontakte';
      await render();
      const c = state.contacts.find(k => k.uid === x.kontakt_uid);
      if (!c) { toast(t('Kontakt nicht gefunden', 'Контакт не найден')); return; }
      const tr = zeileHolen(c.id) || $(`#ct tr[data-id="${c.id}"]`); if (tr) zeileZeigen(tr);
      openChat(c);
    } catch (ex) { toast(errText(ex)); }
    finally { busy(b, false); }
  });
  setInterval(() => { if (!document.hidden && chatAn()) { ungelesenLaden(); if (CHAT_VIEWS.includes(state.view)) chatLaden(true); } }, 60000);

  // =====================================================================
  // Kundenbestand
  // =====================================================================
  async function viewKunden() {
    const groups = window.Core.PRODUCT_GROUPS;
    const products = groups.flatMap(g => g.items);
    // 0.20: Tabelle bleibt beim Neuzeichnen (Sortieren, Suchen, Synchronisation) an derselben Stelle stehen – wie im Kontakt-Potenzial
    const tabKey = 'kunden:' + (ansicht ? ansicht.id : 'ich');
    const altW = $('#main .tablewrap');
    const halt = altW && altW.dataset.v === tabKey ? { l: altW.scrollLeft, t: altW.scrollTop, m: $('#main').scrollTop } : null;
    const eigene = await call('listKunden');
    await terminMapLaden(); // Service = Termine im Wochenplan
    const kontaktVon = k => (k.fremd ? vm.kontakte.find(x => x.fid === k.fid) || { uid: k.uid, name: k.name, kunde: 1, fremd: k.fremd, fid: k.fid } : state.contacts.find(x => x.id === k.id));
    // „VM Name“ (0.15.2) ist nur Anzeige: wessen Kunde es ist – bei Kunden meiner VM der VM, sonst ich (bzw. der Partner, dessen Daten offen sind)
    const ichName = ansicht ? ansicht.name : cloud && cloud.partner ? pname(cloud.partner) : '';
    // Service-Spalten aus dem Wochenplan (0.15.2): Letzter = letzter vergangener Termin, Nächster = nächster, Grund = dessen Notiz
    const all = eigene.concat(vmKundenZeilen()).map(k => {
      const c = kontaktVon(k), sv = serviceSoll(k, c && c.uid ? terminMap[c.uid] : [], null);
      const vmn = k.fremd ? k.fremd.name : ichName || k.vm_name || '';
      // 0.19: cuid = Kennung des Kontakts (Sortierung nach Terminen), such = Text für die Suche
      return Object.assign({}, k, { lz: sv.letzter, nx: sv.naechster, gr: sv.grund, kf: sv.kf, vg: sv.vg, vmn, cuid: (c && c.uid) || '',
        such: [k.name, vmn, sv.grund, c && c.telefon, c && c.bemerkungen].filter(Boolean).join(' ') });
    });
    const today = heuteKey();
    const ago = m => { const d = new Date(); d.setMonth(d.getMonth() - m); return lokalKey(d); };
    const kb = state.kb;
    const LAST = [
      { id: '', de: 'Alle', ru: 'Все', test: () => true },
      { id: '3', de: 'Letzter Termin > 3 Monate', ru: 'Последняя встреча > 3 мес.', test: k => k.lz && k.lz < ago(3) },
      { id: '6', de: 'Letzter Termin > 6 Monate', ru: 'Последняя встреча > 6 мес.', test: k => k.lz && k.lz < ago(6) },
      { id: 'none', de: 'Ohne Datum', ru: 'Без даты', test: k => !k.lz },
    ];
    const lf = LAST.find(x => x.id === kb.last) || LAST[0];
    const getK = (k, key) => key.startsWith('p:') ? (k.products.includes(key.slice(2)) ? 1 : 0) : key === 'vip' ? (k.vip ? 1 : 0) : /^empf/.test(key) ? (k[key] || 0)
      : key === 'letzter' ? k.lz : key === 'naechster' ? k.nx : key === 'grund' ? k.gr : key === 'vm_name' ? k.vmn : k[key];
    // 0.18 (Wunsch Oleksii 27.12.): Klick auf eine Zahl in „Abdeckung“ zeigt nur die Kunden OHNE dieses Produkt.
    // Die Abdeckung selbst zählt weiter über alle Kunden (des Filters „Letzter Termin“).
    if (kb.ohne && !products.includes(kb.ohne)) kb.ohne = '';
    const basis = all.filter(lf.test);
    const n = basis.length;
    // 0.19 (Wünsche Oleksii 27.12.): Suche nach einem Wort; Schnell-Sortierung nach Terminen, Nachrichten, VM
    const gefiltert = (kb.ohne ? basis.filter(k => !k.products.includes(kb.ohne)) : basis).filter(k => !kb.q || suchTreffer(kb.q, k.such));
    const chatKontakt = k => (k.fremd ? vm.kunden.find(x => x.fid === k.fid) || kontaktVon(k) : kontaktVon(k));
    const kunden = kb.sort === 'tnext' ? nachTerminen(gefiltert, k => k.cuid) : kb.sort === 'chat' ? nachNachrichten(gefiltert, chatKontakt)
      : kb.sort === 'vmq' ? nachVm(gefiltert, k => (k.fremd ? k.fremd.name : ''), k => k.name) : sortRows(gefiltert, kb, getK);
    const hzu = kbHinweisZu();
    const cov = products.map(p => basis.filter(k => k.products.includes(p)).length);
    const covN = {}; products.forEach((p, i) => { covN[p] = cov[i]; });
    const shade = v => { const r = n ? v / n : 0; return `background:rgba(42,120,214,${0.08 + r * 0.75});color:${r > 0.5 ? '#fff' : 'var(--ink)'}`; };
    // Abschnitte: Produktgruppen + Service + Empfehlungen + VIP; jede Gruppe bekommt Trennlinie links und abwechselnd einen leichten Farbton
    const SECT = [
      // 0.17: eine Gruppe mit nur einem Produkt (PlanetHome Immobilie, FK - BKV) ist eine einzelne Spalte – ihr Kopf geht über beide Kopfzeilen
      ...groups.map(g => ({ de: g.group, ru: g.ru || g.group, solo: g.items.length === 1, cols: g.items.map(p => ({ key: 'p:' + p, de: p, ru: p, kind: 'p', p })) })),
      { de: 'Service', ru: 'Сервис', cols: [{ key: 'letzter', de: 'Letzter', ru: 'Последний', kind: 'date' }, { key: 'naechster', de: 'Nächster', ru: 'Следующий', kind: 'date' }, { key: 'grund', de: 'Grund', ru: 'Причина', kind: 'text' }] },
      { de: 'Empfehlungen', ru: 'Рекомендации', cols: [{ key: 'empf_kunden', de: 'Kunden', ru: 'Клиенты', kind: 'num' }, { key: 'empf_partner', de: 'Partner', ru: 'Партнёры', kind: 'num' }] },
      { de: 'VIP', ru: 'VIP', cols: [{ key: 'vip', de: 'VIP-Kunde', ru: 'VIP-клиент', kind: 'vip' }] },
    ];
    const cc = (si, ci) => `gt${si % 2}${ci === 0 ? ' g0' : ''}`;
    // Letzter / Nächster: Datum (und Uhrzeit) des Termins im Wochenplan; Klick öffnet das Fenster mit der ganzen Woche
    const datumKnopf = (k, art) => {
      const nx = art === 'nx', e = nx ? k.kf[0] : k.vg[k.vg.length - 1], d = nx ? k.nx : k.lz;
      const vonTermin = !!e && e.key === d, od = nx && !!d && d < today && !vonTermin;
      const txt = fmtDatum(d); // 0.15.4: nur das Datum (die Uhrzeit steht in der Liste beim Überfahren)
      const liste = nx ? k.kf : k.vg.slice().reverse();
      const tipListe = liste.length ? terminListeTip(liste, nx ? t('Geplante Termine', 'Запланированные встречи') : t('Letzte Termine', 'Прошедшие встречи')) : '';
      if (!terminAn(k)) return `<span class="nx-ro${od ? ' overdue' : ''}"${d ? ` data-tip="${esc(tipListe || fmtDatum(d))}"` : ''}>${esc(txt)}</span>`;
      const hilfe = vonTermin ? t('Klicken: Termin ändern (Datum, Uhrzeit, Grund)', 'Нажми: изменить встречу (дата, время, причина)')
        : nx ? (d ? (od ? t('Termin überfällig – klicken, um einen neuen Service-Termin zu planen', 'Встреча просрочена – нажми, чтобы запланировать новую сервисную встречу') : t('Noch nicht im Wochenplan – klicken, um den Termin einzutragen', 'Ещё нет в Wochenplan – нажми, чтобы записать встречу'))
          : t('Service-Termin planen (wird im Wochenplan eingetragen)', 'Запланировать сервисную встречу (запишется в Wochenplan)'))
          : d ? t('Noch nicht im Wochenplan – klicken, um Datum und Uhrzeit einzutragen', 'Ещё нет в Wochenplan – нажми, чтобы записать дату и время') : t('Letzten Service eintragen (kommt in den Wochenplan)', 'Записать последний сервис (попадёт в Wochenplan)');
      return `<button class="nx-btn${nx ? '' : ' lz-btn'}${od ? ' overdue' : ''}${vonTermin ? ' hat-termin' : ''}" data-${art} data-tip="${esc(tipListe ? `${tipListe}\n${hilfe}` : hilfe)}"${tipListe ? ' data-note="1"' : ''}>${CAL_SVG}<span>${esc(txt || (nx ? t('planen', 'запланировать') : ''))}</span></button>`;
    };
    const cell = (k, c) => {
      if (c.key === 'letzter') return datumKnopf(k, 'lz');
      if (c.key === 'naechster') return datumKnopf(k, 'nx');
      if (c.key === 'grund') {
        // Grund = Kommentar des nächsten Termins; beim Kunden meiner VM nur änderbar, wenn ich einen Termin mit ihm habe
        if (k.fremd && !(k.kf[0] && terminAn(k))) return `<input class="cell" value="${esc(k.gr)}" readonly tabindex="-1" style="width:120px">`;
        return `<input class="cell" data-k="grund" value="${esc(k.gr)}" style="width:120px">`;
      }
      if (k.fremd) { // Kunde eines VM: nur anzeigen
        if (c.kind === 'p') return `<span class="pc ro ${k.products.includes(c.p) ? 'on' : ''}" data-pf="${esc(c.p)}"></span>`;
        if (c.kind === 'vip') return `<span class="pc vipc ro ${k.vip ? 'on' : ''}"></span>`;
        if (c.kind === 'num') return `<input class="cell num" value="${k[c.key] || 0}" readonly tabindex="-1" style="width:38px">`;
        return `<input class="cell" value="${esc(k[c.key])}" readonly tabindex="-1" style="width:120px">`;
      }
      if (c.kind === 'p') return `<button class="pc ${k.products.includes(c.p) ? 'on' : ''}" data-p="${esc(c.p)}" aria-label="${esc(c.p)}"></button>`;
      if (c.kind === 'vip') return `<button class="pc vipc ${k.vip ? 'on' : ''}" data-vip aria-label="VIP"></button>`;
      if (c.kind === 'num') return `<input class="cell num" data-k="${c.key}" value="${k[c.key] || 0}" inputmode="numeric" style="width:38px">`;
      return `<input class="cell" data-k="${c.key}" value="${esc(k[c.key])}" style="width:120px">`;
    };
    const covTip = (p, v) => (lang === 'ru' ? `${p}: ${v} из ${n} клиентов (${n ? Math.round(v / n * 100) : 0} %)` : `${p}: ${v} von ${n} Kunden (${n ? Math.round(v / n * 100) : 0} %)`);
    const covHilfe = p => (kb.ohne === p ? t('Klicken: wieder alle Kunden zeigen', 'Нажми: снова показать всех клиентов') : t(`Klicken: die ${n - covN[p]} Kunden ohne ${p} zeigen`, `Нажми: показать клиентов без ${p} (${n - covN[p]})`));
    const covDiv = (p, v) => `<div class="cov${kb.ohne === p ? ' on' : ''}" data-cov="${esc(p)}" role="button" tabindex="0" style="${shade(v)}" data-tip="${esc(covTip(p, v) + '\n' + covHilfe(p))}">${v}</div>`;
    const tdCls = c => (c.kind === 'p' || c.kind === 'vip' ? 'p ' : '');
    // wie im Kontakt-Potenzial: (Zeichen VM,) Kalender (Termin planen) und Nachrichten am Namen
    const kbKnoepfe = k => {
      const tb = terminKnopf();
      const cb = chatAn() ? `<button class="chat-btn" data-chat aria-label="${esc(t('Nachrichten', 'Сообщения'))}">${CHAT_SVG}</button>` : '';
      return (k.fremd ? vmIc(k) : '') + tb + cb;
    };
    const wem = k => t(`Kunde von ${k.fremd.name} (VM) – nur ansehen`, `Клиент ${k.fremd.name} (VM) – только просмотр`);
    const vmnTip = k => [k.fremd ? t(`Kunde von ${k.fremd.name} (VM)`, `Клиент ${k.fremd.name} (VM)`) : t('Wessen Kunde – wird automatisch eingetragen', 'Чей клиент – заполняется автоматически'),
      !k.fremd && k.vm_name && k.vm_name !== k.vmn ? t(`Früher eingetragen: ${k.vm_name}`, `Раньше было вписано: ${k.vm_name}`) : ''].filter(Boolean).join('\n');
    const kbZeile = (k, i) => `<tr${k.fremd ? ` class="fremd" data-fid="${esc(k.fid)}"` : ` data-id="${k.id}"`}><td class="nr">${i + 1}</td><td class="sl name-td kb-name${chatAn() ? ' zwei' : ''}${k.fremd ? ' mit-vm' : ''}"><b${k.fremd ? ` data-tip="${esc(wem(k))}"` : ''}>${esc(k.name)}</b>${kbKnoepfe(k)}</td>
          <td><input class="cell vmn" value="${esc(k.vmn)}" readonly tabindex="-1" style="width:100px" data-tip="${esc(vmnTip(k))}"></td>
          ${SECT.map((g, si) => g.cols.map((c, ci) => `<td class="${tdCls(c)}${cc(si, ci)}">${cell(k, c)}</td>`).join('')).join('')}
        </tr>`;
    // 0.20: lange Liste – nur die Zeilen um den sichtbaren Bereich zeichnen; die drei längsten Namen halten die Namensspalte gleich breit
    const lang3 = kunden.slice().sort((a, b) => String(b.name || '').length - String(a.name || '').length).slice(0, 3);
    const vt = zeilenFenster(kunden.length, i => kbZeile(kunden[i], i), 3 + SECT.reduce((a, g) => a + g.cols.length, 0), { puffer: 30, massSpalten: 1,
      mass: `<td class="name-td kb-name${chatAn() ? ' zwei' : ''}${kunden.some(k => k.fremd) ? ' mit-vm' : ''}"><i>${lang3.map(k => `<b>${esc(k.name)}</b>`).join('<br>')}</i></td>` });
    state.vt = { view: 'kunden', vt, id: i => kunden.findIndex(k => !k.fremd && k.id === i) };
    $('#main').innerHTML = `
      <div class="head kb-kopf"><div><h1>${L('Kundenbestand', 'Клиентская база')}</h1>${hzu ? '' : `<p class="sub kb-hinweis" style="margin:0">${esc(t('Alle Kontakte mit Kreuz bei „Kunde“. Grün = Vertrag vorhanden. Die Zeile „Abdeckung“ oben zeigt Lücken im Bestand. Spaltenkopf anklicken = sortieren.', 'Все контакты с отметкой «Клиент». Зелёный = договор есть. Строка «Покрытие» вверху показывает пробелы. Клик по заголовку колонки сортирует.'))}<br><span class="kb-hinweis-zahl">${esc(t('Zahl in der Zeile „Abdeckung“ anklicken: zeigt nur die Kunden ohne dieses Produkt. Noch einmal anklicken: wieder alle.', 'Нажми на число в строке «Покрытие»: покажутся только клиенты без этого продукта. Нажми ещё раз: снова все.'))}</span></p>`}</div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn small kb-hinw-tgl" id="kbHinw" aria-expanded="${!hzu}"${tipA(hzu ? 'Erklärungen einblenden' : 'Erklärungen ausblenden', hzu ? 'Показать описания' : 'Скрыть описания')}>${esc(hzu ? t('Erklärungen zeigen', 'Показать описания') : t('Erklärungen ausblenden', 'Скрыть описания'))} ${hzu ? '▾' : '▴'}</button></div></div>
      <div class="toolbar tab-leiste"><input class="search tab-suche" id="kbQ" type="search" placeholder="${esc(t('Suchen …', 'Поиск …'))}" value="${esc(kb.q)}"${tipA('Suche nach Name, VM, Grund, Telefon oder Bemerkung', 'Поиск по имени, VM, причине, телефону или заметке')}><div class="tab-rest"><span class="muted">${L('Letzter Termin:', 'Последняя встреча:')}</span>
        ${LAST.map(x => `<button class="chip ${lf.id === x.id ? 'on' : ''}" data-last="${x.id}"${tipA(x.de, x.ru)}>${esc(t(x.de, x.ru))}<span class="n">${all.filter(x.test).length}</span></button>`).join('')}
        ${kb.ohne ? `<button class="chip on kb-ohne" id="kbOhne"${tipA('Filter aufheben: wieder alle Kunden zeigen', 'Снять фильтр: снова показать всех клиентов')}>${esc(t(`Ohne ${kb.ohne}`, `Без ${kb.ohne}`))}<span class="n">${kunden.length}</span> ✕</button>` : ''}
        <span class="count">${lang === 'ru' ? `<b>${kunden.length}</b> из ${all.length} клиентов` : `<b>${kunden.length}</b> von ${all.length} Kunden`}</span></div></div>
      <div class="tablewrap" data-v="${esc(tabKey)}"><table class="grid kb"><thead>
        <tr><th rowspan="2" class="nr">#</th><th rowspan="2" class="sortable sl kb-name-th" data-sort="name" style="min-width:170px">${L('Name, Vorname', 'Фамилия, имя')}${sortMark(kb, 'name')}${sortKnoepfe(kb, { vm: !!vmKundenZeilen().length, chat: chatAn() })}</th><th rowspan="2" class="sortable" data-sort="vm_name">${L('VM Name', 'Консультант')}${sortMark(kb, 'vm_name')}</th>
          ${SECT.map((g, si) => g.solo ? `<th rowspan="2" class="sortable v solo ${cc(si, 0)}" data-sort="${esc(g.cols[0].key)}"><span class="vt">${esc(g.cols[0].de)}${sortMark(kb, g.cols[0].key)}</span></th>` : `<th class="grp ${cc(si, 0)}" colspan="${g.cols.length}">${L(g.de, g.ru)}</th>`).join('')}</tr>
        <tr>${SECT.map((g, si) => g.solo ? '' : g.cols.map((c, ci) => `<th class="sortable ${c.kind === 'p' || c.kind === 'num' || c.kind === 'vip' ? 'v ' : ''}${cc(si, ci)}" data-sort="${esc(c.key)}">${c.kind === 'p' || c.kind === 'num' || c.kind === 'vip' ? `<span class="vt">${c.kind === 'p' ? esc(c.de) : L(c.de, c.ru)}${sortMark(kb, c.key)}</span>` : `${L(c.de, c.ru)}${sortMark(kb, c.key)}`}</th>`).join('')).join('')}</tr>
        <tr class="covrow"><th class="nr"></th><th class="sl"><span class="tr" data-tip="${esc(t('Spalten mit hellen Zahlen in „Abdeckung“ sind Lücken – gute Liste für Service-Gespräche. VIP wird mit Kontakt-Potenzial abgeglichen.', 'Светлые цифры в строке «Покрытие» означают пробелы. Это хороший список для сервисных встреч. Отметка VIP общая с потенциалом контактов.'))}">${esc(t(`Abdeckung (${n} Kunden)`, `Покрытие (${n} клиентов)`))}</span></th><th></th>
        ${SECT.map((g, si) => g.cols.map((c, ci) => { if (c.kind !== 'p') return `<th class="${cc(si, ci)}"></th>`; return `<th class="p ${cc(si, ci)}">${covDiv(c.p, cov[products.indexOf(c.p)])}</th>`; }).join('')).join('')}
        </tr>
      </thead><tbody>
        ${vt.html || `<tr><td colspan="50" class="muted" style="padding:24px;text-align:center">${esc(all.length ? t(kb.ohne && !kb.q ? `Alle Kunden haben ${kb.ohne}.` : 'Keine Kunden für diesen Filter.', kb.ohne && !kb.q ? `${kb.ohne} есть у всех клиентов.` : 'Нет клиентов по этому фильтру.') : t('Noch keine Kunden. In Kontakt-Potenzial bei „Kunde“ ankreuzen.', 'Клиентов пока нет. Отметьте «Клиент» в потенциале контактов.'))}</td></tr>`}
      </tbody></table></div>`;
    const m = $('#main');
    fitTable(m);
    vt.start(m.querySelector('table.kb tbody'), neu => { stickNeu(m, neu); chatDeko(neu); terminDekoZeilen(neu); if (ansicht && !ansicht.edit) nurLesenMarkieren(); });
    stickCols(m); stickHead(m);
    if (halt) { const w = m.querySelector('.tablewrap'); w.scrollLeft = halt.l; w.scrollTop = halt.t; m.scrollTop = halt.m; vt.pruefen(); }
    bindSort(m, kb, viewKunden, k => (k.startsWith('p:') || k === 'vip' || /^empf/.test(k) ? -1 : 1));
    sortKnoepfeBinden(m, kb, viewKunden);
    sucheBinden('#kbQ', kb, viewKunden);
    $('#kbHinw').onclick = () => { kbHinweisZu(!kbHinweisZu()); viewKunden(); };
    m.querySelectorAll('[data-last]').forEach(b => b.onclick = () => { kb.last = b.dataset.last; viewKunden(); });
    if ($('#kbOhne')) $('#kbOhne').onclick = () => { kb.ohne = ''; viewKunden(); };
    const covKlick = e => { const c = e.target.closest('.cov[data-cov]'); if (!c || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return; e.preventDefault(); kb.ohne = kb.ohne === c.dataset.cov ? '' : c.dataset.cov; viewKunden(); };
    m.querySelector('table.kb thead').addEventListener('click', covKlick);
    m.querySelector('table.kb thead').addEventListener('keydown', covKlick);
    const tb = m.querySelector('tbody');
    const zeile = tr => (tr.dataset.fid ? kunden.find(x => x.fid === tr.dataset.fid) : kunden.find(x => x.id === +tr.dataset.id));
    tb.addEventListener('click', async e => {
      const tr = e.target.closest('tr[data-id], tr[data-fid]'); if (!tr) return;
      const k = zeile(tr), c0 = k && kontaktVon(k); if (!k || !c0) return;
      if (e.target.closest('[data-termin]')) { openTermin(c0, { kunde: k }); return; }
      if (e.target.closest('[data-nx]')) { openTermin(c0, { service: true, kunde: k, termin: k.kf[0] || null }); return; }
      if (e.target.closest('[data-lz]')) { const v = k.vg[k.vg.length - 1]; openTermin(c0, { service: true, kunde: k, letzter: true, termin: v && v.key === k.lz ? v : null }); return; }
      if (e.target.closest('[data-chat]') || e.target.matches('td.hat-chat')) { openChat(k.fremd ? vm.kunden.find(x => x.fid === k.fid) || c0 : c0); return; }
      if (k.fremd) return;
      const id = k.id;
      const v = e.target.closest('[data-vip]');
      if (v) { const on = !v.classList.contains('on'); if (!on && !(await markeWegFragen(k.name, t('VIP-Kunde', 'VIP-клиент')))) return; await call('saveContact', { id, vip: on ? 1 : 0 }); v.classList.toggle('on', on); refreshCounts(); return; }
      const b = e.target.closest('[data-p]'); if (!b) return;
      const on = !b.classList.contains('on');
      // 0.19 (Wunsch Oleksii 27.12.): ein Produkt nie ohne Nachfrage entfernen
      if (!on && !(await bestaetigen(t('Produkt entfernen?', 'Снять продукт?'), t(`${k.name}: „${b.dataset.p}“ wird als nicht vorhanden markiert.`, `${k.name}: продукт «${b.dataset.p}» будет отмечен как отсутствующий.`), t('Entfernen', 'Снять'), true))) return;
      await call('setProduct', id, b.dataset.p, on); b.classList.toggle('on', on);
      // Abdeckung sofort neu zählen
      const p = b.dataset.p; covN[p] = Math.max(0, (covN[p] || 0) + (on ? 1 : -1));
      k.products = on ? k.products.concat(p) : k.products.filter(x => x !== p);
      const cd = [...m.querySelectorAll('.cov[data-cov]')].find(x => x.dataset.cov === p);
      if (cd) cd.outerHTML = covDiv(p, covN[p]);
    });
    tb.addEventListener('change', async e => {
      const i = e.target.closest('[data-k]'); if (!i) return;
      const k = zeile(i.closest('tr')); if (!k) return;
      let v = i.value; if (/^empf/.test(i.dataset.k)) v = parseInt(v, 10) || 0;
      if (i.dataset.k === 'grund') {
        // Grund = Kommentar des nächsten Termins im Wochenplan (Wunsch Oleksii 15.12.)
        v = v.trim(); k.gr = v;
        if (!k.fremd) await call('saveKundenInfo', { contact_id: k.id, grund: v });
        if (k.kf[0] && terminAn(k)) { await terminNotizSetzen(k.kf[0], v); await terminMapLaden(); const c = kontaktVon(k); k.kf = kuenftig(terminMap[c && c.uid]); }
        return;
      }
      if (k.fremd) return;
      await call('saveKundenInfo', { contact_id: k.id, [i.dataset.k]: v });
    });
    chatDeko(); chatLaden(); terminDeko();
    // gespeicherte Service-Daten an den Wochenplan angleichen (z. B. ist ein Termin inzwischen vorbei)
    if (!ansicht) {
      const diff = all.filter(k => !k.fremd && (k.lz !== (k.letzter || '') || k.nx !== (k.naechster || '') || k.gr !== (k.grund || '')));
      if (diff.length) (async () => { for (const k of diff) { try { await api.call('saveKundenInfo', { contact_id: k.id, letzter: k.lz, naechster: k.nx, grund: k.gr }); } catch (e) { /* offline o. ä. */ } } })();
    }
  }

  // =====================================================================
  // BIS-Gäste (früher „Cash-Flow-Gäste“)
  // =====================================================================
  const GCOLS = [
    { f: 'bis', de: 'BIS', ru: 'BIS' }, { f: 'efs', de: 'EFS', ru: 'EFS' }, { f: 'berufsstart', de: 'Berufs-Start', ru: 'Старт в профессии' }, { f: 'gespraech_eltern', de: 'Gespräch Eltern/LP', ru: 'Разговор с родителями/LP' },
    { f: 'bereits_kunde', de: 'Bereits Kunde', ru: 'Уже клиент' }, { f: 'eigene_ffg', de: 'Eigene FFG', ru: 'Своё FFG' }, { f: 'kunde_geworden', de: 'Kunde geworden', ru: 'Стал клиентом' },
  ];
  async function viewGaeste() {
    const g = await call('listGaeste');
    const sum = fl => g.filter(x => x[fl]).length;
    $('#main').innerHTML = `
      ${head('BIS-Gäste', 'Гости BIS', 'Angemeldete Gäste und Nachverfolgung. BIS = Berufsinformationsseminar, EFS = Einführungsseminar (zweiter Teil nach dem BIS).', 'Записанные гости и дальнейшая работа с ними. BIS = информационный семинар о профессии, EFS = вводный семинар (вторая часть после BIS).')}
      <div class="toolbar">
        <input class="inp" id="gName" list="allc" placeholder="${esc(t('Name, Vorname (neu oder vorhanden)', 'Фамилия, имя (новый или из списка)'))}" style="width:260px">
        <input class="inp" id="gDate" type="date" value="${new Date().toISOString().slice(0, 10)}">
        <button class="btn primary" id="gAdd">+ ${L('Gast anmelden', 'Записать гостя')}</button>
        <span class="count">${esc(lang === 'ru' ? `${g.length} гостей · ${sum('bis')} на BIS · ${sum('efs')} на EFS · ${sum('kunde_geworden')} стали клиентами` : `${g.length} Gäste · ${sum('bis')} im BIS · ${sum('efs')} im EFS · ${sum('kunde_geworden')} Kunde geworden`)}</span>
      </div>
      <datalist id="allc">${state.contacts.map(c => `<option value="${esc(c.name)}">`).join('')}</datalist>
      <div class="tablewrap"><table class="grid"><thead><tr><th class="nr">#</th><th>${L('Name, Vorname', 'Фамилия, имя')}</th><th>${L('Datum zum', 'Дата')}</th>
        ${GCOLS.map(c => `<th class="c">${L(c.de, c.ru)}</th>`).join('')}<th>${L('Empfehlungen (Anzahl)', 'Рекомендации (кол-во)')}</th><th class="c">${L('VIP Kunde', 'VIP-клиент')}</th><th>${L('Tel.Nr.', 'Телефон')}</th><th></th></tr></thead>
      <tbody>${g.map((r, i) => `<tr data-id="${r.id}"><td class="nr">${i + 1}</td><td><b>${esc(r.name)}</b></td>
        <td><input class="cell" type="date" data-g="datum" value="${esc(r.datum)}"></td>
        ${GCOLS.map(c => `<td class="c">${xBtn(c.f, r[c.f])}</td>`).join('')}
        <td><input class="cell num" data-g="empfehlungen" value="${r.empfehlungen || 0}" style="width:60px"></td>
        <td class="c">${xBtn('vip_kunde', r.vip_kunde)}</td><td class="muted">${esc(r.telefon)}</td><td>${delBtn('data-delg')}</td></tr>`).join('') || `<tr><td colspan="15" class="muted" style="padding:24px;text-align:center">${esc(t('Noch keine Gäste.', 'Гостей пока нет.'))}</td></tr>`}
      </tbody></table></div>
      <p class="muted" style="margin-top:8px">${esc(t('Ein Gast ist gleichzeitig ein Kontakt: neue Namen erscheinen automatisch im Kontakt-Potenzial, BIS/EFS/Kunde werden dort mit angekreuzt.', 'Гость одновременно является контактом: новые имена сами появляются в потенциале контактов, а BIS/EFS/Клиент отмечаются и там.'))}</p>`;
    $('#gAdd').onclick = async () => {
      const name = $('#gName').value.trim(); if (!name) { $('#gName').focus(); return; }
      const id = await call('addGast', name, $('#gDate').value);
      await call('saveGast', { id, bis: 1 });
      toast(t('Gast angemeldet', 'Гость записан')); render();
    };
    const tb = $('#main tbody');
    tb.addEventListener('click', async e => {
      const tr = e.target.closest('tr[data-id]'); if (!tr) return; const id = +tr.dataset.id;
      const xb = e.target.closest('[data-x]');
      if (xb) { const on = !xb.classList.contains('on'); await call('saveGast', { id, [xb.dataset.x]: on ? 1 : 0 }); xb.classList.toggle('on', on); return; }
      const d = e.target.closest('[data-delg]'); if (d) armDelete(d, async () => { await call('deleteGast', id); render(); });
    });
    tb.addEventListener('change', async e => {
      const i = e.target.closest('[data-g]'); if (!i) return;
      let v = i.value; if (i.dataset.g === 'empfehlungen') v = parseInt(v, 10) || 0;
      await call('saveGast', { id: +i.closest('tr').dataset.id, [i.dataset.g]: v });
    });
  }

  // =====================================================================
  // Potenzial FFG – Monatsliste der Top-Kontakte zum Anrufen
  // =====================================================================
  async function viewFfg() {
    const settings = await call('getSettings');
    const ziel = parseInt(settings.ffg_ziel, 10) || 20;
    const y = state.year, mo = state.month;
    const fs = state.ffgS;
    const score = c => ((c.selektion || '').includes('O') ? 8 : 0) + ((c.selektion || '').includes('R') ? 4 : 0) + ((c.selektion || '').includes('G') ? 2 : 0) + ((c.selektion || '').includes('B') ? 1 : 0);
    // 0.19 (Wünsche Oleksii 27.12.): Suche; Schnell-Sortierung nach Terminen, Nachrichten und „VM“. Gezählt wird weiter die ganze Monatsliste.
    const alle = await call('listFfg', y, mo);
    if (fs.sort === 'tnext') await terminMapLaden();
    const treffer = alle.filter(r => !fs.q || suchTreffer(fs.q, [r.name, r.telefon, r.notiz].filter(Boolean).join(' ')));
    const kontaktF = r => state.contacts.find(x => x.id === r.contact_id);
    const list = fs.sort === 'tnext' ? nachTerminen(treffer, r => r.kuid) : fs.sort === 'chat' ? nachNachrichten(treffer, kontaktF)
      : fs.sort === 'vmq' ? nachVm(treffer, r => (r.vm ? 'VM' : ''), r => r.name)
        : sortRows(treffer, fs, (r, k) => (k === 'selektion' ? score(r) : ['angerufen', 'termin', 'ffg_done'].includes(k) ? (r[k] ? 1 : 0) : r[k]));
    const counts = await Promise.all(MONTHS_DE.map((_, i) => call('listFfg', y, i + 1).then(r => r.length)));
    const done = alle.filter(r => r.ffg_done).length;
    // 0.18 (Wunsch Oleksii 27.12.): wer in diesem Monat nicht angerufen wurde, kann in den nächsten Monat übernommen werden
    const offenF = alle.filter(r => !r.angerufen && !r.termin && !r.ffg_done);
    const nM = mo === 12 ? 1 : mo + 1, nJ = mo === 12 ? y + 1 : y;
    // 0.16 (Wunsch Oleksii 21.12.): wie im Kontakt-Potenzial – Termin planen und Nachrichten rechts am Namen
    // 0.18.1 (Wunsch Oleksii 27.12.): „Termin“ und „FFG geführt“ kommen von selbst aus dem Wochenplan (Termin mit Art „Analyse“)
    const datumKurz = iso => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
    const autoText = (fl, r) => (fl === 'termin'
      ? t(`Aus dem Wochenplan: Termin „Analyse“ am ${datumKurz(r.termin_auto)}`, `Из Wochenplan: встреча «Анализ» ${datumKurz(r.termin_auto)}`)
      : t(`Aus dem Wochenplan: Termin „Analyse“ am ${datumKurz(r.done_auto)} hat stattgefunden`, `Из Wochenplan: встреча «Анализ» ${datumKurz(r.done_auto)} состоялась`));
    const ffgAuto = (fl, r) => (fl === 'termin' ? r.termin_auto : fl === 'ffg_done' ? r.done_auto : '');
    const ffgX = (fl, r) => (ffgAuto(fl, r)
      ? `<button class="x on auto" data-x="${fl}" data-auto="1" data-tip="${esc(autoText(fl, r))}" aria-label="${esc(autoText(fl, r))}"></button>`
      : xBtn(fl, r[fl]));
    const ffgKnoepfe = () => terminKnopf()
      + (chatAn() ? `<button class="chat-btn" data-chat aria-label="${esc(t('Nachrichten', 'Сообщения'))}">${CHAT_SVG}</button>` : '');
    $('#main').innerHTML = `
      ${head('Potenzial FFG', 'Потенциал FFG', 'Pro Monat die Top-Kontakte aus dem Kontakt-Potenzial auswählen, die angerufen werden.', 'На каждый месяц выберите из потенциала контактов топ-людей, которым будете звонить.',
        `${yearSel()}<button class="btn primary" id="pick">+ ${L('Kontakte auswählen', 'Выбрать контакты')}</button>`)}
      <div class="tabs">${MONTHS_DE.map((_, i) => `<button class="${i + 1 === mo ? 'on' : ''}" data-m="${i + 1}"${tipA(MONTHS_DE[i], MONTHS_RU[i])}>${esc(mon(i))}${counts[i] ? `<small>${counts[i]}</small>` : ''}</button>`).join('')}</div>
      <div class="toolbar ffg-stand"><b>${esc(mon(mo - 1))} ${y}:</b> ${alle.length} ${esc(t('von', 'из'))} <input class="inp" id="ziel" value="${ziel}" style="width:50px;text-align:right"> ${esc(t('Kontakten geplant', 'контактов запланировано'))}
        <div class="progress" data-tip="${alle.length} / ${ziel}"><div style="width:${Math.min(100, alle.length / ziel * 100)}%"></div></div>
        <span class="count">${esc(lang === 'ru' ? `Позвонили ${alle.filter(r => r.angerufen).length} · Встреча ${alle.filter(r => r.termin).length} · FFG проведено ${done}` : `Angerufen ${alle.filter(r => r.angerufen).length} · Termin ${alle.filter(r => r.termin).length} · FFG geführt ${done}`)}</span></div>
      <div class="toolbar tab-leiste"><input class="search tab-suche ffg-suche" id="fQ" type="search" placeholder="${esc(t('Suchen …', 'Поиск …'))}" value="${esc(fs.q)}"${tipA('Suche nach Name, Telefon oder Notiz', 'Поиск по имени, телефону или заметке')}><div class="tab-rest">
        ${fs.q ? `<span class="count ffg-treffer">${esc(t(`Suche: ${list.length} von ${alle.length}`, `Поиск: ${list.length} из ${alle.length}`))}</span>` : ''}
        ${offenF.length ? `<button class="btn" id="fVor"${tipA('Kontakte ohne „Angerufen“ in die Liste des nächsten Monats übernehmen', 'Перенести контакты без отметки «Позвонили» в список следующего месяца')}>${esc(t(`Nicht Angerufene (${offenF.length}) → ${MONTHS_DE[nM - 1]}`, `Не дозвонились (${offenF.length}) → ${MONTHS_RU[nM - 1].toLowerCase()}`))}</button>` : ''}</div></div>
      <div class="tablewrap"><table class="grid ffg"><thead><tr><th class="nr sl">#</th>${[['name', 'Name, Vorname', 'Фамилия, имя', ' sl'], ['selektion', 'Selektion', 'Селекция', ''], ['telefon', 'Telefon', 'Телефон', ''], ['angerufen', 'Angerufen', 'Позвонили', ' c'], ['termin', 'Termin', 'Встреча', ' c'], ['ffg_done', 'FFG geführt', 'FFG проведено', ' c'], ['notiz', 'Notiz', 'Заметка', '']].map(([k, de, ru, cl]) => `<th class="sortable${cl}" data-sort="${k}">${L(de, ru)}${sortMark(fs, k)}${k === 'name' ? sortKnoepfe(fs, { vm: true, chat: chatAn(), vmTip: t('Nach VM sortieren: Kontakte mit Kreuz bei „VM“ zuerst', 'Сортировать по VM: контакты с отметкой «VM» сверху') }) : ''}</th>`).join('')}<th></th></tr></thead>
      <tbody>${list.map((r, i) => `<tr data-id="${r.id}" data-kid="${r.contact_id}"><td class="nr sl">${i + 1}</td><td class="sl name-td ffg-name${chatAn() ? ' zwei' : ''}${r.vm ? ' mit-vm' : ''}"><b>${esc(r.name)}</b>${r.vm ? `<span class="vm-ic ffg-vm"${tipA('Kreuz bei „VM“ im Kontakt-Potenzial', 'Отметка «VM» в Kontakt-Potenzial')}>VM</span>` : ''}${ffgKnoepfe()}</td><td>${dots(r.selektion || '', false)}</td><td>${esc(r.telefon)}</td>
        ${['angerufen', 'termin', 'ffg_done'].map(fl => `<td class="c">${ffgX(fl, r)}</td>`).join('')}
        <td><input class="cell" data-n="notiz" value="${esc(r.notiz)}" style="min-width:220px"></td><td>${delBtn('data-delf')}</td></tr>`).join('') || `<tr><td colspan="9" class="muted" style="padding:24px;text-align:center">${esc(alle.length ? t('Keine Kontakte für diese Suche.', 'По этому поиску контактов нет.') : t('Für diesen Monat noch keine Kontakte ausgewählt.', 'На этот месяц контакты ещё не выбраны.'))}</td></tr>`}
      </tbody></table></div>`;
    bindYear(viewFfg);
    stickCols($('#main'));
    bindSort($('#main'), fs, viewFfg, k => (['selektion', 'angerufen', 'termin', 'ffg_done'].includes(k) ? -1 : 1));
    sortKnoepfeBinden($('#main'), fs, viewFfg);
    sucheBinden('#fQ', fs, viewFfg);
    document.querySelectorAll('.tabs [data-m]').forEach(b => b.onclick = () => { state.month = +b.dataset.m; viewFfg(); });
    $('#ziel').onchange = async e => { await call('saveSetting', 'ffg_ziel', parseInt(e.target.value, 10) || 20); viewFfg(); };
    $('#pick').onclick = () => pickContacts(alle.map(r => r.contact_id), async ids => { await call('addFfg', y, mo, ids); viewFfg(); });
    const fVor = $('#fVor');
    if (fVor) fVor.onclick = async () => {
      const ids = await auswahlFragen(t(`Nicht Angerufene → ${MONTHS_DE[nM - 1]} ${nJ}`, `Не дозвонились → ${MONTHS_RU[nM - 1].toLowerCase()} ${nJ}`),
        t(`Diese Kontakte kommen zusätzlich in die Liste für ${MONTHS_DE[nM - 1]} ${nJ} (mit Notiz, ohne Häkchen). In ${MONTHS_DE[mo - 1]} bleiben sie stehen.`,
          `Эти контакты добавятся в список на ${MONTHS_RU[nM - 1].toLowerCase()} ${nJ} (с заметкой, без отметок). В списке за ${MONTHS_RU[mo - 1].toLowerCase()} они остаются.`),
        offenF.map(r => ({ id: r.id, label: r.name, sub: r.notiz || '' })), t('Übernehmen', 'Перенести'));
      if (!ids || !ids.length) return;
      const r = await call('addFfgUebertrag', ids.map(Number));
      toast(t(`${r.neu} in ${MONTHS_DE[nM - 1]} ${nJ} übernommen${r.schon ? ` · ${r.schon} standen dort schon` : ''}`, `Перенесено на ${MONTHS_RU[nM - 1].toLowerCase()} ${nJ}: ${r.neu}${r.schon ? ` · уже были там: ${r.schon}` : ''}`));
      viewFfg();
    };
    const tb = $('#main tbody');
    chatDeko(); chatLaden(); terminDeko();
    tb.addEventListener('click', async e => {
      const tr = e.target.closest('tr[data-id]'); if (!tr) return; const id = +tr.dataset.id;
      const kc = state.contacts.find(x => x.id === +tr.dataset.kid);
      if (kc && e.target.closest('[data-termin]')) { openTermin(kc); return; }
      if (kc && (e.target.closest('[data-chat]') || e.target.matches('td.hat-chat'))) { openChat(kc); return; }
      const xb = e.target.closest('[data-x]');
      if (xb && xb.dataset.auto) { // kommt aus dem Wochenplan: bleibt, solange es den Termin gibt
        toast(`${xb.dataset.tip}${xb.dataset.tip.endsWith('.') ? '' : '.'} ${t('Das Häkchen folgt dem Termin – ändern lässt es sich im Wochenplan.', 'Отметка следует за встречей, изменить её можно в Wochenplan.')}`); return;
      }
      if (xb) { const on = !xb.classList.contains('on'); await call('saveFfg', { id, [xb.dataset.x]: on ? 1 : 0 }); xb.classList.toggle('on', on); return; }
      const d = e.target.closest('[data-delf]'); if (d) armDelete(d, async () => { await call('deleteFfg', id); viewFfg(); });
    });
    tb.addEventListener('change', async e => { const i = e.target.closest('[data-n]'); if (i) await call('saveFfg', { id: +i.closest('tr').dataset.id, notiz: i.value }); });
  }
  function pickContacts(exclude, onDone) {
    const sel = new Set(); let colorF = '';
    const ps = state.pickS || (state.pickS = { sort: null, dir: 1 });
    const score = c => ((c.selektion || '').includes('O') ? 8 : 0) + ((c.selektion || '').includes('R') ? 4 : 0) + ((c.selektion || '').includes('G') ? 2 : 0) + ((c.selektion || '').includes('B') ? 1 : 0);
    const cnt = () => (lang === 'ru' ? `выбрано: ${sel.size}` : `${sel.size} ausgewählt`);
    const PC = [
      { k: 'name', de: 'Name, Vorname', ru: 'Фамилия, имя', cl: ' sl' },
      { k: 'selektion', de: 'Selektion', ru: 'Селекция', cl: '' },
      { k: 'eigenkontakt', de: 'Eigenkontakt', ru: 'Свой контакт', cl: ' c' },
      { k: 'empf_von', de: 'Empf. von', ru: 'Рекоменд. от', cl: '' },
      { k: 'kundenseminar', de: 'Kund. Seminar', ru: 'Семинар клиентов', cl: ' c' },
      { k: 'bis', de: 'BIS', ru: 'BIS', cl: ' c' },
    ];
    const mark = v => (v ? '<span class="xm">×</span>' : '');
    const draw = () => {
      let rows = state.contacts.filter(c => !exclude.includes(c.id) && c.name && (!colorF || (c.selektion || '').includes(colorF)));
      rows = ps.sort ? sortRows(rows, ps, (c, k) => (k === 'selektion' ? score(c) : ['eigenkontakt', 'kundenseminar', 'bis'].includes(k) ? (c[k] ? 1 : 0) : c[k]))
        : rows.sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name, 'de'));
      const tipOf = c => { const parts = []; if (c.bemerkungen) parts.push(c.bemerkungen); parts.push(`${t('Telefon', 'Телефон')}: ${c.telefon || '—'}`); return parts.join('\n'); };
      $('#modal').innerHTML = `<div class="box wide"><header><b>${esc(lang === 'ru' ? `Выбрать контакты на ${mon(state.month - 1).toLowerCase()}` : `Kontakte für ${mon(state.month - 1)} auswählen`)}</b>
        <div class="toolbar" style="margin:0"><button class="chip ${!colorF ? 'on' : ''}" data-cf="">${esc(t('alle', 'все'))}</button>${SEL.map(s => `<button class="chip ${colorF === s.key ? 'on' : ''}" data-cf="${s.key}" data-tip="${esc(selLabel(s))}"><span class="dot on" style="--c:${s.color};width:12px;height:12px"></span></button>`).join('')}</div></header>
        <div class="body pickbody">${rows.length ? `<table class="grid picktbl"><thead><tr><th class="sl pk"></th>${PC.map(c => `<th class="sortable${c.cl}" data-sort="${c.k}">${L(c.de, c.ru)}${sortMark(ps, c.k)}</th>`).join('')}</tr></thead><tbody>
          ${rows.map(c => `<tr data-pid="${c.id}" class="${sel.has(c.id) ? 'picked' : ''}"><td class="sl pk"><input type="checkbox" data-pid="${c.id}" ${sel.has(c.id) ? 'checked' : ''} aria-label="${esc(c.name)}"></td>
            <td class="sl"><b class="pname" data-tip="${esc(tipOf(c))}" data-note="1">${esc(c.name)}</b></td><td>${dots(c.selektion || '', false)}</td><td class="c">${mark(c.eigenkontakt)}</td><td>${esc(c.empf_von || '')}</td><td class="c">${mark(c.kundenseminar)}</td><td class="c">${mark(c.bis)}</td></tr>`).join('')}
          </tbody></table>` : `<p class="muted">${esc(t('Keine weiteren Kontakte.', 'Больше нет контактов.'))}</p>`}</div>
        <footer><span class="muted" style="margin-right:auto">${cnt()}</span><button class="btn" data-close>${L('Abbrechen', 'Отмена')}</button><button class="btn primary" data-ok>${L('Hinzufügen', 'Добавить')}</button></footer></div>`;
      const box = $('#modal .box');
      stickCols(box);
      bindSort(box, ps, () => { const sc = box.querySelector('.pickbody').scrollTop; draw(); $('#modal .pickbody').scrollTop = sc; }, k => (['selektion', 'eigenkontakt', 'kundenseminar', 'bis'].includes(k) ? -1 : 1));
    };
    $('#modal').classList.remove('hidden'); draw();
    const toggle = (id, on) => { on ? sel.add(id) : sel.delete(id); const tr = $(`#modal tr[data-pid="${id}"]`); if (tr) { tr.classList.toggle('picked', on); tr.querySelector('input').checked = on; } $('#modal footer .muted').textContent = cnt(); };
    $('#modal').onclick = async e => {
      if (e.target.id === 'modal' || e.target.closest('[data-close]')) { $('#modal').classList.add('hidden'); return; }
      const cf = e.target.closest('[data-cf]'); if (cf) { colorF = cf.dataset.cf; draw(); return; }
      if (e.target.closest('[data-ok]')) { $('#modal').classList.add('hidden'); if (sel.size) await onDone([...sel]); return; }
      if (e.target.closest('input[type=checkbox]')) return;
      const tr = e.target.closest('tbody tr[data-pid]'); if (tr) { const id = +tr.dataset.pid; toggle(id, !sel.has(id)); }
    };
    $('#modal').onchange = e => { const cb = e.target.closest('input[data-pid]'); if (cb) toggle(+cb.dataset.pid, cb.checked); };
  }
  /** 0.19 (Wünsche Oleksii 27.12.): einen Kunden auswählen – Fenster mit Suche, Farbfilter und Sortierung nach Spalten.
   *  Für „+ Zeile“ in der Umsatzplanung und für den Termin im Wochenplan.
   *  opt: { titel, hinweis, frei: Text für einen Knopf „ohne Kontakt“, mitVm: auch Kunden meiner VM, schon: Set(uid) mit Vermerk, schonText }
   *  Ergebnis: der Kontakt · { frei: true } · null (abgebrochen) */
  let kundeWahlOffen = false;
  async function kundeWaehlen(opt) {
    opt = opt || {};
    const [zahlen] = await Promise.all([call('produktZahlen'), terminMapLaden()]);
    const ks = state.kwS || (state.kwS = { sort: null, dir: 1 });
    const score = c => ((c.selektion || '').includes('O') ? 8 : 0) + ((c.selektion || '').includes('R') ? 4 : 0) + ((c.selektion || '').includes('G') ? 2 : 0) + ((c.selektion || '').includes('B') ? 1 : 0);
    const alle = state.contacts.filter(c => String(c.name || '').trim()).concat(opt.mitVm ? vmZeilen().filter(c => String(c.name || '').trim()) : [])
      .map(c => ({ c, prod: c.fremd ? 0 : (zahlen[c.id] || 0), termin: terminSortKey(c.uid).slice(0, 10) }));
    let q = '', farbe = '';
    const KC = [
      { k: 'name', de: 'Name, Vorname', ru: 'Фамилия, имя', cl: ' sl' },
      { k: 'selektion', de: 'Selektion', ru: 'Селекция', cl: '' },
      { k: 'kunde', de: 'Kunde', ru: 'Клиент', cl: ' c' },
      { k: 'prod', de: 'Produkte', ru: 'Продукты', cl: ' c' },
      { k: 'termin', de: 'Nächster Termin', ru: 'Ближайшая встреча', cl: '' },
      { k: 'telefon', de: 'Telefon', ru: 'Телефон', cl: '' },
    ];
    const wert = (r, k) => (k === 'name' ? r.c.name : k === 'selektion' ? score(r.c) : k === 'kunde' ? (r.c.kunde ? 1 : 0) : k === 'prod' ? r.prod : k === 'termin' ? r.termin : r.c[k]);
    return new Promise(res => {
      const box = modal(`<header class="kw-kopf"><b>${esc(opt.titel || t('Kunden auswählen', 'Выбрать клиента'))}</b>
          <input class="search" id="kwQ" type="search" placeholder="${esc(t('Suchen …', 'Поиск …'))}" aria-label="${esc(t('Suchen', 'Поиск'))}">
          <div class="toolbar kw-farben" style="margin:0"></div><button class="btn small" data-kw="zu" aria-label="${esc(t('Schließen', 'Закрыть'))}">✕</button></header>
        ${opt.hinweis ? `<p class="kw-hinweis">${esc(opt.hinweis)}</p>` : ''}
        <div class="body pickbody kw-body"></div>
        <footer><span class="muted kw-n" style="margin-right:auto"></span>${opt.frei ? `<button class="btn" data-kw="frei">${esc(opt.frei)}</button>` : ''}<button class="btn" data-kw="zu">${L('Abbrechen', 'Отмена')}</button></footer>`, 'wide');
      box.classList.add('kw-box');
      kundeWahlOffen = true;
      let fertig = false;
      const fin = v => { if (fertig) return; fertig = true; kundeWahlOffen = false; closeModal(); res(v); };
      const farben = () => { box.querySelector('.kw-farben').innerHTML = `<button class="chip ${!farbe ? 'on' : ''}" data-cf="">${esc(t('alle', 'все'))}</button>${SEL.map(s => `<button class="chip ${farbe === s.key ? 'on' : ''}" data-cf="${s.key}" data-tip="${esc(selLabel(s))}"><span class="dot on" style="--c:${s.color};width:12px;height:12px"></span></button>`).join('')}`; };
      const zeichnen = () => {
        let rows = alle.filter(r => (!farbe || (r.c.selektion || '').includes(farbe)) && (!q || suchTreffer(q, [r.c.name, r.c.telefon, r.c.beruf, r.c.bemerkungen, r.c.fremd ? r.c.fremd.name : ''].filter(Boolean).join(' '))));
        rows = ks.sort ? sortRows(rows, ks, wert) : rows.slice().sort((a, b) => String(a.c.name).localeCompare(String(b.c.name), 'de'));
        const mark = v => (v ? '<span class="xm">×</span>' : '');
        const body = box.querySelector('.kw-body'), sc = body.scrollTop;
        body.innerHTML = rows.length ? `<table class="grid picktbl kwtbl"><thead><tr>${KC.map(c => `<th class="sortable${c.cl}" data-sort="${c.k}">${L(c.de, c.ru)}${sortMark(ks, c.k)}</th>`).join('')}</tr></thead><tbody>
          ${rows.map(r => `<tr data-kw-uid="${esc(r.c.uid)}"${r.c.fremd ? ' class="fremd"' : ''}><td class="sl"><b>${esc(r.c.name)}</b>${r.c.fremd ? ` <span class="vm-ic" data-tip="${esc(t(`Kunde von ${r.c.fremd.name} (VM)`, `Клиент ${r.c.fremd.name} (VM)`))}">VM</span>` : ''}${opt.schon && opt.schon.has(r.c.uid) ? ` <small class="kw-schon">${esc(opt.schonText || t('schon in der Liste', 'уже в списке'))}</small>` : ''}</td>
            <td>${dots(r.c.selektion || '', false)}</td><td class="c">${mark(r.c.kunde)}</td><td class="c">${r.prod || ''}</td><td>${esc(r.termin ? fmtDatum(r.termin) : '')}</td><td>${esc(r.c.telefon || '')}</td></tr>`).join('')}
          </tbody></table>` : `<p class="muted" style="padding:18px 16px">${esc(alle.length ? t('Kein Kontakt für diese Suche.', 'По этому поиску контактов нет.') : t('Noch keine Kontakte. Zuerst im Kontakt-Potenzial eintragen.', 'Контактов пока нет. Сначала внеси их в Kontakt-Potenzial.'))}</p>`;
        body.scrollTop = sc;
        box.querySelector('.kw-n').textContent = t(`${rows.length} von ${alle.length} · Zeile antippen = auswählen`, `${rows.length} из ${alle.length} · нажми на строку, чтобы выбрать`);
        stickCols(box);
        bindSort(box, ks, zeichnen, k => (['selektion', 'kunde', 'prod'].includes(k) ? -1 : 1));
      };
      farben(); zeichnen();
      box.querySelector('#kwQ').addEventListener('input', e => { q = e.target.value; zeichnen(); });
      $('#modal').onclick = e => {
        if (e.target.id === 'modal') { fin(null); return; }
        const a = e.target.closest('[data-kw]'); if (a) { fin(a.dataset.kw === 'frei' ? { frei: true } : null); return; }
        const cf = e.target.closest('[data-cf]'); if (cf) { farbe = cf.dataset.cf; farben(); zeichnen(); return; }
        const tr = e.target.closest('tr[data-kw-uid]'); if (tr) { const r = alle.find(x => x.c.uid === tr.dataset.kwUid); if (r) fin(r.c); }
      };
    });
  }
  function yearSel() { const y = now.getFullYear(); return `<select class="inp" id="year">${[y - 1, y, y + 1].map(v => `<option ${v === state.year ? 'selected' : ''}>${v}</option>`).join('')}</select>`; }
  function bindYear(fn) { $('#year').onchange = e => { state.year = +e.target.value; fn(); }; }

  // =====================================================================
  // Umsatzplanung
  // =====================================================================
  const fmt = v => (Math.round((v || 0) * 100) / 100).toLocaleString(lang === 'ru' ? 'ru-RU' : 'de-DE');
  /** opt.ziel (0.18): 12 Monatsziele in KE – gestrichelte Linie über den Balken */
  function monthChart(data, series, curMonth, opt) {
    const ziel = opt && opt.ziel && opt.ziel.some(v => v > 0) ? opt.ziel : null;
    const max = Math.max(1, ...data.flatMap(d => series.map(s => d[s.key])), ...(ziel || []).map(v => v || 0));
    return `<div class="mchart"><div class="series-legend">${series.map(s => `<span><i style="background:${s.color}"></i>${L(s.de, s.ru)}</span>`).join('')}${ziel ? `<span class="zl-leg"><i></i>${L('Ziel', 'Цель')}</span>` : ''}${series.some(s => s.cnt) ? `<span class="muted">${esc(t('Über den Balken: Anzahl Kunden / KE (Karriereeinheiten)', 'Над столбиками: кол-во клиентов / KE (Karriereeinheiten)'))}</span>` : series.some(s => s.num) ? `<span class="muted">${esc(t('Über den Balken: Anzahl Kunden', 'Над столбиками: кол-во клиентов'))}</span>` : ''}</div>
      <div class="vchart">${data.map((d, i) => `<div class="col ${i + 1 === curMonth ? 'cur' : ''}" data-tip="${esc(`${mon(i)}: ${series.map(s => s.cnt ? `${t(s.de, s.ru)}: ${d[s.cnt]} ${t('Kunden', 'клиентов')} / ${fmt(d[s.key])} KE` : `${t(s.de, s.ru)} ${fmt(d[s.key])}`).join(' · ')}${ziel && ziel[i] ? ` · ${t('Ziel', 'Цель')} ${fmt(ziel[i])} KE` : ''}`)}">${series.map(s => s.cnt || s.num ? `<div class="bw"><span class="bl">${s.cnt ? `<span>${d[s.cnt]}/</span><span>${fmt(d[s.key])}</span>` : `<span>${fmt(d[s.key])}</span>`}</span><div class="b" style="height:calc((100% - var(--blh)) * ${d[s.key] / max});background:${s.color}"></div></div>` : `<div class="b" style="height:${d[s.key] / max * 100}%;background:${s.color}"></div>`).join('')}${ziel && ziel[i] ? `<i class="zl" style="bottom:calc((100% - var(--blh)) * ${ziel[i] / max})"></i>` : ''}</div>`).join('')}</div>
      <div class="vlabels">${MON().map(m => `<span>${m}</span>`).join('')}</div></div>`;
  }
  // ---------- Ziele in KE (0.18, Wunsch Oleksii 27.12.): Jahresziel „umsatz_ziel:2026“, eigenes Monatsziel „umsatz_ziel:2026-03“ ----------
  const uZielJahr = (st, y) => uZahl(st['umsatz_ziel:' + y]);
  const uZielEigen = (st, y, m) => uZahl(st[window.Core.monatKey('umsatz_ziel', y, m)]);
  /** Ziel eines Monats (0.19, Wunsch Oleksii 27.12.): eigenes Monatsziel; sonst verteilt sich der Rest des Jahresziels
   *  gleichmäßig auf die Monate ohne eigene Zahl – das Jahresziel bleibt (0 = kein Ziel) */
  const uZielInfo = (st, y) => window.Core.umsatzZiele(st, y);
  const uZielMonat = (st, y, m) => uZielInfo(st, y).monate[m - 1];
  const uZiele = (st, y) => uZielInfo(st, y).monate;
  // ---------- Umsatz-Zeile und Kontakt (0.18): verknüpft = der Name gehört zu genau einem Kontakt ----------
  const uNorm = s => String(s || '').trim().toLowerCase();
  const uNameKontakt = name => { const n = uNorm(name); if (!n) return null; const tr = state.contacts.filter(x => uNorm(x.name) === n); return tr.length === 1 ? tr[0] : null; };
  /** Kontakt zu einer Umsatz-Zeile: gespeicherte Verknüpfung, sonst (Zeilen von vor 0.18) der eine Kontakt mit diesem Namen */
  const uKontakt = u => (u.contact_uid && state.contacts.find(x => x.uid === u.contact_uid)) || uNameKontakt(u.kunde);
  const U_ART = [['', '–', '–', 'Keine Angabe', 'Не указано'], ['neu', 'Neu', 'Новый', 'Neukunde', 'Новый клиент'], ['service', 'Service', 'Сервис', 'Service (Bestandskunde)', 'Сервис (уже клиент)']];
  const uArt = a => U_ART.find(x => x[0] === (a || '')) || U_ART[0];
  const uArtKnopf = u => { const a = uArt(u.art); return `<button class="uart${a[0] ? ' ' + a[0] : ''}" data-art="${a[0]}" data-tip="${esc(`${t(a[3], a[4])} – ${t('antippen zum Wechseln: Neukunde / Service / keine Angabe', 'нажми, чтобы сменить: новый клиент / сервис / не указано')}`)}">${esc(t(a[1], a[2]))}</button>`; };
  const uLinkHtml = c => (c ? `<i class="ulink" data-tip="${esc(t(`Verknüpft mit dem Kontakt „${c.name}“: was policiert ist, wird im Kundenbestand angekreuzt.`, `Связано с контактом «${c.name}»: оформленное отмечается в Kundenbestand.`))}"></i>` : '');
  /** 0.19: die Zeile hat ein Termin im Wochenplan angelegt (Analyse / Beratung / Service) */
  const uTerminHtml = u => (u.quelle === 'termin' ? `<i class="uauto" data-tip="${esc(t('Von selbst angelegt: Termin im Wochenplan mit Analyse, Beratung oder Service. Fällt der Termin weg und ist noch nichts eingetragen, verschwindet die Zeile wieder.', 'Создано автоматически: встреча в Wochenplan с Analyse, Beratung или Service. Если встреча исчезнет, а в строке ещё ничего не внесено, строка тоже исчезнет.'))}">${CAL_SVG}</i>` : '');
  /** 0.19.1 (Wunsch Oleksii 28.12.): am Kunden der Kalender seiner Termine (mit dem Tag im gezeigten Monat) und die Nachrichten –
   *  wie in Kontakt-Potenzial, Kundenbestand und Potenzial FFG. Nur an Zeilen, die mit einem Kontakt verknüpft sind. */
  const uKnoepfe = u => `<button class="termin-btn u-termin${terminAn() ? '' : ' nur-sehen'}${u.quelle === 'termin' ? ' uauto' : ''}" data-termin aria-label="${esc(t('Termine', 'Встречи'))}">${CAL_SVG}<span class="ut-tag"></span></button>`
    + (chatAn() ? `<button class="chat-btn" data-chat aria-label="${esc(t('Nachrichten', 'Сообщения'))}">${CHAT_SVG}</button>` : '');
  const uTdKlasse = (u, c) => `ukunde${c ? ` name-td mit-k${chatAn() ? ' mit-chat' : ''}` : u.quelle === 'termin' ? ' mit-auto' : ''}`;
  const uNachName = (u, c) => `${c ? uKnoepfe(u) : uTerminHtml(u)}${uLinkHtml(c)}`;
  /** Termine des Kontakts im gezeigten Monat (alle, auch vergangene) */
  const uMonatsTermine = (c, y, mo) => { const p = `${y}-${String(mo).padStart(2, '0')}-`; return ((c && c.uid && terminMap[c.uid]) || []).filter(e => e.key.startsWith(p)).sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.von - b.von)); };
  /** Der Termin, den der Knopf zeigt und öffnet: der nächste kommende im Monat, sonst der letzte vergangene */
  const uTerminWahl = l => kuenftig(l)[0] || l[l.length - 1] || null;
  async function uTerminDeko() {
    if (state.view !== 'umsatz') return;
    await terminMapLaden();
    if (state.view !== 'umsatz') return;
    const y = state.year, mo = state.umonth, M = lang === 'ru' ? MONTHS_RU : MONTHS_DE;
    const auto = t('Von selbst angelegt: Termin im Wochenplan mit Analyse, Beratung oder Service. Fällt der Termin weg und ist noch nichts eingetragen, verschwindet die Zeile wieder.', 'Создано автоматически: встреча в Wochenplan с Analyse, Beratung или Service. Если встреча исчезнет, а в строке ещё ничего не внесено, строка тоже исчезнет.');
    document.querySelectorAll('table.utab tbody tr[data-kid]').forEach(tr => {
      const c = zeileKontakt(tr), b = tr.querySelector('.termin-btn'); if (!c || !b) return;
      const im = uMonatsTermine(c, y, mo), e = uTerminWahl(im), kf = kuenftig(terminMap[c.uid]), sonst = kf.filter(x => !im.includes(x));
      b.classList.toggle('hat-termin', !!kf.length);
      b.classList.toggle('vorbei', !!e && istVorbei(e));
      b.querySelector('.ut-tag').textContent = e ? `${e.key.slice(8, 10)}.${e.key.slice(5, 7)}.${im.length > 1 ? ` +${im.length - 1}` : ''}` : '';
      b.classList.toggle('mit-tag', !!e);
      // der Name weicht dem Knopf aus (seine Breite hängt vom Datum ab)
      const td = b.closest('td'), inp = td.querySelector('input.cell');
      if (inp) inp.style.paddingRight = e ? `${Math.ceil(td.clientWidth - b.offsetLeft) + 4}px` : '';
      const teile = [];
      if (im.length) teile.push(terminListeTip(im, t(`Termine im ${M[mo - 1]}`, `Встречи: ${M[mo - 1].toLowerCase()}`)));
      if (sonst.length) teile.push(terminListeTip(sonst, im.length ? t('Weitere geplante Termine', 'Другие запланированные встречи') : t('Geplante Termine', 'Запланированные встречи')));
      if (!im.length && !sonst.length) teile.push(t(`Kein Termin im ${M[mo - 1]}`, `Встреч нет: ${M[mo - 1].toLowerCase()}`));
      teile.push(ansicht ? t('Klicken: alle Termine ansehen (nur ansehen)', 'Нажми: все встречи (только просмотр)')
        : e ? t('Klicken: Termin ansehen, ändern oder verschieben', 'Нажми: посмотреть, изменить или перенести встречу') : t('Klicken: Termin planen', 'Нажми: назначить встречу'));
      if (b.classList.contains('uauto')) teile.push(auto);
      b.dataset.tip = teile.join('\n'); b.dataset.note = '1';
    });
  }
  /** Meldung, nachdem Policiertes in den Kundenbestand übernommen wurde */
  function uKundeMeldung(r) {
    if (!r) return;
    const teile = [];
    if (r.produkte.length) teile.push(t(`${r.produkte.join(', ')} angekreuzt`, `отмечено: ${r.produkte.join(', ')}`));
    if (r.kundeNeu) teile.push(t('jetzt als Kunde markiert', 'теперь отмечен(а) как клиент'));
    toast(`Kundenbestand · ${r.name}: ${teile.join(' · ')}`);
    refreshCounts();
  }
  const MONTHS_RU_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  /** „gilt ab Dezember 2026“ für einen Wert je Monat (Provisionsstufe, Auszahlung) */
  function uGiltText(w) {
    const teil = ym => { const [yy, mm] = ym.split('-').map(Number); return { y: yy, m: mm }; };
    let s;
    if (w.ab) { const a = teil(w.ab); s = t(`gilt ab ${MONTHS_DE[a.m - 1]} ${a.y}`, `действует с ${MONTHS_RU_GEN[a.m - 1]} ${a.y}`); }
    else s = w.bis ? t('gilt', 'действует') : t('gilt für alle Monate', 'действует для всех месяцев');
    if (w.bis) { const b = teil(w.bis), vm = b.m === 1 ? 12 : b.m - 1, vy = b.m === 1 ? b.y - 1 : b.y; s += t(` bis ${MONTHS_DE[vm - 1]} ${vy}`, ` по ${MONTHS_RU[vm - 1].toLowerCase()} ${vy}`); }
    return s;
  }
  /** Liste zum Ankreuzen (alles vorgewählt): gibt die gewählten ids zurück – oder null bei „Abbrechen“.
   *  monate (0.21): [{ year, month }] – dann hat jede Zeile rechts einen Monat zur Wahl (vorgewählt der erste), oben einer für alle;
   *  zurück kommen [{ id, year, month }] */
  function auswahlFragen(titel, text, items, ok, monate) {
    const mName = m => `${t(MONTHS_DE[m.month - 1], MONTHS_RU[m.month - 1])} ${m.year}`;
    const wahl = (attr, name) => `<select class="inp" ${attr} aria-label="${esc(name)}">${monate.map((m, i) => `<option value="${i}">${esc(mName(m))}</option>`).join('')}</select>`;
    return new Promise(res => {
      const box = modal(`<header><b>${esc(titel)}</b><button class="btn small" data-close>✕</button></header>
        <div class="body form"><p style="white-space:pre-line">${esc(text)}</p>
          ${monate && items.length > 1 ? `<div class="ausw-alle"><span>${L('Monat für alle', 'Месяц для всех')}</span>${wahl('data-awalle', t('Monat für alle', 'Месяц для всех'))}</div>` : ''}
          <div class="ausw${monate ? ' mit-monat' : ''}">${items.map(i => { const h2 = `<label class="check"><input type="checkbox" data-aw="${esc(i.id)}" checked><span><b>${esc(i.label)}</b>${i.sub ? ` <small class="muted">${esc(i.sub)}</small>` : ''}</span></label>`; return monate ? `<div class="ausw-z">${h2}${wahl(`data-awm="${esc(i.id)}"`, `${t('Monat', 'Месяц')}: ${i.label}`)}</div>` : h2; }).join('')}</div></div>
        <footer><span class="muted ausw-n" style="margin-right:auto"></span><button class="btn" data-a="nein">${L('Abbrechen', 'Отмена')}</button><button class="btn primary" data-a="ja">${esc(ok)}</button></footer>`, 'mid');
      let fertig = false;
      const fin = v => { if (fertig) return; fertig = true; closeModal(); res(v); };
      const gewaehlt = () => [...box.querySelectorAll('input[data-aw]:checked')].map(i => i.dataset.aw);
      const monatVon = id => [...box.querySelectorAll('select[data-awm]')].find(x => x.dataset.awm === id);
      const alleM = box.querySelector('select[data-awalle]');
      if (monate) {
        box.querySelector('.body').addEventListener('change', e => {
          if (e.target === alleM) box.querySelectorAll('select[data-awm]').forEach(x => { x.value = alleM.value; });
          else if (e.target.matches('select[data-awm]') && alleM) { // unterschiedliche Monate: oben steht nichts
            const w = new Set([...box.querySelectorAll('select[data-awm]')].map(x => x.value)); alleM.selectedIndex = w.size === 1 ? +[...w][0] : -1;
          } else if (e.target.matches('input[data-aw]')) monatVon(e.target.dataset.aw).disabled = !e.target.checked;
        });
      }
      const ja = box.querySelector('[data-a=ja]');
      const zaehlen = () => { const n = gewaehlt().length; box.querySelector('.ausw-n').textContent = t(`${n} von ${items.length} gewählt`, `выбрано ${n} из ${items.length}`); ja.disabled = !n; };
      box.querySelector('.ausw').addEventListener('change', zaehlen); zaehlen();
      ja.onclick = () => fin(monate ? gewaehlt().map(id => Object.assign({ id }, monate[+monatVon(id).value])) : gewaehlt());
      box.querySelector('[data-a=nein]').onclick = () => fin(null);
      box.querySelector('[data-close]').onclick = () => fin(null);
    });
  }
  async function viewUmsatz() {
    const y = state.year, mo = state.umonth;
    const all = await call('listUmsatz', y);
    const st = await call('getSettings');
    const data = MONTHS_DE.map((_, i) => { const r = all.filter(u => u.month === i + 1); return { policiert: r.reduce((a, b) => a + (b.policiert || 0), 0), pot: r.reduce((a, b) => a + (b.pot || 0), 0), npol: r.filter(b => b.policiert > 0).length, npot: r.filter(b => b.pot > 0).length }; });
    const rows = all.filter(u => u.month === mo);
    const sp = data[mo - 1].policiert, spot = data[mo - 1].pot;
    // 0.18: Provisionsstufe und Auszahlung gelten ab einem Monat – vergangene Monate werden nicht mehr umgerechnet
    const wStufe = window.Core.wertFuerMonat(st, 'provisionsstufe', y, mo), wAusz = window.Core.wertFuerMonat(st, 'auszahlung', y, mo);
    const stufe = parseFloat(String(wStufe.wert).replace(',', '.')) || 0, ausz = parseFloat(String(wAusz.wert).replace(',', '.')) || 0;
    // Provision, wenn das ganze Potenzial policiert wird (je Zeile mindestens das schon Policierte)
    const planKe = rows.reduce((a, u) => a + Math.max(u.pot || 0, u.policiert || 0), 0);
    const yearPol = data.reduce((a, b) => a + b.policiert, 0), yearPot = data.reduce((a, b) => a + b.pot, 0);
    const SER = [{ key: 'policiert', cnt: 'npol', de: 'Policiert', ru: 'Оформлено', color: 'var(--s1)' }, { key: 'pot', cnt: 'npot', de: 'Potenzial', ru: 'Потенциал', color: 'var(--s2)' }];
    // ---- Ziele (0.18) ----
    const zJahr = uZielJahr(st, y), zEigen = uZielEigen(st, y, mo), zMonat = uZielMonat(st, y, mo);
    const cy = now.getFullYear(), cm = now.getMonth() + 1;
    const restMonate = y < cy ? 0 : y > cy ? 12 : 13 - cm, abMonat = y > cy ? 1 : cm;
    const fehltJahr = Math.max(0, uRund(zJahr - yearPol)), fehltMonat = Math.max(0, uRund(zMonat - sp));
    const zielD = !zJahr ? t('Jahresziel in KE eintragen', 'Впиши цель на год в KE')
      : !fehltJahr ? t(`erreicht ${Math.round(yearPol / zJahr * 100)} % · Ziel geschafft`, `выполнено ${Math.round(yearPol / zJahr * 100)} % · цель достигнута`)
        : t(`erreicht ${Math.round(yearPol / zJahr * 100)} % · fehlt ${fmt(fehltJahr)} KE`, `выполнено ${Math.round(yearPol / zJahr * 100)} % · не хватает ${fmt(fehltJahr)} KE`);
    const zSpanne = abMonat >= 12 ? MON()[11] : `${MON()[abMonat - 1]}–${MON()[11]}`;
    const zielD2 = zJahr && fehltJahr && restMonate ? t(`noch ${fmt(uRund(fehltJahr / restMonate))} KE pro Monat (${zSpanne})`, `ещё по ${fmt(uRund(fehltJahr / restMonate))} KE в месяц (${zSpanne})`) : '';
    // 0.19: von Hand gesetzte Monate und was für die übrigen bleibt
    const zi = uZielInfo(st, y);
    const zielD3 = !zJahr || !zi.anzahlEigen ? ''
      : zi.ueber ? t(`Monatsziele von Hand: ${fmt(zi.summeEigen)} KE – ${fmt(zi.ueber)} über dem Jahresziel`, `Месячные цели вручную: ${fmt(zi.summeEigen)} KE – на ${fmt(zi.ueber)} больше цели на год`)
        : zi.anzahlEigen >= 12 ? t(`alle 12 Monate von Hand: ${fmt(zi.summeEigen)} KE`, `все 12 месяцев вручную: ${fmt(zi.summeEigen)} KE`)
          : t(`von Hand: ${zi.anzahlEigen} ${zi.anzahlEigen === 1 ? 'Monat' : 'Monate'} (${fmt(zi.summeEigen)} KE) · übrige ${12 - zi.anzahlEigen} je ${fmt(zi.auto)} KE`, `вручную: месяцев ${zi.anzahlEigen} (${fmt(zi.summeEigen)} KE) · остальные ${12 - zi.anzahlEigen} по ${fmt(zi.auto)} KE`);
    // ---- Neukunden und Service (0.18) ----
    const nachArt = liste => { const o = { neu: { pol: 0, pot: 0 }, service: { pol: 0, pot: 0 }, '': { pol: 0, pot: 0 } }; for (const u of liste) { const a = o[u.art || ''] || o['']; a.pol += u.policiert || 0; a.pot += u.pot || 0; } return o; };
    const artM = nachArt(rows), artJ = nachArt(all);
    const artZeile = (k, de, ru) => `<tr${k ? '' : ' class="muted"'} data-artz="${k || 'ohne'}"><td>${L(de, ru)}</td><td style="text-align:right">${artM[k].pol ? fmt(artM[k].pol) : ''}</td><td style="text-align:right">${artM[k].pot ? fmt(artM[k].pot) : ''}</td><td style="text-align:right">${artJ[k].pol ? fmt(artJ[k].pol) : ''}</td></tr>`;
    const artPanel = () => `<div class="panel" id="uArtPanel"><h3>${L('Neukunden und Service', 'Новые клиенты и сервис')} <small>KE</small></h3>
      <table class="grid uarttab" style="min-width:0"><thead><tr><th></th><th style="text-align:right">${L('Policiert', 'Оформлено')} ${esc(MON()[mo - 1])}</th><th style="text-align:right">${L('Pot.', 'Потенц.')} ${esc(MON()[mo - 1])}</th><th style="text-align:right">${L('Policiert', 'Оформлено')} ${y}</th></tr></thead>
      <tbody>${artZeile('neu', 'Neukunden', 'Новые клиенты')}${artZeile('service', 'Service', 'Сервис')}${artJ[''].pol || artJ[''].pot ? artZeile('', 'ohne Angabe', 'не указано') : ''}</tbody></table>
      <p class="muted" style="font-size:11px;margin:8px 0 0">${esc(t('In der Tabelle bei „Art“ wählen: Neu oder Service.', 'В таблице в колонке «Вид» выбери: новый или сервис.'))}</p></div>`;
    // ---- offenes Potenzial dieses Monats → nächster Monat (0.18) ----
    const offen = rows.map(u => ({ u, off: window.Core.umsatzOffen(u) })).filter(x => x.off.summe > 0);
    const offenSumme = uRund(offen.reduce((a, x) => a + x.off.summe, 0));
    // Zielmonate (0.21): der nächste Monat (vorgewählt) und die folgenden, bis ein Jahr voraus – aber nur Jahre, die sich hier öffnen lassen
    const zielMonate = Array.from({ length: 12 }, (_, i) => ({ year: y + Math.floor((mo + i) / 12), month: (mo + i) % 12 + 1 })).filter((m, i) => !i || m.year <= now.getFullYear() + 1);
    const giltZeile = (key, w) => `<small class="kv-ab" data-gilt="${key}">${esc(uGiltText(w))}${w.ab ? ` · <button class="lnk" data-alle="${key}">${esc(t('für alle Monate', 'для всех месяцев'))}</button>` : ''}</small>`;
    $('#main').innerHTML = `
      ${head('Umsatzplanung', 'Планирование оборота', 'Pro Monat: Kunde, policierte Einheiten und Potenzial. Das Jahr auf einen Blick oben.', 'По месяцам: клиент, оформленные единицы (Einheiten) и потенциал. Весь год — на графике сверху.', yearSel())}
      <div class="cards">
        <div class="card uziel-card"><div class="k">${L('Ziel', 'Цель')} ${y}, KE</div><div class="v"><input class="inp uziel-inp" id="zielJahr" inputmode="decimal" value="${zJahr ? esc(fmt(zJahr)) : ''}" placeholder="–" aria-label="${esc(t('Jahresziel in KE', 'Цель на год в KE'))}"></div><div class="d" id="zielJahrD">${esc(zielD)}${zielD2 ? `<br>${esc(zielD2)}` : ''}${zielD3 ? `<br><span class="uziel-hand${zi.ueber ? ' ueber' : ''}" id="zielHand">${esc(zielD3)}</span>` : ''}</div></div>
        <div class="card"><div class="k">${L('Policiert', 'Оформлено')} ${y}</div><div class="v">${fmt(yearPol)}</div><div class="d">${esc(t('Einheiten', 'единиц (Einheiten)'))}</div></div>
        <div class="card"><div class="k">${L('Potenzial', 'Потенциал')} ${y}</div><div class="v">${fmt(yearPot)}</div><div class="d">${esc(t('noch offen: ', 'ещё открыто: '))}${fmt(Math.max(0, yearPot - yearPol))}</div></div>
        <div class="card"><div class="k">${L('Quote policiert / Pot.', 'Доля оформлено / потенциал')}</div><div class="v">${yearPot ? Math.round(yearPol / yearPot * 100) : 0} %</div><div class="d">${esc(t('über alle Monate', 'за все месяцы'))}</div></div>
      </div>
      <div class="panel" style="margin-bottom:12px">${monthChart(data, SER, y === now.getFullYear() ? now.getMonth() + 1 : 0, { ziel: uZiele(st, y) })}</div>
      <div class="tabs">${MONTHS_DE.map((_, i) => `<button class="${i + 1 === mo ? 'on' : ''}" data-m="${i + 1}"${tipA(MONTHS_DE[i], MONTHS_RU[i])}>${esc(mon(i))}</button>`).join('')}</div>
      <div class="toolbar uziel">
        <label class="uziel-m"><b>${L('Ziel', 'Цель')} ${esc(mon(mo - 1))}</b><input class="inp" id="zielMonat" inputmode="decimal" value="${zEigen ? esc(fmt(zEigen)) : ''}" placeholder="${zMonat ? esc(fmt(zMonat)) : '–'}" data-tip="${esc(t('Eigene Zahl = Ziel für diesen Monat; das Jahresziel bleibt, der Rest verteilt sich neu auf die Monate ohne eigene Zahl. Leer = dieser Monat bekommt wieder seinen Anteil am Rest.', 'Своя цифра = цель на этот месяц; цель на год остаётся, остаток заново делится между месяцами без своей цифры. Пусто = месяц снова получает свою долю остатка.'))}"> KE</label>${zEigen ? `<span class="uziel-eigen"${tipA('Von Hand eingetragen', 'Введено вручную')}>${esc(t('von Hand', 'вручную'))}</span>` : zJahr && zi.anzahlEigen ? `<span class="uziel-eigen auto"${tipA('Aus dem Jahresziel berechnet', 'Рассчитано из цели на год')}>${esc(t('berechnet', 'рассчитано'))}</span>` : ''}
        <span class="uziel-ist">${esc(t('policiert', 'оформлено'))} <b>${fmt(sp)}</b>${zMonat ? ` · ${fehltMonat ? `${esc(t('fehlt', 'не хватает'))} <b>${fmt(fehltMonat)}</b>` : `<b class="gut">${esc(t('Ziel geschafft', 'цель достигнута'))}</b>`}` : ''}</span>
        ${zMonat ? `<div class="progress" data-tip="${fmt(sp)} / ${fmt(zMonat)} KE"><div style="width:${Math.min(100, sp / zMonat * 100)}%"></div></div>` : ''}
        ${offenSumme ? `<button class="btn small" id="uVor" style="margin-left:auto" data-tip="${esc(t(`Was geplant, aber nicht policiert ist (${fmt(offenSumme)} KE), in einen anderen Monat übertragen – je Zeile wählbar`, `Перенести на другой месяц то, что запланировано, но не оформлено (${fmt(offenSumme)} KE); месяц выбирается для каждой сделки`))}">${esc(t('Offenes Potenzial übertragen', 'Перенести открытый потенциал'))} →</button>` : ''}
      </div>
      <div class="umsgrid" style="display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:12px;align-items:start">
        <div class="tablewrap"><table class="grid utab" style="min-width:0"><thead><tr><th class="nr">#</th><th><span class="tr" data-tip="${esc(t('Namen aus der Liste wählen: die Zeile ist dann mit dem Kontakt verknüpft (grüner Punkt), Policiertes wird im Kundenbestand angekreuzt.', 'Выбери имя из списка: строка связывается с контактом (зелёная точка), оформленное отмечается в Kundenbestand.'))}">${esc(t('Kunde', 'Клиент'))}</span></th><th class="c">${L('Art', 'Вид')}</th><th style="text-align:right">${L('Policiert, KE', 'Оформлено, KE')}</th><th style="text-align:right">${L('Pot., KE', 'Потенциал, KE')}</th><th></th></tr></thead>
          <tbody>${rows.map((u, i) => { const c = uKontakt(u); return `<tr data-id="${u.id}"${c ? ` data-kid="${c.id}"` : ''}><td class="nr">${i + 1}</td><td class="${uTdKlasse(u, c)}"><input class="cell" data-u="kunde" value="${esc(u.kunde)}" list="allc">${uNachName(u, c)}</td><td class="c">${uArtKnopf(u)}</td><td class="ucell">${uKnopf(u, 'pol')}</td><td class="ucell">${uKnopf(u, 'pot')}</td><td>${delBtn('data-delu')}</td></tr>`; }).join('')}</tbody>
          <tfoot><tr><td></td><td><button class="btn small" id="uAdd">+ ${L('Zeile', 'Строка')}</button> &nbsp;${esc(t('Summe', 'Итого'))} ${esc(mon(mo - 1))}</td><td></td><td style="text-align:right">${fmt(sp)}</td><td style="text-align:right">${fmt(spot)}</td><td></td></tr></tfoot></table></div>
        <div class="uspalte">
        <div class="panel"><h3>${L('Abrechnung', 'Расчёт')} ${esc(mon(mo - 1))}</h3>
          <div class="kv"><label>${L('Provisionsstufe', 'Ступень провизии')}</label><input class="inp" data-s="provisionsstufe" value="${esc(wStufe.wert)}">${giltZeile('provisionsstufe', wStufe)}
            <label>${L('Auszahlung %', 'Выплата %')}</label><input class="inp" data-s="auszahlung" value="${esc(wAusz.wert)}">${giltZeile('auszahlung', wAusz)}
            <span>${L('Gesamt policiert, KE', 'Всего оформлено, KE')}</span><span class="res">${fmt(sp)}</span>
            <span>${L('Provision, €', 'Провизия, €')}</span><span class="res" id="uProv">${fmt(sp * stufe * ausz / 100)} €</span>
            <span data-tip="${esc(t('Wenn das ganze Potenzial dieses Monats policiert wird', 'Если оформить весь потенциал этого месяца'))}">${esc(t('Bei vollem Potenzial, €', 'При полном потенциале, €'))}</span><span class="res plan" id="uProvPlan">${fmt(planKe * stufe * ausz / 100)} €</span></div>
          <p class="muted" style="font-size:11px;margin-bottom:0">${esc(t('Formel wie im Excel: KE × Stufe × Auszahlung % / 100. Eine neue Stufe gilt ab dem gewählten Monat, frühere Monate bleiben.', 'Формула как в Excel: KE × ступень × выплата % / 100. Новая ступень действует с выбранного месяца, прежние месяцы не меняются.'))}</p></div>
        ${artPanel()}
        ${uProdPanel(rows, mo)}
        </div>
      </div>
      <datalist id="allc">${state.contacts.map(c => `<option value="${esc(c.name)}">`).join('')}</datalist>`;
    bindYear(viewUmsatz);
    document.querySelectorAll('.tabs [data-m]').forEach(b => b.onclick = () => { state.umonth = +b.dataset.m; viewUmsatz(); });
    chatDeko(); chatLaden(); uTerminDeko(); // 0.19.1: Nachrichten und Kalender am Kunden
    if (uMarke) { // 0.19.1: gerade aus einem Termin gekommen → die Zeile des Kunden zeigen
      const mk = state.contacts.find(x => x.uid === uMarke); uMarke = '';
      const tr = mk ? document.querySelector(`.utab tbody tr[data-kid="${mk.id}"]`) : null;
      if (tr) { tr.classList.add('u-neu'); tr.scrollIntoView({ block: 'nearest' }); setTimeout(() => tr.classList.remove('u-neu'), 2500); }
    }
    // 0.19 (Wunsch Oleksii 27.12.): „+ Zeile“ öffnet die Kundenauswahl (Suche, Sortierung); die Zeile ist dann gleich verknüpft
    $('#uAdd').onclick = async () => {
      const schon = new Set(rows.map(u => { const c = uKontakt(u); return c ? c.uid : ''; }).filter(Boolean));
      const c = await kundeWaehlen({ titel: t(`Kunde für ${MONTHS_DE[mo - 1]} ${y} auswählen`, `Выбрать клиента на ${MONTHS_RU[mo - 1].toLowerCase()} ${y}`), frei: t('Zeile ohne Kontakt', 'Строка без контакта'), schon, schonText: t(`steht schon im ${MONTHS_DE[mo - 1]}`, 'уже есть в этом месяце') });
      if (!c) return;
      if (c.frei) { await call('saveUmsatz', { year: y, month: mo, kunde: '', policiert: 0, pot: 0, produkte: '' }); await viewUmsatz(); const ins = document.querySelectorAll('[data-u="kunde"]'); if (ins.length) ins[ins.length - 1].focus(); return; }
      const id = await call('saveUmsatz', { year: y, month: mo, kunde: c.name, contact_uid: c.uid, art: await call('umsatzArtFuer', c.uid), policiert: 0, pot: 0, produkte: '' });
      await viewUmsatz();
      const tr = document.querySelector(`.utab tbody tr[data-id="${id}"]`);
      if (tr) { tr.classList.add('u-neu'); tr.scrollIntoView({ block: 'nearest' }); setTimeout(() => tr.classList.remove('u-neu'), 1800); }
    };
    // Ziele: leer = kein eigenes Ziel
    const zielSpeichern = async (key, el, monat) => {
      const v = uZahl(el.value); if (v) await call('saveSetting', key, v); else await call('deleteSetting', key);
      if (monat) { // 0.19: sagen, was die Eingabe für die übrigen Monate bedeutet
        const z2 = uZielInfo(await call('getSettings'), y), rest = 12 - z2.anzahlEigen;
        if (z2.jahr && z2.ueber) toast(t(`Monatsziele von Hand liegen ${fmt(z2.ueber)} KE über dem Jahresziel ${fmt(z2.jahr)}.`, `Месячные цели вручную на ${fmt(z2.ueber)} KE больше цели на год ${fmt(z2.jahr)}.`));
        else if (z2.jahr && rest > 0) toast(t(`Jahresziel ${fmt(z2.jahr)} KE bleibt. Die ${rest} Monate ohne eigene Zahl: je ${fmt(z2.auto)} KE.`, `Цель на год ${fmt(z2.jahr)} KE остаётся. Месяцы без своей цифры (${rest}): по ${fmt(z2.auto)} KE.`));
      }
      viewUmsatz();
    };
    $('#zielJahr').onchange = e => zielSpeichern('umsatz_ziel:' + y, e.target);
    $('#zielMonat').onchange = e => zielSpeichern(window.Core.monatKey('umsatz_ziel', y, mo), e.target, true);
    // Stufe / Auszahlung: gilt ab diesem Monat
    document.querySelectorAll('[data-s]').forEach(i => i.onchange = async () => { await call('saveMonatswert', i.dataset.s, y, mo, i.value); viewUmsatz(); });
    document.querySelectorAll('[data-alle]').forEach(b => b.onclick = async () => {
      const key = b.dataset.alle, w = key === 'provisionsstufe' ? wStufe : wAusz, was = key === 'provisionsstufe' ? t('Provisionsstufe', 'Ступень провизии') : t('Auszahlung %', 'Выплата %');
      const ok = await bestaetigen(t('Für alle Monate übernehmen?', 'Применить ко всем месяцам?'),
        t(`${was} ${w.wert} gilt dann für alle Monate – auch für die vergangenen. Deren Provision wird damit neu berechnet.`, `${was} ${w.wert} будет действовать для всех месяцев, в том числе прошедших. Их провизия пересчитается.`),
        t('Für alle Monate', 'Для всех месяцев'), true);
      if (!ok) return;
      await call('saveGrundwert', key, w.wert); viewUmsatz();
    });
    const vor = $('#uVor');
    if (vor) vor.onclick = async () => {
      const teile = x => Object.entries(x.off.produkte).map(([k, v]) => `${k} ${fmt(v)}`).concat(x.off.rest ? [`${t('ohne Produkt', 'без продукта')} ${fmt(x.off.rest)}`] : []).join(' · ');
      const mName = m => `${t(MONTHS_DE[m.month - 1], MONTHS_RU[m.month - 1])} ${m.year}`;
      const wahl = await auswahlFragen(t('Offenes Potenzial übertragen', 'Перенести открытый потенциал'),
        t(`Geplant, aber im ${MONTHS_DE[mo - 1]} nicht policiert. Der offene Rest wandert in den gewählten Monat; was policiert ist, bleibt im ${MONTHS_DE[mo - 1]}. Das Potenzial wird dadurch nicht doppelt gezählt.`,
          `Запланировано, но в месяце «${MONTHS_RU[mo - 1]}» не оформлено. Открытый остаток переходит в выбранный месяц; оформленное остаётся на месте. Потенциал при этом не считается дважды.`),
        offen.map(x => ({ id: x.u.id, label: `${x.u.kunde || t('ohne Namen', 'без имени')} – ${fmt(x.off.summe)} KE`, sub: teile(x) })), t('Übertragen', 'Перенести'), zielMonate);
      if (!wahl || !wahl.length) return;
      const r = await call('addUmsatzUebertrag', wahl.map(w => ({ id: +w.id, year: w.year, month: w.month })));
      const wohin = r.ziele.map(z => mName(z) + (r.ziele.length > 1 ? ` (${fmt(z.ke)} KE)` : '')).join(', ');
      toast(t(`Übertragen: ${r.zeilen} ${r.zeilen === 1 ? 'Zeile' : 'Zeilen'}, ${fmt(r.ke)} KE → ${wohin}`, `Перенесено: строк ${r.zeilen}, ${fmt(r.ke)} KE → ${wohin}`));
      viewUmsatz();
    };
    const tb = $('#main .utab tbody');
    tb.addEventListener('change', async e => {
      const i = e.target.closest('[data-u]'); if (!i) return;
      const tr = i.closest('tr'), id = +tr.dataset.id, u = rows.find(r => r.id === id);
      if (i.dataset.u !== 'kunde') { await call('saveUmsatz', { id, [i.dataset.u]: parseFloat(String(i.value).replace(',', '.')) || 0 }); viewUmsatz(); return; }
      // Name: gehört er zu genau einem Kontakt, wird die Zeile verknüpft. Art beim ersten Mal nach den Daten (0.19, Wunsch
      // Oleksii 27.12.): hat der Kunde schon ein Produkt → Service, sonst Neu
      const c = uNameKontakt(i.value), upd = { id, kunde: i.value, contact_uid: c ? c.uid : '' };
      if (c && u && !u.art) upd.art = await call('umsatzArtFuer', c.uid);
      await call('saveUmsatz', upd);
      if (u) Object.assign(u, upd);
      // Zeile an Ort und Stelle auffrischen (das Feld, in das gerade gewechselt wird, bleibt)
      const td = i.closest('td');
      td.querySelectorAll('.ulink, .uauto, .termin-btn, .chat-btn').forEach(x => x.remove());
      ['hat-chat', 'chat-neu', 'chat-offen', 'chat-ok'].forEach(k => td.classList.remove(k)); delete td.dataset.tip; delete td.dataset.note;
      if (c) tr.dataset.kid = c.id; else delete tr.dataset.kid;
      td.className = uTdKlasse(u || upd, c);
      i.insertAdjacentHTML('afterend', uNachName(u || upd, c));
      if (c) { chatDeko(); uTerminDeko(); }
      if (upd.art && u) { tr.querySelector('.uart').outerHTML = uArtKnopf(u); artNeu(); }
      if (c) uKundeMeldung(await call('setKundeAusUmsatz', id));
    });
    const artNeu = () => { const p = $('#uArtPanel'); if (!p) return; Object.assign(artM, nachArt(rows)); Object.assign(artJ, nachArt(all)); p.outerHTML = artPanel(); };
    tb.addEventListener('click', async e => {
      // 0.19.1: Kalender und Nachrichten am Kunden
      const kz = e.target.closest('tr[data-kid]'), kc = kz ? zeileKontakt(kz) : null;
      if (kc && e.target.closest('[data-termin]')) {
        const im = uMonatsTermine(kc, y, mo), e0 = uTerminWahl(im);
        openTermin(kc, e0 ? { termin: e0 } : { datum: `${y}-${String(mo).padStart(2, '0')}-01` }); // ohne Termin im Monat: neuer Termin, Vorschlag im gezeigten Monat
        return;
      }
      if (kc && (e.target.closest('[data-chat]') || e.target.matches('td.hat-chat'))) { openChat(kc); return; }
      const a = e.target.closest('[data-art]');
      if (a) {
        const tr = a.closest('tr'), u = rows.find(r => r.id === +tr.dataset.id); if (!u) return;
        const neu = U_ART[(U_ART.findIndex(x => x[0] === (u.art || '')) + 1) % U_ART.length][0];
        await call('saveUmsatz', { id: u.id, art: neu });
        u.art = neu; a.outerHTML = uArtKnopf(u); artNeu();
        return;
      }
      const k = e.target.closest('[data-up]');
      if (k) { const tr = k.closest('tr'), u = rows.find(r => r.id === +tr.dataset.id); if (u) openUmsatzProdukte(Object.assign({}, u, { kunde: tr.querySelector('[data-u=kunde]').value }), k.dataset.up); return; }
      const d = e.target.closest('[data-delu]'); if (d) armDelete(d, async () => { await call('deleteUmsatz', +d.closest('tr').dataset.id); viewUmsatz(); });
    });
  }
  // ---------- Umsatz nach Produkten (0.13) ----------
  const uProd = u => window.Core.umsatzProdukte(u);
  const uSumme = o => Object.values(o).reduce((a, b) => a + (+b || 0), 0);
  const uRund = v => Math.round(v * 100) / 100;
  const uZahl = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return n > 0 ? uRund(n) : 0; };
  const uRest = (u, art) => Math.max(0, uRund(((art === 'pol' ? u.policiert : u.pot) || 0) - uSumme(uProd(u)[art])));
  function uKnopf(u, art) {
    const tot = (art === 'pol' ? u.policiert : u.pot) || 0, p = uProd(u)[art], rest = uRest(u, art);
    const teile = Object.entries(p).map(([k, v]) => `${k} ${fmt(v)}`);
    if (teile.length && rest > 0) teile.push(t('ohne Produkt ', 'без продукта ') + fmt(rest));
    return `<button class="ubtn" data-up="${art}"${tipA('Nach Produkten eintragen', 'Внести по продуктам')}><b>${tot ? fmt(tot) : `<span class="leer">+ KE</span>`}</b>${teile.length ? `<small>${esc(teile.join(' · '))}</small>` : ''}</button>`;
  }
  function uProdPanel(rows, mo) {
    const sum = { pol: {}, pot: {} }, rest = { pol: 0, pot: 0 };
    for (const u of rows) for (const art of ['pol', 'pot']) { for (const [k, v] of Object.entries(uProd(u)[art])) sum[art][k] = (sum[art][k] || 0) + v; rest[art] += uRest(u, art); }
    const namen = window.Core.PRODUCT_GROUPS.flatMap(g => g.items).filter(p => sum.pol[p] || sum.pot[p]);
    if (!namen.length) return `<div class="panel"><h3>${L('Nach Produkten', 'По продуктам')} ${esc(mon(mo - 1))}</h3><p class="muted small" style="margin:0">${esc(t('Tippe in der Tabelle auf eine Zahl bei „Policiert“ oder „Pot.“ und trag die KE je Produkt ein.', 'Нажми в таблице на число в «Оформлено» или «Потенциал» и впиши KE по каждому продукту.'))}</p></div>`;
    return `<div class="panel"><h3>${L('Nach Produkten', 'По продуктам')} ${esc(mon(mo - 1))}</h3>
      <table class="grid uptab" style="min-width:0"><thead><tr><th>${L('Produkt', 'Продукт')}</th><th style="text-align:right">${L('Policiert', 'Оформлено')}</th><th style="text-align:right">${L('Pot.', 'Потенц.')}</th></tr></thead>
      <tbody>${namen.map(p => `<tr><td>${esc(p)}</td><td style="text-align:right">${sum.pol[p] ? fmt(sum.pol[p]) : ''}</td><td style="text-align:right">${sum.pot[p] ? fmt(sum.pot[p]) : ''}</td></tr>`).join('')}
      ${rest.pol || rest.pot ? `<tr class="muted"><td>${esc(t('ohne Produkt', 'без продукта'))}</td><td style="text-align:right">${rest.pol ? fmt(rest.pol) : ''}</td><td style="text-align:right">${rest.pot ? fmt(rest.pot) : ''}</td></tr>` : ''}</tbody></table></div>`;
  }
  function openUmsatzProdukte(u, art) {
    const P = uProd(u), werte = Object.assign({}, P[art]);
    const titel = art === 'pol' ? t('Policiert', 'Оформлено') : t('Potenzial', 'Потенциал');
    const zahlIn = v => (v ? String(v).replace('.', lang === 'ru' || lang === 'de' ? ',' : '.') : '');
    // Gegenseite klein daneben: im Fenster „Policiert“ das Geplante, im Fenster „Potenzial“ das schon Policierte
    const ander = art === 'pol' ? 'pot' : 'pol', AW = P[ander], aRest = uRest(u, ander), aSumme = uRund(uSumme(AW) + aRest);
    const aText = ander === 'pot' ? t('geplant', 'запланировано') : t('schon policiert', 'уже оформлено');
    const chip = v => (v ? `<i class="upx ${ander}" title="${esc(aText)}">${esc(fmt(v))}</i>` : '');
    const zeile = (p, wert, label, gegen) => `<label class="upr${wert ? ' on' : ''}"><span>${esc(label || p)}</span>${chip(gegen)}<input class="inp num" inputmode="decimal" data-p="${esc(p)}" value="${esc(zahlIn(wert))}" placeholder="–"></label>`;
    // Gruppen als kleine Karten, auf 3 etwa gleich hohe Spalten verteilt (Reihenfolge bleibt wie im Kundenbestand)
    const karte = (g, i) => `<div class="upg" data-g="${i}"><h4><span>${esc(t(g.group, g.ru))}</span><b class="ugs">${chip(uRund(g.items.reduce((a, p) => a + (AW[p] || 0), 0)))}<em></em></b></h4>${g.items.map(p => zeile(p, werte[p], '', AW[p])).join('')}</div>`;
    // 0.17: die Kooperationspartner (Enpal, Falc, PlanetHome, FK - BKV, Teleson) stehen hier zusammen in einer Karte, damit das Fenster kompakt bleibt
    const alleG = window.Core.PRODUCT_GROUPS, koop = alleG.filter(g => g.koop);
    const gruppen = alleG.filter(g => !g.koop).concat(koop.length ? [{ group: 'Kooperationspartner', ru: 'Партнёрские компании', items: koop.flatMap(g => g.items) }] : []), hoehe = g => g.items.length + 1.5;
    // Karten der Reihe nach auf die Spalten verteilen, so dass die höchste Spalte möglichst niedrig bleibt (mit Kooperationspartnern 4 Spalten)
    const hs = gruppen.map(hoehe), nSp = koop.length ? 4 : 3;
    const passt = grenze => { let n = 1, h = 0; for (const x of hs) { if (x > grenze) return false; if (h + x > grenze) { n++; h = 0; } h += x; } return n <= nSp; };
    const summen = []; for (let i = 0; i < hs.length; i++) { let a = 0; for (let j = i; j < hs.length; j++) summen.push(a += hs[j]); }
    const grenze = summen.sort((a, b) => a - b).find(passt), spalten = [{ h: 0, html: '' }];
    gruppen.forEach((g, i) => {
      let sp = spalten[spalten.length - 1];
      if (sp.h && sp.h + hs[i] > grenze) spalten.push(sp = { h: 0, html: '' });
      sp.h += hs[i]; sp.html += karte(g, i);
    });
    spalten.reduce((a, b) => (b.h <= a.h ? b : a)).html += `<div class="upg rest"><h4><span>${esc(t('Ohne Produkt', 'Без продукта'))}</span></h4>${zeile('', uRest(u, art), t('Nicht zugeordnet', 'Не распределено'), aRest)}</div>`;
    const box = modal(`<header><b>${esc(titel)} · ${esc(u.kunde || t('ohne Namen', 'без имени'))} · ${esc(mon(u.month - 1))}</b><button class="btn small" data-close>✕</button></header>
      <div class="body">
        <div class="uphint"><p>${esc(art === 'pol' ? t('KE je policiertem Produkt eintragen, leer = nicht dabei.', 'Впиши KE по каждому оформленному продукту, пусто = не входит.') : t('Geplante KE je Produkt eintragen, leer = nicht dabei.', 'Впиши планируемые KE по каждому продукту, пусто = не входит.'))}</p>
        ${aSumme ? `<span class="uplg"><i class="upx ${ander}">KE</i> = ${esc(aText)}</span>` : ''}
        ${art === 'pol' && Object.keys(P.pot).length ? `<button class="btn small" data-a="vonpot">${L('Aus Potenzial übernehmen', 'Взять из потенциала')}</button>` : ''}</div>
        <div class="uprod">${spalten.map(sp => `<div class="upcol">${sp.html}</div>`).join('')}</div>
      </div>
      <footer><span class="usum" style="margin-right:auto">${esc(t('Summe', 'Итого'))}: <b></b> KE${aSumme ? ` <span class="usum2 ${ander}">· ${esc(aText)}: ${esc(fmt(aSumme))} KE</span>` : ''}</span><button class="btn" data-close>${L('Abbrechen', 'Отмена')}</button><button class="btn primary" data-a="save">${L('Speichern', 'Сохранить')}</button></footer>`, 'mid');
    box.classList.add('upbox'); if (spalten.length > 3) box.classList.add('breit');
    const ins = [...box.querySelectorAll('input[data-p]')];
    const neu = () => { const o = {}; let rest = 0; for (const i of ins) { const v = uZahl(i.value); if (i.dataset.p) { if (v) o[i.dataset.p] = v; } else rest = v; } return { o, rest }; };
    const summe = () => { const n = neu(); box.querySelector('.usum b').textContent = fmt(uSumme(n.o) + n.rest); ins.forEach(i => i.closest('.upr').classList.toggle('on', uZahl(i.value) > 0)); gruppen.forEach((g, i) => { const gs = uRund(g.items.reduce((a, p) => a + (n.o[p] || 0), 0)); box.querySelector(`.upg[data-g="${i}"] em`).textContent = gs ? fmt(gs) : ''; }); };
    box.querySelector('.uprod').addEventListener('input', summe); summe();
    const vp = box.querySelector('[data-a=vonpot]');
    if (vp) vp.onclick = () => { for (const i of ins) if (i.dataset.p) i.value = zahlIn(P.pot[i.dataset.p] || ''); summe(); };
    box.querySelector('[data-a=save]').onclick = async () => {
      const n = neu(), produkte = Object.assign({}, P, { [art]: n.o });
      try {
        const kc = uKontakt(u); // 0.18: verknüpfter Kontakt – Policiertes wird im Kundenbestand angekreuzt
        await call('saveUmsatz', Object.assign({ id: u.id, produkte, [art === 'pol' ? 'policiert' : 'pot']: uRund(uSumme(n.o) + n.rest) }, kc ? { contact_uid: kc.uid } : {}));
        closeModal();
        if (kc && art === 'pol') uKundeMeldung(await call('setKundeAusUmsatz', u.id));
        viewUmsatz();
      } catch (e) { /* call() zeigt die Meldung (z. B. nur ansehen) */ }
    };
  }

  // =====================================================================
  // Wochenplan – „Plane deine Woche in festen Blöcken“ (Karriere Start 2026, S. 18)
  // =====================================================================
  // 0.15: nur noch diese 8 Blöcke zur Auswahl (Wunsch Oleksii 15.12.2026), kräftige Farben
  const WP_COLORS = { frei: '#8ccfff', sport: '#ff6b6b', termine: '#ffe600', buero: '#cfa3ff', pause: '#ff8fc8', orga: '#ffa94d', unternehmer: '#69db7c', ausbildung: '#22c3d6', alt: '#dcdcdc' };
  const WP = [
    { k: 'frei', c: 'frei', de: 'Frei / Privat', ru: 'Свободно / личное' },
    { k: 'sport', c: 'sport', de: 'Sport', ru: 'Спорт' },
    { k: 'termine', c: 'termine', de: 'Termin', ru: 'Встреча' },
    { k: 'buero', c: 'buero', de: 'Büroarbeit', ru: 'Офисная работа' },
    { k: 'pause', c: 'pause', de: 'Pause', ru: 'Перерыв' },
    { k: 'orga', c: 'orga', de: 'Orga', ru: 'Организационное собрание' },
    { k: 'unternehmer', c: 'unternehmer', de: 'Unternehmer\u00adstunde', ru: 'Час предпринимателя' },
    { k: 'ausbildung', c: 'ausbildung', de: 'Ausbildung', ru: 'Обучение' },
  ];
  // Blöcke bis 0.14 – nicht mehr wählbar, alte Wochen zeigen sie weiter (grau), damit nichts verloren geht
  const WP_ALT = [
    { k: 'morgen', de: 'Morgenroutine', ru: 'Утренняя рутина' }, { k: 'meeting', de: 'Wochenstart Meeting', ru: 'Встреча начала недели' },
    { k: 'konzepte', de: 'Konzepte', ru: 'Концепции' }, { k: 'fach', de: 'Fachschulung', ru: 'Профобучение' }, { k: 'training', de: 'Training', ru: 'Тренинг' },
    { k: 'schulung', de: 'Schulung', ru: 'Обучение' }, { k: 'planung', de: 'Ausbildung/Planung', ru: 'Образование/планирование' },
    { k: 'akquise', de: 'Akquise', ru: 'Привлечение клиентов' }, { k: 'partner', de: 'Partnergewinnung', ru: 'Поиск партнёров' },
    { k: 'vm', de: 'VM Schulung', ru: 'Обучение VM' }, { k: 'vba', de: 'VBA Schulung', ru: 'Обучение VBA' }, { k: 'abend', de: 'Abendroutine', ru: 'Вечерняя рутина' },
  ].map(x => Object.assign(x, { c: 'alt', alt: true }));
  const wpBy = k => WP.find(x => x.k === k) || WP_ALT.find(x => x.k === k);
  const wpName = p => t(p.de, p.ru).replace(/\u00ad/g, '');
  const WP_ROWS = ['Vor 09:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', 'Nach 20:00'];
  const wpRow = i => (i === 0 ? t('Vor 09:00', 'До 09:00') : i === 12 ? t('Nach 20:00', 'После 20:00') : WP_ROWS[i]);
  const DAYS_DE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
  const DAYS_RU = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
  // ---- Viertelstunden (0.15, Wunsch Oleksii 15.12.): ein Tag = 46 Einheiten ----
  // 0 = „vor 09:00“, 1–44 = 09:00–19:45 je 15 Minuten, 45 = „nach 20:00“. Die Tabelle bleibt in Stunden;
  // eine Stunde mit verschiedenen Vierteln wird im Feld in Streifen geteilt. Gespeichert wird im Kern (setUnits).
  const WP_U = 46;
  const rowUnits = r => (r === 0 ? [0] : r === 12 ? [45] : [0, 1, 2, 3].map(q => 1 + (r - 1) * 4 + q));
  const uStunde = u => (u <= 0 ? 0 : u >= 45 ? 12 : 1 + Math.floor((u - 1) / 4));
  const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const uVon = u => (u === 0 ? t('vor 09:00', 'до 09:00') : u === 45 ? t('nach 20:00', 'после 20:00') : hm(540 + (u - 1) * 15));
  const uBis = u => (u === 0 ? '09:00' : u === 45 ? t('nach 20:00', 'после 20:00') : hm(555 + (u - 1) * 15));
  const uSpanne = (a, b) => ((a === b && (a === 0 || a === 45)) ? uVon(a) : `${uVon(a)}–${uBis(b)}`);
  const uStd = u => (u === 0 || u === 45 ? 1 : 0.25);
  const wpSeg = u => (u === 0 ? 0 : u === 45 ? 2 : 1); // „vor 09:00“ | 09:00–19:45 | „nach 20:00“ // „vor 09:00“ / „nach 20:00“ zählen wie bisher als eine Stunde
  const stdText = v => `${(Math.round(v * 100) / 100).toLocaleString(lang === 'ru' ? 'ru-RU' : 'de-DE')} ${t('Std.', 'ч')}`;
  const wpLeer = z => !z || (!z.kind && !z.text && !z.comment);
  const wpGleich = (a, b) => (wpLeer(a) && wpLeer(b)) || (!wpLeer(a) && !wpLeer(b) && a.kind === b.kind && (a.text || '') === (b.text || '') && (a.comment || '') === (b.comment || '') && (a.contact_uid || '') === (b.contact_uid || '') && (a.optionen || '') === (b.optionen || '') && (a.status || '') === (b.status || '') && (a.mark || '') === (b.mark || ''));
  // ---- Art eines Termins (0.16, Wunsch Oleksii 21.12.): BIS, Analyse, Beratung, Service – mehrere möglich ----
  const TERMIN_OPT = (window.Core && window.Core.TERMIN_OPTIONEN) || [
    { key: 'bis', label: 'BIS_G', ru: 'BIS_G' }, { key: 'analyse', label: 'Analyse', ru: 'Анализ' },
    { key: 'beratung', label: 'Beratung', ru: 'Консультация' }, { key: 'service', label: 'Service', ru: 'Сервис' }];
  const optKeys = z => (z && z.kind === 'termine' ? String(z.optionen || '').split(',').filter(k => TERMIN_OPT.some(o => o.key === k)) : []);
  const optNorm = keys => TERMIN_OPT.filter(o => keys.includes(o.key)).map(o => o.key).join(',');
  const optText = z => { const ks = optKeys(z); return TERMIN_OPT.filter(o => ks.includes(o.key)).map(o => t(o.label, o.ru)).join(' · '); };
  /** Häkchen für die Art des Termins (Menü im Wochenplan und Fenster „Termin planen“) */
  const optHaken = (gewaehlt, cls) => `<div class="tm-opt${cls ? ' ' + cls : ''}" role="group" aria-label="${esc(t('Art des Termins', 'Вид встречи'))}"><span class="cm-lbl">${L('Art des Termins', 'Вид встречи')}</span><div class="tm-opt-liste">${TERMIN_OPT.map(o => `<label class="tm-opt-k${gewaehlt.includes(o.key) ? ' on' : ''}"${tipA(o.label, o.ru)}><input type="checkbox" data-opt="${o.key}" ${gewaehlt.includes(o.key) ? 'checked' : ''}>${esc(t(o.label, o.ru))}</label>`).join('')}</div></div>`;
  /** Stunden-Woche (7 × 13, z. B. Beispielwoche) → 7 × 46 Einheiten */
  const stundenZuEinheiten = tage => tage.map(day => { const e = Array(WP_U).fill(null); day.forEach((z, r) => { if (z) rowUnits(r).forEach(u => { e[u] = z; }); }); return e; });
  // Beispielwoche mit den 8 Blöcken (bis 0.14 genau wie im Heft „Karriere Start“)
  const WP_EXAMPLE = (() => {
    const F = 'frei', S = 'sport', T = 'termine', B = 'buero', P = 'pause', O = 'orga', U = 'unternehmer', A = 'ausbildung';
    return stundenZuEinheiten([
      [S, O, O, B, P, B, T, T, A, A, T, T, F],
      [F, B, B, U, P, A, U, U, T, T, A, A, F],
      [S, F, A, A, P, B, B, T, T, T, T, T, F],
      [F, B, A, A, P, U, U, B, T, T, T, T, F],
      [S, F, A, A, P, B, A, A, T, T, U, F, F],
      [F, F, A, A, O, A, A, B, B, B, T, T, F],
      [F, S, S, F, F, F, F, F, F, F, O, F, F],
    ].map(day => day.map(v => ({ kind: v, text: '', comment: '' }))));
  })();
  function isoWeek(d) {
    const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = x.getUTCDay() || 7; x.setUTCDate(x.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(x.getUTCFullYear(), 0, 1));
    return { year: x.getUTCFullYear(), week: Math.ceil(((x - y0) / 86400000 + 1) / 7) };
  }
  function weekMonday(year, week) {
    const jan4 = new Date(Date.UTC(year, 0, 4)); const d = jan4.getUTCDay() || 7;
    const mon0 = new Date(jan4); mon0.setUTCDate(jan4.getUTCDate() - d + 1 + (week - 1) * 7);
    return mon0;
  }
  const tagKey = (year, week, d) => { const x = weekMonday(year, week); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
  const wpState = { ...isoWeek(now), showExample: true };
  const cellLabel = c => { if (!c) return ''; if (c.text) return c.text; const p = wpBy(c.kind); return p ? t(p.de, p.ru) : ''; };
  // ---------- 0.19 (Wünsche Oleksii 27.12.): Termine, die mehr als 7 Tage zurückliegen, sind fest ----------
  const wpIstTermin = z => !!z && z.kind === 'termine';
  /** Tag (JJJJ-MM-TT) liegt mehr als 7 Tage zurück: Termine dort lassen sich nicht mehr anlegen, ändern, verschieben, löschen */
  const wpFest = key => window.Core.wpGesperrt(key);
  const wpTagFest = (year, week, d) => wpFest(tagKey(year, week, d));
  const sperrText = () => t(ERR.wp_gesperrt[0], ERR.wp_gesperrt[1]);
  const sperrNeuText = () => t('Mehr als 7 Tage zurück lässt sich kein Termin mehr eintragen.', 'Более чем на 7 дней назад встречу записать нельзя.');
  /** Kontakt zu einer Kennung: eigener Kontakt oder Kunde eines meiner VM */
  const kontaktZuUid = uid => (uid ? state.contacts.find(x => x.uid === uid) || vm.kontakte.find(x => x.uid === uid) || null : null);
  /** erste Zeile im Kommentar eines Termins mit Kunde: „Name, Telefon“ (so liest sie auch der Kundenbestand) */
  const terminKopfZeile = c => { const n = String(c.name || '').trim(), tel = String(c.telefon || '').trim(); return `${n}${tel ? ', ' + tel : ''}`; };
  /** Hinweis, wenn der Wochenplan gerade von selbst Zeilen in der Umsatzplanung angelegt hat ('' = nichts) */
  async function umsatzAutoText() {
    let s = null; try { s = await api.call('umsatzAutoStand'); } catch (e) { /* ältere Desktop-Version */ }
    if (!s) return '';
    // 0.19.1: die Umsatzplanung zeigt beim nächsten Öffnen den Monat dieses Termins (sonst steht sie auf dem zuletzt gewählten)
    if (s.ziel) uSprung = Object.assign({ zeit: Date.now() }, s.ziel);
    const wann = (m, y) => `${mon(m - 1)}${y !== now.getFullYear() ? ' ' + y : ''}`;
    const wo = x => `${x.name} (${wann(x.month, x.year)})`, teile = [];
    if (s.neu && s.neu.length) teile.push(t(`Umsatzplanung: Zeile angelegt für ${s.neu.map(wo).join(', ')}`, `Umsatzplanung: добавлена строка для ${s.neu.map(wo).join(', ')}`));
    for (const x of s.umzug || []) teile.push(t(`Umsatzplanung: ${x.name} von ${wann(x.vonMonth, x.vonYear)} nach ${wann(x.month, x.year)} verschoben`, `Umsatzplanung: строка «${x.name}» перенесена, ${wann(x.vonMonth, x.vonYear)} → ${wann(x.month, x.year)}`));
    return teile.join(' · ');
  }
  /** 0.19.1 (Wunsch Oleksii 28.12.): Wechselt ein Termin den Monat, zieht die Zeile des Kunden in der Umsatzplanung mit um –
   *  vorher wird gefragt. schritte: [[year, week, cells], …] wie für setUnitsMehr. true = schreiben, false = alles bleibt. */
  async function umsatzWechselFragen(schritte) {
    let l = [];
    try { l = (await api.call('umsatzWechselPruefen', schritte)) || []; } catch (e) { console.warn('umsatzWechselPruefen', e && (e.code || e.message)); return true; } // den Fehler meldet das Speichern selbst
    if (!l.length) return true;
    const M = lang === 'ru' ? MONTHS_RU : MONTHS_DE;
    const wann = (m, y) => `${lang === 'ru' ? M[m - 1].toLowerCase() : M[m - 1]} ${y}`, nur = m => (lang === 'ru' ? M[m - 1].toLowerCase() : M[m - 1]);
    const absatz = w => [
      t(`Der Termin mit ${w.name} wechselt den Monat: ${wann(w.vonMonth, w.vonYear)} → ${wann(w.nachMonth, w.nachYear)}.`, `Встреча с ${w.name} переходит в другой месяц: ${wann(w.vonMonth, w.vonYear)} → ${wann(w.nachMonth, w.nachYear)}.`),
      t('In der Umsatzplanung zieht die Zeile des Kunden mit um.', 'Строка клиента в Umsatzplanung переедет вместе с ней.'),
      w.leer ? t('In der Zeile ist noch nichts eingetragen.', 'В строке пока ничего не внесено.')
        : t(`Eingetragen: Policiert ${fmt(w.policiert)} KE, Potenzial ${fmt(w.pot)} KE – das steht dann im ${nur(w.nachMonth)}.`, `Внесено: Policiert ${fmt(w.policiert)} KE, Potenzial ${fmt(w.pot)} KE. Эти данные будут стоять в месяце «${nur(w.nachMonth)}».`),
      w.zielDa && !w.leer ? t(`Im ${nur(w.nachMonth)} steht der Kunde schon: die Zahlen werden dort dazugerechnet.`, 'В этом месяце клиент уже есть: цифры прибавятся к его строке.') : '',
    ].filter(Boolean).join('\n');
    const eins = l.length === 1 ? l[0] : null;
    return bestaetigen(eins ? t(`Umsatzplanung: in den ${nur(eins.nachMonth)} verschieben?`, `Umsatzplanung: перенести на ${nur(eins.nachMonth)}?`) : t('Umsatzplanung: Zeilen verschieben?', 'Umsatzplanung: перенести строки?'),
      `${l.map(absatz).join('\n\n')}\n\n${t('Abbrechen: der Termin bleibt, wie er ist.', 'Отмена: встреча остаётся как была.')}`,
      t('Verschieben', 'Перенести'));
  }
  let uSprung = null; // { uid, name, year, month, zeit }
  let uMarke = ''; // Kontakt, dessen Zeile nach dem Sprung kurz aufleuchtet
  /** Beim Wechsel in die Umsatzplanung: kurz nach einem Termin (10 Minuten) den Monat dieses Termins zeigen */
  function uSprungAnwenden() {
    const s = uSprung; uSprung = null;
    if (!s || Date.now() - s.zeit > 10 * 60000) return;
    const cy = now.getFullYear(); if (s.year < cy - 1 || s.year > cy + 1) return; // nur Jahre, die die Auswahl anbietet
    state.year = s.year; state.umonth = s.month; uMarke = s.uid || '';
  }
  // Überfahren: Kommentar (wie in Excel), sonst Übersetzung des Blocks
  const cellTip = (c, zeit) => {
    if (!c || wpLeer(c)) return zeit && c && c.mark ? zeit : '';
    const o = optText(c);
    let s;
    if (c.comment) s = c.comment;
    else {
      const p = wpBy(c.kind);
      if (!p) s = c.text || '';
      else { const o2 = other(p.de, p.ru).replace(/­/g, '') + (p.alt ? ` (${t('alter Block – bitte neu wählen', 'старый блок – выберите заново')})` : ''); s = c.text ? `${c.text} · ${o2}` : o2; }
    }
    return [zeit, s, o ? `${t('Art', 'Вид')}: ${o}` : '', terminStatus(c)].filter(Boolean).join('\n');
  };
  /** Einträge eines Tages: gleiche Einheiten hintereinander sind ein Block (0.15.3, auch über die volle Stunde hinweg).
   *  „vor 09:00“ und „nach 20:00“ stehen für sich. */
  const wpLaeufe = tag => {
    const out = [];
    for (let u = 0; u < WP_U; u++) {
      const z = tag[u]; if (wpLeer(z)) continue;
      const l = out[out.length - 1];
      if (l && l.b === u - 1 && wpSeg(u) === wpSeg(l.a) && wpGleich(l.z, z)) l.b = u; else out.push({ a: u, b: u, z });
    }
    return out;
  };
  /** Lage eines Bereichs (Einheiten a–b) im Feld seiner ersten Stunde: Höhe einer Stunde = --wp-h, Abstand = --wp-gap */
  const wpLage = (a, b) => {
    if (wpSeg(a) !== 1) return 'top:0;height:var(--wp-h)';
    const q = (a - 1) % 4, n = b - a + 1, k = uStunde(b) - uStunde(a);
    return `top:calc(var(--wp-h) * ${q / 4});height:calc(var(--wp-h) * ${n / 4}${k ? ` + var(--wp-gap) * ${k}` : ''})`;
  };
  /** Ein Tag als Spalte: 13 Stundenfelder; jeder Eintrag ist EIN Block mit EINER Beschriftung,
   *  der im Feld seiner ersten Stunde beginnt und über die nächsten Felder reicht. */
  function wpSpalte(tag, d, opt) {
    opt = opt || {};
    const bloecke = Array.from({ length: 13 }, () => []);
    wpLaeufe(tag).forEach(({ a, b, z }) => {
      const p = wpBy(z.kind), n = b - a + 1, seg = wpSeg(a);
      const ganz = seg !== 1 || ((a - 1) % 4 === 0 && b % 4 === 0); // volle Stunden: die Zeit zeigt schon das Raster
      const zeit = seg === 1 ? uSpanne(a, b) : '';
      const tip = cellTip(z, ganz && !z.mark ? '' : zeit);
      const kurz = seg === 1 && n <= 2, zeilen = seg !== 1 ? 2 : n <= 3 ? 1 : n === 4 ? 2 : 3;
      const fest = !!opt.fest && z.kind === 'termine' && !z.mark; // 0.19: älter als 7 Tage – nicht mehr zu ändern
      const griff = !fest && seg === 1 && (typeof opt.griffe === 'function' ? opt.griffe(z, a, b) : opt.griffe) ? `<i class="wp-griff" data-ende="${b}" aria-hidden="true"></i>` : '';
      const o = optText(z), oHtml = o ? `<small class="wpb-o">${esc(o)}</small>` : ''; // 0.16: Art des Termins
      // 0.18: Ergebnis eines vergangenen Termins – ✓ stattgefunden, ✕ ausgefallen; „?“ = vergangen, noch ohne Angabe
      const st = z.kind === 'termine' && !z.mark ? (z.status || (opt.offen && opt.offen(d, a, b) ? 'offen' : '')) : '';
      const stHtml = st ? `<i class="wp-st" aria-hidden="true">${st === 'ok' ? '✓' : st === 'aus' ? '✕' : '?'}</i>` : '';
      const text = kurz ? `<span class="wpb-l">${ganz ? '' : `<small>${esc(uVon(a))}</small> `}${esc(cellLabel(z))}${o ? ` ${oHtml}` : ''}</span>`
        : `<span class="wpb-l" style="-webkit-line-clamp:${o && zeilen > 1 ? zeilen - 1 : zeilen}">${esc(cellLabel(z))}</span>${oHtml}${ganz ? '' : `<small class="wpb-z">${esc(zeit)}</small>`}`;
      bloecke[uStunde(a)].push(`<div class="wpb${kurz ? ' kurz' : ''}${z.comment ? ' has-note' : ''}${p && p.alt ? ' wp-alt' : ''}${z.mark ? ` wp-${z.mark}` : ''}${st ? ` wp-st-${st}` : ''}${fest ? ' wp-fest' : ''}" data-d="${d}" data-u="${a}" data-n="${n}" style="${wpLage(a, b)};${p ? `background:${WP_COLORS[p.c]}` : ''}"${tip ? ` data-tip="${esc(tip)}"` : ''}${z.comment ? ' data-note="1"' : ''}>${text}${stHtml}${griff}</div>`);
    });
    return bloecke.map((bl, r) => `<td class="cell${opt.vorbei ? ' vorbei' : ''}" data-d="${d}" data-r="${r}">${bl.join('')}</td>`);
  }
  /** Tag d, Höhe y (Bildschirm) → Einheit im Wochenraster */
  function wpEinheitY(grid, d, y) {
    const tds = [...grid.querySelectorAll(`td.cell[data-d="${d}"]`)]; if (!tds.length) return null;
    const td = tds.find(c => y < c.getBoundingClientRect().bottom) || tds[tds.length - 1];
    const r = +td.dataset.r, rc = td.getBoundingClientRect();
    if (r === 0) return { d, u: 0 };
    if (r === 12) return { d, u: 45 };
    return { d, u: 1 + (r - 1) * 4 + Math.max(0, Math.min(3, Math.floor((y - rc.top) / rc.height * 4))) };
  }
  /** Bildschirm-Rechteck der Einheiten a–b eines Tages (für die Vorschau beim Ziehen) */
  function wpRahmen(grid, d, a, b) {
    const pos = u => {
      const r = uStunde(u), td = grid.querySelector(`td.cell[data-d="${d}"][data-r="${r}"]`), rc = td.getBoundingClientRect();
      const teile = r === 0 || r === 12 ? 1 : 4, q = teile === 1 ? 0 : (u - 1) % 4;
      return { l: rc.left, w: rc.width, t: rc.top + rc.height * q / teile, h: rc.height / teile };
    };
    const A = pos(a), B = pos(b);
    return { left: A.l, top: A.t, width: A.w, height: B.t + B.h - A.t };
  }
  function wpTable(tage, edit, band, opt) {
    opt = opt || {};
    const dayNames = lang === 'ru' ? DAYS_RU : DAYS_DE;
    const spalten = dayNames.map((_, d) => wpSpalte(tage[d] || [], d, { vorbei: opt.vorbei && opt.vorbei(d), griffe: opt.griffe !== undefined ? opt.griffe : edit && !opt.mini, offen: opt.offen, fest: opt.fest && opt.fest(d) }));
    const kopf = (d, i) => (opt.mini ? esc(`${(lang === 'ru' ? WT_RU : WT_DE)[i]} ${opt.datum ? opt.datum(i) : ''}`) : `${esc(d)}${opt.datum ? ` <span class="wp-dat">${esc(opt.datum(i))}</span>` : ''}`);
    return `<div class="wp-wrap"><table class="wp-grid ${edit ? 'edit' : ''}${opt.mini ? ' mini' : ''}">
      ${band ? `<tr class="band"><td colspan="8">${band}</td></tr>` : ''}
      <tr><th class="blank"></th>${dayNames.map((d, i) => `<th${tipA(DAYS_DE[i], DAYS_RU[i])}${opt.kopf ? ` class="${opt.kopf(i)}"` : ''}>${kopf(d, i)}</th>`).join('')}</tr>
      ${WP_ROWS.map((_, r) => `<tr><td class="time">${esc(wpRow(r))}</td>${spalten.map(s => s[r]).join('')}</tr>`).join('')}
    </table></div>`;
  }
  const wochenStunden = tage => tage.reduce((a, tag) => a + tag.reduce((b, z, u) => b + (wpLeer(z) ? 0 : uStd(u)), 0), 0);
  /** Kontakte mit Terminen in einer Woche: uid → Set der Tage (für „Nächster Termin“ im Kundenbestand) */
  const wocheKontakte = (year, week, tage, nurTag, nurU) => {
    const m = {};
    tage.forEach((tag, d) => { if (nurTag != null && d !== nurTag) return; tag.forEach((z, u) => { if (nurU && !nurU.includes(u)) return; if (z && z.kind === 'termine' && z.contact_uid) (m[z.contact_uid] = m[z.contact_uid] || new Set()).add(tagKey(year, week, d)); }); });
    return m;
  };
  async function viewWoche() {
    const { year, week } = wpState;
    const tage = await call('getWeekUnits', year, week);
    // 0.15: Wochenplan eines Partners aus meinem Team nur ansehen – ändern kann ihn nur er selbst
    const nurSehen = !!ansicht;
    const mon0 = weekMonday(year, week); const sun = new Date(mon0); sun.setUTCDate(mon0.getUTCDate() + 6);
    const dd = d => `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.`;
    const kwText = (y, w) => { const m = weekMonday(y, w), s = new Date(m); s.setUTCDate(m.getUTCDate() + 6); return `${t('KW', 'неделя')} ${w} (${dd(m)}–${dd(s)}${s.getUTCFullYear()})`; };
    const cur = isoWeek(now); const isCur = cur.year === year && cur.week === week;
    const groups = WP.map(p => ({ c: p.c, de: p.de.replace(/­/g, ''), ru: p.ru }));
    if (tage.flat().some(c => c && wpBy(c.kind) && wpBy(c.kind).alt)) groups.push({ c: 'alt', de: 'Alte Blöcke', ru: 'Старые блоки' });
    const sum = g => tage.reduce((a, tag) => a + tag.reduce((b, c, u) => b + (c && wpBy(c.kind) && wpBy(c.kind).c === g ? uStd(u) : 0), 0), 0);
    // 0.16 (Wunsch Oleksii 21.12.): Termine der Woche nach Art zählen – getrennt von den Stunden
    const terminZahlen = () => {
      const n = { alle: 0, ohne: 0 }, std = {}; TERMIN_OPT.forEach(o => { n[o.key] = 0; std[o.key] = 0; });
      tage.forEach(tag => wpLaeufe(tag).forEach(({ a, b, z }) => {
        if (z.kind !== 'termine') return;
        const ks = optKeys(z); let h = 0; for (let u = a; u <= b; u++) h += uStd(u);
        n.alle++; if (!ks.length) n.ohne++;
        ks.forEach(k => { n[k]++; std[k] += h; });
      }));
      return { n, std };
    };
    // 0.18 (Wunsch Oleksii 27.12.): vereinbart / stattgefunden / ausgefallen; „offen“ = vergangen und noch ohne Angabe
    const terminVorbei = (d, b) => istVorbei({ key: tagKey(year, week, d), bis: b });
    const offenFn = (d, a, b) => terminVorbei(d, b);
    const festFn = d => !nurSehen && wpTagFest(year, week, d); // 0.19: Termine an diesen Tagen sind fest
    const statusSumHtml = () => {
      const n = { alle: 0, ok: 0, aus: 0, offen: 0 };
      tage.forEach((tag, d) => wpLaeufe(tag).forEach(({ b, z }) => {
        if (z.kind !== 'termine') return;
        n.alle++; if (z.status === 'ok') n.ok++; else if (z.status === 'aus') n.aus++; else if (terminVorbei(d, b)) n.offen++;
      }));
      return `<span class="wp-st-v" data-st="alle"${tipA('Vereinbarte Termine in dieser Woche', 'Назначено встреч на эту неделю')}>${esc(t('vereinbart', 'назначено'))}<b>${n.alle}</b></span><span class="wp-st-ok${n.ok ? '' : ' null'}" data-st="ok">✓ ${esc(t('stattgefunden', 'состоялось'))}<b>${n.ok}</b></span><span class="wp-st-aus${n.aus ? '' : ' null'}" data-st="aus">✕ ${esc(t('ausgefallen', 'сорвалось'))}<b>${n.aus}</b></span>${n.offen ? `<span class="wp-st-offen" data-st="offen" data-tip="${esc(t('Vergangene Termine ohne Angabe: Termin antippen und „Stattgefunden“ oder „Ausgefallen“ wählen', 'Прошедшие встречи без отметки: нажми на встречу и выбери «Состоялась» или «Сорвалась»'))}">? ${esc(t('noch offen', 'без отметки'))}<b>${n.offen}</b></span>` : ''}`;
    };
    const optSumHtml = () => {
      const { n, std } = terminZahlen();
      return `<span class="wp-sum-t"${tipA('Termine in dieser Woche', 'Встреч за неделю')}>${esc(t('Termine', 'Встречи'))}<b>${n.alle}</b></span>${TERMIN_OPT.map(o => `<span class="wp-sum-o${n[o.key] ? '' : ' null'}" data-opt="${o.key}"${tipA(o.label, o.ru)}>${esc(t(o.label, o.ru))}<b>${n[o.key]}</b>${n[o.key] ? `<small>${esc(stdText(std[o.key]))}</small>` : ''}</span>`).join('')}${n.ohne ? `<span class="wp-sum-o ohne" data-opt="ohne">${esc(t('ohne Art', 'без вида'))}<b>${n.ohne}</b></span>` : ''}`;
    };
    const hinweis = nurSehen
      ? t(`Wochenplan von ${ansicht.name} – nur ansehen. Ändern kann ihn nur ${ansicht.name} selbst.`, `Wochenplan: ${ansicht.name} – только просмотр. Изменять его может только сам(а) ${ansicht.name}.`)
      : TOUCH ? t('Feld antippen → Block auswählen, Datum, Uhrzeit (15-Minuten-Schritte) und Kommentar ändern. Eintrag verschieben: Finger kurz halten und ziehen. Dauer: am Griff unten ziehen. Rotes Dreieck = Kommentar (Finger kurz halten zeigt ihn).', 'Нажмите на ячейку → выберите блок, измените дату, время (шаг 15 минут) и комментарий. Перенести запись: задержите палец и тяните. Длительность: тяните за ручку внизу. Красный уголок = комментарий (задержите палец, чтобы прочитать).')
        : t('Feld anklicken → Block auswählen, Datum, Uhrzeit (15-Minuten-Schritte) und Kommentar ändern. Eintrag mit der Maus auf einen anderen Tag oder eine andere Zeit ziehen; am Griff unten die Dauer ändern. Rotes Dreieck = Kommentar (Maus darüber zeigt ihn).', 'Нажмите на ячейку → выберите блок, измените дату, время (шаг 15 минут) и комментарий. Запись можно перетащить мышью на другой день или время; за ручку внизу меняется длительность. Красный уголок = комментарий (при наведении показывается).');
    $('#main').innerHTML = `<div class="wp">
      <div class="head"><div><h1 class="wp-title">${L('Wochenplan', 'План недели')}</h1><p class="sub" style="margin:0;font-size:16px;color:var(--ink)">${esc(t('Plane deine Woche in festen Blöcken', 'Планируй неделю фиксированными блоками'))}</p></div>
        <div class="wp-week"><button class="btn" id="wPrev" aria-label="${esc(t('Vorige Woche', 'Предыдущая неделя'))}">‹</button><b>${esc(t('KW', 'Неделя'))} ${week} · ${dd(mon0)}–${dd(sun)}${sun.getUTCFullYear()}</b><button class="btn" id="wNext" aria-label="${esc(t('Nächste Woche', 'Следующая неделя'))}">›</button>${isCur ? '' : `<button class="btn small" id="wToday">${L('Diese Woche', 'Текущая неделя')}</button>`}</div></div>
      <p class="muted${nurSehen ? ' wp-nursehen' : ''}" style="margin:0 0 8px;font-size:12px">${esc(hinweis)}</p>
      <div class="toolbar">${nurSehen ? '' : `<button class="btn" id="wEx">${L('Beispielwoche übernehmen', 'Взять пример недели')}</button><button class="btn" id="wCopy">${L('Vorwoche kopieren', 'Скопировать прошлую неделю')}</button><button class="btn danger" id="wClear">${L('Woche leeren', 'Очистить неделю')}</button>`}
        <button class="btn" id="wTgl" style="margin-left:auto">${wpState.showExample ? L('Beispielwoche ausblenden', 'Скрыть пример') : L('Beispielwoche zeigen', 'Показать пример')}</button></div>
      <div id="wMine">${wpTable(tage, !nurSehen, `${esc(nurSehen ? t(`Woche von ${ansicht.name}`, `Неделя: ${ansicht.name}`) : t('Meine Woche', 'Моя неделя'))} · ${esc(t('KW', 'неделя'))} ${week}`, { datum: i => { const x = new Date(mon0); x.setUTCDate(mon0.getUTCDate() + i); return dd(x); }, offen: offenFn, fest: festFn })}</div>
      <div class="wp-sum">${groups.map(g => `<span style="background:${WP_COLORS[g.c]}"${tipA(g.de, g.ru)}>${esc(t(g.de, g.ru))}<b>${stdText(sum(g.c))}</b></span>`).join('')}</div>
      <div class="wp-sum wp-sum-opt"><span class="wp-sum-kopf">${L('Termine nach Art:', 'Встречи по видам:')}</span><span class="wp-sum-z">${optSumHtml()}</span></div>
      <div class="wp-sum wp-sum-st"><span class="wp-sum-kopf">${L('Termine der Woche:', 'Встречи недели:')}</span><span class="wp-sum-z">${statusSumHtml()}</span></div>
      ${wpState.showExample ? wpTable(WP_EXAMPLE, false, esc(t('Beispielwoche', 'Пример недели'))) : ''}
    </div>`;

    const go2 = d => { const m = weekMonday(wpState.year, wpState.week); m.setUTCDate(m.getUTCDate() + d * 7); Object.assign(wpState, isoWeek(new Date(m.getUTCFullYear(), m.getUTCMonth(), m.getUTCDate()))); viewWoche(); };
    $('#wPrev').onclick = () => go2(-1); $('#wNext').onclick = () => go2(1);
    if ($('#wToday')) $('#wToday').onclick = () => { Object.assign(wpState, isoWeek(now)); viewWoche(); };
    $('#wTgl').onclick = () => { wpState.showExample = !wpState.showExample; viewWoche(); };
    if (nurSehen) return;

    const stunden = wochenStunden(tage);
    /** Woche überschreiben: wenn schon etwas eingetragen ist, zweimal nachfragen (Wunsch Oleksii 15.12.) */
    const ueberschreibenFragen = async quelle => {
      if (!stunden) return true;
      const ok1 = await bestaetigen(t('Woche überschreiben?', 'Перезаписать неделю?'),
        t(`In der ${kwText(year, week)} ist schon ${stdText(stunden)} geplant.\nDiese Einträge werden durch ${quelle} ersetzt.`, `В ${kwText(year, week)} уже запланировано ${stdText(stunden)}.\nЭти записи будут заменены: ${quelle}.`),
        t('Weiter', 'Дальше'), true);
      if (!ok1) return false;
      return bestaetigen(t('Wirklich überschreiben?', 'Точно перезаписать?'),
        t('Alle jetzigen Einträge dieser Woche gehen verloren – auch Kommentare und Termine mit Kunden. Das lässt sich nicht rückgängig machen.', 'Все текущие записи этой недели будут утрачены, в том числе комментарии и встречи с клиентами. Отменить это нельзя.'),
        t('Ja, überschreiben', 'Да, перезаписать'), true, 900);
    };
    /** 0.19: würde die Woche dabei feste Termine (älter als 7 Tage) ändern oder dort neue anlegen? neu: 7 × 46 oder null (leeren) */
    const wocheFest = neu => {
      for (let d = 0; d < 7; d++) {
        if (!wpTagFest(year, week, d)) continue;
        if (tage[d].some(wpIstTermin) || (neu && (neu[d] || []).some(wpIstTermin))) return true;
      }
      return false;
    };
    const wocheFestText = () => t('Diese Woche liegt mehr als 7 Tage zurück: Termine lassen sich dort nicht mehr eintragen, ändern oder löschen.', 'Эта неделя была больше 7 дней назад: встречи там уже нельзя добавлять, менять или удалять.');
    const kontakteVorher = wocheKontakte(year, week, tage);
    const nachWochenAenderung = async () => { await naechsterAbgleichen(Object.keys(kontakteVorher), kontakteVorher); viewWoche(); };
    $('#wEx').onclick = async () => {
      if (wocheFest(WP_EXAMPLE)) { toast(wocheFestText()); return; }
      if (!(await ueberschreibenFragen(t('die Beispielwoche', 'пример недели')))) return;
      await call('setWeekReplace', year, week, WP_EXAMPLE); toast(t('Beispielwoche übernommen', 'Пример недели перенесён')); nachWochenAenderung();
    };
    $('#wCopy').onclick = async () => {
      const m = weekMonday(year, week); m.setUTCDate(m.getUTCDate() - 7); const pw = isoWeek(new Date(m.getUTCFullYear(), m.getUTCMonth(), m.getUTCDate()));
      const prev = await call('getWeekUnits', pw.year, pw.week);
      if (!wochenStunden(prev)) { toast(t('Die Vorwoche ist leer.', 'Прошлая неделя пустая.')); return; }
      // 0.20 (Wunsch Oleksii 28.12.): alles kommt mit (auch Kommentare) – außer Terminen mit Kunden; das wird vorher gesagt.
      // Termine mit Kunden, die in dieser Woche schon stehen, bleiben stehen. Ein Termin ohne Kunden kommt als freier Platz mit
      // (ohne Art: BIS_G, Analyse, Beratung, Service gehören zu einem bestimmten Kunden).
      const kp = window.Core.wpKopie(prev, tage);
      const vw = kwText(pw.year, pw.week), zw = kwText(year, week), n = kp.ohne.length, nb = kp.bleiben.length;
      if (!kp.kopiert) {
        toast(t(`In der Vorwoche stehen nur Termine mit Kunden (${n}). Die werden nicht kopiert – es gibt nichts zu kopieren.`, `В прошлой неделе только встречи с клиентами (${n}). Они не копируются, поэтому копировать нечего.`));
        return;
      }
      if (wocheFest(kp.tage)) { toast(wocheFestText()); return; }
      if (n || kp.ersetzt) {
        const WT = lang === 'ru' ? WT_RU : WT_DE;
        const zeile = x => { const k2 = tagKey(pw.year, pw.week, x.day), art = optText({ kind: 'termine', optionen: x.optionen }); return `• ${WT[x.day]} ${k2.slice(8, 10)}.${k2.slice(5, 7)}. · ${uSpanne(x.von, x.bis)} · ${x.text || t('Kunde', 'клиент')}${art ? ` · ${art}` : ''}`; };
        const MAX = 8, liste = kp.ohne.slice(0, MAX).map(zeile).join('\n') + (n > MAX ? `\n${t(`… und ${n - MAX} weitere`, `… и ещё ${n - MAX}`)}` : '');
        const stdAlt = tage.reduce((a2, tag) => a2 + tag.reduce((b2, z, u) => b2 + (wpLeer(z) || (z.kind === 'termine' && z.contact_uid) ? 0 : uStd(u)), 0), 0);
        const de = [`Alles aus der ${vw} wird in die ${zw} kopiert – außer Terminen mit Kunden.`], ru = [`Откуда: ${vw}. Куда: ${zw}.\nКопируется всё, кроме встреч с клиентами.`];
        if (n) {
          de.push(`${n === 1 ? 'Nicht kopiert wird 1 Termin mit Kunden' : `Nicht kopiert werden ${n} Termine mit Kunden`}:\n${liste}`, 'Termine mit Kunden trägst du für die neue Woche neu ein.');
          ru.push(`Не копируются встречи с клиентами (${n}):\n${liste}`, 'Встречи с клиентами для новой недели записываются заново.');
        }
        if (kp.ersetzt) {
          de.push(`In der ${zw} ist schon ${stdText(stdAlt)} geplant: diese Einträge werden durch die Vorwoche ersetzt.${nb ? ` Die Termine mit Kunden dort (${nb}) bleiben stehen.` : ''}`);
          ru.push(`В этой неделе уже запланировано ${stdText(stdAlt)}: эти записи будут заменены прошлой неделей.${nb ? ` Встречи с клиентами в этой неделе (${nb}) остаются.` : ''}`);
        }
        const ok1 = await bestaetigen(t('Vorwoche kopieren?', 'Скопировать прошлую неделю?'), t(de.join('\n\n'), ru.join('\n\n')), kp.ersetzt ? t('Weiter', 'Дальше') : t('Kopieren', 'Скопировать'), !!kp.ersetzt);
        if (!ok1) return;
        if (kp.ersetzt) {
          const ok2 = await bestaetigen(t('Wirklich überschreiben?', 'Точно перезаписать?'),
            t('Die jetzigen Einträge dieser Woche gehen verloren – auch ihre Kommentare. Nur Termine mit Kunden bleiben stehen. Das lässt sich nicht rückgängig machen.', 'Текущие записи этой недели будут утрачены вместе с комментариями. Остаются только встречи с клиентами. Отменить это нельзя.'),
            t('Ja, überschreiben', 'Да, перезаписать'), true, 900);
          if (!ok2) return;
        }
      }
      await call('setWeekReplace', year, week, kp.tage);
      toast(n ? t(`Vorwoche kopiert – ohne Termine mit Kunden (${n} nicht kopiert)`, `Прошлая неделя скопирована без встреч с клиентами (не скопировано: ${n})`) : t('Vorwoche kopiert', 'Прошлая неделя скопирована'));
      nachWochenAenderung();
    };
    $('#wClear').onclick = async () => {
      if (!stunden) { toast(t('Die Woche ist schon leer.', 'Неделя уже пустая.')); return; }
      if (wocheFest(null)) { toast(wocheFestText()); return; }
      const mitKomm = tage.reduce((a, tag) => a + tag.filter((z, u) => z && z.comment && (u === 0 || u === 45 || (u - 1) % 4 === 0 || !wpGleich(z, tag[u - 1]))).length, 0);
      const ok1 = await bestaetigen(t('Woche leeren?', 'Очистить неделю?'),
        t(`Alle Einträge der ${kwText(year, week)} werden gelöscht: ${stdText(stunden)} geplant${mitKomm ? `, ${mitKomm} mit Kommentar` : ''}.`, `Все записи ${kwText(year, week)} будут удалены: запланировано ${stdText(stunden)}${mitKomm ? `, с комментарием: ${mitKomm}` : ''}.`),
        t('Weiter', 'Дальше'), true);
      if (!ok1) return;
      const ok2 = await bestaetigen(t('Wirklich alles löschen?', 'Точно удалить всё?'),
        t('Die Daten dieser Woche gehen verloren – Blöcke, Kommentare und Termine mit Kunden. Das lässt sich nicht rückgängig machen.', 'Данные этой недели будут утрачены: блоки, комментарии и встречи с клиентами. Отменить это нельзя.'),
        t('Ja, Woche leeren', 'Да, очистить неделю'), true, 900);
      if (!ok2) return;
      await call('clearWeek', year, week); toast(t('Woche geleert', 'Неделя очищена')); nachWochenAenderung();
    };

    // Klick auf ein Feld (oder einen Viertel-Streifen) → Menü mit Datum, Uhrzeit, Blöcken und Kommentar.
    // 0.15.2: ein Klick auf einen Eintrag wählt den ganzen Eintrag (z. B. Termin 10:00–11:30) – Datum, Zeit und Kommentar
    // gelten für ihn als Ganzes; „Nur … ändern“ wählt nur das angeklickte Feld.
    const grid = $('#wMine table');
    /** einen Tag neu zeichnen (0.15.3: Einträge sind Blöcke über mehrere Stunden) */
    const zeichneTag = d => {
      wpSpalte(tage[d], d, { griffe: true, offen: offenFn, fest: festFn(d) }).forEach((html, r) => {
        const old = grid.querySelector(`td.cell[data-d="${d}"][data-r="${r}"]`); if (!old) return;
        const tmp = document.createElement('tbody'); tmp.innerHTML = `<tr>${html}</tr>`;
        old.replaceWith(tmp.querySelector('td'));
      });
      const box = document.querySelector('.wp-sum'); if (box) box.querySelectorAll('b').forEach((b, i) => { b.textContent = stdText(sum(groups[i].c)); });
      const oz = document.querySelector('.wp-sum-opt .wp-sum-z'); if (oz) oz.innerHTML = optSumHtml();
      const sz = document.querySelector('.wp-sum-st .wp-sum-z'); if (sz) sz.innerHTML = statusSumHtml();
    };
    /** Blöcke eines Tages, die a–b berühren, mit einer Klasse versehen */
    const bereich = (d, a, b, cls, an) => {
      grid.querySelectorAll(`.wpb[data-d="${d}"]`).forEach(q => { const u = +q.dataset.u, n = +q.dataset.n; if (u <= b && u + n - 1 >= a) q.classList.toggle(cls, an); });
    };
    /** gewählter Bereich: ein Rahmen über a–b (auch über leere Viertel und mehrere Stunden) */
    const markiere = (d, a, b) => {
      grid.querySelectorAll('.wp-wahl').forEach(x => x.remove()); grid.querySelectorAll('.wpb.sel').forEach(x => x.classList.remove('sel'));
      const td = grid.querySelector(`td.cell[data-d="${d}"][data-r="${uStunde(a)}"]`); if (!td) return;
      td.insertAdjacentHTML('beforeend', `<div class="wp-wahl" style="${wpLage(a, b)}"></div>`);
      bereich(d, a, b, 'sel', true);
    };
    /** ganzer Eintrag um die Einheit u: gleiche Einheiten hintereinander (vor 09:00 und nach 20:00 stehen für sich) */
    const lauf = (d, u) => {
      const tag = tage[d]; if (!tag || wpLeer(tag[u])) return null;
      let a = u, b = u;
      while (a > 0 && wpSeg(a - 1) === wpSeg(u) && wpGleich(tag[a - 1], tag[u])) a--;
      while (b < WP_U - 1 && wpSeg(b + 1) === wpSeg(u) && wpGleich(tag[b + 1], tag[u])) b++;
      return { a, b };
    };
    const tagName = d => (lang === 'ru' ? DAYS_RU : DAYS_DE)[d];
    const tagKurz = d => (lang === 'ru' ? WT_RU : WT_DE)[d];
    const kurzDatum = (y, w, d) => { const k = tagKey(y, w, d); return `${k.slice(8, 10)}.${k.slice(5, 7)}.`; };
    const teileText = (tag, us) => {
      const teile = [];
      us.forEach(u => { const x = tag[u], l2 = teile[teile.length - 1]; if (l2 && l2.b === u - 1 && wpGleich(l2.z, x)) l2.b = u; else teile.push({ a: u, b: u, z: x }); });
      return teile.map(x => `${uSpanne(x.a, x.b)} ${cellLabel(x.z) || x.z.comment}`).join(', ');
    };
    const termineMerken = (m, z, y, w, d) => { if (z && z.kind === 'termine' && z.contact_uid) (m[z.contact_uid] = m[z.contact_uid] || new Set()).add(tagKey(y, w, d)); };
    let zugEnde = 0;
    const aufleuchten = (d, a, b) => { const g = $('#wMine table'); if (!g) return; g.querySelectorAll(`.wpb[data-d="${d}"]`).forEach(q => { const u = +q.dataset.u, n = +q.dataset.n; if (u <= b && u + n - 1 >= a) { q.classList.add('wp-blink'); setTimeout(() => q.classList.remove('wp-blink'), 1700); } }); };
    /** Eintrag (Tag d0, Einheiten a0–b0) an einen anderen Tag / eine andere Zeit verschieben – auch in eine andere Woche.
     *  Steht dort schon etwas, wird erst gefragt. Termine mit Kunden: Letzter/Nächster im Kundenbestand werden angeglichen. */
    async function verschieben(d0, a0, b0, ziel, zurZielwoche) {
      const z = tage[d0][a0]; if (wpLeer(z)) return false;
      if (wpIstTermin(z) && wpTagFest(year, week, d0)) { toast(sperrText()); return false; } // 0.19: älter als 7 Tage
      const n = b0 - a0 + 1;
      const za = wpSeg(a0) === 1 ? Math.max(1, Math.min(45 - n, ziel.a)) : a0, zb = za + n - 1;
      const gleich = ziel.year === year && ziel.week === week;
      if (gleich && ziel.d === d0 && za === a0) return false;
      const zTage = gleich ? tage : await call('getWeekUnits', ziel.year, ziel.week);
      const zTag = zTage[ziel.d];
      const istQuelle = u => gleich && ziel.d === d0 && u >= a0 && u <= b0;
      const konfl = []; for (let u = za; u <= zb; u++) if (!istQuelle(u) && !wpLeer(zTag[u])) konfl.push(u);
      if (wpTagFest(ziel.year, ziel.week, ziel.d) && (wpIstTermin(z) || konfl.some(u => wpIstTermin(zTag[u])))) { toast(wpIstTermin(z) ? sperrNeuText() : sperrText()); return false; }
      const wohin = `${tagKurz(ziel.d)} ${kurzDatum(ziel.year, ziel.week, ziel.d)}${gleich ? '' : ` (${t('KW', 'нед.')} ${ziel.week})`}, ${uSpanne(za, zb)}`;
      if (konfl.length) {
        const ok = await bestaetigen(t('Überschreiben?', 'Перезаписать?'),
          t(`„${cellLabel(z)}“ nach ${wohin} verschieben.\nDort steht schon: ${teileText(zTag, konfl)}.\nDas wird überschrieben.`, `Перенести «${cellLabel(z)}» на ${wohin}.\nТам уже есть: ${teileText(zTag, konfl)}.\nЭто будет перезаписано.`),
          t('Überschreiben', 'Перезаписать'), true);
        if (!ok) { await viewWoche(); return false; }
      }
      const kontakte = {};
      termineMerken(kontakte, z, year, week, d0);
      konfl.forEach(u => termineMerken(kontakte, zTag[u], ziel.year, ziel.week, ziel.d));
      const leer = [], neu = [];
      for (let u = a0; u <= b0; u++) if (!(gleich && ziel.d === d0 && u >= za && u <= zb)) leer.push({ day: d0, u, kind: '', text: '', comment: '', contact_uid: '' });
      const zSt = z.status && istVorbei({ key: tagKey(ziel.year, ziel.week, ziel.d), bis: zb }) ? z.status : '';
      for (let u = za; u <= zb; u++) neu.push({ day: ziel.d, u, kind: z.kind, text: z.text || '', comment: z.comment || '', contact_uid: z.contact_uid || '', optionen: z.optionen || '', status: zSt });
      // 0.19.1 (Wunsch Oleksii 28.12.): wechselt der Termin den Monat, zieht die Zeile in der Umsatzplanung mit um – vorher fragen
      const schritte = gleich ? [[year, week, leer.concat(neu)]] : [[year, week, leer], [ziel.year, ziel.week, neu]];
      if (!(await umsatzWechselFragen(schritte))) { await viewWoche(); return false; }
      await call('setUnitsMehr', schritte);
      if (Object.keys(kontakte).length) await naechsterAbgleichen(Object.keys(kontakte), kontakte);
      const um = await umsatzAutoText();
      toast(t(`Verschoben: ${wohin}`, `Перенесено: ${wohin}`) + (um ? ` · ${um}` : ''));
      if (!gleich && zurZielwoche) Object.assign(wpState, { year: ziel.year, week: ziel.week });
      await viewWoche();
      if (gleich || zurZielwoche) aufleuchten(ziel.d, za, zb);
      return true;
    }
    /** Dauer ändern: Ende eines Eintrags (Tag d, a–b) auf nb setzen */
    async function dauerAendern(d, a, b, nb) {
      const tag = tage[d], z = tag[a]; if (wpLeer(z) || nb === b || nb < a) return;
      if (wpTagFest(year, week, d) && (wpIstTermin(z) || (nb > b && tag.slice(b + 1, nb + 1).some(wpIstTermin)))) { toast(sperrText()); return; } // 0.19
      const cells = [], kontakte = {};
      if (nb < b) for (let u = nb + 1; u <= b; u++) cells.push({ day: d, u, kind: '', text: '', comment: '', contact_uid: '' });
      else {
        const konfl = []; for (let u = b + 1; u <= nb; u++) if (!wpLeer(tag[u])) konfl.push(u);
        if (konfl.length) {
          const ok = await bestaetigen(t('Überschreiben?', 'Перезаписать?'),
            t(`„${cellLabel(z)}“ bis ${uBis(nb)} verlängern.\nDort steht schon: ${teileText(tag, konfl)}.\nDas wird überschrieben.`, `Продлить «${cellLabel(z)}» до ${uBis(nb)}.\nТам уже есть: ${teileText(tag, konfl)}.\nЭто будет перезаписано.`),
            t('Überschreiben', 'Перезаписать'), true);
          if (!ok) { await viewWoche(); return; }
          konfl.forEach(u => termineMerken(kontakte, tag[u], year, week, d));
        }
        for (let u = b + 1; u <= nb; u++) cells.push({ day: d, u, kind: z.kind, text: z.text || '', comment: z.comment || '', contact_uid: z.contact_uid || '', optionen: z.optionen || '', status: z.status || '' });
      }
      termineMerken(kontakte, z, year, week, d);
      await call('setUnits', year, week, cells);
      if (Object.keys(kontakte).length) await naechsterAbgleichen(Object.keys(kontakte), kontakte);
      toast(t(`${cellLabel(z)}: ${uSpanne(a, nb)}`, `${cellLabel(z)}: ${uSpanne(a, nb)}`));
      await viewWoche();
      aufleuchten(d, a, nb);
    }
    grid.addEventListener('click', async e => {
      if (Date.now() - zugEnde < 450) return; // nach dem Ziehen kein Menü
      const td0 = e.target.closest('td.cell'); if (!td0) return;
      const d = +td0.dataset.d, blk = e.target.closest('.wpb'), p = wpEinheitY(grid, d, e.clientY); if (!p) return;
      let u = p.u;
      if (blk) { const a = +blk.dataset.u; u = Math.max(a, Math.min(a + +blk.dataset.n - 1, u)); } // Rand des Blocks: im Block bleiben
      if (cellMenuCommit) await cellMenuCommit(); // offenes Menü zuerst speichern
      const r = uStunde(u), us = rowUnits(r), tag = tage[d], l = lauf(d, u);
      if (l) { // ganzer Eintrag; über mehrere Stunden: „Nur … ändern“ für die angeklickte Stunde
        const teil = { a: Math.max(l.a, us[0]), b: Math.min(l.b, us[us.length - 1]) };
        openCellMenu(d, r, l.a, l.b, teil.a !== l.a || teil.b !== l.b ? teil : null);
        return;
      }
      let a = u, b = u; // leer: die freien Viertel dieser Stunde rund um den Klick
      while (a > us[0] && wpLeer(tag[a - 1])) a--;
      while (b < us[us.length - 1] && wpLeer(tag[b + 1])) b++;
      openCellMenu(d, r, a, b);
    });
    function openCellMenu(d, r, a0, b0, teil) {
      closeCellMenu();
      const tag = tage[d];
      const dayN = tagName(d);
      const c0 = tag[a0] && !wpLeer(tag[a0]) ? tag[a0] : null;
      let cur = c0 ? { ...c0 } : { kind: '', text: '', comment: '', contact_uid: '', optionen: '', status: '' };
      let a = a0, b = b0;
      const tagFest = wpTagFest(year, week, d);
      // 0.19 (Wunsch Oleksii 27.12.): Termin älter als 7 Tage – nur noch „stattgefunden / ausgefallen“
      if (tagFest && wpIstTermin(c0)) {
        const kd = kontaktZuUid(c0.contact_uid), art = optText(c0);
        const menu = document.createElement('div'); menu.className = 'cellmenu cm-fest'; menu.id = 'cellmenu';
        const stKnopf = (k, de, ru, z) => `<button type="button" class="cm-st ${k}${cur.status === k ? ' on' : ''}" data-st="${k}"${tipA(de, ru)}>${z} ${esc(t(de, ru))}</button>`;
        const zeichne = () => { menu.querySelector('.cm-st-liste').innerHTML = stKnopf('ok', 'hat stattgefunden', 'состоялась', '✓') + stKnopf('aus', 'ist ausgefallen', 'сорвалась', '✕'); };
        menu.innerHTML = `<div class="cm-head">${esc(dayN)} · ${esc(a0 >= 1 && b0 <= 44 ? uSpanne(a0, b0) : wpRow(r))}</div>
          <div class="cm-sperre">${esc(t('Dieser Termin liegt mehr als 7 Tage zurück. Er lässt sich nicht mehr ändern oder löschen – nur noch, ob er stattgefunden hat.', 'Эта встреча была больше 7 дней назад. Её уже нельзя изменить или удалить, можно только отметить, состоялась ли она.'))}</div>
          <div class="cm-fest-info"><b>${esc(cellLabel(c0))}</b>${art ? ` <span class="tm-art">${esc(art)}</span>` : ''}${kd && kd.name !== cellLabel(c0) ? ` · ${esc(kd.name)}` : ''}</div>
          ${c0.comment ? `<div class="cm-fest-komm">${esc(c0.comment)}</div>` : ''}
          <div class="cm-status"><span class="cm-lbl">${L('Der Termin …', 'Встреча …')}</span><div class="cm-st-liste"></div></div>
          <div class="cm-foot"><span>${kd ? `<button type="button" class="btn small cm-alle" data-alle>${L('Alle Termine dieses Kunden …', 'Все встречи этого клиента …')}</button>` : ''}</span><button class="btn small primary" data-done>${L('Fertig', 'Готово')}</button></div>`;
        document.body.appendChild(menu); zeichne();
        const rb = rahmen(d, a0, b0), mw = menu.offsetWidth, mh = menu.offsetHeight;
        let x = rb.left + rb.width + 6, y = rb.top;
        if (x + mw > innerWidth - 8) x = rb.left - mw - 6;
        if (x < 8) x = Math.max(8, Math.min(rb.left, innerWidth - mw - 8));
        if (y + mh > innerHeight - 8) y = Math.max(8, innerHeight - mh - 8);
        menu.style.left = x + 'px'; menu.style.top = y + 'px';
        markiere(d, a0, b0);
        menu.addEventListener('click', async ev => {
          const sb = ev.target.closest('[data-st]');
          if (sb) { // noch einmal antippen = Angabe wieder wegnehmen
            cur.status = cur.status === sb.dataset.st ? '' : sb.dataset.st;
            const cells = [];
            for (let u = a0; u <= b0; u++) { tag[u] = Object.assign({}, tag[u], { status: cur.status }); cells.push(Object.assign({ day: d, u }, tag[u])); }
            await call('setUnits', year, week, cells);
            zeichne(); zeichneTag(d); markiere(d, a0, b0);
            if (c0.contact_uid) naechsterAbgleichen([c0.contact_uid], {});
            return;
          }
          if (ev.target.closest('[data-alle]') && kd) { closeCellMenu(); openTermin(kd, { termin: { key: tagKey(year, week, d), von: a0 } }); return; } // 0.20: alle Termine dieses Kunden
          if (ev.target.closest('[data-done]')) closeCellMenu();
        });
        cellMenuCommit = async () => {};
        return;
      }
      // Kunde am Termin (0.19, Wunsch Oleksii 27.12.): frei wählbar; bei BIS_G, Analyse, Beratung, Service Pflicht
      const kundeHtml = () => {
        const kd = kontaktZuUid(cur.contact_uid), name = kd ? kd.name : cur.contact_uid ? (cur.text || t('Kontakt nicht gefunden', 'Контакт не найден')) : '';
        const pflicht = optKeys(cur).length > 0;
        return `<div class="cm-kunde${pflicht && !cur.contact_uid ? ' fehlt' : ''}"><span class="cm-lbl">${L('Kunde', 'Клиент')}${pflicht ? ` <em>${esc(t('Pflicht', 'обязательно'))}</em>` : ''}</span>
          <div class="cm-kunde-z"><button type="button" class="btn small cm-kunde-btn${cur.contact_uid ? ' hat' : ''}" data-kunde${tipA(cur.contact_uid ? 'Anderen Kunden wählen' : 'Kunden aus dem Kontakt-Potenzial wählen', cur.contact_uid ? 'Выбрать другого клиента' : 'Выбрать клиента из Kontakt-Potenzial')}>${cur.contact_uid ? esc(name) : esc(t('Kunden wählen …', 'Выбрать клиента …'))}</button>${cur.contact_uid && !pflicht ? `<button type="button" class="btn small cm-kunde-weg" data-kunde-weg aria-label="${esc(t('Kunde entfernen', 'Убрать клиента'))}"${tipA('Kunde entfernen', 'Убрать клиента')}>✕</button>` : ''}</div>
          ${cur.contact_uid ? (kd && c0 && c0.kind === 'termine' && c0.contact_uid === cur.contact_uid ? `<button type="button" class="btn small cm-alle" data-alle>${L('Alle Termine dieses Kunden …', 'Все встречи этого клиента …')}</button>` : '') : `<small class="muted">${esc(t('Bei BIS_G, Analyse, Beratung und Service muss ein Kunde gewählt sein.', 'Для BIS_G, Analyse, Beratung и Service клиент обязателен.'))}</small>`}</div>`;
      };
      const terminZusatz = () => optHaken(optKeys(cur)) + kundeHtml();
      // 0.18: bei einem vergangenen Termin – hat er stattgefunden oder ist er ausgefallen?
      const stHtml = () => `<span class="cm-lbl">${L('Der Termin …', 'Встреча …')}</span><div class="cm-st-liste"><button type="button" class="cm-st ok${cur.status === 'ok' ? ' on' : ''}" data-st="ok"${tipA('hat stattgefunden', 'состоялась')}>✓ ${esc(t('hat stattgefunden', 'состоялась'))}</button><button type="button" class="cm-st aus${cur.status === 'aus' ? ' on' : ''}" data-st="aus"${tipA('ist ausgefallen', 'сорвалась')}>✕ ${esc(t('ist ausgefallen', 'сорвалась'))}</button></div>`;
      const stZeigen = () => cur.kind === 'termine' && terminVorbei(d, b);
      // Ursprungszustand der berührten Einheiten: der angeklickte Eintrag selbst wird beim Verkleinern frei,
      // andere Einträge, über die man die Zeit zieht, kommen beim Zurückziehen wieder.
      const orig = new Map();
      for (let u = a0; u <= b0; u++) orig.set(u, null);
      const zeitbar = a0 >= 1 && b0 <= 44;
      const datum0 = tagKey(year, week, d);
      const vonOpts = () => Array.from({ length: 44 }, (_, i) => i + 1).map(u => `<option value="${u}" ${u === a ? 'selected' : ''}>${uVon(u)}</option>`).join('');
      const bisOpts = () => Array.from({ length: 44 }, (_, i) => i + 1).filter(u => u >= a).map(u => `<option value="${u}" ${u === b ? 'selected' : ''}>${uBis(u)}</option>`).join('');
      const menu = document.createElement('div'); menu.className = 'cellmenu'; menu.id = 'cellmenu';
      menu.innerHTML = `<div class="cm-head">${esc(dayN)}${zeitbar ? '' : ` · ${esc(wpRow(r))}`}</div>
        ${c0 ? `<div class="cm-zeit cm-tag"><label>${L('Datum', 'Дата')} <input type="date" class="inp" id="cmDatum" value="${datum0}"></label><button class="btn small" id="cmVerschieben" hidden>${L('Verschieben', 'Перенести')}</button></div>` : ''}
        ${zeitbar ? `<div class="cm-zeit"><label>${L('von', 'с')} <select class="inp" id="cmVon">${vonOpts()}</select></label><label>${L('bis', 'до')} <select class="inp" id="cmBis">${bisOpts()}</select></label><span class="muted small">${esc(t('15-Minuten-Schritte', 'шаг 15 минут'))}</span></div>` : ''}
        ${teil ? `<button class="btn small cm-teil" data-teil>${esc(t(`Nur ${uSpanne(teil.a, teil.b)} ändern`, `Изменить только ${uSpanne(teil.a, teil.b)}`))}</button>` : ''}
        <div class="cm-list">${WP.map(p => (tagFest && p.k === 'termine'
          ? `<button class="cm-opt gesperrt" disabled data-tip="${esc(sperrNeuText())}"><i style="background:${WP_COLORS[p.c]}"></i>${esc(wpName(p))}</button>`
          : `<button class="cm-opt ${cur.kind === p.k ? 'on' : ''}" data-k="${p.k}"${tipA(p.de.replace(/­/g, ''), p.ru)}><i style="background:${WP_COLORS[p.c]}"></i>${esc(wpName(p))}</button>`)).join('')}</div>
        <div class="cm-optionen"${cur.kind === 'termine' ? '' : ' hidden'}>${terminZusatz()}</div>
        <div class="cm-status"${stZeigen() ? '' : ' hidden'}>${stHtml()}</div>
        ${wpBy(cur.kind) && wpBy(cur.kind).alt ? `<div class="cm-alt">${esc(t('Alter Block', 'Старый блок'))}: <b>${esc(wpName(wpBy(cur.kind)))}</b> – ${esc(t('bitte einen der neuen Blöcke wählen', 'выберите один из новых блоков'))}</div>` : ''}
        <label class="cm-lbl" for="cmNote">${L('Kommentar', 'Комментарий')}</label>
        <textarea id="cmNote" rows="3" placeholder="${esc(t('z. B. Termin mit Familie Weber, Thema Baufi', 'например: встреча с семьёй Weber, тема Baufi'))}">${esc(cur.comment || '')}</textarea>
        <div class="cm-foot"><button class="btn small danger" data-clear>${L('Eintrag löschen', 'Удалить запись')}</button><button class="btn small primary" data-done>${L('Fertig', 'Готово')}</button></div>`;
      document.body.appendChild(menu);
      // Position neben dem Feld, immer im Fenster
      const rb = rahmen(d, a0, b0), rc = { left: rb.left, right: rb.left + rb.width, top: rb.top }; const mw = menu.offsetWidth, mh = menu.offsetHeight;
      let x = rc.right + 6, y = rc.top;
      if (x + mw > innerWidth - 8) x = rc.left - mw - 6;
      if (x < 8) x = Math.max(8, Math.min(rc.left, innerWidth - mw - 8));
      if (y + mh > innerHeight - 8) y = Math.max(8, innerHeight - mh - 8);
      menu.style.left = x + 'px'; menu.style.top = y + 'px';
      // wird das Menü größer (Häkchen für die Art des Termins), bleibt es ganz im Fenster
      const imFenster = () => { const h2 = menu.offsetHeight, y2 = parseFloat(menu.style.top) || 0; if (y2 + h2 > innerHeight - 8) menu.style.top = Math.max(8, innerHeight - h2 - 8) + 'px'; };
      markiere(d, a, b);
      const note = menu.querySelector('#cmNote');
      const commit = async () => {
        cur.comment = note.value.trim();
        const fuellen = !wpLeer(cur);
        const geaendert = new Set(), kontakte = {};
        const merke = u => termineMerken(kontakte, tag[u], year, week, d);
        // ausserhalb der Zeit: Ursprung wiederherstellen
        for (const [u, v] of orig) if (u < a || u > b) { if (!wpGleich(tag[u], v)) { merke(u); tag[u] = v; geaendert.add(u); } }
        // innerhalb: den gewählten Eintrag setzen (ohne Block und Kommentar bleibt, was da ist)
        if (fuellen) for (let u = a; u <= b; u++) {
          if (!orig.has(u)) orig.set(u, tag[u]);
          const z = { kind: cur.kind, text: cur.text || '', comment: cur.comment, contact_uid: cur.kind === 'termine' ? (cur.contact_uid || '') : '', optionen: cur.kind === 'termine' ? (cur.optionen || '') : '', status: cur.kind === 'termine' ? (cur.status || '') : '' };
          if (!wpGleich(tag[u], z)) { merke(u); tag[u] = z; geaendert.add(u); }
        }
        if (!geaendert.size) return;
        const us = [...geaendert];
        await call('setUnits', year, week, us.map(u => Object.assign({ day: d, u }, tag[u] || { kind: '', text: '', comment: '', contact_uid: '', optionen: '', status: '' })));
        zeichneTag(d); markiere(d, a, b);
        const um = await umsatzAutoText(); if (um) toast(um); // 0.19: Termin mit Analyse / Beratung / Service → Zeile in der Umsatzplanung
        if (Object.keys(kontakte).length || cur.contact_uid) naechsterAbgleichen(Object.keys(kontakte).concat(cur.contact_uid ? [cur.contact_uid] : []), kontakte);
      };
      const zeitNeu = async () => {
        const na = +menu.querySelector('#cmVon').value, nb = Math.max(na, +menu.querySelector('#cmBis').value);
        if (tagFest) { // 0.19: Termine an diesem Tag sind fest – ein anderer Block darf sie nicht überdecken
          let trifft = false;
          for (let u = na; u <= nb; u++) if (wpIstTermin(orig.has(u) ? orig.get(u) : tag[u])) trifft = true;
          if (trifft) { toast(sperrText()); menu.querySelector('#cmVon').value = String(a); menu.querySelector('#cmBis').innerHTML = bisOpts(); return; }
        }
        a = na; b = nb;
        menu.querySelector('#cmBis').innerHTML = bisOpts();
        await commit(); markiere(d, a, b);
      };
      if (zeitbar) { menu.querySelector('#cmVon').onchange = zeitNeu; menu.querySelector('#cmBis').onchange = zeitNeu; }
      // anderes Datum (0.15.2): erst mit „Verschieben“ oder „Fertig“ – beim Tippen ins Datumsfeld wird nicht gleich verschoben
      const dat = menu.querySelector('#cmDatum'), vsb = menu.querySelector('#cmVerschieben');
      const zielTag = () => {
        const [y2, mo, dd] = String((dat && dat.value) || '').split('-').map(Number); if (!y2 || dat.value === datum0) return null;
        const dt = new Date(y2, mo - 1, dd), iw = isoWeek(dt); return { year: iw.year, week: iw.week, d: (dt.getDay() + 6) % 7 };
      };
      if (dat) dat.addEventListener('input', () => { vsb.hidden = !zielTag(); vsb.classList.toggle('primary', !vsb.hidden); });
      const datumAnwenden = async () => {
        const zt = zielTag(); if (!zt) return false;
        await commit(); closeCellMenu();
        if (wpLeer(tag[a])) return false;
        await verschieben(d, a, b, Object.assign(zt, { a }), true);
        return true;
      };
      if (vsb) vsb.onclick = () => datumAnwenden();
      /** Kundenauswahl aus dem Menü: das Menü bleibt offen (nur kurz unsichtbar, es läge sonst über dem Fenster) */
      const kundeHolen = async () => {
        menu.style.visibility = 'hidden';
        const c = await kundeWaehlen({ titel: t(`Kunde für den Termin: ${dayN}, ${a >= 1 && b <= 44 ? uSpanne(a, b) : wpRow(r)}`, `Клиент для встречи: ${dayN}, ${a >= 1 && b <= 44 ? uSpanne(a, b) : wpRow(r)}`), mitVm: true });
        if (menu.isConnected) menu.style.visibility = '';
        return c && !c.frei && menu.isConnected ? c : null;
      };
      /** Kunde übernehmen: Name im Block, erste Kommentarzeile „Name, Telefon“ (die eigenen Zeilen darunter bleiben) */
      const kundeSetzen = c => {
        const zeilen = note.value.split('\n'), rest = (cur.contact_uid ? zeilen.slice(1) : zeilen).join('\n').trim();
        cur.contact_uid = c ? c.uid : ''; cur.text = c ? String(c.name || '').trim() : '';
        note.value = c ? terminKopfZeile(c) + (rest ? '\n' + rest : '') : rest;
      };
      const zusatzNeu = () => { const mo = menu.querySelector('.cm-optionen'); mo.hidden = cur.kind !== 'termine'; mo.innerHTML = terminZusatz(); imFenster(); };
      menu.addEventListener('click', async ev => {
        if (ev.target.closest('[data-kunde]') && cur.kind === 'termine') {
          const c = await kundeHolen(); if (!c) return;
          kundeSetzen(c); zusatzNeu(); await commit(); return;
        }
        if (ev.target.closest('[data-kunde-weg]') && cur.kind === 'termine' && !optKeys(cur).length) {
          kundeSetzen(null); zusatzNeu(); await commit(); return;
        }
        const o = ev.target.closest('[data-k]');
        if (o) {
          const vorher = cur.kind;
          cur.kind = o.dataset.k; if (cur.text && wpBy(vorher) !== wpBy(cur.kind)) cur.text = '';
          if (cur.kind !== 'termine') { cur.contact_uid = ''; cur.optionen = ''; cur.status = ''; } // Zuordnung zum Kontakt, Art und Ergebnis nur für Termine
          menu.querySelectorAll('.cm-opt').forEach(x2 => x2.classList.toggle('on', x2 === o));
          const mo = menu.querySelector('.cm-optionen'); mo.hidden = cur.kind !== 'termine'; mo.innerHTML = terminZusatz();
          const ms = menu.querySelector('.cm-status'); ms.hidden = !stZeigen(); ms.innerHTML = stHtml(); imFenster();
          await commit(); if (cur.kind !== 'termine') note.focus(); return;
        }
        const sb = ev.target.closest('[data-st]');
        if (sb && cur.kind === 'termine') { // noch einmal antippen = Angabe wieder wegnehmen
          cur.status = cur.status === sb.dataset.st ? '' : sb.dataset.st;
          menu.querySelector('.cm-status').innerHTML = stHtml();
          await commit(); return;
        }
        if (ev.target.closest('[data-alle]')) { // 0.20: Fenster mit allen Terminen dieses Kunden (ändern, verschieben, löschen, Ergebnis)
          const kd = kontaktZuUid(cur.contact_uid); if (!kd) return;
          await commit(); closeCellMenu();
          openTermin(kd, { termin: { key: tagKey(year, week, d), von: a } });
          return;
        }
        if (ev.target.closest('[data-teil]')) { await commit(); openCellMenu(d, r, teil.a, teil.b); return; }
        if (ev.target.closest('[data-clear]')) {
          // Löschen immer erst nachfragen (Wunsch Oleksii 15.12.)
          await commit(); closeCellMenu();
          const inhalt = [];
          for (let u = a; u <= b; u++) if (!wpLeer(tag[u])) inhalt.push(u);
          if (!inhalt.length) return;
          const z = tag[inhalt[0]], was = [cellLabel(z), z.comment].filter(Boolean).join(' – ');
          const ok = await bestaetigen(t('Eintrag löschen?', 'Удалить запись?'), t(`${dayN}, ${uSpanne(a, b)}: ${was}\nDer Eintrag wird aus dem Wochenplan gelöscht.`, `${dayN}, ${uSpanne(a, b)}: ${was}\nЗапись будет удалена из Wochenplan.`), t('Löschen', 'Удалить'), true);
          if (!ok) return;
          const kontakte = {};
          for (const u of inhalt) { termineMerken(kontakte, tag[u], year, week, d); tag[u] = null; }
          await call('setUnits', year, week, inhalt.map(u => ({ day: d, u, kind: '', text: '', comment: '' })));
          zeichneTag(d);
          if (Object.keys(kontakte).length) naechsterAbgleichen(Object.keys(kontakte), kontakte);
          toast(t('Eintrag gelöscht', 'Запись удалена'));
          return;
        }
        if (ev.target.closest('[data-done]')) { if (await datumAnwenden()) return; await commit(); closeCellMenu(); }
      });
      // Art des Termins (0.16): Häkchen sofort speichern
      menu.addEventListener('change', async ev => {
        const cb = ev.target.closest('input[data-opt]'); if (!cb || cur.kind !== 'termine') return;
        // 0.19 (Wunsch Oleksii 27.12.): BIS_G, Analyse, Beratung, Service nur mit Kunde – fehlt er, kommt gleich die Auswahl
        if (cb.checked && !cur.contact_uid) {
          const c = await kundeHolen();
          if (!c) { cb.checked = false; toast(t('Für BIS_G, Analyse, Beratung und Service muss ein Kunde gewählt sein.', 'Для BIS_G, Analyse, Beratung и Service нужно выбрать клиента.')); return; }
          kundeSetzen(c);
        }
        cur.optionen = optNorm([...menu.querySelectorAll('input[data-opt]:checked')].map(x2 => x2.dataset.opt));
        zusatzNeu();
        await commit();
      });
      note.addEventListener('keydown', async ev => {
        if (ev.key === 'Escape') { closeCellMenu(); }
        if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { await commit(); closeCellMenu(); }
      });
      cellMenuCommit = commit;
    }

    // ---- Ziehen (0.15.2, Wunsch Oleksii 15.12.) ----
    // Maus: Eintrag greifen und auf einen anderen Tag / eine andere Zeit ziehen. iPad: Finger kurz halten, dann ziehen
    // (kurz halten ohne Ziehen zeigt wie bisher den Kommentar). Griff unten am Eintrag: Dauer in 15-Minuten-Schritten.
    const main = $('#main');
    const einheitBei = (x, y, nurTag) => {
      let d = nurTag; // Dauer: nur die Höhe zählt, Tag bleibt
      if (d == null) { const el = document.elementFromPoint(x, y), td = el && el.closest ? el.closest('td.cell') : null; if (!td || !grid.contains(td)) return null; d = +td.dataset.d; }
      return wpEinheitY(grid, d, y);
    };
    const rahmen = (d, a, b) => wpRahmen(grid, d, a, b);
    grid.addEventListener('contextmenu', e => { if (wpZug) e.preventDefault(); });
    grid.addEventListener('pointerdown', e => {
      if (wpZug || (e.pointerType === 'mouse' && e.button !== 0)) return;
      // Griff nur, wenn wirklich darauf gedrückt wurde (Touch-Geräte „rücken“ den Druckpunkt gern auf nahe Elemente)
      let griffEl = e.target.closest('.wp-griff'); const td = e.target.closest('td.cell'); if (!td) return;
      if (griffEl) { const g = griffEl.getBoundingClientRect(), tol = TOUCH ? 7 : 4; if (e.clientY < g.top - tol || e.clientY > g.bottom + tol || e.clientX < g.left - 12 || e.clientX > g.right + 12) griffEl = null; }
      let p;
      if (griffEl) p = { d: +td.dataset.d, u: +griffEl.dataset.ende };
      else { // der Block genau unter dem Punkt (nicht e.target – das kann „gerückt“ sein); nur Einträge lassen sich ziehen
        const el = document.elementFromPoint(e.clientX, e.clientY), blk = el && el.closest ? el.closest('.wpb') : null;
        if (!blk || !grid.contains(blk)) return;
        p = einheitBei(e.clientX, e.clientY); if (!p) return;
        const a = +blk.dataset.u; p.d = +blk.dataset.d; p.u = Math.max(a, Math.min(a + +blk.dataset.n - 1, p.u));
      }
      const l = lauf(p.d, p.u); if (!l) return;
      if (wpIstTermin(tage[p.d][l.a]) && wpTagFest(year, week, p.d)) return; // 0.19: fester Termin – Klick öffnet nur „stattgefunden / ausgefallen“
      const z = { art: griffEl ? 'dehnen' : 'ziehen', d: p.d, a: l.a, b: l.b, off: p.u - l.a, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY,
        id: e.pointerId, maus: e.pointerType === 'mouse', aktiv: false, scharf: false, ziel: null, timer: 0, raf: 0, box: null };
      const suchen = () => {
        const n = z.b - z.a + 1;
        if (z.art === 'dehnen') {
          const q = einheitBei(z.x, z.y, z.d); let nb = q ? q.u : z.b;
          nb = nb === 0 ? z.a : nb === 45 ? 44 : nb;
          z.ziel = { d: z.d, a: z.a, b: Math.max(z.a, Math.min(44, nb)) };
        } else {
          const q = einheitBei(z.x, z.y);
          if (q) {
            let a = z.a;
            if (wpSeg(z.a) === 1) { a = q.u === 0 ? 1 : q.u === 45 ? 45 - n : q.u - z.off; a = Math.max(1, Math.min(45 - n, a)); }
            z.ziel = { d: q.d, a, b: a + n - 1 };
          }
        }
        if (!z.ziel) { z.box.hidden = true; return; }
        const q = z.ziel, rc = rahmen(q.d, q.a, q.b);
        let konfl = false;
        for (let u = q.a; u <= q.b; u++) if (!(q.d === z.d && u >= z.a && u <= z.b) && !wpLeer(tage[q.d][u])) konfl = true;
        Object.assign(z.box.style, { left: rc.left + 'px', top: rc.top + 'px', width: rc.width + 'px', height: rc.height + 'px' });
        z.box.hidden = false; z.box.classList.toggle('konflikt', konfl);
        z.box.querySelector('span').textContent = `${tagKurz(q.d)} ${uSpanne(q.a, q.b)}`;
      };
      const starten = () => {
        z.aktiv = true; clearTimeout(z.timer); clearTimeout(pressTimer); tip.hidden = true; tip.classList.remove('in');
        if (cellMenuCommit) { const cm = cellMenuCommit; cellMenuCommit = null; cm().finally(closeCellMenu); } else closeCellMenu();
        document.body.classList.add('wp-zieht'); bereich(z.d, z.a, z.b, 'wp-greif', false); bereich(z.d, z.a, z.b, 'wp-quelle', true);
        z.box = document.createElement('div'); z.box.className = 'wp-vorschau'; z.box.innerHTML = '<span></span>'; document.body.appendChild(z.box);
        const loop = () => { // am Rand automatisch scrollen
          const r = main.getBoundingClientRect(), v = z.y < r.top + 40 ? -1 : z.y > r.bottom - 40 ? 1 : 0;
          if (v) { main.scrollTop += v * 10; suchen(); }
          z.raf = requestAnimationFrame(loop);
        };
        z.raf = requestAnimationFrame(loop);
        suchen();
      };
      z.bewegen = ev => {
        if (ev.pointerId !== z.id) return;
        z.x = ev.clientX; z.y = ev.clientY;
        if (!z.aktiv) {
          const weit = Math.hypot(z.x - z.x0, z.y - z.y0);
          if (z.maus || z.scharf) { if (weit < (z.art === 'dehnen' ? 2 : 6)) return; starten(); }
          else { if (weit > 10) z.ende(null, false); return; } // Finger bewegt sich gleich: Scrollen
        }
        ev.preventDefault();
        suchen();
      };
      z.ende = async (ev, fallen) => {
        if (ev && ev.pointerId !== undefined && ev.pointerId !== z.id) return;
        clearTimeout(z.timer); cancelAnimationFrame(z.raf);
        if (wpZug === z) wpZug = null;
        bereich(z.d, z.a, z.b, 'wp-greif', false);
        if (!z.aktiv) return;
        zugEnde = Date.now();
        if (z.box) z.box.remove();
        document.body.classList.remove('wp-zieht'); bereich(z.d, z.a, z.b, 'wp-quelle', false);
        if (!fallen || !z.ziel) return;
        const l2 = lauf(z.d, z.a + z.off); if (!l2) return; // (falls das Menü vorher noch etwas geändert hat)
        if (z.art === 'dehnen') await dauerAendern(z.d, l2.a, l2.b, Math.max(l2.a, z.ziel.b));
        else await verschieben(z.d, l2.a, l2.b, { year, week, d: z.ziel.d, a: z.ziel.a + (l2.a - z.a) });
      };
      wpZug = z;
      if (griffEl) { e.preventDefault(); z.scharf = true; } // Griff: gleich ziehen (auch mit dem Finger)
      else if (!z.maus) z.timer = setTimeout(() => { if (wpZug === z && !z.aktiv) { z.scharf = true; bereich(z.d, z.a, z.b, 'wp-greif', true); } }, 380);
    });
  }
  let cellMenuCommit = null;
  // Ziehen im Wochenplan (0.15.2): ein Zug zur Zeit; die Ereignisse laufen über das Fenster
  let wpZug = null;
  window.addEventListener('pointermove', e => { if (wpZug) wpZug.bewegen(e); }, { passive: false });
  window.addEventListener('pointerup', e => { if (wpZug) wpZug.ende(e, true); });
  window.addEventListener('pointercancel', e => { if (wpZug) wpZug.ende(e, false); });
  document.addEventListener('touchmove', e => { if (wpZug && (wpZug.aktiv || wpZug.scharf)) e.preventDefault(); }, { passive: false });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && wpZug) wpZug.ende(null, false); });
  function closeCellMenu() {
    const m = $('#cellmenu'); if (!m) return;
    m.remove(); cellMenuCommit = null;
    if ($('#neuBtn')) $('#neuBtn').setAttribute('aria-expanded', 'false');
    document.querySelectorAll('.wp-wahl').forEach(x => x.remove());
    document.querySelectorAll('.wpb.sel').forEach(x => x.classList.remove('sel'));
  }
  // Klick außerhalb: Kommentar speichern und Menü schließen
  document.addEventListener('mousedown', async e => {
    const m = $('#cellmenu'); if (!m || m.contains(e.target) || e.target.closest('#wMine td.cell')) return;
    if (kundeWahlOffen) return; // 0.19: die Kundenauswahl gehört zum Menü
    if (cellMenuCommit) await cellMenuCommit();
    closeCellMenu();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCellMenu(); });

  // =====================================================================
  // Auswertung – für das Gespräch mit dem Betreuer
  // =====================================================================
  const FUNNEL_RU = { 'Kontakte': 'Контакты', 'Kundenseminar': 'Семинар клиентов', 'BIS': 'BIS', 'EFS': 'EFS', 'Kunde': 'Клиент', 'VM': 'VM', 'VIP': 'VIP' };
  async function viewAuswertung() {
    if (brTab() === 'bericht') return viewBericht(); // 0.22
    // 0.15: Kunden meiner VM zählen mit (nur Kontakte mit „Kunde“, ihre Produkte und Service-Daten)
    const vmK = vmZeilen(), vmKu = vmKundenZeilen();
    const s = await call('stats', state.year, vmK.length ? { contacts: vmK.map(c => Object.assign({}, c, { fremd: undefined })), kunden: vmKu.map(k => ({ products: k.products })) } : undefined);
    const pct = (a, b) => (b ? Math.round(a / b * 100) : 0);
    const maxF = Math.max(1, s.funnel[0].value);
    const curM = state.year === now.getFullYear() ? now.getMonth() + 1 : 12;
    const products = s.coverage.slice().sort((a, b) => a.value - b.value);
    const coverShow = products.filter(p => ['Riester', 'Rürup', 'BAV', 'RisikoLV', 'BU', 'KV Zusatz', 'Depot', 'Sparplan', 'Bausparen', 'VSP', 'Rechtsschutz', 'Wohngebäude', 'KFZ'].includes(p.product)).slice(0, 8);
    // 0.18 (Wunsch Oleksii 27.12.): die Produkte der Kooperationspartner (Enpal, Falc, PlanetHome, FK, Teleson) gehören auch zu den Lücken
    const koopP = window.Core.PRODUCT_GROUPS.filter(g => g.koop).flatMap(g => g.items);
    const coverKoop = products.filter(p => koopP.includes(p.product));
    const lueckeZeile = p => `<div class="hbar"><span>${esc(p.product)}</span><div class="track"><div class="fill" style="width:${p.value / Math.max(1, s.kundenCount) * 100}%"></div></div><span class="val">${p.value} / ${s.kundenCount}</span></div>`;
    const uSt = await call('getSettings'); // Ziel in KE (Umsatzplanung) als Linie im Jahresbild
    const ru = lang === 'ru';
    const card = (kDe, kRu, v, d) => `<div class="card"><div class="k">${L(kDe, kRu)}</div><div class="v">${v}</div><div class="d">${esc(d)}</div></div>`;
    $('#main').innerHTML = `
      ${head('Auswertung', 'Анализ', 'Überblick für das Planungsgespräch mit dem Betreuer.', 'Обзор для встречи с Betreuer по планированию.',
        `${yearSel()}${api.mode === 'web' ? '' : `<button class="btn" id="print">${L('Drucken / PDF', 'Печать / PDF')}</button>`}`)}
      ${brTabs()}
      ${vmK.length ? `<p class="muted small vm-hinweis">${esc(t(`Enthält ${vmK.length} Kunden ${ansicht ? 'der VM von ' + ansicht.name : 'deiner VM'} (${[...new Set(vmK.map(c => c.fremd.name))].join(', ')}).`, `Включает клиентов ${ansicht ? 'VM партнёра ' + ansicht.name : 'твоих VM'}: ${vmK.length} (${[...new Set(vmK.map(c => c.fremd.name))].join(', ')}).`))}</p>` : ''}
      <div class="cards">
        ${card('Kontakte', 'Контакты', s.total, ru ? `${s.ohneSel} без селекции` : `${s.ohneSel} ohne Selektion`)}
        ${card('Eigenkontakte', 'Свои контакты', s.quelle.eigen, ru ? `${pct(s.quelle.eigen, s.total)} % всех контактов` : `${pct(s.quelle.eigen, s.total)} % aller Kontakte`)}
        ${card('Empfehlungen', 'Рекомендации', s.quelle.empf, ru ? `${pct(s.quelle.empf, s.total)} % · от ${s.referrer.length} человек` : `${pct(s.quelle.empf, s.total)} % · von ${s.referrer.length} Personen`)}
        ${card('Kunden', 'Клиенты', s.kundenCount, ru ? `${pct(s.kundenCount, s.total)} % контактов` : `${pct(s.kundenCount, s.total)} % der Kontakte`)}
        ${card(`FFG ${MONTHS_DE[curM - 1].slice(0, 3)}`, `FFG ${MONTHS_RU[curM - 1].slice(0, 3)}`, `${s.ffg[curM - 1].done} / ${s.ffg[curM - 1].geplant}`, t('geführt / geplant', 'проведено / запланировано'))}
      </div>
      <div class="panels">
        <div class="panel"><h3>${L('Schwachstellen & Gesprächspunkte', 'Слабые места и темы для разговора')}</h3>${s.hints.length ? `<ul class="hints">${s.hints.map(h => `<li data-tip="${esc(ru ? h.de : h.ru)}">${esc(ru ? h.ru : h.de)}</li>`).join('')}</ul>` : `<p class="muted">${esc(t('Keine Auffälligkeiten.', 'Ничего необычного.'))}</p>`}</div>
        <div class="panel"><h3>${L('Weg vom Kontakt zum Kunden', 'Путь от контакта к клиенту')} <small>${esc(t('Anzahl · Anteil aller Kontakte', 'количество · доля от всех контактов'))}</small></h3>
          ${s.funnel.map((f, i) => `<div class="hbar"><span>${L(f.label, FUNNEL_RU[f.label] || f.label)}</span><div class="track" data-tip="${esc(t(f.label, FUNNEL_RU[f.label]))}: ${f.value}"><div class="fill" style="width:${f.value / maxF * 100}%"></div></div><span class="val">${f.value}${i ? ` · ${pct(f.value, s.total)} %` : ''}</span></div>`).join('')}</div>
        <div class="panel"><h3>${L('Selektion', 'Селекция')}</h3>
          ${s.selektion.map(x => `<div class="hbar"><span><span class="dot on" style="--c:${x.color};width:10px;height:10px;display:inline-block;vertical-align:-1px;margin-right:6px"></span>${L(x.label, x.ru)}</span><div class="track"><div class="fill" style="width:${x.value / Math.max(1, s.total) * 100}%"></div></div><span class="val">${x.value}</span></div>`).join('')}
          <div class="hbar"><span class="muted">${L('ohne Selektion', 'без селекции')}</span><div class="track"><div class="fill" style="width:${s.ohneSel / Math.max(1, s.total) * 100}%;background:#b9b8b2"></div></div><span class="val">${s.ohneSel}</span></div></div>
        <div class="panel"><h3>${L('Top-Empfehlungsgeber', 'Кто больше всех рекомендует')} <small>${esc(t('Klick zeigt die Kontakte', 'клик покажет контакты'))}</small></h3>
          <div class="reflist">${s.referrer.slice(0, 8).map(r => `<a data-ref="${esc(r.name)}">${esc(r.name)}</a><span>${r.value}</span>`).join('') || `<span class="muted">${esc(t('Noch keine Empfehlungen.', 'Рекомендаций пока нет.'))}</span>`}</div></div>
        <div class="panel"><h3>${L('Umsatz', 'Оборот')} ${state.year}</h3>${monthChart(s.umsatz, [{ key: 'policiert', cnt: 'npol', de: 'Policiert', ru: 'Оформлено', color: 'var(--s1)' }, { key: 'pot', cnt: 'npot', de: 'Potenzial', ru: 'Потенциал', color: 'var(--s2)' }], curM, { ziel: uZiele(uSt, state.year) })}</div>
        <div class="panel"><h3>${L('Potenzial FFG', 'Потенциал FFG')} ${state.year}</h3>${monthChart(s.ffg, [{ key: 'geplant', num: true, de: 'Geplant', ru: 'Запланировано', color: 'var(--s2)' }, { key: 'done', num: true, de: 'FFG geführt', ru: 'FFG проведено', color: 'var(--s1)' }], curM)}</div>
        <div class="panel"><h3>${L('Kundenbestand: größte Lücken', 'Клиентская база: самые большие пробелы')} </h3>
          <div class="hbar hhead"><span>${L('Produkt', 'Продукт')}</span><span class="val">${L('Kunden mit Vertrag / Kunden gesamt', 'клиентов с договором / всего клиентов')}</span></div>
          ${coverShow.map(lueckeZeile).join('')}
          ${coverKoop.length ? `<div class="hbar hhead luecke-koop"><span>${L('Kooperationspartner', 'Партнёрские компании')}</span></div>${coverKoop.map(lueckeZeile).join('')}` : ''}</div>
      </div>`;
    bindYear(viewAuswertung); brTabsBind();
    if ($('#print')) $('#print').onclick = () => window.print();
    document.querySelectorAll('[data-ref]').forEach(a => a.onclick = () => { state.f.ref = a.dataset.ref; state.f.chips.clear(); state.f.colors.clear(); go('kontakte'); });
  }

  // ---------- 0.22 (Wunsch Oleksii 30.12.2026): Bericht für einen Zeitraum ----------
  // Zweiter Reiter in der Auswertung; der Überblick bleibt, wie er ist. Woche, Monat oder eigener Zeitraum:
  // wie viele Kontakte dazukamen, wie viele davon über eine Empfehlung – für mich und als Tabelle für mein ganzes Team.
  const brMerk = (k, v) => { try { if (v !== undefined) localStorage.setItem(LS(k), v); return localStorage.getItem(LS(k)) || ''; } catch (e) { return ''; } };
  const brTab = () => state.br.tab || (state.br.tab = brMerk('auswTab') === 'bericht' ? 'bericht' : 'ueberblick');
  const BR_ARTEN = [['woche', 'Woche', 'Неделя'], ['monat', 'Monat', 'Месяц'], ['zeit', 'Zeitraum', 'Свой период']];
  const brArt = () => state.br.art || (state.br.art = (BR_ARTEN.find(a => a[0] === brMerk('berichtArt')) || BR_ARTEN[0])[0]);
  const brTabs = () => `<div class="segl aw-tabs" role="tablist">${[['ueberblick', 'Überblick', 'Обзор'], ['bericht', 'Bericht für einen Zeitraum', 'Отчёт за период']].map(([k, d, r]) => `<button role="tab" data-aw="${k}" aria-selected="${brTab() === k}" class="${brTab() === k ? 'on' : ''}"${tipA(d, r)}>${esc(t(d, r))}</button>`).join('')}</div>`;
  const brTabsBind = () => document.querySelectorAll('[data-aw]').forEach(b => b.onclick = () => { if (b.dataset.aw === brTab()) return; state.br.tab = b.dataset.aw; brMerk('auswTab', b.dataset.aw); viewAuswertung(); });
  const isoPlus = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const monPlus = (iso, n) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 10);
  /** gewählter Zeitraum { von, bis } – beide Tage gehören dazu */
  function brZeitraum() {
    const b = state.br, tag = b.tag || heuteKey();
    if (brArt() !== 'zeit') return window.Core.angelegtZeitraum(brArt(), tag);
    return b.von > b.bis ? { von: b.bis, bis: b.von } : { von: b.von, bis: b.bis };
  }
  const brSpanne = z => (z.von === z.bis ? fmtDatum(z.von) : `${z.von.slice(0, 4) === z.bis.slice(0, 4) ? kurzTag(z.von) : fmtDatum(z.von)}–${fmtDatum(z.bis)}`);
  const brName = (art, z) => (art === 'woche' ? `${t('KW', 'Неделя')} ${window.Core.berichtWochen(z.von, z.von)[0].week} · ${brSpanne(z)}` : art === 'monat' ? `${mon(+z.von.slice(5, 7) - 1)} ${z.von.slice(0, 4)}` : brSpanne(z));
  /** Auswahl der Wochen (ein Jahr zurück, vier voraus) bzw. Monate (zwei Jahre zurück, einer voraus), neueste zuerst */
  function brListe(art) {
    const h = heuteKey(), l = [];
    for (let i = art === 'woche' ? 4 : 1; i >= (art === 'woche' ? -52 : -24); i--) l.push(window.Core.angelegtZeitraum(art, art === 'woche' ? isoPlus(h, i * 7) : monPlus(h, i)));
    const z = brZeitraum(); if (!l.some(x => x.von === z.von)) { l.push(z); l.sort((a, b) => b.von.localeCompare(a.von)); }
    return l;
  }
  /** Woche / Monat wählen; enthält er den heutigen Tag, gilt „heute“ (beim Wechsel Woche ↔ Monat bleibt es dann die laufende) */
  const brSetzen = von => { const z = window.Core.angelegtZeitraum(brArt(), von), h = heuteKey(); state.br.tag = z.von <= h && h <= z.bis ? '' : z.von; };

  // Zahlen des Teams vom Server: je Zeitraum kurz gemerkt, damit das Blättern und Neuzeichnen nicht jedes Mal wartet
  const brNetz = { key: '', zeit: 0, daten: null, fehler: '', laedt: '' };
  const BR_FRISCH = 60000;
  const brTeamAn = () => !!(cloud && api.mode === 'web' && window.PPCloud && canPartners());
  const brBezug = () => (ansicht ? ansicht.id : cloud && cloud.partner ? cloud.partner.id : null);
  const brKids = p => (pt.kids[p.id] || []).filter(k => k.status !== 'deaktiviert');
  const BR_NULL = { neu: 0, empf: 0, eigen: 0, ohne: 0, kunde: 0, termine: 0, ok: 0, aus: 0 };
  const brVon = id => (brNetz.daten && brNetz.daten.zahlen[id]) || BR_NULL;
  /** Summe aller Partner unter p (ohne p selbst) */
  function brUnter(p) {
    const r = Object.assign({ n: 0 }, BR_NULL), st = brKids(p).slice();
    while (st.length) { const x = st.pop(), z = brVon(x.id); r.n++; for (const k in BR_NULL) r[k] += z[k]; st.push(...brKids(x)); }
    return r;
  }
  async function brTeamLaden(erzwingen) {
    if (!brTeamAn()) return;
    const z = brZeitraum(), key = `${z.von}|${z.bis}`;
    if (!erzwingen && brNetz.key === key && brNetz.daten && Date.now() - brNetz.zeit < BR_FRISCH) return;
    if (brNetz.laedt === key) return;
    if (brNetz.key !== key) Object.assign(brNetz, { key, daten: null });
    brNetz.laedt = key; brNetz.fehler = '';
    try {
      if (!pt.me || !(brNetz.baum && Date.now() - brNetz.baum < BR_FRISCH)) { await ptLaden(); brNetz.baum = Date.now(); }
      const d = await api.call('berichtTeam', z.von, z.bis);
      if (brNetz.laedt === key) Object.assign(brNetz, { daten: d, zeit: Date.now() });
    } catch (e) { if (brNetz.laedt === key) brNetz.fehler = errText(e); }
    if (brNetz.laedt !== key) return; // inzwischen wurde ein anderer Zeitraum gewählt
    brNetz.laedt = '';
    if (state.view === 'auswertung' && $('#brTeam')) { brTeamZeichnen(); brTeamSummen(); }
  }

  async function viewBericht() {
    const b = state.br, art = brArt();
    if (art === 'zeit' && !b.von) { const z = window.Core.angelegtZeitraum('monat', heuteKey()); b.von = z.von; b.bis = heuteKey(); }
    const z = brZeitraum(), liste = art === 'zeit' ? [] : brListe(art), i = liste.findIndex(x => x.von === z.von), heute = heuteKey(), jetzt = z.von <= heute && heute <= z.bis;
    const wahl = art === 'zeit'
      ? `<label class="br-dat"><span>${L('von', 'с')}</span><input type="date" class="inp" id="brVon" value="${esc(b.von)}"></label><label class="br-dat"><span>${L('bis', 'по')}</span><input type="date" class="inp" id="brBis" value="${esc(b.bis)}"></label>`
      : `<div class="br-blatt"><button class="btn" id="brZur" ${i >= liste.length - 1 ? 'disabled' : ''} aria-label="${esc(t('Zeitraum davor', 'Предыдущий период'))}">‹</button>
          <select class="inp" id="brWahl" aria-label="${esc(t('Zeitraum wählen', 'Выбрать период'))}">${liste.map(x => `<option value="${x.von}" ${x.von === z.von ? 'selected' : ''}>${esc(brName(art, x))}</option>`).join('')}</select>
          <button class="btn" id="brVor" ${i <= 0 ? 'disabled' : ''} aria-label="${esc(t('Zeitraum danach', 'Следующий период'))}">›</button></div>
        ${jetzt ? '' : `<button class="btn small" id="brJetzt">${art === 'woche' ? L('Diese Woche', 'Текущая неделя') : L('Dieser Monat', 'Текущий месяц')}</button>`}`;
    const m = $('#main');
    m.innerHTML = `
      ${head('Auswertung', 'Анализ', 'Was in einem Zeitraum dazugekommen ist – bei dir und in deinem Team.', 'Что добавилось за период: у тебя и в твоей команде.')}
      ${brTabs()}
      <div class="br-wahl"><div class="segl" role="group" aria-label="${esc(t('Art des Zeitraums', 'Вид периода'))}">${BR_ARTEN.map(([k, d, r]) => `<button data-brart="${k}" aria-pressed="${art === k}" class="${art === k ? 'on' : ''}"${tipA(d, r)}>${esc(t(d, r))}</button>`).join('')}</div>${wahl}</div>
      <div id="brInhalt"></div>`;
    brTabsBind();
    m.querySelectorAll('[data-brart]').forEach(x => x.onclick = () => {
      const neu = x.dataset.brart; if (neu === art) return;
      if (neu === 'zeit') { b.von = z.von; b.bis = z.bis; } // eigener Zeitraum beginnt mit dem, was gerade zu sehen ist
      b.art = neu; brMerk('berichtArt', neu); viewBericht();
    });
    if (art !== 'zeit') {
      const geh = von => { brSetzen(von); viewBericht(); };
      $('#brWahl').onchange = e => geh(e.target.value);
      $('#brZur').onclick = async () => { await geh(liste[i + 1].von); const x = $('#brZur'); if (x) x.focus({ preventScroll: true }); };
      $('#brVor').onclick = async () => { await geh(liste[i - 1].von); const x = $('#brVor'); if (x) x.focus({ preventScroll: true }); };
      if ($('#brJetzt')) $('#brJetzt').onclick = () => { b.tag = ''; viewBericht(); };
    } else {
      const v = $('#brVon'), bb = $('#brBis');
      v.onchange = bb.onchange = () => { // beim Tippen des Jahres (0002 …) und bei leeren Feldern bleibt der Bericht, wie er ist
        if ([v, bb].some(x => !x.value || +x.value.slice(0, 4) < 1900 || x.validity.badInput)) return;
        b.von = v.value; b.bis = bb.value; brInhalt();
      };
    }
    await brInhalt();
  }
  /** Karten und Tabelle für den gewählten Zeitraum (die Auswahl darüber bleibt stehen) */
  async function brInhalt() {
    const z = brZeitraum(), k = window.Core.neueKontakte(state.contacts, z.von, z.bis), w = await call('berichtTermine', z.von, z.bis);
    const box = $('#brInhalt'); if (!box) return;
    const eig = Object.assign({}, k, w); state.br.eig = eig;
    const pct = n => (k.neu ? Math.round(n / k.neu * 100) : 0);
    const anteil = n => (k.neu ? t(`${pct(n)} % der neuen Kontakte`, `${pct(n)} % новых контактов`) : '');
    // Karten mit Kontakten öffnen das Kontakt-Potenzial mit genau diesem Zeitraum
    const karte = (id, de, ru, wert, unten, chip) => {
      const innen = `<div class="k">${esc(t(de, ru))}</div><div class="v">${wert}</div><div class="d">${esc(unten) || '&nbsp;'}</div><div class="d br-team" data-brs="${id}"></div>`;
      return chip !== undefined && viewAn('kontakte') ? `<button class="card br-karte" data-brk="${id}" data-chip2="${chip}" data-tip="${esc(t('Klick zeigt diese Kontakte', 'Нажми, чтобы увидеть эти контакты'))}">${innen}</button>` : `<div class="card" data-brk="${id}" data-tip="${esc(other(de, ru))}">${innen}</div>`;
    };
    box.innerHTML = `
      <div class="cards br-karten">
        ${karte('neu', 'Neue Kontakte', 'Новые контакты', k.neu, k.ohne ? t(`${k.ohne} ohne Angabe, woher`, `${k.ohne} без указания, откуда`) : t('im Zeitraum angelegt', 'заведены за период'), '')}
        ${karte('empf', 'Über Empfehlung', 'По рекомендации', k.empf, anteil(k.empf), 'empf')}
        ${karte('eigen', 'Eigenkontakte', 'Свои контакты', k.eigen, anteil(k.eigen), 'eigen')}
        ${karte('kunde', 'Schon Kunde', 'Уже клиенты', k.kunde, anteil(k.kunde), 'kunde')}
        ${karte('termine', 'Termine', 'Встречи', `${w.ok} / ${w.termine}`, t('stattgefunden / vereinbart', 'состоялось / назначено') + (w.aus ? t(` · ${w.aus}\u00A0ausgefallen`, ` · сорвалось\u00A0${w.aus}`) : ''))}
      </div>
      <p class="muted small br-hinweis">${esc(t('Es zählt der Tag, an dem der Kontakt eingetragen wurde. Kontakte aus einem Excel-Import zählen am Tag des Imports.', 'Считается день, когда контакт внесли в программу. Контакты из Excel считаются днём импорта.'))}</p>
      ${brTeamAn() ? '<div class="panel br-panel" id="brTeam"></div>' : ''}`;
    box.querySelectorAll('[data-chip2]').forEach(c => c.onclick = () => { brFilter(z, c.dataset.chip2); go('kontakte'); });
    if (!brTeamAn()) return;
    if (brNetz.key !== `${z.von}|${z.bis}`) Object.assign(brNetz, { key: `${z.von}|${z.bis}`, daten: null, fehler: '' });
    brTeamZeichnen(); brTeamSummen();
    brTeamLaden();
  }
  /** Kontakt-Potenzial auf den Zeitraum des Berichts stellen (nur eigene Kontakte, wie im Bericht gezählt) */
  function brFilter(z, chip) {
    filterLeer(); const f = state.f, a = NEU_ARTEN.find(x => { const y = window.Core.angelegtZeitraum(x[0]); return y.von === z.von && y.bis === z.bis; });
    if (a) f.neu = a[0]; else Object.assign(f, { neu: 'zeit', von: z.von, bis: z.bis });
    if (chip) f.chips.add(chip);
    f.vmNur = 'eigen';
  }
  /** in den Karten: Summe mit dem Team */
  function brTeamSummen() {
    const ich = pt.byId[brBezug()], u = brNetz.daten && ich && state.br.eig ? brUnter(ich) : null;
    document.querySelectorAll('[data-brs]').forEach(x => {
      const k = x.dataset.brs, e = state.br.eig;
      x.innerHTML = !u || !u.n || (k === 'termine' && !brNetz.daten.termine) ? '' : `${esc(t('mit Team:', 'с командой:'))} <b>${k === 'termine' ? `${e.ok + u.ok} / ${e.termine + u.termine}` : e[k] + u[k]}</b>`;
    });
  }
  const BR_SPALTEN = [
    ['neu', 'Neue Kontakte', 'Новые контакты', 'Im Zeitraum angelegt', 'Заведены за период'],
    ['empf', 'über Empfeh\u00ADlung', 'по рекомен\u00ADдации', 'Davon mit Eintrag bei „Empfohlen von“', 'Из них с отметкой, кто рекомендовал'],
    ['eigen', 'Eigen\u00ADkontakte', 'свои контакты', 'Davon als Eigenkontakt angekreuzt', 'Из них отмечены как свой контакт'],
    ['kunde', 'schon Kunde', 'уже клиенты', 'Davon heute schon Kunde', 'Из них сегодня уже клиенты'],
    ['termine', 'Termine vereinbart', 'Встреч назначено', 'Alle Termine im Wochenplan in diesem Zeitraum', 'Все встречи в Wochenplan за период'],
    ['ok', 'statt\u00ADgefunden', 'состоя\u00ADлось', 'Im Wochenplan als „hat stattgefunden“ markiert', 'Отмечены в Wochenplan как «состоялась»'],
    ['aus', 'ausge\u00ADfallen', 'сорва\u00ADлось', 'Im Wochenplan als „ist ausgefallen“ markiert', 'Отмечены в Wochenplan как «сорвалась»'],
  ];
  /** Tabelle: ich, meine direkten Partner (aufklappbar) und die Summe */
  function brTeamZeichnen() {
    const box = $('#brTeam'); if (!box) return;
    const kopf = `<h3>${ansicht ? esc(t(`${ansicht.name} und Team`, `${ansicht.name} и команда`)) : L('Ich und mein Team', 'Я и моя команда')} <small>${esc(brName(brArt(), brZeitraum()))}</small></h3>`;
    const ich = pt.byId[brBezug()], S = state.br;
    if (ich && !brKids(ich).length) { box.hidden = true; box.innerHTML = ''; return; } // noch keine Partner: die Karten sagen schon alles
    if (!brNetz.daten || !ich) {
      box.hidden = false;
      box.innerHTML = kopf + (brNetz.fehler ? `<p class="muted">${esc(brNetz.fehler)}. ${esc(t('Die Zahlen des Teams kommen aus der Cloud.', 'Цифры команды загружаются из облака.'))}</p><button class="btn small" id="brNochmal">${L('Nochmal versuchen', 'Попробовать ещё раз')}</button>` : `<p class="muted">${esc(t('Zahlen des Teams werden geladen …', 'Загружаются цифры команды …'))}</p>`);
      if ($('#brNochmal')) $('#brNochmal').onclick = () => { brNetz.fehler = ''; brTeamZeichnen(); brTeamLaden(true); };
      return;
    }
    box.hidden = false;
    const mitT = brNetz.daten.termine, tk = k => k === 'termine' || k === 'ok' || k === 'aus';
    const unter = new Map(), u = p => { if (!unter.has(p.id)) unter.set(p.id, brUnter(p)); return unter.get(p.id); };
    const zelle = (k, e, sub) => {
      if (tk(k) && !mitT) return '<td class="br-z"><span class="null">–</span></td>';
      const s2 = sub && sub.n ? sub[k] : 0;
      return `<td class="br-z" data-k="${k}"${s2 ? ` data-tip="${esc(t(`selbst ${e[k]}, Partner darunter ${s2}`, `сам(а) ${e[k]}, партнёры ниже ${s2}`))}"` : ''}><span class="br-zz"><b class="${e[k] ? '' : 'null'}">${e[k]}</b><small>${s2 ? `+ ${s2}` : ''}</small></span></td>`;
    };
    const ordnen = l => (S.sort ? sortRows(l, S, (p, k) => brVon(p.id)[k] + u(p)[k]) : l);
    const zeile = (p, tiefe) => {
      const kids = brKids(p), auf = S.auf.has(p.id);
      return `<tr data-brp="${p.id}"><td class="br-name sl"><span class="br-n" style="--t:${tiefe}">${kids.length ? `<button class="tg" data-brt="${p.id}" aria-expanded="${auf}" aria-label="${esc(auf ? t('zuklappen', 'свернуть') : t('aufklappen', 'развернуть'))}">${auf ? '▾' : '▸'}</button>` : '<span class="tg"></span>'}<button class="br-auf" data-bro="${p.id}" data-tip="${esc(t('Klick zeigt die neuen Kontakte dieses Partners', 'Нажми, чтобы увидеть новые контакты этого партнёра'))}">${esc(pname(p))}</button><i data-tip="${esc(sname(p.stufe))}">${esc(p.stufe)}</i></span></td>${BR_SPALTEN.map(c => zelle(c[0], brVon(p.id), u(p))).join('')}</tr>${auf ? ordnen(kids).map(k => zeile(k, tiefe + 1)).join('') : ''}`;
    };
    const eig = S.eig || BR_NULL, alle = u(ich), summe = {}; for (const k in BR_NULL) summe[k] = eig[k] + alle[k];
    const offenbar = brKids(ich).some(p => brKids(p).length), zu = brKids(ich).some(p => brKids(p).length && !S.auf.has(p.id));
    box.innerHTML = `<div class="br-kopf">${kopf}${offenbar ? `<button class="btn small" id="brAlle">${zu ? L('Alle aufklappen', 'Развернуть всё') : L('Alle zuklappen', 'Свернуть всё')}</button>` : ''}</div>
      <div class="tablewrap br-tab"><table class="grid"><thead><tr><th class="sl">${L('Partner', 'Партнёр')}</th>${BR_SPALTEN.map(c => `<th class="br-z sortable" data-sort="${c[0]}" data-tip="${esc(t(c[3], c[4]))}">${esc(t(c[1], c[2]))}${sortMark(S, c[0])}</th>`).join('')}</tr></thead>
        <tbody><tr class="br-ich"><td class="br-name sl"><span class="br-n" style="--t:0"><span class="tg"></span><b>${esc(pname(ich))}</b>${ansicht ? '' : ` <span class="pill">${esc(t('ich', 'я'))}</span>`}</span></td>${BR_SPALTEN.map(c => zelle(c[0], eig, null)).join('')}</tr>
        ${ordnen(brKids(ich)).map(p => zeile(p, 0)).join('')}</tbody>
        <tfoot><tr><td class="sl">${esc(t(`Zusammen (${alle.n + 1})`, `Вместе (${alle.n + 1})`))}</td>${BR_SPALTEN.map(c => zelle(c[0], summe, null)).join('')}</tr></tfoot></table></div>
      ${offenbar ? `<p class="muted small br-leg">${esc(t('„+ Zahl“ = Partner darunter. Pfeil ▸ zeigt sie einzeln.', '«+ число» – партнёры ниже. Стрелка ▸ показывает их по отдельности.'))}</p>` : ''}
      ${mitT ? '' : `<p class="muted small">${esc(t('Die Termine des Teams konnten nicht geladen werden.', 'Встречи команды загрузить не удалось.'))}</p>`}`;
    bindSort(box, S, brTeamZeichnen, () => -1);
    box.querySelectorAll('[data-brt]').forEach(x => x.onclick = () => { const id = x.dataset.brt; if (S.auf.has(id)) S.auf.delete(id); else S.auf.add(id); brTeamZeichnen(); const y = box.querySelector(`[data-brt="${id}"]`); if (y) y.focus({ preventScroll: true }); });
    box.querySelectorAll('[data-bro]').forEach(x => x.onclick = async () => { const p = pt.byId[x.dataset.bro]; if (!p) return; brFilter(brZeitraum(), ''); await ansichtOeffnen(p, x); if (ansicht && ansicht.id === p.id) state.br.zurueck = true; else filterLeer(); });
    if ($('#brAlle')) $('#brAlle').onclick = () => {
      if (zu) { const st = brKids(ich).slice(); while (st.length) { const p = st.pop(), k = brKids(p); if (k.length) S.auf.add(p.id); st.push(...k); } } else S.auf.clear();
      brTeamZeichnen();
    };
  }

  // =====================================================================
  // Daten & Backup
  // =====================================================================
  async function viewDaten() {
    info = await call('info');
    const backups = await call('listBackups');
    const web = api.mode === 'web';
    const btn = (a, de, ru, cls) => `<button class="btn ${cls || ''}" data-a="${a}">${L(de, ru)}</button>`;
    const fmtDate = iso => (iso ? new Date(iso).toLocaleString(lang === 'ru' ? 'ru-RU' : 'de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : t('noch nie', 'ещё ни разу'));
    let body;
    if (web && cloud && datenAus()) { // Bereich vom Betreuer ausgeschaltet: nur Konto und Programm
      body = `${head('Konto', 'Аккаунт', 'Dein Zugang und die Synchronisation.', 'Твой доступ и синхронизация.')}
      ${await cloudSection()}
      <div class="section"><h3>${L('Programm', 'Программа')}</h3><p>${esc(t('Version', 'Версия'))} ${esc(info.version)} · ${esc(t('Datenbank-Version', 'Версия базы'))} ${info.schema}.</p>
        <div class="toolbar">${btn('checkUpdates', 'Nach Updates suchen', 'Проверить обновления')}</div></div>`;
    } else if (web) {
      const last = await call('lastExport');
      const cs = await cloudSection();
      body = `
      ${cloud ? head('Daten & Backup', 'Данные и бэкап', 'Deine Daten liegen in der Cloud (Frankfurt) und zusätzlich auf diesem Gerät.', 'Твои данные хранятся в облаке (Франкфурт) и дополнительно на этом устройстве.')
        : head('Daten & Backup', 'Данные и бэкап', 'Die Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig als Datei (z. B. in iCloud Drive).', 'Данные хранятся только на этом устройстве. Регулярно сохраняйте их файлом (например, в iCloud Drive).')}
      ${cs}
      <div class="section"><h3>${L('Sicherung als Datei', 'Резервная копия файлом')}</h3>
        <p>${esc(t('Wichtig: Wenn Safari-Daten gelöscht werden oder das iPad zurückgesetzt wird, sind die Daten nur über diese Datei wiederherstellbar. Speichere sie über „Teilen → In Dateien sichern“ in iCloud Drive.', 'Важно: если очистить данные Safari или сбросить iPad, данные можно вернуть только из этого файла. Сохраните его через «Поделиться → Сохранить в Файлы» в iCloud Drive.'))}</p>
        <p>${esc(t('Letzte Sicherung: ', 'Последняя копия: '))}<b>${esc(fmtDate(last))}</b>${info.persisted ? '' : ` · <span class="muted">${esc(t('Speicher nicht dauerhaft geschützt – App über „Zum Home-Bildschirm“ öffnen.', 'Хранилище не защищено от очистки — открывайте программу с экрана «Домой».'))}</span>`}</p>
        <div class="toolbar">${btn('backupNow', 'Sicherung speichern', 'Сохранить копию', 'primary')}${btn('loadBackupFile', 'Sicherung laden …', 'Загрузить копию …')}</div></div>
      <div class="section"><h3>Excel</h3>
        <p>${esc(t('Export: alle Tabellen als .xlsx (z. B. für den Betreuer). Import: liest das Blatt „Kontakt-Potenzial“ (vorhandene Namen werden aktualisiert).', 'Экспорт: все таблицы в .xlsx (например, для Betreuer). Импорт: читает лист «Kontakt-Potenzial» (существующие имена обновляются).'))}</p>
        <div class="toolbar">${btn('exportExcel', 'Nach Excel exportieren', 'Экспорт в Excel')}${btn('importExcel', 'Aus Excel importieren …', 'Импорт из Excel …')}</div></div>
      <div class="section"><h3>${L('Automatische Schnappschüsse', 'Автоматические снимки')}</h3>
        <p>${esc(t('Einmal pro Tag, vor Import und vor Wiederherstellung (die letzten 10, auf diesem Gerät). Hilft bei Fehlern, ersetzt aber nicht die Sicherung als Datei.', 'Раз в день, перед импортом и восстановлением (последние 10, на этом устройстве). Помогает при ошибках, но не заменяет копию файлом.'))}</p>
        <div class="backups">${backups.map(b => `<div><span>${esc(b.file)}</span><span><span class="muted">${Math.round(b.size / 1024)} KB</span> <button class="btn small" data-restore="${esc(b.id)}">${L('Wiederherstellen', 'Восстановить')}</button></span></div>`).join('') || `<div class="muted">${esc(t('Noch keine.', 'Пока нет.'))}</div>`}</div></div>
      <div class="section"><h3>${L('Programm', 'Программа')}</h3><p>${esc(t('Version', 'Версия'))} ${esc(info.version)} · ${esc(t('Datenbank-Version', 'Версия базы'))} ${info.schema}. ${esc(t('Updates werden automatisch geladen; die Daten bleiben erhalten.', 'Обновления загружаются автоматически, данные сохраняются.'))}</p>
        <div class="toolbar">${btn('checkUpdates', 'Nach Updates suchen', 'Проверить обновления')}${cloud ? '' : btn('resetDemo', 'Alles löschen und Beispieldaten laden', 'Удалить всё и загрузить примеры', 'danger')}</div></div>`;
    } else {
      body = `
      ${head('Daten & Backup', 'Данные и бэкап', 'Deine Daten gehören dir und liegen in einer eigenen Datei auf deinem Computer.', 'Ваши данные принадлежат вам и лежат в отдельном файле на вашем компьютере.')}
      <div class="section"><h3>${L('Speicherort der Datenbank', 'Где хранится база данных')}</h3>
        <p>${esc(t('Die Datei liegt außerhalb des Programms. Ein Update ersetzt nur das Programm – die Datei bleibt, wie sie ist. Vor jedem Update wird automatisch ein Backup erstellt.', 'Файл лежит отдельно от программы. Обновление заменяет только программу, файл остаётся как есть. Перед каждым обновлением автоматически делается бэкап.'))}</p>
        <p><code>${esc(info.dbPath)}</code> · ${esc(t('Datenbank-Version', 'Версия базы'))} ${info.schema} · ${esc(t('App-Version', 'Версия программы'))} ${esc(info.version)}</p>
        <div class="toolbar">${btn('openDataFolder', 'Ordner öffnen', 'Открыть папку')}${btn('chooseDb', 'Andere Datenbank-Datei öffnen …', 'Открыть другой файл базы …')}</div></div>
      <div class="section"><h3>Excel</h3>
        <p>${esc(t('Export: alle Tabellen als .xlsx (z. B. für den Betreuer). Import: liest das Blatt „Kontakt-Potenzial“ (Spalten wie in der Tabelle; vorhandene Namen werden aktualisiert).', 'Экспорт: все таблицы в .xlsx (например, для Betreuer). Импорт: читает лист «Kontakt-Potenzial» (колонки как в таблице, существующие имена обновляются).'))}</p>
        <div class="toolbar">${btn('exportExcel', 'Nach Excel exportieren', 'Экспорт в Excel', 'primary')}${btn('importExcel', 'Aus Excel importieren …', 'Импорт из Excel …')}</div></div>
      <div class="section"><h3>${L('Backups', 'Резервные копии')}</h3>
        <p>${esc(t('Automatisch bei jedem Start (die letzten 30 bleiben erhalten), vor jedem Update und vor jedem Import. Ordner „Backups“ neben der Datenbank.', 'Автоматически при каждом запуске (хранятся последние 30), перед каждым обновлением и импортом. Папка «Backups» рядом с базой.'))}</p>
        <div class="toolbar">${btn('backupNow', 'Backup jetzt erstellen', 'Сделать бэкап сейчас')}</div>
        <div class="backups">${backups.map(b => `<div><span>${esc(b.file)}</span><span><span class="muted">${Math.round(b.size / 1024)} KB</span> <button class="btn small" data-restore="${esc(b.file)}">${L('Wiederherstellen', 'Восстановить')}</button></span></div>`).join('') || `<div class="muted">${esc(t('Noch keine Backups.', 'Бэкапов пока нет.'))}</div>`}</div></div>
      <div class="section"><h3>${L('Updates', 'Обновления')}</h3><p>${esc(t('Die App prüft beim Start, ob es eine neue Version gibt, und installiert sie auf Wunsch. (Im Prototyp noch nicht aktiv.)', 'Программа при запуске проверяет новую версию и устанавливает её по желанию. (В прототипе ещё не включено.)'))}</p>
        <div class="toolbar">${btn('checkUpdates', 'Nach Updates suchen', 'Проверить обновления')}</div></div>`;
    }
    $('#main').innerHTML = body;
    bindCloudSection();
    document.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const a = b.dataset.a;
      if (a === 'resetDemo' && !b.classList.contains('confirm')) { b.classList.add('confirm'); b.textContent = t('Wirklich alles löschen? Nochmal tippen', 'Точно удалить всё? Нажмите ещё раз'); return; }
      try {
        const r = await call(a);
        if (a === 'exportExcel' && r) toast(t('Gespeichert: ', 'Сохранено: ') + r);
        else if (a === 'importExcel' && r) toast(t(`Import: ${r.added} neu, ${r.updated} aktualisiert`, `Импорт: ${r.added} новых, ${r.updated} обновлено`));
        else if (a === 'backupNow' && r) toast(web ? t('Sicherung gespeichert', 'Копия сохранена') : t('Backup erstellt', 'Бэкап создан'));
        else if (a === 'loadBackupFile' && r) toast(t('Sicherung geladen', 'Копия загружена'));
        else if (a === 'checkUpdates') toast(r && r.message ? r.message : t('Prototyp: Update-Kanal noch nicht eingerichtet.', 'Прототип: канал обновлений ещё не настроен.'));
        else if (a === 'chooseDb' && r) toast(t('Datenbank geöffnet', 'База открыта'));
        viewDaten(); refreshCounts(); renderBanner();
      } catch (e) { /* Hinweis schon gezeigt */ }
    });
    document.querySelectorAll('[data-restore]').forEach(b => b.onclick = () => armRestore(b));
  }
  // Erinnerung (nur Web/iPad): Sicherung älter als 7 Tage
  async function renderBanner() {
    const el = $('#banner'); if (!el) return;
    if (cloud) {
      el.hidden = !hinweise.length;
      el.innerHTML = hinweise.length ? `<span>🔔 ${esc(lang === 'ru' ? hinweise[0].text_ru : hinweise[0].text_de)}${hinweise.length > 1 ? ` <span class="muted">(+${hinweise.length - 1})</span>` : ''}</span><button class="btn small primary" id="bannerBtn">OK</button>` : '';
      const hb = $('#bannerBtn'); if (hb) hb.onclick = async () => { const h = hinweise.shift(); renderBanner(); try { await api.call('hinweisGelesen', h.id); } catch (e) { /* */ } };
      return;
    }
    if (api.mode !== 'web' || !window.PP_PWA) { el.hidden = true; return; }
    const last = await call('lastExport');
    const due = !last || (Date.now() - new Date(last).getTime()) > 7 * 86400000;
    el.hidden = !due;
    el.innerHTML = due ? `<span>${esc(t('Letzte Sicherung ist älter als 7 Tage. Bitte jetzt als Datei sichern.', 'Последней копии больше 7 дней. Сохраните копию файлом.'))}</span><button class="btn small primary" id="bannerBtn">${L('Sicherung speichern', 'Сохранить копию')}</button>` : '';
    const b = $('#bannerBtn'); if (b) b.onclick = async () => { try { const r = await call('backupNow'); if (r) toast(t('Sicherung gespeichert', 'Копия сохранена')); renderBanner(); } catch (e) { /* */ } };
  }
  const ru2 = (de, ru) => t(de, ru);
  function armRestore(b) {
    if (!b.classList.contains('danger')) { b.classList.add('danger'); b.textContent = t('Sicher? Nochmal klicken', 'Точно? Нажмите ещё раз'); return; }
    call('restoreBackup', b.dataset.restore).then(() => { toast(t('Backup wiederhergestellt', 'Бэкап восстановлен')); viewDaten(); refreshCounts(); });
  }
  async function refreshCounts() { state.contacts = await call('listContacts'); refreshNav(); }

  // =====================================================================
  // Cloud: Anmeldung, erster Start, Einladung, Hinweise, Partner
  // =====================================================================
  const fmtTime = iso => (iso ? new Date(iso).toLocaleTimeString(lang === 'ru' ? 'ru-RU' : 'de-DE', { hour: '2-digit', minute: '2-digit' }) : '');
  const fmtDT = iso => (iso ? new Date(iso).toLocaleString(lang === 'ru' ? 'ru-RU' : 'de-DE', { dateStyle: 'short', timeStyle: 'short' }) : '—');
  const pname = p => `${p.vorname || ''} ${p.nachname || ''}`.trim() || p.email;
  function syncText(s) {
    if (!s) return '';
    switch (s.status) {
      case 'ok': return s.pending ? t(`${s.pending} Änderungen warten`, `${s.pending} изменений ждут отправки`) : t('Synchronisiert ', 'Синхронизировано ') + fmtTime(s.at);
      case 'busy': return t('Synchronisiere …', 'Синхронизация …');
      case 'offline': return t('Offline – auf dem Gerät gespeichert', 'Нет сети — сохранено на устройстве');
      case 'auth': return t('Anmeldung abgelaufen – bitte neu anmelden', 'Вход устарел — войди снова');
      case 'error': return t('Fehler bei der Synchronisation', 'Ошибка синхронизации');
      default: return t('Verbinde …', 'Подключение …');
    }
  }
  // ---------- Geburtstage oben, links neben „Synchronisiert“ (0.21, Wunsch Oleksii 29.12.2026) ----------
  // Knopf mit Torte: „Heute: n“, wenn heute jemand Geburtstag hat. Antippen zeigt gestern, heute, morgen und die zwei Tage danach
  // (montags auch den Samstag) und den nächsten Geburtstag danach. Dabei sind die Kontakte, die gerade zu sehen sind:
  // meine eigenen und die Kunden meiner VM – in den Daten eines Partners seine.
  const GEB_SVG = '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 1.6c1 1.2 1 2.3 0 2.8-1-.5-1-1.6 0-2.8z" fill="currentColor" stroke-width="1"/><path d="M10 6v2.4M4.9 8.4h10.2a1.7 1.7 0 0 1 1.7 1.7v6.7H3.2v-6.7a1.7 1.7 0 0 1 1.7-1.7zM3.2 12.2c1.1 1.3 2.3 1.3 3.4 0 1.1 1.3 2.3 1.3 3.4 0 1.1 1.3 2.3 1.3 3.4 0 1.1 1.3 2.3 1.3 3.4 0M2 16.8h16"/></svg>';
  const GEB_VOR = 3;
  const geb = { offen: false, html: '' };
  const gebTagName = x => (x.in === 0 ? t('Heute', 'Сегодня') : x.in === 1 ? t('Morgen', 'Завтра') : x.in === -1 ? t('Gestern', 'Вчера') : new Date(x.tag + 'T12:00:00').toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'de-DE', { weekday: 'long' }).replace(/^./, z => z.toUpperCase()));
  const gebDatum = tag => `${(lang === 'ru' ? WT_RU : WT_DE)[(new Date(tag + 'T12:00:00').getDay() + 6) % 7]} ${tag.slice(8, 10)}.${tag.slice(5, 7)}.`;
  const gebName = c => String(c.name || '').trim() || t('ohne Namen', 'без имени');
  const gebKey = c => (c.fremd ? 'f:' + c.fid : 'k:' + c.id);
  function gebZeile(x) {
    const c = x.c, tel = String(c.telefon || '').trim(), wahl = tel.replace(/[^\d+]/g, '');
    const wird = x.in < 0 ? t(`wurde ${x.wird}`, `исполнилось ${x.wird}`) : x.in ? t(`wird ${x.wird}`, `исполнится ${x.wird}`) : t(`wird ${x.wird}`, `исполняется ${x.wird}`);
    return `<div class="geb-z"><button data-geb="${esc(gebKey(c))}"${c.fremd ? ` title="${esc(t(`Kunde von ${c.fremd.name} (VM)`, `Клиент ${c.fremd.name} (VM)`))}"` : ''}><span class="geb-name">${esc(gebName(c))}</span>${c.fremd ? '<i>VM</i>' : ''}<span class="geb-wird">${esc(wird)}</span></button>${wahl.length > 4 ? `<a href="tel:${esc(wahl)}">${esc(tel)}</a>` : ''}</div>`;
  }
  function gebMenue(g, alle, heute) {
    const kopf = `<div class="geb-kopf"><b>${esc(t('Geburtstage', 'Дни рождения'))}</b>${ansicht ? `<small>${esc(ansicht.name)}</small>` : ''}</div>`;
    if (!g.mitDatum) return `<div class="geb-menu" role="dialog" aria-label="${esc(t('Geburtstage', 'Дни рождения'))}">${kopf}<p class="geb-leer">${esc(t('Noch kein Geburtsdatum eingetragen. Im Kontakt-Potenzial auf das Alter tippen und das genaue Geburtsdatum eingeben – dann erscheint der Geburtstag hier.', 'Пока нет ни одной даты рождения. В «Потенциале контактов» нажми на возраст и введи точную дату: тогда день рождения появится здесь.'))}</p></div>`;
    const gruppen = new Map([[0, []]]); // „Heute“ steht immer da, auch wenn niemand Geburtstag hat
    for (const x of g.tage) { if (!gruppen.has(x.in)) gruppen.set(x.in, []); gruppen.get(x.in).push(x); }
    const teile = [...gruppen.entries()].sort((a, b) => a[0] - b[0]).map(([n, l]) => {
      const x = l[0] || { in: 0, tag: heute };
      return `<div class="geb-tag${n === 0 ? ' heute' : n < 0 ? ' vorbei' : ''}"><div class="geb-tk"><b>${esc(gebTagName(x))}</b><span>${esc(gebDatum(x.tag))}</span></div>${l.map(gebZeile).join('') || `<div class="geb-keine">${esc(t('niemand', 'никого'))}</div>`}</div>`;
    });
    const n0 = g.naechste[0];
    const danach = n0 ? `<div class="geb-danach">${esc(t('Danach:', 'Дальше:'))} ${esc(gebDatum(n0.tag))} ${g.naechste.slice(0, 2).map(x => `<button data-geb="${esc(gebKey(x.c))}">${esc(gebName(x.c))}</button> (${x.wird})`).join(', ')}${g.naechste.length > 2 ? ` +${g.naechste.length - 2}` : ''}</div>` : '';
    return `<div class="geb-menu" role="dialog" aria-label="${esc(t('Geburtstage', 'Дни рождения'))}">${kopf}<div class="geb-liste">${teile.join('')}</div>${danach}
      <div class="geb-fuss">${esc(t(`Geburtsdatum eingetragen: ${g.mitDatum} von ${alle.length}`, `Дата рождения указана: ${g.mitDatum} из ${alle.length}`))}</div></div>`;
  }
  function renderGeb() {
    const el = $('#geb'); if (!el) return;
    let html = '';
    if (api && api.mode === 'web' && !info.anmeldung && viewAn('kontakte')) {
      const alle = state.contacts.concat(vmZeilen()), heute = heuteKey();
      const g = window.Core.geburtstage(alle, heute, new Date().getDay() === 1 ? 2 : 1, GEB_VOR);
      const n = g.tage.filter(x => x.in === 0).length;
      const kurz = [...new Set(g.tage.map(x => x.in))].map(k => { const l = g.tage.filter(x => x.in === k); return `${gebTagName(l[0])}: ${l.map(x => gebName(x.c)).join('; ')}`; });
      const tipp = [t('Geburtstage', 'Дни рождения'), ...(kurz.length ? kurz : [g.mitDatum ? t('in den nächsten Tagen niemand', 'в ближайшие дни никого') : t('noch kein Geburtsdatum eingetragen', 'дат рождения пока нет')])].join('\n');
      html = `<button class="geb-btn${n ? ' heute' : ''}" id="gebBtn" aria-haspopup="dialog" aria-expanded="${geb.offen}" aria-label="${esc(t('Geburtstage', 'Дни рождения'))}"${geb.offen ? '' : ` data-tip="${esc(tipp)}" data-note="1"`}>${GEB_SVG}${n ? `<span><em>${esc(t('Heute:', 'Сегодня:'))} </em>${n}</span>` : g.tage.length ? `<span>${g.tage.length}</span>` : ''}</button>${geb.offen ? gebMenue(g, alle, heute) : ''}`;
    }
    if (html === geb.html && el.firstChild) return;
    const fokus = el.contains(document.activeElement);
    geb.html = html; el.innerHTML = html;
    if (fokus && $('#gebBtn')) $('#gebBtn').focus({ preventScroll: true });
  }
  const gebZu = () => { if (!geb.offen) return; geb.offen = false; renderGeb(); };
  /** Kontakt im Kontakt-Potenzial zeigen (Filter weg, Zeile in die Mitte, kurz hervorgehoben) */
  async function zuKontakt(key) {
    filterLeer();
    await go('kontakte');
    const fid = key.startsWith('f:') ? key.slice(2) : '', id = fid ? null : +key.slice(2);
    const tr = zeileHolen(id, fid) || [...document.querySelectorAll('#ct tbody tr')].find(x => (fid ? x.dataset.fid === fid : +x.dataset.id === id));
    if (!tr) { toast(t('Kontakt nicht gefunden', 'Контакт не найден')); return; }
    zeileZeigen(tr);
  }
  document.addEventListener('click', e => {
    if (e.target.closest('#gebBtn')) { geb.offen = !geb.offen; renderGeb(); if (geb.offen) vmLaden(); return; }
    const z = e.target.closest('[data-geb]');
    if (z) { gebZu(); zuKontakt(z.dataset.geb); return; }
    if (geb.offen && !e.target.closest('.geb-menu')) gebZu();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') gebZu(); });
  setInterval(() => { if (!document.hidden) renderGeb(); }, 60000); // nach Mitternacht gilt der neue Tag
  document.addEventListener('visibilitychange', () => { if (!document.hidden) renderGeb(); });

  // ---------- Konto oben rechts: wer angemeldet ist, Synchronisation, Menü ----------
  const lokalNotiz = () => (window.PP_PWA ? t('Daten nur auf diesem Gerät', 'Данные только на этом устройстве') : t('Browser-Vorschau · Beispieldaten', 'Онлайн-превью · примеры'));
  const syncKlasse = s => (s.status === 'ok' && s.pending ? 'pend' : (s.status || 'start'));
  const acct = { offen: false, abmelden: false };
  function acctMenu() {
    const s = cloud.sync || {}, p = cloud.partner;
    const daten = datenAus() ? t('Mein Konto', 'Мой аккаунт') : t('Daten & Backup', 'Данные и бэкап');
    return `<div class="acct-menu" role="menu">
      <div class="am-head">${avatar(p, true)}<div><b>${esc(pname(p))}</b><small>${esc(cloud.email || p.email)}</small><small>${esc(p.stufe)}${p.is_admin ? ' · ' + esc(t('Hauptadministrator', 'главный администратор')) : ''}</small></div></div>
      <div class="am-sync st-${esc(syncKlasse(s))}"><span class="sdot"></span><span class="cl-st">${esc(syncText(s))}</span>
        ${s.status === 'auth' ? `<button class="btn small primary" data-am="login">${L('Neu anmelden', 'Войти снова')}</button>` : `<button class="btn small" data-am="sync" ${s.status === 'busy' ? 'disabled' : ''}>${L('Jetzt synchronisieren', 'Синхронизировать')}</button>`}</div>
      ${ansicht ? '' : `<button class="am-item" role="menuitem" data-am="daten">${esc(daten)}</button>`}
      <button class="am-item" role="menuitem" data-am="pw">${esc(t('Passwort ändern', 'Сменить пароль'))}</button>
      <button class="am-item" role="menuitem" data-am="mail">${esc(t('E-Mail (Login) ändern', 'Изменить e-mail (логин)'))}</button>
      <div class="am-sep"></div>
      <button class="am-item danger" role="menuitem" data-am="logout">${esc(!acct.abmelden ? t('Abmelden', 'Выйти') : s.pending ? t('Noch nicht alles gesendet – trotzdem abmelden?', 'Ещё не всё отправлено — всё равно выйти?') : t('Wirklich abmelden? Nochmal tippen', 'Точно выйти? Нажми ещё раз'))}</button>
    </div>`;
  }
  function renderCloudBox() {
    const el = $('#cloud'), bar = $('#topbar'); if (!el || !bar) return;
    if (!api || api.mode !== 'web' || !window.PPCloud || info.anmeldung) { bar.hidden = true; return; }
    bar.hidden = false;
    if (!cloud) {
      el.innerHTML = `<span class="tb-note">${esc(lokalNotiz())}</span><button class="btn small primary" data-cloud="login"${tipA('Mit Einladung deines Betreuers anmelden', 'Войти по приглашению твоего Betreuer')}>☁ ${esc(t('Anmelden', 'Войти'))}</button>`;
      return;
    }
    const s = cloud.sync || {}, p = cloud.partner;
    el.innerHTML = `<button class="sync-chip st-${esc(syncKlasse(s))}" data-cloud="${s.status === 'auth' ? 'login' : 'sync'}"${tipA(s.status === 'auth' ? 'Neu anmelden' : 'Jetzt synchronisieren', s.status === 'auth' ? 'Войти снова' : 'Синхронизировать сейчас')}><span class="sdot"></span><span class="cl-st">${esc(syncText(s))}</span></button>
      <button class="acct-btn${state.view === 'daten' ? ' aktiv' : ''}" data-cloud="menu" aria-haspopup="menu" aria-expanded="${acct.offen}"${tipA('Mein Konto', 'Мой аккаунт')}>${avatar(p)}<span class="an">${esc(pname(p))}</span><span class="chev">▾</span></button>
      ${acct.offen ? acctMenu() : ''}`;
  }
  const acctZu = () => { if (!acct.offen) return; acct.offen = false; acct.abmelden = false; renderCloudBox(); };
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-cloud]');
    if (b) {
      if (b.dataset.cloud === 'login') { acctZu(); openLogin(cloud ? cloud.email : ''); }
      else if (b.dataset.cloud === 'sync') call('syncNow').catch(() => {});
      else if (b.dataset.cloud === 'menu') { acct.offen = !acct.offen; acct.abmelden = false; renderCloudBox(); }
      return;
    }
    const m = e.target.closest('[data-am]');
    if (!m) { if (acct.offen && !e.target.closest('.acct-menu')) acctZu(); return; }
    const a = m.dataset.am;
    if (a === 'sync') { call('syncNow').catch(() => {}); return; }
    if (a === 'logout') {
      if (!acct.abmelden) { acct.abmelden = true; renderCloudBox(); return; }
      busy(m, true); await call('cloudLogout'); location.reload(); return;
    }
    acctZu();
    if (a === 'login') openLogin(cloud ? cloud.email : '');
    else if (a === 'daten') go('daten');
    else if (a === 'pw') openPasswortAendern();
    else if (a === 'mail') openEmailAendern();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') acctZu(); });

  function modal(html, wide) {
    $('#modal').innerHTML = `<div class="box ${wide === 'mid' ? 'mid' : wide ? 'wide' : 'narrow'}">${html}</div>`;
    $('#modal').classList.remove('hidden');
    $('#modal').onclick = e => { if (e.target.closest('[data-close]')) closeModal(); };
    $('#modal').onchange = null;
    // erstes Feld fokussieren – aber nicht, wenn schon in ein Feld des Fensters getippt wird
    const f = $('#modal input:not([readonly])'); if (f && !TOUCH) setTimeout(() => { const a = document.activeElement; if (f.isConnected && !(a && a !== document.body && $('#modal').contains(a))) f.focus(); }, 30);
    return $('#modal .box');
  }
  const closeModal = () => { $('#modal').classList.add('hidden'); $('#modal').innerHTML = ''; };
  const busy = (btn, on) => { if (!btn) return; btn.disabled = on; btn.classList.toggle('busy', on); };

  // ---------- Anmelden ----------
  function openLogin(email) {
    if (info.anmeldung) { closeModal(); renderAnmeldung(email); return; } // die Anmeldeseite ist schon da
    const box = modal(`<header><b>${L('Anmelden', 'Вход')}</b><button class="btn small" data-close>✕</button></header>
      <form class="body form" id="loginForm" autocomplete="on">
        <p class="muted">${esc(t('Mit der E-Mail und dem Passwort, das du über den Einladungslink deines Betreuers festgelegt hast.', 'С e-mail и паролем, который ты задал(а) по ссылке-приглашению от своего Betreuer.'))}</p>
        <label>${L('E-Mail', 'E-mail')}<input class="inp" name="email" type="email" autocomplete="username" required value="${esc(email || '')}"></label>
        <label>${L('Passwort', 'Пароль')}<input class="inp" name="password" type="password" autocomplete="current-password" required></label>
        <p class="small"><button type="button" class="btn textlink" data-a="vergessen">${L('Passwort vergessen?', 'Забыл(а) пароль?')}</button></p>
        <div class="err" hidden></div>
      </form>
      <footer><span class="muted" style="margin-right:auto">${esc(t('Noch kein Zugang? Dein Betreuer schickt dir einen Link.', 'Ещё нет доступа? Betreuer пришлёт тебе ссылку.'))}</span>
        <button class="btn primary" form="loginForm" type="submit">${L('Anmelden', 'Войти')}</button></footer>`);
    box.querySelector('#loginForm').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, btn = box.querySelector('button[type=submit]'), err = box.querySelector('.err');
      err.hidden = true; busy(btn, true);
      try {
        const r = await api.call('cloudLogin', f.email.value, f.password.value);
        await afterLogin(r);
      } catch (ex) { err.textContent = errText(ex); err.hidden = false; }
      busy(btn, false);
    };
    box.querySelector('[data-a=vergessen]').onclick = () => openVergessen(box.querySelector('#loginForm').email.value);
  }

  // ---------- Anmeldeseite (0.14.5): ohne Anmeldung keine Daten, nur Anmelden ----------
  function renderAnmeldung(email) {
    document.body.classList.add('anmeldeseite');
    // beim Neuzeichnen (Sprache, Farbe) bleibt stehen, was schon eingetippt ist
    const alt = $('#loginForm'), mail = email != null && email !== '' ? email : alt ? alt.email.value : '', pw = alt ? alt.password.value : '';
    $('#main').innerHTML = `<div class="anm-wrap"><section class="anm-karte" id="anmeldung" aria-labelledby="anmTitel">
      <div class="anm-kopf"><span class="logo">P+</span><div><b>Partner+</b><small>${esc((TEST ? 'TEST · ' : '') + t('Prototyp 0.22.0', 'Прототип 0.22.0'))}</small></div></div>
      <h1 id="anmTitel">${L('Anmelden', 'Вход')}</h1>
      <p class="anm-text">${esc(t('Bitte melde dich mit deinem Konto an. Deine Daten siehst du nach der Anmeldung.', 'Войди под своим аккаунтом. Свои данные ты увидишь после входа.'))}</p>
      <form class="anm-form" id="loginForm" autocomplete="on">
        <label>${L('E-Mail', 'E-mail')}<input class="inp" name="email" type="email" autocomplete="username" required value="${esc(mail)}"></label>
        <label>${L('Passwort', 'Пароль')}<input class="inp" name="password" type="password" autocomplete="current-password" required></label>
        <div class="err" hidden></div>
        <button class="btn primary anm-los" type="submit">${L('Anmelden', 'Войти')}</button>
        <button type="button" class="btn textlink anm-vergessen" data-a="vergessen">${L('Passwort vergessen?', 'Забыл(а) пароль?')}</button>
      </form>
      <p class="anm-hinweis">${esc(t('Noch kein Zugang? Dein Betreuer schickt dir einen Einladungslink.', 'Ещё нет доступа? Betreuer пришлёт тебе ссылку-приглашение.'))}</p>
      <div class="anm-fuss">
        <div class="seg">${['de', 'ru'].map(l => `<button type="button" data-anm-lang="${l}" class="${lang === l ? 'on' : ''}">${l.toUpperCase()}</button>`).join('')}</div>
        <div class="seg"><button type="button" data-anm-theme="light" class="${theme === 'light' ? 'on' : ''}">☀ ${esc(t('Hell', 'Светлая'))}</button><button type="button" data-anm-theme="dark" class="${theme === 'dark' ? 'on' : ''}">☾ ${esc(t('Dunkel', 'Тёмная'))}</button></div>
      </div>
    </section></div>`;
    const box = $('#anmeldung'), form = box.querySelector('#loginForm');
    form.password.value = pw;
    form.onsubmit = async e => {
      e.preventDefault();
      const btn = form.querySelector('button[type=submit]'), err = form.querySelector('.err');
      err.hidden = true; busy(btn, true);
      try { const r = await api.call('cloudLogin', form.email.value, form.password.value); await afterLogin(r); }
      catch (ex) { err.textContent = errText(ex); err.hidden = false; }
      busy(btn, false);
    };
    box.querySelector('[data-a=vergessen]').onclick = () => openVergessen(form.email.value);
    box.querySelector('.anm-fuss').onclick = e => {
      const l = e.target.closest('[data-anm-lang]'), th = e.target.closest('[data-anm-theme]');
      if (l && l.dataset.anmLang !== lang) {
        lang = l.dataset.anmLang; document.documentElement.lang = lang;
        try { localStorage.setItem(LS('lang'), lang); } catch (err) { /* */ }
        call('saveSetting', 'lang', lang).catch(() => {}); // nur im Arbeitsspeicher; ein neues Konto übernimmt die Sprache
        renderAnmeldung();
      } else if (th && th.dataset.anmTheme !== theme) {
        theme = th.dataset.anmTheme; applyTheme();
        try { localStorage.setItem(LS('theme'), theme); } catch (err) { /* */ }
        call('saveSetting', 'theme', theme).catch(() => {});
        renderAnmeldung();
      }
    };
    const leer = !form.email.value ? form.email : form.password;
    if (!TOUCH && !alt && $('#modal').classList.contains('hidden')) setTimeout(() => { if (leer.isConnected && !form.contains(document.activeElement)) leer.focus(); }, 30);
  }

  // ---------- Passwort vergessen: E-Mail mit Code → neues Passwort ----------
  function openVergessen(email) {
    const box = modal(`<header><b>${L('Passwort vergessen', 'Забыл(а) пароль')}</b><button class="btn small" data-close>✕</button></header>
      <form class="body form" id="vgForm">
        <p class="muted">${esc(t('Gib die E-Mail ein, mit der du dich anmeldest. Du bekommst eine E-Mail mit einem Code für ein neues Passwort.', 'Введи e-mail, с которым входишь. Придёт письмо с кодом для нового пароля.'))}</p>
        <label>${L('E-Mail', 'E-mail')}<input class="inp" name="email" type="email" autocomplete="username" required value="${esc(email || '')}"></label>
        <div class="err" hidden></div>
      </form>
      <footer><button class="btn" data-a="back">${L('Zurück', 'Назад')}</button><button class="btn primary" form="vgForm" type="submit">${L('Code senden', 'Отправить код')}</button></footer>`);
    box.querySelector('[data-a=back]').onclick = () => openLogin(box.querySelector('#vgForm').email.value);
    box.querySelector('#vgForm').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, btn = box.querySelector('button[type=submit]'), err = box.querySelector('.err');
      err.hidden = true; busy(btn, true);
      try { await window.PPCloud.passwortVergessen(f.email.value); openNeuesPasswort(f.email.value.trim(), null); }
      catch (ex) { err.textContent = errText(ex); err.hidden = false; busy(btn, false); }
    };
  }
  /** Neues Passwort festlegen. zugang = null: mit Code aus der E-Mail; sonst Zugang aus dem Link der E-Mail. */
  function openNeuesPasswort(email, zugang) {
    const mitCode = !zugang;
    const box = modal(`<header><b>${L('Neues Passwort', 'Новый пароль')}</b><button class="btn small" data-close>✕</button></header>
      <form class="body form" id="npForm">
        ${mitCode ? `<p>${esc(t(`Wenn es zu ${email} einen Zugang gibt, kommt gleich eine E-Mail mit einem Code. Schau auch im Spam-Ordner nach. Der Code gilt eine Stunde.`, `Если для ${email} есть доступ, сейчас придёт письмо с кодом. Загляни и в папку «Спам». Код действует один час.`))}</p>
        <label>${L('Code aus der E-Mail', 'Код из письма')}<input class="inp" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="12" required></label>`
        : `<label>${L('E-Mail (dein Login)', 'E-mail (твой логин)')}<input class="inp" name="email" type="email" autocomplete="username" readonly value="${esc(email)}"></label>`}
        <label>${L('Neues Passwort (mindestens 10 Zeichen)', 'Новый пароль (не короче 10 знаков)')}<input class="inp" name="p1" type="password" autocomplete="new-password" required></label>
        <label>${L('Passwort wiederholen', 'Повтори пароль')}<input class="inp" name="p2" type="password" autocomplete="new-password" required></label>
        <div class="err" hidden></div>
      </form>
      <footer>${mitCode ? `<button class="btn" data-a="nochmal">${L('Neuen Code senden', 'Прислать новый код')}</button>` : ''}<button class="btn primary" form="npForm" type="submit">${L('Passwort speichern und anmelden', 'Сохранить пароль и войти')}</button></footer>`);
    const err = box.querySelector('.err');
    const zeige = m => { err.textContent = m; err.hidden = false; };
    const nb = box.querySelector('[data-a=nochmal]');
    if (nb) nb.onclick = async () => {
      err.hidden = true; busy(nb, true);
      try { await window.PPCloud.passwortVergessen(email); zugang = null; toast(t('Neuer Code ist unterwegs', 'Новый код отправлен')); } catch (ex) { zeige(errText(ex)); }
      busy(nb, false);
    };
    box.querySelector('#npForm').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, btn = box.querySelector('button[type=submit]');
      err.hidden = true;
      if (f.p1.value.length < 10) return zeige(t(ERR.password_short[0], ERR.password_short[1]));
      if (f.p1.value !== f.p2.value) return zeige(t('Die Passwörter sind nicht gleich', 'Пароли не совпадают'));
      busy(btn, true);
      try {
        // der Code gilt nur einmal: nach erfolgreicher Prüfung den Zugang behalten (z. B. falls das Passwort abgelehnt wird)
        if (!zugang) zugang = await window.PPCloud.codePruefen(email, f.code.value);
        await window.PPCloud.neuesPasswort(zugang, f.p1.value);
        const r = await api.call('cloudLogin', zugang.email || email, f.p1.value);
        toast(t('Neues Passwort gespeichert', 'Новый пароль сохранён'));
        await afterLogin(r);
      } catch (ex) { zeige(errText(ex)); }
      busy(btn, false);
    };
  }
  /** Link aus der E-Mail (falls die Vorlage einen Link statt Code schickt): #access_token=…&type=recovery oder #error_code=… */
  async function recoveryAusLink() {
    const h = new URLSearchParams(location.hash.replace(/^#/, ''));
    const istReset = h.get('type') === 'recovery' && h.get('access_token');
    const fehler = h.get('error_code') || (h.get('error') && h.get('error_description') ? h.get('error') : null);
    if (!istReset && !fehler) return false;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* */ }
    if (istReset) {
      try { const z = await window.PPCloud.linkPruefen(h.get('access_token')); openNeuesPasswort(z.email, z); return true; } catch (e) { /* abgelaufen → Hinweis unten */ }
    }
    const box = modal(`<header><b>Partner+</b><button class="btn small" data-close>✕</button></header>
      <div class="body form"><p>${esc(t('Dieser Link aus der E-Mail ist abgelaufen oder schon benutzt. Fordere einfach einen neuen Code an.', 'Эта ссылка из письма устарела или уже использована. Просто запроси новый код.'))}</p></div>
      <footer><button class="btn" data-close>OK</button><button class="btn primary" data-a="neu">${L('Neuen Code anfordern', 'Запросить новый код')}</button></footer>`);
    box.querySelector('[data-a=neu]').onclick = () => openVergessen('');
    return true;
  }

  // Nach der Anmeldung: Datenbank für dieses Konto vorbereiten (einmal je Gerät)
  async function afterLogin(r) {
    if (r.same) { closeModal(); cloud = await api.call('cloudState'); renderSide(); call('syncNow').catch(() => {}); return; }
    if (r.ready) { location.reload(); return; }
    // Neue Partner beginnen leer; Daten vom Server werden geladen. Daten ohne Anmeldung lassen sich später unter „Daten & Backup“ übernehmen.
    return runSetup(r.server ? 'server' : 'empty', r);
  }
  async function runSetup(choice, r) {
    const box = modal(`<header><b>${L('Einrichten', 'Настройка')}</b></header>
      <div class="body form"><p class="progress">${esc(choice === 'server' ? t('Deine Daten werden geladen …', 'Загружаю твои данные …') : t('Dein Konto wird eingerichtet …', 'Настраиваю твой аккаунт …'))}</p><div class="err" hidden></div></div>
      <footer><button class="btn" data-a="back" hidden>${L('Zurück', 'Назад')}</button><button class="btn primary" data-a="retry" hidden>${L('Nochmal versuchen', 'Попробовать ещё раз')}</button></footer>`);
    try {
      const counts = await api.call('cloudSetup', choice);
      box.querySelector('.progress').textContent = t(`Fertig: ${counts.contacts || 0} Kontakte. Partner+ startet neu …`, `Готово: ${counts.contacts || 0} контактов. Partner+ перезапускается …`);
      setTimeout(() => location.reload(), 900);
    } catch (ex) {
      const err = box.querySelector('.err'); err.textContent = errText(ex); err.hidden = false;
      const rb = box.querySelector('[data-a=retry]'); rb.hidden = false; rb.onclick = () => runSetup(choice, r);
      const bb = box.querySelector('[data-a=back]'); bb.hidden = false; bb.textContent = t('Abmelden', 'Выйти'); bb.onclick = async () => { await api.call('cloudLogout'); location.reload(); };
    }
  }

  // ---------- Einladungslink (#einladung=…) ----------
  async function openInvite(tok) {
    const clearHash = () => { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* */ } };
    let inv = null;
    try { inv = await window.PPCloud.einladungInfo(tok); } catch (e) { toast(errText(e)); return; }
    if (!inv) {
      const box = modal(`<header><b>Partner+</b><button class="btn small" data-close>✕</button></header><div class="body form"><p>${esc(cloud
        ? t('Dieser Link ist schon benutzt. Du bist bereits angemeldet, alles in Ordnung.', 'Эта ссылка уже использована. Ты уже вошёл, всё в порядке.')
        : t('Dieser Link ist schon benutzt oder abgelaufen. Ein Link funktioniert nur einmal. Wenn du dein Passwort schon festgelegt hast, melde dich einfach mit E-Mail und Passwort an. Sonst bitte deinen Betreuer um einen neuen Link.', 'Эта ссылка уже использована или устарела: ссылка работает один раз. Если ты уже задал пароль, просто войди с e-mail и паролем. Иначе попроси у Betreuer новую ссылку.'))}</p></div>
        <footer>${cloud ? '' : `<button class="btn" data-a="login">${L('Anmelden', 'Войти')}</button>`}<button class="btn primary" data-close>OK</button></footer>`);
      const lb = box.querySelector('[data-a=login]'); if (lb) lb.onclick = () => openLogin('');
      clearHash(); return;
    }
    const reset = inv.art === 'reset';
    const box = modal(`<header><b>${esc(reset ? t('Neues Passwort festlegen', 'Новый пароль') : t('Willkommen bei Partner+', 'Добро пожаловать в Partner+'))}</b><button class="btn small" data-close>✕</button></header>
      <form class="body form" id="invForm">
        <p>${esc(reset ? t(`Hallo ${inv.vorname}, lege ein neues Passwort fest.`, `Привет, ${inv.vorname}! Задай новый пароль.`)
          : inv.betreuer ? t(`Hallo ${inv.vorname}, ${inv.betreuer} lädt dich zu Partner+ ein. Lege dein Passwort fest – damit meldest du dich auf allen Geräten an.`, `Привет, ${inv.vorname}! ${inv.betreuer} приглашает тебя в Partner+. Задай свой пароль — с ним ты будешь входить на всех устройствах.`)
          : t(`Hallo ${inv.vorname}, lege dein Passwort fest – damit meldest du dich auf allen Geräten an.`, `Привет, ${inv.vorname}! Задай свой пароль — с ним ты будешь входить на всех устройствах.`))}</p>
        <label>${L('E-Mail (dein Login)', 'E-mail (твой логин)')}<input class="inp" name="email" type="email" autocomplete="username" readonly value="${esc(inv.email)}"></label>
        <label>${L('Passwort (mindestens 10 Zeichen)', 'Пароль (не короче 10 знаков)')}<input class="inp" name="p1" type="password" autocomplete="new-password" required></label>
        <label>${L('Passwort wiederholen', 'Повтори пароль')}<input class="inp" name="p2" type="password" autocomplete="new-password" required></label>
        <div class="err" hidden></div>
      </form>
      <footer><span class="muted" style="margin-right:auto">${esc(t('Link gültig bis ', 'Ссылка действует до ') + fmtDT(inv.gueltig_bis))}</span><button class="btn primary" form="invForm" type="submit">${esc(reset ? t('Passwort speichern', 'Сохранить пароль') : t('Passwort festlegen und anmelden', 'Задать пароль и войти'))}</button></footer>`);
    box.querySelector('#invForm').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, btn = box.querySelector('button[type=submit]'), err = box.querySelector('.err');
      err.hidden = true;
      if (f.p1.value.length < 10) { err.textContent = t(ERR.password_short[0], ERR.password_short[1]); err.hidden = false; return; }
      if (f.p1.value !== f.p2.value) { err.textContent = t('Die Passwörter sind nicht gleich', 'Пароли не совпадают'); err.hidden = false; return; }
      busy(btn, true);
      try {
        await window.PPCloud.einladungAnnehmen(tok, f.p1.value);
        clearHash();
        const r = await api.call('cloudLogin', inv.email, f.p1.value);
        await afterLogin(r);
      } catch (ex) {
        const k = ex.body && ex.body.error; err.textContent = k && ERR[k] ? t(ERR[k][0], ERR[k][1]) : errText(ex); err.hidden = false;
      }
      busy(btn, false);
    };
  }

  // ---------- Hinweise vom Server (z. B. „du wurdest verschoben“) ----------
  let hinweise = [];
  hooks.hinweise = h => { hinweise = h || []; renderBanner(); };
  hooks.status = s => { if (cloud) { cloud.sync = Object.assign({}, s); renderCloudBox(); } };
  let changePending = false;
  const editing = () => { const a = document.activeElement; return !$('#modal').classList.contains('hidden') || !!(a && a.closest && a.closest('#main') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || !!document.querySelector('#cellmenu:not([hidden])'); };
  hooks.change = () => { if (state.view === 'partner') return; if (editing()) { changePending = true; return; } render(); };
  // Eigene Partnerzeile vom Server (alle 10 Minuten): Bereiche, Admin, Stufe können sich geändert haben
  hooks.me = p => {
    if (!cloud || !p) return;
    const merk = x => JSON.stringify([x.bereiche_aus, x.is_admin, x.stufe]);
    const anders = merk(cloud.partner) !== merk(p);
    cloud.partner = p;
    if (!anders) return;
    renderSide();
    if (editing() || pt.drag) refreshNav(); else render();
  };
  document.addEventListener('focusout', () => setTimeout(() => { if (changePending && !editing()) { changePending = false; render(); } }, 300));

  // ---------- Partner: Baum mit Ziehen, Karte, Bereiche, Admin, Protokoll (0.9) ----------
  const STATUS = { angelegt: ['angelegt', 'создан'], eingeladen: ['eingeladen', 'приглашён'], aktiv: ['aktiv', 'активен'], deaktiviert: ['ausgeschieden', 'выбыл'] };
  const STUFE_FARBE = { VM: '#868e96', VBA: '#2f9e44', AL: '#1f5fbf', RGS: '#7048e8', GS: '#e8590c', HGS: '#c92a2a', RD1: '#0c8599', RD2: '#0b7285', DL: '#8f5d00' };
  let stufenCache = null;
  const pt = { list: [], me: null, byId: {}, kids: {}, wurzeln: [], auf: new Set(), sel: null, off: false, q: '', drag: null, erst: true, nachZiehen: 0, alle: false };
  const MQ_SCHMAL = window.matchMedia ? matchMedia('(max-width: 899px)') : null;
  const schmal = () => !!(MQ_SCHMAL && MQ_SCHMAL.matches);
  const rangOf = c => ((stufenCache || []).find(s => s.code === c) || {}).rang || 0;
  const kann = c => !!((stufenCache || []).find(s => s.code === c) || {}).kann_partner;
  const sname = c => { const s = (stufenCache || []).find(x => x.code === c); return s ? `${s.code} · ${t(s.name_de, s.name_ru)}` : c; };
  const initialen = p => (((p.vorname || '')[0] || '') + ((p.nachname || '')[0] || '') || (p.email || '?')[0]).toUpperCase();
  const avatar = (p, big) => `<span class="av${big ? ' big' : ''}" style="--c:${STUFE_FARBE[p.stufe] || '#868e96'}">${esc(initialen(p))}</span>`;
  const inAst = (p, a) => p.path === a.path || String(p.path).startsWith(a.path + '.'); // p liegt im Ast von a
  const unterMir = p => p.id !== pt.me.id && inAst(p, pt.me);
  // Hauptadministrator: standardmäßig nur der eigene Ast (ich und darunter); „Alle Partner zeigen“ blendet den ganzen Baum ein (0.14.1)
  const nurAst = () => !!(pt.me && pt.me.is_admin && !pt.alle && pt.byId[pt.me.id]);
  const imBlick = p => !nurAst() || inAst(p, pt.me);
  const andereAeste = () => (pt.me && pt.me.is_admin ? pt.list.filter(p => !inAst(p, pt.me)) : []);
  const darfBearbeiten = p => p.id !== pt.me.id && (unterMir(p) || pt.me.is_admin);
  // 0.15: auch der Admin verschiebt nur noch in seinem eigenen Ast (fremde, parallele Strukturen nicht)
  const darfZiehen = p => p.status !== 'deaktiviert' && p.id !== pt.me.id && unterMir(p) && !p.is_owner;
  /** Warum darf p nicht zu z? null = erlaubt (gleiche Regeln wie partner_verschieben auf dem Server) */
  function warumNicht(p, z) {
    if (!z || z.id === p.id) return 'selbst';
    if (p.betreuer_id === z.id) return 'schon_dort';
    if (z.status === 'deaktiviert') return 'betreuer_deaktiviert';
    if (inAst(z, p)) return 'kreis';
    if (!kann(z.stufe)) return 'vm_ohne_partner';
    if (!unterMir(p) || p.is_owner || !(z.id === pt.me.id || unterMir(z))) return 'fremde_struktur';
    return null;
  }
  /** Ast bis zu id aufklappen (id selbst und alle Betreuer darüber). true, wenn sich etwas geändert hat */
  function ptWeg(id) {
    let x = pt.byId[id], neu = false;
    if (!x && id) { if (!pt.auf.has(id)) { pt.auf.add(id); neu = true; } return neu; }
    while (x) { if (!pt.auf.has(x.id)) { pt.auf.add(x.id); neu = true; } x = pt.byId[x.betreuer_id]; }
    return neu;
  }
  const sichtKids = p => (pt.kids[p.id] || []).filter(k => (pt.off || k.status !== 'deaktiviert') && imBlick(k));
  const klappbar = () => pt.list.filter(p => imBlick(p) && sichtKids(p).length);
  // Kontakt-Potenzial (Anzahl Kontakte) und Kunden: eigene und im ganzen Team darunter ohne eigene (0.15). null = Server ohne 0006 / fremder Ast
  const eigeneKz = p => (pt.kz && inAst(p, pt.me) ? (pt.kz[p.id] || { kontakte: 0, kunden: 0 }) : null);
  // 0.18 (Wunsch Oleksii 27.12.): Wochenplan der laufenden Woche – geplant oder leer, wie viele Termine. null = Server ohne 0008 / fremder Ast / nicht aktiv
  // Anzeige für aktive Partner (auch „leer“) – und für alle anderen nur, wenn für die Woche wirklich etwas geplant ist
  const eigeneWoche = p => (pt.woche && inAst(p, pt.me) && (p.status === 'aktiv' || pt.woche[p.id]) ? (pt.woche[p.id] || { stunden: 0, termine: 0, ok: 0, aus: 0 }) : null);
  const wocheText = w => {
    const std = (Math.round(w.stunden * 100) / 100).toLocaleString(lang === 'ru' ? 'ru-RU' : 'de-DE');
    if (!w.stunden) return t('nichts geplant', 'ничего не запланировано');
    const erg = [w.ok ? t(`${w.ok} stattgefunden`, `состоялось ${w.ok}`) : '', w.aus ? t(`${w.aus} ausgefallen`, `сорвалось ${w.aus}`) : ''].filter(Boolean).join(', ');
    return t(`${std} Std. geplant, ${w.termine} Termine`, `запланировано ${std} ч, встреч ${w.termine}`) + (erg ? ` (${erg})` : '');
  };
  const kwKurz = () => `${t('KW', 'нед.')} ${pt.kw ? pt.kw.week : ''}`;
  const teamKz = p => {
    if (!eigeneKz(p)) return null;
    const r = { kontakte: 0, kunden: 0 }; const st = [...(pt.kids[p.id] || [])];
    while (st.length) { const x = st.pop(); if (x.status !== 'deaktiviert') { const k = pt.kz[x.id]; if (k) { r.kontakte += k.kontakte; r.kunden += k.kunden; } } st.push(...(pt.kids[x.id] || [])); }
    return r;
  };
  const teamGroesse = p => { let n = 0; const st = [...(pt.kids[p.id] || [])]; while (st.length) { const x = st.pop(); if (x.status !== 'deaktiviert') n++; st.push(...(pt.kids[x.id] || [])); } return n; };

  async function ptLaden() {
    const kw = isoWeek(new Date()); // 0.18: laufende Kalenderwoche
    const [list, st, me, kz, wo] = await Promise.all([api.call('partners'), stufenCache ? Promise.resolve(stufenCache) : api.call('stufen'), api.call('me'),
      api.call('partnerKennzahlen').catch(() => null), // ohne Migration 0006 einfach keine Zahlen
      api.call('partnerWoche', kw.year, kw.week).catch(() => null)]); // ohne Migration 0008 einfach keine Wochen-Anzeige
    stufenCache = st; pt.list = list || []; pt.me = me;
    pt.kw = kw;
    pt.woche = Array.isArray(wo) ? Object.fromEntries(wo.map(r => [r.partner_id, { stunden: +r.stunden || 0, termine: +r.termine || 0, ok: +r.stattgefunden || 0, aus: +r.ausgefallen || 0 }])) : null;
    pt.kz = Array.isArray(kz) ? Object.fromEntries(kz.map(r => [r.partner_id, { kontakte: +r.kontakte || 0, kunden: +r.kunden || 0 }])) : null;
    const merk = p => JSON.stringify([p.bereiche_aus, p.is_admin, p.stufe]);
    const anders = merk(cloud.partner) !== merk(me);
    cloud.partner = me;
    if (anders) { renderSide(); refreshNav(); }
    pt.byId = Object.fromEntries(pt.list.map(p => [p.id, p]));
    pt.kids = {};
    for (const p of pt.list) if (p.betreuer_id && pt.byId[p.betreuer_id]) (pt.kids[p.betreuer_id] = pt.kids[p.betreuer_id] || []).push(p);
    const ord = (a, b) => (a.status === 'deaktiviert') - (b.status === 'deaktiviert') || rangOf(b.stufe) - rangOf(a.stufe) || pname(a).localeCompare(pname(b), 'de');
    Object.values(pt.kids).forEach(k => k.sort(ord));
    pt.wurzeln = pt.list.filter(p => !p.betreuer_id || !pt.byId[p.betreuer_id]).sort(ord);
    if (pt.sel && !pt.byId[pt.sel]) pt.sel = null;
    if (pt.erst) { pt.erst = false; ptWeg(me.id); } // Start: alles zugeklappt, nur ich (und darüber) offen → meine direkten Partner sichtbar (0.14.2)
  }
  async function viewPartner() {
    const h = () => head('Partner', 'Партнёры', 'Dein Team als Baum.', 'Твоя команда в виде дерева.');
    if (!pt.me) $('#main').innerHTML = `${h()}<div class="loading">…</div>`;
    try { await ptLaden(); } catch (e) { $('#main').innerHTML = `${h()}<div class="loading">${esc(errText(e))}</div>`; return; }
    if (state.view === 'partner') ptZeichnen();
  }
  /** Nach einer Aktion: neu laden, Baum und Karte auffrischen (oeffnen: Karte auf schmalem Bildschirm wieder zeigen) */
  async function ptNeu(oeffnen) {
    try { await ptLaden(); } catch (e) { toast(errText(e)); }
    if (state.view !== 'partner' || !$('#main .ptree')) return;
    const main = $('#main'), y = main.scrollTop;
    ptZeichnen(oeffnen); main.scrollTop = y;
  }

  function ptZeichnen(oeffnen) {
    const me = pt.me;
    if (pt.sel && pt.byId[pt.sel] && !imBlick(pt.byId[pt.sel])) { pt.sel = null; if ($('#modal .pp')) closeModal(); } // Karte aus einem ausgeblendeten Ast schließen
    const neu = me.is_admin || kann(me.stufe);
    const offN = pt.list.filter(p => p.status === 'deaktiviert' && imBlick(p)).length;
    const fremd = andereAeste();
    $('#main').innerHTML = `${head('Partner', 'Партнёры',
        me.is_admin ? (fremd.length && !pt.alle ? 'Du siehst deinen Ast: dich und dein Team. Als Hauptadministrator kannst du mit „Alle Partner zeigen“ den ganzen Baum einblenden und ordnen. Kundendaten siehst du nur von dir und deinem Team.' : 'Als Hauptadministrator siehst und ordnest du den ganzen Baum. Kundendaten siehst du nur von dir und deinem Team.') : 'Du siehst dich, deinen Betreuer und dein Team.',
        me.is_admin ? (fremd.length && !pt.alle ? 'Ты видишь свою ветку: себя и свою команду. Как главный администратор ты можешь включить «Alle Partner zeigen» и видеть и упорядочивать всё дерево. Данные клиентов видишь только свои и своей команды.' : 'Как главный администратор ты видишь и упорядочиваешь всё дерево. Данные клиентов видишь только свои и своей команды.') : 'Ты видишь себя, своего Betreuer и свою команду.',
        neu ? `<button class="btn primary" id="pNew">+ ${L('Neuer Partner', 'Новый партнёр')}</button>` : '')}
      <div class="ptools">
        <input class="inp" id="pSuche" type="search" placeholder="${esc(t('Partner suchen …', 'Найти партнёра …'))}" value="${esc(pt.q)}">
        ${fremd.length ? `<label class="check palle" data-tip="${esc(t('Nur für den Hauptadministrator: auch alle anderen Äste zeigen', 'Только для главного администратора: показать и все другие ветки'))}"><input type="checkbox" id="pAlle" ${pt.alle ? 'checked' : ''}> <span id="pAlleTxt"></span></label>` : ''}
        ${offN ? `<label class="check"><input type="checkbox" id="pOff" ${pt.off ? 'checked' : ''}> ${esc(t(`Ausgeschiedene zeigen (${offN})`, `Показать выбывших (${offN})`))}</label>` : ''}
        <span class="grow"></span>
        <button class="btn small" id="pAuf"></button>
        <button class="btn small" id="pLog">${L('Protokoll', 'Журнал')}</button>
      </div>
      <p class="muted small phint">${esc(TOUCH
        ? t('Verschieben: am Griff ⠿ festhalten und auf den neuen Betreuer ziehen. Antippen öffnet die Karte.', 'Перенос: зажми ⠿ и перетащи на нового Betreuer. Нажатие открывает карточку.')
        : t('Verschieben: Partner auf den neuen Betreuer ziehen (das ganze Team geht mit). Klick öffnet die Karte.', 'Перенос: перетащи партнёра на нового Betreuer (вся его команда переходит с ним). Клик открывает карточку.'))}</p>
      <div class="playout"><ul class="ptree" id="pTree"></ul><aside class="ppanel" id="pPanel"></aside></div>`;
    const tree = $('#pTree');
    ptBaum(); ptPanel(!!oeffnen);
    const pn = $('#pNew'); if (pn) pn.onclick = () => openNewPartner(pt.list.filter(imBlick), me, rangOf, pt.sel);
    const pa = $('#pAlle'); if (pa) pa.onchange = () => ptAlle(pa.checked);
    $('#pSuche').oninput = e => { pt.q = e.target.value; if (!pt.q.trim() && pt.sel) ptWeg(pt.sel); ptBaum(); }; // nach der Suche bleibt der gewählte Partner sichtbar
    const po = $('#pOff'); if (po) po.onchange = () => { pt.off = po.checked; ptBaum(); };
    $('#pAuf').onclick = () => {
      const k = klappbar();
      if (k.some(p => !pt.auf.has(p.id))) k.forEach(p => pt.auf.add(p.id)); // alles auf
      else { pt.auf.clear(); ptWeg(me.id); } // zurück zum Start: nur meine direkten Partner
      ptBaum();
    };
    $('#pLog').onclick = openProtokoll;
    tree.addEventListener('click', e => {
      if (pt.nachZiehen) { pt.nachZiehen = 0; return; } // Klick, der direkt aus dem Loslassen kommt
      if (e.target.closest('[data-alle]')) { ptAlle(true); return; }
      const tg = e.target.closest('[data-tg]');
      if (tg) { const id = tg.dataset.tg; if (pt.auf.has(id)) pt.auf.delete(id); else pt.auf.add(id); ptBaum(); return; }
      const n = e.target.closest('.pnode[data-id]'); if (!n) return;
      ptWaehlen(n.dataset.id);
    });
    tree.addEventListener('keydown', e => {
      const n = e.target.closest && e.target.closest('.pnode[data-id]');
      if (n && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ptWaehlen(n.dataset.id); }
    });
    ptZiehen(tree);
  }
  /** Partner antippen: Karte öffnen und seinen Ast aufklappen (seine direkten Partner zeigen) */
  function ptWaehlen(id) {
    pt.sel = id;
    if (!pt.q.trim() && ptWeg(id)) {
      ptBaum();
      const n = document.querySelector(`#pTree .pnode[data-id="${id}"]`); if (n) n.focus({ preventScroll: true });
    } else ptMarkSel();
    ptPanel(true);
  }
  /** Sichtbare Wurzeln: im eigenen Ast nur ich, sonst alle Wurzeln */
  const ptWurzeln = () => {
    if (nurAst()) return [pt.byId[pt.me.id]];
    const meins = pt.wurzeln.find(w => pt.me && inAst(pt.me, w)); // eigener Ast zuerst
    return meins ? [meins, ...pt.wurzeln.filter(w => w !== meins)] : pt.wurzeln;
  };
  /** Hauptadministrator: ganzen Baum ein- oder ausblenden (gilt bis zum Neuladen der Seite) */
  function ptAlle(an) {
    pt.alle = !!an;
    ptZeichnen(false);
  }
  if (MQ_SCHMAL && MQ_SCHMAL.addEventListener) MQ_SCHMAL.addEventListener('change', () => {
    if (state.view !== 'partner' || !pt.me || !$('#main .ptree')) return;
    if ($('#modal .pp')) closeModal();
    ptPanel(false);
  });

  function ptBaum() {
    const tree = $('#pTree'); if (!tree) return;
    const me = pt.me, q = pt.q.trim().toLowerCase();
    const passt = p => (pname(p) + ' ' + p.email + ' ' + p.stufe).toLowerCase().includes(q);
    let sicht = null; // Suche: Treffer und ihre Betreuer darüber
    if (q) {
      sicht = new Set();
      for (const p of pt.list) if (passt(p)) { let x = p; while (x && !sicht.has(x.id)) { sicht.add(x.id); x = pt.byId[x.betreuer_id]; } }
    }
    const trifft = p => (pt.off || p.status !== 'deaktiviert') && (!sicht || sicht.has(p.id));
    const zeigen = p => trifft(p) && imBlick(p);
    const knoten = p => {
      const kids = (pt.kids[p.id] || []).filter(zeigen);
      const zu = !q && kids.length && !pt.auf.has(p.id);
      const st = STATUS[p.status] || [p.status, p.status];
      const ctx = !me.is_admin && p.id !== me.id && !unterMir(p); // mein Betreuer: nur zur Orientierung
      const n = ctx ? 0 : teamGroesse(p); // vom Betreuer sehe ich nur mich, nicht sein ganzes Team
      const direkt = (pt.kids[p.id] || []).filter(x => x.status !== 'deaktiviert').length;
      return `<li>
        <div class="pnode${p.id === me.id ? ' me' : ''}${p.status === 'deaktiviert' ? ' off' : ''}${p.zugang_gesperrt && p.status !== 'deaktiviert' ? ' gesperrt' : ''}${ctx ? ' ctx' : ''}${pt.sel === p.id ? ' sel' : ''}" data-id="${p.id}" tabindex="0">
          ${kids.length ? `<button class="tg" data-tg="${p.id}" aria-label="${esc(zu ? t('aufklappen', 'развернуть') : t('zuklappen', 'свернуть'))}">${zu ? '▸' : '▾'}</button>` : '<span class="tg"></span>'}
          ${avatar(p)}
          <span class="pn-main"><span class="pn-name">${esc(pname(p))}${p.id === me.id ? ` <span class="pill">${esc(t('ich', 'я'))}</span>` : ''}${p.is_admin ? ` <span class="pill adm">${esc(t('Admin', 'Админ'))}</span>` : ''}${ctx ? ` <span class="pill">${esc(t('dein Betreuer', 'твой Betreuer'))}</span>` : ''}</span>
            <span class="pn-sub"><b data-tip="${esc(sname(p.stufe))}">${esc(p.stufe)}</b> · ${p.zugang_gesperrt && p.status !== 'deaktiviert' ? `<span class="st-gesperrt">🔒 ${esc(t('Zugang gesperrt', 'доступ отключён'))}</span>` : `<span class="st-${esc(p.status)}">${esc(t(st[0], st[1]))}</span>`}</span></span>
          ${n ? `<span class="pn-anz${zu ? ' zu' : ''}" data-tip="${esc(t(`Partner darunter: ${direkt} direkt, ${n} insgesamt`, `Партнёров ниже: ${direkt} напрямую, всего ${n}`))}"><b>${n}</b><small>${esc(t('im Team', 'в команде'))}</small></span>` : ''}
          ${kzHtml(p, n, ctx)}
          ${wocheHtml(p, ctx)}
          ${darfZiehen(p) ? '<span class="grip" data-grip title="⠿">⠿</span>' : ''}
        </div>
        ${kids.length && !zu ? `<ul class="tkids">${kids.map(knoten).join('')}</ul>` : ''}
      </li>`;
    };
    const w = ptWurzeln().filter(zeigen);
    // Suche im eigenen Ast: Treffer in anderen Ästen nennen, mit Knopf zum Einblenden
    const fremdTreffer = q && nurAst() ? andereAeste().filter(p => (pt.off || p.status !== 'deaktiviert') && passt(p)).length : 0;
    tree.innerHTML = (w.map(knoten).join('') || `<li class="muted pempty">${esc(q ? t('Keine Treffer in deinem Ast.', 'В твоей ветке ничего не найдено.') : t('Noch keine Partner.', 'Партнёров пока нет.'))}</li>`)
      + (fremdTreffer ? `<li class="pmehr"><span class="muted">${esc(t(`${fremdTreffer} weitere Treffer in anderen Ästen`, `Ещё найдено в других ветках: ${fremdTreffer}`))}</span> <button class="btn small" data-alle>${L('Alle Partner zeigen', 'Показать всех партнёров')}</button></li>` : '');
    const at = $('#pAlleTxt');
    if (at) { const n = andereAeste().filter(p => pt.off || p.status !== 'deaktiviert').length; at.textContent = t(`Alle Partner zeigen (+${n})`, `Показать всех партнёров (+${n})`); }
    const auf = $('#pAuf'); if (auf) auf.innerHTML = klappbar().some(p => !pt.auf.has(p.id)) ? L('Alle aufklappen', 'Развернуть всё') : L('Alle zuklappen', 'Свернуть всё');
  }
  function ptMarkSel() {
    document.querySelectorAll('#pTree .pnode.sel').forEach(n => n.classList.remove('sel'));
    const n = pt.sel && document.querySelector(`#pTree .pnode[data-id="${pt.sel}"]`); if (n) n.classList.add('sel');
  }

  function wocheHtml(p, ctx) {
    const w = !ctx && eigeneWoche(p); if (!w) return '';
    const tip = `${t('Wochenplan', 'Wochenplan')} ${kwKurz()}: ${wocheText(w)}`;
    return w.stunden
      ? `<span class="pn-anz kz wo" data-kz="woche" data-tip="${esc(tip)}"><b>${w.termine}</b><small>${esc(t('Termine', 'встреч'))} ${esc(kwKurz())}</small></span>`
      : `<span class="pn-anz kz wo leer" data-kz="woche" data-tip="${esc(tip)}"><b>–</b><small>${esc(kwKurz())} ${esc(t('leer', 'пусто'))}</small></span>`;
  }
  function kzHtml(p, n, ctx) {
    const e = !ctx && eigeneKz(p); if (!e) return '';
    const tk = n ? teamKz(p) : null;
    const kTxt = (k, de, ru) => t(`${de}: ${k.kontakte} Kontakte, davon ${k.kunden} Kunden`, `${ru}: контактов ${k.kontakte}, из них клиентов ${k.kunden}`);
    return `${tk ? `<span class="pn-anz kz" data-kz="team" data-tip="${esc(kTxt(tk, 'Kontakt-Potenzial im Team (ohne eigene)', 'Потенциал команды (без своих)'))}"><b>${tk.kontakte}</b><small>${esc(t('Team-Pot.', 'потенц.'))}</small></span>` : ''}
          <span class="pn-anz kz" data-kz="eigen" data-tip="${esc(kTxt(e, 'Eigene', 'Свои'))}"><b>${e.kontakte}</b><small>${esc(t('eigene', 'свои'))}</small></span>`;
  }

  // Ziehen mit Maus, Finger oder Stift (Pointer Events; auf Touch nur am Griff, damit Scrollen geht)
  function ptZiehen(tree) {
    tree.addEventListener('pointerdown', e => {
      if (e.button !== 0 || pt.drag) return;
      const node = e.target.closest('.pnode[data-id]'); if (!node) return;
      const p = pt.byId[node.dataset.id]; if (!p || !darfZiehen(p)) return;
      const griff = !!e.target.closest('[data-grip]');
      if (e.pointerType !== 'mouse' && !griff) return;
      if (!griff && e.target.closest('button, input, select, a')) return;
      if (griff) e.preventDefault();
      const d = { p, node, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, id: e.pointerId, an: false, ziel: null, zielEl: null, ghost: null, raf: 0 };
      pt.drag = d;
      const main = $('#main');
      const suchen = () => {
        const el = document.elementFromPoint(d.x, d.y), n = el && el.closest('#pTree .pnode[data-id]');
        const z = n ? pt.byId[n.dataset.id] : null;
        if (d.zielEl && d.zielEl !== n) d.zielEl.classList.remove('drop-ok', 'drop-no');
        d.zielEl = n; d.ziel = z;
        const why = d.ghost.querySelector('.why'); d.ghost.classList.remove('ok', 'no');
        if (n && z && z.id !== d.p.id) {
          const r = warumNicht(d.p, z);
          n.classList.toggle('drop-ok', !r); n.classList.toggle('drop-no', !!r);
          d.ghost.classList.add(r ? 'no' : 'ok');
          why.textContent = r ? errText({ code: r }) : t(`zu ${pname(z)}`, `к ${pname(z)}`);
        } else why.textContent = t('auf den neuen Betreuer ziehen', 'перетащи на нового Betreuer');
      };
      const anfangen = () => {
        d.an = true;
        const n = teamGroesse(p);
        d.ghost = document.createElement('div'); d.ghost.className = 'pghost';
        d.ghost.innerHTML = `${avatar(p)}<span><span>${esc(pname(p))}${n ? ` <span class="muted">+${n}</span>` : ''}</span><span class="why"></span></span>`;
        document.body.appendChild(d.ghost);
        node.classList.add('dragging'); document.body.classList.add('pdragging');
        const loop = () => { // am Rand automatisch scrollen
          const r = main.getBoundingClientRect(), v = d.y < r.top + 48 ? -1 : d.y > r.bottom - 48 ? 1 : 0;
          if (v) { main.scrollTop += v * 12; suchen(); }
          d.raf = requestAnimationFrame(loop);
        };
        d.raf = requestAnimationFrame(loop);
      };
      const bewegen = ev => {
        if (ev.pointerId !== d.id) return;
        d.x = ev.clientX; d.y = ev.clientY;
        if (!d.an) { if (Math.hypot(d.x - d.x0, d.y - d.y0) < (griff ? 3 : 7)) return; anfangen(); }
        ev.preventDefault();
        d.ghost.style.transform = `translate(${Math.round(d.x + 14)}px, ${Math.round(d.y + 12)}px)`;
        suchen();
      };
      const ende = (ev, fallen) => {
        if (ev && ev.pointerId !== undefined && ev.pointerId !== d.id) return;
        window.removeEventListener('pointermove', bewegen); window.removeEventListener('pointerup', hoch);
        window.removeEventListener('pointercancel', weg); window.removeEventListener('keydown', taste);
        cancelAnimationFrame(d.raf);
        const ziel = d.an && fallen ? d.ziel : null;
        if (d.ghost) d.ghost.remove();
        if (d.zielEl) d.zielEl.classList.remove('drop-ok', 'drop-no');
        node.classList.remove('dragging'); document.body.classList.remove('pdragging');
        pt.drag = null;
        if (!d.an) return;
        pt.nachZiehen = 1; setTimeout(() => { pt.nachZiehen = 0; }, 0);
        if (!ziel) return;
        const r = warumNicht(p, ziel);
        if (r) { if (r !== 'selbst') toast(errText({ code: r })); return; }
        verschiebenFragen(p, ziel, false);
      };
      const hoch = ev => ende(ev, true), weg = ev => ende(ev, false);
      const taste = ev => { if (ev.key === 'Escape') ende(null, false); };
      window.addEventListener('pointermove', bewegen, { passive: false });
      window.addEventListener('pointerup', hoch); window.addEventListener('pointercancel', weg); window.addEventListener('keydown', taste);
    });
  }

  // warte (ms): „Ja“ erst danach klickbar – ein schneller Doppelklick bestätigt so nicht gleich die zweite Frage mit
  function bestaetigen(titel, text, ok, gefahr, warte) {
    return new Promise(res => {
      const box = modal(`<header><b>${esc(titel)}</b><button class="btn small" data-close>✕</button></header>
        <div class="body form"><p style="white-space:pre-line">${esc(text)}</p></div>
        <footer><button class="btn" data-a="nein">${L('Abbrechen', 'Отмена')}</button><button class="btn ${gefahr ? 'danger' : 'primary'}" data-a="ja">${esc(ok)}</button></footer>`);
      let fertig = false;
      const fin = v => { if (fertig) return; fertig = true; closeModal(); res(v); };
      const ja = box.querySelector('[data-a=ja]');
      ja.onclick = () => fin(true);
      if (warte) { ja.disabled = true; setTimeout(() => { ja.disabled = false; }, warte); }
      box.querySelector('[data-a=nein]').onclick = () => fin(false);
      box.querySelector('[data-close]').onclick = () => fin(false);
    });
  }
  async function verschiebenFragen(p, z, ausKarte) {
    const n = teamGroesse(p);
    const hinweis = !inAst(p, pt.me) && (z.id === pt.me.id || inAst(z, pt.me)); // fremden Partner zu sich holen → Hinweise an alle
    const ok = await bestaetigen(t('Partner verschieben', 'Перенести партнёра'),
      t(`${pname(p)}${n ? ` mit ${n} Partner${n === 1 ? '' : 'n'} im Team` : ''} zu ${pname(z)} verschieben?`, `Перенести ${pname(p)}${n ? ` вместе с командой (${n})` : ''} к ${pname(z)}?`)
      + (hinweis ? '\n\n' + t('Der Partner, sein bisheriger Betreuer und der Eigentümer bekommen einen Hinweis.', 'Партнёр, его прежний Betreuer и владелец получат уведомление.') : ''),
      t('Verschieben', 'Перенести'));
    if (!ok) { if (ausKarte) ptPanel(true); return; }
    try { await api.call('partnerVerschieben', p.id, z.id); ptWeg(z.id); toast(t(`Verschoben zu ${pname(z)}`, `Перенесено к ${pname(z)}`)); } catch (e) { toast(errText(e)); }
    await ptNeu(ausKarte);
  }

  // ---------- Karte eines Partners ----------
  function ptPanel(oeffnen) {
    const p = pt.sel && pt.byId[pt.sel];
    const side = $('#pPanel');
    if (schmal()) { // iPad hochkant, Handy: Karte als Fenster
      if (side) { side.hidden = true; side.innerHTML = ''; }
      const offen = $('#modal .pp');
      if (!p) { if (offen) closeModal(); return; }
      if (!offen && !oeffnen) return;
      if (!offen && !$('#modal').classList.contains('hidden')) return; // ein anderes Fenster ist offen
      const box = modal(`<div class="pp">${panelHtml(p, true)}</div>`);
      box.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { pt.sel = null; ptMarkSel(); }));
      panelBind(box, p);
      return;
    }
    if (!side) return;
    side.hidden = false;
    side.innerHTML = p ? `<div class="pp">${panelHtml(p, false)}</div>`
      : `<div class="pp-empty muted">${esc(t('Tippe auf einen Partner, um seine Karte zu öffnen: Zugang, Stufe, Bereiche, Protokoll.', 'Нажми на партнёра, чтобы открыть его карточку: доступ, ступень, разделы, журнал.'))}</div>`;
    if (p) panelBind(side, p);
  }
  function panelHtml(p, fenster) {
    const me = pt.me, self = p.id === me.id, edit = darfBearbeiten(p), off = p.status === 'deaktiviert';
    const st = STATUS[p.status] || [p.status, p.status];
    const b = pt.byId[p.betreuer_id];
    const direkt = (pt.kids[p.id] || []).filter(x => x.status !== 'deaktiviert').length, alle = teamGroesse(p);
    const ctx = !me.is_admin && !self && !unterMir(p);
    const out = [];
    out.push(`<div class="pp-head">${avatar(p, true)}<div><b class="pp-name">${esc(pname(p))}</b><div class="muted small">${esc(sname(p.stufe))}</div></div>${fenster ? '<button class="btn small" data-close>✕</button>' : ''}</div>`);
    out.push(`<dl class="pp-facts">
      <dt>${L('E-Mail', 'E-mail')}</dt><dd>${esc(p.email)}</dd>
      ${p.telefon ? `<dt>${L('Telefon', 'Телефон')}</dt><dd>${esc(p.telefon)}</dd>` : ''}
      <dt>${L('Status', 'Статус')}</dt><dd><span class="pill st-${esc(p.status)}">${esc(t(st[0], st[1]))}</span>${p.zugang_gesperrt && !off ? ` <span class="pill st-gesperrt">🔒 ${esc(t('Zugang gesperrt', 'доступ отключён'))}</span>` : ''}${p.is_admin ? ` <span class="pill adm">${esc(t('Hauptadministrator', 'Главный администратор'))}</span>` : ''}</dd>
      <dt>Betreuer</dt><dd>${b ? esc(pname(b)) : p.betreuer_id ? '…' : esc(t('— Wurzel —', '— корень —'))}</dd>
      ${ctx ? '' : `<dt>${L('Team', 'Команда')}</dt><dd>${esc(t(`${direkt} direkt, ${alle} insgesamt`, `${direkt} напрямую, всего ${alle}`))}</dd>
      ${eigeneKz(p) ? `${alle ? `<dt>${L('Potenzial Team', 'Потенциал команды')}</dt><dd>${esc(t(`${teamKz(p).kontakte} Kontakte, ${teamKz(p).kunden} Kunden (ohne eigene)`, `контактов ${teamKz(p).kontakte}, клиентов ${teamKz(p).kunden} (без своих)`))}</dd>` : ''}
      <dt>${L('Eigene', 'Свои')}</dt><dd>${esc(t(`${eigeneKz(p).kontakte} Kontakte, ${eigeneKz(p).kunden} Kunden`, `контактов ${eigeneKz(p).kontakte}, клиентов ${eigeneKz(p).kunden}`))}</dd>` : ''}
      ${eigeneWoche(p) ? `<dt>${L('Wochenplan', 'Wochenplan')} ${esc(kwKurz())}</dt><dd${eigeneWoche(p).stunden ? '' : ' class="pp-woche-leer"'}>${esc(wocheText(eigeneWoche(p)))}</dd>` : ''}
      <dt>${L('Synchronisiert', 'Синхронизация')}</dt><dd>${esc(fmtDT(p.letzte_sync))}</dd>`}
    </dl>`);
    // Kundendaten des Partners (nur eigenes Team; ändern nur direkter Betreuer mit Erlaubnis)
    if (unterMir(p)) {
      const darf = p.betreuer_id === me.id && p.betreuer_darf_bearbeiten && !off;
      const offen = ansicht && ansicht.id === p.id;
      out.push(`<div class="pp-sec"><h4>${L('Kundendaten', 'Данные клиентов')}</h4>
        <p class="muted small">${esc(darf ? t(`${p.vorname || pname(p)} hat dir erlaubt, die Daten zu ändern.`, `${p.vorname || pname(p)} разрешил(а) тебе менять данные.`)
          : p.betreuer_id === me.id ? t(`Nur ansehen. Ändern geht, wenn ${p.vorname || pname(p)} es im eigenen Konto erlaubt: Daten & Backup → Cloud → „Mein Betreuer … darf meine Daten ändern“.`, `Только просмотр. Менять можно, если ${p.vorname || pname(p)} разрешит это в своём аккаунте: Daten & Backup → Cloud → «Mein Betreuer … darf meine Daten ändern».`)
          : t('Nur ansehen (nicht dein direkter Partner).', 'Только просмотр (не твой прямой партнёр).'))}</p>
        <div class="toolbar"><button class="btn small primary" data-pa="daten" ${offen ? 'disabled' : ''}>${offen ? L('Ist geöffnet', 'Уже открыто') : L('Daten öffnen', 'Открыть данные')}</button></div></div>`);
    }
    // Zugang
    // Zugang sperren, ohne auszuscheiden (0.14.4): gehört zum Abschnitt „Zugang“
    const sperre = edit && !off && !p.is_owner && !self ? `<div class="pp-sperre${p.zugang_gesperrt ? ' pp-gesperrt' : ''}"><label class="check"><input type="checkbox" data-pa="sperre" ${p.zugang_gesperrt ? 'checked' : ''}> <b>${esc(t('Zugang gesperrt', 'Доступ отключён'))}</b></label>
        <p class="muted small">${esc(p.zugang_gesperrt
          ? t(`${p.vorname || pname(p)} kann sich nicht anmelden. Er/sie bleibt in deinem Team, die Daten bleiben für dich sichtbar. Häkchen weg = Zugang wieder frei.`, `${p.vorname || pname(p)} не может войти. Остаётся в твоей команде, данные тебе по-прежнему видны. Снять птичку — доступ снова открыт.`)
          : t('Mit Häkchen kann sich der Partner nicht mehr anmelden, bleibt aber im Team. Seine Daten bleiben für dich und alle darüber sichtbar.', 'С птичкой партнёр не сможет войти, но останется в команде. Его данные остаются видны тебе и всем выше.'))}</p></div>` : '';
    const zug = [];
    if (edit && !off && !p.zugang_gesperrt && p.status !== 'aktiv') zug.push(`<button class="btn small primary" data-pa="inv">${L(p.status === 'eingeladen' ? 'Neuer Einladungslink' : 'Einladen', p.status === 'eingeladen' ? 'Новая ссылка-приглашение' : 'Пригласить')}</button>`);
    if (unterMir(p) && !off && !p.zugang_gesperrt && p.status === 'aktiv') zug.push(`<button class="btn small" data-pa="reset">${L('Passwort zurücksetzen', 'Сбросить пароль')}</button>`);
    if (zug.length || sperre) out.push(`<div class="pp-sec"><h4>${L('Zugang', 'Доступ')}</h4>${zug.length ? `<div class="toolbar">${zug.join('')}</div>` : ''}${sperre}</div>`);
    // Stufe und Verschieben
    if (edit && !off) {
      const stufen = stufenCache.filter(s => me.is_admin || s.rang <= rangOf(me.stufe)).filter(s => s.kann_partner || !direkt || s.code === p.stufe);
      out.push(`<div class="pp-sec"><h4>${L('Stufe', 'Ступень')}</h4><select class="inp" data-pa="stufe">${stufen.map(s => `<option value="${s.code}" ${s.code === p.stufe ? 'selected' : ''}>${esc(s.code + ' · ' + t(s.name_de, s.name_ru))}</option>`).join('')}</select></div>`);
    }
    if (darfZiehen(p)) {
      const ziele = pt.list.filter(z => imBlick(z) && !warumNicht(p, z)).sort((a, c) => String(a.path).localeCompare(String(c.path)));
      const tiefe = z => String(z.path).split('.').length, min = Math.min(...pt.list.map(tiefe));
      if (ziele.length) out.push(`<div class="pp-sec"><h4>${L('Verschieben zu …', 'Перенести к …')}</h4><div class="pp-row"><select class="inp" data-pa="ziel">${ziele.map(z => `<option value="${z.id}">${'  '.repeat(tiefe(z) - min)}${esc(pname(z))} (${esc(z.stufe)})</option>`).join('')}</select><button class="btn small" data-pa="move">${L('Verschieben', 'Перенести')}</button></div></div>`);
    }
    // Bereiche
    if (edit && !off) {
      const aus = p.bereiche_aus || [];
      out.push(`<div class="pp-sec"><h4>${L('Bereiche', 'Разделы')}</h4>
        <p class="muted small">${esc(t('Ausgeschaltete Bereiche erscheinen nicht im Menü. Die Daten bleiben erhalten und werden weiter synchronisiert.', 'Выключенные разделы не показываются в меню. Данные сохраняются и синхронизируются дальше.'))}</p>
        <div class="pp-ber">${VIEWS.filter(v => v.id).map(v => `<label class="check"><input type="checkbox" data-ber="${v.id}" ${aus.includes(v.id) ? '' : 'checked'}> ${esc(t(v.de, v.ru))}</label>`).join('')}</div>
        ${alle ? `<label class="check"><input type="checkbox" data-pa="ast"> ${esc(t(`Genauso für das ganze Team darunter (${alle})`, `Так же для всей команды ниже (${alle})`))}</label>` : ''}
        <div class="toolbar"><button class="btn small primary" data-pa="bereiche">${L('Bereiche speichern', 'Сохранить разделы')}</button></div></div>`);
    } else if (self && (p.bereiche_aus || []).length) {
      out.push(`<div class="pp-sec"><p class="muted small">${esc(t('Einige Bereiche hat dein Betreuer für dich ausgeschaltet.', 'Некоторые разделы для тебя выключил твой Betreuer.'))}</p></div>`);
    }
    // Stammdaten (selbst, Betreuer darüber, Admin)
    if ((self || edit) && !off) {
      // E-Mail: selbst → eigenes Fenster (Passwort nötig); Betreuer darüber → ändern mit neuem Link;
      // Admin außerhalb des eigenen Astes nur vor der ersten Anmeldung
      const mailFix = self || (p.status === 'aktiv' && !unterMir(p));
      out.push(`<details class="pp-sec"><summary>${L('Name, E-Mail, Telefon ändern', 'Изменить имя, e-mail, телефон')}</summary>
        <form class="form" data-pa="stamm">
          <label>${L('Vorname', 'Имя')}<input class="inp" name="vorname" value="${esc(p.vorname)}"></label>
          <label>${L('Nachname', 'Фамилия')}<input class="inp" name="nachname" value="${esc(p.nachname)}"></label>
          <label>${L('E-Mail (Login)', 'E-mail (логин)')}<input class="inp" name="email" type="email" value="${esc(p.email)}" ${mailFix ? 'readonly' : ''}></label>
          ${self ? `<p class="muted small">${esc(t('Die E-Mail ist dein Login.', 'E-mail — это твой логин.'))} <button class="btn small" type="button" data-pa="meinemail">${L('E-Mail ändern', 'Изменить e-mail')}</button></p>`
            : mailFix ? `<p class="muted small">${esc(t('Die E-Mail ist der Login. Ändern kann sie nur der Betreuer darüber.', 'E-mail — это логин. Изменить его может только Betreuer выше.'))}</p>`
            : p.status === 'aktiv' ? `<p class="muted small">${esc(t(`Neue E-Mail eintragen und speichern: du bekommst einen neuen Link für ${p.vorname || pname(p)}. Damit legt er/sie ein neues Passwort fest und meldet sich danach mit der neuen E-Mail an. Bis dahin gilt die bisherige.`, `Впиши новый e-mail и сохрани: ты получишь новую ссылку для ${p.vorname || pname(p)}. По ней задаётся новый пароль, и дальше вход идёт с новым e-mail. До этого действует прежний.`))}</p>`
            : `<p class="muted small">${esc(t('Wenn du die E-Mail änderst, bekommst du gleich einen neuen Einladungslink.', 'Если изменишь e-mail, сразу получишь новую ссылку-приглашение.'))}</p>`}
          <label>${L('Telefon', 'Телефон')}<input class="inp" name="telefon" type="tel" value="${esc(p.telefon)}"></label>
          <div class="toolbar"><button class="btn small primary" type="submit">${L('Speichern', 'Сохранить')}</button></div>
        </form></details>`);
    }
    // Hauptadministrator
    if (me.is_admin && !self && !off) {
      out.push(`<div class="pp-sec"><label class="check"><input type="checkbox" data-pa="admin" ${p.is_admin ? 'checked' : ''} ${p.is_owner ? 'disabled' : ''}> <b>${esc(t('Hauptadministrator', 'Главный администратор'))}</b></label>
        <p class="muted small">${esc(t('Sieht und ordnet den ganzen Partner-Baum. Kundendaten sieht er nur von sich und seinem Team.', 'Видит и упорядочивает всё дерево партнёров. Данные клиентов видит только свои и своей команды.'))}${p.is_owner ? ' ' + esc(t('Eigentümer: bleibt immer Admin.', 'Владелец: всегда остаётся админом.')) : ''}</p></div>`);
    }
    // Gelöschte Kunden (eigene und die des Teams darunter; 0.14.4)
    if ((self || unterMir(p)) && cloud.partner) {
      out.push(`<div class="pp-sec"><h4>${L('Gelöschte Kunden', 'Удалённые клиенты')}</h4>
        <p class="muted small">${esc(t('Gelöschte Kunden bleiben 180 Tage in der Cloud gespeichert und lassen sich mit allen Angaben zurückholen.', 'Удалённые клиенты хранятся в облаке 180 дней, их можно вернуть со всеми данными.'))}</p>
        <div class="toolbar"><button class="btn small" data-pa="geloescht">${L('Gelöschte Kunden ansehen', 'Посмотреть удалённых клиентов')}</button></div></div>`);
    }
    // Ausgeschieden
    if (edit && !off && !p.is_owner) out.push(`<div class="pp-sec"><div class="toolbar"><button class="btn small danger" data-pa="deakt">${L('Ausgeschieden: Zugang sperren', 'Выбыл(а): закрыть доступ')}</button></div></div>`);
    if (off) out.push(`<div class="pp-sec"><p class="muted small">${esc(t('Ausgeschieden. Der Zugang ist gesperrt.', 'Выбыл(а). Доступ закрыт.'))}</p></div>`);
    out.push(`<div class="pp-sec"><h4>${L('Protokoll', 'Журнал')}</h4><div class="pp-log muted">…</div></div>`);
    return out.join('');
  }
  function panelBind(box, p) {
    const q = s => box.querySelector(s);
    const b = pt.byId[p.betreuer_id];
    const inv = q('[data-pa=inv]'); if (inv) inv.onclick = async () => { await makeLink(p, 'einladung', inv); ptNeu(false); };
    const mm = q('[data-pa=meinemail]'); if (mm) mm.onclick = () => openEmailAendern();
    const da = q('[data-pa=daten]'); if (da) da.onclick = () => ansichtOeffnen(p, da);
    const rs = q('[data-pa=reset]');
    if (rs) rs.onclick = async () => {
      if (!rs.classList.contains('danger')) { rs.classList.add('danger'); rs.textContent = t('Sicher? Altes Passwort wird ungültig', 'Точно? Старый пароль перестанет работать'); return; }
      await makeLink(p, 'reset', rs); ptNeu(false);
    };
    const su = q('select[data-pa=stufe]');
    if (su) su.onchange = async () => { try { await api.call('partnerStufe', p.id, su.value); toast(t('Stufe gespeichert', 'Ступень сохранена')); } catch (e) { toast(errText(e)); } ptNeu(true); };
    const mv = q('[data-pa=move]');
    if (mv) mv.onclick = () => { const z = pt.byId[q('select[data-pa=ziel]').value]; if (z) verschiebenFragen(p, z, true); };
    const bs = q('[data-pa=bereiche]');
    if (bs) bs.onclick = async () => {
      const aus = [...box.querySelectorAll('input[data-ber]')].filter(i => !i.checked).map(i => i.dataset.ber);
      const ast = !!(q('input[data-pa=ast]') && q('input[data-pa=ast]').checked);
      busy(bs, true);
      try { await api.call('partnerBereiche', p.id, aus, ast); toast(t('Bereiche gespeichert', 'Разделы сохранены')); } catch (e) { toast(errText(e)); }
      ptNeu(true);
    };
    const fm = q('form[data-pa=stamm]');
    if (fm) fm.onsubmit = async e => {
      e.preventDefault();
      const btn = fm.querySelector('button[type=submit]'); busy(btn, true);
      const neuMail = fm.email.value.trim().toLowerCase(), mailNeu = !fm.email.readOnly && neuMail !== String(p.email || '').toLowerCase();
      try {
        await api.call('partnerAendern', { id: p.id, vorname: fm.vorname.value.trim(), nachname: fm.nachname.value.trim(), email: p.email, telefon: fm.telefon.value.trim() });
        if (mailNeu) {
          const tok = await api.call('partnerEmail', p.id, neuMail);
          await ptNeu(true);
          linkZeigen(Object.assign({}, p, { vorname: fm.vorname.value.trim(), email: neuMail }), p.status === 'aktiv' ? 'email' : 'einladung', tok);
          return;
        }
        toast(t('Gespeichert', 'Сохранено')); await ptNeu(true);
        if (p.id === pt.me.id) renderCloudBox();
      } catch (ex) { toast(errText(ex)); busy(btn, false); }
    };
    const ad = q('input[data-pa=admin]');
    if (ad) ad.onchange = async () => {
      const v = ad.checked;
      const ok = await bestaetigen(t('Hauptadministrator', 'Главный администратор'),
        v ? t(`${pname(p)} zum Hauptadministrator machen? Er kann dann den ganzen Partner-Baum sehen und ordnen und weitere Admins ernennen. Kundendaten anderer Teams sieht er nicht.`, `Сделать ${pname(p)} главным администратором? Тогда он(а) сможет видеть и упорядочивать всё дерево партнёров и назначать других админов. Данные клиентов чужих команд он(а) не видит.`)
          : t(`${pname(p)} den Status Hauptadministrator entziehen?`, `Снять с ${pname(p)} статус главного администратора?`),
        v ? t('Zum Admin machen', 'Сделать админом') : t('Status entziehen', 'Снять статус'), !v);
      if (!ok) { ptPanel(true); return; }
      try { await api.call('partnerAdmin', p.id, v); toast(t('Gespeichert', 'Сохранено')); } catch (e) { toast(errText(e)); }
      ptNeu(true);
    };
    const sp = q('input[data-pa=sperre]');
    if (sp) sp.onchange = async () => {
      const v = sp.checked;
      if (v) {
        const ok = await bestaetigen(t('Zugang sperren', 'Отключить доступ'),
          t(`${pname(p)} kann sich danach nicht mehr anmelden und wird auf allen Geräten abgemeldet. Er/sie bleibt in deinem Team, die Daten bleiben erhalten und für dich sichtbar. Du kannst den Zugang jederzeit wieder freigeben.`, `${pname(p)} больше не сможет войти, вход на всех устройствах завершится. Партнёр останется в твоей команде, данные сохранятся и будут тебе видны. Доступ можно снова открыть в любой момент.`),
          t('Zugang sperren', 'Отключить доступ'), true);
        if (!ok) { ptPanel(true); return; }
      }
      try { await api.call('partnerZugang', p.id, v); toast(v ? t('Zugang gesperrt', 'Доступ отключён') : t('Zugang wieder frei', 'Доступ снова открыт')); } catch (e) { toast(errText(e)); }
      ptNeu(true);
    };
    const gl = q('[data-pa=geloescht]'); if (gl) gl.onclick = () => openGeloescht(p);
    const de = q('[data-pa=deakt]');
    if (de) de.onclick = async () => {
      const direkt = (pt.kids[p.id] || []).filter(x => x.status !== 'deaktiviert').length;
      const ok = await bestaetigen(t('Partner ist ausgeschieden', 'Партнёр выбыл'),
        t(`${pname(p)}: Zugang sofort sperren?`, `${pname(p)}: сразу закрыть доступ?`) + '\n'
        + (direkt ? t(`Die ${direkt} direkten Partner gehen zu ${b ? pname(b) : '—'}.`, `Его прямые партнёры (${direkt}) перейдут к ${b ? pname(b) : '—'}.`) + '\n' : '')
        + t('Seine Daten und Kunden bleiben gespeichert.', 'Его данные и клиенты сохраняются.'),
        t('Weiter', 'Далее'), true);
      if (!ok) { ptPanel(true); return; }
      // 0.15: zweite Sicherheitsfrage gegen versehentliches Ausscheiden
      const ok2 = await bestaetigen(t('Bitte noch einmal bestätigen', 'Подтвердите ещё раз'),
        t(`Soll ${pname(p)} wirklich als ausgeschieden markiert werden?`, `Действительно отметить ${pname(p)} как выбывшего?`) + '\n'
        + t('Der Zugang wird sofort gesperrt. Zurückholen geht nur über „Neuer Partner“ → „Wieder aufnehmen“.', 'Доступ закроется сразу. Вернуть можно только через «Neuer Partner» → «Wieder aufnehmen».'),
        t('Ja, ausgeschieden', 'Да, выбыл(а)'), true, 900);
      if (!ok2) { ptPanel(true); return; }
      try { await api.call('partnerDeaktivieren', p.id); toast(t('Zugang gesperrt', 'Доступ закрыт')); } catch (e) { toast(errText(e)); }
      ptNeu(true);
    };
    const lg = q('.pp-log');
    if (lg) api.call('protokoll', p.id, 30).then(rows => { if (lg.isConnected) { lg.classList.remove('muted'); lg.innerHTML = logListe(rows, false); } })
      .catch(e => { if (lg.isConnected) lg.textContent = errText(e); });
  }

  // ---------- Gelöschte Kunden ansehen und wiederherstellen (0.14.4) ----------
  async function openGeloescht(p) {
    const self = p.id === pt.me.id;
    const box = modal(`<header><b>${esc(t('Gelöschte Kunden', 'Удалённые клиенты'))} · ${esc(pname(p))}</b><button class="btn small" data-close>✕</button></header>
      <div class="body"><div class="gk-liste muted">…</div></div>
      <footer><span class="muted small gk-info"></span><span class="grow"></span><button class="btn" data-close>${L('Schließen', 'Закрыть')}</button><button class="btn primary" data-gk="alle" hidden>${L('Alle wiederherstellen', 'Вернуть всех')}</button></footer>`, 'mid');
    const liste = box.querySelector('.gk-liste'), alle = box.querySelector('[data-gk=alle]');
    box.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { if (state.view === 'partner') ptPanel(true); }));
    let rows = [];
    const zeichnen = () => {
      liste.classList.remove('muted');
      alle.hidden = rows.length < 2;
      box.querySelector('.gk-info').textContent = rows.length ? t(`${rows.length} gelöscht · 180 Tage aufbewahrt`, `удалено: ${rows.length} · хранится 180 дней`) : '';
      liste.innerHTML = rows.length ? `<table class="gk-tab"><thead><tr><th>${esc(t('Kunde', 'Клиент'))}</th><th>${esc(t('Gelöscht', 'Удалён'))}</th><th>${esc(t('von', 'кем'))}</th><th></th></tr></thead><tbody>
        ${rows.map((r, i) => `<tr><td><b>${esc(r.name || '—')}</b>${r.saetze > 1 ? ` <span class="muted small">+${r.saetze - 1} ${esc(t('Angaben', 'данных'))}</span>` : ''}</td><td>${esc(fmtDT(r.geloescht_am))}</td><td>${esc(r.geloescht_von || '—')}</td>
          <td><button class="btn small" data-gk="${i}">${L('Wiederherstellen', 'Вернуть')}</button></td></tr>`).join('')}</tbody></table>`
        : `<p class="muted">${esc(t('Keine gelöschten Kunden in den letzten 180 Tagen.', 'За последние 180 дней удалённых клиентов нет.'))}</p>`;
    };
    const laden = async () => { try { rows = (await api.call('geloeschteKunden', p.id)) || []; zeichnen(); } catch (e) { liste.textContent = errText(e); } };
    const zurueck = async (uids, btn) => {
      busy(btn, true);
      try {
        const n = await api.call('kundenWiederherstellen', p.id, uids);
        toast(t(`${n} Kunden wiederhergestellt`, `Возвращено клиентов: ${n}`));
        if (self) api.call('syncNow');
        else if (ansicht && ansicht.id === p.id) { try { await api.call('ansicht', p.id, ansicht.edit); } catch (e) { /* egal */ } if (state.view !== 'partner') render(); }
        await laden();
      } catch (e) { toast(errText(e)); busy(btn, false); }
    };
    liste.addEventListener('click', e => { const b = e.target.closest('[data-gk]'); if (b) zurueck([rows[+b.dataset.gk].uid], b); });
    alle.onclick = () => zurueck(rows.map(r => r.uid), alle);
    await laden();
  }

  // ---------- Daten eines Partners ansehen / ändern (0.10) ----------
  async function ansichtOeffnen(p, btn) {
    const edit = p.betreuer_id === pt.me.id && !!p.betreuer_darf_bearbeiten && p.status !== 'deaktiviert';
    busy(btn, true);
    if (ansicht) { try { await api.call('ansichtEnde', false); } catch (e) { toast(errText(e)); busy(btn, false); return; } }
    try { await api.call('ansicht', p.id, edit); } catch (e) { toast(errText(e)); busy(btn, false); ansicht = null; ansichtLeiste(); return; }
    ansicht = { id: p.id, name: pname(p), edit }; terminMapDa = false;
    if ($('#modal .pp')) closeModal();
    ansichtLeiste(); state.view = 'kontakte'; await render(); $('#main').scrollTop = 0;
    toast(edit ? t(`Daten von ${pname(p)} geöffnet`, `Открыты данные: ${pname(p)}`) : t(`Daten von ${pname(p)} (nur ansehen)`, `Данные: ${pname(p)} (только просмотр)`));
  }
  async function ansichtSchliessen(force) {
    try { await api.call('ansichtEnde', !!force); } catch (e) {
      if (e.code === 'nicht_gesendet') {
        const ok = await bestaetigen(t('Noch nicht gesendet', 'Ещё не отправлено'),
          t('Deine letzten Änderungen an diesen Daten konnten noch nicht gesendet werden (keine Verbindung). Wenn du jetzt zurückgehst, gehen sie verloren.', 'Последние изменения в этих данных ещё не отправлены (нет связи). Если вернуться сейчас, они пропадут.'),
          t('Trotzdem zurück', 'Всё равно вернуться'), true);
        if (ok) return ansichtSchliessen(true);
      } else toast(errText(e));
      return;
    }
    ansicht = null; terminMapDa = false; ansichtLeiste();
    if (state.br.zurueck) filterLeer(); // 0.22: aus dem Bericht geöffnet → zurück zum Bericht, der Zeitraum-Filter gilt nicht für meine eigene Liste
    state.view = state.br.zurueck ? 'auswertung' : 'partner'; state.br.zurueck = false; await render();
  }
  function ansichtLeiste() {
    document.body.classList.toggle('nurlesen', !!(ansicht && !ansicht.edit));
    let bar = $('#ansichtBar');
    if (!ansicht) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'ansichtBar'; $('#main').parentNode.insertBefore(bar, $('#main')); }
    bar.className = 'ansicht-bar' + (ansicht.edit ? ' edit' : '');
    bar.innerHTML = `<span>${ansicht.edit ? '✎' : '👁'} ${esc(t('Daten von ', 'Данные: '))}<b>${esc(ansicht.name)}</b> · ${esc(ansicht.edit ? t('du darfst ändern', 'можно изменять') : t('nur ansehen', 'только просмотр'))}</span>
      <button class="btn small" id="ansichtZurueck">${L('Zurück zu meinen Daten', 'Вернуться к моим данным')}</button>`;
    $('#ansichtZurueck').onclick = () => ansichtSchliessen(false);
  }
  // Nur ansehen: Eingabefelder sperren (Klicks auf Schalter fängt die Sperre in call() ab)
  function nurLesenMarkieren() {
    document.querySelectorAll('#main input.cell, #main textarea, #main input[data-s], #main #ziel, #main #gName, #main #gDate').forEach(i => { i.readOnly = true; });
  }

  // ---------- Protokoll ----------
  function logText(e) {
    const d = e.details || {}, nm = id => (id && pt.byId[id] ? pname(pt.byId[id]) : '—');
    switch (e.aktion) {
      case 'angelegt': return t(`angelegt (${d.stufe || ''})`, `создан(а) (${d.stufe || ''})`);
      case 'stammdaten': return t('Name/E-Mail/Telefon geändert', 'изменены имя/e-mail/телефон');
      case 'email_geaendert': return t(`E-Mail geändert: ${d.von || ''} → ${d.nach || ''}${d.selbst ? ' (selbst)' : ''}`, `e-mail изменён: ${d.von || ''} → ${d.nach || ''}${d.selbst ? ' (сам(а))' : ''}`);
      case 'stufe': return t(`Stufe ${d.von} → ${d.nach}`, `ступень ${d.von} → ${d.nach}`);
      case 'verschoben': return t(`verschoben: ${nm(d.von)} → ${nm(d.nach)}`, `перенесён(а): ${nm(d.von)} → ${nm(d.nach)}`);
      case 'bereiche': {
        const aus = (d.aus || []).map(id => { const v = VIEWS.find(x => x.id === id); return v ? t(v.de, v.ru) : id; });
        return (aus.length ? t('Bereiche aus: ', 'выключены разделы: ') + aus.join(', ') : t('alle Bereiche an', 'все разделы включены')) + (d.ganzer_ast ? t(' (ganzes Team)', ' (вся команда)') : '');
      }
      case 'admin_an': return t('ist jetzt Hauptadministrator', 'стал(а) главным администратором');
      case 'admin_aus': return t('Status Hauptadministrator entzogen', 'снят статус главного администратора');
      case 'deaktiviert': return t('ausgeschieden, Zugang gesperrt', 'выбыл(а), доступ закрыт');
      case 'zugang_gesperrt': return t('Zugang gesperrt (bleibt im Team)', 'доступ отключён (остаётся в команде)');
      case 'zugang_frei': return t('Zugang wieder freigegeben', 'доступ снова открыт');
      case 'kunden_wiederhergestellt': return t(`${d.anzahl} gelöschte Kunden wiederhergestellt${(d.namen || []).length ? ': ' + d.namen.join(', ') : ''}`, `возвращено удалённых клиентов: ${d.anzahl}${(d.namen || []).length ? ' (' + d.namen.join(', ') + ')' : ''}`);
      case 'viele_geloescht': return t(`${d.anzahl} Kunden in einer Stunde gelöscht`, `за час удалено клиентов: ${d.anzahl}`);
      case 'wieder_aufgenommen': return t(`wieder aufgenommen (${d.stufe || ''}${d.betreuer ? ', bei ' + nm(d.betreuer) : ''})`, `снова принят(а) (${d.stufe || ''}${d.betreuer ? ', у ' + nm(d.betreuer) : ''})`);
      case 'einladung': return t('Einladungslink erstellt', 'создана ссылка-приглашение');
      case 'passwort_reset': return t('Link für neues Passwort erstellt', 'создана ссылка для нового пароля');
      case 'erste_anmeldung': return t('erste Anmeldung', 'первый вход');
      case 'neues_passwort': return t('neues Passwort festgelegt', 'задан новый пароль');
      case 'betreuer_darf_bearbeiten': return t('erlaubt dem Betreuer, die Daten zu ändern', 'разрешил(а) Betreuer менять данные');
      case 'betreuer_darf_nicht_bearbeiten': return t('Betreuer darf die Daten nicht mehr ändern', 'запретил(а) Betreuer менять данные');
      default: return e.aktion;
    }
  }
  function logListe(rows, mitPartner) {
    if (!rows || !rows.length) return `<div class="muted">${esc(t('Noch keine Einträge.', 'Записей пока нет.'))}</div>`;
    const wer = e => (!e.akteur ? 'System' : e.akteur === e.partner_id ? t('selbst', 'сам(а)') : pt.byId[e.akteur] ? pname(pt.byId[e.akteur]) : t('Administrator', 'администратор'));
    return `<ol class="loglist">${rows.map(e => `<li><span class="muted small">${esc(fmtDT(e.zeit))}</span> ${mitPartner ? `<b>${esc(e.partner_id && pt.byId[e.partner_id] ? pname(pt.byId[e.partner_id]) : '—')}</b>: ` : ''}${esc(logText(e))} <span class="muted small">· ${esc(wer(e))}</span></li>`).join('')}</ol>`;
  }
  async function openProtokoll() {
    const box = modal(`<header><b>${L('Protokoll', 'Журнал')}</b><button class="btn small" data-close>✕</button></header><div class="body pp-log big">…</div>`, true);
    try { const rows = await api.call('protokoll', null, 100); box.querySelector('.pp-log').innerHTML = logListe(rows, true); } catch (e) { box.querySelector('.pp-log').textContent = errText(e); }
  }

  function openNewPartner(list, me, rang, vorwahl) {
    const myRang = rang(me.stufe);
    const stufen = stufenCache.filter(s => me.is_admin || s.rang <= myRang);
    const betreuer = list.filter(p => p.status !== 'deaktiviert' && kann(p.stufe) && (me.is_admin || p.id === me.id));
    const vor = betreuer.some(p => p.id === vorwahl) ? vorwahl : me.id;
    const box = modal(`<header><b>${L('Neuer Partner', 'Новый партнёр')}</b><button class="btn small" data-close>✕</button></header>
      <form class="body form grid2" id="npForm">
        <label>${L('Vorname', 'Имя')}<input class="inp" name="vorname" required></label>
        <label>${L('Nachname', 'Фамилия')}<input class="inp" name="nachname"></label>
        <label>${L('E-Mail (Login)', 'E-mail (логин)')}<input class="inp" name="email" type="email" required></label>
        <label>${L('Telefon', 'Телефон')}<input class="inp" name="telefon" type="tel"></label>
        <label class="voll">${L('Stufe', 'Ступень')}<select class="inp" name="stufe">${stufen.map(s => `<option value="${s.code}" ${s.code === 'VM' ? 'selected' : ''}>${esc(s.code + ' · ' + t(s.name_de, s.name_ru))}</option>`).join('')}</select></label>
        <label class="voll">Betreuer<select class="inp" name="betreuer">${betreuer.map(p => `<option value="${p.id}" ${p.id === vor ? 'selected' : ''}>${esc(pname(p))} (${esc(p.stufe)})</option>`).join('')}${me.is_admin ? `<option value="__root">${esc(t('— neue Wurzel (eigener Ast) —', '— новый корень (своя ветка) —'))}</option>` : ''}</select></label>
        <div class="np-alt voll" hidden></div>
        <div class="err" hidden style="grid-column:1/-1"></div>
      </form>
      <footer><button class="btn" data-close>${L('Abbrechen', 'Отмена')}</button><button class="btn primary" type="submit" form="npForm">${L('Anlegen und Einladungslink erstellen', 'Создать и сделать ссылку-приглашение')}</button></footer>`, 'mid');
    // Gleiche E-Mail wie ein ausgeschiedener Partner → denselben Eintrag wieder aufnehmen (0.14.3)
    const form = box.querySelector('#npForm'), btn = box.querySelector('button[type=submit]'), altBox = box.querySelector('.np-alt');
    const btnText = btn.innerHTML;
    let wieder = null;
    const ausgeschieden = mail => pt.list.find(p => p.status === 'deaktiviert' && String(p.email).toLowerCase() === mail);
    const zeigeAlt = alt => {
      wieder = alt;
      if (!alt) { altBox.hidden = true; altBox.innerHTML = ''; btn.innerHTML = btnText; return; }
      const am = alt.deaktiviert_am ? ` ${t('am ', '')}${fmtDT(alt.deaktiviert_am).split(',')[0]}` : '';
      altBox.innerHTML = `<b>${esc(t(`${pname(alt)} ist mit dieser E-Mail ausgeschieden${am}.`, `${pname(alt)} с этим e-mail выбыл(а)${am}.`))}</b>
        <span>${esc(t('Du kannst den Partner wieder aufnehmen: mit dem Betreuer und der Stufe aus diesem Formular. Seine bisherigen Daten und das Protokoll bleiben erhalten.', 'Можно снова принять этого партнёра — с Betreuer и ступенью из этой формы. Его прежние данные и журнал сохраняются.'))}</span>`;
      altBox.hidden = false;
      btn.innerHTML = L('Wieder aufnehmen', 'Снова принять');
    };
    form.email.addEventListener('input', () => { if (wieder) zeigeAlt(null); });
    form.onsubmit = async e => {
      e.preventDefault();
      const f = e.target, err = box.querySelector('.err');
      const mail = f.email.value.trim().toLowerCase();
      err.hidden = true;
      if (!wieder) { const alt = ausgeschieden(mail); if (alt) { zeigeAlt(alt); return; } } // erst zeigen, dann bestätigen lassen
      const root = f.betreuer.value === '__root';
      if (wieder) { // 0.15: gleiche Regel wie partner_wieder_aufnehmen – auch der Admin nur aus und in die eigene Struktur
        const zb = root ? null : pt.byId[f.betreuer.value];
        const darf = inAst(wieder, pt.me) ? (root || (zb && inAst(zb, pt.me))) : (me.is_admin && root && !wieder.betreuer_id);
        if (!darf) { err.textContent = errText({ code: inAst(wieder, pt.me) ? 'fremde_struktur' : 'andere_struktur_aufnehmen' }); err.hidden = false; return; }
      }
      busy(btn, true);
      const o = { vorname: f.vorname.value.trim(), nachname: f.nachname.value.trim(), email: f.email.value.trim(), telefon: f.telefon.value.trim(), stufe: f.stufe.value, betreuer: root ? null : f.betreuer.value, wurzel: root };
      try {
        let id, art = 'einladung';
        if (wieder) {
          const r = await api.call('partnerWiederAufnehmen', wieder.id, o);
          id = wieder.id; o.email = wieder.email; if (r && r.angemeldet) art = 'reset';
        } else id = await api.call('partnerAnlegen', o);
        if (!root) ptWeg(o.betreuer);
        pt.sel = id;
        if (wieder && art === 'reset') {
          // war schon angemeldet: Zugang ist wieder offen; Link für ein neues Passwort, falls vergessen
          try { const tok = await api.call('einladung', id, 'reset'); linkZeigen({ id, vorname: o.vorname, nachname: o.nachname, email: o.email }, 'reset', tok); }
          catch (ex2) { closeModal(); toast(t(`${o.vorname} ist wieder aufgenommen und kann sich mit dem bisherigen Passwort anmelden.`, `${o.vorname} снова в команде и может войти со старым паролем.`)); }
        } else await makeLink({ id, vorname: o.vorname, nachname: o.nachname, email: o.email }, 'einladung');
        if (state.view === 'partner') ptNeu(false);
      } catch (ex) {
        busy(btn, false);
        if (!wieder && (ex.code === 'email_vergeben' || ex.message === 'email_vergeben')) { // Liste veraltet? neu laden und nochmal prüfen
          try { await ptLaden(); } catch (_) { /* egal */ }
          const alt = ausgeschieden(mail); if (alt) { zeigeAlt(alt); return; }
        }
        err.textContent = errText(ex); err.hidden = false;
      }
    };
  }

  // Einmal-Link erzeugen und teilen (WhatsApp, Nachrichten, Kopieren)
  async function makeLink(p, art, btn) {
    busy(btn, true);
    let tok;
    try { tok = await api.call('einladung', p.id, art); } catch (e) { toast(errText(e)); busy(btn, false); return; }
    busy(btn, false);
    linkZeigen(p, art, tok);
  }
  /** Link anzeigen und teilen. art: einladung | reset | email (neue E-Mail für jemanden, der schon angemeldet war) */
  function linkZeigen(p, art, tok) {
    const link = window.PPCloud.link(tok);
    const me = cloud.partner;
    const text = art === 'email'
      ? t(`Hallo ${p.vorname}, deine Login-E-Mail für Partner+ ist jetzt ${p.email}. Öffne den Link, lege ein neues Passwort fest und melde dich danach mit der neuen E-Mail an (7 Tage gültig):\n${link}\n${pname(me)}`, `Привет, ${p.vorname}! Твой e-mail для входа в Partner+ теперь ${p.email}. Открой ссылку, задай новый пароль и дальше входи с новым e-mail (действует 7 дней):\n${link}\n${pname(me)}`)
      : art === 'reset'
      ? t(`Hallo ${p.vorname}, hier ist dein Link für ein neues Partner+-Passwort (48 Stunden gültig): ${link}`, `Привет, ${p.vorname}! Вот ссылка для нового пароля в Partner+ (действует 48 часов): ${link}`)
      : t(`Hallo ${p.vorname}, ich lade dich zu Partner+ ein. Öffne den Link und lege dein Passwort fest (7 Tage gültig). Dein Login: ${p.email}\n${link}\n${pname(me)}`, `Привет, ${p.vorname}! Приглашаю тебя в Partner+. Открой ссылку и задай пароль (действует 7 дней). Твой логин: ${p.email}\n${link}\n${pname(me)}`);
    const box = modal(`<header><b>${esc(art === 'email' ? t('Neue E-Mail: Link', 'Новый e-mail: ссылка') : art === 'reset' ? t('Link für neues Passwort', 'Ссылка для нового пароля') : t('Einladungslink', 'Ссылка-приглашение'))} · ${esc(pname(p))}</b><button class="btn small" data-close>✕</button></header>
      <div class="body form">
        <p class="muted">${esc(t('Der Link funktioniert genau einmal. Schick ihn nur an diese Person, z. B. per WhatsApp.', 'Ссылка работает один раз. Отправь её только этому человеку, например в WhatsApp.'))}</p>
        <textarea class="inp linktext" readonly rows="5">${esc(text)}</textarea>
      </div>
      <footer><button class="btn" data-a="copy">${L('Kopieren', 'Копировать')}</button><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">WhatsApp</a>${navigator.share ? `<button class="btn primary" data-a="share">${L('Teilen …', 'Поделиться …')}</button>` : ''}<button class="btn" data-close>${L('Fertig', 'Готово')}</button></footer>`);
    const copy = box.querySelector('[data-a=copy]');
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(text); } catch (e) { const ta = box.querySelector('textarea'); ta.select(); document.execCommand('copy'); }
      toast(t('Kopiert', 'Скопировано'));
    };
    const sh = box.querySelector('[data-a=share]');
    if (sh) sh.onclick = async () => { try { await navigator.share({ text }); } catch (e) { /* abgebrochen */ } };
  }

  // ---------- Abschnitt „Cloud“ auf der Seite Daten ----------
  async function cloudSection() {
    if (!window.PPCloud || api.mode !== 'web') return '';
    if (!cloud) return `<div class="section"><h3>${L('Cloud', 'Облако')}</h3>
      <p>${esc(t('Du arbeitest ohne Anmeldung: die Daten liegen nur auf diesem Gerät. Mit der Einladung deines Betreuers meldest du dich an – dann sind deine Daten in der Cloud gesichert und auf allen Geräten gleich.', 'Ты работаешь без входа: данные только на этом устройстве. По приглашению своего Betreuer ты входишь — тогда данные сохраняются в облаке и одинаковы на всех устройствах.'))}</p>
      <div class="toolbar"><button class="btn primary" data-cloud="login">☁ ${L('Anmelden', 'Войти')}</button></div></div>`;
    const p = cloud.partner, s = cloud.sync || {};
    const bn = p.betreuer_id ? await api.call('betreuerName', p.betreuer_id).catch(() => '') : '';
    const li = ansicht ? null : await api.call('lokalInfo').catch(() => null);
    const lokal = li && li.contacts && !li.beispiel ? `<div class="lokal">
        <p><b>${esc(t(`Auf diesem Gerät gibt es noch Daten ohne Anmeldung (${li.contacts} Kontakte).`, `На этом устройстве остались данные без входа (контактов: ${li.contacts}).`))}</b>
        ${esc(li.konto ? t(`Du kannst sie in dein Konto übernehmen. Achtung: Sie ersetzen die Daten im Konto (jetzt ${li.konto} Kontakte). Vorher wird ein Schnappschuss gespeichert.`, `Их можно перенести в аккаунт. Внимание: они заменят данные в аккаунте (сейчас контактов: ${li.konto}). Перед этим сохраняется снимок.`)
          : t('Du kannst sie in dein Konto übernehmen, dann sind sie auf allen Geräten da.', 'Их можно перенести в аккаунт, тогда они будут на всех устройствах.'))}</p>
        <div class="toolbar"><button class="btn" data-a2="lokal">${L('In mein Konto übernehmen', 'Перенести в мой аккаунт')}</button></div></div>` : '';
    return `<div class="section"><h3>${L('Cloud', 'Облако')}</h3>
      <p>${esc(t('Angemeldet als ', 'Вход выполнен: '))}<b>${esc(pname(p))}</b> (${esc(cloud.email || p.email)}) · ${esc(p.stufe)}${p.is_admin ? ' · ' + esc(t('Hauptadministrator', 'главный администратор')) : ''}</p>
      <p>${esc(syncText(s))}${s.status === 'error' && s.msg ? ` <span class="muted">(${esc(s.msg)})</span>` : ''}</p>
      ${p.betreuer_id ? `<label class="check"><input type="checkbox" id="bDarf" ${p.betreuer_darf_bearbeiten ? 'checked' : ''}> ${esc(t(`Mein Betreuer ${bn} darf meine Daten ändern`, `Мой Betreuer ${bn} может изменять мои данные`))}</label>
        <p class="muted small">${esc(t('Sehen kann dein Betreuer deine Daten immer; ändern nur, wenn du das hier erlaubst.', 'Видеть твои данные Betreuer может всегда, изменять — только если ты разрешишь здесь.'))}</p>` : ''}
      <div class="toolbar"><button class="btn primary" data-a2="syncNow">${L('Jetzt synchronisieren', 'Синхронизировать сейчас')}</button><button class="btn" data-a2="pw">${L('Passwort ändern', 'Сменить пароль')}</button><button class="btn" data-a2="mail">${L('E-Mail ändern', 'Изменить e-mail')}</button><button class="btn" data-a2="logout">${L('Abmelden', 'Выйти')}</button></div>${lokal}</div>`;
  }
  function openPasswortAendern() {
    const box = modal(`<header><b>${L('Passwort ändern', 'Сменить пароль')}</b><button class="btn small" data-close>✕</button></header>
      <form class="body form" id="pwForm">
        <input type="email" name="email" autocomplete="username" value="${esc((cloud && (cloud.email || cloud.partner.email)) || '')}" hidden readonly>
        <label>${L('Bisheriges Passwort', 'Текущий пароль')}<input class="inp" name="alt" type="password" autocomplete="current-password" required></label>
        <label>${L('Neues Passwort (mindestens 10 Zeichen)', 'Новый пароль (не короче 10 знаков)')}<input class="inp" name="p1" type="password" autocomplete="new-password" required></label>
        <label>${L('Passwort wiederholen', 'Повтори пароль')}<input class="inp" name="p2" type="password" autocomplete="new-password" required></label>
        <p class="muted small">${esc(t('Passwort vergessen? Melde dich ab und tippe bei der Anmeldung auf „Passwort vergessen?“.', 'Забыл(а) пароль? Выйди и при входе нажми «Passwort vergessen?».'))}</p>
        <div class="err" hidden></div>
      </form>
      <footer><button class="btn" data-close>${L('Abbrechen', 'Отмена')}</button><button class="btn primary" form="pwForm" type="submit">${L('Passwort speichern', 'Сохранить пароль')}</button></footer>`);
    box.querySelector('#pwForm').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, btn = box.querySelector('button[type=submit]'), err = box.querySelector('.err');
      const zeige = m => { err.textContent = m; err.hidden = false; };
      err.hidden = true;
      if (f.p1.value.length < 10) return zeige(t(ERR.password_short[0], ERR.password_short[1]));
      if (f.p1.value !== f.p2.value) return zeige(t('Die Passwörter sind nicht gleich', 'Пароли не совпадают'));
      busy(btn, true);
      try { await window.PPCloud.passwortAendern(f.alt.value, f.p1.value); closeModal(); toast(t('Passwort geändert', 'Пароль изменён')); }
      catch (ex) {
        zeige(ex.code === 'invalid_credentials' || ex.code === 'invalid_grant' || /Invalid login credentials/i.test(ex.message || '')
          ? t('Das bisherige Passwort stimmt nicht', 'Текущий пароль неверный') : errText(ex));
        busy(btn, false);
      }
    };
  }
  function openEmailAendern() {
    const alt = (cloud && (cloud.email || cloud.partner.email)) || '';
    const box = modal(`<header><b>${L('E-Mail (Login) ändern', 'Изменить e-mail (логин)')}</b><button class="btn small" data-close>✕</button></header>
      <form class="body form" id="mailForm">
        <p class="muted small">${esc(t('Bisher: ', 'Сейчас: '))}<b>${esc(alt)}</b></p>
        <label>${L('Neue E-Mail', 'Новый e-mail')}<input class="inp" name="m1" type="email" autocomplete="username" required></label>
        <label>${L('Neue E-Mail wiederholen', 'Повтори новый e-mail')}<input class="inp" name="m2" type="email" autocomplete="off" required></label>
        <label>${L('Dein Passwort', 'Твой пароль')}<input class="inp" name="pw" type="password" autocomplete="current-password" required></label>
        <p class="muted small">${esc(t('Danach meldest du dich mit der neuen E-Mail an, das Passwort bleibt gleich. Codes zum Zurücksetzen des Passworts kommen dann an die neue Adresse. Dein Betreuer bekommt einen Hinweis.', 'Дальше входишь с новым e-mail, пароль тот же. Коды для сброса пароля будут приходить на новый адрес. Твой Betreuer получит уведомление.'))}</p>
        <div class="err" hidden></div>
      </form>
      <footer><button class="btn" data-close>${L('Abbrechen', 'Отмена')}</button><button class="btn primary" form="mailForm" type="submit">${L('E-Mail ändern', 'Изменить e-mail')}</button></footer>`);
    box.querySelector('#mailForm').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, btn = box.querySelector('button[type=submit]'), err = box.querySelector('.err');
      const zeige = m => { err.textContent = m; err.hidden = false; };
      err.hidden = true;
      const m1 = f.m1.value.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m1)) return zeige(t(ERR.email_ungueltig[0], ERR.email_ungueltig[1]));
      if (m1 !== f.m2.value.trim().toLowerCase()) return zeige(t('Die beiden E-Mails sind nicht gleich', 'E-mail в двух полях не совпадают'));
      if (m1 === alt.toLowerCase()) return zeige(t(ERR.email_gleich[0], ERR.email_gleich[1]));
      busy(btn, true);
      try {
        const r = await api.call('emailAendern', m1, f.pw.value);
        cloud.email = r.email; cloud.partner = Object.assign({}, cloud.partner, { email: r.email });
        closeModal(); renderCloudBox(); if (state.view === 'daten') viewDaten();
        toast(t(`E-Mail geändert. Login ab jetzt: ${r.email}`, `E-mail изменён. Логин теперь: ${r.email}`));
      } catch (ex) { zeige(errText(ex)); busy(btn, false); }
    };
  }
  function bindCloudSection() {
    const cb = $('#bDarf');
    if (cb) cb.onchange = async () => { try { cloud.partner = await call('betreuerDarf', cb.checked); toast(t('Gespeichert', 'Сохранено')); } catch (e) { cb.checked = !cb.checked; } };
    document.querySelectorAll('[data-a2]').forEach(b => b.onclick = async () => {
      if (b.dataset.a2 === 'syncNow') { await call('syncNow'); viewDaten(); return; }
      if (b.dataset.a2 === 'pw') { openPasswortAendern(); return; }
      if (b.dataset.a2 === 'mail') { openEmailAendern(); return; }
      if (b.dataset.a2 === 'lokal') {
        if (!b.classList.contains('confirm')) { b.classList.add('confirm', 'primary'); b.textContent = t('Sicher? Nochmal tippen zum Übernehmen', 'Точно? Нажми ещё раз, чтобы перенести'); return; }
        busy(b, true); b.textContent = t('Wird übernommen und gesendet …', 'Переношу и отправляю …');
        try { const c = await api.call('lokalUebernehmen'); toast(t(`Übernommen: ${c.contacts || 0} Kontakte, in der Cloud gesichert`, `Перенесено: ${c.contacts || 0} контактов, сохранено в облаке`)); }
        catch (e) { toast(errText(e)); }
        await refreshCounts(); viewDaten(); return;
      }
      if (b.dataset.a2 === 'logout') {
        if (!b.classList.contains('confirm')) {
          b.classList.add('confirm');
          b.textContent = cloud.sync && cloud.sync.pending ? t('Noch nicht alles gesendet – trotzdem abmelden?', 'Ещё не всё отправлено — всё равно выйти?') : t('Wirklich abmelden? Nochmal tippen', 'Точно выйти? Нажми ещё раз');
          return;
        }
        await call('cloudLogout'); location.reload();
      }
    });
  }

  // ---------- Start ----------
  (async function start() {
    try {
      try { const l = localStorage.getItem(LS('lang')); if (l === 'de' || l === 'ru') lang = l; const th = localStorage.getItem(LS('theme')); if (th === 'light' || th === 'dark') theme = th; } catch (e) { /* */ }
      applyTheme();
      document.body.classList.toggle('seite-zu', seiteZu());
      api = await makeApi();
      const st = await call('getSettings');
      if (st.lang === 'de' || st.lang === 'ru') lang = st.lang;
      if (st.theme === 'light' || st.theme === 'dark') { theme = st.theme; applyTheme(); }
      document.documentElement.lang = lang;
      info = await call('info');
      if (!info.products && window.Core) info.products = window.Core.PRODUCT_GROUPS;
      if (api.mode === 'web' && info.cloud) cloud = await api.call('cloudState');
      renderSide();
      await render();
      if (!info.anmeldung) { renderBanner(); ungelesenLaden(); }
      const inv = /[#&]einladung=([0-9a-f]{48})/.exec(location.hash);
      if (inv && window.PPCloud) openInvite(inv[1]);
      else if (window.PPCloud) await recoveryAusLink();
      window.addEventListener('hashchange', () => { const m = /[#&]einladung=([0-9a-f]{48})/.exec(location.hash); if (!window.PPCloud) return; if (m) openInvite(m[1]); else recoveryAusLink(); });
    } catch (e) {
      $('#main').innerHTML = `<div class="loading">${esc(t('Fehler beim Start: ', 'Ошибка запуска: '))}${esc(e.message || e)}</div>`;
    }
  })();
})();

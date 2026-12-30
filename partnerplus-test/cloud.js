/*
 * Partner+ – Verbindung zur Cloud (Supabase: Anmeldung, Datenbank-API, Einladungs-Funktion).
 * Bewusst ohne Bibliothek: nur fetch, damit die App offline klein und vorhersehbar bleibt.
 * Der „publishable key“ ist öffentlich; die Rechte prüft die Datenbank (RLS).
 */
(function (root) {
  'use strict';
  // Umgebung (Produktiv oder Test) kommt aus umgebung.js, das beim Bauen erzeugt wird
  // (tools/build-pwa.js --ziel test|prod). Ohne diese Datei: Produktiv wie bisher.
  const U = root.PP_UMGEBUNG || {};
  const URL = U.supabaseUrl || 'https://hazlaagqgrqxeoeplzdp.supabase.co';
  const KEY = U.supabaseKey || 'sb_publishable_KzmMudoOt-vyYZJ16HbilQ_AUtjKxyk';
  const SKEY = (U.speicher || 'pp-') + 'cloud';
  const SITE = U.site || 'https://oleksii-onufriienko.github.io/partnerplus/';

  let session = null;
  try { session = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { session = null; }
  const norm = e => String(e || '').trim().toLowerCase();
  const save = () => { try { if (session) localStorage.setItem(SKEY, JSON.stringify(session)); else localStorage.removeItem(SKEY); } catch (e) { /* */ } };

  class CloudError extends Error {
    constructor(msg, extra) { super(msg); Object.assign(this, extra || {}); }
  }

  async function http(path, opts) {
    opts = opts || {};
    const headers = Object.assign({ apikey: KEY }, opts.headers || {});
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    let res;
    try {
      res = await fetch(URL + path, { method: opts.method || 'GET', headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) });
    } catch (e) {
      throw new CloudError('offline', { offline: true });
    }
    const text = await res.text();
    let json = null; try { json = text ? JSON.parse(text) : null; } catch (e) { json = null; }
    if (!res.ok) {
      const code = (json && (json.error_code || json.code || json.error)) || String(res.status);
      const msg = (json && (json.message || json.msg || json.error_description || json.error)) || text || String(res.status);
      throw new CloudError(msg, { status: res.status, code, body: json });
    }
    return json;
  }

  function takeTokens(j) {
    session = Object.assign(session || {}, {
      access_token: j.access_token, refresh_token: j.refresh_token,
      expires_at: j.expires_at || Math.floor(Date.now() / 1000) + (j.expires_in || 3600),
      user_id: j.user && j.user.id, email: j.user && j.user.email,
    });
    save();
  }

  let refreshing = null;
  async function refresh() {
    if (!session || !session.refresh_token) throw new CloudError('nicht_angemeldet', { auth: true });
    if (!refreshing) {
      refreshing = http('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: session.refresh_token } })
        .then(takeTokens)
        .catch(e => { if (e.status === 400 || e.status === 401 || e.status === 403) { e.auth = true; session.expired = true; save(); } throw e; })
        .finally(() => { refreshing = null; });
    }
    return refreshing;
  }
  async function token() {
    if (!session || !session.access_token) throw new CloudError('nicht_angemeldet', { auth: true });
    if (session.expires_at - 60 < Date.now() / 1000) await refresh();
    return session.access_token;
  }
  /** Aufruf mit Anmeldung; bei abgelaufenem Token einmal erneuern und wiederholen. */
  async function authed(path, opts) {
    opts = opts || {};
    const go = async () => http(path, Object.assign({}, opts, { headers: Object.assign({}, opts.headers || {}, { Authorization: 'Bearer ' + await token() }) }));
    try { return await go(); } catch (e) {
      if (e.status === 401 && !opts._retry) { await refresh(); opts._retry = true; return go(); }
      throw e;
    }
  }
  const rpc = (name, args) => authed('/rest/v1/rpc/' + name, { method: 'POST', body: args || {} });
  const get = path => authed('/rest/v1/' + path);

  const Cloud = {
    URL, SITE,
    get session() { return session; },
    loggedIn: () => !!(session && session.access_token && session.partner),
    partnerId: () => session && session.partner && session.partner.id,

    async signIn(email, password) {
      const j = await http('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: String(email || '').trim().toLowerCase(), password } });
      session = null; takeTokens(j);
      const rows = await get('partners?select=*&user_id=eq.' + encodeURIComponent(session.user_id));
      if (!rows || !rows.length) {
        // gesperrt oder ausgeschieden? (Server ab 0005; ältere Server kennen die Funktion nicht → wie bisher)
        let grund = null; try { grund = await rpc('mein_zugang', {}); } catch (e) { /* egal */ }
        await Cloud.signOut();
        const code = grund === 'gesperrt' ? 'zugang_gesperrt' : grund === 'ausgeschieden' ? 'partner_ausgeschieden' : 'kein_partner';
        throw new CloudError(code, { code });
      }
      session.partner = rows[0]; save();
      return session.partner;
    },
    async signOut() {
      try { if (session && session.access_token) await http('/auth/v1/logout?scope=local', { method: 'POST', headers: { Authorization: 'Bearer ' + session.access_token } }); } catch (e) { /* offline: trotzdem lokal abmelden */ }
      session = null; save();
    },
    /** Eigene Partnerzeile neu laden (Stufe, Admin, Bereiche …) */
    async me() {
      const rows = await get('partners?select=*&id=eq.' + encodeURIComponent(Cloud.partnerId()));
      if (rows && rows[0]) { session.partner = rows[0]; save(); }
      return session.partner;
    },
    rpc, get,

    // ----- Daten (Tabelle records) -----
    async push(ownerId, records) {
      for (let i = 0; i < records.length; i += 200) {
        const part = records.slice(i, i + 200).map(r => ({ owner_id: ownerId, tbl: r.tbl, uid: r.uid, data: r.data == null ? null : r.data, deleted: !!r.deleted }));
        await authed('/rest/v1/records?on_conflict=owner_id,tbl,uid', { method: 'POST', body: part, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } });
      }
    },
    async pull(ownerId, since) {
      const out = []; let from = since || 0;
      for (;;) {
        const rows = await get(`records?select=tbl,uid,data,deleted,rev&owner_id=eq.${encodeURIComponent(ownerId)}&rev=gt.${from}&order=rev.asc&limit=1000`);
        out.push(...rows);
        if (rows.length < 1000) break;
        from = rows[rows.length - 1].rev;
      }
      return out;
    },
    async serverKeys(ownerId) {
      const out = []; let from = 0;
      for (;;) {
        const rows = await get(`records?select=tbl,uid,rev&owner_id=eq.${encodeURIComponent(ownerId)}&deleted=is.false&rev=gt.${from}&order=rev.asc&limit=1000`);
        out.push(...rows);
        if (rows.length < 1000) break;
        from = rows[rows.length - 1].rev;
      }
      return out;
    },
    async maxRev(ownerId) {
      const r = await get(`records?select=rev&owner_id=eq.${encodeURIComponent(ownerId)}&order=rev.desc&limit=1`);
      return r && r[0] ? r[0].rev : 0;
    },
    async serverCounts(ownerId) {
      const o = {}; for (const k of await Cloud.serverKeys(ownerId)) o[k.tbl] = (o[k.tbl] || 0) + 1; return o;
    },

    // ----- Bericht für einen Zeitraum (0.22): nur lesen; die Datenbank liefert nur mich und mein Team (RLS) -----
    /** alle Seiten einer Abfrage auf records (höchstens 1000 Zeilen je Antwort). Die Spalte rev muss in der Auswahl stehen. */
    async alleSeiten(pfad) {
      const out = []; let ab = 0;
      for (;;) {
        const rows = await get(`${pfad}&rev=gt.${ab}&order=rev.asc&limit=1000`);
        out.push(...rows);
        if (rows.length < 1000) return out;
        ab = rows[rows.length - 1].rev;
      }
    },
    /** Zahlen je Partner: { zahlen: { <Partner-id>: { neu, empf, eigen, ohne, kunde, termine, ok, aus } }, termine: true | false }.
     *  von / bis: 'JJJJ-MM-TT' (Ortszeit, beide Tage zählen). termine = false: die Termine ließen sich nicht laden. */
    async bericht(von, bis, Core) {
      const tag = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
      const zahlen = {}, fuer = id => zahlen[id] || (zahlen[id] = { neu: 0, empf: 0, eigen: 0, ohne: 0, kunde: 0, termine: 0, ok: 0, aus: 0 });
      const jePartner = rows => { const m = {}; for (const r of rows) (m[r.owner_id] = m[r.owner_id] || []).push(r); return Object.entries(m); };
      // created_at ist UTC: einen Tag mehr auf beiden Seiten holen, genau gezählt wird in Ortszeit. Namen der Kontakte werden nicht geholt.
      const kontakte = Cloud.alleSeiten('records?select=rev,owner_id,created_at:data->>created_at,empf_von:data->>empf_von,eigenkontakt:data->>eigenkontakt,kunde:data->>kunde'
        + `&tbl=eq.contacts&deleted=is.false&data->>created_at=gte.${tag(von, -1)}&data->>created_at=lt.${tag(bis, 2)}`);
      // Termine: für ganze Wochen zählt der Server (partner_woche, Migration 0008); angeschnittene Wochen am Rand zählt die App Tag für Tag.
      // Vor 2026 und mehr als ein Jahr voraus gibt es keinen Wochenplan.
      const jetzt = new Date().toISOString().slice(0, 10), von2 = von < '2026-01-01' ? '2026-01-01' : von, bis2 = bis > tag(jetzt, 366) ? tag(jetzt, 366) : bis;
      const wochen = von2 <= bis2 ? Core.berichtWochen(von2, bis2) : [], ganz = wochen.filter(w => w.ganz), rand = wochen.filter(w => !w.ganz);
      const termine = (async () => {
        for (let i = 0; i < ganz.length; i += 6) {
          for (const rows of await Promise.all(ganz.slice(i, i + 6).map(w => rpc('partner_woche', { p_jahr: w.year, p_woche: w.week })))) {
            for (const r of rows || []) { const z = fuer(r.partner_id); z.termine += +r.termine || 0; z.ok += +r.stattgefunden || 0; z.aus += +r.ausgefallen || 0; }
          }
        }
        if (!rand.length) return true;
        const rows = await Cloud.alleSeiten('records?select=rev,owner_id,uid,kind:data->>kind,text:data->>text,comment:data->>comment,contact_uid:data->>contact_uid,optionen:data->>optionen,status:data->>status'
          + `&tbl=eq.wochenplan&deleted=is.false&data->>kind=eq.termine&or=(${rand.map(w => `uid.like.w:${w.year}-${w.week}-*`).join(',')})`);
        for (const [id, l] of jePartner(rows)) {
          const n = Core.terminZahlen(l.map(r => { const [, y, w, d, s] = /^w:(\d+)-(\d+)-(\d+)-(\d+)$/.exec(r.uid) || []; return Object.assign({}, r, { year: +y, week: +w, day: +d, slot: +s }); }), von2, bis2);
          const z = fuer(id); z.termine += n.termine; z.ok += n.ok; z.aus += n.aus;
        }
        return true;
      })().catch(e => { if (e.offline || e.auth) throw e; return false; });
      const [k, t] = await Promise.all([kontakte, termine]);
      for (const [id, l] of jePartner(k)) Object.assign(fuer(id), Core.neueKontakte(l, von, bis));
      return { zahlen, termine: t };
    },

    // ----- Partner, Hinweise -----
    stufen: () => get('stufen?select=*&order=rang'),
    partners: () => get('partners?select=id,vorname,nachname,email,telefon,stufe,betreuer_id,path,status,is_admin,is_owner,betreuer_darf_bearbeiten,bereiche_aus,letzte_sync,created_at,deaktiviert_am,zugang_gesperrt&order=path'),
    hinweise: () => get('hinweise?select=*&gelesen=eq.false&order=zeit'),
    hinweisGelesen: id => authed('/rest/v1/hinweise?id=eq.' + id, { method: 'PATCH', body: { gelesen: true }, headers: { Prefer: 'return=minimal' } }),
    /** Protokoll: für einen Partner oder (ohne id) alles, was ich sehen darf – neueste zuerst */
    protokoll: (partnerId, limit) => get('protokoll?select=id,zeit,akteur,partner_id,aktion,details' + (partnerId ? '&partner_id=eq.' + encodeURIComponent(partnerId) : '') + '&order=zeit.desc&limit=' + (limit || 50)),

    // ----- Einladung (ohne Anmeldung) -----
    einladungInfo: tok => http('/rest/v1/rpc/einladung_info', { method: 'POST', body: { p_token: tok } }),
    einladungAnnehmen: (tok, password) => http('/functions/v1/einladung-annehmen', { method: 'POST', body: { token: tok, password } }),
    link: (tok) => SITE + '#einladung=' + tok,

    // ----- Passwort selbst zurücksetzen / ändern -----
    /** Supabase schickt eine E-Mail (Vorlage „Reset password“ mit Code). Für unbekannte Adressen kommt keine Mail, aber auch kein Fehler. */
    passwortVergessen: email => http('/auth/v1/recover', { method: 'POST', body: { email: norm(email) } }),
    /** Code aus der E-Mail prüfen → kurzer Zugang, nur um das neue Passwort zu setzen */
    async codePruefen(email, code) {
      const j = await http('/auth/v1/verify', { method: 'POST', body: { type: 'recovery', email: norm(email), token: String(code || '').replace(/\D/g, '') } });
      return { access_token: j.access_token, email: (j.user && j.user.email) || norm(email) };
    },
    /** Zugang aus dem Link der E-Mail (#access_token=…&type=recovery) */
    async linkPruefen(accessToken) {
      const u = await http('/auth/v1/user', { headers: { Authorization: 'Bearer ' + accessToken } });
      return { access_token: accessToken, email: u && u.email };
    },
    /** Neues Passwort mit dem kurzen Zugang setzen, danach den Zugang schließen (die App meldet sich normal an) */
    async neuesPasswort(zugang, password) {
      await http('/auth/v1/user', { method: 'PUT', headers: { Authorization: 'Bearer ' + zugang.access_token }, body: { password } });
      try { await http('/auth/v1/logout?scope=local', { method: 'POST', headers: { Authorization: 'Bearer ' + zugang.access_token } }); } catch (e) { /* egal */ }
    },
    /** Angemeldet: eigene Login-E-Mail ändern (Edge Function prüft das Passwort und stellt den Login um) */
    async emailAendern(neu, passwort) {
      const r = await authed('/functions/v1/email-aendern', { method: 'POST', body: { email: norm(neu), password: passwort } });
      session.email = r.email; if (session.partner) session.partner.email = r.email; save();
      try { await refresh(); } catch (e) { /* neues Token kommt sonst bei der nächsten Erneuerung */ }
      return r;
    },
    // ----- Nachrichten zu Kunden (Chat) -----
    nachrichtenUebersicht: owner => rpc('nachrichten_uebersicht', { p_owner: owner }),
    nachrichtenLesen: (owner, kontakt, gelesen) => rpc('nachrichten_lesen', { p_owner: owner, p_kontakt: kontakt, p_gelesen: gelesen !== false }),
    nachrichtSchreiben: (owner, kontakt, text) => rpc('nachricht_schreiben', { p_owner: owner, p_kontakt: kontakt, p_text: text }),
    nachrichtenUngelesen: () => rpc('nachrichten_ungelesen', {}),
    /** Angemeldet: Passwort ändern – das alte wird vorher geprüft (und mitgeschickt: Supabase „Require current password when updating“ ist an) */
    async passwortAendern(alt, neu) {
      const email = (session && (session.email || (session.partner && session.partner.email))) || '';
      const j = await http('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: norm(email), password: alt } });
      takeTokens(j);
      await authed('/auth/v1/user', { method: 'PUT', body: { password: neu, current_password: alt } });
    },
  };

  root.PPCloud = Cloud;
})(typeof self !== 'undefined' ? self : this);

/*
 * Partner+ – Datenlogik (gemeinsam für Electron-Hauptprozess und Browser-Vorschau).
 * Arbeitet auf einer sql.js-Datenbank. Schema-Änderungen NUR über MIGRATIONS (nie bestehende ändern),
 * damit Updates die Daten der Nutzer nie verlieren.
 */
(function (root) {
  'use strict';

  const PRODUCT_GROUPS = [
    { group: 'Leben', ru: 'Жизнь', items: ['Riester', 'Rürup', 'BAV', 'RisikoLV', 'MZP', 'VASP', 'BU'] },
    { group: 'Gesundheit', ru: 'Здоровье', items: ['GF', 'GKV', 'KV Zusatz', 'PKV'] },
    { group: 'Bank & Bausparen / Wohnen', ru: 'Банк, стройсбережения, жильё', items: ['Depot', 'Sparplan', 'Gold', 'Konto', 'Sparbuch AK', 'Privatkredit', 'Baufi', 'Bausparen'] },
    { group: 'Sach (Privat)', ru: 'Имущество (частное)', items: ['VSP', 'KFZ', 'Young & Drive', 'Young & Home', 'Young & Life', 'Wohngebäude', 'Rechtsschutz'] },
    { group: 'Sach (Firmen)', ru: 'Имущество (фирмы)', items: ['B-Haftpflicht', 'Inhaltsvers.', 'GKM', 'Firmen-RS'] },
    // 0.17: Kooperationspartner (Wunsch Oleksii 27.12.2026) – je Firma eine eigene Spalte im Kundenbestand.
    // koop: in der Umsatzplanung stehen sie zusammen in einer Karte; die Beispieldaten bleiben ohne sie (gleiche Zufallsfolge wie bisher).
    { group: 'Enpal', ru: 'Enpal', koop: true, items: ['Enpal WP', 'Enpal PV'] },
    { group: 'Falc', ru: 'Falc', koop: true, items: ['Falc Immobilie', 'Falc Vermögen'] },
    { group: 'PlanetHome', ru: 'PlanetHome', koop: true, items: ['PlanetHome Immobilie'] },
    { group: 'FK', ru: 'FK', koop: true, items: ['FK - BKV'] },
    { group: 'Teleson', ru: 'Teleson', koop: true, items: ['Teleson Strom', 'Teleson Gas'] },
  ];
  const PRODUCTS = PRODUCT_GROUPS.flatMap(g => g.items);
  const PRODUCTS_DEMO = PRODUCT_GROUPS.filter(g => !g.koop).flatMap(g => g.items);

  const SELEKTION = [
    { key: 'R', color: '#e03131', label: 'Heißer Kontakt', ru: 'Горячий контакт' },
    { key: 'B', color: '#1c6dd0', label: 'Autorität', ru: 'Авторитет' },
    { key: 'G', color: '#2f9e44', label: 'Potenzieller Partner', ru: 'Потенциальный партнёр' },
    { key: 'O', color: '#f08c00', label: 'Starker potenzieller Partner', ru: 'Сильный потенциальный партнёр' },
    // 0.16: wieder „Fürsprecher“ (0.15 hieß sie „Führungsposition“ – Excel-Dateien aus dieser Zeit werden weiter erkannt)
    { key: 'F', color: '#9c36b5', label: 'Fürsprecher', ru: 'Сторонник', alt: ['Führungsposition'],
      info: 'Angesehen in seinem Umfeld, seine Meinung zählt', infoRu: 'Авторитет в своём кругу, его мнение важно' },
  ];
  // BIS: wo das Seminar war (mehrere möglich), gespeichert als „online,marburg“
  const BIS_ORTE = [
    { key: 'online', label: 'Online' },
    { key: 'marburg', label: 'Marburg' },
    { key: 'bbz', label: 'BBZ' },
  ];

  const MIGRATIONS = [
    // v1 – Grundschema
    `
    CREATE TABLE contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL DEFAULT '',
      selektion TEXT NOT NULL DEFAULT '',
      alter_ INTEGER,
      beruf TEXT DEFAULT '',
      taetigkeit TEXT DEFAULT '',
      bezug TEXT DEFAULT '',
      eigenkontakt INTEGER DEFAULT 0,
      empf_von TEXT DEFAULT '',
      lp INTEGER DEFAULT 0,
      kinder TEXT DEFAULT '',
      telefon TEXT DEFAULT '',
      kundenseminar INTEGER DEFAULT 0,
      bis INTEGER DEFAULT 0,
      efs INTEGER DEFAULT 0,
      kunde INTEGER DEFAULT 0,
      vip_vm INTEGER DEFAULT 0,
      bemerkungen TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE kunden_info (
      contact_id INTEGER PRIMARY KEY REFERENCES contacts(id) ON DELETE CASCADE,
      vm_name TEXT DEFAULT '',
      letzter TEXT DEFAULT '',
      naechster TEXT DEFAULT '',
      grund TEXT DEFAULT '',
      empf_kunden INTEGER DEFAULT 0,
      empf_partner INTEGER DEFAULT 0,
      empf_vip INTEGER DEFAULT 0
    );
    CREATE TABLE kunden_products (
      contact_id INTEGER REFERENCES contacts(id) ON DELETE CASCADE,
      product TEXT NOT NULL,
      PRIMARY KEY (contact_id, product)
    );
    CREATE TABLE bis_gaeste (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contact_id INTEGER REFERENCES contacts(id) ON DELETE CASCADE,
      datum TEXT DEFAULT '',
      bis INTEGER DEFAULT 0,
      efs INTEGER DEFAULT 0,
      berufsstart INTEGER DEFAULT 0,
      gespraech_eltern INTEGER DEFAULT 0,
      bereits_kunde INTEGER DEFAULT 0,
      eigene_ffg INTEGER DEFAULT 0,
      kunde_geworden INTEGER DEFAULT 0,
      empfehlungen INTEGER DEFAULT 0,
      vip_kunde INTEGER DEFAULT 0
    );
    CREATE TABLE ffg_plan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      year INTEGER NOT NULL,
      month INTEGER NOT NULL,
      contact_id INTEGER REFERENCES contacts(id) ON DELETE CASCADE,
      angerufen INTEGER DEFAULT 0,
      termin INTEGER DEFAULT 0,
      ffg_done INTEGER DEFAULT 0,
      notiz TEXT DEFAULT ''
    );
    CREATE TABLE umsatz (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      year INTEGER NOT NULL,
      month INTEGER NOT NULL,
      kunde TEXT DEFAULT '',
      policiert REAL DEFAULT 0,
      pot REAL DEFAULT 0
    );
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
    `,
    // v2 – Wochenplan (wie „Karriere Start“, S. 18)
    `
    CREATE TABLE wochenplan (
      year INTEGER NOT NULL,
      week INTEGER NOT NULL,
      day INTEGER NOT NULL,
      slot INTEGER NOT NULL,
      kind TEXT NOT NULL DEFAULT '',
      text TEXT NOT NULL DEFAULT '',
      PRIMARY KEY (year, week, day, slot)
    );
    `,
    // v3 – Kommentar je Wochenplan-Feld
    `ALTER TABLE wochenplan ADD COLUMN comment TEXT NOT NULL DEFAULT '';`,
    // v4 – „VIP / VM“ getrennt in VM (Vermögensberater geworden) und VIP (VIP-Kunde); bisheriger Wert → VIP
    `ALTER TABLE contacts ADD COLUMN vm INTEGER DEFAULT 0;
    ALTER TABLE contacts ADD COLUMN vip INTEGER DEFAULT 0;
    UPDATE contacts SET vip = COALESCE(vip_vm, 0);`,
    // v5 – Potenzial BIS (Kandidat für das Berufsinformationsseminar)
    `ALTER TABLE contacts ADD COLUMN pot_bis INTEGER DEFAULT 0;`,
    // v6 – Vorbereitung Synchronisation (Cloud): feste Kennung (uid) je Datensatz und
    // Ausgangskorb (_outbox) für geänderte/gelöschte Datensätze. Daten bleiben unverändert.
    // uid: contacts, bis_gaeste, umsatz zufällig; ffg_plan aus Jahr/Monat/Kontakt;
    // kunden_info = uid des Kontakts; kunden_products = Kontakt-uid:Produkt;
    // wochenplan = w:Jahr-Woche-Tag-Slot; settings = s:Schlüssel.
    // Solange in _meta k='stumm' steht (beim Einspielen vom Server), wird nichts in den Ausgangskorb gelegt.
    // Der Ausgangskorb darf Doppelte enthalten (bewusst ohne UNIQUE: Konfliktregeln äußerer Befehle würden
    // sonst in Triggern greifen); beim Senden wird je (tbl, uid) der aktuelle Stand einmal geschickt.
    `
    ALTER TABLE contacts ADD COLUMN uid TEXT;
    ALTER TABLE bis_gaeste ADD COLUMN uid TEXT;
    ALTER TABLE ffg_plan ADD COLUMN uid TEXT;
    ALTER TABLE umsatz ADD COLUMN uid TEXT;
    UPDATE contacts SET uid = lower(hex(randomblob(16)));
    UPDATE bis_gaeste SET uid = lower(hex(randomblob(16)));
    UPDATE umsatz SET uid = lower(hex(randomblob(16)));
    UPDATE ffg_plan SET uid = 'ffg:' || year || ':' || month || ':' || COALESCE((SELECT c.uid FROM contacts c WHERE c.id = ffg_plan.contact_id), 'x' || id);
    UPDATE ffg_plan SET uid = uid || ':' || id WHERE id <> (SELECT MIN(f.id) FROM ffg_plan f WHERE f.uid = ffg_plan.uid);
    CREATE UNIQUE INDEX contacts_uid ON contacts(uid);
    CREATE UNIQUE INDEX bis_gaeste_uid ON bis_gaeste(uid);
    CREATE UNIQUE INDEX ffg_plan_uid ON ffg_plan(uid);
    CREATE UNIQUE INDEX umsatz_uid ON umsatz(uid);

    CREATE TABLE _outbox (seq INTEGER PRIMARY KEY AUTOINCREMENT, tbl TEXT NOT NULL, uid TEXT NOT NULL);
    CREATE TABLE _meta (k TEXT PRIMARY KEY, v TEXT);

    CREATE TRIGGER contacts_uid AFTER INSERT ON contacts WHEN NEW.uid IS NULL BEGIN
      UPDATE contacts SET uid = lower(hex(randomblob(16))) WHERE id = NEW.id; END;
    CREATE TRIGGER contacts_ai AFTER INSERT ON contacts WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) SELECT 'contacts', uid FROM contacts WHERE id = NEW.id AND uid IS NOT NULL; END;
    CREATE TRIGGER contacts_au AFTER UPDATE ON contacts WHEN NEW.uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) VALUES ('contacts', NEW.uid); END;
    CREATE TRIGGER contacts_bd BEFORE DELETE ON contacts WHEN OLD.uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) SELECT 'kunden_info', OLD.uid FROM kunden_info WHERE contact_id = OLD.id;
      INSERT INTO _outbox (tbl, uid) SELECT 'kunden_products', OLD.uid || ':' || product FROM kunden_products WHERE contact_id = OLD.id;
      INSERT INTO _outbox (tbl, uid) SELECT 'bis_gaeste', uid FROM bis_gaeste WHERE contact_id = OLD.id AND uid IS NOT NULL;
      INSERT INTO _outbox (tbl, uid) SELECT 'ffg_plan', uid FROM ffg_plan WHERE contact_id = OLD.id AND uid IS NOT NULL;
    END;
    CREATE TRIGGER contacts_ad AFTER DELETE ON contacts WHEN OLD.uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) VALUES ('contacts', OLD.uid); END;

    CREATE TRIGGER kunden_info_ai AFTER INSERT ON kunden_info WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) SELECT 'kunden_info', uid FROM contacts WHERE id = NEW.contact_id AND uid IS NOT NULL; END;
    CREATE TRIGGER kunden_info_au AFTER UPDATE ON kunden_info WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) SELECT 'kunden_info', uid FROM contacts WHERE id = NEW.contact_id AND uid IS NOT NULL; END;
    CREATE TRIGGER kunden_info_ad AFTER DELETE ON kunden_info WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) SELECT 'kunden_info', uid FROM contacts WHERE id = OLD.contact_id AND uid IS NOT NULL; END;

    CREATE TRIGGER kunden_products_ai AFTER INSERT ON kunden_products WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) SELECT 'kunden_products', uid || ':' || NEW.product FROM contacts WHERE id = NEW.contact_id AND uid IS NOT NULL; END;
    CREATE TRIGGER kunden_products_au AFTER UPDATE ON kunden_products WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) SELECT 'kunden_products', uid || ':' || OLD.product FROM contacts WHERE id = OLD.contact_id AND uid IS NOT NULL;
      INSERT INTO _outbox (tbl, uid) SELECT 'kunden_products', uid || ':' || NEW.product FROM contacts WHERE id = NEW.contact_id AND uid IS NOT NULL; END;
    CREATE TRIGGER kunden_products_ad AFTER DELETE ON kunden_products WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) SELECT 'kunden_products', uid || ':' || OLD.product FROM contacts WHERE id = OLD.contact_id AND uid IS NOT NULL; END;

    CREATE TRIGGER bis_gaeste_uid AFTER INSERT ON bis_gaeste WHEN NEW.uid IS NULL BEGIN
      UPDATE bis_gaeste SET uid = lower(hex(randomblob(16))) WHERE id = NEW.id; END;
    CREATE TRIGGER bis_gaeste_ai AFTER INSERT ON bis_gaeste WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) SELECT 'bis_gaeste', uid FROM bis_gaeste WHERE id = NEW.id AND uid IS NOT NULL; END;
    CREATE TRIGGER bis_gaeste_au AFTER UPDATE ON bis_gaeste WHEN NEW.uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) VALUES ('bis_gaeste', NEW.uid); END;
    CREATE TRIGGER bis_gaeste_ad AFTER DELETE ON bis_gaeste WHEN OLD.uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) VALUES ('bis_gaeste', OLD.uid); END;

    CREATE TRIGGER ffg_plan_uid AFTER INSERT ON ffg_plan WHEN NEW.uid IS NULL BEGIN
      UPDATE ffg_plan SET uid = 'ffg:' || NEW.year || ':' || NEW.month || ':' || COALESCE((SELECT c.uid FROM contacts c WHERE c.id = NEW.contact_id), 'x' || NEW.id)
        || CASE WHEN EXISTS (SELECT 1 FROM ffg_plan f WHERE f.id <> NEW.id AND f.uid = 'ffg:' || NEW.year || ':' || NEW.month || ':' || COALESCE((SELECT c.uid FROM contacts c WHERE c.id = NEW.contact_id), 'x' || NEW.id))
                THEN ':' || NEW.id ELSE '' END
      WHERE id = NEW.id; END;
    CREATE TRIGGER ffg_plan_ai AFTER INSERT ON ffg_plan WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) SELECT 'ffg_plan', uid FROM ffg_plan WHERE id = NEW.id AND uid IS NOT NULL; END;
    CREATE TRIGGER ffg_plan_au AFTER UPDATE ON ffg_plan WHEN NEW.uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) VALUES ('ffg_plan', NEW.uid); END;
    CREATE TRIGGER ffg_plan_ad AFTER DELETE ON ffg_plan WHEN OLD.uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) VALUES ('ffg_plan', OLD.uid); END;

    CREATE TRIGGER umsatz_uid AFTER INSERT ON umsatz WHEN NEW.uid IS NULL BEGIN
      UPDATE umsatz SET uid = lower(hex(randomblob(16))) WHERE id = NEW.id; END;
    CREATE TRIGGER umsatz_ai AFTER INSERT ON umsatz WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) SELECT 'umsatz', uid FROM umsatz WHERE id = NEW.id AND uid IS NOT NULL; END;
    CREATE TRIGGER umsatz_au AFTER UPDATE ON umsatz WHEN NEW.uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) VALUES ('umsatz', NEW.uid); END;
    CREATE TRIGGER umsatz_ad AFTER DELETE ON umsatz WHEN OLD.uid IS NOT NULL AND NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) VALUES ('umsatz', OLD.uid); END;

    CREATE TRIGGER wochenplan_ai AFTER INSERT ON wochenplan WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) VALUES ('wochenplan', 'w:' || NEW.year || '-' || NEW.week || '-' || NEW.day || '-' || NEW.slot); END;
    CREATE TRIGGER wochenplan_au AFTER UPDATE ON wochenplan WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) VALUES ('wochenplan', 'w:' || OLD.year || '-' || OLD.week || '-' || OLD.day || '-' || OLD.slot);
      INSERT INTO _outbox (tbl, uid) VALUES ('wochenplan', 'w:' || NEW.year || '-' || NEW.week || '-' || NEW.day || '-' || NEW.slot); END;
    CREATE TRIGGER wochenplan_ad AFTER DELETE ON wochenplan WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) VALUES ('wochenplan', 'w:' || OLD.year || '-' || OLD.week || '-' || OLD.day || '-' || OLD.slot); END;

    CREATE TRIGGER settings_ai AFTER INSERT ON settings WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) VALUES ('settings', 's:' || NEW.key); END;
    CREATE TRIGGER settings_au AFTER UPDATE ON settings WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) VALUES ('settings', 's:' || OLD.key);
      INSERT INTO _outbox (tbl, uid) VALUES ('settings', 's:' || NEW.key); END;
    CREATE TRIGGER settings_ad AFTER DELETE ON settings WHEN NOT EXISTS (SELECT 1 FROM _meta WHERE k = 'stumm') BEGIN
      INSERT INTO _outbox (tbl, uid) VALUES ('settings', 's:' || OLD.key); END;
    `,
    // v7 – Umsatzplanung nach Produkten: JSON {"pol": {"Riester": 20}, "pot": {"BU": 15}}.
    // policiert/pot bleiben die Summen; was nicht auf Produkte verteilt ist, zählt als „ohne Produkt“
    // (so bleiben alle bisherigen Zahlen unverändert erhalten).
    `ALTER TABLE umsatz ADD COLUMN produkte TEXT NOT NULL DEFAULT '';`,
    // v8 – BIS mit Datum und Ort (Online / Marburg / BBZ, mehrere möglich)
    `ALTER TABLE contacts ADD COLUMN bis_datum TEXT NOT NULL DEFAULT '';
    ALTER TABLE contacts ADD COLUMN bis_ort TEXT NOT NULL DEFAULT '';`,
    // v9 – Termin im Wochenplan einem Kontakt zuordnen (0.15: „Termin planen“ aus dem Kontakt-Potenzial)
    `ALTER TABLE wochenplan ADD COLUMN contact_uid TEXT NOT NULL DEFAULT '';`,
    // v10 – Termin-Optionen im Wochenplan (0.16): „bis,analyse,beratung,service“ (nur bei kind = 'termine')
    `ALTER TABLE wochenplan ADD COLUMN optionen TEXT NOT NULL DEFAULT '';`,
    // v11 – 0.18 (Wünsche Oleksii 27.12.2026): Umsatz-Zeile mit Kontakt verknüpft (contact_uid) und als Neukunde/Service
    // gekennzeichnet (art: 'neu' | 'service' | ''); Termin im Wochenplan: status 'ok' = stattgefunden, 'aus' = ausgefallen.
    // Nur neue Spalten mit Standardwert – vorhandene Zeilen bleiben, wie sie sind (und wandern nicht in den Ausgangskorb).
    `ALTER TABLE umsatz ADD COLUMN contact_uid TEXT NOT NULL DEFAULT '';
    ALTER TABLE umsatz ADD COLUMN art TEXT NOT NULL DEFAULT '';
    ALTER TABLE wochenplan ADD COLUMN status TEXT NOT NULL DEFAULT '';`,
    // v12 – 0.19 (Wünsche Oleksii 27.12.2026): Umsatz-Zeile, die ein Termin im Wochenplan (Analyse / Beratung / Service)
    // von selbst angelegt hat, bekommt quelle = 'termin'. Nur so eine Zeile darf wieder verschwinden, wenn der Termin
    // wegfällt und noch nichts eingetragen ist. Neue Spalte mit Standardwert – vorhandene Zeilen bleiben, wie sie sind.
    `ALTER TABLE umsatz ADD COLUMN quelle TEXT NOT NULL DEFAULT '';`,
    // v13 – 0.21 (Wunsch Oleksii 29.12.2026): genaues Geburtsdatum am Kontakt ('JJJJ-MM-TT', '' = nicht bekannt). Das Alter wird
    // daraus gerechnet; alter_ bleibt für das ungefähre Alter. Neue Spalte mit Standardwert – vorhandene Zeilen bleiben, wie sie sind.
    `ALTER TABLE contacts ADD COLUMN geburtsdatum TEXT NOT NULL DEFAULT '';`,
    // v14, v15 … hier anhängen (z. B. ALTER TABLE contacts ADD COLUMN …)
  ];

  const CONTACT_FIELDS = ['name', 'selektion', 'alter_', 'beruf', 'taetigkeit', 'bezug', 'eigenkontakt', 'empf_von', 'lp', 'kinder', 'telefon', 'kundenseminar', 'pot_bis', 'bis', 'efs', 'kunde', 'vm', 'vip', 'bemerkungen', 'bis_datum', 'bis_ort', 'geburtsdatum'];
  const KINFO_FIELDS = ['vm_name', 'letzter', 'naechster', 'grund', 'empf_kunden', 'empf_partner', 'empf_vip'];
  const GAST_FIELDS = ['datum', 'bis', 'efs', 'berufsstart', 'gespraech_eltern', 'bereits_kunde', 'eigene_ffg', 'kunde_geworden', 'empfehlungen', 'vip_kunde'];
  const FFG_FIELDS = ['angerufen', 'termin', 'ffg_done', 'notiz'];
  const UMSATZ_FIELDS = ['kunde', 'policiert', 'pot', 'month', 'year', 'produkte', 'contact_uid', 'art', 'quelle'];
  const UMSATZ_ART = ['neu', 'service']; // 0.18: Neukunde oder Service (Bestandskunde); '' = keine Angabe
  /** Produkte einer Umsatz-Zeile lesen: immer { pol: {Produkt: KE}, pot: {…} } (nur Werte > 0) */
  function umsatzProdukte(u) {
    let o = null;
    try { o = typeof u === 'string' ? JSON.parse(u || '{}') : (u && typeof u.produkte === 'string' ? JSON.parse(u.produkte || '{}') : (u && u.produkte) || {}); } catch (e) { o = {}; }
    const clean = x => { const r = {}; for (const [k, v] of Object.entries(x && typeof x === 'object' ? x : {})) { const n = parseFloat(v); if (k && n > 0) r[k] = n; } return r; };
    return { pol: clean(o && o.pol), pot: clean(o && o.pot) };
  }

  // ---------- 0.21 (Wunsch Oleksii 29.12.2026): Geburtsdatum, Alter, Geburtstage ----------
  const zwei = n => String(n).padStart(2, '0');
  const heuteIso = () => { const d = new Date(); return `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`; };
  const isoTeile = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; };
  const isoTag = iso => { const x = isoTeile(iso); return x ? Math.round(Date.UTC(x.y, x.m - 1, x.d) / 864e5) : null; }; // fortlaufende Tagesnummer
  /** Eingabe eines Geburtsdatums lesen: 15.03.1985 · 15.3.85 · 15031985 · 1985-03-15 → 'JJJJ-MM-TT'; '' = kein gültiges Datum.
   *  Gültig: ein echter Tag, nicht in der Zukunft und höchstens 120 Jahre her. Zweistelliges Jahr: das letzte passende Jahrhundert. */
  function geburtsdatumLesen(text, heute) {
    heute = heute || heuteIso();
    const s = String(text == null ? '' : text).trim(), H = isoTeile(heute);
    let y, m, d, x;
    if ((x = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) { y = +x[1]; m = +x[2]; d = +x[3]; }
    else if ((x = /^(\d{1,2})[.\/\-\s]+(\d{1,2})[.\/\-\s]+(\d{4}|\d{2})$/.exec(s)) || (x = /^(\d{2})(\d{2})(\d{4}|\d{2})$/.exec(s))) {
      d = +x[1]; m = +x[2]; y = +x[3];
      if (x[3].length === 2) { y += Math.floor(H.y / 100) * 100; if (`${y}-${zwei(m)}-${zwei(d)}` > heute) y -= 100; }
    } else return '';
    const t = new Date(Date.UTC(y, m - 1, d));
    if (m < 1 || t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return '';
    const iso = `${y}-${zwei(m)}-${zwei(d)}`;
    return iso > heute || H.y - y > 120 ? '' : iso;
  }
  /** Alter in vollen Jahren am Tag „heute“ (null = kein gültiges Geburtsdatum). 29.02.: in Jahren ohne Schalttag ab dem 01.03. */
  function alterAus(geburtsdatum, heute) {
    const g = isoTeile(geburtsdatum), h = isoTeile(heute || heuteIso()); if (!g || !h) return null;
    const n = h.y - g.y - (h.m < g.m || (h.m === g.m && h.d < g.d) ? 1 : 0);
    return n >= 0 ? n : null;
  }
  /** angezeigtes Alter eines Kontakts: aus dem Geburtsdatum gerechnet, sonst das eingetragene (ungefähre) Alter, sonst null */
  function kontaktAlter(c, heute) {
    const a = c && c.geburtsdatum ? alterAus(c.geburtsdatum, heute) : null;
    return a != null ? a : c && c.alter_ != null && c.alter_ !== '' ? c.alter_ : null;
  }
  /** Geburtstage rund um heute. liste: Zeilen mit geburtsdatum · zurueck / vor: so viele Tage zurück und voraus.
   *  { tage: [{ c, tag: 'JJJJ-MM-TT', in: Tage bis dahin (−1 = gestern), wird: Alter an dem Tag }] nach Tag und Name,
   *    naechste: dasselbe für den ersten Tag danach (alle, die an ihm Geburtstag haben), mitDatum: Kontakte mit Geburtsdatum } */
  function geburtstage(liste, heute, zurueck, vor) {
    heute = heute || heuteIso();
    const H = isoTeile(heute), h0 = isoTag(heute), tage = [];
    let naechste = [], mitDatum = 0;
    const ord = (a, b) => a.in - b.in || String(a.c.name || '').localeCompare(String(b.c.name || ''), 'de');
    for (const c of liste || []) {
      const g = isoTeile(c.geburtsdatum); if (!g) continue;
      mitDatum++;
      const alle = [];
      for (const y of [H.y - 1, H.y, H.y + 1]) {
        if (y <= g.y) continue; // der Tag der Geburt selbst ist kein Geburtstag
        const t = new Date(Date.UTC(y, g.m - 1, g.d)); // 29.02. ohne Schalttag → 01.03. (wie alterAus)
        alle.push({ c, tag: t.toISOString().slice(0, 10), in: Math.round(t.getTime() / 864e5) - h0, wird: y - g.y });
      }
      const drin = alle.find(x => x.in >= -zurueck && x.in <= vor);
      if (drin) { tage.push(drin); continue; }
      const n = alle.find(x => x.in > vor); if (!n) continue;
      if (!naechste.length || n.in < naechste[0].in) naechste = [n]; else if (n.in === naechste[0].in) naechste.push(n);
    }
    return { tage: tage.sort(ord), naechste: naechste.sort(ord), mitDatum };
  }
  /** Tag, an dem ein Datensatz angelegt wurde: created_at (UTC, 'JJJJ-MM-TT HH:MM:SS') → Date (null = unbekannt) */
  function angelegtAm(c) {
    const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(String((c && c.created_at) || '')); if (!m) return null;
    const d = new Date(`${m[1]}T${m[2]}Z`); return isNaN(d) ? null : d;
  }
  /** Zeitraum für den Filter „Angelegt“ (0.21.1): heute · woche · vwoche (letzte) · monat · vmonat (letzter) → { von, bis } als 'JJJJ-MM-TT',
   *  beide Tage gehören dazu. Eine Woche geht von Montag bis Sonntag wie im Wochenplan. Sonst null. */
  function angelegtZeitraum(art, heute) {
    const H = isoTeile(heute || heuteIso()), tag = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
    const mo = H.d - (new Date(Date.UTC(H.y, H.m - 1, H.d)).getUTCDay() + 6) % 7; // Montag dieser Woche
    switch (art) {
      case 'heute': return { von: tag(H.y, H.m - 1, H.d), bis: tag(H.y, H.m - 1, H.d) };
      case 'woche': return { von: tag(H.y, H.m - 1, mo), bis: tag(H.y, H.m - 1, mo + 6) };
      case 'vwoche': return { von: tag(H.y, H.m - 1, mo - 7), bis: tag(H.y, H.m - 1, mo - 1) };
      case 'monat': return { von: tag(H.y, H.m - 1, 1), bis: tag(H.y, H.m, 0) };
      case 'vmonat': return { von: tag(H.y, H.m - 2, 1), bis: tag(H.y, H.m - 1, 0) };
      default: return null;
    }
  }

  // ---------- 0.22 (Wunsch Oleksii 30.12.2026): Bericht für einen Zeitraum ----------
  const ja = v => v === 1 || v === true || v === '1' || v === 'true';
  /** Wie viele dieser Kontakte sind im Zeitraum dazugekommen (von / bis 'JJJJ-MM-TT', Ortszeit, beide Tage zählen mit)?
   *  neu = alle; empf = davon mit Eintrag „Empfohlen von“, eigen = davon Eigenkontakt, ohne = keins von beiden, kunde = davon heute schon Kunde */
  function neueKontakte(liste, von, bis) {
    const r = { neu: 0, empf: 0, eigen: 0, ohne: 0, kunde: 0 };
    for (const c of liste || []) {
      const d = angelegtAm(c); if (!d) continue;
      const tag = `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
      if (tag < von || tag > bis) continue;
      const e = !!String(c.empf_von || '').trim(), g = ja(c.eigenkontakt);
      r.neu++; if (e) r.empf++; if (g) r.eigen++; if (!e && !g) r.ohne++; if (ja(c.kunde)) r.kunde++;
    }
    return r;
  }
  /** Kalenderwochen (Montag bis Sonntag), die ein Zeitraum berührt: [{ year, week, ganz }] – ganz = alle sieben Tage liegen darin */
  function berichtWochen(von, bis) {
    const a = isoTag(von), b = isoTag(bis), out = []; if (a == null || b == null) return out;
    for (let mo = a - (((a + 3) % 7) + 7) % 7; mo <= b; mo += 7) { // Tag 0 (01.01.1970) war ein Donnerstag
      const doW = new Date((mo + 3) * 864e5), y = doW.getUTCFullYear(); // die Woche gehört zum Jahr ihres Donnerstags
      out.push({ year: y, week: 1 + Math.floor((mo + 3 - Date.UTC(y, 0, 1) / 864e5) / 7), ganz: mo >= a && mo + 6 <= b });
    }
    return out;
  }

  function Core(db) {
    this.db = db;
    db.run('PRAGMA foreign_keys = ON');
  }

  Core.MIGRATIONS = MIGRATIONS;
  Core.PRODUCT_GROUPS = PRODUCT_GROUPS;
  Core.PRODUCTS = PRODUCTS;
  Core.SELEKTION = SELEKTION;
  Core.BIS_ORTE = BIS_ORTE;
  Core.umsatzProdukte = umsatzProdukte;
  Object.assign(Core, { geburtsdatumLesen, alterAus, kontaktAlter, geburtstage, angelegtAm, angelegtZeitraum, neueKontakte, berichtWochen });

  Core.prototype.all = function (sql, params) {
    const st = this.db.prepare(sql);
    if (params) st.bind(params);
    const rows = [];
    while (st.step()) rows.push(st.getAsObject());
    st.free();
    return rows;
  };
  Core.prototype.one = function (sql, params) { return this.all(sql, params)[0]; };
  Core.prototype.run = function (sql, params) { this.db.run(sql, params || []); };
  Core.prototype.lastId = function () { return this.one('SELECT last_insert_rowid() AS id').id; };

  Core.prototype.schemaVersion = function () { return this.one('PRAGMA user_version').user_version; };

  /** Führt fehlende Migrationen aus. Gibt {from,to} zurück. */
  Core.prototype.migrate = function () {
    const from = this.schemaVersion();
    for (let v = from; v < MIGRATIONS.length; v++) {
      this.db.exec('BEGIN');
      try {
        this.db.exec(MIGRATIONS[v]);
        this.db.exec(`PRAGMA user_version = ${v + 1}`);
        this.db.exec('COMMIT');
      } catch (e) { this.db.exec('ROLLBACK'); throw e; }
    }
    return { from, to: MIGRATIONS.length };
  };

  function pick(obj, fields) {
    const o = {};
    for (const f of fields) if (obj[f] !== undefined) o[f] = obj[f];
    return o;
  }
  function upsert(core, table, fields, obj, keyCol) {
    keyCol = keyCol || 'id';
    const data = pick(obj, fields);
    const cols = Object.keys(data);
    if (obj[keyCol]) {
      if (cols.length) core.run(`UPDATE ${table} SET ${cols.map(c => `${c}=?`).join(',')} WHERE ${keyCol}=?`, [...cols.map(c => data[c]), obj[keyCol]]);
      return obj[keyCol];
    }
    core.run(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, cols.map(c => data[c]));
    return core.lastId();
  }

  // ---------- Kontakt-Potenzial ----------
  Core.prototype.listContacts = function () {
    return this.all('SELECT * FROM contacts ORDER BY id DESC');
  };
  Core.prototype.saveContact = function (c) {
    if (c.alter_ === '') c.alter_ = null;
    // 0.21: mit genauem Geburtsdatum wird das Alter gerechnet; gespeichert wird es mit, damit ältere Programmversionen es auch zeigen
    if (c.geburtsdatum) c = Object.assign({}, c, { alter_: alterAus(c.geburtsdatum) });
    // 0.19 (Wunsch Oleksii 27.12.): wer ein Produkt hat, ist Kunde – das Kreuz bei „Kunde“ lässt sich dann nicht entfernen
    if (c.id && c.kunde !== undefined && !c.kunde && this.kontaktProdukte(c.id).length) { c = Object.assign({}, c); delete c.kunde; }
    const id = upsert(this, 'contacts', CONTACT_FIELDS, c);
    this.run("UPDATE contacts SET updated_at = datetime('now') WHERE id=?", [id]);
    return this.one('SELECT * FROM contacts WHERE id=?', [id]);
  };
  Core.prototype.deleteContact = function (id) { this.run('DELETE FROM contacts WHERE id=?', [id]); return true; };

  // ---------- Kundenbestand ----------
  Core.prototype.listKunden = function () {
    const rows = this.all(`SELECT c.id, c.name, c.vip, c.vm, k.* FROM contacts c LEFT JOIN kunden_info k ON k.contact_id=c.id WHERE c.kunde=1 ORDER BY c.name`);
    const prods = this.all('SELECT contact_id, product FROM kunden_products');
    const map = {};
    for (const p of prods) (map[p.contact_id] = map[p.contact_id] || []).push(p.product);
    return rows.map(r => Object.assign(r, { id: r.id || r.contact_id, products: map[r.id] || [] }));
  };
  Core.prototype.setProduct = function (contactId, product, on) {
    if (on) {
      this.run('INSERT OR IGNORE INTO kunden_products (contact_id, product) VALUES (?,?)', [contactId, product]);
      // 0.19 (Wunsch Oleksii 27.12.): hat ein Kontakt ein Produkt, ist er Kunde
      this.run("UPDATE contacts SET kunde=1, updated_at = datetime('now') WHERE id=? AND COALESCE(kunde,0)=0", [contactId]);
    } else this.run('DELETE FROM kunden_products WHERE contact_id=? AND product=?', [contactId, product]);
    return true;
  };
  /** Produkte eines Kontakts (Namen) */
  Core.prototype.kontaktProdukte = function (contactId) {
    return this.all('SELECT product FROM kunden_products WHERE contact_id=? ORDER BY product', [contactId]).map(r => r.product);
  };
  /** Anzahl Produkte je Kontakt: { contact_id: n } (für die Kundenauswahl) */
  Core.prototype.produktZahlen = function () {
    const o = {};
    for (const r of this.all('SELECT contact_id, COUNT(*) AS n FROM kunden_products GROUP BY contact_id')) o[r.contact_id] = r.n;
    return o;
  };
  Core.prototype.saveKundenInfo = function (o) {
    this.run('INSERT OR IGNORE INTO kunden_info (contact_id) VALUES (?)', [o.contact_id]);
    upsert(this, 'kunden_info', KINFO_FIELDS, o, 'contact_id');
    return true;
  };

  // ---------- BIS-Gäste ----------
  Core.prototype.findOrCreateContact = function (name) {
    name = (name || '').trim();
    const ex = this.one('SELECT id FROM contacts WHERE lower(name)=lower(?)', [name]);
    if (ex) return ex.id;
    this.run('INSERT INTO contacts (name) VALUES (?)', [name]);
    return this.lastId();
  };
  Core.prototype.listGaeste = function () {
    return this.all('SELECT g.*, c.name, c.telefon FROM bis_gaeste g JOIN contacts c ON c.id=g.contact_id ORDER BY g.datum DESC, g.id DESC');
  };
  Core.prototype.addGast = function (name, datum) {
    const cid = this.findOrCreateContact(name);
    this.run('INSERT INTO bis_gaeste (contact_id, datum) VALUES (?,?)', [cid, datum || '']);
    return this.lastId();
  };
  Core.prototype.saveGast = function (g) {
    upsert(this, 'bis_gaeste', GAST_FIELDS, g);
    // Status in den Kontakt übernehmen (eine Person = ein Datensatz)
    const row = this.one('SELECT * FROM bis_gaeste WHERE id=?', [g.id]);
    if (row) {
      if (row.bis) this.run('UPDATE contacts SET bis=1 WHERE id=?', [row.contact_id]);
      if (row.efs) this.run('UPDATE contacts SET efs=1 WHERE id=?', [row.contact_id]);
      if (row.kunde_geworden || row.bereits_kunde) this.run('UPDATE contacts SET kunde=1 WHERE id=?', [row.contact_id]);
    }
    return true;
  };
  Core.prototype.deleteGast = function (id) { this.run('DELETE FROM bis_gaeste WHERE id=?', [id]); return true; };

  // ---------- Potenzial FFG (Monatsliste) ----------
  /** 0.18.1 (Wunsch Oleksii 27.12.): „Termin“ und „FFG geführt“ ergeben sich von selbst aus dem Wochenplan.
   *  Ein Termin mit der Art „Analyse“ für den Kontakt zählt als „Termin“; ist er als „hat stattgefunden“ markiert,
   *  zählt er als „FFG geführt“. Er gehört zur Monatsliste seines Monats – steht der Kontakt dort nicht, zur Liste
   *  des Vormonats (angerufen am Monatsende, Termin Anfang des nächsten Monats).
   *  Gespeichert wird dafür nichts: Die Anzeige folgt dem Termin (verschoben, gelöscht, „ausgefallen“ → sie passt sich an),
   *  von Hand gesetzte Häkchen bleiben unberührt. Ergebnis: Map ffg_plan.id → { termin: 'JJJJ-MM-TT', done: 'JJJJ-MM-TT' | '' } */
  Core.prototype._ffgAusTerminen = function () {
    const out = new Map();
    const rows = this.all("SELECT w.year, w.week, w.day, w.status, c.id AS cid FROM wochenplan w JOIN contacts c ON c.uid = w.contact_uid WHERE w.kind = 'termine' AND w.contact_uid <> '' AND (',' || w.optionen || ',') LIKE '%,analyse,%'");
    if (!rows.length) return out;
    const plan = new Map(); // Kontakt|Monat (fortlaufend) → Zeile der Monatsliste
    for (const f of this.all('SELECT id, year, month, contact_id FROM ffg_plan ORDER BY id DESC')) plan.set(`${f.contact_id}|${f.year * 12 + f.month - 1}`, f.id);
    for (const r of rows) {
      if (!(r.day >= 0 && r.day <= 6)) continue;
      const d = wpDatum(r.year, r.week, r.day), n = d.y * 12 + d.m - 1;
      const id = plan.get(`${r.cid}|${n}`) || plan.get(`${r.cid}|${n - 1}`); if (!id) continue;
      const e = out.get(id) || { termin: '', done: '' };
      if (!e.termin || d.iso < e.termin) e.termin = d.iso;
      if (r.status === 'ok' && (!e.done || d.iso < e.done)) e.done = d.iso;
      out.set(id, e);
    }
    return out;
  };
  /** Monatsliste. termin / ffg_done: von Hand gesetzt ODER aus dem Wochenplan; termin_auto / done_auto: Datum des Termins
   *  im Wochenplan, aus dem das Häkchen kommt ('' = von Hand oder gar nicht). */
  Core.prototype.listFfg = function (year, month) {
    const rows = this.all('SELECT f.*, c.name, c.telefon, c.selektion, c.vm AS vm, c.uid AS kuid FROM ffg_plan f JOIN contacts c ON c.id=f.contact_id WHERE f.year=? AND f.month=? ORDER BY f.id', [year, month]);
    const auto = rows.length ? this._ffgAusTerminen() : null;
    for (const r of rows) {
      const a = auto && auto.get(r.id);
      r.termin_auto = a ? a.termin : ''; r.done_auto = a ? a.done : '';
      if (a) { r.termin = 1; if (a.done) r.ffg_done = 1; }
    }
    return rows;
  };
  Core.prototype.addFfg = function (year, month, ids) {
    for (const id of ids) {
      const ex = this.one('SELECT id FROM ffg_plan WHERE year=? AND month=? AND contact_id=?', [year, month, id]);
      if (!ex) this.run('INSERT INTO ffg_plan (year, month, contact_id) VALUES (?,?,?)', [year, month, id]);
    }
    return true;
  };
  /** 0.18 (Wunsch Oleksii 27.12.): Kontakte aus der Monatsliste in den nächsten Monat übernehmen (Dezember → Januar des
   *  Folgejahres). ids: Zeilen aus ffg_plan. Die Zeilen bleiben im alten Monat stehen (die Monatszahlen bleiben ehrlich),
   *  im neuen Monat beginnt der Kontakt ohne Häkchen, die Notiz kommt mit. Wer dort schon steht, bleibt unverändert. */
  Core.prototype.addFfgUebertrag = function (ids) {
    const out = { neu: 0, schon: 0, year: 0, month: 0 };
    for (const id of ids || []) {
      const r = this.one('SELECT year, month, contact_id, notiz FROM ffg_plan WHERE id=?', [id]); if (!r) continue;
      const y = r.month >= 12 ? r.year + 1 : r.year, m = r.month >= 12 ? 1 : r.month + 1;
      out.year = y; out.month = m;
      if (this.one('SELECT id FROM ffg_plan WHERE year=? AND month=? AND contact_id=?', [y, m, r.contact_id])) { out.schon++; continue; }
      this.run('INSERT INTO ffg_plan (year, month, contact_id, notiz) VALUES (?,?,?,?)', [y, m, r.contact_id, r.notiz || '']);
      out.neu++;
    }
    return out;
  };
  Core.prototype.saveFfg = function (f) { upsert(this, 'ffg_plan', FFG_FIELDS, f); return true; };
  Core.prototype.deleteFfg = function (id) { this.run('DELETE FROM ffg_plan WHERE id=?', [id]); return true; };

  // ---------- Umsatzplanung ----------
  Core.prototype.listUmsatz = function (year) {
    return this.all('SELECT * FROM umsatz WHERE year=? ORDER BY month, id', [year]);
  };
  Core.prototype.saveUmsatz = function (u) {
    if (u.produkte !== undefined && typeof u.produkte !== 'string') {
      const p = umsatzProdukte({ produkte: u.produkte });
      u = Object.assign({}, u, { produkte: Object.keys(p.pol).length || Object.keys(p.pot).length ? JSON.stringify(p) : '' });
    }
    if (u.art !== undefined) u = Object.assign({}, u, { art: UMSATZ_ART.includes(u.art) ? u.art : '' });
    if (u.contact_uid !== undefined) u = Object.assign({}, u, { contact_uid: String(u.contact_uid || '') });
    return upsert(this, 'umsatz', UMSATZ_FIELDS, u);
  };
  Core.prototype.deleteUmsatz = function (id) { this.run('DELETE FROM umsatz WHERE id=?', [id]); return true; };
  const rund2 = v => Math.round((+v || 0) * 100) / 100;
  /** 0.19 (Wunsch Oleksii 27.12.): Art einer Zeile nach den Daten – hat der Kontakt schon ein Produkt: 'service', sonst 'neu'
   *  ('' = Kontakt unbekannt) */
  Core.prototype.umsatzArtFuer = function (uid) {
    const c = uid ? this.one('SELECT id FROM contacts WHERE uid=?', [uid]) : null; if (!c) return '';
    return this.one('SELECT 1 AS x FROM kunden_products WHERE contact_id=? LIMIT 1', [c.id]) ? 'service' : 'neu';
  };
  /** 0.18: Offenes Potenzial einer Umsatz-Zeile = geplant, aber (noch) nicht policiert – je Produkt und „ohne Produkt“.
   *  { produkte: {Produkt: KE}, rest: KE ohne Produkt, summe } */
  function umsatzOffen(u) {
    const P = umsatzProdukte(u), produkte = {};
    const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
    for (const [p, v] of Object.entries(P.pot)) { const o = rund2(v - (P.pol[p] || 0)); if (o > 0) produkte[p] = o; }
    const restPot = Math.max(0, rund2((u.pot || 0) - sum(P.pot))), restPol = Math.max(0, rund2((u.policiert || 0) - sum(P.pol)));
    const rest = Math.max(0, rund2(restPot - restPol));
    return { produkte, rest, summe: rund2(sum(produkte) + rest) };
  }
  Core.umsatzOffen = umsatzOffen;
  Core.UMSATZ_ART = UMSATZ_ART;
  /** 0.18 (Wunsch Oleksii 27.12.): offenes Potenzial der Zeilen ids in den nächsten Monat übertragen.
   *  Die Zeile behält, was policiert ist; ihr offener Rest wandert in den Folgemonat (Dezember → Januar des nächsten Jahres) –
   *  dort zur Zeile desselben Kunden (gleiche Verknüpfung oder gleicher Name, gleiche Art), sonst als neue Zeile.
   *  0.21 (Wunsch Oleksii 29.12.2026): der Zielmonat ist je Zeile wählbar – ids: Zahl (= Folgemonat) oder { id, year, month }.
   *  Die Summe des Potenzials bleibt gleich; nichts wird doppelt gezählt. Gibt { zeilen, ke, ziele: [{ year, month, zeilen, ke }] }
   *  zurück (nach Monat), dazu year und month des letzten Zielmonats. */
  Core.prototype.addUmsatzUebertrag = function (ids) {
    let zeilen = 0, ke = 0;
    const ziele = [];
    this.db.exec('BEGIN');
    try {
      for (const e of ids || []) {
        const wahl = e && typeof e === 'object' ? e : { id: e }, id = wahl.id;
        const u = this.one('SELECT * FROM umsatz WHERE id=?', [id]); if (!u) continue;
        const off = umsatzOffen(u); if (!(off.summe > 0)) continue;
        const frei = Number.isInteger(wahl.year) && wahl.month >= 1 && wahl.month <= 12;
        const ty = frei ? wahl.year : u.month === 12 ? u.year + 1 : u.year, tm = frei ? wahl.month : u.month === 12 ? 1 : u.month + 1;
        if (ty === u.year && tm === u.month) continue; // steht schon dort
        let ziel = ziele.find(x => x.year === ty && x.month === tm);
        if (!ziel) ziele.push(ziel = { year: ty, month: tm, zeilen: 0, ke: 0 });
        // Quelle: geplante Produkte um den übertragenen Teil kürzen
        const P = umsatzProdukte(u), pot = Object.assign({}, P.pot);
        for (const [p, v] of Object.entries(off.produkte)) { const r = rund2(pot[p] - v); if (r > 0) pot[p] = r; else delete pot[p]; }
        const neuPot = Math.max(0, rund2((u.pot || 0) - off.summe));
        if (!(neuPot > 0) && !(u.policiert > 0)) this.run('DELETE FROM umsatz WHERE id=?', [id]); // nichts policiert: die Zeile wandert ganz
        else this.saveUmsatz({ id, pot: neuPot, produkte: { pol: P.pol, pot } });
        // Ziel: Zeile desselben Kunden im Zielmonat – sonst neu
        const name = String(u.kunde || '').trim();
        const z = (u.contact_uid ? this.one("SELECT * FROM umsatz WHERE year=? AND month=? AND contact_uid=? AND COALESCE(art,'')=? ORDER BY id LIMIT 1", [ty, tm, u.contact_uid, u.art || ''])
          : name ? this.one("SELECT * FROM umsatz WHERE year=? AND month=? AND COALESCE(contact_uid,'')='' AND lower(trim(kunde))=lower(?) AND COALESCE(art,'')=? ORDER BY id LIMIT 1", [ty, tm, name, u.art || '']) : null);
        if (z) {
          const Z = umsatzProdukte(z), zp = Object.assign({}, Z.pot);
          for (const [p, v] of Object.entries(off.produkte)) zp[p] = rund2((zp[p] || 0) + v);
          this.saveUmsatz({ id: z.id, pot: rund2((z.pot || 0) + off.summe), produkte: { pol: Z.pol, pot: zp } });
        } else {
          this.saveUmsatz({ year: ty, month: tm, kunde: u.kunde || '', contact_uid: u.contact_uid || '', art: u.art || '', policiert: 0, pot: off.summe, produkte: { pol: {}, pot: off.produkte } });
        }
        zeilen++; ke = rund2(ke + off.summe);
        ziel.zeilen++; ziel.ke = rund2(ziel.ke + off.summe);
      }
      this.db.exec('COMMIT');
    } catch (e) { this.db.exec('ROLLBACK'); throw e; }
    ziele.sort((a, b) => a.year - b.year || a.month - b.month);
    const letzter = ziele[ziele.length - 1];
    return Object.assign({ zeilen, ke, ziele }, letzter ? { year: letzter.year, month: letzter.month } : {});
  };
  /** 0.18 (Wunsch Oleksii 27.12.): Umsatz-Zeile ist mit einem Kontakt verknüpft → was policiert ist, steht auch im Kundenbestand:
   *  der Kontakt wird „Kunde“, die policierten Produkte werden angekreuzt. Es wird nur ergänzt, nie etwas entfernt.
   *  Gibt { name, produkte: [neu angekreuzt], kundeNeu } zurück – oder null, wenn nichts zu tun war. */
  Core.prototype.setKundeAusUmsatz = function (id) {
    const u = this.one('SELECT * FROM umsatz WHERE id=?', [id]);
    if (!u || !u.contact_uid || !(u.policiert > 0)) return null;
    const c = this.one('SELECT id, name, kunde FROM contacts WHERE uid=?', [u.contact_uid]); if (!c) return null;
    const hat = new Set(this.all('SELECT product FROM kunden_products WHERE contact_id=?', [c.id]).map(r => r.product));
    const neu = Object.keys(umsatzProdukte(u).pol).filter(p => PRODUCTS.includes(p) && !hat.has(p));
    const kundeNeu = !c.kunde;
    if (!neu.length && !kundeNeu) return null;
    if (kundeNeu) this.run("UPDATE contacts SET kunde=1, updated_at = datetime('now') WHERE id=?", [c.id]);
    for (const p of neu) this.setProduct(c.id, p, true);
    return { name: c.name, produkte: neu, kundeNeu };
  };

  // ---------- Wochenplan ----------
  Core.prototype.getWeek = function (year, week) {
    return this.all('SELECT day, slot, kind, text, comment, contact_uid, optionen, status FROM wochenplan WHERE year=? AND week=?', [year, week]);
  };
  /** cells: [{day, slot, kind, text, comment, contact_uid, optionen, status}] – ganz leer löscht die Zelle; contact_uid/optionen/status nur bei Terminen */
  Core.prototype.setSlots = function (year, week, cells) {
    // 0.19: Sperre für Termine, die mehr als 7 Tage zurückliegen (wie setUnits) – hier je gespeichertem Feld
    const vorhSlot = {};
    for (const x of this.all('SELECT day, slot, kind, text, comment, contact_uid, optionen, status FROM wochenplan WHERE year=? AND week=?', [year, week])) vorhSlot[`${x.day}-${x.slot}`] = wpZelle(x);
    for (const c of cells) {
      if (!(c.day >= 0 && c.day <= 6) || !wpGesperrt(wpDatum(year, week, c.day).iso)) continue;
      const alt = vorhSlot[`${c.day}-${c.slot}`] || null, neu = (!c.kind && !c.text && !c.comment) ? null : wpZelle(c);
      if (!wpSperreOk(alt, neu)) throw wpSperrFehler();
    }
    const vorher = this._terminMonate();
    for (const c of cells) {
      if (!c.kind && !c.text && !c.comment) this.run('DELETE FROM wochenplan WHERE year=? AND week=? AND day=? AND slot=?', [year, week, c.day, c.slot]);
      else this.run('INSERT INTO wochenplan (year, week, day, slot, kind, text, comment, contact_uid, optionen, status) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(year, week, day, slot) DO UPDATE SET kind=excluded.kind, text=excluded.text, comment=excluded.comment, contact_uid=excluded.contact_uid, optionen=excluded.optionen, status=excluded.status',
        [year, week, c.day, c.slot, c.kind || '', c.text || '', c.comment || '', c.kind === 'termine' ? (c.contact_uid || '') : '', c.kind === 'termine' ? wpOptionen(c.optionen) : '', c.kind === 'termine' ? wpStatus(c.status) : '']);
    }
    this._umsatzAusTerminen(vorher);
    return true;
  };
  Core.prototype.clearWeek = function (year, week) {
    // 0.19: Termine, die mehr als 7 Tage zurückliegen, bleiben stehen – die Woche lässt sich dann nicht leeren
    const tage = this.getWeekUnits(year, week);
    for (let d = 0; d < 7; d++) if (wpGesperrt(wpDatum(year, week, d).iso) && tage[d].some(z => z && z.kind === 'termine')) throw wpSperrFehler();
    const vorher = this._terminMonate();
    this.run('DELETE FROM wochenplan WHERE year=? AND week=?', [year, week]);
    this._umsatzAusTerminen(vorher);
    return true;
  };

  // ---------- Wochenplan in Viertelstunden (0.15) ----------
  // Ein Tag hat 46 Einheiten: 0 = „vor 09:00“, 1–44 = 09:00–19:45 je 15 Minuten, 45 = „nach 20:00“.
  // Gespeichert wird wie bisher je Feld (year, week, day, slot): eine ganze Stunde als slot 0–12 (wie bis 0.14),
  // eine einzelne Viertelstunde als slot 1000 + Minute des Tages (10:15 → 1615). Sind alle vier Viertel einer Stunde
  // gleich, wird wieder die ganze Stunde gespeichert. So bleiben alle alten Wochen unverändert gültig.
  const WP_U = 46, WP_Q = 1000;
  // 0.16: Art eines Termins (mehrere möglich), gespeichert als „bis,beratung“ in fester Reihenfolge
  const TERMIN_OPTIONEN = [
    { key: 'bis', label: 'BIS_G', ru: 'BIS_G' }, // 0.16.2: Anzeige „BIS_G“ (Wunsch Oleksii 21.12.), gespeichert weiter als 'bis'
    { key: 'analyse', label: 'Analyse', ru: 'Анализ' },
    { key: 'beratung', label: 'Beratung', ru: 'Консультация' },
    { key: 'service', label: 'Service', ru: 'Сервис' },
  ];
  function wpOptionen(v) {
    const set = new Set((Array.isArray(v) ? v : String(v || '').split(',')).map(x => String(x).trim().toLowerCase()));
    return TERMIN_OPTIONEN.filter(o => set.has(o.key)).map(o => o.key).join(',');
  }
  Core.TERMIN_OPTIONEN = TERMIN_OPTIONEN;
  Core.wpOptionen = wpOptionen;
  // 0.18: Ergebnis eines vergangenen Termins – 'ok' = stattgefunden, 'aus' = ausgefallen, '' = keine Angabe
  const wpStatus = v => (v === 'ok' || v === 'aus' ? v : '');
  Core.wpStatus = wpStatus;
  const wpStunde = u => (u <= 0 ? 0 : u >= 45 ? 12 : 1 + Math.floor((u - 1) / 4));
  /** Datum eines Wochenplan-Tages (ISO-Woche, day 0 = Montag): { y, m, d, iso: 'JJJJ-MM-TT' } */
  function wpDatum(year, week, day) {
    const jan4 = new Date(Date.UTC(year, 0, 4)), wt = jan4.getUTCDay() || 7;
    const x = new Date(jan4); x.setUTCDate(jan4.getUTCDate() - wt + 1 + (week - 1) * 7 + day);
    return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate(), iso: x.toISOString().slice(0, 10) };
  }
  Core.wpDatum = wpDatum;
  // ---------- 0.19 (Wunsch Oleksii 27.12.): Termine, die mehr als 7 Tage zurückliegen ----------
  // Solche Termine lassen sich nicht mehr anlegen, ändern, verschieben oder löschen – nur die Angabe
  // „stattgefunden / ausgefallen“ (status) darf sich noch ändern. Andere Blöcke (Sport, Büro …) sind nicht gesperrt,
  // dürfen einen gesperrten Termin aber nicht überschreiben. Die Synchronisation schreibt direkt und ist nicht betroffen.
  const WP_SPERRE_TAGE = 7;
  const isoLokal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  /** heutiger Tag (Ortszeit) als JJJJ-MM-TT; für Tests über Core.heuteFest einstellbar */
  Core.heuteFest = '';
  Core.heute = () => Core.heuteFest || isoLokal(new Date());
  /** frühester Tag, an dem Termine noch geändert werden dürfen (heute minus 7 Tage) */
  Core.wpGrenze = function (heute) {
    const [y, m, d] = String(heute || Core.heute()).split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d - WP_SPERRE_TAGE)).toISOString().slice(0, 10);
  };
  const wpGesperrt = (iso, heute) => iso < Core.wpGrenze(heute);
  Core.wpGesperrt = wpGesperrt;
  Core.WP_SPERRE_TAGE = WP_SPERRE_TAGE;
  const wpSperrFehler = () => Object.assign(new Error('wp_gesperrt'), { code: 'wp_gesperrt' });
  /** Änderung alt → neu an einem gesperrten Tag erlaubt? (kein Termin betroffen, oder nur sein status ändert sich) */
  const wpSperreOk = (alt, neu) => {
    const tA = !!alt && alt.kind === 'termine', tN = !!neu && neu.kind === 'termine';
    if (!tA && !tN) return true;
    return tA && tN && alt.text === neu.text && alt.comment === neu.comment && alt.contact_uid === neu.contact_uid && (alt.optionen || '') === (neu.optionen || '');
  };
  const wpViertelSlot = u => WP_Q + 540 + (u - 1) * 15;
  /** Einheiten, die ein gespeichertes Feld abdeckt */
  function wpSlotEinheiten(slot) {
    slot = +slot;
    if (slot === 0) return [0];
    if (slot === 12) return [45];
    if (slot >= 1 && slot <= 11) return [0, 1, 2, 3].map(q => 1 + (slot - 1) * 4 + q);
    const m = slot - WP_Q - 540;
    if (m >= 0 && m < 660 && m % 15 === 0) return [1 + m / 15];
    return [];
  }
  const wpZelle = r => ({ kind: r.kind || '', text: r.text || '', comment: r.comment || '', contact_uid: r.kind === 'termine' ? (r.contact_uid || '') : '', optionen: r.kind === 'termine' ? wpOptionen(r.optionen) : '', status: r.kind === 'termine' ? wpStatus(r.status) : '' });
  const wpGleich = (a, b) => (!a && !b) || (!!a && !!b && a.kind === b.kind && a.text === b.text && a.comment === b.comment && a.contact_uid === b.contact_uid && (a.optionen || '') === (b.optionen || '') && (a.status || '') === (b.status || ''));
  /** Zeit eines gespeicherten Feldes als Text (für Excel): „10:00“, „10:15–10:30“, „Vor 09:00“ … */
  Core.wpSlotZeit = function (slot) {
    const SL = ['Vor 09:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', 'Nach 20:00'];
    if (+slot < WP_Q) return SL[+slot] || String(slot);
    const m = +slot - WP_Q, hm = x => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
    return `${hm(m)}–${hm(m + 15)}`;
  };
  Core.WP_EINHEITEN = WP_U;
  /** Woche als 7 Tage × 46 Einheiten (null = leer). Viertel gehen vor ganzen Stunden (falls beides da ist). */
  Core.prototype.getWeekUnits = function (year, week) {
    const tage = Array.from({ length: 7 }, () => Array(WP_U).fill(null));
    const rows = this.all('SELECT day, slot, kind, text, comment, contact_uid, optionen, status FROM wochenplan WHERE year=? AND week=? ORDER BY slot', [year, week]);
    for (const r of rows) {
      if (!(r.day >= 0 && r.day <= 6)) continue;
      const z = wpZelle(r);
      for (const u of wpSlotEinheiten(r.slot)) tage[r.day][u] = z;
    }
    return tage;
  };
  /** Eine Stunde (r = 0–12) eines Tages aus den Einheiten speichern: ganz oder in Vierteln; Unverändertes bleibt unberührt. */
  Core.prototype._wpStunde = function (year, week, d, r, einheiten) {
    const vorh = {};
    for (const x of this.all('SELECT slot, kind, text, comment, contact_uid, optionen, status FROM wochenplan WHERE year=? AND week=? AND day=?', [year, week, d])) vorh[x.slot] = wpZelle(x);
    const soll = {}; // slot → Zelle
    if (r === 0 || r === 12) { const z = einheiten[r === 0 ? 0 : 45]; if (z) soll[r] = z; }
    else {
      const us = [0, 1, 2, 3].map(q => 1 + (r - 1) * 4 + q), q = us.map(u => einheiten[u] || null);
      if (q.every(z => wpGleich(z, q[0]))) { if (q[0]) soll[r] = q[0]; }
      else us.forEach((u, i) => { if (q[i]) soll[wpViertelSlot(u)] = q[i]; });
    }
    const slots = r === 0 || r === 12 ? [r] : [r, ...[0, 1, 2, 3].map(q => wpViertelSlot(1 + (r - 1) * 4 + q))];
    for (const s of slots) {
      const z = soll[s], v = vorh[s];
      if (!z) { if (v) this.run('DELETE FROM wochenplan WHERE year=? AND week=? AND day=? AND slot=?', [year, week, d, s]); continue; }
      if (v && wpGleich(v, z)) continue;
      this.run('INSERT INTO wochenplan (year, week, day, slot, kind, text, comment, contact_uid, optionen, status) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(year, week, day, slot) DO UPDATE SET kind=excluded.kind, text=excluded.text, comment=excluded.comment, contact_uid=excluded.contact_uid, optionen=excluded.optionen, status=excluded.status',
        [year, week, d, s, z.kind, z.text, z.comment, z.contact_uid, z.optionen || '', z.status || '']);
    }
  };
  /** Einheiten setzen: cells [{day, u, kind, text, comment, contact_uid, optionen, status}] – ganz leer = löschen */
  Core.prototype.setUnits = function (year, week, cells) {
    const tage = this.getWeekUnits(year, week), betroffen = new Set();
    const sperre = Array.from({ length: 7 }, (_, d) => wpGesperrt(wpDatum(year, week, d).iso));
    // erst prüfen, dann schreiben: bei einem gesperrten Termin wird gar nichts geändert
    for (const c of cells || []) {
      if (!(c.day >= 0 && c.day <= 6 && c.u >= 0 && c.u < WP_U) || !sperre[c.day]) continue;
      if (!wpSperreOk(tage[c.day][c.u], (!c.kind && !c.text && !c.comment) ? null : wpZelle(c))) throw wpSperrFehler();
    }
    const vorher = this._terminMonate();
    for (const c of cells || []) {
      if (!(c.day >= 0 && c.day <= 6 && c.u >= 0 && c.u < WP_U)) continue;
      tage[c.day][c.u] = (!c.kind && !c.text && !c.comment) ? null : wpZelle(c);
      betroffen.add(c.day * 100 + wpStunde(c.u));
    }
    for (const k of betroffen) this._wpStunde(year, week, Math.floor(k / 100), k % 100, tage[Math.floor(k / 100)]);
    this._umsatzAusTerminen(vorher);
    return true;
  };
  /** 0.19.1: mehrere Wochen in einem Schritt (Termin wandert in eine andere Woche): schritte = [[year, week, cells], …].
   *  Ganz oder gar nicht; die Umsatzplanung wird erst am Ende angeglichen – so erkennt sie den Monatswechsel als Umzug. */
  Core.prototype.setUnitsMehr = function (schritte) {
    const vorher = this._terminMonate(), pause = this._umsatzPause;
    this.run('SAVEPOINT wp_mehr');
    this._umsatzPause = true;
    try { for (const s of schritte || []) this.setUnits(s[0], s[1], s[2]); }
    catch (e) { this._umsatzPause = pause; this.run('ROLLBACK TO wp_mehr'); this.run('RELEASE wp_mehr'); throw e; }
    this._umsatzPause = pause;
    this._umsatzAusTerminen(vorher);
    this.run('RELEASE wp_mehr');
    return true;
  };
  /** 0.19.1: Probelauf – was würden diese Schritte in der Umsatzplanung verschieben? Es wird nichts gespeichert.
   *  Gibt die Wechsel zurück (siehe _umsatzWechsel), [] = kein Kunde wechselt den Monat. */
  Core.prototype.umsatzWechselPruefen = function (schritte) {
    const vorher = this._terminMonate(), pause = this._umsatzPause;
    let nachher = vorher;
    this.run('SAVEPOINT wp_probe');
    this._umsatzPause = true;
    try { for (const s of schritte || []) this.setUnits(s[0], s[1], s[2]); nachher = this._terminMonate(); }
    finally { this._umsatzPause = pause; this.run('ROLLBACK TO wp_probe'); this.run('RELEASE wp_probe'); }
    return this._umsatzWechsel(vorher, nachher).map(w => { const o = Object.assign({}, w); delete o.ids; return o; });
  };
  /** 0.20 (Wunsch Oleksii 28.12.): eine Woche in eine andere kopieren – alles außer Terminen mit Kunden.
   *  quelle, ziel: 7 × 46 Einheiten (getWeekUnits). Kopiert werden alle Einträge mit Text und Kommentar; ein Termin ohne Kunden
   *  kommt als freier „Termin“ mit (ohne Art – BIS_G, Analyse, Beratung, Service gehören zu einem Kunden – und ohne Ergebnis).
   *  Termine mit Kunden der Quelle bleiben weg; Termine mit Kunden, die in der Zielwoche schon stehen, bleiben, wie sie sind.
   *  Ergebnis: { tage (für setWeekReplace), ohne: nicht kopierte Termine, bleiben: Termine der Zielwoche, die stehen bleiben
   *  (je { day, von, bis, text, contact_uid, optionen }), kopiert: Zahl der kopierten Einheiten, ersetzt: Zahl der Einheiten
   *  der Zielwoche, die dabei verschwinden oder überschrieben werden } */
  Core.wpKopie = function (quelle, ziel) {
    const leer = z => !z || (!z.kind && !z.text && !z.comment);
    const mitKunde = z => !!z && z.kind === 'termine' && !!z.contact_uid;
    const bloecke = (tage, d, liste) => {
      let l = null;
      for (let u = 0; u < WP_U; u++) {
        const z = tage[d] && tage[d][u];
        if (!mitKunde(z)) { l = null; continue; }
        // „Vor 09:00“ (0) und „Nach 20:00“ (45) sind eigene Felder; sonst gehören gleiche Viertelstunden hintereinander zusammen
        if (l && u !== 45 && l.bis === u - 1 && l.von !== 0 && l.contact_uid === z.contact_uid && l.comment === (z.comment || '')) { l.bis = u; continue; }
        l = { day: d, von: u, bis: u, text: z.text || '', contact_uid: z.contact_uid, optionen: wpOptionen(z.optionen), comment: z.comment || '' };
        liste.push(l);
      }
    };
    const tage = [], ohne = [], bleiben = [];
    let kopiert = 0, ersetzt = 0;
    for (let d = 0; d < 7; d++) {
      bloecke(quelle || [], d, ohne); bloecke(ziel || [], d, bleiben);
      const tag = [];
      for (let u = 0; u < WP_U; u++) {
        const q = quelle && quelle[d] && quelle[d][u], zz = ziel && ziel[d] && ziel[d][u];
        if (mitKunde(zz)) { tag.push(wpZelle(zz)); continue; } // steht schon in der Zielwoche: bleibt
        const neu = leer(q) || mitKunde(q) ? null : wpZelle({ kind: q.kind, text: q.text, comment: q.comment });
        if (neu) kopiert++;
        if (!leer(zz) && !wpGleich(wpZelle(zz), neu)) ersetzt++;
        tag.push(neu);
      }
      tage.push(tag);
    }
    const kurz = l => l.map(x => ({ day: x.day, von: x.von, bis: x.bis, text: x.text, contact_uid: x.contact_uid, optionen: x.optionen }));
    return { tage, ohne: kurz(ohne), bleiben: kurz(bleiben), kopiert, ersetzt };
  };
  /** Ganze Woche ersetzen (Vorwoche kopieren, Beispielwoche): tage = 7 × 46 Einheiten */
  Core.prototype.setWeekReplace = function (year, week, tage) {
    const neu = Array.from({ length: 7 }, (_, d) => Array.from({ length: WP_U }, (_, u) => { const z = tage[d] && tage[d][u]; return z && (z.kind || z.text || z.comment) ? wpZelle(z) : null; }));
    // 0.19: gesperrte Termine (älter als 7 Tage) dürfen dabei weder verschwinden noch entstehen
    const alt = this.getWeekUnits(year, week);
    for (let d = 0; d < 7; d++) {
      if (!wpGesperrt(wpDatum(year, week, d).iso)) continue;
      for (let u = 0; u < WP_U; u++) if (!wpSperreOk(alt[d][u], neu[d][u])) throw wpSperrFehler();
    }
    const vorher = this._terminMonate();
    this.run('DELETE FROM wochenplan WHERE year=? AND week=?', [year, week]);
    for (let d = 0; d < 7; d++) for (let r = 0; r <= 12; r++) this._wpStunde(year, week, d, r, neu[d]);
    this._umsatzAusTerminen(vorher);
    return true;
  };
  // ---------- 0.19 (Wunsch Oleksii 27.12.): Termin mit Analyse / Beratung / Service → Zeile in der Umsatzplanung ----------
  // Sobald es für einen eigenen Kontakt in einem Monat den ersten solchen Termin gibt, bekommt der Kontakt in diesem Monat
  // eine Zeile in der Umsatzplanung (verknüpft; Art: hat er schon Produkte → Service, sonst Neu). Steht er dort schon,
  // passiert nichts. Fällt der letzte solche Termin des Monats weg (gelöscht, verschoben, Art abgewählt), verschwindet die
  // Zeile wieder – aber nur, wenn sie von selbst entstanden ist (quelle = 'termin') und noch nichts eingetragen wurde.
  const WP_UMSATZ_OPT = ['analyse', 'beratung', 'service'];
  Core.WP_UMSATZ_OPT = WP_UMSATZ_OPT;
  /** Kontakt und Monat mit mindestens einem solchen Termin: Set aus 'uid|JJJJ|M' */
  Core.prototype._terminMonate = function () {
    const out = new Set();
    out.menge = new Map(); // 0.19.1: 'uid|JJJJ|M' → Viertelstunden solcher Termine (daran ist ein Umzug in einen Monat zu erkennen, in dem der Kunde schon einen Termin hat)
    for (const r of this.all("SELECT year, week, day, slot, contact_uid, optionen FROM wochenplan WHERE kind = 'termine' AND contact_uid <> '' AND optionen <> ''")) {
      if (!(r.day >= 0 && r.day <= 6)) continue;
      const o = wpOptionen(r.optionen).split(',');
      if (!WP_UMSATZ_OPT.some(k => o.includes(k))) continue;
      const d = wpDatum(r.year, r.week, r.day), k = `${r.contact_uid}|${d.y}|${d.m}`;
      out.add(k);
      out.menge.set(k, (out.menge.get(k) || 0) + wpSlotEinheiten(r.slot).length);
    }
    return out;
  };
  /** 0.19.1 (Wunsch Oleksii 28.12.): Ein Termin wechselt den Monat → die Zeile des Kunden zieht mit um.
   *  Aus „vorher / nachher“ (je _terminMonate()) die Wechsel je Kontakt: ein Monat fällt weg, in einem anderen kommt
   *  Termin-Zeit dazu – auch wenn der Kunde dort schon einen Termin hat (mehrere: der Reihe nach gepaart).
   *  Nur wo der Kunde im alten Monat eine Zeile hat.
   *  [{ uid, name, vonYear, vonMonth, nachYear, nachMonth, zeilen, ids, policiert, pot, leer, zielDa }] */
  Core.prototype._umsatzWechsel = function (vorher, nachher) {
    const weg = {}, neu = {};
    const teil = (k, o) => { const [uid, y, m] = k.split('|'); (o[uid] = o[uid] || []).push({ y: +y, m: +m }); };
    const zahl = (s, k) => (s.menge ? s.menge.get(k) || 0 : s.has(k) ? 1 : 0);
    for (const k of vorher) if (!nachher.has(k)) teil(k, weg);
    for (const k of nachher) if (zahl(nachher, k) > zahl(vorher, k)) teil(k, neu);
    const ord = (a, b) => a.y - b.y || a.m - b.m, out = [];
    for (const uid of Object.keys(weg)) {
      if (!neu[uid]) continue;
      const c = this.one('SELECT name FROM contacts WHERE uid=?', [uid]); if (!c) continue; // nur eigene Kontakte
      const a = weg[uid].sort(ord), b = neu[uid].sort(ord);
      for (let i = 0; i < Math.min(a.length, b.length); i++) {
        const rows = this.all('SELECT id, policiert, pot, produkte FROM umsatz WHERE year=? AND month=? AND contact_uid=? ORDER BY id', [a[i].y, a[i].m, uid]);
        if (!rows.length) continue;
        const pol = rund2(rows.reduce((s, r) => s + (r.policiert || 0), 0)), pot = rund2(rows.reduce((s, r) => s + (r.pot || 0), 0));
        out.push({ uid, name: String(c.name || '').trim(), vonYear: a[i].y, vonMonth: a[i].m, nachYear: b[i].y, nachMonth: b[i].m, zeilen: rows.length, ids: rows.map(r => r.id),
          policiert: pol, pot, leer: !pol && !pot && rows.every(r => !r.produkte),
          zielDa: !!this.one('SELECT id FROM umsatz WHERE year=? AND month=? AND contact_uid=? LIMIT 1', [b[i].y, b[i].m, uid]) });
      }
    }
    return out;
  };
  /** Zeilen eines Wechsels in den neuen Monat setzen. Steht der Kunde dort schon (gleiche Art): eine leere Zeile dort weicht,
   *  sonst werden die Zahlen dazugerechnet – nichts geht verloren, nichts steht doppelt. */
  Core.prototype._umsatzUmziehen = function (w) {
    const leer = r => !(r.policiert > 0) && !(r.pot > 0) && !r.produkte;
    for (const id of w.ids) {
      const u = this.one('SELECT * FROM umsatz WHERE id=?', [id]); if (!u) continue;
      const z = this.one("SELECT * FROM umsatz WHERE year=? AND month=? AND contact_uid=? AND COALESCE(art,'')=? ORDER BY id LIMIT 1", [w.nachYear, w.nachMonth, w.uid, u.art || '']);
      if (z && !leer(z) && !leer(u)) {
        const U = umsatzProdukte(u), Z = umsatzProdukte(z), pol = Object.assign({}, Z.pol), pot = Object.assign({}, Z.pot);
        for (const [p, v] of Object.entries(U.pol)) pol[p] = rund2((pol[p] || 0) + v);
        for (const [p, v] of Object.entries(U.pot)) pot[p] = rund2((pot[p] || 0) + v);
        this.saveUmsatz({ id: z.id, policiert: rund2((z.policiert || 0) + (u.policiert || 0)), pot: rund2((z.pot || 0) + (u.pot || 0)), produkte: { pol, pot } });
        this.run('DELETE FROM umsatz WHERE id=?', [id]);
      } else if (z && leer(u)) this.run('DELETE FROM umsatz WHERE id=?', [id]); // dort steht er schon: die leere Zeile wird nicht gebraucht
      else {
        if (z) this.run('DELETE FROM umsatz WHERE id=?', [z.id]);
        this.saveUmsatz({ id, year: w.nachYear, month: w.nachMonth });
      }
    }
  };
  /** Nach einer Änderung im Wochenplan: Zeilen anlegen bzw. unberührte, selbst angelegte Zeilen wieder entfernen.
   *  vorher: _terminMonate() vor der Änderung. Was angelegt wurde, merkt sich der Kern für umsatzAutoNeu(). */
  Core.prototype._umsatzAusTerminen = function (vorher) {
    if (this._umsatzPause) return; // setUnitsMehr / Probelauf: erst am Ende
    const nachher = this._terminMonate();
    const merk = (uid, name, y, m) => { this._umsatzZiel = { uid, name, year: +y, month: +m }; };
    // 0.19.1: der Termin wechselt den Monat → die Zeile des Kunden zieht mit um (mit allem, was eingetragen ist)
    for (const w of this._umsatzWechsel(vorher, nachher)) {
      this._umsatzUmziehen(w);
      merk(w.uid, w.name, w.nachYear, w.nachMonth);
      (this._umsatzUmzug = this._umsatzUmzug || []).push({ name: w.name, vonYear: w.vonYear, vonMonth: w.vonMonth, year: w.nachYear, month: w.nachMonth, policiert: w.policiert, pot: w.pot });
    }
    for (const k of nachher) {
      if (vorher.has(k)) continue;
      const [uid, y, m] = k.split('|');
      const c = this.one('SELECT id, name FROM contacts WHERE uid=?', [uid]); if (!c) continue; // nur eigene Kontakte
      merk(uid, String(c.name || '').trim(), y, m);
      if (this.one('SELECT id FROM umsatz WHERE year=? AND month=? AND contact_uid=? LIMIT 1', [+y, +m, uid])) continue;
      // Zeile von vor 0.18 nur mit dem Namen (und der Name gehört zu genau diesem Kontakt): verknüpfen statt doppeln
      const name = String(c.name || '').trim();
      const gleich = name ? this.all('SELECT id FROM contacts WHERE lower(trim(name))=lower(?)', [name]) : [];
      const alt = gleich.length === 1 ? this.one("SELECT id, art FROM umsatz WHERE year=? AND month=? AND COALESCE(contact_uid,'')='' AND lower(trim(kunde))=lower(?) ORDER BY id LIMIT 1", [+y, +m, name]) : null;
      if (alt) { this.saveUmsatz(Object.assign({ id: alt.id, contact_uid: uid }, alt.art ? {} : { art: this.umsatzArtFuer(uid) })); continue; }
      this.saveUmsatz({ year: +y, month: +m, kunde: name, contact_uid: uid, art: this.umsatzArtFuer(uid), policiert: 0, pot: 0, produkte: '', quelle: 'termin' });
      (this._umsatzNeu = this._umsatzNeu || []).push({ name, year: +y, month: +m });
    }
    for (const k of vorher) {
      if (nachher.has(k)) continue;
      const [uid, y, m] = k.split('|');
      this.run("DELETE FROM umsatz WHERE year=? AND month=? AND contact_uid=? AND quelle='termin' AND COALESCE(policiert,0)=0 AND COALESCE(pot,0)=0 AND COALESCE(produkte,'')=''", [+y, +m, uid]);
    }
  };
  /** Zeilen, die seit dem letzten Aufruf von selbst in der Umsatzplanung angelegt wurden: [{name, year, month}] (für den Hinweis) */
  Core.prototype.umsatzAutoNeu = function () { const l = this._umsatzNeu || []; this._umsatzNeu = []; return l; };
  /** 0.19.1: dasselbe mit allem, was die Oberfläche braucht – { neu: [{name, year, month}], umzug: [{name, vonYear, vonMonth,
   *  year, month, policiert, pot}], ziel: {uid, name, year, month} | null }. ziel = wo der Kunde des letzten Termins jetzt steht. */
  Core.prototype.umsatzAutoStand = function () {
    const o = { neu: this.umsatzAutoNeu(), umzug: this._umsatzUmzug || [], ziel: this._umsatzZiel || null };
    this._umsatzUmzug = []; this._umsatzZiel = null;
    return o;
  };
  /** Alle Termine mit Kontakt (für „Termin planen“) als Einheiten: [{year, week, day, u, text, comment, contact_uid, optionen}] */
  Core.prototype.kontaktTermine = function () {
    const out = [], gesehen = new Set();
    const rows = this.all("SELECT year, week, day, slot, kind, text, comment, contact_uid, optionen, status FROM wochenplan WHERE contact_uid <> '' AND kind = 'termine' ORDER BY year, week, day, slot DESC");
    for (const r of rows) for (const u of wpSlotEinheiten(r.slot)) {
      const k = `${r.year}-${r.week}-${r.day}-${u}`; if (gesehen.has(k)) continue; gesehen.add(k);
      out.push({ year: r.year, week: r.week, day: r.day, u, kind: r.kind, text: r.text, comment: r.comment, contact_uid: r.contact_uid, optionen: wpOptionen(r.optionen), status: wpStatus(r.status) });
    }
    out.sort((a, b) => a.year - b.year || a.week - b.week || a.day - b.day || a.u - b.u);
    return out;
  };

  /** 0.22: Termine in einem Zeitraum zählen – wie im Wochenplan: gleiche Felder hintereinander sind EIN Termin, eine Viertelstunde
   *  geht vor der ganzen Stunde, „vor 09:00“ und „nach 20:00“ stehen für sich. rows: gespeicherte Felder {year, week, day, slot, kind, …} */
  Core.terminZahlen = function (rows, von, bis) {
    const tage = new Map(), r = { termine: 0, ok: 0, aus: 0 };
    for (const x of (rows || []).slice().sort((a, b) => a.slot - b.slot)) {
      if (!(x.day >= 0 && x.day <= 6)) continue;
      const tag = wpDatum(+x.year, +x.week, +x.day).iso; if (tag < von || tag > bis) continue;
      if (!tage.has(tag)) tage.set(tag, Array(WP_U).fill(null));
      const z = wpZelle(x); for (const u of wpSlotEinheiten(x.slot)) tage.get(tag)[u] = z;
    }
    for (const tag of tage.values()) tag.forEach((z, u) => {
      if (!z || z.kind !== 'termine' || (u > 1 && u < WP_U - 1 && wpGleich(tag[u - 1], z))) return;
      r.termine++; if (z.status === 'ok') r.ok++; else if (z.status === 'aus') r.aus++;
    });
    return r;
  };
  /** Termine im eigenen Wochenplan zwischen zwei Tagen: { termine, ok, aus } */
  Core.prototype.berichtTermine = function (von, bis) {
    const w = berichtWochen(von, bis); if (!w.length) return { termine: 0, ok: 0, aus: 0 };
    const nr = x => x.year * 100 + x.week;
    return Core.terminZahlen(this.all('SELECT * FROM wochenplan WHERE year * 100 + week BETWEEN ? AND ?', [nr(w[0]), nr(w[w.length - 1])]), von, bis);
  };

  // ---------- Einstellungen ----------
  Core.prototype.getSettings = function () {
    const o = { provisionsstufe: '9', auszahlung: '90', ffg_ziel: '20' };
    for (const r of this.all('SELECT key, value FROM settings')) o[r.key] = r.value;
    return o;
  };
  Core.prototype.saveSetting = function (key, value) {
    this.run('INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [key, String(value)]);
    return true;
  };
  Core.prototype.deleteSetting = function (key) { this.run('DELETE FROM settings WHERE key=?', [key]); return true; };

  // ---------- Werte je Monat (0.18, Wunsch Oleksii 27.12.): Provisionsstufe und Auszahlung ----------
  // Bis 0.17 gab es je einen Wert für alles – eine neue Stufe rechnete auch die vergangenen Monate um.
  // Jetzt: ein Eintrag „provisionsstufe:2026-12“ gilt ab diesem Monat, bis ein späterer Eintrag kommt.
  // Monate davor behalten den vorigen Eintrag bzw. den Grundwert („provisionsstufe“, wie bisher).
  // Ältere Programmversionen lesen weiter nur den Grundwert; die neuen Schlüssel stören sie nicht.
  const monatKey = (key, year, month) => `${key}:${year}-${String(month).padStart(2, '0')}`;
  Core.monatKey = monatKey;
  /** 0.19 (Wunsch Oleksii 27.12.): Ziele in KE je Monat. Das Jahresziel bleibt; Monate mit eigener Zahl zählen so,
   *  der Rest des Jahresziels verteilt sich gleichmäßig auf die übrigen Monate (bis 0.18: jeder ein Zwölftel).
   *  { jahr, eigen: [12], monate: [12], auto, anzahlEigen, summeEigen, ueber } – ueber > 0: die eigenen Monate liegen
   *  zusammen über dem Jahresziel. Ohne Jahresziel gelten nur die eigenen Monatsziele. */
  Core.umsatzZiele = function (settings, year) {
    const st = settings || {};
    const zahl = v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return n > 0 ? Math.round(n * 100) / 100 : 0; };
    const jahr = zahl(st['umsatz_ziel:' + year]);
    const eigen = Array.from({ length: 12 }, (_, i) => zahl(st[monatKey('umsatz_ziel', year, i + 1)]));
    const anzahlEigen = eigen.filter(v => v > 0).length, summeEigen = Math.round(eigen.reduce((a, b) => a + b, 0) * 100) / 100;
    const rest = jahr ? Math.max(0, Math.round((jahr - summeEigen) * 100) / 100) : 0;
    const auto = jahr && anzahlEigen < 12 ? Math.round(rest / (12 - anzahlEigen) * 100) / 100 : 0;
    return { jahr, eigen, monate: eigen.map(v => v || auto), auto, anzahlEigen, summeEigen, ueber: jahr && summeEigen > jahr ? Math.round((summeEigen - jahr) * 100) / 100 : 0 };
  };
  /** { wert, ab: 'JJJJ-MM' | '' (Grundwert), bis: 'JJJJ-MM' | '' (ab hier gilt ein anderer Eintrag) } */
  Core.wertFuerMonat = function (settings, key, year, month) {
    const ziel = year * 12 + (month - 1); let best = null, danach = null;
    for (const k of Object.keys(settings || {})) {
      const m = /^(.+):(\d{4})-(\d{2})$/.exec(k); if (!m || m[1] !== key) continue;
      const n = +m[2] * 12 + (+m[3] - 1);
      if (n <= ziel) { if (!best || n > best.n) best = { n, wert: settings[k], ab: `${m[2]}-${m[3]}` }; }
      else if (!danach || n < danach.n) danach = { n, bis: `${m[2]}-${m[3]}` };
    }
    return { wert: best ? best.wert : (settings || {})[key], ab: best ? best.ab : '', bis: danach ? danach.bis : '' };
  };
  const zahlGleich = (a, b) => { const x = parseFloat(String(a).replace(',', '.')), y = parseFloat(String(b).replace(',', '.')); return (isNaN(x) && isNaN(y)) ? String(a) === String(b) : x === y; };
  /** Wert ab einem Monat setzen. Ist er gleich dem, was ohnehin gilt, wird kein eigener Eintrag gebraucht. */
  Core.prototype.saveMonatswert = function (key, year, month, wert) {
    const eigen = monatKey(key, year, month), s = this.getSettings();
    delete s[eigen];
    wert = String(wert == null ? '' : wert).trim();
    if (zahlGleich(wert, Core.wertFuerMonat(s, key, year, month).wert)) this.deleteSetting(eigen);
    else this.saveSetting(eigen, wert);
    return true;
  };
  /** Wert für alle Monate: Grundwert setzen, alle Monats-Einträge dieses Wertes entfernen */
  Core.prototype.saveGrundwert = function (key, wert) {
    for (const r of this.all('SELECT key FROM settings WHERE key LIKE ?', [key + ':%'])) if (/^.+:\d{4}-\d{2}$/.test(r.key)) this.deleteSetting(r.key);
    this.saveSetting(key, String(wert == null ? '' : wert).trim());
    return true;
  };

  // ---------- Auswertung ----------
  /** zusatz (0.15, optional): { contacts: [...], kunden: [{products}] } – z. B. Kunden der eigenen VM, zählen mit */
  Core.prototype.stats = function (year, zusatz) {
    const c = this.all('SELECT * FROM contacts').concat((zusatz && zusatz.contacts) || []);
    const n = c.length;
    const cnt = f => c.filter(f).length;
    const funnel = [
      { label: 'Kontakte', value: n },
      { label: 'Kundenseminar', value: cnt(x => x.kundenseminar) },
      { label: 'BIS', value: cnt(x => x.bis) },
      { label: 'EFS', value: cnt(x => x.efs) },
      { label: 'Kunde', value: cnt(x => x.kunde) },
      { label: 'VM', value: cnt(x => x.vm) },
      { label: 'VIP', value: cnt(x => x.vip) },
    ];
    const quelle = { eigen: cnt(x => x.eigenkontakt), empf: cnt(x => (x.empf_von || '').trim()), ohne: cnt(x => !x.eigenkontakt && !(x.empf_von || '').trim()) };
    const refMap = {};
    for (const x of c) { const r = (x.empf_von || '').trim(); if (r) refMap[r] = (refMap[r] || 0) + 1; }
    const referrer = Object.entries(refMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
    const selektion = SELEKTION.map(s => ({ key: s.key, label: s.label, ru: s.ru, color: s.color, value: cnt(x => (x.selektion || '').includes(s.key)) }));
    const ohneSel = cnt(x => !x.selektion);

    const ums = this.all('SELECT month, SUM(policiert) AS pol, SUM(pot) AS pot, COUNT(*) AS n, SUM(CASE WHEN policiert > 0 THEN 1 ELSE 0 END) AS npol, SUM(CASE WHEN pot > 0 THEN 1 ELSE 0 END) AS npot FROM umsatz WHERE year=? GROUP BY month', [year]);
    const umsatz = Array.from({ length: 12 }, (_, i) => {
      const r = ums.find(u => u.month === i + 1) || {};
      return { month: i + 1, policiert: r.pol || 0, pot: r.pot || 0, npol: r.npol || 0, npot: r.npot || 0 };
    });
    // 0.18.1: „Termin“ und „FFG geführt“ zählen auch, wenn sie sich aus dem Wochenplan ergeben (siehe _ffgAusTerminen)
    const ffgRows = this.all('SELECT id, month, angerufen, termin, ffg_done FROM ffg_plan WHERE year=?', [year]);
    const ffgAuto = ffgRows.length ? this._ffgAusTerminen() : new Map();
    const ffg = Array.from({ length: 12 }, (_, i) => {
      const rs = ffgRows.filter(u => u.month === i + 1);
      return { month: i + 1, geplant: rs.length, angerufen: rs.filter(u => u.angerufen).length,
        termin: rs.filter(u => u.termin || ffgAuto.has(u.id)).length, done: rs.filter(u => u.ffg_done || (ffgAuto.get(u.id) || {}).done).length };
    });

    const kunden = this.listKunden().concat((zusatz && zusatz.kunden) || []);
    const coverage = PRODUCTS.map(p => ({ product: p, value: kunden.filter(k => k.products.includes(p)).length }));
    const gaeste = this.all('SELECT * FROM bis_gaeste');

    // Schwachstellen – einfache Regeln (Annahmen, mit dem Betreuer abstimmen)
    const hints = [];
    const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
    if (n && pct(quelle.empf, n) < 30) hints.push({ de: `Nur ${pct(quelle.empf, n)} % der Kontakte kommen aus Empfehlungen. Ziel: mehr Empfehlungen pro Gespräch abfragen.`, ru: `Только ${pct(quelle.empf, n)} % контактов пришли по рекомендации. Цель: на каждой встрече спрашивать рекомендации.` });
    if (n && ohneSel > n * 0.3) hints.push({ de: `${ohneSel} Kontakte haben noch keine Selektion. Mit dem Betreuer durchgehen und markieren.`, ru: `У ${ohneSel} контактов нет селекции. Пройти их вместе с Betreuer и отметить.` });
    const bis = funnel[2].value, efs = funnel[3].value;
    if (bis && pct(efs, bis) < 60) hints.push({ de: `Von ${bis} BIS-Teilnehmern waren nur ${efs} im EFS (${pct(efs, bis)} %). Nachverfolgung nach dem BIS verbessern.`, ru: `Из ${bis} участников BIS только ${efs} дошли до EFS (${pct(efs, bis)} %). Улучшить работу после BIS.` });
    const noPhone = cnt(x => !(x.telefon || '').trim());
    if (noPhone) hints.push({ de: `${noPhone} Kontakte ohne Telefonnummer.`, ru: `${noPhone} контактов без номера телефона.` });
    if (kunden.length) {
      const weak = coverage.filter(x => ['BU', 'Riester', 'BAV', 'Rechtsschutz', 'VSP'].includes(x.product)).sort((a, b) => a.value - b.value)[0];
      if (weak && pct(weak.value, kunden.length) < 40) hints.push({ de: `Nur ${weak.value} von ${kunden.length} Kunden haben ${weak.product}. Gute Liste für Service-Termine.`, ru: `Только у ${weak.value} из ${kunden.length} клиентов есть ${weak.product}. Хороший список для сервисных встреч.` });
    }
    const now = new Date();
    const curM = year === now.getFullYear() ? now.getMonth() + 1 : 12;
    const f = ffg[curM - 1];
    const ziel = parseInt(this.getSettings().ffg_ziel, 10) || 20;
    if (f.geplant < ziel) hints.push({ de: `Potenzial FFG ${monthName(curM)}: ${f.geplant} von ${ziel} Kontakten geplant.`, ru: `Потенциал FFG, ${MONTHS_RU[curM - 1]}: запланировано ${f.geplant} из ${ziel} контактов.` });

    return { total: n, funnel, quelle, referrer, selektion, ohneSel, umsatz, ffg, coverage, kundenCount: kunden.length, gaesteCount: gaeste.length, hints };
  };

  const MONTHS_RU = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  function monthName(m) { return ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][m - 1]; }
  Core.monthName = monthName;

  // ---------- Beispieldaten (frei erfunden) ----------
  Core.prototype.seed = function (year) {
    if (this.one('SELECT COUNT(*) AS n FROM contacts').n > 0) return false;
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pickr = a => a[Math.floor(rnd() * a.length)];
    const nach = ['Schneider', 'Fischer', 'Weber', 'Becker', 'Hoffmann', 'Koch', 'Richter', 'Wolf', 'Neumann', 'Braun', 'Zimmermann', 'Krüger', 'Hartmann', 'Lange', 'Werner', 'Krause', 'Lehmann', 'Köhler', 'Huber', 'Kaiser', 'Fuchs', 'Peters', 'Scholz', 'Möller', 'Jung', 'Hahn', 'Vogel', 'Keller', 'Roth', 'Frank', 'Berger', 'Winkler', 'Lorenz', 'Baumann', 'Albrecht', 'Ludwig', 'Simon', 'Böhm', 'Franke', 'Schuster', 'Kraus', 'Engel', 'Horn', 'Sommer', 'Brandt'];
    const vor = ['Anna', 'Lukas', 'Sophie', 'Leon', 'Marie', 'Jonas', 'Laura', 'Finn', 'Julia', 'Paul', 'Lena', 'Elias', 'Sarah', 'Noah', 'Lisa', 'Ben', 'Katharina', 'Tim', 'Nina', 'David', 'Olga', 'Dmitri', 'Irina', 'Alexander', 'Natalia', 'Sergej', 'Elena', 'Viktor'];
    const berufe = [['Ingenieur', 'Ingenieur'], ['Bürokauffrau', 'Teamleitung'], ['Krankenpfleger', 'Pflege'], ['Student BWL', 'Werkstudent'], ['Erzieherin', 'Erzieherin'], ['Elektriker', 'Selbstständig'], ['Lehrerin', 'Lehrerin'], ['Informatiker', 'Entwickler'], ['Einzelhandel', 'Filialleitung'], ['Ärztin', 'Assistenzärztin'], ['Mechatroniker', 'Hausmeister'], ['Azubi Bank', 'Azubi']];
    const bezuege = ['Bruder', 'Schwester', 'Cousin', 'Freund', 'Freundin', 'Arbeitskollege', 'Nachbar', 'Sportverein', 'Studienkollege', 'Bekannte', 'Kunde von Kollege'];
    const bem = ['Will Haus kaufen', 'Erstes Kind unterwegs', 'Sucht neuen Job', 'Hat schon Depot bei Bank', 'Interesse an Altersvorsorge', 'Unzufrieden mit KFZ-Versicherung', 'Heiratet im Sommer', 'Selbstständig seit 2025', 'Zieht nach München', 'Sehr kommunikativ, viele Kontakte', '', '', ''];
    const names = [];
    for (let i = 0; i < 48; i++) {
      let nm; do { nm = `${pickr(nach)}, ${pickr(vor)}`; } while (names.includes(nm));
      names.push(nm);
    }
    const referrers = names.slice(0, 6);
    const bisDetails = this.all('PRAGMA table_info(contacts)').some(c => c.name === 'bis_datum'); // seed läuft in Tests auch auf alten Schemas
    names.forEach((nm, i) => {
      const [beruf, tat] = pickr(berufe);
      const eigen = rnd() < 0.62;
      const empf = !eigen || rnd() < 0.1 ? pickr(referrers.filter(r => r !== nm)) : '';
      const sel = SELEKTION.slice(0, 4).filter(() => rnd() < 0.27).map(x => x.key).join('') + (i % 9 === 4 ? 'F' : '');
      const ks = rnd() < 0.35, bis = rnd() < 0.4, efs = bis && rnd() < 0.55, kunde = rnd() < 0.42, vip = kunde && rnd() < 0.2;
      const age = 19 + Math.floor(rnd() * 38);
      const kids = age > 29 && rnd() < 0.45 ? (rnd() < 0.5 ? `${2 + Math.floor(rnd() * 8)} J.` : `${1 + Math.floor(rnd() * 5)} / ${6 + Math.floor(rnd() * 8)} J.`) : '';
      const tel = rnd() < 0.9 ? `01${pickr(['51', '57', '60', '70', '72', '76'])} ${1000000 + Math.floor(rnd() * 8999999)}` : '';
      this.run(`INSERT INTO contacts (name, selektion, alter_, beruf, taetigkeit, bezug, eigenkontakt, empf_von, lp, kinder, telefon, kundenseminar, pot_bis, bis, efs, kunde, vip, vm, bemerkungen) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [nm, sel, age, beruf, tat, pickr(bezuege), eigen ? 1 : 0, empf, rnd() < 0.4 ? 1 : 0, kids, tel, ks ? 1 : 0, !bis && rnd() < 0.3 ? 1 : 0, bis ? 1 : 0, efs ? 1 : 0, kunde ? 1 : 0, vip ? 1 : 0, kunde && rnd() < 0.12 ? 1 : 0, pickr(bem)]);
      const id = this.lastId();
      if (kunde) {
        const m1 = 1 + Math.floor(rnd() * 10), m2 = Math.min(12, m1 + 3 + Math.floor(rnd() * 6));
        this.run('INSERT INTO kunden_info (contact_id, vm_name, letzter, naechster, grund, empf_kunden, empf_partner, empf_vip) VALUES (?,?,?,?,?,?,?,?)',
          [id, pickr(['A. Petrova', 'M. Schulz']), `${year}-${String(m1).padStart(2, '0')}-1${Math.floor(rnd() * 9)}`, `${m2 > 12 ? year + 1 : year}-${String(m2).padStart(2, '0')}-0${1 + Math.floor(rnd() * 8)}`, pickr(['Jahresgespräch', 'BU prüfen', 'Baufi-Angebot', 'Kind geboren', 'Gehaltserhöhung']), Math.floor(rnd() * 4), Math.floor(rnd() * 2), rnd() < 0.15 ? 1 : 0]);
        for (const p of PRODUCTS_DEMO) {
          const base = { Riester: 0.3, BAV: 0.35, BU: 0.3, GKV: 0.7, Konto: 0.6, Sparplan: 0.45, KFZ: 0.55, VSP: 0.5, Rechtsschutz: 0.35, Depot: 0.3, Bausparen: 0.25, Wohngebäude: 0.15 }[p] || 0.06;
          if (rnd() < base) this.run('INSERT INTO kunden_products (contact_id, product) VALUES (?,?)', [id, p]);
        }
      }
      if (bis) {
        const m = 1 + Math.floor(rnd() * 11);
        const datum = `${year}-${String(m).padStart(2, '0')}-${String(5 + Math.floor(rnd() * 20)).padStart(2, '0')}`;
        if (bisDetails) this.run('UPDATE contacts SET bis_datum=?, bis_ort=? WHERE id=?', [datum, ['online', 'marburg', 'bbz', 'online,marburg'][i % 4], id]);
        this.run('INSERT INTO bis_gaeste (contact_id, datum, bis, efs, berufsstart, gespraech_eltern, bereits_kunde, eigene_ffg, kunde_geworden, empfehlungen, vip_kunde) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
          [id, datum, 1, efs ? 1 : 0, rnd() < 0.3 ? 1 : 0, rnd() < 0.4 ? 1 : 0, kunde && rnd() < 0.5 ? 1 : 0, rnd() < 0.5 ? 1 : 0, kunde ? 1 : 0, Math.floor(rnd() * 5), vip ? 1 : 0]);
      }
    });
    // Umsatz Jan..aktueller Monat
    const cm = new Date().getFullYear() === year ? new Date().getMonth() + 1 : 12;
    const kundenNames = this.all('SELECT name FROM contacts WHERE kunde=1').map(r => r.name);
    for (let m = 1; m <= 12; m++) {
      const k = m <= cm ? 3 + Math.floor(rnd() * 6) : 2 + Math.floor(rnd() * 3);
      for (let i = 0; i < k; i++) {
        const pot = 20 + Math.floor(rnd() * 120);
        const pol = m <= cm ? (rnd() < 0.65 ? Math.round(pot * (0.5 + rnd() * 0.6)) : 0) : 0;
        this.run('INSERT INTO umsatz (year, month, kunde, policiert, pot) VALUES (?,?,?,?,?)', [year, m, pickr(kundenNames), pol, pot]);
      }
    }
    // Potenzial FFG für die letzten Monate
    const ids = this.all('SELECT id FROM contacts WHERE kunde=0').map(r => r.id);
    for (let m = Math.max(1, cm - 3); m <= cm; m++) {
      const k = m === cm ? 12 : 15 + Math.floor(rnd() * 6);
      const chosen = ids.slice().sort(() => rnd() - 0.5).slice(0, k);
      for (const id of chosen) {
        const a = m < cm ? rnd() < 0.85 : rnd() < 0.4, t = a && rnd() < 0.5, d = t && (m < cm ? rnd() < 0.8 : rnd() < 0.3);
        this.run('INSERT INTO ffg_plan (year, month, contact_id, angerufen, termin, ffg_done) VALUES (?,?,?,?,?,?)', [year, m, id, a ? 1 : 0, t ? 1 : 0, d ? 1 : 0]);
      }
    }
    // Wochenplan: aktuelle Woche wie die Beispielwoche (8 Blöcke seit 0.15), mit ein paar Kommentaren
    const d0 = new Date(); const x = new Date(Date.UTC(d0.getFullYear(), d0.getMonth(), d0.getDate()));
    x.setUTCDate(x.getUTCDate() + 4 - (x.getUTCDay() || 7));
    const wYear = x.getUTCFullYear(), wNo = Math.ceil(((x - Date.UTC(wYear, 0, 1)) / 86400000 + 1) / 7);
    const F = 'frei', S = 'sport', T = 'termine', B = 'buero', P = 'pause', O = 'orga', U = 'unternehmer', A = 'ausbildung';
    const plan = [
      [S, O, O, B, P, B, T, T, A, A, T, T, F],
      [F, B, B, U, P, A, U, U, T, T, [A, '18:30 VM Schulung'], [A, '19:30 VBA Schulung'], F],
      [S, F, A, A, P, B, B, T, T, T, T, T, F],
      [F, B, A, A, P, U, U, B, T, T, T, T, F],
      [S, F, A, A, P, B, A, A, T, T, U, F, F],
      [F, F, A, A, O, A, A, B, B, B, T, T, F],
      [F, S, S, F, F, F, F, F, F, F, O, F, F],
    ];
    const notes = { '0-6': 'Familie Weber – Baufi-Angebot besprechen', '2-8': 'Jahresgespräch Huber, Jonas', '3-1': '10 Anrufe aus Potenzial FFG', '4-8': 'Termin mit Empfehlung von Baumann, Ben' };
    plan.forEach((day, d) => day.forEach((v, s) => {
      const kind = Array.isArray(v) ? v[0] : v, text = Array.isArray(v) ? v[1] : '';
      this.run('INSERT INTO wochenplan (year, week, day, slot, kind, text, comment) VALUES (?,?,?,?,?,?,?)', [wYear, wNo, d, s, kind, text, notes[`${d}-${s}`] || '']);
    }));
    return true;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else root.Core = Core;
})(typeof self !== 'undefined' ? self : this);

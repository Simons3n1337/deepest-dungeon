// What is kept when somebody leaves and when the server stops. One file (SQLite), three tables:
// an account is a person; a login is one way to prove it (today only this browser's secret key, later a password or Steam, several per account); a character belongs to an account.
import { Database } from "bun:sqlite"; import { mkdirSync, rmSync } from "node:fs"; import { dirname } from "node:path";
const secret = key => new Bun.CryptoHasher("sha256").update(key).digest("hex");      // the file never holds a key that somebody could use
const read = s => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
export class Store {
  constructor(file = ":memory:") {
    if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true }); const db = this.db = new Database(file, { create: true, strict: true }); db.exec("pragma journal_mode = wal; pragma synchronous = normal; pragma foreign_keys = on");
    const { user_version: v } = db.query("pragma user_version").get(); if (v > 5) throw new Error(`${file} was made by a newer server (${v})`);
    if (v < 1) db.transaction(() => db.exec(`create table accounts (id integer primary key, made integer not null);
      create table logins (kind text not null, key text not null, account integer not null references accounts(id), made integer not null, primary key (kind, key));
      create table characters (id integer primary key, account integer not null references accounts(id), name text not null, plain text not null unique, sex text not null, weapon text not null, hp real not null, x real, y real, z real, h real, made integer not null, seen integer not null);
      create index characters_of on characters(account); pragma user_version = 1`))();
    if (v > 0 && v < 5 && file !== ":memory:") { const old = `${file}.before-${v + 1}`; rmSync(old, { force: true }); db.query("vacuum into $old").run({ old }); }      // a copy of the file as it was
    if (v < 2) db.transaction(() => db.exec("alter table characters add column growth text; pragma user_version = 2"))();      // level, things and skills in one piece, as growth.js gives them
    if (v < 3) db.transaction(() => db.exec("alter table characters add column hair integer not null default 1; alter table characters add column beard integer not null default 1; pragma user_version = 3"))();      // numbers of shared/hair.js
    if (v < 4) db.transaction(() => db.exec("alter table characters add column skin integer; alter table characters add column tint integer; alter table characters add column eyes integer; pragma user_version = 4"))();      // colours, nothing = as painted
    if (v < 5) db.transaction(() => db.exec("alter table characters add column face integer; alter table characters add column mark integer; pragma user_version = 5"))();      // shape of the face and marks on it, nothing = the first
    const q = s => db.query(s); this.q = { find: q("select c.* from logins l join characters c on c.account = l.account where l.kind = $kind and l.key = $key order by c.seen desc limit 1"), account: q("insert into accounts (made) values ($now) returning id"), login: q("insert into logins (kind, key, account, made) values ($kind, $key, $account, $now)"),
      character: q("insert into characters (account, name, plain, sex, weapon, hp, x, y, z, h, growth, hair, beard, skin, tint, eyes, face, mark, made, seen) values ($account, $name, $plain, $sex, $weapon, $hp, $x, $y, $z, $h, $growth, $hair, $beard, $skin, $tint, $eyes, $face, $mark, $now, $now) returning id"), save: q("update characters set name = $name, plain = $plain, sex = $sex, weapon = $weapon, hp = $hp, x = $x, y = $y, z = $z, h = $h, growth = $growth, hair = $hair, beard = $beard, skin = $skin, tint = $tint, eyes = $eyes, face = $face, mark = $mark, seen = $now where id = $id"), taken: q("select id from characters where plain = $plain"), count: q("select count(*) n from characters") };
    this.create = db.transaction((kind, key, c) => { const now = Date.now(), { id: account } = this.q.account.get({ now }); this.q.login.run({ kind, key: secret(key), account, now }); return this.q.character.get({ account, now, ...this.row(c) }).id; });
    this.saveAll = db.transaction(list => { for (const c of list) this.q.save.run({ id: c.id, now: Date.now(), ...this.row(c) }); });
  }
  row({ name, sex, weapon, hp, at, growth, hair = 1, beard = 1, skin = null, tint = null, eyes = null, face = null, mark = null }) { return { hair, beard, skin, tint, eyes, face, mark, growth: growth ? JSON.stringify(growth) : null, name, plain: name.toLowerCase(), sex, weapon, hp, x: at.x, y: at.y, z: at.z, h: at.h }; }
  find(kind, key) { const c = this.q.find.get({ kind, key: secret(key) }); return c && { id: c.id, name: c.name, sex: c.sex, hair: c.hair, beard: c.beard, skin: c.skin, tint: c.tint, eyes: c.eyes, face: c.face, mark: c.mark, weapon: c.weapon, hp: c.hp, growth: read(c.growth), at: { x: c.x, y: c.y, z: c.z, h: c.h } }; }
  taken(name, but) { const c = this.q.taken.get({ plain: name.toLowerCase() }); return !!c && c.id !== but; }
  get count() { return this.q.count.get().n; }
  close() { this.db.close(); }
}

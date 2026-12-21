"""Real SQLite test of additive upgrade and rolling interval SQL. PHP PDO itself is not exercised."""
import sqlite3,zipfile,sys,re
from pathlib import Path
old,new=sys.argv[1:3]
name='modules/website-analytics/website/private/app/analytics/'
with zipfile.ZipFile(old) as z: schema=z.read(name+'schema.sqlite.sql').decode()
with zipfile.ZipFile(new) as z: new_schema=z.read(name+'schema.sqlite.sql').decode(); store=z.read(name+'store.php').decode()
db=sqlite3.connect(':memory:');db.executescript(schema);db.execute('PRAGMA user_version=1');db.execute("INSERT INTO wset_analytics_daily VALUES ('site','2026-12-01','page_view','total','all',123)")
for stmt in new_schema.split(';'):
 if re.search(r'CREATE TABLE IF NOT EXISTS wset_analytics_minute(?:_start)? \(',stmt):db.execute(stmt)
assert db.execute('PRAGMA user_version').fetchone()[0]==1
assert db.execute('SELECT count FROM wset_analytics_daily').fetchone()[0]==123
upsert=re.search(r"\$this->run\('(INSERT INTO wset_analytics_minute\(site_id,minute_utc,scope,metric,dimension,dimension_value,count\).*?)',\[",store).group(1)
query=re.search(r"\$this->run\('(SELECT substr\(minute_utc,1,10\).*?LIMIT 80001)',\[",store).group(1)
for d,n in [('2026-12-06 09:59:00',9),('2026-12-06 10:00:00',2),('2026-12-06 10:00:00',3),('2026-12-07 09:59:00',7),('2026-12-07 10:00:00',11)]:db.execute(upsert,('site',d,'traffic','page_view','total','all',n))
db.execute(upsert,('different','2026-12-06 10:00:00','traffic','page_view','total','all',99));db.execute(upsert,('site','2026-12-06 10:00:00','smart_assistant','assistant_turn','total','all',5))
assert db.execute(query,('site','traffic','2026-12-06 10:00:00','2026-12-07 10:00:00')).fetchall()==[('2026-12-06','page_view','total','all',5),('2026-12-07','page_view','total','all',7)]
assert db.execute(query,('site','smart_assistant','2026-12-06 10:00:00','2026-12-07 10:00:00')).fetchone()[-1]==5
db.execute('DELETE FROM wset_analytics_minute WHERE site_id=? AND minute_utc < ?',('site','2026-12-07 10:00:00'));assert db.execute('SELECT count FROM wset_analytics_daily').fetchone()[0]==123
print('PASS: original SQLite schema, additive migration, old history unchanged, upsert, exact window boundaries, site/scope isolation, rolling prune leaves daily data unchanged.')

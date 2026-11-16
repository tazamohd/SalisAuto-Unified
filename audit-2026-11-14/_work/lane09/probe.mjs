import postgres from 'postgres'
const tries = [['salis','salis-local-dev'],['salis','salis']]  // docker-compose.yml default; CI default (triage doc)
for (const [u,p] of tries) {
  const sql = postgres(`postgresql://${u}:${p}@localhost:5432/postgres`, {max:1, connect_timeout:5, onnotice:()=>{}})
  try { const r = await sql`select current_user, version(), (select rolsuper from pg_roles where rolname=current_user) su, (select string_agg(datname,',') from pg_database) dbs`; console.log('OK', u, JSON.stringify(r[0])); await sql.end(); break }
  catch(e){ console.log('REJECTED', u, e.code||'', e.message); await sql.end({timeout:1}).catch(()=>{}) }
}

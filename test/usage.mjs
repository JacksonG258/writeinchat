// Read only. Pipe the test database's "wrangler d1 info ... --json" to this command.
// Optional second input: a JSON file of Worker request totals for the same 24h window.
import {readFileSync} from 'node:fs';
const db=JSON.parse(readFileSync(0,'utf8').replace(/^\uFEFF/,''));
if (!/^wic-infra-test-[a-f0-9]{8}$/.test(db.name)) throw Error('Expected isolated D1 test metrics');
const rows=[];
function metric(name,value,warning,critical) {
  if (!Number.isFinite(value) || value<0) throw Error('Invalid reading: '+name);
  const level=value>=critical?'critical':value>=warning?'warning':'ok';
  rows.push({name,value,warning,critical,level});
  if(level==='critical')process.exitCode=2;
  else if(level==='warning' && !process.exitCode)process.exitCode=1;
}
metric('D1 bytes',db.database_size,350000000,450000000);
metric('D1 rows read (24h)',db.rows_read_24h,3500000,4500000);
metric('D1 rows written (24h)',db.rows_written_24h,70000,90000);
if (process.argv[2]) metric('Worker requests (24h)',JSON.parse(readFileSync(process.argv[2],'utf8')).requests,70000,90000);
console.log(JSON.stringify({database:db.name,observedAt:new Date().toISOString(),rows}));

import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
test('stage monitor distinguishes normal, warning, critical and unavailable metrics',()=>{
  const run=overrides=>spawnSync(process.execPath,['test/usage.mjs'],{encoding:'utf8',input:JSON.stringify({
    name:'wic-infra-test-01234567',database_size:122880,rows_read_24h:10,rows_written_24h:3,...overrides
  })});
  assert.equal(run({}).status,0);
  const warning=run({rows_written_24h:70000});
  assert.equal(warning.status,1);
  assert.equal(JSON.parse(warning.stdout).rows[2].level,'warning');
  assert.equal(run({database_size:450000000}).status,2);
  assert.equal(run({rows_read_24h:4500000}).status,2);
  assert.match(run({rows_read_24h:null}).stderr,/Invalid reading/);
  assert.match(run({name:'another-db'}).stderr,/Expected isolated/);
});

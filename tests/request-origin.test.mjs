import {test} from "node:test";
import assert from "node:assert/strict";
import {validWriteOrigin} from "../lib/request-origin.ts";

const check = (origin, site, host="compute.internal", session=true) => {
  const headers = new Headers({host});
  if (origin !== undefined) headers.set("origin",origin);
  if (site !== undefined) headers.set("sec-fetch-site",site);
  return validWriteOrigin(headers, session);
};

test("Amplify accepts the DIKOR browser origin with the compute host",()=>{
  for(const origin of ["https://dikor.in","https://www.dikor.in"]){
    assert.ok(check(origin,"same-origin"));
    assert.ok(check(origin,undefined));
    assert.ok(check(origin,"same-origin","compute.internal",false));
  }
  assert.ok(check("https://preview.example","same-origin","preview.example"));
});
test("write checks remain strict for unrelated origins and cross-site requests",()=>{
  for(const origin of ["https://other.example","https://dikor.in.example","null","http://dikor.in",""]) {
    assert.equal(check(origin,"same-origin"),false);
  }
  assert.equal(check("https://dikor.in","cross-site"),false);
  assert.equal(check("https://dikor.in","same-site","www.dikor.in"),false);
  assert.equal(check(undefined,undefined),false);
  assert.equal(check(undefined,"same-origin"),true);
});

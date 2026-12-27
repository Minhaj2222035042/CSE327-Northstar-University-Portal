const assert = require("node:assert/strict");
const {test} = require("node:test");
const {transaction} = require("../../repositories/transaction");
const {register} = require("../../services/enrollment");
const {saveGrades} = require("../../services/grades");
const {correctRecord} = require("../../services/corrections");
const {createPayroll} = require("../../services/payments");
const directory = require("../../repositories/directory");

test("domain commands refuse unauthorized actors before a database write",async()=>{
  for(const operation of [register,saveGrades,correctRecord,createPayroll]){
    await assert.rejects(operation(null,{user:{role:"Student",id:"S"},params:{},body:{}}),{status:403});
  }
  await assert.rejects(saveGrades(null,{user:{role:"Faculty",id:"F"},params:{},body:{facultyId:"F2"}}),{status:403});
});

test("directory SQL selects identifiers from fixed roles and binds values",async()=>{
  const db={execute:async(sql,values)=>{
    assert.match(sql,/FROM faculty WHERE faculty_id = \?/);
    assert.deepEqual(values,["F"]);
    return [[{name:"Test"}]];
  }};
  assert.throws(()=>directory.lockProfile(db,["F"],"Other"),TypeError);
  assert.deepEqual(await directory.lockProfile(db,["F"],"Faculty"),[{name:"Test"}]);
});

test("transactions release connections after commit and roll back duplicate writes",async()=>{
  const events=[];
  const conn={query:async()=>{},beginTransaction:async()=>events.push("begin"),commit:async()=>events.push("commit"),
    rollback:async()=>events.push("rollback"),release:()=>events.push("release")};
  const pool={getConnection:async()=>conn};
  await transaction(async db=>assert.equal(db,conn),false,pool);
  await assert.rejects(transaction(async()=>{throw Object.assign(new Error(),{code:"ER_DUP_ENTRY"});},false,pool),{status:409});
  assert.deepEqual(events,["begin","commit","release","begin","rollback","release"]);
});

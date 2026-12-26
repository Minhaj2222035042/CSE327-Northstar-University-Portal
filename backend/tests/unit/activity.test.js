const {test}=require("node:test");
const assert=require("node:assert/strict");
const {audit,format,activities}=require("../../activity");

test("audit actor comes from session and secrets are excluded from writes and reads",async()=>{
  const db={execute:async(sql,params)=>{
    assert.equal(params[0],"Admin");
    assert.equal(params[1],"A1");
    assert.equal(params[7],"S1");
    assert.doesNotMatch(params[5],/sensitive/i);
  }};
  const change={action:"Student updated",type:"Student",id:"S1",actorId:"S1",role:"Student",
    note:"sensitive",newValue:{name:"Sample",password:"sensitive",token:"sensitive"}};
  await audit(db,{role:"Admin",id:"A1",name:"Admin"},change);
  const entry=format({targetType:"Student",timestamp:"2026-10-15 01:00:00",details:JSON.stringify(change)});
  assert.deepEqual(entry.newValue,{name:"Sample"});
  assert.doesNotMatch(JSON.stringify(entry),/sensitive/);
});

test("activity paging uses bound filters and deterministic sort",async()=>{
  const db={execute:async(sql,params)=>{
    assert.deepEqual(params,["Faculty","CSE","F001","2026-09-01","2026-09-30"]);
    assert.doesNotMatch(sql,/F001/);
    if(sql.startsWith("SELECT COUNT"))return [[{n:80}]];
    assert.match(sql,/activity_id ASC\s+LIMIT 25 OFFSET 25/);
    return [[]];
  }};
  const result=await activities(db,{role:"Faculty",department:"CSE",search:"F001",
    from:"2026-09-01",to:"2026-09-30",page:"2",limit:"25",sort:"oldest"});
  assert.equal(result.total,80);
  await assert.rejects(activities(db,{from:"2026-02-30"}),/valid date/);
});

// node tests/portal.cjs with project TypeScript. No service connections or real environment variables.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const test = require("node:test");
const vm = require("node:vm");
const env = { NOTIFY_EMAIL: "owner@example.test", NEXT_PUBLIC_CALCOM_LINK: "example" };
function load(file, mocks = {}) {
  const js = ts.transpileModule(fs.readFileSync("src/" + file + ".ts", "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  vm.runInNewContext(js, { exports, process: { env }, console, File, URL, Buffer,
    require: key => {
      if (key === "crypto") return require(key);
      assert.ok(Object.hasOwn(mocks, key), key);
      return mocks[key];
    } });
  return exports;
}
const subjects = load("lib/subjectmatch");
const scores = load("lib/scores");
const tutor = { id: "own", name: "Sample", subjects: ["Mathematics AA SL", "Chemistry HL"], rate_cents_per_hour: 5000 };
function route(name, results = [], admin = false, profile = tutor) {
  const log = [], mail = [];
  const result = () => { assert.ok(results.length, "unexpected db operation"); return results.shift(); };
  const query = new Proxy({}, { get(_, op) {
    if (op === "then") return resolve => resolve(result());
    return (...args) => { log.push([op, ...args]); return query; };
  }});
  const post = load("app/api/" + name + "/route", {
    "next/server": { NextResponse: Response },
    "@/lib/admin": { isAdmin: () => admin },
    "@/lib/tutorAuth": { currentTutor: async () => profile, portalOrigin: () => "https://portal.test" },
    "@/lib/supabase": { db: () => query },
    "@/lib/notify": { notice: async (...args) => mail.push(args), sendEmail: async o => { mail.push(o); return null; } },
    "@/lib/stripe": { siteUrl: () => "https://example.test", stripe: () => ({ checkout: { sessions: { create: async () => ({ id: "fake", url: "https://example.test" }) } } }) },
    "@/lib/subjectmatch": subjects, "@/lib/scores": scores, "@/lib/format": load("lib/format"),
    "@/lib/content": {}, "@/lib/emailTemplates": { alertEmail: () => "alert" },
  }).POST;
  return { log, mail, run: async fields => {
    const form = new FormData();
    for (const [key,value] of Object.entries(fields)) form.set(key, value);
    return (await post({ url: "https://example.test/", json: async () => fields, formData: async () => form })).status;
  }};
}
test("IB levels, legacy aliases and exact maths tracks", () => {
  const options = subjects.subjectOptions(["Mathematics","IB Biology","Sports, Exercise and Health Science"]);
  assert.equal(options.length, 8);
  for (const a of options) for (const b of options) {
    assert.equal(subjects.teachesSubject([a], b), a === b || a.replace(/ HL$/, " SL") === b);
  }
  assert.ok(subjects.teachesSubject(tutor.subjects, "IB Maths AA SL"));
  assert.ok(!subjects.teachesSubject(["Maths HL","Maths AA"], "IB Maths AA HL"));
  assert.ok(!subjects.teachesSubject(["IB English B HL"], "IB English A SL"));
  assert.equal(subjects.selections(["Biology SL HL"]), null);
});
test("decimal scores and bounds", () => {
  assert.equal(scores.scoreValue("44.75"), 44.75);
  assert.equal(scores.scoreValue(""), null);
  for (const n of ["23","45.1", "44.7", "44.759","1e1",false]) assert.equal(scores.scoreValue(n), undefined);
  assert.equal(scores.scoreValue("99.95",true),99.95);
  assert.equal(scores.scoreValue("99.96",true),undefined);
});
test("application persists both scores and sends two safe notices after both writes", async () => {
  const r = route("apply", [{count:0},{data:null},{data:{id:"new"}},{}]);
  const fields = { name:"Example", email:"user@example.test", bio:"a".repeat(42), wwccNumber:"WW12345", agree:true, subjects:["Biology SL"], ibScore:"44.75", atar:"99.95" };
  assert.equal(await r.run(fields),200);
  const data = r.log.find(x => x[0] === "insert")[1];
  assert.equal(data.ib_score,44.75);
  assert.equal(data.atar_equivalent,99.95);
  assert.equal(r.mail.length,2);
  assert.ok(!JSON.stringify(r.mail).includes(fields.wwccNumber));
  const fail = route("apply", [{count:0},{data:null},{data:{id:"new"}},{error:{}},{}]);
  assert.equal(await fail.run(fields),500);
  assert.equal(fail.mail.length,0);
});
test("checkout enforces levels and price before payment", async () => {
  for (const subject of ["IB Maths AA HL","IB Maths AI SL","Maths","", "IB Chemistry SL"]) {
    const r = route("checkout", [{data:tutor},{data:{id:"new"}},{}]);
    const ok = subject === "IB Chemistry SL";
    assert.equal(await r.run({subject, minutes:30, tutorId:"own", name:"A", email:"a@example.test", amount_cents:1}),ok ? 200 : 400);
    assert.equal(r.mail.length,ok ? 1 : 0);
    assert.equal(r.log.find(x => x[0] === "insert")?.[1].amount_cents,ok ? 2500 : undefined);
  }
});
test("Cal.com first and corrected submissions both alert owner", async () => {
  for (const data of [[],[{id:"dup"}]]) {
    const r = route("free-session", [{data},{}]);
    assert.equal(await r.run({name:"A",email:"a@example.test",phone:"0400000000",subjects:["IB Maths AI HL"]}),200);
    assert.equal(r.mail[0].to,env.NOTIFY_EMAIL);
  }
});
test("score and subject requests cannot update public tutor data or target anyone else", async () => {
  for (const action of ["scores","subjects"]) {
    const r = route("portal/profile",[{}]);
    assert.equal(await r.run({action,tutorId:"someone",ib:"44.25",atar:"99",subjects:"Biology HL"}),303);
    assert.equal(r.log[0][1],"tutor_changes");
    assert.equal(r.log[1][1].tutor_id,"own");
    assert.equal(r.mail.length,1);
  }
  const r = route("portal/profile",[{}]);
  assert.equal(await r.run({action:"save",ib_score:"45",subjects:"IB Maths AA HL"}),303);
  assert.ok(!("ib_score" in r.log[1][1]) && !("subjects" in r.log[1][1]));
  assert.equal(await route("portal/profile",[],false,null).run({}),401);
});
test("admin authentication, deletion confirmation and review by request ID", async () => {
  for (const action of ["approve","decline","verify","delete"]) assert.equal(await route("admin/wwcc").run({action}),401);
  assert.equal(await route("admin/wwcc",[],true).run({action:"delete",tutorId:"x"}),400);
  const r = route("admin/wwcc",[{data:true}],true);
  assert.equal(await r.run({action:"approve",requestId:"req",ib_score:"45"}),303);
  assert.equal(r.log[0][1],"review_tutor_change");
  assert.equal(r.log[0][2].request_id,"req");
  assert.ok(!("ib_score" in r.log[0][2]));
});
test("welcome only on successful transition", async () => {
  for (const first_verification of [true,false]) {
    const r = route("admin/wwcc",[{data:[{recipient:"a@example.test",first_verification}]}],true);
    assert.equal(await r.run({action:"verify", tutorId:"x",expiry:"2030-01-01",rate:"60"}),303);
    assert.equal(r.mail.length,Number(first_verification));
  }
});
test("completion requires an admin and an unconfirmed paid booking", async () => {
  const input = {id:"booking",action:"complete"};
  assert.equal(await route("admin/bookings").run(input),401);
  const r = route("admin/bookings",[{}],true);
  assert.equal(await r.run(input),303);
  assert.ok(r.log.some(([key,col,val]) => key==="eq" && col==="status" && val==="paid"));
  assert.ok(r.log.some(([key,col,val]) => key==="is" && col==="completed_at" && val===null));
});
test("only the signed-in admin can use the configured profile shortcut", async () => {
  let admin = false;
  env.ADMIN_TUTOR_ID = "configured";
  const auth = load("lib/tutorAuth",{
    "@/lib/admin": { isAdmin: () => admin },
    "next/headers": { cookies: () => ({get: () => undefined}) },
    "@/lib/supabase": { db: () => { throw Error("unexpected DB access"); } },
  });
  assert.equal(auth.currentTutorId(),null);
  admin = true;
  assert.equal(auth.currentTutorId(),"configured");
  delete env.ADMIN_TUTOR_ID;
  assert.equal(auth.currentTutorId(),null);
});
test("duplicate requests and stale approvals fail without extra alerts", async () => {
  const r = route("portal/profile",[{error:{code:"23505"}}]);
  assert.equal(await r.run({action:"scores",ib:"45",atar:""}),409);
  assert.equal(r.mail.length,0);
  assert.equal(await route("admin/wwcc",[{data:false}],true).run({action:"approve",requestId:"old"}),409);
});
test("confirmed tutor deletion touches only the selected profile in the handler", async () => {
  const r = route("admin/wwcc",[{data:{id:"x"}}],true);
  assert.equal(await r.run({action:"delete",tutorId:"x",confirm:"yes"}),303);
  assert.deepEqual(r.log.slice(0,3),[["from","tutors"],["delete"],["eq","id","x"]]);
});

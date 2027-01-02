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
  vm.runInNewContext(js, { exports, process: { env }, console, File, URL, URLSearchParams, Buffer, setTimeout: fn => fn(),
    require: key => {
      if (key === "crypto" && !mocks.crypto) return require(key);
      assert.ok(Object.hasOwn(mocks, key), key);
      return mocks[key];
    } });
  return exports;
}
const subjects = load("lib/subjectmatch");
const trial = load("lib/trial", { "@/lib/subjectmatch": subjects });
const templates = load("lib/emailTemplates", { "@/lib/notify": load("lib/notify") });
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
    "@/lib/unfinished": { sigOk: () => false, alertOwner: async row => { mail.push(row); return null; } },
    // Stub signature verification only in the webhook dispatch test. No signing key or real request.
    ...(name==="calcom/webhook" ? {crypto:{
      createHmac:()=>({update:()=>({digest:()=>"mock"})}), timingSafeEqual:()=>true,
    }} : {}),
    "@/lib/admin": { isAdmin: () => admin },
    "@/lib/tutorAuth": { currentTutor: async () => profile, portalOrigin: () => "https://portal.test" },
    "@/lib/supabase": { db: () => query },
    "@/lib/notify": { notice: async (...args) => mail.push(args), sendEmail: async o => { mail.push(o); return null; } },
    "@/lib/stripe": { siteUrl: () => "https://example.test", stripe: () => ({ checkout: { sessions: { create: async () => ({ id: "fake", url: "https://example.test" }) } } }) },
    "@/lib/subjectmatch": subjects, "@/lib/scores": scores, "@/lib/format": load("lib/format"),
    "@/lib/content": { getContent: async () => ({faq:[]}) }, "@/lib/emailTemplates": templates, "@/lib/trial": trial,
  }).POST;
  return { log, mail, run: async fields => {
    const form = new FormData();
    for (const [key,value] of Object.entries(fields)) form.set(key, value);
    return (await post({ url: "https://example.test/", json: async () => fields, formData: async () => form, text:async()=>JSON.stringify(fields), headers:{get:()=>"mock"} })).status;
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
    const r = route("free-session", [{data},{data:{id:data[0]?.id ?? "new"}}]);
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

const ambiguous = ["IB General Maths HL", "Maths2 HL", "Maths_AI SL", "AA HL", "AI SL",
  "Maths HL", "Maths AA/AI HL", "Maths AA AI SL", "Mathematics: AA", "Custom course HL"];
const aliases = [
  ["IB Maths AA HL", "IB Maths AA HL"],
  ["  mathematics  aa   sl ", "IB Maths AA SL"],
  ["Math AI HL", "IB Maths AI HL"],
  ["ib mathematics: applications and interpretation sl", "IB Maths AI SL"],
  ["IB Mathematics: Analysis & Approaches HL", "IB Maths AA HL"],
  ["Maths – AI SL", "IB Maths AI SL"],
  ["IB English A: Language and Literature HL", "IB English A: Language and Literature HL"],
  ["Sports, Exercise and Health Science SL", "IB SEHS SL"],
  ["Arabic B HL", "IB Arabic B HL"],
  ["Business Management SL", "IB Business Management SL"],
];
const enquiry = {name:"Example Student",email:"student@example.test",phone:"0400000000"};
const application = {...enquiry, bio:"a".repeat(45), wwccNumber:"WW12345", agree:true};
const profileId = "11111111-2222-4333-8444-555555555555";
const candidate = {...tutor, id:profileId, name:"Alex & Sam", visible:true, wwcc_status:"verified",
  subjects:["Mathematics AA HL", "Chemistry SL"]};

test("ambiguous and custom labels never qualify, even against themselves", () => {
  for (const label of ambiguous) {
    assert.equal(subjects.qualified(label), null, label);
    assert.equal(subjects.teachesSubject([label],label), false, label);
    assert.equal(subjects.bookable([label]).length,0,label);
    assert.ok(!subjects.subjectOptions([label]).includes(subjects.ibLabel(label)));
  }
});
test("alias normalisation preserves non-maths, level direction and maths tracks", () => {
  for (const [raw,canonical] of aliases) {
    assert.equal(subjects.qualified(raw),canonical);
    assert.ok(subjects.teachesSubject([raw],canonical));
    assert.ok(subjects.teachesSubject([raw],canonical.replace(/ HL$/, " SL")));
    if (canonical.endsWith(" SL")) assert.ok(!subjects.teachesSubject([raw],canonical.replace(/ SL$/, " HL")));
    if (canonical.includes("Maths")) assert.ok(!subjects.teachesSubject([raw],canonical.replace(/ AA | AI /, x => x===" AA " ? " AI " : " AA ")));
  }
});
test("application, profile, enquiry and checkout reject malformed maths even if stored", async () => {
  for (const label of ambiguous) {
    for (const [name,fields,results] of [
      ["apply",{...application,subjects:[label]},[]],
      ["portal/profile",{action:"subjects",subjects:label},[]],
      ["free-session",{...enquiry,subjects:[label]},[]],
      ["free-session",{...enquiry,subject:label},[]],
      ["checkout",{...enquiry,tutorId:"own",minutes:60,subject:label},[{data:{...tutor,subjects:[label]}}]],
    ]) {
      const r = route(name,results);
      assert.equal(await r.run(fields),400,name+" "+label);
      assert.equal(r.mail.length,0);
      assert.ok(!r.log.some(([op]) => op==="insert" || op==="update"));
    }
  }
});
test("application, enquiry and checkout persist canonical courses for accepted aliases", async () => {
  for (const [raw,canonical] of aliases) {
    const a = route("apply", [{count:0},{data:null},{data:{id:"new"}},{}]);
    assert.equal(await a.run({...application,subjects:[raw]}),200);
    assert.equal(a.log.find(([op]) => op==="insert")[1].subjects[0],canonical);
    const f = route("free-session", [{data:[]},{data:{id:"saved"}}]);
    assert.equal(await f.run({...enquiry,subjects:[raw]}),200);
    assert.equal(f.log.find(([op]) => op==="insert")[1].subject,canonical);
    const c = route("checkout", [{data:{...tutor,subjects:[canonical]}},{data:{id:"new"}},{}]);
    assert.equal(await c.run({...enquiry,tutorId:"own",minutes:30,subject:raw}),200);
    assert.equal(c.log.find(([op]) => op==="insert")[1].subject,canonical);
  }
});
test("trial link and POST preserve the verified preference on insert and correction", async () => {
  const url = new URL(trial.trialUrl(profileId,"IB Maths AA SL"),"https://example.test");
  assert.equal(url.pathname,"/book/free");
  const pref = trial.trialPreference(candidate,url.searchParams.get("tutorId"),url.searchParams.get("subject"));
  assert.equal(pref.subject,"IB Maths AA SL");
  for (const previous of [[],[{id:"saved"}]]) {
    const r = route("free-session",[{data:candidate},{data:previous},{data:{id:"saved"}}]);
    assert.equal(await r.run({...enquiry,tutorId:pref.id,subjects:[pref.subject],tutorName:"Forged"}),200);
    for (const [column,value] of [["id",profileId],["visible",true],["wwcc_status","verified"]]) {
      assert.ok(r.log.some(([op,key,v]) => op==="eq" && key===column && v===value));
    }
    const fields = r.log.find(([op]) => op===(previous.length?"update":"insert"))[1];
    assert.equal(fields.preferred_tutor_id,profileId);
    assert.equal(fields.preferred_tutor_name,candidate.name);
    assert.equal(fields.subject,"IB Maths AA SL");
    assert.equal(r.mail.length,1);
    assert.match(r.mail[0].html,/Alex &amp; Sam/);
    assert.match(r.mail[0].html,/subject to availability/);
    assert.match(r.mail[0].html,/IB Maths AA SL/);
    assert.doesNotMatch(r.mail[0].html,/Forged/);
  }
});
test("trial POST refuses stale, hidden, pending, mismatched and missing subject preferences", async () => {
  for (const [record,selected] of [
    [null,["Biology HL"]],[{...candidate,visible:false},["Chemistry SL"]],
    [{...candidate,wwcc_status:"pending"},["Chemistry SL"]],[{...candidate,id:"other"},["Chemistry SL"]],
    [candidate,["Maths AI SL"]],[candidate,["Chemistry HL"]],[candidate,[]],
    [candidate,["Chemistry SL","Maths AA SL"]],[candidate,["Maths_AI SL"]],
  ]) {
    const r = route("free-session",[{data:record}]);
    assert.ok([400,409].includes(await r.run({...enquiry,tutorId:profileId,subjects:selected})));
    assert.equal(r.mail.length,0);
    assert.ok(!r.log.some(([op,t])=>op==="from" && t==="free_requests"));
  }
  assert.equal(await route("free-session").run({...enquiry,tutorId:"invalid",subjects:["Biology HL"]}),400);
});
test("generic requests allow an undecided subject and clear an earlier preference on correction", async () => {
  for (const previous of [[],[{id:"saved"}]]) {
    const r = route("free-session",[{data:previous},{data:{id:"saved"}}]);
    assert.equal(await r.run(enquiry),200);
    const fields = r.log.find(([op]) => op==="update" || op==="insert")[1];
    assert.equal(fields.preferred_tutor_id,null);
    assert.equal(fields.preferred_tutor_name,null);
    assert.equal(fields.subject,null);
    assert.equal(r.mail.length,1);
  }
});
test("zero-row update, unconfirmed insert, mismatched ID and DB failures never send mail", async () => {
  const existing = {data:[{id:"original"}]};
  for (const [results,status] of [
    [[existing,{data:null,error:null}],409],[[existing,{data:[],error:null}],409],
    [[existing,{data:{id:"other"}}],409],[[existing,{error:{code:"write"}}],500],
    [[{data:[]},{data:null,error:null}],500],[[{data:[]},{error:{code:"23505"}}],409],
    [[{data:null,error:{code:"lookup"}}],503],
  ]) {
    const r = route("free-session",results);
    assert.equal(await r.run(enquiry),status);
    assert.equal(r.mail.length,0);
    if (status===503) assert.ok(!r.log.some(([op]) => op==="insert"));
    else assert.deepEqual(r.log.slice(-2),[["select","id"],["maybeSingle"]]);
  }
});
test("without calendar, the stored preference appears in the owner and family emails", async () => {
  const original = env.NEXT_PUBLIC_CALCOM_LINK;
  try {
    env.NEXT_PUBLIC_CALCOM_LINK = "";
    env.FROM_EMAIL = "sender@example.test";
    const r = route("free-session",[{data:candidate},{data:[]},{data:{id:"new"}}]);
    assert.equal(await r.run({...enquiry,tutorId:profileId,subject:"Mathematics AA SL"}),200);
    assert.deepEqual(r.mail.map(x=>x.to),[env.NOTIFY_EMAIL,enquiry.email]);
    for (const msg of r.mail) assert.match(msg.html,/Alex &amp; Sam \(subject to availability\)/);
  } finally {
    env.NEXT_PUBLIC_CALCOM_LINK = original;
    delete env.FROM_EMAIL;
  }
});

// Exercise real TSX handlers in memory. JSX produces plain objects, never a browser or network request.
function component(file, mocks = {}, globals = {}) {
  const code = ts.transpileModule(fs.readFileSync("src/app/" + file + ".tsx", "utf8"), {
    fileName: file + ".tsx",
    compilerOptions: {target:ts.ScriptTarget.ES2020, module:ts.ModuleKind.CommonJS, jsx:ts.JsxEmit.ReactJSX},
  }).outputText;
  const exports = {}, state = [];
  let index = 0;
  const jsx = (type,props) => ({type,props});
  const modules = {
    "react/jsx-runtime": {jsx,jsxs:jsx,Fragment:"fragment"},
    react: {useEffect() {}, useState(initial) {
      const i = index++;
      if (!(i in state)) state[i] = initial;
      return [state[i], value => { state[i] = typeof value === "function" ? value(state[i]) : value; }];
    }},
    "@/lib/trial": trial, "@/lib/subjectmatch": subjects, "@/lib/format": load("lib/format"),
    "@/components/FormKit": {Field:"field",Tiles:"tiles",Section:"section",Chips:"chips"},
    "next/link":"link", ...mocks,
  };
  vm.runInNewContext(code, {exports, process:{env}, URLSearchParams, FormData, setTimeout() {}, ...globals,
    require(key) { assert.ok(Object.hasOwn(modules,key), key); return modules[key]; }});
  return props => { index=0; return exports.default(props); };
}
function findElement(node, predicate) {
  if (!node || typeof node !== "object") return;
  if (node.props && predicate(node)) return node;
  for (const child of [node.props?.children].flat(Infinity)) {
    const hit = findElement(child,predicate);
    if (hit) return hit;
  }
}
test("actual profile form → free page → form POST → Cal.com notes and reminder", async () => {
  const window = {location:{},scrollTo() {}};
  const profile = component("tutors/[slug]/BookForm", {}, {window});
  const props = {tutorId:profileId, subjects:subjects.bookable(candidate.subjects), rateCentsPerHour:5000};
  const selected = "IB Maths AA SL";
  const field = findElement(profile(props), x=>x.type==="select");
  assert.ok(field.props.required);
  field.props.onChange({target:{value:selected}});
  await profile(props).props.onSubmit({preventDefault(){}});
  const url = new URL(window.location.href,"https://example.test");
  assert.equal(url.pathname,"/book/free");
  const db = {from(){return this;},select(){return this;},eq(){return this;},maybeSingle:async()=>({data:candidate})};
  const page = component("book/free/page",{"@/lib/supabase":{db:()=>db},
    "@/lib/content":{getContent:async()=>({subjects:[]})},"@/components/Backdrop":"backdrop","./FreeForm":"free"});
  const searchParams = Object.fromEntries(url.searchParams);
  const formProps = findElement(await page({searchParams}), x=>x.type==="free").props;
  assert.equal(formProps.preference.id,profileId);
  assert.equal(formProps.preference.subject,selected);
  assert.equal(findElement(await page({searchParams:{...searchParams,subject:"Maths AI SL"}}),x=>x.type==="free"),undefined);
  let sent;
  const free = component("book/free/FreeForm", {}, {window,fetch:async (path,options)=>{
    assert.equal(path,"/api/free-session");
    sent=JSON.parse(options.body);
    return Response.json({ok:true});
  }});
  const change = (id,value) => findElement(free(formProps), x=>x.props.id===id && x.type==="input")
    .props.onChange({target:{value}});
  const submit = () => free(formProps).props.onSubmit({preventDefault(){}});
  findElement(free(formProps),x=>x.props.name==="who").props.onChange("Student");
  change("first","Example"); change("last","Student"); change("email",enquiry.email); change("phone",enquiry.phone);
  await submit();
  findElement(free(formProps),x=>x.props.name==="year").props.onChange("Year 12");
  await submit();
  await submit();
  assert.equal(sent.tutorId,profileId);
  assert.deepEqual(sent.subjects,[selected]);
  const reminder = component("book/pick/PickTime");
  for (const tree of [free(formProps),reminder({...enquiry,calLink:"example",preferredTutor:candidate.name,subject:selected})]) {
    const notes = new URL(findElement(tree,x=>x.type==="iframe").props.src).searchParams.get("notes");
    assert.match(notes,/subject to availability/);
    assert.ok(notes.includes(candidate.name) && notes.includes(selected));
  }
});

test("no-time and unfinished alerts require a successful conditional update", async () => {
  const record = {...enquiry,id:"saved",preferred_tutor_name:candidate.name,subject:"IB Chemistry SL"};
  for (const name of ["free-session/no-time","free-session/unfinished"]) {
    for (const data of [null,record]) {
      const reads = name.endsWith("unfinished")?2:1;
      const r = route(name,[...Array(reads).fill({data:[record]}),{data}]);
      assert.equal(await r.run(enquiry),data?200:409);
      assert.equal(r.mail.length,data?1:0);
      assert.ok(r.log.some(([op,col])=>op==="is" && col==="booked_start"));
      if (data && name.endsWith("no-time")) assert.match(r.mail[0].html,/Alex &amp; Sam/);
      if (data && name.endsWith("unfinished")) assert.equal(r.mail[0].preferred_tutor_name,candidate.name);
    }
  }
});
test("calendar notifications use saved preference and stop on unconfirmed edits and inserts", async () => {
  const record = {...enquiry,id:"saved",preferred_tutor_name:candidate.name,subject:"IB Chemistry SL"};
  const event = {triggerEvent:"BOOKING_CREATED",payload:{startTime:"2030-02-01T00:00:00Z",attendees:[enquiry]}};
  env.CALCOM_WEBHOOK_SECRET = "mock";
  try {
    for (const previous of [[],[record]]) {
      for (const data of [null,record]) {
        const r = route("calcom/webhook",[{data:previous},{data}]);
        assert.equal(await r.run(event),data?200:409);
        assert.equal(r.mail.length,data?1:0);
        if (data) {
          assert.match(r.mail[0].html,/Alex &amp; Sam/);
          assert.match(r.mail[0].html,/IB Chemistry SL/);
        }
      }
    }
  } finally { delete env.CALCOM_WEBHOOK_SECRET; }
});

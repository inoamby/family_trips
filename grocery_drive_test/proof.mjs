const $=id=>document.getElementById(id);
const DRIVE='https://www.googleapis.com/drive/v3';
const UPLOAD='https://www.googleapis.com/upload/drive/v3';
const SCOPE='https://www.googleapis.com/auth/drive.file';
const TAG='grocery-drive-proof-v1';
const validateId=s=>/^[A-Za-z0-9_-]{10,200}$/.test(s);
const linkedId=new URLSearchParams(location.hash.slice(1)).get('file');
const inviteId=validateId(linkedId||'')?linkedId:null;
const sample=Object.freeze(['לחם לדוגמה','חלב לדוגמה']);
let config, token, expires=0, principal=null, current=null, allowed=false, connectSdkReady=false, picking=false, pickerEpoch=0, offerPicker=false, authEpoch=0, probing=false, probeTried=false;
const scripts=new Map();
function load(src){if(!scripts.has(src))scripts.set(src,new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s);}));return scripts.get(src);}
function msg(text,bad=false){const e=$('status');e.textContent=text;e.dataset.error=String(bad);}
function resetView(){current=null;allowed=false;$('preview').hidden=true;$('owner').hidden=true;$('invite').hidden=true;$('invite-link').value='';$('write').disabled=true;}
function gate(){const good=Boolean(token&&principal&&Date.now()<expires);for(const x of ['create','read','forget'])$(x).disabled=!good;$('connect').hidden=probing;$('connect').disabled=!(config&&connectSdkReady&&!probing);$('pick').hidden=!(inviteId&&offerPicker);$('pick').disabled=!(good&&inviteId&&offerPicker&&config?.projectNumber&&!picking);}
function readConfig(raw){const {clientId,projectNumber}=raw||{};if(!/^\d+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId||''))return null;if(projectNumber!==undefined&&(!/^\d{5,20}$/.test(projectNumber)||!clientId.startsWith(projectNumber+'-')))return null;return {clientId,projectNumber};}
function remember(raw,fromMaintainer=false){const valid=readConfig(raw);if(!valid){msg('יש להזין מזהה OAuth לדפדפן תקין.',true);return;}config=valid;pickerEpoch++;picking=false;offerPicker=false;token=null;principal=null;resetView();gate();$('account').textContent='עדיין לא מחובר';$('settings').open=false;$('settings').hidden=fromMaintainer;$('origin').hidden=fromMaintainer;msg('טוענים את חלון האישור של Google.');load('https://accounts.google.com/gsi/client').then(()=>{connectSdkReady=true;gate();if(!tryOneProbe())msg('בחרו חשבון בדיקה ואשרו גישה לקובץ בלבד.');}).catch(()=>msg('טעינת החיבור של Google נכשלה. בדקו את החיבור והגבלות הדפדפן.',true));}
async function request(url, options={}){if(!token||Date.now()>=expires)throw new Error('פג תוקף החיבור. אשרו שוב גישה עם Google.');const r=await fetch(url,{...options,headers:{...options.headers,Authorization:`Bearer ${token}`},cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});if(!r.ok){let kind='';try{kind=(await r.json()).error.errors?.[0]?.reason||'';}catch{}throw Object.assign(new Error(`Google Drive: HTTP ${r.status}${/^[A-Za-z0-9_]+$/.test(kind)?` (${kind})`:''}`),{status:r.status,kind});}return r.status===204?null:r.json();}
function fileId(){const id=$('file').value.trim();if(!validateId(id))throw new Error('הזינו את מזהה קובץ הניסוי שקיבלתם.');return id;}
function pure(data){if(data?.schema!==TAG||!Array.isArray(data.items)||JSON.stringify(data.items)!==JSON.stringify(sample)||!Array.isArray(data.markers)||data.markers.length>100||data.markers.some(x=>typeof x!=='string'||!/^sample-[0-9a-f]{8}$/.test(x)))throw new Error('הקובץ הזה אינו קובץ הדוגמה שהגרסה הזו מכירה. לא בוצע שינוי.');return data;}
async function inspect(id){const q=new URLSearchParams({fields:'id,mimeType,appProperties,ownedByMe,capabilities(canEdit,canShare),version'});const meta=await request(`${DRIVE}/files/${id}?${q}`);if(meta.id!==id||meta.mimeType!=='application/json'||meta.appProperties?.groceryProof!==TAG)throw new Error('זה לא קובץ שנוצר בגרסת הניסוי. לא נקראו הפריטים ולא בוצע שינוי.');return {meta,data:pure(await request(`${DRIVE}/files/${id}?alt=media`))};}
function render(id,result,route){current=id;allowed=true;$('file').value=id;$('preview').hidden=false;$('owner').hidden=!(result.meta.ownedByMe&&result.meta.capabilities?.canShare);$('invite').hidden=true;$('write').disabled=!result.meta.capabilities?.canEdit;$('items').replaceChildren(...result.data.items.map(s=>{const li=document.createElement('li');li.textContent=s;return li;}));$('markers').textContent=`סימוני בדיקה: ${result.data.markers.length}`;$('path-message').textContent=`${route} · ${result.meta.capabilities?.canEdit?'ניתן לערוך':'צפייה בלבד'}`;msg('קובץ הדוגמה נטען.');}
async function open(route){resetView();const id=fileId();try{render(id,await inspect(id),route);}catch(e){if(e.status===404||e.kind==='appNotAuthorizedToFile'||e.status===403){msg(`${e.message}. פתיחה ישירה לא הצליחה. אם קיבלתם קישור לקובץ דוגמה, פתחו אותו ובחרו את הקובץ מתוך Google Drive.`,true);return;}throw e;}}
function run(p){Promise.resolve().then(p).catch(e=>msg(e.message||'הבדיקה נכשלה.',true));}
$('config').onsubmit=e=>{e.preventDefault();remember({clientId:$('client').value.trim()});};
// Same-history-entry continuity check; no email or auth token is stored here.
const historyKey='groceryProofAccountCheckV1';
function replaceCheck(value){try{const next={...history.state};if(value)next[historyKey]=value;else delete next[historyKey];history.replaceState(next,'');}catch{}}
function savedCheck(){const v=history.state?.[historyKey];return inviteId&&v?.file===inviteId&&/^[0-9a-f-]{36}$/.test(v.salt||'')&&/^[0-9a-f]{64}$/.test(v.digest||'')?v:null;}
async function fingerprint(salt,email){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode([salt,inviteId,email.toLowerCase()].join('\n')));return [...new Uint8Array(bytes)].map(i=>i.toString(16).padStart(2,'0')).join('');}
function tryOneProbe(){
 const prior=savedCheck();
 if(probeTried||!prior||performance.getEntriesByType('navigation')[0]?.type!=='reload')return false;
 probeTried=true;beginAuth(prior);return true;
}
function beginAuth(prior=null){
 if(!config||!window.google?.accounts?.oauth2||probing)return;
 const silent=!!prior, serial=++authEpoch;
 let settled=false, received=false, timer;
 const live=()=>serial===authEpoch&&!settled;
 function complete(){settled=true;clearTimeout(timer);probing=false;gate();}
 function fail(text){if(!live())return;token=null;expires=0;principal=null;resetView();complete();msg(text||(silent?'החיבור לא חודש אוטומטית. התחברו עם Google כדי לפתוח את קובץ הדוגמה.':'חלון האישור של Google לא הושלם.'),!silent);}
 pickerEpoch++;picking=false;offerPicker=false;token=null;expires=0;principal=null;resetView();
 probing=silent;gate();$('account').textContent='עדיין לא מחובר';
 if(silent){msg('בודקים אם אפשר להתחבר מחדש בלי ללחוץ.');timer=setTimeout(()=>fail(),4500);}
 try{
  const client=google.accounts.oauth2.initTokenClient({client_id:config.clientId,scope:SCOPE,include_granted_scopes:false,error_callback:()=>fail(),callback:r=>{
   if(!live()||received)return;received=true;
   Promise.resolve().then(async()=>{
    if(r.error||!r.access_token||!(r.scope||'').split(/\s+/).includes(SCOPE)||(r.scope||'').split(/\s+/).some(s=>s&&s!==SCOPE)){fail();return;}
    token=r.access_token;expires=Date.now()+(Number(r.expires_in)||300)*1000-10000;
    const account=await request(`${DRIVE}/about?fields=user(emailAddress)`);if(!live())return;
    const email=account.user?.emailAddress;if(typeof email!=='string'||!email){fail();return;}
    if(silent){
     const digest=await fingerprint(prior.salt,email);if(!live())return;
     if(digest!==prior.digest){fail('לא זוהה אותו חשבון בדיקה. התחברו ובחרו את החשבון הנכון.');return;}
    }else if(inviteId){
     try{const salt=crypto.randomUUID(),digest=await fingerprint(salt,email);if(!live())return;replaceCheck({file:inviteId,salt,digest});}catch{}
    }
    principal=email;$('account').textContent=`מחובר: ${principal}`;complete();
    if(inviteId)await trySavedInvite(silent);else msg('החשבון מחובר. אפשר ליצור או לפתוח קובץ דוגמה.');
   }).catch(()=>fail());
  }});
  client.requestAccessToken({prompt:silent?'none':'select_account'});
 }catch{fail();}
}
$('connect').onclick=()=>beginAuth();
$('forget').onclick=()=>{authEpoch++;pickerEpoch++;picking=false;probing=false;offerPicker=false;replaceCheck(null);token=null;expires=0;principal=null;resetView();gate();$('account').textContent='החיבור נוקה מהכרטיסייה';msg('האסימון לא נשמר. ביטול ההרשאה של האפליקציה, אם רוצים, נעשה בחשבון Google.');};
$('create').onclick=()=>run(async()=>{if(!principal)return;const b=`test_${crypto.randomUUID()}`;const meta={name:'Grocery Drive Proof - sample only.json',mimeType:'application/json',appProperties:{groceryProof:TAG},writersCanShare:false};const data={schema:TAG,items:sample,markers:[]};const body=`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(data)}\r\n--${b}--`;const f=await request(`${UPLOAD}/files?uploadType=multipart&ignoreDefaultVisibility=true&fields=id`,{method:'POST',headers:{'Content-Type':`multipart/related; boundary=${b}`},body});if(!validateId(f.id))throw new Error('Google לא החזירה מזהה תקין.');$('file').value=f.id;await open('נוצר ונפתח בקובץ דוגמה');});
$('file').oninput=()=>{resetView();};
$('open').onsubmit=e=>{e.preventDefault();run(()=>open('נפתח ישירות לפי מזהה'));};
$('write').onclick=()=>run(async()=>{const id=current;if(!allowed||id!==fileId())return;const check=await inspect(id);if(!check.meta.capabilities?.canEdit)throw new Error('לחשבון הזה יש צפייה בלבד.');if(check.data.markers.length>=100)throw new Error('הגעתם למגבלת סמני הדוגמה.');const m=`sample-${crypto.randomUUID().slice(0,8)}`;await request(`${UPLOAD}/files/${id}?uploadType=media&fields=id`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({...check.data,markers:[...check.data.markers,m]})});const saved=await inspect(id);if(!saved.data.markers.includes(m))throw new Error('הסימון לא נשמר. ייתכן שהקובץ השתנה במקביל.');render(id,saved,'סימון דוגמה אושר מחדש מ-Drive');});
$('share').onsubmit=e=>{e.preventDefault();run(async()=>{const id=current;if(!allowed||id!==fileId())return;const check=await inspect(id);if(!check.meta.ownedByMe||!check.meta.capabilities?.canShare)throw new Error('רק בעל קובץ הניסוי יכול לשתף מכאן.');const email=$('guest').value.trim(),role=$('role').value;if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.toLowerCase()===principal.toLowerCase()||!['writer','reader'].includes(role))throw new Error('בחרו חשבון בדיקה אחר והרשאה תקינה.');await request(`${DRIVE}/files/${id}/permissions?sendNotificationEmail=false&fields=id,role`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'user',role,emailAddress:email})});const u=new URL('./',location.href);u.hash=new URLSearchParams({file:id});$('invite-link').value=u.href;$('invite').hidden=false;msg('קובץ הניסוי שותף עם הכתובת שבחרתם. לא נשלח מייל.');});};
$('copy').onclick=()=>run(async()=>{await navigator.clipboard.writeText($('invite-link').value);msg('קישור הניסוי הועתק.');});
if(inviteId){$('file-help').textContent='אחרי ההתחברות ננסה לפתוח את קובץ הדוגמה. אם Google לא תאפשר את הפתיחה, ייתכן שתצטרכו לבחור אותו שוב.';$('file').value=inviteId;$('file').readOnly=true;$('read').hidden=true;$('create').hidden=true;}

async function trySavedInvite(silent=false){
 const serial=pickerEpoch, accessToken=token;
 const live=()=>serial===pickerEpoch&&accessToken===token;
 msg('מנסים לפתוח את קובץ הדוגמה בלי לבחור אותו שוב.');
 try{
  const existing=await inspect(inviteId);
  if(live()){render(inviteId,existing,'נפתח אחרי ההתחברות, בלי בחירה מחדש');msg(silent?'החיבור חודש וקובץ הדוגמה נפתח בלי לחיצה או בחירה מחדש.':'קובץ הדוגמה נפתח בלי צורך לבחור אותו שוב.');}
 }catch(e){
  if(!live())return;
  if(e.status===404||e.kind==='appNotAuthorizedToFile'||e.kind==='insufficientFilePermissions'){
   offerPicker=true;gate();msg(`${e.message}. פתיחה בלי בחירה מחדש לא הצליחה. אפשר לבחור את קובץ הדוגמה ב-Google Drive.`,true);return;
  }
  msg(`${e.message}. קובץ הדוגמה לא נפתח.`,true);
 }
}

// A Picker session can expose only the file fixed by this invite. Do not load Picker until clicked.
const pickerProblem='Google Picker לא השלים את הבחירה בגרסת הניסוי ללא מפתח API. לא בוצעה קריאה לקובץ ולא התבקשה גישה נוספת ל-Drive.';
function pickerDeadline(p){return new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(new Error('Picker timeout')),12000);p.then(resolve,reject).finally(()=>clearTimeout(t));});}
function loadPicker(){return pickerDeadline(load('https://apis.google.com/js/api.js').then(()=>new Promise((resolve,reject)=>{
 window.gapi.load('picker',{callback:resolve,onerror:reject,timeout:10000,ontimeout:reject});
})));}
$('pick').onclick=()=>run(async()=>{
 if(!inviteId||!offerPicker||!config?.projectNumber||!principal||!token||Date.now()>=expires||picking||fileId()!==inviteId)return;
 const serial=++pickerEpoch, accessToken=token, appId=config.projectNumber;
 const live=()=>serial===pickerEpoch&&accessToken===token;
 let settled=false;
 picking=true;resetView();gate();msg('פותחים את חלון בחירת הקובץ של Google.');
 const finish=()=>{settled=true;picking=false;gate();};
 const fail=()=>{if(live()&&!settled){finish();msg(pickerProblem,true);}};
 try{
  await loadPicker(); if(!live())return;
  const p=window.google.picker;
  const view=new p.DocsView(p.ViewId.DOCS).setMode(p.DocsViewMode.LIST).setFileIds(inviteId);
  const picker=new p.PickerBuilder().addView(view).setMaxItems(1).setAppId(appId).setOrigin(location.origin).setOAuthToken(accessToken).setCallback(result=>{
   if(!live()||settled)return;
   const action=result?.[p.Response.ACTION];
   if(action===p.Action.ERROR){fail();return;}
   if(action===p.Action.CANCEL){finish();msg('לא נבחר קובץ. אפשר לנסות שוב.');return;}
   if(action!==p.Action.PICKED)return;
   finish();
   const docs=result[p.Response.DOCUMENTS];
   if(!Array.isArray(docs)||docs.length!==1||docs[0]?.[p.Document.ID]!==inviteId||$('file').value!==inviteId){msg('הבחירה לא התאימה לקובץ הדוגמה שבקישור. לא בוצעה קריאה.',true);return;}
   run(async()=>{try{const verified=await inspect(inviteId);if(live())render(inviteId,verified,'נפתח לאחר בחירה ב-Google Drive');}catch(e){if(live())msg(`${e.message}. קובץ הדוגמה לא נפתח לאחר הבחירה.`,true);}});
  }).build();
  msg('בחרו את קובץ הדוגמה בחלון Google. אם החלון מציג שגיאה או שהקובץ לא מופיע, דווחו לנו מה הופיע.');
  picker.setVisible(true);
 }catch{fail();}
});

// The HTTPS test host may supply the non-secret browser OAuth client ID and its project number once for all testers.
// The URL cannot be overridden by an invite link. No API key, OAuth secret, token or account data belongs here.
const loopback=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
async function configureFromHost(){
 if(location.protocol!=='https:'&&!loopback)throw new Error('יש לפתוח את הניסוי ב-HTTPS או מקומית.');
 const r=await fetch(new URL('./drive-public-settings.json',location.href),{credentials:'same-origin',redirect:'error',cache:'no-store'});
 if(!r.ok||!r.headers.get('Content-Type')?.startsWith('application/json'))throw new Error('אין תצורת ניסוי זמינה.');
 const body=await r.text();if(body.length>1024)throw new Error('תצורת ניסוי לא תקינה.');
 const c=JSON.parse(body);
 if(!c||Object.keys(c).sort().join(',')!=='clientId,origin,projectNumber'||typeof c.projectNumber!=='string'||c.origin!==location.origin||!readConfig(c))throw new Error('תצורת הניסוי לא תואמת לאתר הזה.');
 remember(c,true);
}
$('origin-value').textContent=location.origin;
configureFromHost().catch(()=>{
 if(inviteId){msg('לא ניתן לטעון את הגדרות הניסוי לקישור הזה. לא התבקשה גישה ל-Drive.',true);return;}
 $('settings').hidden=false;$('settings').open=true;$('origin').hidden=false;
 msg('טרם הוגדרה סביבת OAuth לבדיקה. מנהל הניסוי יכול להגדיר אותה פעם אחת.');
});

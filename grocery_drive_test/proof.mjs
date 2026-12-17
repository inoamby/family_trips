const $=id=>document.getElementById(id);
const DRIVE='https://www.googleapis.com/drive/v3';
const UPLOAD='https://www.googleapis.com/upload/drive/v3';
const SCOPE='https://www.googleapis.com/auth/drive.file';
const TAG='grocery-drive-proof-v1';
const validateId=s=>/^[A-Za-z0-9_-]{10,200}$/.test(s);
const sample=Object.freeze(['לחם לדוגמה','חלב לדוגמה']);
let config, token, expires=0, principal=null, current=null, allowed=false, connectSdkReady=false;
const scripts=new Map();
function load(src){if(!scripts.has(src))scripts.set(src,new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s);}));return scripts.get(src);}
function msg(text,bad=false){const e=$('status');e.textContent=text;e.dataset.error=String(bad);}
function resetView(){current=null;allowed=false;$('preview').hidden=true;$('owner').hidden=true;$('invite').hidden=true;$('invite-link').value='';$('write').disabled=true;}
function gate(){const good=Boolean(token&&principal&&Date.now()<expires);for(const x of ['create','read','forget'])$(x).disabled=!good;$('connect').disabled=!(config&&connectSdkReady);}
function readConfig(raw){const {clientId}=raw||{};if(!/^\d+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId||''))return null;return {clientId};}
function remember(raw,fromMaintainer=false){const valid=readConfig(raw);if(!valid){msg('יש להזין מזהה OAuth לדפדפן תקין.',true);return;}config=valid;token=null;principal=null;resetView();gate();$('account').textContent='עדיין לא מחובר';$('settings').open=false;$('settings').hidden=fromMaintainer;$('origin').hidden=fromMaintainer;msg('טוענים את חלון האישור של Google.');load('https://accounts.google.com/gsi/client').then(()=>{connectSdkReady=true;gate();msg('בחרו חשבון בדיקה ואשרו גישה לקובץ בלבד.');}).catch(()=>msg('טעינת החיבור של Google נכשלה. בדקו את החיבור והגבלות הדפדפן.',true));}
async function request(url, options={}){if(!token||Date.now()>=expires)throw new Error('פג תוקף החיבור. אשרו שוב גישה עם Google.');const r=await fetch(url,{...options,headers:{...options.headers,Authorization:`Bearer ${token}`},cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});if(!r.ok){let kind='';try{kind=(await r.json()).error.errors?.[0]?.reason||'';}catch{}throw Object.assign(new Error(`Google Drive: HTTP ${r.status}${/^[A-Za-z0-9_]+$/.test(kind)?` (${kind})`:''}`),{status:r.status,kind});}return r.status===204?null:r.json();}
function fileId(){const id=$('file').value.trim();if(!validateId(id))throw new Error('הזינו את מזהה קובץ הניסוי שקיבלתם.');return id;}
function pure(data){if(data?.schema!==TAG||!Array.isArray(data.items)||JSON.stringify(data.items)!==JSON.stringify(sample)||!Array.isArray(data.markers)||data.markers.length>100||data.markers.some(x=>typeof x!=='string'||!/^sample-[0-9a-f]{8}$/.test(x)))throw new Error('הקובץ הזה אינו קובץ הדוגמה שהגרסה הזו מכירה. לא בוצע שינוי.');return data;}
async function inspect(id){const q=new URLSearchParams({fields:'id,mimeType,appProperties,ownedByMe,capabilities(canEdit,canShare),version'});const meta=await request(`${DRIVE}/files/${id}?${q}`);if(meta.id!==id||meta.mimeType!=='application/json'||meta.appProperties?.groceryProof!==TAG)throw new Error('זה לא קובץ שנוצר בגרסת הניסוי. לא נקראו הפריטים ולא בוצע שינוי.');return {meta,data:pure(await request(`${DRIVE}/files/${id}?alt=media`))};}
function render(id,result,route){current=id;allowed=true;$('file').value=id;$('preview').hidden=false;$('owner').hidden=!(result.meta.ownedByMe&&result.meta.capabilities?.canShare);$('invite').hidden=true;$('write').disabled=!result.meta.capabilities?.canEdit;$('items').replaceChildren(...result.data.items.map(s=>{const li=document.createElement('li');li.textContent=s;return li;}));$('markers').textContent=`סימוני בדיקה: ${result.data.markers.length}`;$('path-message').textContent=`${route} · ${result.meta.capabilities?.canEdit?'ניתן לערוך':'צפייה בלבד'}`;msg('קובץ הדוגמה נטען.');}
async function open(route){resetView();const id=fileId();try{render(id,await inspect(id),route);}catch(e){if(e.status===404||e.kind==='appNotAuthorizedToFile'||e.status===403){msg(`${e.message}. Google לא מאפשרת לגרסת הניסוי לפתוח את הקובץ ישירות לפי מזהה, גם אחרי שיתוף לפי שם. צעד ההמשך הוא הגדרת בחירת קובץ מסוג Google Picker בנפרד; בשלב הזה אין בגרסה מנגנון עוקף.`,true);return;}throw e;}}
function run(p){Promise.resolve().then(p).catch(e=>msg(e.message||'הבדיקה נכשלה.',true));}
$('config').onsubmit=e=>{e.preventDefault();remember({clientId:$('client').value.trim()});};
$('connect').onclick=()=>{
 if(!config)return;if(!window.google?.accounts?.oauth2){msg('רכיב Google עדיין נטען. נסו שוב כשהחיבור זמין.',true);return;}
 const client=google.accounts.oauth2.initTokenClient({client_id:config.clientId,scope:SCOPE,include_granted_scopes:false,error_callback:()=>msg('חלון האישור לא הושלם.',true),callback:r=>run(async()=>{if(r.error||!r.access_token||!(r.scope||'').split(/\s+/).includes(SCOPE)||(r.scope||'').split(/\s+/).some(s=>s&&s!==SCOPE))throw new Error('Google לא אישרה את היקף הגישה המצומצם בלבד. לא נמשיך.');token=r.access_token;expires=Date.now()+(Number(r.expires_in)||300)*1000-10000;principal=null;resetView();gate();const account=await request(`${DRIVE}/about?fields=user(emailAddress)`);principal=account.user?.emailAddress;if(!principal)throw new Error('לא ניתן לזהות את חשבון הבדיקה.');$('account').textContent=`מחובר: ${principal}`;gate();msg('החשבון מחובר. אפשר ליצור או לפתוח קובץ דוגמה.');})});client.requestAccessToken({prompt:'select_account'});
};
$('forget').onclick=()=>{token=null;expires=0;principal=null;resetView();gate();$('account').textContent='החיבור נוקה מהכרטיסייה';msg('האסימון לא נשמר. ביטול ההרשאה של האפליקציה, אם רוצים, נעשה בחשבון Google.');};
$('create').onclick=()=>run(async()=>{if(!principal)return;const b=`test_${crypto.randomUUID()}`;const meta={name:'Grocery Drive Proof - sample only.json',mimeType:'application/json',appProperties:{groceryProof:TAG},writersCanShare:false};const data={schema:TAG,items:sample,markers:[]};const body=`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(data)}\r\n--${b}--`;const f=await request(`${UPLOAD}/files?uploadType=multipart&ignoreDefaultVisibility=true&fields=id`,{method:'POST',headers:{'Content-Type':`multipart/related; boundary=${b}`},body});if(!validateId(f.id))throw new Error('Google לא החזירה מזהה תקין.');$('file').value=f.id;await open('נוצר ונפתח בקובץ דוגמה');});
$('file').oninput=()=>{resetView();};
$('open').onsubmit=e=>{e.preventDefault();run(()=>open('נפתח ישירות לפי מזהה'));};
$('write').onclick=()=>run(async()=>{const id=current;if(!allowed||id!==fileId())return;const check=await inspect(id);if(!check.meta.capabilities?.canEdit)throw new Error('לחשבון הזה יש צפייה בלבד.');if(check.data.markers.length>=100)throw new Error('הגעתם למגבלת סמני הדוגמה.');const m=`sample-${crypto.randomUUID().slice(0,8)}`;await request(`${UPLOAD}/files/${id}?uploadType=media&fields=id`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({...check.data,markers:[...check.data.markers,m]})});const saved=await inspect(id);if(!saved.data.markers.includes(m))throw new Error('הסימון לא נשמר. ייתכן שהקובץ השתנה במקביל.');render(id,saved,'סימון דוגמה אושר מחדש מ-Drive');});
$('share').onsubmit=e=>{e.preventDefault();run(async()=>{const id=current;if(!allowed||id!==fileId())return;const check=await inspect(id);if(!check.meta.ownedByMe||!check.meta.capabilities?.canShare)throw new Error('רק בעל קובץ הניסוי יכול לשתף מכאן.');const email=$('guest').value.trim(),role=$('role').value;if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.toLowerCase()===principal.toLowerCase()||!['writer','reader'].includes(role))throw new Error('בחרו חשבון בדיקה אחר והרשאה תקינה.');await request(`${DRIVE}/files/${id}/permissions?sendNotificationEmail=false&fields=id,role`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'user',role,emailAddress:email})});const u=new URL('./',location.href);u.hash=new URLSearchParams({file:id});$('invite-link').value=u.href;$('invite').hidden=false;msg('קובץ הניסוי שותף עם הכתובת שבחרתם. לא נשלח מייל.');});};
$('copy').onclick=()=>run(async()=>{await navigator.clipboard.writeText($('invite-link').value);msg('קישור הניסוי הועתק.');});
const linkFile=new URLSearchParams(location.hash.slice(1)).get('file');if(linkFile&&validateId(linkFile))$('file').value=linkFile;

// The HTTPS test host may supply the browser-only OAuth client ID once for all testers.
// The URL cannot be overridden by an invite link. No API key, OAuth secret, token or account data belongs here.
const loopback=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
async function configureFromHost(){
 if(location.protocol!=='https:'&&!loopback)throw new Error('יש לפתוח את הניסוי ב-HTTPS או מקומית.');
 const r=await fetch(new URL('./drive-public-settings.json',location.href),{credentials:'same-origin',redirect:'error',cache:'no-store'});
 if(!r.ok||!r.headers.get('Content-Type')?.startsWith('application/json'))throw new Error('אין תצורת ניסוי זמינה.');
 const body=await r.text();if(body.length>1024)throw new Error('תצורת ניסוי לא תקינה.');
 const c=JSON.parse(body);
 if(!c||Object.keys(c).sort().join(',')!=='clientId,origin'||c.origin!==location.origin||!readConfig(c))throw new Error('תצורת הניסוי לא תואמת לאתר הזה.');
 remember(c,true);
}
$('origin-value').textContent=location.origin;
configureFromHost().catch(()=>{
 $('settings').hidden=false;$('settings').open=true;$('origin').hidden=false;
 msg('טרם הוגדרה סביבת OAuth לבדיקה. מנהל הניסוי יכול להגדיר אותה פעם אחת.');
});

import {createStage5UI} from './stage5.js';
import {createStage4UI} from './stage4.js';
import {createStage3UI} from './stage3.js';
import {createDeviceUI,seat,ask} from './devices.js';
import {searchMedicines,searchPatients,parsePatientQuery,patientAge} from './search.js';
import {
  RX_ICON,
  FREQ_PRESETS,
  formMeta,
  classifyForm,
  initDraftLine,
  syncDraftLine,
  renderFormBadge,
  renderTimingBadges,
  parseInstructions
} from './rx-helper.js';
import {
  DT_ICON,
  createTableState,
  isTableFiltered,
  resetTableState,
  toggleTableSort,
  processTableRows,
  renderDataTableShell,
  renderDataTableBody
} from './data-table.js';
import {
  shortcutDefs,
  defaultShortcuts,
  loadShortcuts,
  saveShortcuts,
  resetShortcuts,
  comboFromEvent,
  matchesShortcut,
  formatCombo,
  renderKbdCombo,
  findShortcutConflicts
} from './shortcuts.js';
const app=document.querySelector('#app');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const attr=esc, time=v=>v?new Date(v).toLocaleString():'', name=m=>m.brand||m.generic, medName=m=>`${name(m)} · ${m.strength} · ${m.form}`;
const uid=()=>globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}-${Math.random()}`;
async function api(path,method='GET',data){const r=await fetch('/api/'+path,{method,headers:method==='GET'?{}:{'Content-Type':'application/json'},...(method==='GET'?{}:{body:JSON.stringify(data||{})})});const v=await r.json();if(!r.ok)throw Object.assign(Error(v.error||'Request failed'),{status:r.status});return v}
const deviceUI=createDeviceUI({api,esc,toast,finish:()=>switchPage('doctor')});
let me,events,online=false,page='',meds=[],patientsList=[],queue=[],history=[],permissions={},permEditing=false,permDraft={},userShortcuts={},shortcutDraft=null,recordingShortcut=null,filter='',opened=new Set(),selected='',dialogType='',preview=false,previewDevice='',views=[],draft=newDraft(),suggestions=[],suggestIndex=-1,patientSuggestions=[],patientSuggestIndex=-1,activeQueueIdx=0,activeLineIdx=-1,refreshing=false,again=false,workspaceTimer,activeDialog=null,devicesList=[],settingsTab='permissions';
const medTableState=createTableState({sortKey:'name',sortDir:'asc',pageSize:10});
const ICON={eye:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>',gear:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',chev:'<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>',check:'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>'};
const NAV_ICON={
rx:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5"/><path d="M8 3H3v5"/><path d="M21 3l-7.5 7.5"/><path d="M3 3l7.5 7.5"/><path d="M12 12v9"/><path d="M8 16h8"/></svg>',
queue:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/></svg>',
history:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
patients:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="4"/><path d="M22 20v-2a4 4 0 0 0-3-3.87"/><path d="M15.5 3.13a4 4 0 0 1 0 7.75"/></svg>',
appointments:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
medicines:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.5 20.5 3.5 13.5a5 5 0 0 1 7-7l7 7a5 5 0 0 1-7 7z"/><path d="M8.5 8.5 12 12"/></svg>',
medicineHistory:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 15l2 2 4-4"/></svg>',
stock:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M3 12l9 5 9-5"/></svg>',
bills:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2H3v20h3M18 2h3v20h-3"/><path d="M6 2h12v20H6z"/><path d="M9 7h6M9 11h6M9 15h4"/></svg>',
files:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
reports:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18"/><rect x="5" y="11" width="4" height="7" rx="1"/><rect x="10" y="6" width="4" height="12" rx="1"/><rect x="15" y="9" width="4" height="9" rx="1"/></svg>',
settings:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'};
const PAGE_ICON={doctor:'rx',queue:'queue',history:'history',medicines:'medicines','medicine-history':'medicineHistory',stock:'stock',patients:'patients',bills:'bills',files:'files',appointments:'appointments',reports:'reports',settings:'settings'};
const PAGE_TITLE={doctor:'Prescriptions',queue:'Packing queue',history:'Prescription history',medicines:'Medicine catalogue','medicine-history':'Medicine change history',settings:'Settings',stock:'Inventory',patients:'Patients & visits',bills:'Bills',files:'Patient files',appointments:'Appointments',reports:'Reports',none:'Workspace'};
const announced=new Set();
const stage3=createStage3UI({api,esc,toast,can,isDoctor:()=>me?.role==='doctor',modal,closeModal,refresh,uid,chooseVisit,publishView});
const stage4=createStage4UI({api,esc,toast,can,isDoctor:()=>me?.role==='doctor',modal,closeModal,refresh,uid,publishView});
const stage5=createStage5UI({api,esc,toast,can,isDoctor:()=>me?.role==='doctor',modal,closeModal,refresh,uid,publishView,chooseVisit});
async function chooseVisit(v){if(draft.id){toast('Finish or reset the amendment before selecting a visit.');return}if(draft.items.length&&!await ask('Keep the current medicine draft and link it to this visit?'))return;draft.patient=v.name;draft.visitId=v.id;draft.patientId=v.patientId;closeModal();switchPage('doctor');renderDraft();toast('Patient visit selected');}
function newDraft(){return {key:uid(),patient:'',items:[],id:null,version:null,reason:'',visitId:null,patientId:null}}
function can(p){return me?.role==='doctor'||!!me?.permissions[p]}
function toast(s){const t=document.querySelector('#toast');t.textContent=s;clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.textContent='',5000)}
async function signedOut(){const s=await api('setup');if(s.required&&seat==='assistant'){app.innerHTML=`<main class="auth-wrap"><div class="card auth stack"><span class="brandmark brandmark-lg">+</span><h1>Assistant workspace</h1><p class="muted">Create both accounts in the doctor window. Sign-in will open here automatically.</p><div class="auth-waiting"><span class="spinner" aria-hidden="true"></span>Waiting for setup…</div></div></main>`;setTimeout(()=>signedOut().catch(e=>toast(e.message)),2000);return}auth(s.required)}
function auth(setup){stage3.reset();stage4.reset();stage5.reset();events?.close();clearInterval(workspaceTimer);document.title=`Doc Clinic · ${setup?'Setup':seat==='doctor'?'Doctor':'Assistant'}`;app.innerHTML=`<main class="auth-wrap"><div class="card auth stack"><span class="brandmark brandmark-lg">+</span><h1>Doc Clinic</h1><p class="muted">${setup?'First run — set separate passwords for both accounts.':'Sign in as '+(seat==='doctor'?'Doctor':'Assistant')+' on this PC.'}</p><form class="stack" id="auth">${setup?'<label>Doctor password<input name="doctor" type="password" required minlength="10" autocomplete="new-password" placeholder="At least 10 characters"></label><label>Assistant password<input name="assistant" type="password" required minlength="10" autocomplete="new-password" placeholder="Must differ from the doctor password"></label>':'<input type="hidden" name="role" value="'+seat+'"><label>Password<input name="password" type="password" required autocomplete="current-password"></label><input type="hidden" name="device" value="'+(seat==='doctor'?'Doctor window':'Assistant window')+'">'}<button class="primary btn-block">${setup?'Initialize clinic':'Sign in'}</button><p class="error" id="error"></p></form><p class="muted auth-foot">${setup?'Both accounts share one clinic database on this PC.':'Offline desktop workspace · data stays on this PC.'}</p></div></main>`;document.querySelector('#auth').onsubmit=async e=>{e.preventDefault();const btn=e.target.querySelector('button');btn.disabled=true;try{await api(setup?'setup':'login','POST',Object.fromEntries(new FormData(e.target)));if(setup)await api('login','POST',{role:'doctor',password:e.target.elements.doctor.value,device:'Doctor window'});await boot()}catch(err){document.querySelector('#error').textContent=err.message;btn.disabled=false}}}
const pages=()=>me.role==='doctor'?[['doctor','Prescriptions'],['history','History'],['medicines','Medicines'],['medicine-history','Catalogue history'],['stock','Inventory'],['patients','Patients'],['bills','Bills'],['files','Patient files'],['appointments','Appointments'],['reports','Reports'],['settings','Settings']]:[['queue','Packing queue',can('queue.view')],['history','History',can('history.view')],['medicines','Medicines',can('medicine.view')],['stock','Inventory',can('stock.view')],['patients','Patients',can('patient.view')],['bills','Bills',can('bill.view')],['files','Patient files',can('file.view')],['appointments','Appointments',can('appointment.view')],['reports','Reports',can('report.view')],['settings','Settings',true]].filter(x=>x[2]);
async function boot(){try{me=await api('me');userShortcuts=loadShortcuts(me.role);page=me.role==='doctor'&&!(await api('seat/status')).config.setupComplete?(settingsTab='devices','settings'):pages()[0]?.[0]||'none';if(me.role==='assistant')settingsTab='shortcuts';draft=newDraft();preview=false;filter='';opened.clear();buildShell();await refresh();events?.close();events=new EventSource('/api/events');events.addEventListener('change',refresh);events.addEventListener('view',()=>{if(preview)refreshPreview()});events.onerror=()=>{online=false;connection();if(preview)refreshPreview()};events.onopen=()=>{online=true;connection();refresh()};clearInterval(workspaceTimer);workspaceTimer=setInterval(()=>{if(me?.role==='assistant')publishView();if(me?.role==='doctor')updateStatusDots();if(preview)refreshPreview()},6000)}catch(e){await signedOut()}}
function connection(){const el=document.querySelector('#connection');if(!el)return;el.classList.toggle('online',online);el.classList.toggle('offline',!online);el.setAttribute('aria-label',online?'Connected':'Disconnected');const pop=el.querySelector('.pop');if(pop)pop.innerHTML=`<strong>${online?'Connected':'Disconnected'}</strong><p class="muted">${online?'Server connection is active.':'Connection lost — reconnecting…'}</p>`}
function buildShell(){const doc=me.role==='doctor';app.innerHTML=`<header class="topbar"><div class="topbar-inner"><div class="row brand-side"><span class="brandmark">+</span><div><strong>Doc Clinic</strong><div class="muted role-line">${doc?'Doctor workspace':'Assistant workspace'}</div></div></div><nav class="menubar" id="nav" aria-label="Main navigation"></nav><div class="row top-actions"><div class="dot-stack">${doc?'<span class="status-dot" id="assistant-dot" tabindex="0" hidden><span class="dot"></span><span class="pop" role="tooltip"></span></span>':''}<span class="status-dot" id="connection" tabindex="0"><span class="dot offline"></span><span class="pop" role="tooltip"></span></span></div>${doc?`<button class="icon-btn" data-act="preview" aria-label="View assistant screen" title="View assistant screen" aria-pressed="false">${ICON.eye}</button>`:''}<button class="icon-btn" data-act="goto-settings" aria-label="Settings" title="Settings">${ICON.gear}</button><div class="profile-wrap"><button class="avatar" data-act="profile-toggle" aria-haspopup="menu" aria-label="Account menu" title="Account menu">${doc?'D':'A'}</button><div class="dropdown profile-dropdown" role="menu"><div class="dropdown-head"><strong>${doc?'Doctor workspace':'Assistant workspace'}</strong><span class="muted">${esc(me.device||'This window')}</span></div><button role="menuitem" data-act="profile">Profile</button><button role="menuitem" data-act="logout">Sign out</button></div></div></div></div></header><main class="shell"><div id="alerts" aria-live="polite"></div><div class="workarea" id="workarea"><section id="content"></section><aside id="preview" hidden></aside></div></main><dialog id="modal"><div id="modal-content"></div></dialog>`;nav();renderPage();connection();updateStatusDots()}
const navGroups=()=>{const doc=me.role==='doctor';const ps=pages();const home=doc?['doctor','Prescriptions']:ps.length?ps[0]:null;const rawClinical=doc?[['history','History'],['patients','Patients'],['appointments','Appointments']]:[['history','History',can('history.view')],['patients','Patients',can('patient.view')],['appointments','Appointments',can('appointment.view')]];const validClinical=rawClinical.filter(p=>p[2]===undefined||p[2]).filter(p=>!home||p[0]!==home[0]);const rawMeds=doc?[['medicines','Medicines'],['medicine-history','Catalogue history'],['stock','Inventory']]:[['medicines','Medicines',can('medicine.view')],['stock','Inventory',can('stock.view')]];const validMeds=rawMeds.filter(p=>p[2]===undefined||p[2]).filter(p=>!home||p[0]!==home[0]);const rawReports=doc?[['reports','Reports']]:[['reports','Reports',can('report.view')]];const validReports=rawReports.filter(p=>p[2]===undefined||p[2]).filter(p=>!home||p[0]!==home[0]);const directLinks=[];if(!doc&&validClinical.length===1&&validClinical[0][0]==='history'){directLinks.push(validClinical[0])}if(!doc&&validMeds.length===1&&validMeds[0][0]==='medicines'){directLinks.push(validMeds[0])}if(validReports.length===1&&validReports[0][0]==='reports'){directLinks.push(validReports[0])}const gs=[{label:'Clinical',pages:(!doc&&directLinks.some(x=>x[0]==='history')?validClinical.filter(p=>p[0]!=='history'):validClinical)},{label:'Medicines & stock',pages:(!doc&&directLinks.some(x=>x[0]==='medicines')?validMeds.filter(p=>p[0]!=='medicines'):validMeds)},{label:'Billing & files',pages:doc?[['bills','Bills'],['files','Patient files']]:[['bills','Bills',can('bill.view')],['files','Patient files',can('file.view')]]}];return {home,directLinks,groups:gs.map(g=>({...g,pages:g.pages.filter(p=>p[2]===undefined||p[2]).filter(p=>!home||p[0]!==home[0])})).filter(g=>g.pages.length)}};
function nav(){const el=document.querySelector('#nav');if(!el)return;const {home,directLinks,groups}=navGroups();el.innerHTML=(home?`<button class="nav-home ${page===home[0]?'active':''}" data-page="${home[0]}">${home[1]}</button>`:'')+directLinks.map(([p,n])=>`<button class="nav-home ${page===p?'active':''}" data-page="${p}">${n}</button>`).join('')+groups.map(g=>`<div class="menu-group ${g.pages.some(p=>p[0]===page)?'active':''}"><button class="menu-btn" aria-haspopup="menu" aria-expanded="false">${g.label} ${ICON.chev}</button><div class="dropdown menu-dropdown">${g.pages.map(([p,n])=>`<button class="${page===p?'active':''}" data-page="${p}">${n}</button>`).join('')}</div></div>`).join('');const gear=document.querySelector('[data-act="goto-settings"]');if(gear)gear.classList.toggle('active',['settings','devices'].includes(page))}
async function updateStatusDots(){if(me?.role!=='doctor')return;try{devicesList=await api('seats/sessions')}catch(e){return}const el=document.querySelector('#assistant-dot');if(el){const asst=devicesList.filter(s=>s.role==='assistant');const on=asst.filter(s=>s.online);el.hidden=!asst.length;const dot=el.querySelector('.dot');dot.className='dot '+(on.length?'online':'offline');el.setAttribute('aria-label',on.length+' assistant device(s) connected');el.querySelector('.pop').innerHTML=`<strong>Assistant devices · ${on.length} connected</strong>${asst.length?asst.map(s=>`<p class="muted"><span class="dot ${s.online?'online':'offline'} inline"></span>${esc(s.device)} · ${s.online?'Connected':'Inactive'}</p>`).join(''):'<p class="muted">No assistant devices connected.</p>'}`}renderDeviceSummary()}
function renderDeviceSummary(){const s=document.querySelector('#device-summary');if(!s)return;if(me?.role!=='doctor'){s.hidden=true;return}s.hidden=false;const on=devicesList.filter(x=>x.online);s.innerHTML=`<div class="card device-strip"><div class="row between"><div class="row"><span class="dot ${on.length?'online':'offline'} inline"></span><h2>Devices connected</h2></div><span class="muted">${on.length}/${devicesList.length} online</span></div><div class="row">${devicesList.length?devicesList.map(x=>`<span class="badge ${x.online?'':'warn'}">${esc(x.device)}${x.role==='assistant'?' · Assistant':''}${x.role==='doctor'?' · Doctor':''}</span>`).join(''):'<span class="muted">No devices connected yet.</span>'}</div></div>`}
function switchSettingsTab(t){settingsTab=t;recordingShortcut=null;document.querySelectorAll('[data-settings-tab]').forEach(b=>{const on=b.dataset.settingsTab===t;b.classList.toggle('active',on);b.setAttribute('aria-selected',on)});['#tab-permissions','#tab-shortcuts','#tab-backup','#tab-devices'].forEach(id=>{const el=document.querySelector(id);if(el)el.hidden=id!=='#tab-'+t})}
function closeMenus(){document.querySelectorAll('.menu-group.open,.profile-wrap.open').forEach(x=>{x.classList.remove('open');x.querySelectorAll('[aria-expanded]').forEach(b=>b.setAttribute('aria-expanded','false'))})}
async function refresh(){if(refreshing){again=true;return}refreshing=true;try{const oldPerms=JSON.stringify(me?.permissions);me=await api('me');const changedPerms=oldPerms!==JSON.stringify(me.permissions);const ps=pages();if(!ps.some(x=>x[0]===page)){page=ps[0]?.[0]||'none';filter='';opened.clear();if(activeDialog)closeModal();renderPage()}nav();if(changedPerms&&me.role==='assistant'){if(activeDialog)closeModal();renderPage()}const jobs=[can('medicine.view')?api('medicines'):[],can('queue.view')?api('prescriptions'):[],can('history.view')?api('prescriptions?history=1'):[],can('patient.view')?api('patients'):[]];[meds,queue,history,patientsList]=await Promise.all(jobs);if(page==='settings'&&me.role==='doctor')permissions=await api('permissions');renderDynamic();renderAlerts();if(me.role==='doctor')updateStatusDots();if(preview)await refreshPreview();if(me.role==='assistant')publishView();}catch(e){if(e.status===401){me=null;events?.close();clearInterval(workspaceTimer);await signedOut()}else toast(e.message)}finally{refreshing=false;if(again){again=false;refresh()}}}
function sk(id){return userShortcuts[id]||defaultShortcuts(me?.role||'doctor')[id]||''}
function skHtml(id,label){return `<span>${renderKbdCombo(esc,sk(id))} ${esc(label)}</span>`}
function doctorHintsHtml(){return [skHtml('focusPatient','Patient'),skHtml('focusSearch','Find meds'),skHtml('quickAddPatient','+ Patient'),`<span>${renderKbdCombo(esc,sk('nextMed'))}/${renderKbdCombo(esc,sk('prevMed'))} Med</span>`,`<span>${renderKbdCombo(esc,sk('prevSection'))}/${renderKbdCombo(esc,sk('nextSection'))} Section</span>`,`<span>${renderKbdCombo(esc,sk('slotMorning'))}/${renderKbdCombo(esc,sk('slotNoon'))}/${renderKbdCombo(esc,sk('slotNight'))} M/N/N</span>`,skHtml('slotSos','SOS'),skHtml('resetDraft','Reset'),skHtml('togglePreview','Preview'),skHtml('issueRx','Issue')].join('')}
function assistantHintsHtml(){return [`<span>${renderKbdCombo(esc,sk('prevRx'))}/${renderKbdCombo(esc,sk('nextRx'))} Select Rx</span>`,`<span>${renderKbdCombo(esc,sk('prevLine'))}/${renderKbdCombo(esc,sk('nextLine'))} Select med</span>`,'<span><kbd>1</kbd>–<kbd>9</kbd> Tick line</span>',skHtml('tickLine','Tick checkbox'),skHtml('markPacked','Mark packed'),skHtml('toggleDetails','Details'),skHtml('reviewUpdate','Review'),skHtml('reportIssue','Issue'),skHtml('goHistory','History'),skHtml('goMedicines','Medicines'),skHtml('focusFilter','Filter')].join('')}
function rxSearchHtml(placeholder){return `<div class="dt-search-wrap rx-search-wrap"><span class="dt-search-icon">${DT_ICON.search}</span><input id="filter" type="search" class="dt-search" placeholder="${attr(placeholder)}" value="${attr(filter)}" aria-label="${attr(placeholder)}"><button type="button" class="dt-clear-btn" data-act="clear-filter" aria-label="Clear search" title="Clear search" ${filter?'':'hidden'}>${DT_ICON.clear}</button></div>`}
function renderPage(){const el=document.querySelector('#content');if(!el)return;const label=page==='queue'?'Packing queue':page==='history'?'Prescription history':page==='medicines'?'Medicine catalogue':page==='medicine-history'?'Medicine change history':page==='settings'?'Settings':page==='stock'?'Inventory':page==='patients'?'Patients & visits':page==='bills'?'Bills':page==='files'?'Patient files':page==='appointments'?'Appointments':page==='reports'?'Reports':'Workspace';if(page==='doctor'){el.innerHTML=`<div class="doctor-layout"><section class="card composer"><div class="row between"><h1 id="draft-title">New prescription</h1><div class="row"><button type="button" data-act="quick-add-patient">+ Patient</button><button type="button" data-act="reset-draft">New / reset</button></div></div><div id="draft-banner"></div><div class="patient-field-wrap"><label for="patient">Patient <span class="muted">(${esc(formatCombo(sk('focusPatient')))})</span></label><input id="patient" placeholder="Type name, age, phone or P-ID… (e.g. aarav 35)" value="${attr(draft.patient)}" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="patient-suggestions" aria-expanded="false"><div id="patient-suggestions" role="listbox"></div><small class="muted field-hint">Fuzzy search by name, spelling, age (shows nearest), phone, address or P-ID. No match? Keep typing to add as new patient.</small></div><div class="row" id="patient-link"></div><label>Find medicine <span class="muted">(${esc(formatCombo(sk('focusSearch')))})</span><input id="search" placeholder="Start typing brand, generic or alias… Enter adds top match" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="suggestions" aria-expanded="false"></label><div id="suggestions" role="listbox"></div><div id="draft-items"></div><div id="amend-reason"></div><div class="row between"><span class="muted" id="draft-count"></span><div class="row"><button type="button" id="discard-amend-btn" class="danger" data-act="reset-draft" hidden>Discard amendment</button><button type="button" class="primary" data-act="issue">Review &amp; issue</button></div></div><div class="kbd-hints muted" aria-hidden="true">${doctorHintsHtml()}</div></section><section class="stack"><div class="row between"><h2>Active prescriptions</h2><span id="queue-count" class="badge"></span></div><div id="queue-list" class="stack"></div></section></div>`;renderDraft();}else if(page==='queue'&&me?.role==='assistant'){el.innerHTML=`<div class="assistant-layout"><section class="stack"><div class="row between"><h1>Packing queue</h1><span class="muted" id="queue-meta"></span></div>${rxSearchHtml(`Search patient, prescription number or medicine… (press ${formatCombo(sk('focusFilter'))})`)}<div id="dynamic" class="stack"></div><div class="kbd-hints muted" aria-hidden="true">${assistantHintsHtml()}</div></section>${can('history.view')?'<aside class="assistant-history-panel stack"><div class="row between"><h2>History</h2><button type="button" class="btn-sm" data-page="history">All</button></div><div id="assistant-history-list" class="stack"></div></aside>':''}</div>`;}else if(page==='none'){el.innerHTML='<div class="card">No modules are currently enabled. Ask the doctor for access.</div>'}else {el.innerHTML=`<section class="stack"><div class="row between"><h1>${label}</h1>${page==='medicines'&&can('medicine.add')?'<button class="primary" data-act="medicine-add">+ Add medicine</button>':''}</div>${['queue','history'].includes(page)?rxSearchHtml('Search patient, prescription number or medicine…'):''}<div id="dynamic" class="stack"></div></section>`;}renderDynamic();if(['stock','patients'].includes(page)){const area=document.querySelector('#dynamic');area.dataset.stage3Page=page;stage3.render(area,page,true)}if(['bills','files'].includes(page)){const area=document.querySelector('#dynamic');area.dataset.stage4Page=page;stage4.render(area,page,true)}if(['appointments','reports'].includes(page)){const area=document.querySelector('#dynamic');area.dataset.stage5Page=page;stage5.render(area,page,true)}}
const matchRx=r=>!filter||`${r.number} ${r.patient} ${r.status} ${r.current.items.map(m=>medName(m)).join(' ')}`.toLowerCase().includes(filter.toLowerCase());
const matchMed=m=>!filter||`${medName(m)} ${m.generic} ${m.aliases}`.toLowerCase().includes(filter.toLowerCase());
const status=s=>({pending:'Pending',packing:'Packing',flagged:'Needs review',update_pending:'Update pending',packed:'Packed',cancelled:'Cancelled'}[s]||s);
function renderPackDetails(i){const meta=formMeta(i.form,i.unit);const timing=renderTimingBadges(esc,i.frequency);const inst=parseInstructions(i.instructions,meta.tags);const chips=[...(i.dose?[`<span class="meta-chip">Dose: <strong>${esc(i.dose)}</strong></span>`]:[]),...(i.route?[`<span class="meta-chip">${esc(i.route)}</span>`]:[]),...(i.duration?[`<span class="meta-chip duration-chip">${esc(i.duration)}</span>`]:[]),...inst.tags.map(t=>`<span class="meta-chip meal-chip">${esc(t)}</span>`),...(inst.note?[`<span class="meta-chip note-chip">${esc(inst.note)}</span>`]:[])];return `<div class="rx-schedule">${timing}${chips.join('')}</div>`}
function card(r,{readOnly=false,expanded=opened.has(r.id),doctor=me.role==='doctor',historyMode=false,focused=false}={}){const items=r.current.items,canPack=!readOnly&&!doctor&&!historyMode&&can('packing.confirm'),isUpdate=r.status==='update_pending',showProgress=!historyMode&&!['packed','cancelled'].includes(r.status)&&items.length>0,doneCount=items.filter(i=>r.checked.includes(i.line)).length,pct=items.length?Math.round(doneCount*100/items.length):0,isReady=showProgress&&doneCount===items.length&&!isUpdate&&!r.flag;return `<article class="card rx ${isUpdate?'updated':''} ${isReady?'is-ready':''} ${focused?'is-focused':''}" data-rx="${attr(r.id)}"><div class="row between"><div><strong>#${r.number} · ${esc(r.patient)}</strong><div class="muted">Revision ${r.version} · ${esc(time(r.updated))}</div></div><span class="badge ${isUpdate?'warn':''}">${status(r.status)}</span></div>${showProgress?`<div class="rx-progress-wrap ${isReady?'is-done':''}" aria-label="${doneCount} of ${items.length} medicines checked"><div class="rx-progress-track"><div class="rx-progress-fill" style="width:${pct}%"></div></div><span class="rx-progress-label tabular">${isReady?'Ready to pack':`${doneCount}/${items.length} checked`}</span></div>`:''}${r.flag?`<p class="flag">${esc(r.flag)}</p>`:''}${isUpdate?'<p class="update-label">Prescription changed. Review the latest revision before packing.</p>':''}<div class="med-list">${items.map((i,lineIdx)=>{const kind=classifyForm(i.form,i.unit);const checked=r.checked.includes(i.line);return `<div class="pack-line form-line form-${kind} ${checked?'is-checked':''}">${readOnly?`<span class="check-mark" aria-label="${checked?'Checked':'Not checked'}">${checked?'✓':'○'}</span>`:canPack?`<input type="checkbox" aria-label="Check ${attr(name(i))}" data-check="${attr(i.line)}" data-id="${r.id}" data-version="${r.version}" data-line-num="${lineIdx+1}" ${checked?'checked':''} ${!r.ack?'disabled':''}>`:''}<div class="pack-body"><div class="pack-title"><strong>${esc(name(i))}</strong> <span class="muted">${esc(i.strength)}</span> ${renderFormBadge(esc,i.form,i.unit)}${checked?'<span class="checked-pill">✓ Packed</span>':''}</div>${expanded||!doctor?renderPackDetails(i):''}</div><strong class="qty qty-pill form-${kind}">${esc(i.quantity)} <span>${esc(i.unit)}</span></strong></div>`}).join('')}</div>${expanded?`<div class="muted">Issued ${esc(time(r.created))}${r.packing.length?` · ${r.packing.length} packing record(s)`:''}</div>`:''}${!readOnly?`<div class="row actions"><button data-act="expand" data-id="${r.id}">${expanded?'Less':'Details'}</button>${historyMode?`<button data-act="detail" data-id="${r.id}">View history</button>${can('rx.print')?`<button data-stage4-rx="${r.id}">Print</button>`:''}`:''}${doctor&&r.status!=='cancelled'?`<button data-act="amend" data-id="${r.id}">Amend</button>${!historyMode?`<button class="danger" data-act="cancel" data-id="${r.id}">Cancel</button>`:''}${r.flag?`<button data-act="resolve" data-id="${r.id}">Resolve issue</button>`:''}`:''}${canPack&&isUpdate?`<button class="primary" data-act="review" data-id="${r.id}">Review changes</button>`:''}${!doctor&&!historyMode&&can('packing.flag')?`<button data-act="flag" data-id="${r.id}">Report issue</button>`:''}${canPack&&!isUpdate?`<button class="primary" data-act="pack" data-id="${r.id}" ${r.checked.length!==items.length||r.flag?'disabled':''}>Mark packed</button>`:''}</div>`:''}</article>`}
function renderAssistantHistory(){const box=document.querySelector('#assistant-history-list');if(!box)return;const recent=history.filter(r=>['packed','cancelled'].includes(r.status)).slice(0,12);box.innerHTML=recent.map(r=>{const expanded=opened.has('hist:'+r.id);return `<article class="card mini-rx" data-rx="${attr(r.id)}"><div class="row between"><div class="mini-rx-head"><strong>#${r.number} · ${esc(r.patient)}</strong><div class="muted">${status(r.status)} · ${r.current.items.length} med(s)</div></div><button type="button" class="btn-sm" data-act="expand-mini" data-id="${r.id}">${expanded?'Less':'Details'}</button></div>${expanded?`<div class="med-list mini-med-list">${r.current.items.map(i=>{const kind=classifyForm(i.form,i.unit);return `<div class="pack-line form-line form-${kind}"><div class="pack-body"><div class="pack-title"><strong>${esc(name(i))}</strong> <span class="muted">${esc(i.strength)}</span> ${renderFormBadge(esc,i.form,i.unit)}</div>${renderPackDetails(i)}</div><strong class="qty qty-pill form-${kind}">${esc(i.quantity)} <span>${esc(i.unit)}</span></strong></div>`}).join('')}<div class="row actions"><button type="button" class="btn-sm" data-act="detail" data-id="${r.id}">Full history</button>${can('rx.print')?`<button type="button" class="btn-sm" data-stage4-rx="${r.id}">Print</button>`:''}</div></div>`:''}</article>`}).join('')||'<div class="card muted">No completed prescriptions yet.</div>'}
const medTabs=[
  {id:'all',label:'All'},
  {id:'tablet',label:'Tablets & Caps',icon:RX_ICON.tablet,filter:m=>classifyForm(m.form,m.unit)==='tablet'},
  {id:'syrup',label:'Syrups & Liquids',icon:RX_ICON.syrup,filter:m=>classifyForm(m.form,m.unit)==='syrup'},
  {id:'ointment',label:'Ointments & Creams',icon:RX_ICON.ointment,filter:m=>classifyForm(m.form,m.unit)==='ointment'},
  {id:'injection',label:'Injections',icon:RX_ICON.injection,filter:m=>classifyForm(m.form,m.unit)==='injection'},
  {id:'inhaler',label:'Inhalers & Sprays',icon:RX_ICON.inhaler,filter:m=>classifyForm(m.form,m.unit)==='inhaler'},
  {id:'other',label:'Other',icon:RX_ICON.other,filter:m=>classifyForm(m.form,m.unit)==='other'}
];
function medColumns(){
  const canEdit=can('medicine.edit'),canToggle=can('medicine.deactivate');
  const cols=[
    {key:'name',label:'Medicine',sortable:true,sortValue:m=>name(m),render:m=>`<div class="dt-med-name"><strong>${esc(name(m))}</strong>${m.aliases?`<div class="muted dt-sub">${esc(m.aliases)}</div>`:''}</div>`},
    {key:'generic',label:'Generic',sortable:true,render:m=>esc(m.generic||'—')},
    {key:'strength',label:'Strength',sortable:true,className:'tabular',render:m=>esc(m.strength)},
    {key:'form',label:'Type',sortable:true,render:m=>renderFormBadge(esc,m.form,m.unit)},
    {key:'unit',label:'Unit',sortable:true,render:m=>esc(m.unit)},
    {key:'status',label:'Status',sortable:true,sortValue:m=>!m.active?'2-Inactive':m.available?'0-Available':'1-Unavailable',render:m=>`<span class="badge ${m.active&&m.available?'':'warn'}">${m.active?(m.available?'Available':'Unavailable'):'Inactive'}</span>`}
  ];
  if(canEdit||canToggle){
    cols.push({key:'actions',label:'Actions',sortable:false,className:'dt-actions-cell',render:m=>`<div class="row actions">${canEdit?`<button type="button" class="btn-sm" data-act="medicine-edit" data-id="${m.id}">Edit</button>`:''}${canToggle?`<button type="button" class="btn-sm" data-act="medicine-toggle" data-id="${m.id}">${m.active?'Deactivate':'Reactivate'}</button>`:''}</div>`});
  }
  return cols;
}
function updateMedicinesTableBody(){
  const body=document.querySelector('[data-dt-body="medicines"]');
  if(!body)return;
  const cols=medColumns();
  const result=processTableRows(meds,{state:medTableState,tabs:medTabs,columns:cols,searchText:m=>`${medName(m)} ${m.generic} ${m.unit} ${m.aliases}`});
  body.innerHTML=renderDataTableBody(esc,{
    id:'medicines',result,columns:cols,state:medTableState,tabs:medTabs,
    rowClass:m=>`form-row form-${classifyForm(m.form,m.unit)}${m.active?'':' is-inactive'}`,
    rowAttrs:m=>`data-med="${attr(m.id)}"`,
    emptyHtml:`<div class="empty dt-empty"><p>${meds.length?'No medicines match your current tab or search.':'No medicines yet. Add catalogue entries to begin.'}</p>${isTableFiltered(medTableState)?'<button type="button" data-dt-id="medicines" data-dt-reset="1">Reset filters</button>':(can('medicine.add')?'<button type="button" class="primary" data-act="medicine-add">+ Add medicine</button>':'')}</div>`
  });
  const resetBtn=document.querySelector('[data-dt-reset="1"][data-dt-id="medicines"]');
  const clearBtn=document.querySelector('[data-dt-clear="1"][data-dt-id="medicines"]');
  const sortLabel=document.querySelector('[data-dt-sort-label="medicines"]');
  const dirty=isTableFiltered(medTableState);
  if(resetBtn)resetBtn.hidden=!dirty;
  if(clearBtn)clearBtn.hidden=!medTableState.query;
  if(sortLabel){
    const sc=cols.find(c=>c.key===medTableState.sortKey);
    sortLabel.textContent=sc?`Sorted by ${sc.label} (${medTableState.sortDir==='asc'?'ascending':'descending'})`:'';
  }
}
function renderMedicinesTable(el){
  if(!el.querySelector('[data-dt-root="medicines"]')){
    el.innerHTML=renderDataTableShell(esc,{id:'medicines',state:medTableState,searchPlaceholder:'Search medicine name, generic, strength or alias…'});
  }
  updateMedicinesTableBody();
}
function renderAlerts(){const el=document.querySelector('#alerts');if(!el)return;const updates=queue.filter(r=>r.status==='update_pending');if(me?.role!=='assistant'||!updates.length){el.innerHTML='';return}el.innerHTML=`<div class="alert-bar row between"><strong>${updates.length} prescription update(s) awaiting review</strong><button data-act="show-updates">View updates</button></div>`;for(const r of updates){const key=r.id+':'+r.version;if(!announced.has(key)){announced.add(key);[...document.querySelectorAll('#content [data-rx]')].find(el=>el.dataset.rx===r.id)?.classList.add('flash');toast('Prescription #'+r.number+' updated · revision '+r.version)}}}
const PERM_LABELS={'queue.view':'View packing queue','packing.confirm':'Check and confirm packing','packing.flag':'Report packing discrepancies','history.view':'View prescription history','rx.print':'Print prescriptions (requires history access)','medicine.view':'View medicine catalogue','medicine.add':'Add medicines','medicine.edit':'Edit medicines','medicine.deactivate':'Deactivate or reactivate medicines','stock.view':'View inventory','stock.receive':'Receive and record opening stock','stock.adjust':'Issue and adjust stock','stock.return':'Record verified returns','patient.view':'View patient profiles and visits','patient.manage':'Create and edit patient profiles','visit.manage':'Create patient visits','bill.view':'View synthetic bills and handover records','bill.handover':'Confirm actual medicine handover','bill.create':'Create synthetic bills','bill.payment':'Record synthetic payments','file.view':'View shared patient documents','file.upload':'Upload and replace permitted documents','file.download':'Download permitted documents','file.print':'Select permitted documents for printing','appointment.view':'View appointments','appointment.create':'Book appointments','appointment.reschedule':'Reschedule appointments','appointment.cancel':'Cancel appointments','appointment.status':'Update appointment status','appointment.link':'Link appointments to visits','report.view':'View operational reports (source permissions required)','report.export':'Export permitted reports as CSV'};
const PERM_GROUPS=[
  {id:'packing',title:'Packing & queue',keys:['queue.view','packing.confirm','packing.flag']},
  {id:'rx',title:'Prescriptions & history',keys:['history.view','rx.print']},
  {id:'medicines',title:'Medicine catalogue',keys:['medicine.view','medicine.add','medicine.edit','medicine.deactivate']},
  {id:'stock',title:'Inventory & stock',keys:['stock.view','stock.receive','stock.adjust','stock.return']},
  {id:'patients',title:'Patients & visits',keys:['patient.view','patient.manage','visit.manage']},
  {id:'billing',title:'Billing & handover',keys:['bill.view','bill.handover','bill.create','bill.payment']},
  {id:'files',title:'Patient documents',keys:['file.view','file.upload','file.download','file.print']},
  {id:'appointments',title:'Appointments',keys:['appointment.view','appointment.create','appointment.reschedule','appointment.cancel','appointment.status','appointment.link']},
  {id:'reports',title:'Reports',keys:['report.view','report.export']}
];
function renderPermissionsSection(){
  const box=document.querySelector('#tab-permissions');
  if(!box)return;
  const source=permEditing?permDraft:permissions;
  const allKeys=Object.keys(permissions);
  const totalOn=allKeys.filter(k=>!!source[k]).length;
  const dirtyCount=permEditing?allKeys.filter(k=>!!permDraft[k]!==!!permissions[k]).length:0;
  const known=new Set(PERM_GROUPS.flatMap(g=>g.keys));
  const groups=[...PERM_GROUPS.map(g=>({...g,keys:g.keys.filter(k=>k in permissions)})).filter(g=>g.keys.length)];
  const extras=allKeys.filter(k=>!known.has(k));
  if(extras.length)groups.push({id:'other',title:'Other',keys:extras});
  box.innerHTML=`<section class="card stack">
    <div class="row between">
      <div>
        <h2>Assistant permissions</h2>
        <p class="muted">${permEditing?'Editing mode — changes are not applied until you click Save changes.':'Read-only view. Click Edit permissions to make changes.'} · <strong>${totalOn} / ${allKeys.length}</strong> enabled</p>
      </div>
      <div class="row">
        ${permEditing
          ? `<span class="badge ${dirtyCount?'warn':''}">${dirtyCount} unsaved change${dirtyCount===1?'':'s'}</span><button type="button" data-act="perm-cancel">Cancel</button><button type="button" class="primary" data-act="perm-save" ${dirtyCount?'':'disabled'}>Save changes</button>`
          : `<button type="button" class="primary" data-act="perm-edit">Edit permissions</button>`}
      </div>
    </div>
    <div class="perm-groups">
      ${groups.map(g=>{
        const on=g.keys.filter(k=>!!source[k]).length;
        return `<div class="perm-group">
          <div class="row between perm-group-head">
            <div class="row"><strong>${esc(g.title)}</strong><span class="badge ${on?'':'warn'}">${on}/${g.keys.length}</span></div>
            ${permEditing?`<div class="row"><button type="button" class="link-btn" data-act="perm-group-all" data-group="${g.id}">All</button><button type="button" class="link-btn" data-act="perm-group-none" data-group="${g.id}">None</button></div>`:''}
          </div>
          <div class="permission-grid">
            ${g.keys.map(k=>permEditing
              ? `<label class="row permission"><input type="checkbox" data-perm-draft="${k}" ${source[k]?'checked':''}> ${esc(PERM_LABELS[k]||k)}</label>`
              : `<div class="row between permission is-readonly"><span>${esc(PERM_LABELS[k]||k)}</span><span class="perm-state ${source[k]?'on':'off'}">${source[k]?'Enabled':'Off'}</span></div>`
            ).join('')}
          </div>
        </div>`;
      }).join('')}
    </div>
  </section>`;
}
function renderShortcutsSection(){
  const box=document.querySelector('#tab-shortcuts');
  if(!box)return;
  const role=me.role;
  const defs=shortcutDefs(role);
  const current=shortcutDraft||userShortcuts;
  const defaults=defaultShortcuts(role);
  const conflicts=findShortcutConflicts(role,current);
  const dirty=defs.some(d=>current[d.id]!==userShortcuts[d.id]);
  const groups=[...new Set(defs.map(d=>d.group))];
  box.innerHTML=`<section class="card stack">
    <div class="row between">
      <div>
        <h2>Keyboard shortcuts (${role==='doctor'?'Doctor':'Assistant'})</h2>
        <p class="muted">Saved separately for this seat on this PC. Click Change, then press the key combination you want. Press Esc to cancel recording.</p>
      </div>
      <div class="row">
        <button type="button" data-act="sk-reset-all">Reset all defaults</button>
        <button type="button" class="primary" data-act="sk-save" ${dirty&&!conflicts.length?'':'disabled'}>Save shortcuts</button>
      </div>
    </div>
    ${conflicts.length?`<p class="flag">Duplicate shortcut: ${conflicts.map(c=>`${esc(formatCombo(c.key))} (${esc(c.a)} &amp; ${esc(c.b)})`).join(', ')}. Fix duplicates before saving.</p>`:''}
    <div class="perm-groups">
      ${groups.map(g=>`<div class="perm-group">
        <div class="perm-group-head"><strong>${esc(g)}</strong></div>
        <div class="shortcut-list">
          ${defs.filter(d=>d.group===g).map(d=>{
            const val=current[d.id];
            const isRec=recordingShortcut===d.id;
            const isDef=val===defaults[d.id];
            return `<div class="shortcut-row ${isRec?'is-recording':''}">
              <span>${esc(d.label)}</span>
              <div class="row">
                <span class="shortcut-key">${isRec?'<em>Press any key…</em>':renderKbdCombo(esc,val)}</span>
                <button type="button" class="btn-sm" data-act="sk-record" data-sk="${d.id}">${isRec?'Cancel':'Change'}</button>
                <button type="button" class="btn-sm" data-act="sk-reset-one" data-sk="${d.id}" ${isDef?'disabled':''} title="Reset to ${attr(formatCombo(defaults[d.id]))}">Reset</button>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>`).join('')}
    </div>
  </section>`;
}
function renderSettingsPage(el){
  const isDoc=me.role==='doctor';
  const built=el.querySelector('#tab-shortcuts');
  if(!built){
    el.innerHTML=`${isDoc?'<div id="device-summary" hidden></div>':''}<div class="settings-tabs" role="tablist" aria-label="Settings sections">${isDoc?'<button data-settings-tab="permissions" class="active" aria-selected="true">Assistant permissions</button>':''}<button data-settings-tab="shortcuts" aria-selected="false">Keyboard shortcuts</button>${isDoc?'<button data-settings-tab="backup" aria-selected="false">Records &amp; backup</button><button data-settings-tab="devices" aria-selected="false">Displays &amp; input</button>':''}</div>${isDoc?'<div id="tab-permissions"></div>':''}<div id="tab-shortcuts" hidden></div>${isDoc?'<div id="tab-backup" hidden><section class="card stack"><h2>Records &amp; backup</h2><p class="muted">Create a consistent database backup on this PC. Copy backups to protected separate storage.</p><div class="row"><button data-act="backup">Backup now</button><button data-act="backup-settings">Backup schedule</button><button data-act="audit">View activity log</button><button data-stage4="print-settings">Prescription print details</button></div></section></div><div id="tab-devices" hidden><div id="device-settings-area"></div></div>':''}`;
    if(!isDoc)settingsTab='shortcuts';
    switchSettingsTab(settingsTab);
    if(isDoc){const area=document.querySelector('#device-settings-area');if(area)deviceUI.render(area);renderDeviceSummary();}
  }
  if(isDoc&&!permEditing)renderPermissionsSection();
  renderShortcutsSection();
}
function renderDynamic(){if(!me)return;const el=document.querySelector('#dynamic');if(page==='doctor'){const list=document.querySelector('#queue-list');if(list)list.innerHTML=queue.map(r=>card(r)).join('')||'<div class="card muted">No active prescriptions.</div>';const c=document.querySelector('#queue-count');if(c)c.textContent=queue.length+' active';return}if(!el)return;if(['stock','patients'].includes(page)){if(el.dataset.stage3Page)stage3.render(el,page);return}if(['bills','files'].includes(page)){if(el.dataset.stage4Page)stage4.render(el,page);return}if(['appointments','reports'].includes(page)){if(el.dataset.stage5Page)stage5.render(el,page);return}if(page==='queue'||page==='history'){const rows=(page==='queue'?queue:history).filter(matchRx);if(page==='queue'&&me?.role==='assistant'){if(activeQueueIdx>=rows.length)activeQueueIdx=Math.max(0,rows.length-1);const meta=document.querySelector('#queue-meta');if(meta)meta.textContent=`${rows.length} active`;el.innerHTML=`<div class="grid queue-grid">${rows.map((r,i)=>card(r,{historyMode:false,focused:i===activeQueueIdx})).join('')||'<div class="card muted">No matching prescriptions.</div>'}</div>`;renderAssistantHistory()}else{el.innerHTML=`<p class="muted">${rows.length} ${page==='queue'?'active':'recorded'} prescription(s)</p><div class="grid queue-grid">${rows.map(r=>card(r,{historyMode:page==='history'})).join('')||'<div class="card muted">No matching prescriptions.</div>'}</div>`}}else if(page==='medicines'){renderMedicinesTable(el)}else if(page==='medicine-history'){api('medicine-history').then(rows=>{if(page==='medicine-history')el.innerHTML=rows.map(r=>`<div class="card"><strong>${esc(r.action)} · ${esc(r.actor)}</strong><p class="muted">${esc(time(r.at))}</p><pre>${esc(JSON.stringify(r.detail,null,2))}</pre></div>`).join('')||'<p class="muted">No changes recorded.</p>'}).catch(e=>toast(e.message))}else if(page==='settings'){renderSettingsPage(el)}}
function presetMatches(t,p){return !t.custom&&t.morning===p.morning&&t.noon===p.noon&&t.night===p.night&&t.qid===p.qid&&t.sos===p.sos}
function updateDraftCalcDOM(i){const m=draft.items[i];if(!m)return;syncDraftLine(m);const box=document.querySelector(`.draft-item[data-index="${i}"]`);if(!box)return;const qtyInput=box.querySelector('[data-field="quantity"]');if(qtyInput&&!m.qtyManual&&document.activeElement!==qtyInput)qtyInput.value=m.quantity;const hint=box.querySelector('.qty-hint');if(hint)hint.textContent=m._calcHint||'';const resetBtn=box.querySelector('[data-act="reset-auto-qty"]');if(resetBtn)resetBtn.hidden=!(m.qtyManual&&m._autoQty!==null)}
function renderDraftItem(m,i){syncDraftLine(m);const meta=formMeta(m.form,m.unit);const t=m.timing;const showDoseField=meta.showDose||meta.key==='syrup';const isAuto=meta.key==='tablet'&&!m.qtyManual&&m._autoQty!==null;const autoCapable=meta.key==='tablet';return `<div class="draft-item form-${meta.key}" data-index="${i}">
  <div class="row between draft-head">
    <div class="pack-title"><strong>${esc(name(m))}</strong> <span class="muted">${esc(m.strength)}</span> ${renderFormBadge(esc,m.form,m.unit)}</div>
    <button type="button" data-act="remove-line" data-index="${i}" class="danger btn-sm">Remove</button>
  </div>
  <div class="rx-composer-grid">
    ${showDoseField?`<div class="rx-group">
      <label class="rx-label">${esc(meta.doseLabel)}<input data-field="dose" data-index="${i}" value="${attr(m.dose)}" type="text" placeholder="${meta.key==='syrup'?'Optional (e.g. 5 ml)':'e.g. 1'}"></label>
      ${meta.dosePresets.length?`<div class="chip-row" role="group" aria-label="Quick dose">${meta.dosePresets.map(p=>`<button type="button" class="chip ${m.dose===p?'active':''}" data-act="set-dose" data-index="${i}" data-val="${attr(p)}">${esc(p)}</button>`).join('')}</div>`:''}
    </div>`:''}
    <div class="rx-group rx-timing-group">
      <span class="rx-label">Timing / frequency ${m.frequency?`<span class="freq-preview">${esc(m.frequency)}</span>`:''}</span>
      <div class="slot-pills" role="group" aria-label="Time of day">
        <button type="button" class="slot-pill slot-morning ${!t.sos&&!t.qid&&t.morning?'active':''}" aria-pressed="${!t.sos&&!t.qid&&t.morning}" data-act="toggle-slot" data-index="${i}" data-slot="morning" title="Morning (Alt+1)">${RX_ICON.morning}<span>Morning</span></button>
        <button type="button" class="slot-pill slot-noon ${!t.sos&&!t.qid&&t.noon?'active':''}" aria-pressed="${!t.sos&&!t.qid&&t.noon}" data-act="toggle-slot" data-index="${i}" data-slot="noon" title="Noon (Alt+2)">${RX_ICON.noon}<span>Noon</span></button>
        <button type="button" class="slot-pill slot-night ${!t.sos&&!t.qid&&t.night?'active':''}" aria-pressed="${!t.sos&&!t.qid&&t.night}" data-act="toggle-slot" data-index="${i}" data-slot="night" title="Night (Alt+3)">${RX_ICON.night}<span>Night</span></button>
      </div>
      <div class="chip-row" role="group" aria-label="Medical presets">
        ${FREQ_PRESETS.map(p=>`<button type="button" class="chip preset-chip ${!m.frequencyCustom&&presetMatches(t,p)?'active':''}" data-act="set-preset" data-index="${i}" data-preset="${p.id}" title="${attr(p.title)}">${p.label}</button>`).join('')}
      </div>
    </div>
    <div class="rx-group">
      <span class="rx-label">Duration</span>
      <div class="duration-row">
        <input data-field="durationNum" data-index="${i}" type="number" min="0.5" step="any" placeholder="e.g. 5" value="${attr(m.durationNum)}" aria-label="Duration amount">
        <select data-field="durationUnit" data-index="${i}" aria-label="Duration unit">
          <option value="days" ${m.durationUnit==='days'?'selected':''}>Days</option>
          <option value="weeks" ${m.durationUnit==='weeks'?'selected':''}>Weeks</option>
          <option value="months" ${m.durationUnit==='months'?'selected':''}>Months</option>
        </select>
      </div>
      <div class="chip-row" role="group" aria-label="Quick duration">
        ${meta.durationPresets.map(d=>`<button type="button" class="chip ${m.durationUnit==='days'&&String(m.durationNum)===String(d)?'active':''}" data-act="set-duration" data-index="${i}" data-days="${d}">${d}d</button>`).join('')}
      </div>
    </div>
    <div class="rx-group">
      <div class="row between qty-label-row">
        <label class="rx-label" for="qty-${i}">Pack quantity (${esc(m.unit)})</label>
        ${autoCapable?`<button type="button" class="link-btn" data-act="reset-auto-qty" data-index="${i}" ${m.qtyManual&&m._autoQty!==null?'':'hidden'}>Use auto</button>`:''}
      </div>
      <input id="qty-${i}" data-field="quantity" data-index="${i}" type="number" min="0.001" step="any" value="${attr(m.quantity)}" placeholder="${autoCapable?'Auto':'1'}" class="qty-input ${isAuto?'is-auto':''}">
      <small class="qty-hint muted">${esc(m._calcHint||'')}</small>
    </div>
  </div>
  <div class="rx-bottom-row">
    <div class="chip-row meal-row" role="group" aria-label="Optional meal or usage instructions">
      ${meta.tags.map(tag=>`<button type="button" class="chip meal-toggle ${m.mealTags.includes(tag)?'active':''}" aria-pressed="${m.mealTags.includes(tag)}" data-act="toggle-tag" data-index="${i}" data-tag="${attr(tag)}">${esc(tag)}</button>`).join('')}
    </div>
    <input data-field="noteText" data-index="${i}" type="text" class="note-input" placeholder="Extra note (optional)…" value="${attr(m.noteText)}" aria-label="Extra instructions">
  </div>
</div>`}
function renderDraft(){const title=document.querySelector('#draft-title');if(!title)return;const amending=!!draft.id;title.textContent=amending?`Amend prescription · revision ${draft.version}`:'New prescription';const banner=document.querySelector('#draft-banner');if(banner)banner.innerHTML=amending?'<p class="flag">Editing an existing prescription. Nothing changes until you save the amendment.</p>':'';const topReset=document.querySelector('.composer .row.between [data-act="reset-draft"]');if(topReset){topReset.textContent=amending?'Discard amendment':'New / reset';topReset.classList.toggle('danger',amending)}const discardBtn=document.querySelector('#discard-amend-btn');if(discardBtn)discardBtn.hidden=!amending;const pInput=document.querySelector('#patient');if(pInput){pInput.value=draft.patient;pInput.readOnly=!!draft.patientId}const link=document.querySelector('#patient-link');if(link){const linkedP=draft.patientId?patientsList.find(p=>p.id===draft.patientId):null;const ageTxt=linkedP?patientAge(linkedP):null;link.innerHTML=amending?`<span class="muted">${draft.patientId?'Linked patient visit':'Unlinked visit'}</span>`:draft.visitId?`<span class="badge">Linked · ${esc(draft.patient)}${linkedP?' · P-'+linkedP.number:''}${ageTxt!==null?' · '+ageTxt+' yrs':''}</span>${can('patient.manage')&&draft.patientId?`<button type="button" class="btn-sm" data-act="edit-linked-patient">Edit details</button>`:''}<button type="button" class="btn-sm" data-act="unlink-draft">Clear</button>`:(draft.patient.trim()&&can('patient.manage')?`<button type="button" class="btn-sm" data-act="save-typed-patient">+ Save "${esc(draft.patient.trim())}" to patients</button>`:'')}document.querySelector('#draft-count').textContent=`${draft.items.length} medicine line(s)`;document.querySelector('#amend-reason').innerHTML=amending?`<label>Reason for amendment<textarea id="reason" rows="2" required>${esc(draft.reason)}</textarea></label>`:'';document.querySelector('#draft-items').innerHTML=draft.items.map((m,i)=>renderDraftItem(m,i)).join('')||'<div class="empty">Search the catalogue to add medicines.</div>';const btn=document.querySelector('[data-act="issue"]');btn.textContent=amending?'Review & save amendment':'Review & issue';}
function hidePatientSuggestions(){const el=document.querySelector('#patient-suggestions');const input=document.querySelector('#patient');if(el)el.innerHTML='';if(input)input.setAttribute('aria-expanded','false');patientSuggestions=[];patientSuggestIndex=-1}
function showPatientSuggestions(forceShow=false){const input=document.querySelector('#patient'),el=document.querySelector('#patient-suggestions');if(!input||!el||draft.patientId||draft.id){hidePatientSuggestions();return}const raw=input.value.trim();if(!raw&&!forceShow){hidePatientSuggestions();return}patientSuggestions=searchPatients(patientsList,raw);const parsed=parsePatientQuery(raw);const hasAdd=raw.length>0&&can('patient.manage');const total=patientSuggestions.length+(hasAdd?1:0);if(total&&patientSuggestIndex<0)patientSuggestIndex=0;patientSuggestIndex=Math.min(patientSuggestIndex,total-1);input.setAttribute('aria-expanded',String(total>0));const rowsHtml=patientSuggestions.map(({patient:p,age,ageDiff},i)=>`<button type="button" role="option" aria-selected="${patientSuggestIndex===i}" class="suggest patient-suggest ${patientSuggestIndex===i?'chosen':''}" data-act="pick-patient" data-index="${i}"><span><strong>${esc(p.name)}</strong> <span class="muted">P-${p.number}${age!==null?' · '+age+' yrs':''}${p.phone?' · '+esc(p.phone):''}${p.address?' · '+esc(p.address):''}</span></span>${ageDiff!==null?`<span class="badge ${ageDiff===0?'':'warn'}">${ageDiff===0?'Exact age':'±'+ageDiff+'y'}</span>`:'<span class="muted">Select ↵</span>'}</button>`).join('');const addIdx=patientSuggestions.length;const addName=parsed.textTokens.join(' ')||raw;const addHtml=hasAdd?`<button type="button" role="option" aria-selected="${patientSuggestIndex===addIdx}" class="suggest patient-add-suggest ${patientSuggestIndex===addIdx?'chosen':''}" data-act="quick-add-typed-patient"><span><strong>+ Add "${esc(addName)}" as new patient</strong>${parsed.ageQuery!==null?` <span class="muted">· age ${parsed.ageQuery}</span>`:''}</span><span class="muted">Create &amp; link</span></button>`:'';el.innerHTML=rowsHtml+addHtml||'<p class="muted" style="padding:.4rem .6rem">No matching patient.</p>'}
async function selectSuggestedPatient(idx){const chosen=patientSuggestions[idx];if(!chosen){await quickAddTypedPatient();return}const p=chosen.patient;try{const v=await api('visits','POST',{patientId:p.id,label:p.name});hidePatientSuggestions();draft.patient=p.name;draft.visitId=v.id;draft.patientId=p.id;renderDraft();document.querySelector('#search')?.focus();toast('Patient selected')}catch(err){toast(err.message)}}
async function quickAddTypedPatient(){const raw=document.querySelector('#patient')?.value.trim()||draft.patient.trim();if(!raw){stage3.quickPatientModal();return}const parsed=parsePatientQuery(raw);const titleName=raw.split(/\s+/).filter(t=>!/^\d{1,3}(y|yr|yrs|yo)?$/i.test(t)).join(' ').trim()||raw;stage3.quickPatientModal({name:titleName,age:parsed.ageQuery??''});hidePatientSuggestions()}
function showSuggestions(){const input=document.querySelector('#search'),el=document.querySelector('#suggestions');if(!input||!el)return;suggestions=searchMedicines(meds,input.value);if(suggestions.length&&suggestIndex<0)suggestIndex=0;suggestIndex=Math.min(suggestIndex,suggestions.length-1);input.setAttribute('aria-expanded',String(!!suggestions.length));el.innerHTML=suggestions.map((m,i)=>`<button type="button" role="option" aria-selected="${suggestIndex===i}" class="suggest ${suggestIndex===i?'chosen':''}" data-act="add-line" data-index="${i}"><span class="pack-title"><strong>${esc(name(m))}</strong> <span class="muted">${esc(m.generic)} · ${esc(m.strength)}</span> ${renderFormBadge(esc,m.form,m.unit)}</span><span class="muted">${m.available?'Add ↵':'Unavailable · Add ↵'}</span></button>`).join('')|| (input.value?'<p class="muted">No matching active medicine.</p>':'')}
async function addLine(i){const m=suggestions[i];if(!m)return;if(draft.items.some(x=>x.medicineId===m.id)&&!await ask('This medicine is already in the prescription. Add another line?'))return;const line=initDraftLine(m);draft.items.push(line);const idx=draft.items.length-1;renderDraft();const s=document.querySelector('#search');if(s){s.value='';suggestIndex=-1;showSuggestions()}const box=document.querySelector(`.draft-item[data-index="${idx}"]`);const focusTarget=box?.querySelector('[data-field="durationNum"]')||box?.querySelector('input');focusTarget?.focus();focusTarget?.select?.()}
function getRx(id){return queue.find(r=>r.id===id)||history.find(r=>r.id===id)}
function modal(title,html,type='',id=''){closeModal();dialogType=type;selected=id;activeDialog=document.querySelector('#modal');document.querySelector('#modal-content').innerHTML=`<div class="row between"><h2>${esc(title)}</h2><button data-act="close-modal" aria-label="Close dialog">Close</button></div>${html}`;activeDialog.showModal();publishView()}
function closeModal(){if(activeDialog?.open)activeDialog.close();activeDialog=null;dialogType='';selected='';publishView()}
function diff(r){const old=r.previous?.items||[],cur=r.current.items;const row=i=>`${medName(i)} · ${i.quantity} ${i.unit} · ${[i.dose,i.route,i.frequency,i.duration,i.instructions].filter(Boolean).join(' / ')}`;return `<p class="muted">Revision ${r.previous?.version||1} → ${r.version}</p><div class="diff">${old.filter(i=>!cur.some(x=>x.line===i.line)).map(i=>`<p class="removed">Removed: ${esc(row(i))}</p>`).join('')}${cur.filter(i=>!old.some(x=>x.line===i.line)).map(i=>`<p class="added">Added: ${esc(row(i))}</p>`).join('')}${cur.filter(i=>old.some(x=>x.line===i.line&&JSON.stringify(x)!==JSON.stringify(i))).map(i=>`<div class="changed"><strong>Changed</strong><p>Before: ${esc(row(old.find(x=>x.line===i.line)))}</p><p>After: ${esc(row(i))}</p></div>`).join('')||''}</div>`}
function medicineForm(m={}){return `<form id="modal-form" class="stack" data-kind="medicine" data-id="${attr(m.id||'')}">${[['brand','Brand'],['generic','Generic'],['strength','Strength'],['form','Dosage form'],['unit','Pack unit'],['aliases','Aliases (comma separated)']].map(([k,l])=>`<label>${l}<input name="${k}" value="${attr(m[k])}" ${['strength','form','unit'].includes(k)?'required':''}></label>`).join('')}<label class="row"><input name="available" type="checkbox" ${m.available!==0?'checked':''}> Available</label><button class="primary">Save medicine</button><p class="error" id="modal-error"></p></form>`}
function noteForm(kind,r,label){return `<form class="stack" id="modal-form" data-kind="${kind}" data-id="${r.id}" data-version="${r.version}"><label>${esc(label)}<textarea name="reason" required rows="3"></textarea></label><button class="primary">Confirm</button><p class="error" id="modal-error"></p></form>`}
async function refreshPreview(){if(!preview||me?.role!=='doctor')return;try{views=await api('workspaces');const el=document.querySelector('#preview');if(!el)return;const v=views.find(v=>v.sid===previewDevice)||views.find(v=>v.online)||views[0];previewDevice=v?.sid||'';el.hidden=false;el.innerHTML=`<div class="card stack preview-shell"><div class="preview-header"><div class="preview-title"><span class="dot ${v?.online?'online':'offline'} inline" title="${v?.online?'Live':'Offline / stale'}"></span><strong>Assistant</strong>${views.length?`<select id="preview-device" aria-label="Assistant device" title="${attr((v?.view?.page||'')+(v?.view?.at?' · '+time(v.view.at):''))}">${views.map(x=>`<option value="${x.sid}" ${x.sid===previewDevice?'selected':''}>${esc(x.device)}${x.online?' · Live':' · Offline'}</option>`).join('')}</select>`:'<span class="muted">No device</span>'}</div><button type="button" class="btn-sm" data-act="preview">Close</button></div>${v?`${v.view?.dialog==='review'&&v.records.find(r=>r.id===v.view.selected)?diff(v.records.find(r=>r.id===v.view.selected)):''}${v.view?.dialog?`<div class="flag">Open dialog: ${esc(v.view.dialog)}${v.view.selected?' · '+esc(v.records.find(r=>r.id===v.view.selected)?.patient||v.records.find(r=>r.id===v.view.selected)?.brand||'Selected record'):''}</div>`:''}<div class="preview-grid cols-${v.view?.columns||1}">${v.records.map(r=>r.current?card(r,{readOnly:true,doctor:false,expanded:v.view?.opened.includes(r.id)}):v.view.page==='stock'?`<article class="card"><strong>${esc(name(r))} · ${esc(r.strength)}</strong><p>${esc(r.usable)} ${esc(r.unit)} usable · ${esc(r.expired)} expired</p></article>`:v.view.page==='patients'?`<article class="card"><strong>${esc(r.name)}</strong><p>P-${esc(r.number)} · ${esc(r.dob||'DOB not recorded')}</p></article>`:v.view.page==='bills'?`<article class="card"><strong>TEST-${esc(r.number)} · ${esc(r.patient_name)}</strong><p>${r.void_at?'Void':'Bill'}</p></article>`:v.view.page==='files'?`<article class="card"><strong>${esc(r.category)}</strong><p>Document revision ${esc(r.version)}</p></article>`:v.view.page==='appointments'?`<article class="card"><strong>${esc(r.startTime)} · ${esc(r.patientName)}</strong><p>${esc(r.status)}</p></article>`:medicineCard(r,true)).join('')||'<p class="muted">No visible records.</p>'}</div>`:'<p class="muted">No assistant sessions connected.</p>'}</div>`}catch(e){const el=document.querySelector('#preview');if(el)el.innerHTML='<div class="card flag">Preview disconnected. <button data-act="preview">Close</button></div>'}}
function medicineCard(m,readOnly=false){const kind=classifyForm(m.form,m.unit);return `<article class="card medicine form-card form-${kind}" data-med="${attr(m.id)}"><div class="row between"><div><div class="pack-title"><strong>${esc(name(m))}</strong> ${renderFormBadge(esc,m.form,m.unit)}</div><p class="muted">${esc(m.generic)} · ${esc(m.strength)} · unit: ${esc(m.unit)}</p></div><span class="badge ${m.active?'':'warn'}">${m.active?(m.available?'Available':'Unavailable'):'Inactive'}</span></div>${m.aliases?`<p class="muted">Aliases: ${esc(m.aliases)}</p>`:''}${!readOnly?`<div class="row">${can('medicine.edit')?`<button data-act="medicine-edit" data-id="${m.id}">Edit</button>`:''}${can('medicine.deactivate')?`<button data-act="medicine-toggle" data-id="${m.id}">${m.active?'Deactivate':'Reactivate'}</button>`:''}</div>`:''}</article>`}
async function publishView(){if(me?.role!=='assistant')return;const rows=page==='queue'?queue.filter(matchRx):page==='history'?history.filter(matchRx):page==='medicines'?meds.filter(m=>!medTableState.query||`${medName(m)} ${m.generic} ${m.aliases}`.toLowerCase().includes(medTableState.query.toLowerCase())):[];const grid=document.querySelector('.queue-grid')||document.querySelector('#dynamic .grid');const columns=grid?getComputedStyle(grid).gridTemplateColumns.split(' ').length:1;const visible=new Set([...document.querySelectorAll('#content [data-rx],#content [data-med],#content [data-stock],#content [data-patient],#content [data-stage4-record],#content [data-stage5-record]')].filter(el=>{const box=el.getBoundingClientRect();return box.bottom>0&&box.top<innerHeight&&box.right>0&&box.left<innerWidth}).map(el=>el.dataset.rx||el.dataset.med||el.dataset.stock||el.dataset.patient||el.dataset.stage4Record||el.dataset.stage5Record));const ids=['stock','patients','bills','files','appointments'].includes(page)?[...new Set([...visible,...(selected?[selected]:[])])]:rows.filter(r=>visible.has(r.id)||r.id===selected).map(r=>r.id);try{await api('workspace','POST',{page,ids,opened:[...opened],selected,dialog:dialogType,filter:['appointments','reports'].includes(page)?stage5.filter():filter,columns})}catch{}}
function switchPage(p){if(page===p)return;stage3.reset();stage4.reset();stage5.reset();page=p;filter='';opened.clear();closeModal();nav();renderPage();document.title=(PAGE_TITLE[p]||'Workspace')+' · Doc Clinic';scrollTo(0,0);refresh()}
app.addEventListener('input',e=>{const t=e.target;if(t.dataset?.dtId==='medicines'&&t.dataset.dtSearch){medTableState.query=t.value;medTableState.page=1;updateMedicinesTableBody();publishView();return}if(t.id==='patient-picker-query'){stage3.pickerInput(t);return}if(stage5.input(t)||stage4.input(t,page)||stage3.input(t,document.querySelector('#dynamic'),page))return;if(t.id==='patient'){draft.patient=t.value;patientSuggestIndex=-1;showPatientSuggestions();const link=document.querySelector('#patient-link');if(link&&!draft.visitId&&!draft.id)link.innerHTML=draft.patient.trim()&&can('patient.manage')?`<button type="button" class="btn-sm" data-act="save-typed-patient">+ Save "${esc(draft.patient.trim())}" to patients</button>`:''}else if(t.id==='reason')draft.reason=t.value;else if(t.id==='search'){suggestIndex=-1;showSuggestions()}else if(t.dataset.field){const idx=Number(t.dataset.index),item=draft.items[idx],field=t.dataset.field;item[field]=t.value;if(field==='quantity')item.qtyManual=t.value.trim()!=='';updateDraftCalcDOM(idx);const qtyEl=t.closest('.draft-item')?.querySelector('.qty-input');if(qtyEl)qtyEl.classList.toggle('is-auto',!item.qtyManual&&item._autoQty!==null)}else if(t.id==='filter'){filter=t.value;const clr=document.querySelector('[data-act="clear-filter"]');if(clr)clr.hidden=!filter;renderDynamic();publishView()}});
app.addEventListener('focusin',e=>{if(e.target.id==='patient'&&!draft.patientId&&!draft.id)showPatientSuggestions(true)});
function jumpDraftSection(t,dir){const box=t.closest('.draft-item');if(!box)return;const stops=[...box.querySelectorAll('[data-field="dose"],.slot-pill.slot-morning,[data-field="durationNum"],[data-field="quantity"],[data-field="noteText"]')].filter(el=>el.offsetParent!==null);if(!stops.length)return;const cur=stops.findIndex(el=>el===t||el.parentElement?.contains(t));let next=cur<0?(dir>0?0:stops.length-1):cur+dir;if(next>=stops.length){next=0}else if(next<0){next=stops.length-1}stops[next].focus();stops[next].select?.()}
function cycleDraftMed(t,dir=1){if(draft.items.length<=1)return;const box=t.closest('.draft-item');const cur=box?Number(box.dataset.index):-1;const next=(cur<0?(dir>0?0:draft.items.length-1):(cur+dir+draft.items.length)%draft.items.length);const targetBox=document.querySelector(`.draft-item[data-index="${next}"]`);if(!targetBox)return;targetBox.scrollIntoView({block:'nearest',behavior:'smooth'});const f=targetBox.querySelector('[data-field="dose"]')||targetBox.querySelector('[data-field="durationNum"]')||targetBox.querySelector('input,button');f?.focus();f?.select?.()}
document.addEventListener('keydown',e=>{
  const t=e.target||document.body;
  const tag=(t.tagName||'').toUpperCase();
  if(recordingShortcut){
    e.preventDefault();
    e.stopPropagation();
    if(e.key==='Escape'){recordingShortcut=null;renderShortcutsSection();return}
    const combo=comboFromEvent(e);
    if(!combo)return;
    shortcutDraft={...(shortcutDraft||userShortcuts),[recordingShortcut]:combo};
    recordingShortcut=null;
    renderShortcutsSection();
    return;
  }
  if(e.key==='Escape'){
    closeMenus();
    if(t.id==='filter'||t.dataset?.dtSearch){t.blur()}
  }
  if(t.id==='patient'&&!draft.patientId&&!draft.id){
    const total=patientSuggestions.length+(t.value.trim()&&can('patient.manage')?1:0);
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!total)return;patientSuggestIndex=Math.max(0,Math.min(total-1,(patientSuggestIndex<0?0:patientSuggestIndex)+(e.key==='ArrowDown'?1:-1)));showPatientSuggestions(true);return}
    if(e.key==='Enter'&&total){e.preventDefault();selectSuggestedPatient(patientSuggestIndex<0?0:patientSuggestIndex);return}
    if(e.key==='Escape'){hidePatientSuggestions();return}
  }
  if(t.id==='search'){
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!suggestions.length)return;suggestIndex=Math.max(0,Math.min(suggestions.length-1,(suggestIndex<0?0:suggestIndex)+(e.key==='ArrowDown'?1:-1)));showSuggestions()}
    else if(e.key==='Enter'&&suggestions.length){e.preventDefault();addLine(suggestIndex<0?0:suggestIndex)}
    else if(e.key==='Escape'){e.target.value='';suggestIndex=-1;showSuggestions()}
    return;
  }
  if(me?.role==='doctor'&&!activeDialog?.open){
    const typing=['INPUT','TEXTAREA','SELECT'].includes(tag);
    if(matchesShortcut(e,sk('togglePreview'))){e.preventDefault();document.querySelector('[data-act="preview"]')?.click();return}
    if(page==='doctor'){
      if(matchesShortcut(e,sk('focusPatient'))){e.preventDefault();const p=document.querySelector('#patient');p?.focus();p?.select?.();return}
      if(matchesShortcut(e,sk('focusSearch'))&&(!typing||sk('focusSearch').includes('+')||sk('focusSearch').length>1)){e.preventDefault();document.querySelector('#search')?.focus();return}
      if(matchesShortcut(e,sk('quickAddPatient'))){e.preventDefault();stage3.quickPatientModal();return}
      if(matchesShortcut(e,sk('resetDraft'))){e.preventDefault();document.querySelector('[data-act="reset-draft"]')?.click();return}
      if(matchesShortcut(e,sk('nextMed'))){e.preventDefault();cycleDraftMed(t,1);return}
      if(matchesShortcut(e,sk('prevMed'))){e.preventDefault();cycleDraftMed(t,-1);return}
      if(matchesShortcut(e,sk('nextSection'))&&t.closest?.('.draft-item')){e.preventDefault();jumpDraftSection(t,1);return}
      if(matchesShortcut(e,sk('prevSection'))&&t.closest?.('.draft-item')){e.preventDefault();jumpDraftSection(t,-1);return}
      if(matchesShortcut(e,sk('issueRx'))){e.preventDefault();document.querySelector('[data-act="issue"]')?.click();return}
      if(draft.items.length){
        const box=t.closest?.('.draft-item');
        const idx=box?Number(box.dataset.index):draft.items.length-1;
        if(matchesShortcut(e,sk('slotMorning'))){e.preventDefault();toggleLineSlot(idx,'morning');return}
        if(matchesShortcut(e,sk('slotNoon'))){e.preventDefault();toggleLineSlot(idx,'noon');return}
        if(matchesShortcut(e,sk('slotNight'))){e.preventDefault();toggleLineSlot(idx,'night');return}
        if(matchesShortcut(e,sk('slotSos'))){e.preventDefault();toggleLineSlot(idx,'sos');return}
      }
      if(!e.altKey&&(e.key==='ArrowRight'||e.key==='ArrowLeft')&&t.matches?.('.chip,.slot-pill')){
        const group=t.parentElement;
        const btns=[...group.querySelectorAll('button')];
        const pos=btns.indexOf(t);
        if(pos>=0){e.preventDefault();btns[(pos+(e.key==='ArrowRight'?1:-1)+btns.length)%btns.length].focus()}
      }
    }
  }
  if(me?.role==='assistant'&&!activeDialog?.open){
    const typing=tag==='TEXTAREA'||tag==='SELECT'||(tag==='INPUT'&&!['checkbox','radio','button'].includes((t.type||'').toLowerCase()));
    const noMod=!e.ctrlKey&&!e.altKey&&!e.metaKey;
    const isNavCombo=(combo)=>combo.includes('+')||!typing;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();(document.querySelector('#filter')||document.querySelector('[data-dt-search="1"]'))?.focus();return}
    if(matchesShortcut(e,sk('focusFilter'))&&isNavCombo(sk('focusFilter'))){e.preventDefault();(document.querySelector('#filter')||document.querySelector('[data-dt-search="1"]'))?.focus();return}
    if(matchesShortcut(e,sk('goHistory'))&&isNavCombo(sk('goHistory'))&&can('history.view')){e.preventDefault();switchPage('history');return}
    if(matchesShortcut(e,sk('goQueue'))&&isNavCombo(sk('goQueue'))&&can('queue.view')){e.preventDefault();switchPage('queue');return}
    if(matchesShortcut(e,sk('goMedicines'))&&isNavCombo(sk('goMedicines'))&&can('medicine.view')){e.preventDefault();switchPage('medicines');return}
    if(page==='queue'&&!typing){
      const cards=[...document.querySelectorAll('#dynamic .rx')];
      if(!cards.length)return;
      const k=e.key.toLowerCase();
      if(matchesShortcut(e,sk('nextRx'))||matchesShortcut(e,sk('prevRx'))||(noMod&&(k==='j'||k==='k'))){
        e.preventDefault();
        const dir=(matchesShortcut(e,sk('nextRx'))||(noMod&&k==='j'))?1:-1;
        activeQueueIdx=(activeQueueIdx+dir+cards.length)%cards.length;
        activeLineIdx=-1;
        cards.forEach((c,i)=>{c.classList.toggle('is-focused',i===activeQueueIdx);c.querySelectorAll('.pack-line.is-line-focused').forEach(l=>l.classList.remove('is-line-focused'))});
        cards[activeQueueIdx].scrollIntoView({block:'nearest',behavior:'smooth'});
        return;
      }
      const curCard=cards[Math.min(activeQueueIdx,cards.length-1)];
      if(matchesShortcut(e,sk('nextLine'))||matchesShortcut(e,sk('prevLine'))){
        const lines=[...curCard.querySelectorAll('.pack-line')];
        if(!lines.length)return;
        e.preventDefault();
        const dir=matchesShortcut(e,sk('nextLine'))?1:-1;
        activeLineIdx=activeLineIdx<0?(dir>0?0:lines.length-1):(activeLineIdx+dir+lines.length)%lines.length;
        cards.forEach(c=>c.querySelectorAll('.pack-line.is-line-focused').forEach(l=>l.classList.remove('is-line-focused')));
        const lineEl=lines[activeLineIdx];
        lineEl.classList.add('is-line-focused');
        lineEl.scrollIntoView({block:'nearest',behavior:'smooth'});
        const cb=lineEl.querySelector('input[type="checkbox"]');
        if(cb&&!cb.disabled)cb.focus();
        return;
      }
      if(matchesShortcut(e,sk('tickLine'))&&activeLineIdx>=0&&tag!=='BUTTON'&&tag!=='INPUT'){
        const lines=[...curCard.querySelectorAll('.pack-line')];
        const cb=lines[activeLineIdx]?.querySelector('input[type="checkbox"]');
        if(cb&&!cb.disabled){e.preventDefault();cb.click()}
        return;
      }
      if(noMod&&/^[1-9]$/.test(e.key)){
        const cb=curCard.querySelector(`[data-line-num="${e.key}"]`);
        if(cb&&!cb.disabled){e.preventDefault();activeLineIdx=Number(e.key)-1;cb.click()}
        return;
      }
      if(matchesShortcut(e,sk('markPacked'))&&tag!=='BUTTON'&&tag!=='A'){
        const btn=curCard.querySelector('[data-act="pack"]');
        if(btn&&!btn.disabled){e.preventDefault();btn.click()}
        return;
      }
      if(matchesShortcut(e,sk('reviewUpdate'))){const btn=curCard.querySelector('[data-act="review"]');if(btn){e.preventDefault();btn.click()}return}
      if(matchesShortcut(e,sk('toggleDetails'))){const btn=curCard.querySelector('[data-act="expand"]');if(btn){e.preventDefault();btn.click()}return}
      if(matchesShortcut(e,sk('reportIssue'))){const btn=curCard.querySelector('[data-act="flag"]');if(btn){e.preventDefault();btn.click()}return}
    }
  }
});
document.addEventListener('click',e=>{if(!e.target.closest('.menu-group')&&!e.target.closest('.profile-wrap'))closeMenus();if(!e.target.closest('.patient-field-wrap'))hidePatientSuggestions()});
app.addEventListener('change',async e=>{const t=e.target;try{if(await stage5.change(t)||await stage4.change(t,page)||stage3.change(t))return;if(t.dataset?.dtId==='medicines'&&t.dataset.dtPagesize){medTableState.pageSize=Number(t.value)||10;medTableState.page=1;updateMedicinesTableBody();return}if(t.dataset.field==='durationUnit'){const idx=Number(t.dataset.index);draft.items[idx].durationUnit=t.value;updateDraftCalcDOM(idx);return}if(t.dataset.check){t.disabled=true;await api('check','POST',{id:t.dataset.id,version:+t.dataset.version,line:t.dataset.check,checked:t.checked});await refresh()}else if(t.dataset.permDraft){permDraft[t.dataset.permDraft]=t.checked;renderPermissionsSection()}else if(t.dataset.permission){await api('permissions','PUT',{[t.dataset.permission]:t.checked});await refresh();toast('Permissions updated')}else if(t.id==='auto-backup'){await api('backup/settings','PUT',{enabled:t.checked});toast('Backup schedule updated')}else if(t.id==='preview-device'){previewDevice=t.value;refreshPreview()}}catch(err){toast(err.message);refresh()}});
app.addEventListener('submit',async e=>{if(e.target.id==='stage5-form'){e.preventDefault();await stage5.submit(e.target);return}if(e.target.id==='stage4-form'){e.preventDefault();await stage4.submit(e.target);return}if(e.target.id==='stage3-form'){e.preventDefault();await stage3.submit(e.target);return}if(e.target.id!=='modal-form')return;e.preventDefault();const f=e.target,b=Object.fromEntries(new FormData(f)),kind=f.dataset.kind,btn=f.querySelector('button.primary');btn.disabled=true;try{if(kind==='medicine'){b.available=!!b.available;if(f.dataset.id)b.id=f.dataset.id;await api('medicines',b.id?'PUT':'POST',b)}else if(kind==='issue'){const payload={...draft,items:draft.items.map(x=>{syncDraftLine(x);return {line:x.line,medicineId:x.medicineId,dose:x.dose||'',route:x.route||'',frequency:x.frequency,duration:x.duration,quantity:Number(x.quantity),instructions:x.instructions||''}})};await api('prescriptions',draft.id?'PUT':'POST',payload);draft=newDraft();renderDraft();document.querySelector('#patient')?.focus()}else if(kind==='pack-stock'){if(!b.confirmed)throw Error('Confirm the batch quantities');await api('pack','POST',{id:f.dataset.id,version:+f.dataset.version,stockPlan:f.dataset.token})}else if(kind==='ack'){await api('ack','POST',{id:f.dataset.id,version:+f.dataset.version,note:b.note||''})}else{await api(kind,'POST',{id:f.dataset.id,version:+f.dataset.version,reason:b.reason})}closeModal();toast('Saved');await refresh()}catch(err){document.querySelector('#modal-error').textContent=err.message;btn.disabled=false}});
function toggleLineSlot(idx,slot){const item=draft.items[idx];if(!item)return;item.frequencyCustom='';const t=item.timing;if(slot==='sos'){t.sos=!t.sos;if(t.sos){t.qid=false;t.morning=t.noon=t.night=false}else t.morning=true}else{t.sos=false;t.qid=false;t[slot]=!t[slot];if(!t.morning&&!t.noon&&!t.night)t.morning=true}syncDraftLine(item);rerenderLinePreservingFocus(idx,`[data-act="toggle-slot"][data-slot="${slot}"]`)}
function rerenderLinePreservingFocus(idx,selector){const box=document.querySelector(`.draft-item[data-index="${idx}"]`);if(!box){renderDraft();return}const wrap=document.createElement('div');wrap.innerHTML=renderDraftItem(draft.items[idx],idx);const next=wrap.firstElementChild;box.replaceWith(next);if(selector)next.querySelector(selector)?.focus()}
app.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;
if(b.dataset.dtId==='medicines'){
  if(b.dataset.dtTab){const tid=b.dataset.dtTab;medTableState.tab=tid;medTableState.page=1;updateMedicinesTableBody();document.querySelector(`[data-dt-tab="${CSS.escape(tid)}"]`)?.focus();publishView();return}
  if(b.dataset.dtSort){const sk=b.dataset.dtSort;toggleTableSort(medTableState,sk);updateMedicinesTableBody();document.querySelector(`[data-dt-sort="${CSS.escape(sk)}"]`)?.focus();return}
  if(b.dataset.dtPage){medTableState.page=Number(b.dataset.dtPage)||1;updateMedicinesTableBody();document.querySelector(`[data-dt-page="${medTableState.page}"]`)?.focus();publishView();return}
  if(b.dataset.dtClear){medTableState.query='';medTableState.page=1;const inp=document.querySelector('[data-dt-search="1"][data-dt-id="medicines"]');if(inp){inp.value='';inp.focus()}updateMedicinesTableBody();publishView();return}
  if(b.dataset.dtReset){resetTableState(medTableState);const inp=document.querySelector('[data-dt-search="1"][data-dt-id="medicines"]');if(inp)inp.value='';updateMedicinesTableBody();publishView();return}
}if(b.dataset.stage5){await stage5.click(b);return}if(b.dataset.stage4Rx){try{await stage4.printRx(getRx(b.dataset.stage4Rx))}catch(err){toast(err.message)}return}if(b.dataset.stage4){await stage4.click(b);return}if(b.dataset.stage3){await stage3.click(b);return}if(b.dataset.settingsTab){switchSettingsTab(b.dataset.settingsTab);return}if(b.classList.contains('menu-btn')){const grp=b.closest('.menu-group');const wasOpen=grp.classList.contains('open');closeMenus();if(!wasOpen){grp.classList.add('open');b.setAttribute('aria-expanded','true')}return}if(b.dataset.page){closeMenus();switchPage(b.dataset.page);return}const act=b.dataset.act;if(!act)return;const r=getRx(b.dataset.id),m=meds.find(m=>m.id===b.dataset.id);try{switch(act){case 'choose-patient':await stage3.choosePatient();break;
case 'quick-add-patient':stage3.quickPatientModal();break;
case 'quick-add-typed-patient':await quickAddTypedPatient();break;
case 'save-typed-patient':await quickAddTypedPatient();break;
case 'pick-patient':await selectSuggestedPatient(+b.dataset.index);break;
case 'edit-linked-patient':if(draft.patientId)await stage3.editPatientModal(draft.patientId);break;
case 'expand-mini':{const key='hist:'+b.dataset.id;opened.has(key)?opened.delete(key):opened.add(key);renderAssistantHistory();break}
case 'unlink-draft':draft.visitId=null;draft.patientId=null;renderDraft();document.querySelector('#patient')?.focus();break;case 'show-updates':filter='';if(page!=='queue')switchPage('queue');else{const f=document.querySelector('#filter');if(f)f.value='';renderDynamic()}break;
case 'clear-filter':{filter='';const f=document.querySelector('#filter');if(f){f.value='';f.focus()}const clr=document.querySelector('[data-act="clear-filter"]');if(clr)clr.hidden=true;renderDynamic();publishView();break}case 'logout':await api('logout','POST');me=null;events?.close();clearInterval(workspaceTimer);await signedOut();break;case 'profile-toggle':{const wrap=b.closest('.profile-wrap');const wasOpen=wrap.classList.contains('open');closeMenus();if(!wasOpen){wrap.classList.add('open');b.setAttribute('aria-expanded','true')}break}case 'profile':closeMenus();modal('Profile',`<p>Account: <strong>${me.role==='doctor'?'Doctor':'Assistant'}</strong></p><p class="muted">Device: ${esc(me.device||'This window')} · ${online?'Connected':'Offline'}</p>${me.role==='assistant'?`<p class="muted">${pages().length} module(s) currently enabled for this account.</p>`:''}<p class="muted">Use the account menu to sign out.</p>`);break;case 'goto-settings':closeMenus();if(page!=='settings'){settingsTab=me.role==='doctor'?'permissions':'shortcuts';switchPage('settings')}else scrollTo(0,0);break;
case 'perm-edit':permEditing=true;permDraft={...permissions};renderPermissionsSection();break;
case 'perm-cancel':permEditing=false;permDraft={};renderPermissionsSection();break;
case 'perm-save':{const changed={};for(const [k,v] of Object.entries(permDraft)){if(!!v!==!!permissions[k])changed[k]=!!v}if(Object.keys(changed).length){await api('permissions','PUT',changed);toast('Permissions saved')}permEditing=false;permDraft={};await refresh();renderPermissionsSection();break}
case 'perm-group-all':case 'perm-group-none':{const g=PERM_GROUPS.find(x=>x.id===b.dataset.group);if(g){const val=act==='perm-group-all';for(const k of g.keys){if(k in permissions)permDraft[k]=val}renderPermissionsSection()}break}
case 'sk-record':{const id=b.dataset.sk;recordingShortcut=recordingShortcut===id?null:id;renderShortcutsSection();break}
case 'sk-reset-one':{const id=b.dataset.sk;const def=defaultShortcuts(me.role)[id];shortcutDraft={...(shortcutDraft||userShortcuts),[id]:def};recordingShortcut=null;renderShortcutsSection();break}
case 'sk-reset-all':{if(!await ask('Reset all keyboard shortcuts for this workspace back to defaults?'))break;userShortcuts=resetShortcuts(me.role);shortcutDraft=null;recordingShortcut=null;renderShortcutsSection();toast('Shortcuts reset to defaults');break}
case 'sk-save':{const next=shortcutDraft||userShortcuts;const conflicts=findShortcutConflicts(me.role,next);if(conflicts.length)throw Error('Fix duplicate shortcuts before saving.');userShortcuts=saveShortcuts(me.role,next);shortcutDraft=null;recordingShortcut=null;renderShortcutsSection();toast('Shortcuts saved');break}case 'preview':preview=!preview;document.querySelector('#preview').hidden=!preview;document.querySelector('#workarea').classList.toggle('with-preview',preview);b.setAttribute('aria-pressed',preview);if(preview)refreshPreview();break;case 'reset-draft':if((draft.id||draft.items.length)&&!await ask(draft.id?'Discard this unsaved amendment? The original prescription will stay unchanged.':'Discard the current unsaved draft?'))break;draft=newDraft();renderDraft();break;case 'add-line':addLine(+b.dataset.index);break;
case 'remove-line':draft.items.splice(+b.dataset.index,1);renderDraft();document.querySelector('#search')?.focus();break;
case 'set-dose':{const idx=+b.dataset.index;draft.items[idx].dose=b.dataset.val;syncDraftLine(draft.items[idx]);rerenderLinePreservingFocus(idx,`[data-act="set-dose"][data-val="${CSS.escape(b.dataset.val)}"]`);break}
case 'toggle-slot':toggleLineSlot(+b.dataset.index,b.dataset.slot);break;
case 'set-preset':{const idx=+b.dataset.index,p=FREQ_PRESETS.find(x=>x.id===b.dataset.preset);if(p){const item=draft.items[idx];item.frequencyCustom='';item.timing={morning:p.morning,noon:p.noon,night:p.night,qid:p.qid,sos:p.sos};syncDraftLine(item);rerenderLinePreservingFocus(idx,`[data-act="set-preset"][data-preset="${p.id}"]`)}break}
case 'set-duration':{const idx=+b.dataset.index,item=draft.items[idx];item.durationNum=b.dataset.days;item.durationUnit='days';syncDraftLine(item);rerenderLinePreservingFocus(idx,`[data-act="set-duration"][data-days="${b.dataset.days}"]`);break}
case 'reset-auto-qty':{const idx=+b.dataset.index,item=draft.items[idx];item.qtyManual=false;syncDraftLine(item);rerenderLinePreservingFocus(idx,'[data-field="quantity"]');break}
case 'toggle-tag':{const idx=+b.dataset.index,item=draft.items[idx],tag=b.dataset.tag;const pos=item.mealTags.indexOf(tag);if(pos>=0)item.mealTags.splice(pos,1);else item.mealTags.push(tag);syncDraftLine(item);rerenderLinePreservingFocus(idx,`[data-act="toggle-tag"][data-tag="${CSS.escape(tag)}"]`);break}
case 'issue':draft.items.forEach(syncDraftLine);if(!draft.patient.trim()||!draft.items.length||draft.items.some(i=>!i.frequency.trim()||!i.duration.trim()||!(Number(i.quantity)>0))||(draft.id&&!draft.reason.trim()))throw Error('Complete patient name, timing, duration, pack quantity and amendment reason if applicable.');modal(draft.id?'Confirm amendment':'Confirm prescription',`<p>Patient: <strong>${esc(draft.patient)}</strong></p><div class="med-list">${draft.items.map(i=>{const kind=classifyForm(i.form,i.unit);return `<div class="pack-line form-line form-${kind}"><div class="pack-body"><div class="pack-title"><strong>${esc(name(i))}</strong> <span class="muted">${esc(i.strength)}</span> ${renderFormBadge(esc,i.form,i.unit)}</div>${renderPackDetails(i)}</div><strong class="qty qty-pill form-${kind}">${esc(i.quantity)} <span>${esc(i.unit)}</span></strong></div>`}).join('')}</div>${draft.id?`<p>Reason: ${esc(draft.reason)}</p>`:''}<form id="modal-form" data-kind="issue"><button class="primary">${draft.id?'Save and alert assistant':'Issue to assistant'}</button><p class="error" id="modal-error"></p></form>`);activeDialog?.querySelector('button.primary')?.focus();break;
case 'amend':if(draft.items.length&&!await ask('Replace the current unsaved draft?'))break;draft={...newDraft(),id:r.id,version:r.version,patient:r.patient,visitId:r.visitId,patientId:r.patientId,items:r.current.items.map(x=>initDraftLine(x,{isExisting:true}))};switchPage('doctor');renderDraft();document.querySelector('#patient')?.focus();break;case 'expand':opened.has(r.id)?opened.delete(r.id):opened.add(r.id);renderDynamic();publishView();break;case 'detail':{const d=await api('prescription-detail?id='+r.id);modal(`Prescription #${r.number} · history`,d.revisions.map(v=>`<div class="card"><h3>Revision ${v.version} · ${esc(time(v.at))}</h3><p>${esc(v.reason)}</p><p>${esc(v.patient)}</p>${v.items.map(i=>`<p>${esc(medName(i))} · ${esc(i.quantity)} ${esc(i.unit)} · ${esc([i.dose,i.route,i.frequency,i.duration,i.instructions].filter(Boolean).join(' / '))}</p>`).join('')}${d.packing.filter(p=>p.version===v.version).map(p=>`<p class="badge">Packed by ${esc(p.actor)} · ${esc(p.device)} · ${esc(time(p.at))}</p>`).join('')}</div>`).join('')+`<h3>Activity</h3>${d.events.map(a=>`<p class="muted">${esc(time(a.at))} · ${esc(a.action)} · ${esc(a.actor)} ${esc(a.detail.reason||a.detail.note||'')}</p>`).join('')}`,'history-detail',r.id);break}case 'review':modal(`Review update #${r.number}`,diff(r)+`<form id="modal-form" data-kind="ack" data-id="${r.id}" data-version="${r.version}" class="stack">${r.packing.length?'<p class="flag">Previously packed. Confirm with the doctor what must be added, removed or reconciled. Do not repeat the full pack blindly.</p><label>Reconciliation note<textarea name="note" required rows="3"></textarea></label>':'<label>Review note (optional)<textarea name="note" rows="2"></textarea></label>'}<button class="primary">Acknowledge revision ${r.version}</button><p class="error" id="modal-error"></p></form>`,'review',r.id);break;case 'flag':case 'cancel':case 'resolve':{const kind=act==='resolve'?'resolve-flag':act;modal(act==='flag'?'Report discrepancy':act==='cancel'?'Cancel prescription':'Resolve discrepancy',noteForm(kind,r,'Reason / details'),act==='flag'?'flag':'',r.id);break}case 'pack':{const p=await api('pack-plan?id='+encodeURIComponent(r.id)+'&version='+r.version);if(p.lines.length){modal('Confirm packing and stock',`<p>Verify actual batches and reconcile prior packing. No automatic return is recorded.</p>${p.lines.map(l=>`<div class="card stack"><strong>${esc(l.label)} · ${esc(l.strength)}</strong><p>Prescribed: ${esc(l.target)} ${esc(l.unit)} · Previously retained: ${esc(l.held)} · Additional: ${esc(l.additional)}</p>${l.allocation.map(a=>`<p>Batch ${esc(a.lot)} · expires ${esc(a.expiry)} · ${esc(a.quantity)} ${esc(l.unit)}</p>`).join('')||'<p class="muted">No additional stock deduction.</p>'}</div>`).join('')}<form id="modal-form" data-kind="pack-stock" data-id="${r.id}" data-version="${r.version}" data-token="${p.token}" class="stack"><label class="row"><input type="checkbox" name="confirmed" required> Verified actual batch quantities and reconciliation</label><button class="primary">Confirm packed &amp; deduct stock</button><p class="error" id="modal-error"></p></form>`,'pack-stock',r.id);break}if(!await ask(`Confirm prescription #${r.number}, revision ${r.version}, is packed?`))break;b.disabled=true;await api('pack','POST',{id:r.id,version:r.version});toast('Packed successfully');await refresh();break;}case 'medicine-add':modal('Add medicine',medicineForm(),'medicine-add');break;case 'medicine-edit':modal('Edit medicine',medicineForm(m),'medicine-edit',m.id);break;case 'medicine-toggle':if(!await ask(`${m.active?'Deactivate':'Reactivate'} ${name(m)}?`))break;await api('medicines','PUT',{id:m.id,active:!m.active});await refresh();break;case 'backup-settings':{const v=await api('backup/settings');modal('Automatic backups',`<p>Daily backup while the server is running.</p><p>Location: ${esc(v.directory)}</p><p>Last successful backup: ${esc(v.last?time(v.last):'Not yet')}</p>${v.error?`<p class="flag">${esc(v.error)}</p>`:''}<label class="row"><input type="checkbox" id="auto-backup" ${v.enabled?'checked':''}> Enable daily backup</label><p class="muted">Copy backups to protected separate storage. No automatic deletion.</p>`);break}case 'backup':{const v=await api('backup','POST');toast(`Backup created: ${v.file}`);break}case 'audit':{const rows=await api('audit');modal('Activity log',rows.map(a=>`<p>${esc(time(a.at))} · ${esc(a.actor)} · ${esc(a.action)}</p>`).join('')||'<p>No activity</p>');break}case 'close-modal':closeModal();break;}}catch(err){toast(err.message);refresh()}});
app.addEventListener('cancel',e=>{if(e.target.id==='modal'){e.preventDefault();closeModal()}},true);window.addEventListener('resize',()=>publishView());let scrollTimer;window.addEventListener('scroll',()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(publishView,150)},{passive:true});
window.chrome?.webview?.addEventListener('message',({data})=>{if(data==='settings'&&me?.role==='doctor'){settingsTab='devices';switchPage('settings');switchSettingsTab('devices')}});
boot().catch(e=>{app.textContent=e.message});

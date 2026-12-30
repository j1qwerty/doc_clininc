export const seat = location.pathname.startsWith('/assistant/') ? 'assistant' : 'doctor';
const bridge = window.chrome?.webview;
bridge?.addEventListener('message',({data})=>{
  if (typeof data !== 'string' || !data.startsWith('driver-error:')) return;
  const notice = document.createElement('aside');
  notice.className = 'flag';
  notice.setAttribute('role','alert');
  notice.textContent = data.slice(13) + ' Both windows are available with shared input. ';
  const close = document.createElement('button');
  close.textContent = 'Dismiss';
  close.onclick = () => notice.remove();
  notice.append(close);
  document.body.prepend(notice);
});

export function ask(message) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'seat-dialog';
    dialog.innerHTML = '<form method="dialog" class="stack"><h2>Confirm action</h2><p></p><div class="row"><button value="cancel">Cancel</button><button class="primary" value="yes">Confirm</button></div></form>';
    dialog.querySelector('p').textContent = message;
    dialog.onclose = () => { dialog.remove(); resolve(dialog.returnValue === 'yes'); };
    document.body.append(dialog);
    dialog.showModal();
  });
}

// Short, human-readable label for a Windows hardware ID such as HID\VID_046D&PID_C52B\7&…
const shortId = id => {
  const m = /VID_([0-9A-Fa-f]{4})&PID_([0-9A-Fa-f]{4})/.exec(id || '');
  return m ? `USB ${m[1].toUpperCase()}:${m[2].toUpperCase()}` : (id || '');
};

export function createDeviceUI({api,esc,toast,finish}) {
  let host, state, screens, devices = null, step, busy = false, watch;
  let listening = null, bindAbort = null; // {type:'mouse'|'keyboard'} while a detection POST is in flight here
  const post = (action,body={}) => api('seat/'+action,'POST',body);

  async function loadDevices() { try { devices = await api('seat/devices'); } catch { devices = null; } }

  async function render(el) {
    host = el;
    el.innerHTML = '<p class="muted">Checking this computer…</p>';
    try {
      [state,screens] = await Promise.all([api('seat/status'),api('seat/monitors')]);
      await loadDevices();
      step = state.config.setupComplete ? 2 : state.config.setupStep;
      el.onclick = handle;
      draw();
    } catch(e) { el.textContent = e.message; }
  }

  /* ---------------- shared fragments ---------------- */
  const button = (action,label,{primary=false,disabled=false,title=''}={}) =>
    `<button type="button" data-seat="${action}" class="${primary?'primary':''}" ${disabled?'disabled':''} title="${esc(title)}">${label}</button>`;
  const screenList = () => {
    const {config:c} = state;
    const display = screens.find(s=>s.deviceName===c.assistantMonitorDeviceName && !s.isPrimary);
    return `<div class="seat-screens">${screens.map((s,i)=>{
      const selected = s===display || (!display && s.isPrimary);
      return `<button data-seat="screen" data-index="${i}" aria-pressed="${selected}" class="${selected?'is-selected':''}"><strong>${i+1}</strong><span>${s.isPrimary?'Side by side':'Assistant fullscreen'}</span><small>${s.bounds.width} × ${s.bounds.height} · ${Math.round(s.dpiScale*100)}% scale</small>${selected?'<em class="screen-check">Current</em>':''}</button>`;
    }).join('')}</div>`;
  };
  const driverCard = () => {
    const {driver} = state;
    return `<div class="seat-health ${driver.ready?'':'warning'}"><strong>${driver.ready?'Input driver ready':'Shared input mode'}</strong>
      <div>${esc(driver.message)}</div>${driver.ready?'':'<p>Both windows still work with ordinary input. Run setup again to repair the driver, then restart Windows if requested.</p>'}
      <details><summary>Diagnostic log</summary><code>${esc(driver.logPath)}</code></details></div>`;
  };
  const deviceRow = (kind, boundId, boundLabel) => {
    const {config:c,driver,assistantReady} = state;
    const list = kind==='mouse' ? devices?.mice : devices?.keyboards;
    const connected = devices && driver.ready ? `<div class="device-connected"><span class="muted">${(list||[]).length} ${(list||[]).length===1?(kind==='mouse'?'mouse':'keyboard'):(kind==='mouse'?'mice':'keyboards')} visible to the driver</span><div class="chip-row">${(list||[]).map(d=>`<span class="chip ${d.hardwareId===boundId?'active':''}" title="${esc(d.hardwareId)}">${esc(shortId(d.hardwareId))}${d.hardwareId===boundId?' · bound':''}</span>`).join('')||'<span class="muted">None detected.</span>'}</div></div>` : '';
    const listeningHere = listening?.type===kind;
    if (listeningHere) return `<div class="device-binding"><span class="pulse-dot" aria-hidden="true"></span><div><strong>Listening for 10 seconds…</strong><small>${kind==='mouse'?'Move only the assistant mouse.':'Press any key on the assistant keyboard.'} Keep the doctor devices still.</small></div>${button('stop','Cancel')}</div>`;
    if (state.binding && !listening) return `<p class="flag">A device detection is already listening in another window.</p>`;
    return `${boundId
        ? `<div class="device-bound"><span class="badge">${esc(boundLabel)} · ${esc(shortId(boundId))}</span><small class="muted" title="${esc(boundId)}">${esc(boundId)}</small></div>`
        : `<div class="device-bound"><span class="badge warn">Not bound</span><small class="muted">Windows controls all ${kind==='mouse'?'mice':'keyboards'} until this is bound.</small></div>`}
      <div class="row actions">
        ${button('bind/'+kind, boundId?'Detect a different '+kind:'Detect '+(kind==='mouse'?'mouse':'keyboard'), {primary:!boundId && kind==='mouse', disabled:state.running || !state.driver.ready, title:state.running?'Stop routing before changing bindings.':'Listen for 10 seconds and bind the device you move or press.'})}
        ${boundId?button('unbind/'+kind,'Unbind',{disabled:state.running,title:'Stop routing first to unbind.'}):''}
      </div>
      ${connected}`;
  };

  /* ---------------- settings panel (after first-run setup) ---------------- */
  function panel(message='') {
    const {config:c,driver,assistantReady,running,testing,trialPassed,error} = state;
    const active = running && !testing;
    const mouse = c.assistantMouseHardwareId, keyboard = c.assistantKeyboardHardwareId;
    const display = screens.find(s=>s.deviceName===c.assistantMonitorDeviceName && !s.isPrimary);
    return `<div class="stack device-panel">
      ${state.warning?`<p class="flag">${esc(state.warning)}</p>`:''}
      ${!driver.ready?`<p class="flag">Input routing is unavailable: ${esc(driver.message)}</p>`:''}
      <section class="card device-card">
        <div class="device-card-head"><span class="device-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg></span>
          <div><h2>Displays — where the assistant works</h2><p class="muted">${display?`The assistant window is fullscreen on screen ${screens.indexOf(display)+1}.`:'Both windows share the main screen, side by side.'} ${screens.length} display${screens.length===1?'':'s'} detected · Assistant window ${assistantReady?'ready':'starting'}.</p></div></div>
        ${screenList()}
        <div class="row">${button('monitors/identify','Identify screens',{title:'Briefly show a number on every screen.'})}${button('refresh','Refresh displays')}${button('relaunch-assistant','Restart assistant window')}</div>
      </section>
      <div class="device-grid">
        <section class="card device-card">
          <div class="device-card-head"><span class="device-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 6v4"/></svg></span>
            <div><h2>Assistant mouse</h2><p class="muted">Bind one USB mouse to the assistant window. Others keep serving the doctor.</p></div></div>
          ${deviceRow('mouse',mouse,'Bound')}
        </section>
        <section class="card device-card">
          <div class="device-card-head"><span class="device-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h.01M18 14h.01M9 14h6"/></svg></span>
            <div><h2>Assistant keyboard · optional</h2><p class="muted">A second keyboard can be bound the same way. A mouse alone is enough.</p></div></div>
          ${deviceRow('keyboard',keyboard,'Bound')}
        </section>
        <section class="card device-card">
          <div class="device-card-head"><span class="device-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9l-3 3 3 3M19 9l3 3-3 3M9 5l6 14"/></svg></span>
            <div><h2>Input routing</h2><p class="muted">Route the bound devices to the assistant window instead of Windows.</p></div></div>
          <div class="seat-health ${active?'ok':testing?'testing':''}"><strong>${testing?'Pointer test in progress':active?'Routing enabled':'Windows controls all devices'}</strong>
            <p>${testing?'Use the assistant mouse to click the target in the assistant window within 30 seconds.':active?'Bound devices drive the assistant window. Use the doctor devices here.':'Bind a mouse and run the pointer test before enabling routing.'}</p>
            <div class="row">${running
              ? button('stop','Stop routing',{primary:true,title:'Return all input to Windows.'})
              : `${button('test','Test mouse',{primary:true,disabled:!driver.ready||!mouse||!assistantReady})}${trialPassed&&!running?button('enable','Enable routing',{primary:false}):''}`}${button('unbind-all','Unbind both',{disabled:!mouse&&!keyboard,title:'Clear the mouse and keyboard bindings.'})}</div>
            <div class="row"><label>Pointer speed<select id="seat-speed">${[.5,.75,1,1.25,1.5,2,3,4].map(v=>`<option ${c.cursorSensitivity===v?'selected':''} value="${v}">${v}×</option>`).join('')}</select></label><label>Curve<select id="seat-curve"><option value="epp" ${(c.pointerCurve||'epp')==='epp'?'selected':''}>Windows EPP</option><option value="natural" ${c.pointerCurve==='natural'?'selected':''}>Natural (Raw Accel)</option><option value="linear" ${c.pointerCurve==='linear'?'selected':''}>Linear (flat)</option></select></label></div>
            <label class="row check-row"><input id="seat-slowdown" type="checkbox" ${c.targetSlowdown!==false?'checked':''}> Soft slowdown over buttons &amp; inputs</label>
            <div class="row">${button('pointer','Apply pointer feel',{disabled:running,title:'Stop routing before adjusting pointer feel.'})}</div>
            <small>Emergency stop · <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>F12</kbd> or “Release all input” in the tray.</small></div>
        </section>
        <section class="card device-card device-driver-card">${driverCard()}</section>
      </div>
      <p role="status" class="seat-message">${esc(message||(!running&&error)||'')}</p>
    </div>`;
  }

  /* ---------------- first-run wizard (kept, restyled) ---------------- */
  function wizard(message='') {
    const titles = ['Check this PC','Arrange windows','Connect input','Finish setup'];
    const {config:c,driver,assistantReady,running,testing,trialPassed} = state;
    const active = running && !testing;
    const mouse = c.assistantMouseHardwareId, keyboard = c.assistantKeyboardHardwareId;
    const display = screens.find(s=>s.deviceName===c.assistantMonitorDeviceName && !s.isPrimary);
    const layout = display ? 'Assistant on screen '+(screens.indexOf(display)+1) : 'Both windows on the main screen';
    const health = driverCard();
    const pages = [
      `<h2>Set up the doctor and assistant windows</h2><p>Both accounts use one clinic database on this PC. You can change these choices later in Settings.</p>
       <p>${screens.length} display${screens.length===1?'':'s'} detected · Assistant ${assistantReady?'ready':'starting'}</p>${health}`,
      `<h2>Where should the assistant work?</h2><p>Use side by side on a laptop. Connect another screen whenever you’re ready.</p>
       ${screenList()}
       <div class="row">${button('monitors/identify','Identify screens')}${button('refresh','Refresh displays')}${button('relaunch-assistant','Restart assistant')}</div>`,
      `<h2>Assistant mouse and keyboard</h2>
       <p>Keep the touchpad and laptop keyboard for the doctor. A USB mouse is enough to try the assistant window today.</p>
       <div class="device-grid">
         <section class="card device-card"><div class="device-card-head"><div><h3>Mouse</h3></div></div>${deviceRow('mouse',mouse,'Bound')}</section>
         <section class="card device-card"><div class="device-card-head"><div><h3>Keyboard · optional</h3></div></div>${deviceRow('keyboard',keyboard,'Bound')}</section>
       </div>
       <div class="seat-health"><strong>${testing?'Test in progress':active?'Routing enabled':trialPassed?'Mouse test passed':'Windows controls all devices'}</strong>
       <p>${testing?'Use the USB mouse to click the target in the assistant window within 30 seconds.':active?'Use the touchpad for this window.':'Test the pointer in the assistant window before enabling routing.'}</p>
       <div class="row">${running?button('stop','Stop routing',true):button('test','Test mouse',true,!driver.ready||!mouse||!assistantReady)}
       ${trialPassed&&!running?button('enable','Enable routing',true):''}${button('unbind-all','Unbind both',false,!mouse&&!keyboard)}</div>
       <small>Emergency stop · Ctrl + Alt + Shift + F12 or Release all input in the tray</small></div>`,
      `<h2>Your clinic is ready</h2><p>${layout}</p><p>${active?'Assistant input enabled':'Both windows use ordinary Windows input.'}</p>
       <label class="row check-row"><input id="start-login" type="checkbox" ${c.autoStartEnabled?'checked':''}> Start with Windows</label>
       <p class="muted">Use the tray icon to open settings, release input, or restart the assistant window.</p>`
    ];
    return `<section class="card stack seat-panel">
      <nav class="seat-progress" aria-label="Desktop setup">${titles.map((title,i)=>`<button data-seat="step" data-index="${i}" aria-current="${i===step?'step':'false'}">${i+1} · ${title}</button>`).join('')}</nav>
      ${state.warning?`<p class="flag">${esc(state.warning)}</p>`:''}
      ${pages[step]}
      <p role="status" class="seat-message">${esc(message||(!running&&state.error)||'')}</p>
      <div class="row between"><div class="row">${step?button('back','Back'):''}${button('later','Finish later')}</div>${step===3?button('finish','Open prescriptions',true):button('next','Next',true,testing)}</div>
    </section>`;
  }

  function draw(message='') {
    if (!host?.isConnected) return;
    host.innerHTML = state.config.setupComplete ? panel(message) : wizard(message);
    clearTimeout(watch);
    if (state.running || !state.assistantReady || state.binding) watch = setTimeout(poll,1000);
  }

  async function poll() {
    if (!host?.isConnected || busy) return;
    try {
      const fresh = await api('seat/status');
      if (fresh.running!==state.running || fresh.testing!==state.testing || fresh.assistantReady!==state.assistantReady || fresh.binding!==state.binding) {
        state = fresh;
        draw();
      } else if (fresh.running || !fresh.assistantReady || fresh.binding) watch = setTimeout(poll,1000);
    } catch(e) { toast(e.message); }
  }

  // Bind runs with its own fetch so the doctor can cancel a listening detection.
  async function runBind(kind) {
    listening = {type:kind};
    bindAbort = new AbortController();
    draw();
    try {
      const r = await fetch('/api/seat/bind/'+kind,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:bindAbort.signal});
      const v = await r.json();
      if (!r.ok) throw Error(v.error||'Device detection failed.');
      state = v;
    } catch(e) {
      if (e.name==='AbortError') { state = await api('seat/status').catch(()=>state); }
      else {
        state = await api('seat/status').catch(()=>state);
        listening = null; bindAbort = null;
        draw(e.message);
        return;
      }
    }
    listening = null; bindAbort = null;
    await loadDevices().catch(()=>{});
    draw();
  }

  async function handle(e) {
    const b = e.target.closest('button[data-seat]');
    if (!b) return;
    const a = b.dataset.seat;
    if (listening) { if (a==='stop') bindAbort?.abort(); return; }
    if (busy) { if (a==='stop') await post('stop').catch(err=>toast(err.message)); return; }
    busy = true;
    try {
      if (a.startsWith('bind/')) { busy = false; await runBind(a.slice(5)); return; }
      if (!state.config.setupComplete && step===3 && ['next','step','back','finish'].includes(a)) {
        const enabled = host.querySelector('#start-login')?.checked;
        if (enabled!==undefined && enabled!==state.config.autoStartEnabled) state = await post('autostart',{enabled});
      }
      if (['back','next','step'].includes(a)) {
        step = a==='step'?Number(b.dataset.index):step+(a==='next'?1:-1);
        state = await post('setup',{step,enabled:state.config.setupComplete});
      } else if (a==='finish'||a==='later') {
        if (state.testing) await post('stop');
        await post('setup',{step,enabled:a==='finish'});
        finish();
        return;
      } else if (a==='screen') {
        const s = screens[Number(b.dataset.index)];
        state = await post('monitors/select',{deviceName:s.isPrimary?null:s.deviceName});
      } else if (a==='refresh') {
        state = await api('seat/status');
      } else if (a==='sensitivity') {
        state = await post(a,{sensitivity:Number(host.querySelector('#seat-speed').value)});
      } else if (a==='pointer') {
        state = await post('pointer',{
          sensitivity:Number(host.querySelector('#seat-speed').value),
          curve:host.querySelector('#seat-curve').value,
          targetSlowdown:!!host.querySelector('#seat-slowdown').checked
        });
      } else {
        state = await post(a);
      }
      await loadDevices().catch(()=>{});
      screens = await api('seat/monitors');
      draw();
    } catch(err) {
      state = await api('seat/status').catch(()=>state);
      draw(err.message);
    } finally { busy = false; }
  }
  bridge?.addEventListener('message',e=>{ if (['stopped','trial-passed'].includes(e.data)) poll(); });
  return {render};
}

if (seat === 'assistant') {
  document.addEventListener('contextmenu',e => e.preventDefault());
  let trial;
  bridge?.addEventListener('message',({data})=>{
    if (!['routing','trial','released'].includes(data)) return;
    trial?.remove();
    if (data==='trial') {
      trial = document.createElement('dialog');
      trial.className = 'seat-dialog pointer-trial';
      trial.innerHTML = '<h2>Assistant pointer test</h2><p>Move the green pointer with the USB mouse and click below.</p><button class="primary">I can click here</button>';
      document.body.append(trial);
      trial.oncancel = e=>e.preventDefault();
      trial.querySelector('button').onclick = e => {
        if (e.isTrusted && e.detail > 0) bridge.postMessage({trialClick:true,x:e.clientX,y:e.clientY});
      };
      trial.showModal();
    }
  });

  // Keep form values, validation and change handlers. Use an HTML chooser for routed clicks.
  document.addEventListener('mousedown',e=>{
    const field = e.target.closest('select');
    if (!field || field.disabled) return;
    e.preventDefault();
    const dialog = document.createElement('dialog');
    dialog.className = 'seat-dialog';
    const list = document.createElement('div');
    list.className = 'stack';
    for (const item of field.options) {
      const choice = document.createElement('button');
      choice.textContent = item.text;
      choice.disabled = item.disabled;
      choice.className = item.selected?'primary':'';
      choice.onclick = () => {
        field.value = item.value;
        dialog.close();
        field.dispatchEvent(new Event('input',{bubbles:true}));
        field.dispatchEvent(new Event('change',{bubbles:true}));
      };
      list.append(choice);
    }
    const cancel = document.createElement('button');
    cancel.textContent = 'Cancel';
    cancel.onclick = ()=>dialog.close();
    list.append(cancel);
    dialog.append(list);
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
  },true);

  // Report visible interactive rects to the host for optional soft target slowdown.
  let lastRectsJson = '', rectTimer;
  function sendTargetRects() {
    if (!bridge) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const nodes = document.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[role="tab"],[role="option"]');
    const rects = [];
    for (const el of nodes) {
      if (rects.length >= 200) break;
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8 || r.right <= 0 || r.bottom <= 0 || r.left >= vw || r.top >= vh) continue;
      rects.push([Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]);
    }
    const json = JSON.stringify(rects);
    if (json !== lastRectsJson) {
      lastRectsJson = json;
      bridge.postMessage({targetRects: rects});
    }
  }
  function scheduleRects() { clearTimeout(rectTimer); rectTimer = setTimeout(sendTargetRects, 180); }
  window.addEventListener('resize', scheduleRects, {passive:true});
  window.addEventListener('scroll', scheduleRects, {passive:true, capture:true});
  new MutationObserver(scheduleRects).observe(document.documentElement, {childList:true, subtree:true, attributes:true, attributeFilter:['hidden','open','disabled','class']});
  setTimeout(sendTargetRects, 600);
}

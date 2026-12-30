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

export function createDeviceUI({api,esc,toast,finish}) {
  let host, state, screens, step, busy = false, watch;
  const titles = ['Check this PC','Arrange windows','Connect input','Finish setup'];
  const button = (action,label,primary=false,disabled=false) =>
    `<button type="button" data-seat="${action}" class="${primary?'primary':''}" ${disabled?'disabled':''}>${label}</button>`;
  const post = (action,body={}) => api('seat/'+action,'POST',body);

  async function render(el) {
    host = el;
    el.innerHTML = '<p class="muted">Checking this computer…</p>';
    try {
      [state,screens] = await Promise.all([api('seat/status'),api('seat/monitors')]);
      step = state.config.setupComplete ? 2 : state.config.setupStep;
      el.onclick = handle;
      draw();
    } catch(e) { el.textContent = e.message; }
  }

  function draw(message='') {
    if (!host?.isConnected) return;
    const {config:c,driver,assistantReady,running,testing,trialPassed,error} = state;
    const active = running && !testing;
    const mouse = c.assistantMouseHardwareId, keyboard = c.assistantKeyboardHardwareId;
    const display = screens.find(s=>s.deviceName===c.assistantMonitorDeviceName && !s.isPrimary);
    const layout = display ? 'Assistant on screen '+(screens.indexOf(display)+1) : 'Both windows on the main screen';
    const health = `<div class="seat-health ${driver.ready?'':'warning'}"><strong>${driver.ready?'Input driver ready':'Shared input mode'}</strong>
      <div>${esc(driver.message)}</div>${driver.ready?'':'<p>Both windows still work with ordinary input. Run setup again to repair the driver, then restart Windows if requested.</p>'}
      <details><summary>Diagnostic log</summary><code>${esc(driver.logPath)}</code></details></div>`;
    const pages = [
      `<h2>Set up the doctor and assistant windows</h2><p>Both accounts use one clinic database on this PC. You can change these choices later in Settings.</p>
       <p>${screens.length} display${screens.length===1?'':'s'} detected · Assistant ${assistantReady?'ready':'starting'}</p>${health}`,
      `<h2>Where should the assistant work?</h2><p>Use side by side on a laptop. Connect another screen whenever you’re ready.</p>
       <div class="seat-screens">${screens.map((s,i)=>`<button data-seat="screen" data-index="${i}" aria-pressed="${s===display||(!display&&s.isPrimary)}"><strong>${i+1}</strong>${s.isPrimary?'Side by side':'Assistant fullscreen'}<small>${s.bounds.width} × ${s.bounds.height} · ${Math.round(s.dpiScale*100)}%</small></button>`).join('')}</div>
       <div class="row">${button('monitors/identify','Identify screens')}${button('refresh','Refresh displays')}${button('relaunch-assistant','Restart assistant')}</div>`,
      `<h2>Assistant mouse and keyboard</h2>
       <p>Keep the touchpad and laptop keyboard for the doctor. A USB mouse is enough to try the assistant window today.</p>
       ${health}
       <div class="seat-line"><div><strong>Mouse</strong><small>${esc(mouse||'Use the external mouse')}</small></div>${button('bind/mouse',mouse?'Change mouse':'Detect mouse',!mouse,running||!driver.ready)}</div>
       <div class="seat-line"><div><strong>Keyboard · optional</strong><small>${esc(keyboard||'Skip until a second keyboard is connected')}</small></div>${button('bind/keyboard',keyboard?'Change keyboard':'Detect keyboard',false,running||!driver.ready)}</div>
       <div class="row"><label>Pointer speed<select id="seat-speed">${[.5,.75,1,1.25,1.5,2,3,4].map(v=>`<option ${c.cursorSensitivity===v?'selected':''} value="${v}">${v}×</option>`).join('')}</select></label>${button('sensitivity','Apply speed',false,running)}</div>
       <div class="seat-health"><strong>${testing?'Test in progress':active?'Routing enabled':trialPassed?'Mouse test passed':'Windows controls all devices'}</strong>
       <p>${testing?'Use the USB mouse to click the target in the assistant window within 30 seconds.':active?'Use the touchpad for this window.':'Test the pointer in the assistant window before enabling routing.'}</p>
       <div class="row">${running?button('stop','Stop routing',true):button('test','Test mouse',true,!driver.ready||!mouse||!assistantReady)}
       ${trialPassed&&!running?button('enable','Enable routing',true):''}${button('unbind-all','Unbind both',false,!mouse&&!keyboard)}</div>
       <small>Emergency stop · Ctrl + Alt + Shift + F12 or Release all input in the tray</small></div>`,
      `<h2>Your clinic is ready</h2><p>${layout}</p><p>${active?'Assistant input enabled':'Both windows use ordinary Windows input.'}</p>
       <label class="row"><input id="start-login" type="checkbox" ${c.autoStartEnabled?'checked':''}> Start with Windows</label>
       <p class="muted">Use the tray icon to open settings, release input, or restart the assistant window.</p>`
    ];
    host.innerHTML = `<section class="card stack seat-panel">
      <nav class="seat-progress" aria-label="Desktop setup">${titles.map((title,i)=>`<button data-seat="step" data-index="${i}" aria-current="${i===step?'step':'false'}">${i+1} · ${title}</button>`).join('')}</nav>
      ${state.warning?`<p class="flag">${esc(state.warning)}</p>`:''}
      ${pages[step]}
      <p role="status" class="seat-message">${esc(message||(!running&&error)||'')}</p>
      <div class="row between"><div class="row">${step?button('back','Back'):''}${button('later','Finish later')}</div>${step===3?button('finish','Open prescriptions',true):button('next','Next',true,testing)}</div>
    </section>`;
    clearTimeout(watch);
    if (running || !assistantReady) watch = setTimeout(poll,1000);
  }

  async function poll() {
    if (!host?.isConnected || busy) return;
    try {
      const fresh = await api('seat/status');
      if (fresh.running!==state.running || fresh.testing!==state.testing || fresh.assistantReady!==state.assistantReady) {
        state = fresh;
        draw();
      } else if (fresh.running || !fresh.assistantReady) watch = setTimeout(poll,1000);
    } catch(e) { toast(e.message); }
  }

  async function handle(e) {
    const b = e.target.closest('button[data-seat]');
    if (!b) return;
    const a = b.dataset.seat;
    if (busy) { if (a==='stop') await post('stop').catch(err=>toast(err.message)); return; }
    busy = true;
    try {
      if (step===3 && ['next','step','back','finish'].includes(a)) {
        const enabled = host.querySelector('#start-login').checked;
        if (enabled!==state.config.autoStartEnabled) state = await post('autostart',{enabled});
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
      } else {
        if (a.startsWith('bind/')) {
          host.innerHTML = `<section class="card stack"><h2>${a==='bind/mouse'?'Move the assistant mouse':'Press a key on the external keyboard'}</h2>
            <p>Listening for 10 seconds. Leave the doctor devices still.</p>${button('stop','Cancel')}</section>`;
        }
        state = await post(a);
      }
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
  const cursor = document.createElement('div');
  cursor.id = 'seat2-cursor';
  cursor.hidden = true;
  cursor.innerHTML = '<svg viewBox="0 0 24 30" width="24" height="30"><path d="M2 2v23l6-6 5 10 5-3-5-10h9Z" fill="#097a6b" stroke="white" stroke-width="2"/></svg>';
  document.body.append(cursor);
  let trial;
  bridge?.addEventListener('message',({data})=>{
    if (!['routing','trial','released'].includes(data)) return;
    cursor.hidden = data==='released';
    document.body.append(cursor);
    trial?.remove();
    if (data==='trial') {
      trial = document.createElement('dialog');
      trial.className = 'seat-dialog';
      trial.innerHTML = '<h2>Assistant pointer test</h2><p>Move the green pointer with the USB mouse and click below.</p><button class="primary">I can click here</button>';
      document.body.append(trial);
      trial.oncancel = e=>e.preventDefault();
      trial.querySelector('button').onclick = e => {
        if (e.isTrusted && e.detail > 0) bridge.postMessage({trialClick:true,x:e.clientX,y:e.clientY});
      };
      trial.showModal();
    }
  });
  document.addEventListener('mousemove',e=>{
    if (cursor.hidden) return;
    const top = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;
    if (cursor.parentNode !== top) top.append(cursor);
    cursor.style.transform = `translate3d(${e.clientX}px,${e.clientY}px,0)`;
  },true);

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
}

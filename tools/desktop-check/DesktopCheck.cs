using Microsoft.Web.WebView2.WinForms;
using System.Text.Json;

namespace MultiSeatHost.Forms;

// Compiled into the disposable desktop-check copy only.
public sealed partial class TrayManager
{
    private async Task CheckDesktop()
    {
        var report = Path.Combine(AppContext.BaseDirectory, "check-result.txt");
        void Evidence(string line) => File.AppendAllText(report, line + Environment.NewLine);
        var modelPath = Path.Combine(AppContext.BaseDirectory,"mouse-model.txt");
        var keepOpen = File.Exists(Path.Combine(AppContext.BaseDirectory,"keep-open.txt"));
        bool stayOpen = false;
        try
        {
            for (int i=0; i<150 && !(doctor.Ready && assistant?.Ready == true); i++) await Task.Delay(100);
            if (assistant is not { Ready:true } window || !doctor.Ready) throw new Exception("Both windows must load.");
            Evidence(driver.Ready ? "Driver context available" : "Shared input fallback");
            Evidence("Two WebViews loaded");
            if (File.Exists(modelPath))
            {
                if (!driver.Ready) throw new Exception(driver.Message);
                var expected = File.ReadAllText(modelPath).Trim();
                if (string.IsNullOrEmpty(expected)) throw new Exception("Expected mouse is missing.");
                var doctorCore = doctor.Controls.OfType<WebView2>().Single().CoreWebView2;
                var core = window.Controls.OfType<WebView2>().Single().CoreWebView2;
                await PrepareSignedInSeats(doctorCore, core);
                Evidence("Synthetic accounts initialized; both seats signed in");
                await doctorCore.ExecuteScriptAsync("location.reload()");
                await core.ExecuteScriptAsync("location.reload()");
                await Task.Delay(800);
                using var prompt = new Form { Text="Doc Clinic · USB mouse test", ClientSize=new Size(460,260),
                    StartPosition=FormStartPosition.CenterScreen, TopMost=true, MaximizeBox=false, MinimizeBox=false, FormBorderStyle=FormBorderStyle.FixedDialog };
                prompt.Controls.Add(new Label { Left=22,Top=20,Width=410,Height=170,Font=new Font("Segoe UI",11),
                    Text=keepOpen
                        ? "Both seats are already signed in for you.\n\n1. Use the touchpad to click Start.\n2. Immediately wiggle ONLY the USB mouse (10s window).\n3. Click the target in Assistant to enable live dual-cursor routing.\n\nStop routing anytime with Ctrl + Alt + Shift + F12."
                        : "Both seats are already signed in for you.\n\n1. Use the touchpad to click Start.\n2. Immediately wiggle ONLY the USB mouse (10s window).\n3. Move the green pointer to click the target in Assistant (30s window).\n\nStop early with Ctrl + Alt + Shift + F12." });
                prompt.Controls.Add(new Button { Text="Start", Left=310,Top=200,Width=120,Height=36, DialogResult=DialogResult.OK });
                prompt.Controls.Add(new Button { Text="Cancel", Left=175,Top=200,Width=120,Height=36, DialogResult=DialogResult.Cancel });
                if (prompt.ShowDialog(doctor) != DialogResult.OK) { Evidence("Cancelled"); return; }
                doctor.Text = "Wiggle the USB mouse now · Listening for 10 seconds";
                await Bind(false, CancellationToken.None);
                if (expected != "ANY" && config.Current.AssistantMouseHardwareId?.Contains(expected,StringComparison.OrdinalIgnoreCase) != true)
                    throw new Exception("Detected a different device. No routing started.");
                Evidence(expected == "ANY" ? "Mouse detected" : "Expected mouse detected");
                doctor.Text = "Use the green pointer in Assistant · Ctrl + Alt + Shift + F12 to release";
                core.WebMessageReceived += (_,args) =>
                {
                    var message = args.WebMessageAsJson;
                    if (message.Contains("trialClick") || message.Contains("mouseCheck")) Evidence(message);
                };
                await core.ExecuteScriptAsync("""
                    for(const type of ['mousedown','mouseup','click']) {
                      document.addEventListener(type,e=>{
                        const b=document.querySelector('dialog.seat-dialog[open] button');
                        if(!b) return;
                        const r=b.getBoundingClientRect();
                        window.chrome.webview.postMessage({mouseCheck:type, target:e.target===b,
                          trusted:e.isTrusted, detail:e.detail, x:e.clientX,y:e.clientY,
                          inside:e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom});
                      },true);
                    }
                    """);
                window.TrialClicked += () => Evidence("Click accepted by host");
                Start(true);
                for (int i=0; i<320 && trial.Enabled; i++) await Task.Delay(100);
                if (!trialPassed) throw new Exception(router.LastError ?? "Test ended without a routed target click.");
                Evidence("Physical USB mouse click reached the assistant target");
                if (keepOpen)
                {
                    Start(false);
                    doctor.Text = "Doc Clinic · Doctor (live synthetic test) · Ctrl + Alt + Shift + F12 releases USB mouse";
                    Evidence("Live dual-cursor routing enabled; windows kept open");
                    stayOpen = true;
                }
            }
            else if (keepOpen)
            {
                var doctorCore = doctor.Controls.OfType<WebView2>().Single().CoreWebView2;
                var core = window.Controls.OfType<WebView2>().Single().CoreWebView2;
                await PrepareSignedInSeats(doctorCore, core);
                Evidence("Synthetic accounts initialized; both seats signed in");
                await doctorCore.ExecuteScriptAsync("location.reload()");
                await core.ExecuteScriptAsync("location.reload()");
                doctor.Text = "Doc Clinic · Doctor (live synthetic test · shared input)";
                Evidence("Windows kept open in shared input mode");
                stayOpen = true;
            }
            else
            {
                var view = window.Controls.OfType<WebView2>().Single().CoreWebView2;
                bool clicked = false;
                window.TrialClicked += () => clicked = true;
                window.Notify("trial");
                await Task.Delay(500);
                var pos = await view.ExecuteScriptAsync("(()=>{const b=document.querySelector('dialog.seat-dialog[open] button'); if(!b)return null; const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()");
                var point = JsonSerializer.Deserialize<double[]>(pos) ?? throw new Exception("Target missing.");
                double x=point[0], y=point[1];
                await window.Dispatch("Input.dispatchMouseEvent",new { type="mouseMoved", x,y,buttons=0 });
                await window.Dispatch("Input.dispatchMouseEvent",new { type="mousePressed",x,y,button="left",buttons=1,clickCount=1 });
                await window.Dispatch("Input.dispatchMouseEvent",new { type="mouseReleased",x,y,button="left",buttons=0,clickCount=1 });
                for (int i=0;i<30 && !clicked;i++) await Task.Delay(100);
                if (!clicked) throw new Exception("No target click from CDP.");
                Evidence("Assistant received a synthetic CDP click");
                window.Notify("released");
                await ExerciseClinic(doctor.Controls.OfType<WebView2>().Single().CoreWebView2,view);
                Evidence("Separate logins, doctor-only controls, issue, assistant pack and backup passed");
            }
            Evidence("PASS");
        }
        catch (Exception e) { Evidence("FAILED " + e.Message); }
        finally { if (!stayOpen) { Stop(); ExitThread(); } }
    }

    private static async Task<JsonElement> RunApi(Microsoft.Web.WebView2.Core.CoreWebView2 view, string body)
    {
        await view.ExecuteScriptAsync("""
            window.checkResult = null;
            (async () => {
                async function call(path, data, expected = 200) {
                    const res = await fetch('/api/'+path, data === undefined ? {} : {
                      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)
                    });
                    if (res.status !== expected) throw Error(path+' returned '+res.status);
                    return res.json();
                }
            """ + body + """
            })().then(value=>window.checkResult={value},err=>window.checkResult={error:err.message});
            """);
        for (var i=0; i<100; i++)
        {
            await Task.Delay(100);
            var answer = JsonSerializer.Deserialize<JsonElement>(await view.ExecuteScriptAsync("window.checkResult"));
            if (answer.ValueKind != JsonValueKind.Object) continue;
            if (answer.TryGetProperty("error",out var error)) throw new Exception(error.GetString());
            return answer.GetProperty("value");
        }
        throw new TimeoutException("Clinic check timed out.");
    }

    private static async Task PrepareSignedInSeats(Microsoft.Web.WebView2.Core.CoreWebView2 doctorView,
        Microsoft.Web.WebView2.Core.CoreWebView2 assistantView)
    {
        await RunApi(doctorView,"""
            if (!(await call('setup')).required) throw Error('A fresh isolated database is required.');
            await call('setup',{doctor:'SyntheticDoctor1',assistant:'SyntheticAssistant1'});
            await call('login',{role:'doctor',password:'SyntheticDoctor1'});
            if ((await call('me')).role !== 'doctor') throw Error('Doctor login');
            await call('seat/setup',{step:3,enabled:false});

            const medDefs = [
              {brand:'Dolo-Demo',generic:'Paracetamol',strength:'650 mg',form:'Tablet',unit:'tablet',aliases:'para,pcm,fever'},
              {brand:'Amox-Demo',generic:'Amoxicillin',strength:'500 mg',form:'Capsule',unit:'capsule',aliases:'amox,antibiotic'},
              {brand:'Pantop-Demo',generic:'Pantoprazole',strength:'40 mg',form:'Tablet',unit:'tablet',aliases:'pan,acidity,gas'},
              {brand:'Cetz-Demo',generic:'Cetirizine',strength:'10 mg',form:'Tablet',unit:'tablet',aliases:'cet,allergy,cold'},
              {brand:'ORS-Demo',generic:'Oral Rehydration Salts',strength:'21.8 g',form:'Sachet',unit:'sachet',aliases:'ors,electrolyte'},
              {brand:'CoughSyp-Demo',generic:'Dextromethorphan',strength:'10 mg/5 ml',form:'Syrup',unit:'bottle',aliases:'cough,syp,liquid'},
              {brand:'TearDrop-Demo',generic:'Carboxymethylcellulose',strength:'0.5%',form:'Eye Drops',unit:'bottle',aliases:'eye,drops,dry'},
              {brand:'Mupiro-Demo',generic:'Mupirocin',strength:'2%',form:'Ointment',unit:'tube',aliases:'oint,wound,skin'},
              {brand:'Hydro-Demo',generic:'Hydrocortisone',strength:'1%',form:'Cream',unit:'tube',aliases:'cream,rash,itch'},
              {brand:'PainGel-Demo',generic:'Diclofenac',strength:'1%',form:'Gel',unit:'tube',aliases:'gel,pain,muscle'},
              {brand:'CefInj-Demo',generic:'Ceftriaxone',strength:'1 g',form:'Injection',unit:'vial',aliases:'inj,iv,im'},
              {brand:'Salbu-Demo',generic:'Salbutamol',strength:'100 mcg',form:'Inhaler',unit:'inhaler',aliases:'asthma,puff,mdi'},
              {brand:'Nasal-Demo',generic:'Oxymetazoline',strength:'0.05%',form:'Nasal Spray',unit:'bottle',aliases:'spray,nose,blocked'},
              {brand:'Relief-Demo',generic:'Lidocaine',strength:'5%',form:'Patch',unit:'patch',aliases:'patch,local'}
            ];
            const seededMeds = {};
            for (const m of medDefs) {
              const saved = await call('medicines', m);
              seededMeds[m.brand] = saved.id;
            }

            const patientDefs = [
              {name:'Demo Aarav Sharma',age:35,dob:'1991-04-12',phone:'00000-10001',address:'MG Road, Pune',notes:'Synthetic test patient (no real data)'},
              {name:'Demo Aarav Singh',age:29,dob:'1997-08-19',phone:'00000-10006',address:'FC Road, Pune',notes:'Synthetic same-first-name test patient'},
              {name:'Demo Meera Patel',age:41,dob:'1985-09-23',phone:'00000-10002',address:'Park Street, Mumbai',notes:'Synthetic test patient · seasonal allergy'},
              {name:'Demo Rohan Verma',age:8,dob:'2018-02-15',phone:'00000-10003',address:'Hill View, Nashik',notes:'Synthetic paediatric test patient'},
              {name:'Demo Kavita Nair',age:54,dob:'1972-11-08',phone:'00000-10004',address:'Lake Road, Kochi',notes:'Synthetic follow-up test patient'},
              {name:'Demo Kabir Joshi',age:25,dob:'2001-07-30',phone:'00000-10005',address:'Station Road, Surat',notes:'Synthetic test patient'}
            ];
            const seededPatients = [];
            for (const p of patientDefs) {
              seededPatients.push(await call('patients', p));
            }
            const visit1 = await call('visits', {patientId:seededPatients[0].id,label:'Demo clinic visit 1'});
            const visit2 = await call('visits', {patientId:seededPatients[1].id,label:'Demo clinic visit 2'});

            await call('prescriptions',{
              key:'seed-rx-1',
              patient:seededPatients[0].name,
              visitId:visit1.id,
              items:[
                {medicineId:seededMeds['Dolo-Demo'],dose:'1',route:'',frequency:'1-0-1 · Morning, Night',duration:'5 days',quantity:10,instructions:'After meal'},
                {medicineId:seededMeds['CoughSyp-Demo'],dose:'5 ml',route:'',frequency:'1-1-1 · Morning, Noon, Night',duration:'5 days',quantity:1,instructions:'Shake well · After meal'},
                {medicineId:seededMeds['Mupiro-Demo'],dose:'',route:'',frequency:'1-0-1 · Morning, Night',duration:'7 days',quantity:1,instructions:'External use only · Apply thinly'}
              ]
            });
            await call('prescriptions',{
              key:'seed-rx-2',
              patient:seededPatients[1].name,
              visitId:visit2.id,
              items:[
                {medicineId:seededMeds['Pantop-Demo'],dose:'1',route:'',frequency:'1-0-0 · Morning',duration:'7 days',quantity:7,instructions:'Empty stomach'},
                {medicineId:seededMeds['Nasal-Demo'],dose:'2 sprays',route:'',frequency:'1-0-1 · Morning, Night',duration:'5 days',quantity:1,instructions:'At bedtime'},
                {medicineId:seededMeds['Salbu-Demo'],dose:'2 puffs',route:'',frequency:'SOS (As needed)',duration:'14 days',quantity:1,instructions:'Rinse mouth after'}
              ]
            });
            return true;
            """);
        await RunApi(assistantView,"""
            await call('login',{role:'assistant',password:'SyntheticAssistant1'});
            if ((await call('me')).role !== 'assistant') throw Error('Assistant login');
            return true;
            """);
    }

    private static async Task ExerciseClinic(Microsoft.Web.WebView2.Core.CoreWebView2 doctorView,
        Microsoft.Web.WebView2.Core.CoreWebView2 assistantView)
    {
        // Use each window's own authenticated HTTP path, never a test back door.
        static Task<JsonElement> Run(Microsoft.Web.WebView2.Core.CoreWebView2 view, string body) => RunApi(view, body);

        var rx = await Run(doctorView,"""
            if (!(await call('setup')).required) throw Error('A fresh isolated database is required.');
            await call('setup',{doctor:'SyntheticDoctor1',assistant:'SyntheticAssistant1'});
            await call('login',{role:'doctor',password:'SyntheticDoctor1'});
            if ((await call('me')).role !== 'doctor') throw Error('Doctor login');
            await call('seat/setup',{step:1,enabled:false});
            if (!(await call('seat/monitors')).length) throw Error('Missing primary screen');
            const med = await call('medicines',{brand:'Demo',strength:'10 mg',form:'Tablet',unit:'tablet'});
            const issued = await call('prescriptions',{key:'smoke',patient:'Synthetic check',items:[
              {medicineId:med.id,dose:'one',route:'test',frequency:'test',duration:'test',quantity:2}
            ]});
            return issued.id;
            """);
        await Run(assistantView,"""
            await call('me',undefined,401);
            await call('login',{role:'assistant',password:'SyntheticAssistant1'});
            await call('seat/status',undefined,403);
            const [rx] = await call('prescriptions');
            const ref = {id:rx.id,version:rx.version};
            await call('check',{...ref,line:rx.current.items[0].line,checked:true});
            if ((await call('pack',ref)).status !== 'packed') throw Error('Pack failed');
            return true;
            """);
        var packed = await Run(doctorView,"""
            if ((await call('me')).role !== 'doctor') throw Error('Seat collision');
            const [rx] = await call('prescriptions?history=1');
            if (rx.status !== 'packed') throw Error('History mismatch');
            await call('backup',{});
            return rx.id;
            """);
        if (rx.GetString() != packed.GetString()) throw new Exception("Prescription mismatch.");
    }
}

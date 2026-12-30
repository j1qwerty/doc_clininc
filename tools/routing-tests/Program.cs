using System.Reflection;
using System.Text.Json;
using MultiSeatHost.Services;

var service = new InputRouterService();
var type = typeof(InputRouterService);
var strokeType = type.GetNestedType("Stroke", BindingFlags.NonPublic)!;
int passed = 0;
void Check(bool condition, string name) { if (!condition) throw new Exception("FAIL: " + name); passed++; Console.WriteLine("PASS " + name); }
object Stroke(ushort code=0, ushort state=0, int rolling=0, int x=0, int y=0) {
    object s = Activator.CreateInstance(strokeType)!;
    void Set(string name, object value) => strokeType.GetField(name)!.SetValue(s, value);
    Set("KeyCode", code); Set("KeyState", state); Set("State", code); Set("Rolling", rolling); Set("X", x); Set("Y", y); return s;
}
object Call(string name, params object[] args) => type.GetMethod(name, BindingFlags.NonPublic | BindingFlags.Instance)!.Invoke(service,args)!;
var records = new List<(string Method, object Payload)>();
Task Send(string method, object payload) { records.Add((method,payload)); return Task.CompletedTask; }
JsonElement Json(object o) => JsonSerializer.SerializeToElement(o);
JsonElement Prop(object payload, string name) => Json(payload).GetProperty(name);

// Emergency chord is tracked independently per device; F12 requires the full chord on that same device.
bool Emergency(int device, object s) => (bool)Call("UpdateEmergency", device, s);
Check(!Emergency(1, Stroke(0x58)), "F12 alone is not emergency");
Check(!Emergency(1, Stroke(0x1d)), "left Ctrl alone is not emergency");
Check(!Emergency(2, Stroke(0x2a)), "other device Shift stays isolated");
Check(!Emergency(1, Stroke(0x38)), "Alt on device 1 with Shift on device 2 does not combine");
Check(!Emergency(1, Stroke(0x58)), "F12 on device 1 lacks its own Shift");
Check(!Emergency(1, Stroke(0x2a)), "same-device Shift alone does not trigger emergency");
Check(Emergency(1, Stroke(0x58)), "same-device Ctrl+Shift+Alt+F12 triggers emergency");
Check(!Emergency(3, Stroke(0x1d, 2)), "right Ctrl modifier recognized without completing chord");
Check(!Emergency(3, Stroke(0x36)), "right Shift modifier recognized without completing chord");
Check(!Emergency(3, Stroke(0x38, 2)), "right Alt with right Ctrl and Shift arms chord");
Check(Emergency(3, Stroke(0x58)), "right-side modifiers complete emergency chord on F12");

var sendMethod = (Func<string,object,Task>)Send;
var viewport = (Width: 800, Height: 600, Scale: 1d);
// Modifier state and keyboard text payload.
await (Task)Call("DispatchKey", Stroke(0x1d), sendMethod);
await (Task)Call("DispatchKey", Stroke(0x2a), sendMethod);
await (Task)Call("DispatchKey", Stroke(0x38), sendMethod);
var mods = (int)type.GetProperty("Modifiers", BindingFlags.NonPublic | BindingFlags.Instance)!.GetValue(service)!;
Check(mods == 11, "assistant modifiers encode Ctrl, Alt and Shift");
service.Dispose();
service = new InputRouterService();
records.Clear();
await (Task)Call("DispatchKey", Stroke(0x1e), sendMethod);
var key = records.Single();
Check(key.Method == "Input.dispatchKeyEvent", "keyboard event uses CDP key dispatch");
Check(Prop(key.Payload,"type").GetString()=="keyDown" && Prop(key.Payload,"text").GetString()=="a", "keyboard text payload");
Check(Prop(key.Payload,"modifiers").GetInt32()==0 && Prop(key.Payload,"code").GetString()=="KeyA", "keyboard payload carries modifier and code");
records.Clear();
await (Task)Call("DispatchKey", Stroke(0x1e,1), sendMethod);
Check(!Json(records.Single().Payload).TryGetProperty("text",out _), "keyUp omits text payload");

// Mouse movement uses scaled relative deltas and clamps to viewport bounds.
 type.GetField("pointerX", BindingFlags.NonPublic | BindingFlags.Instance)!.SetValue(service, 400d);
 type.GetField("pointerY", BindingFlags.NonPublic | BindingFlags.Instance)!.SetValue(service, 300d);
 type.GetField("sensitivity", BindingFlags.NonPublic | BindingFlags.Instance)!.SetValue(service, 1d);
records.Clear();
await (Task)Call("DispatchMouse", Stroke(x:12,y:-5), viewport, sendMethod);
var move=records.Single();
Check(Prop(move.Payload,"type").GetString()=="mouseMoved" && Prop(move.Payload,"x").GetDouble()==412 && Prop(move.Payload,"y").GetDouble()==295, "mouse movement updates centered pointer");
records.Clear();
await (Task)Call("DispatchMouse", Stroke(x:1000,y:1000), viewport, sendMethod);
var clamp=Json(records.Single().Payload);
Check(clamp.GetProperty("x").GetDouble()==799 && clamp.GetProperty("y").GetDouble()==599, "mouse movement clamps to viewport");

records.Clear();
await (Task)Call("DispatchMouse", Stroke(code:1), viewport, sendMethod);
var down=Json(records.Single().Payload);
Check(down.GetProperty("type").GetString()=="mousePressed" && down.GetProperty("button").GetString()=="left" && down.GetProperty("buttons").GetInt32()==1, "left button down payload");
records.Clear();
await (Task)Call("DispatchMouse", Stroke(code:2), viewport, sendMethod);
var up=Json(records.Single().Payload);
Check(up.GetProperty("type").GetString()=="mouseReleased" && up.GetProperty("buttons").GetInt32()==0, "left button up clears button state");
records.Clear();
await (Task)Call("DispatchMouse", Stroke(code:0x0400,rolling:120), viewport, sendMethod);
var wheel=Json(records.Single().Payload);
Check(wheel.GetProperty("type").GetString()=="mouseWheel" && wheel.GetProperty("deltaY").GetInt32()==-120 && wheel.GetProperty("deltaX").GetInt32()==0, "vertical wheel payload sign");
records.Clear();
await (Task)Call("DispatchMouse", Stroke(code:0x0800,rolling:unchecked((short)-80)), viewport, sendMethod);
var hwheel=Json(records.Single().Payload);
Check(hwheel.GetProperty("deltaX").GetInt32()==-80 && hwheel.GetProperty("deltaY").GetInt32()==0, "horizontal wheel payload");

// A pre-filled queue coalesces only adjacent movement positions and preserves button boundaries.
records.Clear();
var channelType=typeof(System.Threading.Channels.Channel);
var loop=type.GetMethod("DispatchLoopAsync",BindingFlags.NonPublic|BindingFlags.Instance)!;
var queuedType=type.GetNestedType("QueuedInput",BindingFlags.NonPublic)!;
var queuedCtor=queuedType.GetConstructors(BindingFlags.Instance|BindingFlags.Public|BindingFlags.NonPublic).Single(c=>c.GetParameters().Length==2);
object Queued(bool mouse, object stroke, double x=0, double y=0) {
    var item=queuedCtor.Invoke(new[]{(object)mouse,stroke});
    queuedType.GetProperty("X")!.SetValue(item,x);
    queuedType.GetProperty("Y")!.SetValue(item,y);
    return item;
}
var burst=channelType.GetMethods().Single(m=>m.Name=="CreateUnbounded" && m.IsGenericMethodDefinition && m.GetParameters().Length==0).MakeGenericMethod(queuedType).Invoke(null,null)!;
var writer=burst.GetType().GetProperty("Writer")!.GetValue(burst)!;
var tryWrite=writer.GetType().GetMethod("TryWrite")!;
tryWrite.Invoke(writer,new[]{Queued(true,Stroke(),10d,20d)});
tryWrite.Invoke(writer,new[]{Queued(true,Stroke(),30d,40d)});
tryWrite.Invoke(writer,new[]{Queued(true,Stroke(),100d,120d)});
tryWrite.Invoke(writer,new[]{Queued(true,Stroke(code:1),100d,120d)});
tryWrite.Invoke(writer,new[]{Queued(true,Stroke(),130d,140d)});
tryWrite.Invoke(writer,new[]{Queued(true,Stroke(),150d,160d)});
tryWrite.Invoke(writer,new[]{Queued(true,Stroke(code:2),150d,160d)});
writer.GetType().GetMethod("TryComplete",new[]{typeof(Exception)})!.Invoke(writer,new object?[]{null});
var burstTask=(Task)loop.Invoke(service,new[]{burst,(object)(Func<(int Width,int Height,double Scale)>)(()=>viewport),(object)sendMethod,CancellationToken.None})!;
await burstTask;
var burstEvents=records.Select(r=>Json(r.Payload)).ToArray();
Check(burstEvents.Length==4 && burstEvents[0].GetProperty("type").GetString()=="mouseMoved" && burstEvents[0].GetProperty("x").GetDouble()==100 && burstEvents[0].GetProperty("y").GetDouble()==120, "motion burst keeps newest absolute position before click");
Check(burstEvents[1].GetProperty("type").GetString()=="mousePressed" && burstEvents[1].GetProperty("x").GetDouble()==100 && burstEvents[1].GetProperty("y").GetDouble()==120, "click follows coalesced pre-click motion");
Check(burstEvents[2].GetProperty("type").GetString()=="mouseMoved" && burstEvents[2].GetProperty("x").GetDouble()==150 && burstEvents[2].GetProperty("y").GetDouble()==160, "motion after click coalesces up to release");
Check(burstEvents[3].GetProperty("type").GetString()=="mouseReleased" && burstEvents[3].GetProperty("x").GetDouble()==150 && burstEvents[3].GetProperty("y").GetDouble()==160, "release follows coalesced post-click motion");

// Cancellation closes the dispatch reader cleanly without invoking the callback.
var create=channelType.GetMethods().Single(m=>m.Name=="CreateUnbounded" && m.IsGenericMethodDefinition && m.GetParameters().Length==0).MakeGenericMethod(type.GetNestedType("QueuedInput",BindingFlags.NonPublic)!);
var channel=create.Invoke(null,null)!;
var tokenSource=new CancellationTokenSource(); tokenSource.Cancel();
var loopTask=(Task)loop.Invoke(service,new[]{channel, (object)(Func<(int Width,int Height,double Scale)>)(()=>viewport), (object)sendMethod, tokenSource.Token})!;
await loopTask;
Check(loopTask.IsCompletedSuccessfully,"dispatch loop honors cancellation");
service.Dispose();

// PointerCurve: parsing, curves, rolling velocity reset, sub-pixel accumulation and soft target slowdown.
Check(PointerCurve.ParseMode("linear") == PointerCurveMode.Linear, "PointerCurve parses linear");
Check(PointerCurve.ParseMode("natural") == PointerCurveMode.Natural, "PointerCurve parses natural");
Check(PointerCurve.ParseMode("epp") == PointerCurveMode.WindowsEpp, "PointerCurve parses epp");
Check(PointerCurve.ParseMode("unknown") == PointerCurveMode.WindowsEpp, "PointerCurve defaults unknown mode to epp");

var lin = new PointerCurve(PointerCurveMode.Linear, 1.5, targetSlowdown: false);
var (ldx1, ldy1) = lin.Apply(10, -4, 10);
var (ldx2, ldy2) = lin.Apply(10, -4, 12);
Check(Math.Abs(ldx1 - 15) < 0.01 && Math.Abs(ldy1 + 6) < 0.01 && Math.Abs(ldx2 - 15) < 0.01 && Math.Abs(ldy2 + 6) < 0.01, "Linear curve applies flat sensitivity");

var epp = new PointerCurve(PointerCurveMode.WindowsEpp, 1.0, targetSlowdown: false);
var (eppSlowX, _) = epp.Apply(1, 0, 10);
epp.Reset();
var (eppFastX, _) = epp.Apply(40, 0, 10);
Check(eppSlowX < 1.0 && eppFastX / 40.0 > eppSlowX, "Windows EPP slows tiny moves and accelerates flicks");

var nat = new PointerCurve(PointerCurveMode.Natural, 1.0, targetSlowdown: false);
double natSlowGain = nat.ComputeGain(0.05);
double natMidGain = nat.ComputeGain(1.5);
double natFastGain = nat.ComputeGain(50.0);
Check(natSlowGain < natMidGain && natMidGain < natFastGain && natFastGain <= 2.201, "Natural curve rises smoothly and stays capped");

var idleCurve = new PointerCurve(PointerCurveMode.WindowsEpp, 1.0, targetSlowdown: false);
idleCurve.Apply(40, 0, 10);
idleCurve.Apply(40, 0, 14);
var (afterIdleDx, _) = idleCurve.Apply(1, 0, 200); // > 80 ms gap resets velocity history
Check(afterIdleDx < 1.0, "Rolling velocity resets after idle gap");

var revCurve = new PointerCurve(PointerCurveMode.WindowsEpp, 1.0, targetSlowdown: false);
revCurve.Apply(40, 0, 10);
var (afterRevDx, _) = revCurve.Apply(-1, 0, 14); // direction reversal resets velocity history
Check(Math.Abs(afterRevDx) < 1.0, "Rolling velocity resets on direction reversal");

var subCurve = new PointerCurve(PointerCurveMode.Linear, 0.333, targetSlowdown: false);
double totalSub = 0;
for (int i = 0; i < 30; i++) totalSub += subCurve.Apply(1, 0, i * 8).Dx;
Check(Math.Abs(totalSub - 9.99) < 0.05, "Sub-pixel accumulation preserves fractional distance");

var slowCurve = new PointerCurve(PointerCurveMode.Linear, 1.0, targetSlowdown: true);
var (freeDx, _) = slowCurve.Apply(10, 0, 10, overTarget: false);
var (tgtDx, _) = slowCurve.Apply(10, 0, 18, overTarget: true);
Check(Math.Abs(freeDx - 10) < 0.01 && Math.Abs(tgtDx - 6) < 0.01, "Soft target slowdown scales motion over interactive targets");

Console.WriteLine($"All {passed} synthetic routing checks passed.");

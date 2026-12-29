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

// Cancellation closes the dispatch reader cleanly without invoking the callback.
var channelType=typeof(System.Threading.Channels.Channel);
var create=channelType.GetMethods().Single(m=>m.Name=="CreateUnbounded" && m.IsGenericMethodDefinition && m.GetParameters().Length==0).MakeGenericMethod(type.GetNestedType("QueuedInput",BindingFlags.NonPublic)!);
var channel=create.Invoke(null,null)!;
var tokenSource=new CancellationTokenSource(); tokenSource.Cancel();
var loop=type.GetMethod("DispatchLoopAsync",BindingFlags.NonPublic|BindingFlags.Instance)!;
var loopTask=(Task)loop.Invoke(service,new[]{channel, (object)(Func<(int Width,int Height,double Scale)>)(()=>viewport), (object)sendMethod, tokenSource.Token})!;
await loopTask;
Check(loopTask.IsCompletedSuccessfully,"dispatch loop honors cancellation");
service.Dispose();
Console.WriteLine($"All {passed} synthetic routing checks passed.");











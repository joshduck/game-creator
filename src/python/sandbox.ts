import boot from "@micropython/micropython-webassembly-pyscript/micropython.mjs?raw";
import binary from "@micropython/micropython-webassembly-pyscript/micropython.wasm?url";
import library from "./events.py?raw";

// An opaque sandbox owns the worker. Its inherited CSP permits local code and
// the in-memory WASM data URL only. No project data enters executable HTML.
const frameSource = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src blob:; connect-src data:"><script>
onmessage = event => {
 if(event.source!==parent || !event.ports.length)return;
 onmessage=null;
 const port=event.ports[0];
 const url=URL.createObjectURL(new Blob([event.data.source],{type:"text/javascript"}));
 const worker=new Worker(url);
 worker.onerror=e=>port.postMessage({failure:e.message||'Python worker failed to start'});
 worker.onmessage=e=>{
   if(typeof e.data==='string' && e.data.length<=200000)port.postMessage(e.data)
   else port.postMessage({failure:'Too much output in a single frame'})
 };
 port.onmessage=e=>{
   if(e.data===null){worker.terminate();URL.revokeObjectURL(url);return}
   worker.postMessage(e.data);
 };
 worker.postMessage(event.data.binary);
};
</script>`;

const runner = `
let execute;
self.onmessage=async event=>{
 try{
   if(!execute){
     const runtime=await loadMicroPython({heapsize:4194304,url:event.data,stdout:()=>{},stderr:()=>{}})
     runtime.runPython(${JSON.stringify(library)})
     execute=runtime.globals.get("run_frame")
     self.postMessage("ready")
   }else self.postMessage(execute(event.data))
 }catch(error){self.postMessage(JSON.stringify(String(error).slice(-512)))}
}
`;

export async function dataUrl(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw Error("Cannot load Python");
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}
export async function assets() {
  // A classic blob worker can be started by opaque origins in Safari and
  // Chromium. Keep the upstream runtime pinned and adapt only its ESM wrapper.
  const classic = boot
    .replace("export default _createMicroPythonModule;", "")
    .replace("export async function loadMicroPython", "async function loadMicroPython")
    .replaceAll("import.meta.url", "self.location.href");
  return {
    source: "(async()=>{" + classic + "\n" + runner + "\n})()",
    binary: await dataUrl(binary),
  };
}

export class Sandbox {
  private frame = document.createElement("iframe");
  private channel = new MessageChannel();
  private timer = 0;
  private stopped = false;
  private output: (value: string) => void = () => {};
  constructor(readonly fail: (message: string) => void) {}
  async launch(live: () => void, embedded?: Awaited<ReturnType<typeof assets>>) {
    const data = embedded ?? (await assets());
    if (this.stopped) return;
    const { port1, port2 } = this.channel;
    this.frame.hidden = true;
    this.frame.setAttribute("sandbox", "allow-scripts");
    this.frame.srcdoc = frameSource;
    this.frame.onload = () => this.frame.contentWindow?.postMessage(data, "*", [port2]);
    port1.onmessage = (e) => {
      clearTimeout(this.timer);
      if (this.stopped) return;
      if (typeof e.data !== "string") {
        this.fail(String(e.data?.failure));
        this.stop();
        return;
      }
      this.output(e.data);
    };
    this.output = (message) => {
      if (message === "ready") live();
      else this.fail(message);
    };
    this.timeout(15000);
    document.body.append(this.frame);
  }
  send(data: unknown, done: (result: string) => void) {
    this.output = done;
    this.timeout(1200);
    this.channel.port1.postMessage(JSON.stringify(data));
  }
  private timeout(ms: number) {
    this.timer = window.setTimeout(() => {
      this.stop();
      this.fail(
        ms > 2000
          ? "Python took too long to load."
          : "Python paused a long-running script. Check that your loops can finish.",
      );
    }, ms);
  }
  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.channel.port1.postMessage(null);
    this.channel.port1.close();
    this.frame.remove();
  }
}

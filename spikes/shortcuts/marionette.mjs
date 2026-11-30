// A minimal Marionette client: enough to install a temporary add-on and run
// scripts in Firefox's chrome (parent-process) context. Throwaway spike code.
import net from "node:net";

export async function connect(port, { timeoutMs = 30000 } = {}) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      return await open(port);
    } catch (e) {
      if (Date.now() > deadline) throw e;
      await new Promise(r => setTimeout(r, 300));
    }
  }
}

function open(port) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, "127.0.0.1");
    let buffer = "";
    let id = 0;
    let greeted = false;
    const pending = new Map();

    socket.on("error", reject);
    socket.on("data", chunk => {
      buffer += chunk.toString("utf8");
      for (;;) {
        const colon = buffer.indexOf(":");
        if (colon < 0) return;
        const length = Number(buffer.slice(0, colon));
        // Lengths count bytes; the messages here are ASCII-safe JSON.
        if (Buffer.byteLength(buffer.slice(colon + 1)) < length) return;
        const bytes = Buffer.from(buffer.slice(colon + 1));
        const body = bytes.subarray(0, length).toString("utf8");
        buffer = bytes.subarray(length).toString("utf8");
        const message = JSON.parse(body);
        if (!greeted) {
          greeted = true;
          resolve(client);
          continue;
        }
        const [, msgId, error, result] = message;
        const p = pending.get(msgId);
        pending.delete(msgId);
        if (error) p.reject(new Error(`${error.error}: ${error.message}`));
        else p.resolve(result);
      }
    });

    const client = {
      send(name, params = {}) {
        const msgId = ++id;
        const body = JSON.stringify([0, msgId, name, params]);
        socket.write(`${Buffer.byteLength(body)}:${body}`);
        return new Promise((res, rej) => pending.set(msgId, { resolve: res, reject: rej }));
      },
      async chrome(script, args = []) {
        // Scripts use top-level await; wrap them so Marionette gets a promise.
        const wrapped = `return (async function () {\n${script}\n}).apply(this, arguments);`;
        try {
          const result = await client.send("WebDriver:ExecuteScript", { script: wrapped, args });
          return result.value;
        } catch (e) {
          e.message += ` (script: ${script.trim().split("\n")[0]} args: ${JSON.stringify(args).slice(0, 120)})`;
          throw e;
        }
      },
      close() {
        socket.end();
      },
    };
  });
}

// A minimal WebDriver BiDi client: sends commands to Firefox over its
// WebSocket and returns their results. The harness needs no more than this,
// so the Firefox tests carry no WebDriver dependency (ARC-3).

type Message = {
  id?: number;
  type?: string;
  result?: unknown;
  error?: string;
  message?: string;
};

export class BiDi {
  #socket: WebSocket;
  #nextId = 1;
  #pending = new Map<number, (message: Message) => void>();

  private constructor(socket: WebSocket) {
    this.#socket = socket;
    socket.addEventListener("message", ({ data }) => {
      const message = JSON.parse(String(data)) as Message;
      if (message.id === undefined) return;
      this.#pending.get(message.id)?.(message);
      this.#pending.delete(message.id);
    });
    socket.addEventListener("close", () => {
      for (const reply of this.#pending.values()) {
        reply({ type: "error", error: "closed", message: "Firefox closed the connection" });
      }
      this.#pending.clear();
    });
  }

  /**
   * Connects to Firefox's WebDriver BiDi endpoint and opens a session with
   * the given capabilities.
   */
  static async connect(url: string, capabilities: object = {}): Promise<BiDi> {
    const socket = new WebSocket(`${url}/session`);
    await new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve, { once: true });
      socket.addEventListener("error", reject, { once: true });
    });
    const bidi = new BiDi(socket);
    await bidi.send("session.new", { capabilities });
    return bidi;
  }

  /** Sends one command and resolves with its result, or rejects with Firefox's error. */
  send<T = unknown>(method: string, params: object = {}): Promise<T> {
    const id = this.#nextId++;
    return new Promise<T>((resolve, reject) => {
      this.#pending.set(id, (message) => {
        if (message.type === "error") {
          reject(new Error(`${method}: ${message.error}: ${message.message}`));
        } else {
          resolve(message.result as T);
        }
      });
      this.#socket.send(JSON.stringify({ id, method, params }));
    });
  }

  close(): void {
    this.#socket.close();
  }
}

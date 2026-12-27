import { createServer } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Server } from "socket.io";
import { io as createClient, type Socket } from "socket.io-client";

describe("socket project rooms", () => {
  let httpServer: ReturnType<typeof createServer>;
  let io: Server;
  let port: number;
  let a: Socket;
  let b: Socket;

  beforeAll(async () => {
    httpServer = createServer();
    io = new Server(httpServer);
    io.on("connection", (socket) => socket.on("join", (room: string) => socket.join(room)));
    await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", () => resolve()));
    const address = httpServer.address();
    if (!address || typeof address === "string") throw new Error("socket test server has no port");
    port = address.port;
    a = createClient(`http://127.0.0.1:${port}`, { transports: ["websocket"] });
    b = createClient(`http://127.0.0.1:${port}`, { transports: ["websocket"] });
    await Promise.all([
      new Promise<void>((resolve) => a.on("connect", () => resolve())),
      new Promise<void>((resolve) => b.on("connect", () => resolve())),
    ]);
    a.emit("join", "project:a");
    b.emit("join", "project:b");
    await new Promise((resolve) => setTimeout(resolve, 30));
  });

  afterAll(async () => {
    a?.disconnect();
    b?.disconnect();
    await io?.close();
  });

  it("does not deliver one project room event to another project room", async () => {
    let bReceived = false;
    b.on("board:event", () => { bReceived = true; });
    const received = new Promise<Record<string, unknown>>((resolve) => a.once("board:event", resolve));
    io.to("project:a").emit("board:event", { projectId: "a" });
    await expect(received).resolves.toMatchObject({ projectId: "a" });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(bReceived).toBe(false);
  });
});

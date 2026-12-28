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
    io.on("connection", (socket) => socket.on("join", async (room: string, ack?: (value: { ok: boolean }) => void) => {
      const isMember = socket.handshake.query.member === "true";
      if (isMember && room === "project:a") { await socket.join(room); ack?.({ ok: true }); }
      else ack?.({ ok: false });
    }));
    await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", () => resolve()));
    const address = httpServer.address();
    if (!address || typeof address === "string") throw new Error("socket test server has no port");
    port = address.port;
    a = createClient(`http://127.0.0.1:${port}`, { transports: ["websocket"], query: { member: "true" } });
    b = createClient(`http://127.0.0.1:${port}`, { transports: ["websocket"], query: { member: "false" } });
    await Promise.all([
      new Promise<void>((resolve) => a.on("connect", () => resolve())),
      new Promise<void>((resolve) => b.on("connect", () => resolve())),
    ]);
    await new Promise<void>((resolve) => a.emit("join", "project:a", () => resolve()));
    await new Promise<void>((resolve) => b.emit("join", "project:a", () => resolve()));
    await new Promise((resolve) => setTimeout(resolve, 30));
  });

  afterAll(async () => {
    a?.disconnect();
    b?.disconnect();
    await io?.close();
  });

  it("does not deliver project events to a non-member", async () => {
    let bReceived = false;
    b.on("board:event", () => { bReceived = true; });
    const received = new Promise<Record<string, unknown>>((resolve) => a.once("board:event", resolve));
    io.to("project:a").emit("board:event", { projectId: "a" });
    await expect(received).resolves.toMatchObject({ projectId: "a" });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(bReceived).toBe(false);
  });
});

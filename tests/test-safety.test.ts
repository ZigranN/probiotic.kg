import { describe, expect, it } from "vitest";
import net from "node:net";

describe("test isolation", () => {
    it("blocks real socket connections", () => {
        const socket = new net.Socket();
        expect(() => socket.connect(443, "example.com")).toThrow("Network connections are forbidden in Vitest");
        socket.destroy();
    });

    it("blocks real fetch and does not inherit provider credentials", async () => {
        await expect(fetch("https://example.com")).rejects.toThrow("Network requests are forbidden in Vitest");
        expect(process.env.BLOB_READ_WRITE_TOKEN).toBeUndefined();
        expect(process.env.SMTP_PASSWORD).toBeUndefined();
        expect(process.env.OPENAI_API_KEY).toBeUndefined();
    });
});
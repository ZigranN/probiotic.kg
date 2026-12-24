import net from "node:net";
import dgram from "node:dgram";

// Test workers must never inherit configured production service credentials.
for (const name of Object.keys(process.env)) {
    if (/^(DATABASE_URL|DIRECT_URL|POSTGRES.*|BLOB_.*|SMTP_.*|OPENAI_.*|AUTH_SECRET|NEXTAUTH_SECRET|GOOGLE_CLIENT_.*|RECAPTCHA_SECRET_KEY)$/i.test(name)) {
        delete process.env[name];
    }
}
process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:1/test?connect_timeout=1";
process.env.DIRECT_URL = process.env.DATABASE_URL;

// A test that forgets to mock a provider must fail rather than contact it.
net.Socket.prototype.connect = function () {
    throw new Error("Network connections are forbidden in Vitest");
} as typeof net.Socket.prototype.connect;
dgram.Socket.prototype.send = function () {
    throw new Error("Network connections are forbidden in Vitest");
} as typeof dgram.Socket.prototype.send;
globalThis.fetch = async () => { throw new Error("Network requests are forbidden in Vitest"); };
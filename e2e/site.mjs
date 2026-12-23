// Serves the built site for the emulator, with a switch (port 3999) that takes it off the air.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
let child;
const on = () => (child ??= spawn("node", ["node_modules/next/dist/bin/next", "start", "-p", "3000"], { stdio: "inherit" }));
const off = () => { child?.kill("SIGKILL"); child = undefined; };
on();
createServer((q, r) => { (q.url === "/off" ? off : on)(); r.end("ok"); }).listen(3999, "127.0.0.1");

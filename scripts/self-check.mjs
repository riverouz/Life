delete process.env.DATABASE_URL;
process.env.NODE_ENV = "production";

const { run } = await import("./self-check-run.ts");
await run();

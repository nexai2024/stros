import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "./contract.d.js";
import contractJson from "./contract.json" with { type: "json" };

export const contract = contractFromJson<Contract>(contractJson);

function createDb() {
  const url = process.env["DATABASE_URL"];

  // A missing URL must not crash the Worker isolate at import time. Use an
  // unreachable placeholder so the route returns a normal error instead.
  if (!url) {
    console.error(
      "DATABASE_URL is not set. Add it in Sites → Secrets. Database routes will fail."
    );
  }

  return postgres({
    contract,
    url: url ?? "postgresql://unset:unset@127.0.0.1:1/unset",
  });
}

// Infer the client type from the emitted contract. ReturnType<typeof postgres>
// would fall back to the default (empty) contract generic and erase all model
// typing.
type DbClient = ReturnType<typeof createDb>;

// Singleton — prevents multiple connections during Next.js hot reload in dev,
// while automatically refreshing if contract.json was re-emitted.
const currentHash = contractJson.storage?.storageHash ?? "";
const globalForDb = globalThis as unknown as {
  _db: DbClient | undefined;
  _dbHash: string | undefined;
};

export const db: DbClient =
  globalForDb._db && globalForDb._dbHash === currentHash
    ? globalForDb._db
    : createDb();

if (process.env.NODE_ENV !== "production") {
  globalForDb._db = db;
  globalForDb._dbHash = currentHash;
}

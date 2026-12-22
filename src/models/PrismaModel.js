import { AsyncLocalStorage } from "node:async_hooks";
import { Prisma, PrismaClient } from "@prisma/client";

const client = new PrismaClient();
const transactions = new AsyncLocalStorage();

// Nested services join the caller's transaction. Only its owner commits or rolls back.
export async function withTransaction(tx, work, options) {
  const active = transactions.getStore();
  if (active) {
    if (tx && tx !== active) throw new Error("Conflicting Prisma transactions");
    return work(active);
  }
  if (tx) return transactions.run(tx, work, tx);
  return client.$transaction((current) => transactions.run(current, work, current), options);
}

function transaction(work, options) {
  if (typeof work === "function") return withTransaction(undefined, work, options);
  if (transactions.getStore()) throw new Error("Cannot start a batch inside an interactive transaction");
  return client.$transaction(work, options);
}

// Models and TableConfig capture delegates at import time. Resolve their methods
// in the current async context so concurrent requests never share a transaction.
const delegates = new Map();
for (const name of Object.values(Prisma.ModelName)) {
  const key = name[0].toLowerCase() + name.slice(1);
  delegates.set(key, new Proxy(client[key], {
    get(model, property) {
      const tx = transactions.getStore();
      return (tx ? tx[key] : model)[property];
    },
  }));
}

const ps = new Proxy(client, {
  get(target, key) {
    if (key === "$transaction") return transaction;
    if (delegates.has(key)) return delegates.get(key);
    const current = transactions.getStore() || target;
    const value = current[key];
    return typeof value === "function" ? value.bind(current) : value;
  },
});

export default ps;

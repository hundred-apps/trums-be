import { client } from "@prisma/client";
import ps, { withTransaction } from "../src/models/PrismaModel";
import BanksModel from "../src/models/BankModel";
import { ServiceBanks } from "../src/services/Banks";
import { HelperDeleteFiles, HelperGetFiles } from "../src/helper/HelperFiles";

jest.mock("@prisma/client", () => {
  const client = {
    banks: { findUnique: jest.fn() },
    files: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  return {
    client,
    Prisma: { ModelName: { banks: "banks", files: "files" } },
    PrismaClient: jest.fn(() => client),
  };
});

function makeTransaction(id) {
  return {
    banks: {
      findUnique: jest.fn(async () => ({ unique_id: id })),
      upsert: jest.fn(async () => ({ unique_id: id })),
    },
    files: { findMany: jest.fn(async () => []), delete: jest.fn() },
    logs: { create: jest.fn(async () => ({})) },
  };
}

beforeEach(() => {
  jest.resetAllMocks();
  client.$transaction.mockImplementation((work) => work(makeTransaction("primary")));
});

test("overlapping requests use their own transaction even with models imported before the request", async () => {
  const first = makeTransaction("first");
  const second = makeTransaction("second");
  client.$transaction.mockImplementationOnce((work) => work(first)).mockImplementationOnce((work) => work(second));
  let resume;
  const paused = new Promise((resolve) => { resume = resolve; });
  const one = ps.$transaction(async () => {
    await paused;
    return BanksModel.findUnique();
  });
  const two = ps.$transaction(async () => {
    resume();
    await Promise.resolve();
    return ps.banks.findUnique();
  });

  expect(await Promise.all([one, two])).toEqual([{ unique_id: "first" }, { unique_id: "second" }]);
  expect(client.banks.findUnique).not.toHaveBeenCalled();
  await BanksModel.findUnique();
  expect(client.banks.findUnique).toHaveBeenCalledTimes(1);
});

test("a nested service uses one connection for reads, writes, logs and file helpers", async () => {
  await ps.$transaction(async (tx) => {
    await new ServiceBanks({ unique_id: "primary", bank_name: "Test" }).upsert(tx);
    await HelperGetFiles("catalogues", "primary");
    await HelperDeleteFiles("catalogues", "primary", tx);
    await ps.$transaction(async (nested) => expect(nested).toBe(tx));
    expect(tx.banks.findUnique).toHaveBeenCalledTimes(2);
    expect(tx.banks.upsert).toHaveBeenCalledTimes(1);
    expect(tx.logs.create).toHaveBeenCalled();
    expect(tx.files.findMany).toHaveBeenCalledTimes(2);
  });
  expect(client.$transaction).toHaveBeenCalledTimes(1);
  expect(client.banks.findUnique).not.toHaveBeenCalled();
  expect(client.files.findMany).not.toHaveBeenCalled();
});

test("errors reach the owner and the next query runs outside the failed transaction", async () => {
  const failure = new Error("rollback");
  const run = ps.$transaction(async () => {
    await withTransaction(undefined, async () => { throw failure; });
  }, { timeout: 15000 });
  await expect(run).rejects.toBe(failure);
  expect(client.$transaction).toHaveBeenCalledWith(expect.any(Function), { timeout: 15000 });
  await BanksModel.findUnique();
  expect(client.banks.findUnique).toHaveBeenCalledTimes(1);
});

test("an explicitly supplied transaction needs no new connection", async () => {
  const tx = makeTransaction("external");
  await withTransaction(tx, async () => {
    expect(await BanksModel.findUnique()).toEqual({ unique_id: "external" });
    await expect(withTransaction(makeTransaction("other"), jest.fn())).rejects.toThrow("Conflicting");
  });
  expect(client.$transaction).not.toHaveBeenCalled();
});

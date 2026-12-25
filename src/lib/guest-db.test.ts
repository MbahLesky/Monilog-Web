import { beforeEach, describe, expect, it } from "vitest";
import { accountsRepository } from "@/db/repositories/accounts-repository";
import { categoriesRepository } from "@/db/repositories/categories-repository";
import { transactionsRepository } from "@/db/repositories/transactions-repository";
import { transfersRepository } from "@/db/repositories/transfers-repository";
import { saveGuestMode } from "@/lib/guest-db";
import { useAuthStore } from "@/store/auth-store";

// The very same code signed-in people use, with nothing but this browser behind it.
describe("without an account", () => {
  beforeEach(() => {
    localStorage.clear();
    saveGuestMode(true);
    useAuthStore.setState({ status: "signed_out", isGuest: true, user: null });
  });

  it("starts with accounts and categories", async () => {
    expect((await accountsRepository.listActive()).map((account) => account.name)).toContain("Cash");
    expect((await categoriesRepository.listByType("expense")).length).toBeGreaterThan(0);
  });

  it("records, changes, moves and deletes money", async () => {
    const [cash, bank] = await accountsRepository.listActive();
    const balanceOf = async (id: string) =>
      (await accountsRepository.listWithBalances()).find((account) => account.id === id)?.currentBalance;

    await accountsRepository.setCurrentBalances([{ id: cash.id, balance: 10000 }]);
    await transactionsRepository.createTransaction({
      amount: 2500,
      type: "expense",
      accountId: cash.id,
      categoryId: null,
      description: "Taxi",
      transactionDate: "2026-12-23"
    });
    expect(await balanceOf(cash.id)).toBe(7500);

    // What the person has now stays true, whatever was recorded before.
    await accountsRepository.setCurrentBalances([{ id: cash.id, balance: 8000 }]);
    expect(await balanceOf(cash.id)).toBe(8000);

    await transfersRepository.createTransfer({
      fromAccountId: cash.id,
      toAccountId: bank.id,
      amount: 5000,
      sourceFee: 100,
      destinationFee: 0,
      transferDate: "2026-12-23",
      description: ""
    });
    expect(await balanceOf(cash.id)).toBe(2900);
    expect(await balanceOf(bank.id)).toBe(5000);

    const [taxi] = await transactionsRepository.listActive();
    await transactionsRepository.softDelete(taxi.id);
    expect(await balanceOf(cash.id)).toBe(5400);
  });
});

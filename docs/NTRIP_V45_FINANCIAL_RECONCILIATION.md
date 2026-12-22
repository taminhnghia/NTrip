# NTrip V4.5.0 Financial Reconciliation

`reconcilePlatformFinancials()` in `src/services/v45OneCoreService.ts` runs live inside Admin Control Tower (`/admin`) and verifies:
1. `sum(subOrders.allocatedChargeVnd) === masterOrder.totalChargesVnd` for every master order.
2. `sum(SERVICE_CHARGE + EXTENSION_CHARGE + EXTRA_CHARGE + TAX + FEE) === sum(subOrders.allocatedChargeVnd)`.
3. `ledgerCollectedVnd === sum(subOrders.allocatedCollectedVnd)` and `ledgerRefundedVnd === sum(subOrders.allocatedRefundedVnd)`.
4. `commissionOriginalVnd - commissionReversedVnd === commissionRemainingVnd`.

Discounts are distributed across provider sub-orders using largest-remainder integer-VND allocation (`allocateDiscountProportionally`) so net sub-order charges always reconcile strictly to discounted master totals and `SERVICE_CHARGE` ledger entries.

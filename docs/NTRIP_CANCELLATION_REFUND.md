# NTrip Cancellation & Refund Engine (V1.5.0)

Source: `src/services/bookingFinancialEngine.ts`, `src/stores/useFlexibleStayStore.ts`

- **Quote Preview Before Commit**: `previewCancellationQuote` exposes `amountPaidVnd`, `cancellationFeeVnd`, `nonRefundableChargesVnd`, `estimatedRefundVnd`, `remainingOutstandingVnd`, and `processingTimeLabel` before the user confirms cancellation.
- **Refund Cap**: `estimatedRefundVnd` is strictly capped at `min(collectedAmountVnd, chargeAmountVnd - cancellationFeeVnd)`.
- **Truthful Pending Refunds**: Cancelling a paid booking or refundable add-on creates a `RefundRecord` with `status: 'REQUESTED'` and a `PENDING` `REFUND_REQUEST` ledger entry—never instantly marking it `REFUNDED`.
- **Single Add-on Cancel**: Reverses the add-on charge first and creates a pending refund only when `customerCreditVnd > 0` (preventing phantom refunds on unpaid add-ons).
- **Demo Notice**: Refunds are simulated client-side with an interactive step advancer in `MyStayDetailPage`. No real bank/card refunds occur.

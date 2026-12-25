# NTrip V6.2.0 — Business Process Matrix

| Process | Industry | Trigger | Core Guard / Engine | Demo Persistence | Production Backend Status |
| --- | --- | --- | --- | --- | --- |
| Menu customization & pre-order | Coffee | Add cup with modifiers | `validateAndPriceMenuLine` (stable IDs, stock/qty/dup/unknown checks) | Zustand local demo store | `NOT CONFIGURED` |
| Table booking & collision check | Restaurant | Select date/time/party | `findAvailableDiningTable` (opening hours incl. midnight wrap + half-open overlap + deposit split) | Zustand local demo store | `NOT CONFIGURED` |
| Spa appointment scheduling | Wellness | Select treatment/staff/room/time | `checkSpaAppointmentAvailability` (staff + room + requiredEquipment + midnight-crossing buffers) | Zustand local demo store | `NOT CONFIGURED` |
| Workshop seat booking & waitlist | Workshop | Select date/time/participants | `checkWorkshopSession` (CONFIRMED + active HOLD seats counted; expired holds ignored) | Zustand local demo store | `NOT CONFIGURED` |
| Local retail order | Local Retail | Select qty + pickup/local delivery | `outOfStock` guard disables checkout; rule-based fee (`calculateRuleBasedPrice`) | Marketplace cart | `NOT CONFIGURED` |
| Single-use ticket redemption | Ticket | Scan/validate ticket | `evaluateTicketRedemption` rejects `USED`, `EXPIRED`, `CANCELLED` | Unit-tested rule | `NOT CONFIGURED` |
| Package bundle booking | Package | Select date & travellers | Rule-based `per_package` pricing & deposit split | Marketplace cart | `NOT CONFIGURED` |
| Multi-service checkout & refund | Cross-industry | Checkout / cancel | V6.1.0 atomic RPC (`0007`) + `refundStateMachine` | Demo simulated / SQL authored | `NOT CONFIGURED` |
| Partner location pinning | All venues/stays | Pick on map or enter lat/lng | `PropertyLocationPicker` + `validateLatLng` | Client state | `NOT CONFIGURED` |

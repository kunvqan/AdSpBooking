# Booking test plan

The booking test additions run in the existing MySQL and Redis integration-test
environment. `npm run test:bookings` runs these tests with the existing booking
integration suites; `npm run test:api` and CI's `npm run test:cov` include them
as well.

## White-box cases

`booking-logic.unit.mjs` contains 26 isolated cases (WB01–WB26) for booking
time-zone conversion, half-hour validation, interval overlap, selection
normalization, recurring booking limits, and price resolution/overlap rules.

## Black-box cases

`booking-api.blackbox.integration.mjs` contains 12 HTTP API cases (BB01–BB12):
availability, quote calculation, invalid inputs, maintenance rejection,
date-specific pricing, Guest hold creation, idempotent retry, duplicate slots,
occupied-slot rejection, and hold release.

## End-to-end flow

`booking-flow.e2e.integration.mjs` exercises the Guest flow over HTTP and the
test database: quote, create a temporary hold, create a VNPay payment URL, post
a locally signed successful IPN callback, then verify the confirmed booking
and availability. The callback is generated locally with test-only keys; this
does not contact VNPay or move money.

## Measurements

`booking-measurements.integration.mjs` records three repeatable measurements:

- M01: quote API latency (20 sequential samples; p50 and p95).
- M02: booking creation API latency (10 sequential samples; p50 and p95).
- M03: eight concurrent attempts for one slot (accept/reject counts and total
  elapsed time; asserts exactly one accepted booking).

CI uploads the generated `coverage/booking-measurements.json`. Latency values
are recorded without a pass/fail threshold because this shared CI runner does
not provide a stable performance baseline. The contention correctness result
is asserted in the test.

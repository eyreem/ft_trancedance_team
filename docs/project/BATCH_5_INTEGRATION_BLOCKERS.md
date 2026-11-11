# Batch 5 student engagement integration blockers

Batch 5 remains an in-memory frontend preview. Integration is blocked until these contracts are defined:

1. **Student notification schema and endpoints:** stable notification kinds, localized message payloads, ordering, pagination, mark-one-read and mark-all-read endpoints are not documented.
2. **Unread-count synchronization:** the source of truth for the student navigation badge and behavior across devices/sessions is not defined. A polling, push, or refresh contract is required; Batch 5 does not imply sockets.
3. **Notification destinations:** backend events need stable entity identifiers and an approved deep-link mapping. The preview links only when a known room or booking destination exists.
4. **Action failure semantics:** optimistic versus confirmed read-state updates, retry behavior, and idempotency are not specified. The preview preserves unread state on failure.
5. **Student activity aggregation:** definitions for “completed session,” reserved hours, cancellation-rate denominator, room-type attribution, the 30-day period boundary, and Africa/Casablanca date bucketing need approval.
6. **Analytics response shape:** chart buckets, zero-data representation, rounding, and recent-activity pagination need a versioned API contract before backend integration.

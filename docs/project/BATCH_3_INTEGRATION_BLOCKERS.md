# Batch 3 authentication integration blockers

Batch 3 intentionally implements preview-only frontend states. Integration must remain blocked until these contracts are resolved:

1. **Full name is missing from the registration API.** The approved registration UI requires a full-name field, but `RegisterDto` accepts only `email` and `password`, and the backend rejects unknown properties. The frontend must not send `fullName` until the API and persistence model define it.
2. **`REJECTED` is not a backend account status.** The approved UI includes a rejected-account state, while Prisma and the API contract currently define only `PENDING`, `APPROVED`, and `SUSPENDED`. A stable rejected status/error contract is required before integration.
3. **Pending status behavior conflicts across the draft contract and current login implementation.** The contract documents `ACCOUNT_PENDING` as a login-time 403 response, but the current login endpoint only validates and returns submitted DTO data; it does not authenticate or resolve account status.
4. **Password policy documentation disagrees with the implemented DTO.** The draft API table specifies only 8–128 characters and lists complexity as a pending decision. `RegisterDto` currently also requires lowercase, uppercase, number, and special character. The Batch 3 preview validates the implemented DTO rule so the UI does not advertise a password the backend would reject; the policy still needs formal approval.
5. **Sessions are not implemented by the current login endpoint.** No Batch 3 preview submission may be treated as authentication, session creation, or account creation.

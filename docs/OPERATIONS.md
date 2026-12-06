# Operations and recovery

1. Configure production secrets and provider credentials in the hosting secret manager.
2. Deploy PostgreSQL with encrypted storage, automated backups and point-in-time recovery; restrict network access to the API.
3. Apply reviewed Prisma migrations as a release job, not on every application boot.
4. Deploy API and web independently; health-check both and roll back on failed smoke tests.
5. Back up PostgreSQL daily at minimum; retain encrypted off-site copies. Test restores regularly.
6. Monitor API latency/error rate, database saturation, queue lag, checkout conversion, payment webhook failures and inventory anomalies.

A payment integration is not production-ready until live credentials, signature verification, refunds, disputes, reconciliation and provider failure modes have been tested.

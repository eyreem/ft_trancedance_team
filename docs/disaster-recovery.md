# BookIt disaster recovery

## Backup policy

The worker takes a PostgreSQL custom-format snapshot after the first healthy startup and every 86,400 seconds thereafter by default. `BACKUP_INTERVAL_SECONDS` changes the schedule. `BACKUP_KEEP` defaults to seven successful archives. Manual backups run immediately and count toward the same retention limit. A successful manual run also restarts the schedule. After a failed scheduled run the next due attempt waits at least 60 seconds.

The worker connects using the BookIt database owner over the private Compose network. It serializes scheduled and manual runs with a lock. Each archive is decoded with `pg_restore`, hashed with SHA-256 and published by renaming its staging directory. Successful archives contain `database.dump`, `SHA256SUMS` and the completion timestamp. A failed run leaves the previous good archives in place and updates the backup metrics. Only published archives enter retention. After an unclean termination, hidden `.partial.*` directories may remain. Remove an orphan only while the backup service is stopped.

BookIt stores room images and PDFs in PostgreSQL. The dump captures those bytes along with users, sessions, rooms, reservations, notifications and the migration history. The worker writes to a dedicated directory with mode 0700 and private files. The default directory is `.bookit-backups`. Set `BOOKIT_BACKUP_DIR` to a private, persistent path for each deployment. Files may be owned by the Docker container's root user. Use `make backups` to list archives even when the main stack is stopped. Compose and Make volume cleanup leave the dedicated backup directory intact.

Keep an encrypted copy of validated archives on separate storage if recovery from host loss is required. The local directory, database and proxy are on the same host by default. Preserve deployment secrets and any trusted Caddy CA separately. The dump covers a single BookIt database. Grafana preferences, Caddy state, Prometheus time series and PostgreSQL cluster-wide settings are outside the archive. Dashboard JSON and the monitoring account are recreated from the repository.

## Initial migration

The migration history now starts with `20261207020000_init`, which creates the current schema directly. Existing development databases with the previous history must be reset before running this version; that reset deletes their test data. Startup recreates three default rooms and the administrator configured in `.env`. Use the matching code version when restoring a backup with the previous migration history.

## Restore a selected archive

```sh
make backups
make restore BACKUP=<archive-name>
```

The restore job uses PostgreSQL 16 with networking disabled, mounts backups read-only and writes to a separate, empty `recovery_data` volume. It checks the selected archive's SHA-256 and decodes it before initialization. It refuses a populated recovery volume. The script initializes the configured application owner and database, restores into one transaction as that owner, and prints counts for three application tables. The usual monitoring role setup can recreate `bookit_metrics` after cutover. Where a database has extra manually created cluster roles or grants, recreate them intentionally from separate records.

To inspect the recovered data, start the restored volume on a network-disabled PostgreSQL 16 container. Replace `bookit_recovery_data` if the Compose project has a different name.

```sh
docker run -d --name bookit-restore-inspect --network none \
  --mount type=volume,source=bookit_recovery_data,target=/recovery \
  -e PGDATA=/recovery/pgdata postgres:16-alpine

docker exec -it bookit-restore-inspect psql -U bookit -d bookit_db -W
```

Use the owner, database name and password from the deployment being recovered. In `psql` inspect counts and compare known fixture rows by ID, including the room file length or checksum.

```sql
SELECT count(*) FROM "User";
SELECT count(*) FROM "Room";
SELECT count(*) FROM "Booking";
SELECT id, octet_length(image), octet_length(pdf) FROM "Room";
```

Stop and remove the inspection container before reusing the recovered cluster.

```sh
docker stop bookit-restore-inspect
docker rm bookit-restore-inspect
```

For another rehearsal, use a fresh project or a fresh recovery volume. To discard a failed rehearsal, first verify the destination volume name and the absence of any attached database containers.

## Controlled cutover

After inspecting the recovered data, schedule maintenance and stop BookIt writers. Keep the existing database volume as a rollback point. For a production cutover create a local Compose override like the following and use it consistently for subsequent deployments. The recovered volume must exist and the inspection server must be stopped.

```yaml
services:
  db:
    environment:
      PGDATA: /var/lib/postgresql/data/pgdata
volumes:
  db_data:
    name: bookit_recovery_data
    external: true
```

```sh
docker compose stop backend backup postgres-exporter db
docker compose -f compose.yaml -f .recovery-compose.yaml rm -f monitoring-db-role
make 'COMPOSE=docker compose -f compose.yaml -f .recovery-compose.yaml' all
```

Verify database readiness, sign-in, room and reservation reads, a new backup, and Grafana's PostgreSQL and backup panels. If rollback is required, stop the writers again and start the original Compose configuration against the retained original volume. Account for any writes made after cutover before rolling back. Never attach two running PostgreSQL servers to the same data directory.

## Rehearsal and objectives

For a disposable drill, prepare a private environment file from `.env.example` with unique secrets, bootstrap credentials, a temporary absolute `BOOKIT_BACKUP_DIR` and unused ports such as 18080, 14430, 13000 and 15432 for HTTP, HTTPS, backend and database. Set a demo interval such as 60 seconds.

```sh
demo="docker compose --env-file /path/to/private-demo.env -p bookit-drill -f compose.yaml"
make -o .env COMPOSE="$demo" all
make COMPOSE="$demo" backup
make COMPOSE="$demo" backups
make COMPOSE="$demo" restore BACKUP=<archive-name>
```

Create a test student, room reservation and upload first. Confirm the exact related rows and uploaded bytes in the isolated restored database.

The verification drill created the fixture through BookIt's HTTPS API. The restore took about 14 seconds and recovered two users, four rooms, one confirmed reservation and one upload. The fixture IDs, uploaded byte count and SHA-256 matched. The drill also confirmed rejection of a corrupted archive and a populated recovery volume.

- **Recovery point objective (RPO)** is roughly 24 hours plus backup runtime under a healthy daily schedule. During failures, use the timestamp of the last validated archive to calculate expected loss. There is no PostgreSQL WAL archive or point-in-time recovery.
- **Recovery time objective (RTO)** is a 30-minute target for a campus-sized data set and a prepared host. Image downloads, data size, verification and the maintenance window can increase it. The target is an operator objective and should be measured on the deployment being recovered.

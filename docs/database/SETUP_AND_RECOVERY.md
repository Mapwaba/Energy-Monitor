# Enegry Monitor — Database Setup & Recovery Guide

## 1. Prerequisites

- **Node.js** 22+ and **pnpm** 12+
- **Docker Desktop** (for local PostgreSQL 16 + PostGIS 3.4, Redis 7, and MinIO)

---

## 2. Local Development Setup

```powershell
# 1. Copy environment variables
Copy-Item .env.example .env

# 2. Start PostgreSQL + PostGIS, Redis, and MinIO
docker compose up -d

# 3. Verify PostgreSQL + PostGIS is healthy
docker compose ps

# 4. Install workspace dependencies
pnpm install

# 5. Run SQL migrations
pnpm db:migrate

# 6. Seed the 6 business pillars and initial CMDB categories/classes
pnpm db:seed

# 7. Generate the downloadable Excel asset import template
pnpm db:template

# 8. Run automated schema & migration validation tests
pnpm db:test
```

---

## 3. Backup & Recovery Procedures

### Logical Backup (pg_dump)
```powershell
docker exec -t enegry-monitor-postgres pg_dump -U enegry_dev -d enegry_monitor_dev -F c -f /tmp/enegry_backup.dump
docker cp enegry-monitor-postgres:/tmp/enegry_backup.dump ./backups/enegry_backup_$(Get-Date -Format yyyyMMdd_HHmmss).dump
```

### Restore from Logical Backup (pg_restore)
```powershell
docker cp ./backups/enegry_backup.dump enegry-monitor-postgres:/tmp/enegry_backup.dump
docker exec -t enegry-monitor-postgres pg_restore -U enegry_dev -d enegry_monitor_dev --clean --if-exists /tmp/enegry_backup.dump
```

### Sequence Integrity After Restore
Because `ci_reference_seq` must never reuse an issued 11-digit CI reference, verify after any restore:
```sql
SELECT setval(
  'ci_reference_seq',
  GREATEST(
    (SELECT COALESCE(MAX(ci_reference::bigint), 0) FROM configuration_items),
    (SELECT last_value FROM ci_reference_seq)
  ),
  true
);
```

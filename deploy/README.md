# Deploy on one EC2 instance

This setup runs MySQL, Redis, the NestJS API and the built React app with Docker Compose. Caddy serves the public HTTPS endpoint and proxies `/api` (including Socket.IO) to the API. MySQL and Redis are not published on public ports.

## Prepare the EC2 host

1. Use an Ubuntu LTS EC2 instance with Docker Engine and the Compose plugin installed.
2. Point a DNS `A` record for the chosen domain to the EC2 public IP. Allow inbound TCP 80 and 443 in the EC2 security group. Do not open MySQL or Redis ports.
3. Attach and mount an EBS data volume at `/srv/adspbooking` if you want database files and uploaded images to survive replacement of the root disk. Create the configured data directories on that mounted filesystem before starting Compose.
4. Clone the repository to the instance. Keep the existing work in the legacy folders out of deployment; the Docker build uses the current `NestJS`, `ReactJS` and `Database` workspaces.

## Configure and start

From the repository root:

1. Copy `deploy/aws.env.example` to `.env.aws`. Set `DOMAIN`, passwords, and independent random values for `OTP_SECRET` and `SESSION_SECRET` (at least 32 characters each). Fill SMTP and Google settings only if those features are needed.
2. Make sure `/srv/adspbooking/mysql`, `/srv/adspbooking/redis`, `/srv/adspbooking/uploads`, `/srv/adspbooking/caddy-data` and `/srv/adspbooking/caddy-config` exist and are writable by the respective containers.
3. Build the images:

   ```sh
   docker compose --env-file .env.aws -f deploy/compose.aws.yml build
   ```

4. Start the database and Redis, then apply schema migrations once:

   ```sh
   docker compose --env-file .env.aws -f deploy/compose.aws.yml up -d mysql redis
   docker compose --env-file .env.aws -f deploy/compose.aws.yml --profile tools run --rm migrate
   ```

5. Start the app and HTTPS proxy:

   ```sh
   docker compose --env-file .env.aws -f deploy/compose.aws.yml up -d
   ```

6. Check `https://<DOMAIN>/api/health`, then exercise sign-in, booking, image upload, chat and the owner/admin flows. Do not run the demo seed on a public instance unless you have reviewed and changed the demo credentials.

## Monitoring and MySQL backup / restore

- **Scheduled health monitoring:** `.github/workflows/health-monitor.yml` checks `/api/health` every 15 minutes (and supports manual runs via `workflow_dispatch`). Failures trigger GitHub Actions email alerts and, when `ALERT_WEBHOOK_URL` is configured in repository secrets, post an alert to the configured webhook.
- **Daily MySQL backup:** Make `deploy/backup-mysql.sh` executable (`chmod +x deploy/backup-mysql.sh deploy/restore-mysql.sh`) and schedule it via `crontab -e` on the EC2 host (backups are stored under `/srv/adspbooking/backups` and pruned after 14 days by default):

  ```sh
  0 2 * * * /path/to/AdSpBooking/deploy/backup-mysql.sh >> /var/log/adspbooking-backup.log 2>&1
  ```

- **Dry-run restore test:** Verify a backup archive without touching the live database by restoring it into `<MYSQL_DATABASE>_restore_test`:

  ```sh
  ./deploy/restore-mysql.sh /srv/adspbooking/backups/adspbooking_YYYYMMDD_HHMMSS.sql.gz
  ```

## Notes

- The API trusts one reverse proxy hop in production. Keep the API reachable only from the Compose network; Caddy is the public entry point.
- `UPLOADS_DIR`, MySQL, Redis and Caddy state use host bind mounts. Point these directories at persistent storage and back them up before deleting or replacing an EBS volume.
- Build the frontend with the same-origin `/api` URL. The Vite development proxy is not used in this deployment.
- Production readiness and AWS-specific account, DNS, EBS and security-group setup still need to be completed for the actual account and region.

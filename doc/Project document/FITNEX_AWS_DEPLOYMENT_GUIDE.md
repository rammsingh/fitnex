# FitNex — Complete Beginner-Friendly Step-by-Step AWS Deployment Guide

**Application:** FitNex (`RKS_GYM_Project` monorepo — Express 5 API `@workspace/api-server` + React/Vite SPA `@workspace/fitbharat` + PostgreSQL 18 / Drizzle ORM)  
**Target Region:** **AWS Asia Pacific (Mumbai) — `ap-south-1`** *(recommended for low Indian user latency & Indian DPDP data residency)*  
**Important Note:** This guide gives exact AWS Console clicks, commands, and configuration tailored to FitNex's real repository structure. **Nothing is deployed automatically and no AWS charges have been incurred.**

> [!IMPORTANT]
> **Steps Requiring Your Action / Credentials Only**
> Never share AWS keys, database passwords, `.pem` SSH keys, or Razorpay/SMS/OAuth secrets in chat:
> 1. Your AWS Account, billing setup & root MFA setup (Steps 1–2)
> 2. Your Domain registrar access & Route 53 DNS delegation (`fitnex.co.in`, Steps 10–11)
> 3. Live production secrets in `/etc/fitnex/.env` or AWS SSM Parameter Store (Step 8)
> 4. Third-party KYC/provider tokens: TRAI DLT `SMS_PROVIDER_KEY`, `RAZORPAY_*`, `GOOGLE_OAUTH_CLIENT_ID`, `APPLE_CLIENT_ID`, `SMTP_*`, `OPENAI_API_KEY`, WhatsApp/Meta/Google Ads (Step 13)

---

## 1. AWS Account Preparation & Required Services

### 1.1 Create & Secure Your AWS Account (AWS Console)
1. Sign up at `aws.amazon.com` and select **India** billing/tax preferences (enter GSTIN during billing setup if claiming business GST credit).
2. Switch the top-right region selector in the AWS Console to **Asia Pacific (Mumbai) `ap-south-1`**.
3. **Secure Root Account Immediately:**
   - Open **AWS Console** -> search **`IAM`** -> click **Add MFA** on the Root User warning banner (use Google Authenticator or Authy).
   - Never use the Root User for daily server work. Create an admin IAM user:
     - **IAM** -> **Users** -> **Create user** (e.g., `fitnex-owner-admin`), attach `AdministratorAccess`, enable **Console access**, and set MFA for it too.
4. **Set a Billing Alarm (Prevents Surprise Bills):**
   - Top-right Account menu -> **Billing and Cost Management** -> **Billing preferences** -> enable **Receive AWS Free Tier alerts** & **Receive Billing Alerts**.
   - Search **`CloudWatch`** -> **Alarms** -> **Billing** -> **Create alarm** (set monthly threshold, e.g. `$50` / `~₹4,300`, notifying your email).

### 1.2 AWS Services Used by FitNex

| AWS Service | Role in FitNex Architecture |
| :--- | :--- |
| **Amazon VPC & Security Groups** | Virtual private firewall separating public Nginx/web traffic from private PostgreSQL port `5432`. |
| **Amazon EC2 (Ubuntu 24.04 LTS)** | Hosts **Nginx** (serves `@workspace/fitbharat` static frontend over HTTPS and proxies `/api/*`), **Node.js**, and **PM2** running `@workspace/api-server` on port `8081`. |
| **Amazon RDS (PostgreSQL)** | Managed PostgreSQL 16/17/18 database inside private subnets with automated encrypted backups (`37` FitNex tables + `20,252` `osm_locations`). |
| **Amazon S3 (Private Bucket)** | Stores encrypted PostgreSQL off-site backups and nightly syncs of uploaded Support Centre attachments (`storage/support-attachments/`). |
| **Amazon Route 53 + Certbot / ACM** | DNS management (`fitnex.co.in`, `www.fitnex.co.in`) + free auto-renewing Let's Encrypt HTTPS certificates (or ACM when using ALB). |
| **AWS IAM & Systems Manager (SSM)** | Instance role granting EC2 permission to upload encrypted backups to S3 without storing AWS access keys on disk. |
| **Amazon CloudWatch** | CPU, disk, memory, and API error monitoring + email alerts. |

---

## 2. Recommended AWS Architecture (Cost-Effective & Scalable)

For FitNex's initial controlled production rollout, a **Single-Origin Reverse Proxy Architecture** on EC2 + Managed RDS PostgreSQL is the lowest-cost, most reliable choice:

```text
User / Gym Partner Browser (HTTPS :443)
          │
          ▼
   [ Route 53 DNS ]  (fitnex.co.in & www.fitnex.co.in)
          │
          ▼
   [ EC2 Public IP — Ubuntu 24.04 ]  (Security Group: allow 80, 443, SSH from YOUR IP only)
     ├── Nginx (:443 SSL / :80 redirect)
     │     ├── /*       ──► serves static Vite build: artifacts/fitbharat/dist/public/
     │     └── /api/*   ──► reverse proxy -> http://127.0.0.1:8081
     │
     ├── PM2 Process Manager (Node 22/24 + Express 5)
     │     └── node --enable-source-maps artifacts/api-server/dist/index.mjs (port 8081)
     │     └── private disk: storage/support-attachments/ (never exposed directly!)
     │
     └── IAM Role -> nightly encrypted backup sync to [ Private S3 Bucket ]
          │
          ▼ (Private VPC Security Group — port 5432 ONLY from EC2 Security Group!)
   [ Amazon RDS PostgreSQL (Encrypted at rest, SSL required, Automated Backups) ]
```

**Why Single Domain (`fitnex.co.in` for both Web & `/api`)?**
FitNex uses `HttpOnly`, `sameSite: "lax"`, `secure: true` cookies (`fb_session` and `fb_device` for single-active-device security). Putting Frontend (`/*`) and Backend (`/api/*`) on the same HTTPS domain avoids cross-site cookie blocks on Safari/iOS/Chrome!

---

## 3. EC2 Instance Selection & Launch Steps

### 3.1 Recommended EC2 Sizing
- **Lean Pilot / Initial Staging:** `t3.small` (`2 vCPU`, `2 GB RAM`, `x86_64`) or `t4g.small` (`2 vCPU`, `2 GB RAM`, ARM — ~20% cheaper; Ubuntu ARM works smoothly with Node + pnpm).
- **Recommended Initial Production:** **`t3.medium`** (`2 vCPU`, `4 GB RAM`, `30 GB gp3 Encrypted EBS`) — gives safe RAM headroom for PostgreSQL client pooling, sharp/PDF streaming, Node builds, and concurrent traffic without OOM kills.

### 3.2 Launch EC2 in AWS Console
1. Open **AWS Console** -> search **`EC2`** -> **Instances** -> **Launch instances**.
2. **Name:** `fitnex-prod-web-api`
3. **OS Image (AMI):** `Ubuntu Server 24.04 LTS (HVM), SSD Volume Type` (`64-bit x86` for `t3.*` or `arm64` for `t4g.*`).
4. **Instance type:** `t3.small` (pilot) or `t3.medium` (recommended initial prod).
5. **Key pair:** Click **Create new key pair** -> name `fitnex-prod-key`, type `ED25519` or `RSA`, format `.pem`. Download and keep `fitnex-prod-key.pem` safely offline (**never commit to Git or share**).
6. **Network settings (Click Edit):**
   - **Auto-assign public IP:** `Enable`
   - Create Security Group **`fitnex-ec2-sg`**:
     - `SSH (TCP 22)`: Source **`My IP`** *(NEVER leave `0.0.0.0/0` open permanently!)*
     - `HTTP (TCP 80)`: Source `Anywhere (0.0.0.0/0)` *(for Let's Encrypt verification & automatic HTTPS redirect)*
     - `HTTPS (TCP 443)`: Source `Anywhere (0.0.0.0/0)`
     - **Do NOT open port `8081` publicly!** Only local Nginx accesses port `8081`.
7. **Configure storage:** `30 GiB`, `gp3`, click **Advanced** -> **Encrypted: Yes** (`aws/ebs`).
8. **Advanced details -> IAM instance profile:** Attach `FitnexEC2BackupRole` (created in Step 15).
9. Click **Launch instance**.
10. **Assign an Elastic IP (Static IPv4 so restarts never break DNS):**
    - Left menu **Network & Security** -> **Elastic IPs** -> **Allocate Elastic IP address** -> **Actions** -> **Associate Elastic IP address** -> select `fitnex-prod-web-api`.

---

## 4. Server Setup & Security Configuration (EC2 SSH)

Connect from your terminal (replace `<ELASTIC_IP>` and key path):

```bash
chmod 400 ~/Downloads/fitnex-prod-key.pem
ssh -i ~/Downloads/fitnex-prod-key.pem ubuntu@<ELASTIC_IP>
```

Once logged into Ubuntu on EC2:

```bash
# 1. Update OS security patches
sudo apt-get update && sudo apt-get upgrade -y

# 2. Install essential utilities, Nginx, fail2ban & PostgreSQL client tools
sudo apt-get install -y curl git unzip nginx postgresql-client fail2ban ufw openssl

# 3. Create a dedicated non-root application system user
sudo adduser --disabled-password --gecos "" fitnex

# 4. Configure OS firewall (UFW) as defense-in-depth alongside AWS Security Group
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable
sudo ufw status

# 5. Add 2 GB Swap file (safety cushion on 2-4 GB instances during npm/vite builds)
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

---

## 5. Install Node.js, pnpm & Application Dependencies

FitNex's root `package.json` enforces **`pnpm`** via its `preinstall` check (`npm` and `yarn` are blocked).

```bash
# Install Node.js 22 LTS (via NodeSource)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify Node & enable pnpm via Corepack
node -v   # Should show v22.x
sudo corepack enable
sudo corepack prepare pnpm@latest --activate
pnpm -v   # Should show pnpm 10.x

# Install PM2 globally for backend process management
sudo npm install -g pm2
```

---

## 6. Clone GitHub Repository & Deploy Code

Prepare the app directory under `/opt/fitnex` owned by the `fitnex` user:

```bash
sudo mkdir -p /opt/fitnex /var/fitnex-storage/support-attachments /backups/fitnex
sudo chown -R fitnex:fitnex /opt/fitnex /var/fitnex-storage /backups/fitnex

# Switch to fitnex user
sudo su - fitnex
cd /opt/fitnex

# Clone from GitHub (use HTTPS PAT with read-only Contents permission OR GitHub Deploy Key if private repo)
git clone https://github.com/rammsingh/fitnex.git .
git checkout main

# Install workspace dependencies strictly matching lockfile
pnpm install --frozen-lockfile
```

*(Note: Never store your personal GitHub password on the server — if the repo is private, create a fine-grained read-only **Deploy Key** in GitHub Repo Settings -> Deploy keys.)*

---

## 7. Amazon RDS PostgreSQL Setup, Migrations & Data Import

### 7.1 Create RDS PostgreSQL in AWS Console
1. Search **`RDS`** in AWS Console (ensure region is `ap-south-1` Mumbai).
2. Click **Create database** -> **Standard create** -> **PostgreSQL** (`PostgreSQL 16` or `17/18`).
3. **Templates:** Select **Free tier** *(for pilot, Single-AZ `db.t4g.micro`)* OR **Production / Dev/Test** (`db.t4g.small` `2 vCPU, 2 GB RAM`).
4. **Settings:**
   - DB instance identifier: `fitnex-prod-db`
   - Master username: `postgres` (or `fitnex_master`)
   - **Credentials management:** **Self managed** -> generate strong 24+ char password *(save securely in password manager, never share)*.
5. **Connectivity:**
   - Choose the **same VPC** as your EC2 instance.
   - **Public access:** **`No`** *(Critical security rule: DB must NEVER be exposed to the internet!)*.
   - **VPC security group:** Create new **`fitnex-rds-sg`**.
6. **Additional configuration:**
   - Initial database name: **`fitnex`**
   - **Storage encryption:** **Enable encryption** (`aws/rds`).
   - **Automated backups:** Enable, retention **`7`–`30` days**.
   - **Deletion protection:** **Enable deletion protection**.
7. Click **Create database** (takes ~5–8 minutes). Once `Available`, copy the **Endpoint** (e.g. `fitnex-prod-db.xxxx.ap-south-1.rds.amazonaws.com`).

### 7.2 Lock Down `fitnex-rds-sg` Security Group
1. Go to **EC2** -> **Security Groups** -> select **`fitnex-rds-sg`** -> **Inbound rules** -> **Edit inbound rules**.
2. Delete any open rule and set ONLY ONE rule:
   - **Type:** `PostgreSQL (TCP 5432)`
   - **Source:** Custom -> type `fitnex-ec2-sg` (the EC2 Security Group ID!).

### 7.3 Provision Least-Privilege DB User, Push Schema & Seed Initial Data
From your EC2 SSH session (as `ubuntu` or `fitnex`):

```bash
# Connect to RDS as master user (TLS encrypted automatically by RDS!)
psql "postgresql://<MASTER_USER>@<RDS_ENDPOINT>:5432/fitnex?sslmode=require"
```

Run these SQL commands inside `psql` to create FitNex's dedicated non-superuser runtime account:

```sql
CREATE ROLE fitnex_app LOGIN PASSWORD '<GENERATE_STRONG_APP_DB_PASSWORD>' NOSUPERUSER NOCREATEDB NOCREATEROLE;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE, CREATE ON SCHEMA public TO fitnex_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO fitnex_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO fitnex_app;
\q
```

*(Note: Granting `SELECT, INSERT, UPDATE, DELETE` only after migrations allows running `fitnex_app` strictly non-privileged at runtime; use `<MASTER_USER>` only during initial schema creation / migrations!)*

Now apply the schema and V4 migrations **in exact order**:

```bash
# Set temporary shell variables in current session only (not saved to Git)
export MIGRATION_DB="postgresql://<MASTER_USER>:<MASTER_PASS>@<RDS_ENDPOINT>:5432/fitnex?sslmode=require"

# Option A (Fresh database): push Drizzle base schema + apply V4 idempotent migrations
DATABASE_URL="$MIGRATION_DB" pnpm --filter @workspace/db run push
psql "$MIGRATION_DB" -v ON_ERROR_STOP=1 -f lib/db/migrations/0001_v4_support_and_ai_marketing.sql
psql "$MIGRATION_DB" -v ON_ERROR_STOP=1 -f lib/db/migrations/0002_v4_dpdp_and_reviews.sql
psql "$MIGRATION_DB" -v ON_ERROR_STOP=1 -f lib/db/migrations/0003_v4_auth_and_devices.sql

# Grant runtime DML permissions on all 37 tables to fitnex_app
psql "$MIGRATION_DB" -c "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO fitnex_app; GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO fitnex_app;"

# Option B: Seed initial gyms/slots + 20,252 Indian facility locations (from data/ folder)
DATABASE_URL="$MIGRATION_DB" pnpm --filter @workspace/scripts exec tsx src/seedFitBharat.ts
DATABASE_URL="$MIGRATION_DB" pnpm --filter @workspace/scripts run import:csv
DATABASE_URL="$MIGRATION_DB" pnpm --filter @workspace/scripts run import:xlsx
```

*(Or if migrating your existing verified local dump securely: copy `.dump` via `scp` cleanly, restore with `pg_restore`, then run `0001`–`0003` SQL migrations and verify `37` tables + `wallet_float == ledger_sum`.)*

---

## 8. Environment Variables & Secure Secrets Management

Store runtime environment secrets **outside** Git in `/opt/fitnex/.env` with strict `chmod 600` permissions (owned strictly by `fitnex` user):

```bash
sudo su - fitnex
cat << 'EOF' > /opt/fitnex/.env
NODE_ENV=production
PORT=8081

# Dedicated least-privilege RDS connection over mandatory TLS
DATABASE_URL=postgresql://fitnex_app:<STRONG_APP_DB_PASSWORD>@<RDS_ENDPOINT>:5432/fitnex?sslmode=require

# Generate via: openssl rand -hex 32 (MUST be >= 32 chars in production!)
SESSION_SECRET=<PASTE_64_CHAR_RANDOM_HEX_SECRET>

# Exact HTTPS domain origins allowed by CORS
ALLOWED_ORIGINS=https://fitnex.co.in,https://www.fitnex.co.in
APP_URL=https://fitnex.co.in
VITE_API_URL=https://fitnex.co.in

# ── REQUIRED FOR REAL PRODUCTION TRAFFIC (Configure when live) ───────────
# SMS_PROVIDER_KEY=<TRAI_DLT_SMS_API_KEY>
# RAZORPAY_KEY_ID=<RAZORPAY_LIVE_KEY_ID>
# RAZORPAY_KEY_SECRET=<RAZORPAY_LIVE_KEY_SECRET>
# RAZORPAY_WEBHOOK_SECRET=<RAZORPAY_WEBHOOK_SECRET>

# ── OPTIONAL INTEGRATIONS (Safe fallback/BLOCKED status when unset) ──────
# GOOGLE_OAUTH_CLIENT_ID=
# APPLE_CLIENT_ID=
# SMTP_HOST=
# SMTP_PORT=587
# SMTP_USER=
# SMTP_PASS=
# SMTP_FROM=Fitnex Support <support@fitnex.co.in>
# OPENAI_API_KEY=
# WHATSAPP_API_TOKEN=
# WHATSAPP_PHONE_ID=
# META_ACCESS_TOKEN=
# META_PAGE_ID=
# GOOGLE_ADS_API_KEY=
EOF
chmod 600 /opt/fitnex/.env
```

> **Alternative Higher-Security Option (AWS SSM Parameter Store):** Once ready to remove flat `.env` files, store parameters under `/fitnex/prod/*` as `SecureString` in **AWS Systems Manager -> Parameter Store** and inject them via IAM role in your startup wrapper.

---

## 9. Frontend & Backend Production Build

Remember to build the two deployable production targets explicitly (`@workspace/api-server` and `@workspace/fitbharat`):

```bash
sudo su - fitnex
cd /opt/fitnex

# 1. Typecheck workspace first
pnpm run typecheck

# 2. Build Express API server -> outputs artifacts/api-server/dist/index.mjs (~2.4 MB)
pnpm --filter @workspace/api-server run build

# 3. Build React/Vite SPA -> outputs artifacts/fitbharat/dist/public/
VITE_API_URL=https://fitnex.co.in pnpm --filter @workspace/fitbharat run build
```

Verify both build outputs exist cleanly:
- `/opt/fitnex/artifacts/api-server/dist/index.mjs`
- `/opt/fitnex/artifacts/fitbharat/dist/public/index.html`

---

## 10. Nginx Reverse Proxy & Route 53 Domain Configuration

### 10.1 Point Domain to EC2 in AWS Route 53
1. Open **AWS Console** -> **Route 53** -> **Hosted zones** -> **Create hosted zone** for `fitnex.co.in` (Public hosted zone).
2. Copy the 4 NS nameservers and update them at your domain registrar (GoDaddy / Namecheap / BigRock).
3. Inside Route 53 Hosted Zone click **Create record**:
   - Record 1: name blank (`fitnex.co.in`), Type `A`, Value `<YOUR_ELASTIC_IP>`
   - Record 2: name `www`, Type `A`, Value `<YOUR_ELASTIC_IP>`

### 10.2 Configure Nginx (`/etc/nginx/sites-available/fitnex`)
Create Nginx virtual host serving the static React build and reverse-proxying `/api/` to `127.0.0.1:8081`:

```bash
sudo tee /etc/nginx/sites-available/fitnex > /dev/null << 'EOF'
server {
    listen 80;
    server_name fitnex.co.in www.fitnex.co.in;

    root /opt/fitnex/artifacts/fitbharat/dist/public;
    index index.html;

    client_max_body_size 8M;

    # Backend API reverse proxy (port 8081)
    location /api/ {
        proxy_pass http://127.0.0.1:8081;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    # Long cache for hashed Vite static bundles
    location /assets/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    # SPA Client-side route fallback (/wallet, /bookings, /support, /growth, /admin-panel, /profile)
    location / {
        try_files $uri $uri/ /index.html;
    }
}
EOF

sudo ln -sf /etc/nginx/sites-available/fitnex /etc/nginx/sites-enabled/fitnex
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

*(Note on Rate Limiters behind Nginx: Ensure `app.set("trust proxy", 1)` is enabled in `artifacts/api-server/src/app.ts` prior to multi-user traffic so Express `req.ip` inspects Nginx's `X-Forwarded-For` header accurately instead of grouping all visitors under `127.0.0.1`.)*

---

## 11. Install Free Auto-Renewing SSL/TLS Certificate

Once DNS records (`fitnex.co.in` and `www.fitnex.co.in`) resolve to `<YOUR_ELASTIC_IP>`:

```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d fitnex.co.in -d www.fitnex.co.in --non-interactive --agree-tos -m ops@fitnex.co.in --redirect

# Verify automatic 60-day renewal timer
sudo certbot renew --dry-run
```

HTTPS is now mandatory and live. FitNex's `Strict-Transport-Security`, `fb_session` (`secure: true`), and `fb_device` (`secure: true`) cookies operate seamlessly.

---

## 12. File Uploads & Persistent Storage Configuration

FitNex's Support Centre saves verified screenshots/receipts (`PNG`, `JPEG`, `WEBP`, `PDF` <= `5 MB`) under `<process.cwd()>/storage/support-attachments/`, served only via authenticated `GET /api/support/attachments/:attachmentId` (never via public web root!).

To keep uploads persisted cleanly outside the Git folder and backed up off-server:

```bash
# Link repo storage directory cleanly to /var/fitnex-storage so code re-clones never delete uploads
sudo su - fitnex
rm -rf /opt/fitnex/storage
ln -s /var/fitnex-storage /opt/fitnex/storage
```

*(Security check: Nginx config in Step 10 serves only `/opt/fitnex/artifacts/fitbharat/dist/public`, never `/var/fitnex-storage`, so unauthenticated direct URL enumeration of uploaded receipts is impossible.)*

---

## 13. External Integrations Setup Guide

Configure these in `/opt/fitnex/.env` as each vendor account is verified (restart PM2 afterwards):

1. **TRAI DLT SMS Gateway (`SMS_PROVIDER_KEY`):** Register entity & OTP templates on DLT portal, add API key. Note: in `NODE_ENV=production`, FitNex intentionally rejects mock OTP logins (`503`) unless `SMS_PROVIDER_KEY` is configured.
2. **Razorpay Live Payments (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`):** Activate KYC merchant account, configure webhook URL `https://fitnex.co.in/api/payments/razorpay-webhook`, and test with ₹10 test credit before scaling.
3. **Google OAuth (`GOOGLE_OAUTH_CLIENT_ID`):** Create OAuth 2.0 Web Client in Google Cloud Console with Authorized Origin `https://fitnex.co.in`.
4. **Apple Sign-In (`APPLE_CLIENT_ID`):** Configure Service ID & Return URL `https://fitnex.co.in` in Apple Developer Console.
5. **SMTP Email (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`):** Use Amazon SES (verified domain in `ap-south-1` with SPF/DKIM/DMARC!) or Workspace SMTP (`smtp.gmail.com` / Zoho Mail) for ticket updates and approved email campaigns.
6. **AI & Marketing (`OPENAI_API_KEY`, `WHATSAPP_API_TOKEN`, `WHATSAPP_PHONE_ID`, `META_ACCESS_TOKEN`, `GOOGLE_ADS_API_KEY`):** Optional. Without external tokens, AI runs `₹0` deterministic fallbacks and external publishing stays cleanly in `BLOCKED_MISSING_INTEGRATION` mode.

---

## 14. PM2 Process Management Setup

Run FitNex reliably in the background with auto-restart on boot/crashes using `/opt/fitnex/ecosystem.config.cjs` (do not commit this server-local config or add if preferred outside Git):

```bash
sudo su - fitnex
cat << 'EOF' > /opt/fitnex/ecosystem.config.cjs
module.exports = {
  apps: [
    {
      name: "fitnex-api",
      cwd: "/opt/fitnex",
      script: "artifacts/api-server/dist/index.mjs",
      node_args: "--enable-source-maps",
      instances: 1,
      exec_mode: "fork",
      max_memory_restart: "700M",
      env_file: "/opt/fitnex/.env",
      error_file: "/var/log/fitnex/api-error.log",
      out_file: "/var/log/fitnex/api-out.log",
      merge_logs: true,
      time: true,
    },
  ],
};
EOF

sudo mkdir -p /var/log/fitnex
sudo chown -R fitnex:fitnex /var/log/fitnex

pm2 start /opt/fitnex/ecosystem.config.cjs
pm2 save
```

Enable auto-start on server reboot (run the exact command printed by `pm2 startup`):
```bash
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u fitnex --hp /home/fitnex
```

---

## 15. Firewall, IAM Roles, Database Security & S3 Backups

### 15.1 Create Private S3 Bucket for Encrypted Backups
1. **AWS Console** -> **S3** -> **Create bucket**:
   - Name: `fitnex-prod-backups-<random-suffix>` (Region `ap-south-1`).
   - **Block all public access:** Kept **ON**.
   - **Default encryption:** `SSE-S3` or `SSE-KMS`.
   - **Bucket Versioning:** Enable.

### 15.2 Create `FitnexEC2BackupRole` (IAM Role)
1. **IAM** -> **Roles** -> **Create role** -> Trusted entity: **AWS Service -> EC2**.
2. Attach a custom inline policy permitting ONLY `s3:PutObject` and `s3:ListBucket` on `arn:aws:s3:::fitnex-prod-backups-*`.
3. Attach this role to your EC2 instance (**EC2 -> Actions -> Security -> Modify IAM role**).

### 15.3 Daily Encrypted Off-Site Backup Cron (`fitnex` user)
Install AWS CLI v2 and schedule a nightly encrypted database + attachment sync:

```bash
# Install AWS CLI (ubuntu sudo)
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o /tmp/awscliv2.zip
unzip -q /tmp/awscliv2.zip -d /tmp && sudo /tmp/aws/install

# Nightly backup script (/opt/fitnex-backup.sh, chmod 700, owned by fitnex)
cat << 'EOF' > /home/fitnex/backup.sh
#!/usr/bin/env bash
set -euo pipefail
source /opt/fitnex/.env
STAMP=$(date +%Y%m%d_%H%M%S)
pg_dump "$DATABASE_URL" -Fc -f "/backups/fitnex/fitnex_${STAMP}.dump"
aws s3 cp "/backups/fitnex/fitnex_${STAMP}.dump" "s3://<YOUR_BACKUP_BUCKET>/db/fitnex_${STAMP}.dump" --sse AES256
aws s3 sync /var/fitnex-storage/support-attachments "s3://<YOUR_BACKUP_BUCKET>/attachments/" --sse AES256
find /backups/fitnex -type f -mtime +7 -delete
EOF
chmod 700 /home/fitnex/backup.sh
(crontab -l 2>/dev/null; echo "30 2 * * * /home/fitnex/backup.sh >> /var/log/fitnex/backup.log 2>&1") | crontab -
```

---

## 16. Monitoring, Logging & Troubleshooting

- **Live API Logs (`pino` JSON logs via PM2):**
  ```bash
  sudo su - fitnex
  pm2 status
  pm2 logs fitnex-api --lines 100
  ```
- **Nginx Access & Error Logs:**
  ```bash
  sudo tail -n 50 /var/log/nginx/error.log
  sudo tail -n 50 /var/log/nginx/access.log
  ```
- **CloudWatch Alarms (Recommended):** Set alarms on **EC2 CPU > 80% (5 min)**, **EC2 StatusCheckFailed >= 1**, and **RDS FreeStorageSpace < 2 GB** notifying your ops email via SNS.
- **Quick Troubleshooting Matrix:**
  - `502 Bad Gateway` on browser: Check `pm2 status` (`fitnex-api` down or wrong `PORT=8081`).
  - Startup crash `"SESSION_SECRET (>= 32 chars) is required"`: Check `/opt/fitnex/.env` `SESSION_SECRET` length.
  - `"CORS origin not permitted"`: Add exact `https://` origin to `ALLOWED_ORIGINS` in `.env` and `pm2 restart fitnex-api`.
  - Login redirects back / cookies missing: Verify `https://` SSL is active (`NODE_ENV=production` marks cookies `Secure`) and Nginx passes `X-Forwarded-Proto https`.

---

## 17. Post-Deployment Verification Checklist

Run immediately after DNS + SSL + PM2 startup:

1. `curl -sI https://fitnex.co.in/api/healthz` -> HTTP `200`, contains `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and no `X-Powered-By`.
2. Open `https://fitnex.co.in/` on desktop Chrome and mobile: confirm home search, gym map, `/support`, `/wallet`, `/login`, `/partner`, and `/admin-panel` load cleanly with `0` console errors.
3. Confirm `POST /api/auth/otp/request` in `NODE_ENV=production` does **not** return `devOtp`.
4. Confirm RDS database reconciliation (`wallet_float == ledger_sum`) matches cleanly.

---

## 18. Rollback & Disaster Recovery Procedures

1. **Fast Application Rollback (< 2 minutes):**
   ```bash
   sudo su - fitnex
   cd /opt/fitnex
   git log -n 5 --oneline
   git checkout <PREVIOUS_STABLE_COMMIT>
   pnpm install --frozen-lockfile
   pnpm --filter @workspace/api-server run build
   pnpm --filter @workspace/fitbharat run build
   pm2 restart fitnex-api
   ```
   *(Because V4 SQL migrations `0001`–`0003` are strictly additive, earlier code remains schema-compatible.)*
2. **RDS Snapshot Restore (Disaster Recovery):**
   - **AWS Console** -> **RDS** -> **Snapshots** -> select latest automated snapshot -> **Actions -> Restore snapshot** into `fitnex-prod-db-restored` inside `fitnex-rds-sg`.
   - Update `DATABASE_URL` in `/opt/fitnex/.env`, verify `wallet_float == ledger_sum`, and `pm2 restart fitnex-api`.

---

## 19. Estimated Monthly AWS Costs in INR (`ap-south-1` Mumbai)

> [!NOTE]
> Estimates below convert standard `ap-south-1` on-demand prices cleanly at illustrative **`₹85 / USD`** rates and exclude third-party SMS/Razorpay/OpenAI fees. Verify live pricing in the official AWS Pricing Calculator before provisioning. AWS Free Tier (first 12 months for new accounts) further reduces Option A.

| Infrastructure Tier | Components Included | Estimated Monthly Cost (INR) | Best Suited For |
| :--- | :--- | :--- | :--- |
| **Option A: Lean Pilot / UAT** *(Year-1 Free Tier Eligible)* | `1x EC2 t4g.small` (ARM 2 GB) + `RDS db.t4g.micro` Single-AZ (`20 GB`) + `30 GB EBS` + `S3` backups + `Route 53` zone | **₹2,700 – ₹4,000 / mo** *(less during Free Tier)* | Partner demos, internal team QA, first 1–25 gyms |
| **Option B: Initial Production (Recommended)** | `1x EC2 t3.medium` (4 GB RAM) + `RDS db.t4g.small` Single-AZ encrypted (`50 GB`) + `30 GB EBS` + `S3` + `CloudWatch` alarms + `Route 53` | **₹6,800 – ₹10,500 / mo** | Live city launch (100–5,000 users, 25–150 gyms) |
| **Option C: Multi-AZ High Availability Scale** | `Application Load Balancer` + `2x EC2 t3.medium` across 2 AZs + `RDS db.t4g.medium Multi-AZ` + `EFS/S3` attachments + `CloudWatch` | **₹19,000 – ₹29,000+ / mo** | Multi-city commercial growth & zero single-point-of-failure SLA |

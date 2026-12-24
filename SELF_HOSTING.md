# Self-Hosting Guide — CSHabitat (`habitat.charltonshaw.co.uk`)

This guide covers deploying **CSHabitat** on your Linux VPS using the exact same stack as `csltd_ledger`: **Docker Compose + Node 22 / Express + SQLite (WAL) + Caddy HTTPS + GitHub Actions SSH auto-deploy**.

---

## 1. DNS Record
Point an `A` (and optionally `AAAA`) DNS record for `habitat.charltonshaw.co.uk` to your VPS IP address.

---

## 2. Initial VPS Setup (One-Time)
SSH into your VPS and clone the repository into `~/cshabitat`:

```bash
git clone https://github.com/svenners/CSHabitat.git ~/cshabitat
cd ~/cshabitat

# 1. Create your .env file
cp .env.example .env

# 2. Generate a strong session secret and paste it into SESSION_SECRET in .env
openssl rand -hex 32
```

Recommended `.env` values for production:
```env
NODE_ENV=production
PORT=3001
HOST_PORT=3001
APP_URL=https://habitat.charltonshaw.co.uk
SESSION_SECRET=<paste-64-char-hex-secret>
COOKIE_SECURE=true
# Set to true if using your Caddy forward_auth SSO portal (same as csltd_ledger)
TRUST_PROXY_AUTH=false
```

Start the container:
```bash
docker compose up -d --build --wait
curl -fsS http://127.0.0.1:3001/api/health
```

---

## 3. Reverse Proxy & HTTPS (Caddy)
Add a site block to `/etc/caddy/Caddyfile`:

### Option A — Standard HTTPS reverse proxy (built-in email/password auth)
```caddy
habitat.charltonshaw.co.uk {
    reverse_proxy 127.0.0.1:3001
}
```

### Option B — Behind your existing Caddy `forward_auth` SSO (same as `csltd_ledger`)
Set `TRUST_PROXY_AUTH=true` in `~/cshabitat/.env` (and recreate with `docker compose up -d`), then add your `forward_auth` block in `/etc/caddy/Caddyfile` copying `X-Auth-User-Email`, `X-Auth-User-Name`, and `X-Auth-User-Role` to `127.0.0.1:3001`.

Reload Caddy:
```bash
sudo systemctl reload caddy
```
Caddy will automatically issue and renew the Let's Encrypt TLS certificate for `habitat.charltonshaw.co.uk`.

---

## 4. GitHub Actions Auto-Deploy
In GitHub → **svenners/CSHabitat → Settings → Secrets and variables → Actions**, add the same repository secrets used by `csltd_ledger`:
- `VPS_HOST`
- `VPS_USER`
- `VPS_SSH_KEY`
- *(optional)* `VPS_PORT` (defaults to `22`)

Every push to `main` will automatically run `typecheck`, `test`, and `build`, then SSH into the VPS to pull, rebuild, wait for Docker healthcheck, and verify `http://127.0.0.1:3001/api/health`.

---

## 5. Persistent Data & Backups
All persistent data lives in the `cshabitat_data` Docker volume (`/app/data`):
- `/app/data/cshabitat.db` — SQLite database in WAL mode (properties, tasks, plans, invoices/receipts, suppliers, tenants, repairs, rent payments, landlord activities, users, settings)
- `/app/data/uploads/` — uploaded task quotes/receipts and property floorplans

You can back up via the in-app JSON backup/restore or schedule a host cron job snapshot of the Docker volume.

---

## 6. Optional: Google Drive Import
To enable importing invoices, receipts, and quotes directly from Google Drive:
1. In Google Cloud Console → **APIs & Services → Credentials**, add `https://habitat.charltonshaw.co.uk/api/drive/callback` to your OAuth client's **Authorized redirect URIs**.
2. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `~/cshabitat/.env` (you can reuse the same OAuth client as `uk-ledger` and `csagil`).
3. Recreate the container: `docker compose up -d --wait`.


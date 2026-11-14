# ITSM Pro — Production Deployment Guide

## 🎯 Overview
This guide will help you deploy ITSM Pro to production.

**Current Version:** 1.1
**Tech Stack:** Next.js + NestJS + PostgreSQL + Socket.io + C# .NET Agent

---

## 📋 Prerequisites

### Required Software (Production Server)
- Ubuntu 22.04 LTS (AWS EC2 / VPS)
- Node.js 20.x LTS
- PostgreSQL 17
- Nginx (Reverse Proxy)
- PM2 (Process Manager)
- Git
- SSL Certificate (Let's Encrypt)

### Required Accounts
- Domain name (e.g., `itsmpro.com`)
- AWS/Cloudflare account (DNS)
- GitHub account (source code)
- SMTP account (Gmail/SendGrid) for emails
- S3 bucket (optional, for file uploads)

---

## 🚀 Deployment Options

### Option A: Vercel + Railway (Easiest - Recommended)
- Frontend → Vercel (Free tier available)
- Backend → Railway ($5/month)
- Database → Railway PostgreSQL ($5/month)
- **Total cost:** ~$10/month

### Option B: AWS EC2 (Full Control)
- EC2 t3.medium: ~$30/month
- RDS PostgreSQL: ~$15/month
- **Total cost:** ~$45/month

### Option C: DigitalOcean Droplet (Best Value)
- 2GB Droplet: $12/month
- Managed PostgreSQL: $15/month
- **Total cost:** ~$27/month

---

## 🔧 Option A: Vercel + Railway Deploy

### Step 1: Database Setup (Railway)

1. Go to https://railway.app
2. Create new project → **Provision PostgreSQL**
3. Copy `DATABASE_URL` (looks like `postgresql://postgres:PASSWORD@host:port/railway`)
4. Save it for backend config

### Step 2: Backend Deploy (Railway)

1. Railway → New Service → **Deploy from GitHub**
2. Select your `itsm-pro` repo
3. **Root Directory:** `apps/api`
4. **Environment Variables:**
   ```
   DATABASE_URL=<from Step 1>
   JWT_SECRET=<generate 64-char random string>
   JWT_REFRESH_SECRET=<generate another 64-char string>
   NODE_ENV=production
   PORT=3000
   FRONTEND_URL=https://itsm-pro.vercel.app
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your@gmail.com
   SMTP_PASS=your-app-password
   SMTP_FROM=noreply@yourdomain.com
   ```
5. **Build Command:** `pnpm install && pnpm prisma generate && pnpm build`
6. **Start Command:** `node dist/main`
7. Deploy → Copy the backend URL (e.g., `https://itsm-api.up.railway.app`)

### Step 3: Frontend Deploy (Vercel)

1. Go to https://vercel.com
2. Import Git Repo
3. **Root Directory:** `apps/web`
4. **Environment Variables:**
   ```
   NEXT_PUBLIC_API_URL=https://itsm-api.up.railway.app
   ```
5. Deploy → Copy the URL

### Step 4: Run Database Migration

In Railway Terminal:
```bash
cd apps/api
pnpm prisma migrate deploy
pnpm prisma db seed  # optional
```

### Step 5: Domain Setup

1. Buy domain (Namecheap/GoDaddy)
2. Point DNS:
   - `itsmpro.com` → Vercel
   - `api.itsmpro.com` → Railway
3. Enable SSL (auto via Vercel/Railway)

---

## 🔧 Option B: AWS EC2 Deploy

### Step 1: Launch EC2 Instance

1. AWS Console → EC2 → Launch Instance
2. **AMI:** Ubuntu 22.04 LTS
3. **Instance Type:** t3.medium (2 vCPU, 4 GB RAM)
4. **Storage:** 30 GB gp3
5. **Security Group:** Open ports 22, 80, 443
6. Create/download Key Pair (.pem)

### Step 2: SSH into EC2

```bash
ssh -i your-key.pem ubuntu@your-ec2-ip
```

### Step 3: Install Software

```bash
# Update
sudo apt update && sudo apt upgrade -y

# Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# pnpm
sudo npm install -g pnpm

# PostgreSQL 17
sudo apt install -y postgresql postgresql-contrib

# Nginx + Git
sudo apt install -y nginx git

# PM2
sudo npm install -g pm2

# Certbot (SSL)
sudo apt install -y certbot python3-certbot-nginx
```

### Step 4: PostgreSQL Setup

```bash
sudo -u postgres psql
```

In PostgreSQL:
```sql
CREATE DATABASE itsm_prod;
CREATE USER itsm_user WITH PASSWORD 'STRONG_PASSWORD_HERE';
GRANT ALL PRIVILEGES ON DATABASE itsm_prod TO itsm_user;
\q
```

### Step 5: Clone Project

```bash
sudo mkdir -p /var/www
cd /var/www
sudo git clone https://github.com/YOUR_USERNAME/itsm-pro.git
sudo chown -R $USER:$USER itsm-pro
cd itsm-pro
```

### Step 6: Environment Config

Create `apps/api/.env`:
```bash
nano apps/api/.env
```

```env
DATABASE_URL="postgresql://itsm_user:STRONG_PASSWORD_HERE@localhost:5432/itsm_prod?schema=public"
JWT_SECRET="your-random-64-char-secret"
JWT_REFRESH_SECRET="your-random-64-char-refresh-secret"
NODE_ENV="production"
PORT=3000
FRONTEND_URL="https://yourdomain.com"
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM="ITSM Pro <noreply@yourdomain.com>"
```

Create `apps/web/.env.local`:
```bash
nano apps/web/.env.local
```

```env
NEXT_PUBLIC_API_URL="https://yourdomain.com/api"
```

### Step 7: Build

```bash
cd /var/www/itsm-pro

# Install
pnpm install

# Backend
cd apps/api
pnpm prisma generate
pnpm prisma migrate deploy
pnpm build

# Frontend
cd ../web
pnpm build
```

### Step 8: Start with PM2

```bash
# Backend
cd /var/www/itsm-pro/apps/api
pm2 start npm --name "itsm-api" -- run start:prod

# Frontend
cd /var/www/itsm-pro/apps/web
pm2 start npm --name "itsm-web" -- run start

# Save
pm2 save
pm2 startup
```

### Step 9: Nginx Config

```bash
sudo nano /etc/nginx/sites-available/itsm
```

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    # Frontend
    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Backend API
    location /api/ {
        proxy_pass http://localhost:3000/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # WebSocket (Live Chat)
    location /socket.io/ {
        proxy_pass http://localhost:3000/socket.io/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
    }
}
```

Enable:
```bash
sudo ln -s /etc/nginx/sites-available/itsm /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl restart nginx
```

### Step 10: SSL (Let's Encrypt)

```bash
sudo certbot --nginx -d yourdomain.com
```

Auto-renew (already setup by certbot).

---

## 🔒 Security Checklist

Before going live:

- [ ] Change JWT_SECRET (64+ random chars)
- [ ] Strong database password (16+ chars)
- [ ] `NODE_ENV=production`
- [ ] CORS limited to your domain
- [ ] SSL enabled (HTTPS)
- [ ] Firewall rules (only 22, 80, 443)
- [ ] Rate limiting on API
- [ ] `.env` NOT in Git
- [ ] Database backup (daily)
- [ ] Uptime monitoring

---

## 💾 Backup Strategy

### Daily DB Backup

```bash
# Create backup script
sudo nano /usr/local/bin/backup-itsm.sh
```

```bash
#!/bin/bash
DATE=$(date +%Y%m%d)
BACKUP_DIR="/backup/itsm"
mkdir -p $BACKUP_DIR
pg_dump -U itsm_user itsm_prod > $BACKUP_DIR/db_$DATE.sql
find $BACKUP_DIR -name "db_*.sql" -mtime +7 -delete
```

```bash
sudo chmod +x /usr/local/bin/backup-itsm.sh

# Add to cron (2 AM daily)
sudo crontab -e
# Add: 0 2 * * * /usr/local/bin/backup-itsm.sh
```

---

## 📊 Monitoring

### Uptime Monitoring (Free)
- **UptimeRobot:** https://uptimerobot.com
- Add monitors:
  - `https://yourdomain.com` (Frontend)
  - `https://yourdomain.com/api/health` (Backend)

### Error Tracking
- **Sentry:** https://sentry.io (Free tier)

### Server Monitoring
```bash
pm2 monit        # CPU/RAM
pm2 logs         # Live logs
```

---

## 📝 PM2 Common Commands

```bash
pm2 list                  # List all apps
pm2 logs itsm-api        # Backend logs
pm2 logs itsm-web        # Frontend logs
pm2 restart itsm-api     # Restart backend
pm2 restart itsm-web     # Restart frontend
pm2 stop all             # Stop all
pm2 delete all           # Delete all
pm2 monit                # Real-time monitoring
```

---

## 🔄 Update Deployment

When you push new code:

```bash
# Backend
cd /var/www/itsm-pro
git pull
cd apps/api
pnpm install
pnpm prisma migrate deploy
pnpm build
pm2 restart itsm-api

# Frontend
cd ../web
pnpm install
pnpm build
pm2 restart itsm-web
```

Or create `deploy.sh`:
```bash
#!/bin/bash
cd /var/www/itsm-pro
git pull
cd apps/api && pnpm install && pnpm prisma migrate deploy && pnpm build && pm2 restart itsm-api
cd ../web && pnpm install && pnpm build && pm2 restart itsm-web
echo "✅ Deployed!"
```

---

## 🌐 Domain Setup (Namecheap Example)

1. Buy domain: `itsmpro.com`
2. DNS Records:
   - **A Record:** `@` → EC2 IP
   - **A Record:** `www` → EC2 IP
   - **A Record:** `api` → EC2 IP (optional)
3. Wait 24-48 hours for propagation

---

## 📞 Support Info

### Demo Accounts
```
Super Admin:   superadmin@itsmpro.com / Super@123
Company Admin: admin@acme.com / Admin@123
Employee:      employee@acme.com / Password@123
Technician:    tech@acme.com / Password@123
```

### Default Database
- **Name:** itsm_prod
- **User:** itsm_user
- **Port:** 5432

### Default Ports
- Frontend: 3001
- Backend: 3000
- PostgreSQL: 5432

---

## 🚨 Troubleshooting

### Port Already in Use
```bash
# Find process on port
lsof -i :3000
kill -9 <PID>
```

### Backend Not Starting
```bash
pm2 logs itsm-api
# Check .env, DATABASE_URL, JWT_SECRET
```

### Frontend Not Building
```bash
cd apps/web
rm -rf .next node_modules
pnpm install
pnpm build
```

### Database Connection Error
```bash
sudo systemctl status postgresql
# Check DATABASE_URL in .env
```

### WebSocket Not Working
Check Nginx config has:
```nginx
location /socket.io/ {
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
}
```

---

## 📦 Windows Agent Deployment

The Windows Agent is separate. For distribution:

1. Build: `cd apps/windows-agent && dotnet publish -c Release`
2. Package as MSI (using WiX Toolset)
3. Upload MSI to your domain
4. Companies download from `/company/devices`

---

## 💡 Post-Launch Tasks

1. **First Company Create:** Use Super Admin to onboard first customer
2. **Email Testing:** Send test ticket, verify email arrives
3. **Backup Verification:** Check `/backup/itsm/` has files
4. **Monitoring Setup:** Add to UptimeRobot
5. **SSL Renewal:** Certbot auto-renews (verify with `sudo certbot renew --dry-run`)

---

## 🎯 Final URLs

After deployment:
- **Landing:** https://yourdomain.com
- **Login:** https://yourdomain.com/login
- **Super Admin:** https://yourdomain.com/superadmin
- **Company Admin:** https://yourdomain.com/company
- **Employee:** https://yourdomain.com/employee
- **Technician:** https://yourdomain.com/technician
- **API:** https://yourdomain.com/api/health

---

**🎉 Your ITSM Pro is now production-ready!**
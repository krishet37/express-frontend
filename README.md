# CI/CD Deployment: Flask + Express on EC2 with Jenkins

## Architecture Overview

```
Internet
    │
    ▼
┌──────────────────────────────────────┐
│          AWS EC2 Instance            │
│         (Ubuntu 22.04 LTS)           │
│                                      │
│  ┌─────────────┐  ┌───────────────┐  │
│  │   Express   │  │    Flask      │  │
│  │  Frontend   │──▶   Backend     │  │
│  │  Port 3000  │  │  Port 5000    │  │
│  └─────────────┘  └───────────────┘  │
│                                      │
│  ┌────────────────────────────────┐  │
│  │         Jenkins CI/CD          │  │
│  │          Port 8080             │  │
│  └────────────────────────────────┘  │
│                                      │
│  Process Manager: pm2               │
└──────────────────────────────────────┘
         │            │
         ▼            ▼
   GitHub Repo   GitHub Webhook
  (flask-backend) (express-frontend)
```

---

## Part 1: EC2 Setup & Application Deployment

### Step 1 — Launch EC2 Instance

1. Go to **AWS Console → EC2 → Launch Instance**
2. Choose **Ubuntu Server 22.04 LTS** (free-tier eligible: `t2.micro`)
3. Create/select a key pair (save the `.pem` file)
4. Configure Security Group — open the following ports:
   | Port | Purpose |
   |------|---------|
   | 22   | SSH     |
   | 3000 | Express |
   | 5000 | Flask   |
   | 8080 | Jenkins |
5. Launch and note the **Public IPv4 address**

### Step 2 — SSH into the Instance

```bash
chmod 400 your-key.pem
ssh -i your-key.pem ubuntu@<EC2-PUBLIC-IP>
```

### Step 3 — Install System Dependencies

```bash
sudo apt update && sudo apt upgrade -y

# Python
sudo apt install -y python3 python3-pip python3-venv

# Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Git
sudo apt install -y git

# pm2 (process manager)
sudo npm install -g pm2

# Verify
python3 --version
node --version
npm --version
pm2 --version
git --version
```

### Step 4 — Deploy Flask Backend

```bash
# Clone repo
cd ~
git clone https://github.com/<YOUR_USERNAME>/flask-backend.git
cd flask-backend

# Create virtual environment and install deps
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
deactivate

# Start with pm2
pm2 start "venv/bin/gunicorn -w 2 -b 0.0.0.0:5000 app:app" \
    --name flask-backend \
    --interpreter none
pm2 save
pm2 startup   # follow the printed command to enable auto-start
```

Verify: `curl http://localhost:5000/health`

### Step 5 — Deploy Express Frontend

```bash
cd ~
git clone https://github.com/<YOUR_USERNAME>/express-frontend.git
cd express-frontend

npm install

# Start with pm2
pm2 start server.js --name express-frontend -- \
    --env PORT=3000 FLASK_URL=http://localhost:5000
pm2 save
```

Verify: `curl http://localhost:3000/health`

### Step 6 — Access from Browser

- **Express frontend:** `http://<EC2-PUBLIC-IP>:3000`
- **Flask API:**        `http://<EC2-PUBLIC-IP>:5000/api/data`

---

## Part 2: Jenkins CI/CD Pipeline

### Step 1 — Install Jenkins

```bash
# Add Jenkins repo
curl -fsSL https://pkg.jenkins.io/debian-stable/jenkins.io-2023.key \
    | sudo tee /usr/share/keyrings/jenkins-keyring.asc > /dev/null

echo "deb [signed-by=/usr/share/keyrings/jenkins-keyring.asc] \
    https://pkg.jenkins.io/debian-stable binary/" \
    | sudo tee /etc/apt/sources.list.d/jenkins.list > /dev/null

sudo apt update
sudo apt install -y openjdk-17-jdk jenkins

sudo systemctl start jenkins
sudo systemctl enable jenkins
```

Get the initial admin password:
```bash
sudo cat /var/lib/jenkins/secrets/initialAdminPassword
```

Open `http://<EC2-PUBLIC-IP>:8080` and complete the setup wizard.

### Step 2 — Install Jenkins Plugins

In Jenkins → Manage Jenkins → Plugins, install:
- **Git plugin**
- **NodeJS plugin**
- **Pipeline**
- **GitHub Integration**

### Step 3 — Configure NodeJS Tool

Jenkins → Manage Jenkins → Tools → NodeJS Installations:
- Name: `NodeJS-18`
- Version: `NodeJS 18.x`

### Step 4 — Allow Jenkins to Run pm2

```bash
# Add jenkins user to ubuntu group for pm2 access
sudo usermod -aG ubuntu jenkins
# Grant sudo for pm2 commands (adjust as needed)
echo "jenkins ALL=(ALL) NOPASSWD: /usr/bin/pm2" \
    | sudo tee /etc/sudoers.d/jenkins
```

### Step 5 — Create Jenkins Pipelines

#### Flask Pipeline
1. New Item → Name: `flask-backend-pipeline` → Type: **Pipeline**
2. Under Pipeline Definition → **Pipeline script from SCM**
   - SCM: Git
   - Repository URL: `https://github.com/<YOUR_USERNAME>/flask-backend.git`
   - Branch: `*/main`
   - Script Path: `Jenkinsfile`

#### Express Pipeline
1. New Item → Name: `express-frontend-pipeline` → Type: **Pipeline**
2. Same setup pointing to `express-frontend` repo

### Step 6 — Configure GitHub Webhooks

For each repository on GitHub:

1. Settings → Webhooks → Add webhook
2. Payload URL: `http://<EC2-PUBLIC-IP>:8080/github-webhook/`
3. Content type: `application/json`
4. Events: **Just the push event**
5. Active: ✅

In Jenkins pipeline settings → enable **"GitHub hook trigger for GITScm polling"**

---

## Project Structure

```
flask-backend/
├── app.py                 # Flask application
├── requirements.txt       # Python dependencies
├── test_app.py            # pytest tests
└── Jenkinsfile            # CI/CD pipeline script

express-frontend/
├── server.js              # Express application
├── package.json           # Node.js dependencies
├── server.test.js         # Jest tests
├── public/
│   └── index.html         # Frontend UI
└── Jenkinsfile            # CI/CD pipeline script
```

---

## CI/CD Pipeline Flow

```
GitHub Push
    │
    ▼
GitHub Webhook ──► Jenkins Triggered
                        │
            ┌───────────┴───────────┐
            ▼                       ▼
    Flask Pipeline          Express Pipeline
    ┌─────────────┐         ┌─────────────┐
    │  Checkout   │         │  Checkout   │
    │  Setup venv │         │  npm ci     │
    │  Run tests  │         │  Jest tests │
    │  Deploy     │         │  Deploy     │
    │  Health ✅  │         │  Health ✅  │
    └─────────────┘         └─────────────┘
```

---

## pm2 Useful Commands

```bash
pm2 list                     # View all running processes
pm2 logs flask-backend       # View Flask logs
pm2 logs express-frontend    # View Express logs
pm2 restart all              # Restart all apps
pm2 monit                    # Real-time monitoring dashboard
```

---

## Environment Variables (Optional / Production)

Configure in Jenkins → Manage Jenkins → System → Global Properties:

| Variable     | Example Value             | Used By  |
|-------------|---------------------------|----------|
| `FLASK_URL`  | `http://localhost:5000`   | Express  |
| `PORT`       | `3000`                    | Express  |
| `SECRET_KEY` | `your-flask-secret`       | Flask    |

Or use Jenkins **Credentials** store for sensitive values.

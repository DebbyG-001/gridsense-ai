# Hosting GridSense so others can open it

The backend now serves the dashboard too, so there is **one app, one URL, no CORS or `VITE_API_URL` setup**.
Pick one option. All are untested on real accounts (I could not deploy from here); the local serving was tested.

> **Warning:** the dashboard now needs an account, but registration is open and every account is an administrator, so anyone
> with the link can register and then inject faults, change thresholds or reset data. Share the link only with judges/teammates,
> restrict by IP if you can, and shut it down after the event. Sensor ingestion (`POST /api/sensors/ingest`) stays public unless you set
> `INGEST_API_KEY` (add `-e INGEST_API_KEY=<long random string>` to `docker run`, and give the same value to the Lambda/simulators).
> Accounts live in the SQLite file; the Docker command's `-v gridsense-data:/data` keeps them across restarts. On Render/Railway free tiers
> the disk resets on redeploy, so people must register again.

## Option A - Share from your laptop (2 minutes, free, good for a live demo)
Your laptop must stay on and awake.
```bash
cd frontend && npm install && npm run build        # once
cd ../backend && source .venv/bin/activate         # Windows: .venv\Scripts\activate
uvicorn app.main:app --port 8000                   # dashboard + API on http://localhost:8000
```
In a second terminal, install `cloudflared` (https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/) and run:
```bash
cloudflared tunnel --url http://localhost:8000
```
It prints a public `https://something.trycloudflare.com` link. Send that link. (ngrok: `ngrok http 8000` works the same way.)

## Option B - AWS EC2 (stays up without your laptop; fits the AWS hackathon)
1. EC2 -> Launch instance: **Amazon Linux 2023**, **t3.micro**, create/download a key pair.
   Security group inbound: **TCP 80** (HTTP) from Anywhere (or your judges' IPs) and **TCP 22** from *My IP* only.
2. From your computer, upload the project (replace the key and host):
   ```bash
   scp -i mykey.pem gridsense-ai.zip ec2-user@<EC2-PUBLIC-DNS>:~
   ssh -i mykey.pem ec2-user@<EC2-PUBLIC-DNS>
   ```
3. On the server:
   ```bash
   sudo dnf install -y docker unzip
   sudo systemctl enable --now docker
   unzip gridsense-ai.zip && cd gridsense-ai
   sudo docker build -t gridsense .
   sudo docker run -d --name gridsense --restart unless-stopped -p 80:8000 -v gridsense-data:/data gridsense
   ```
4. Open `http://<EC2-PUBLIC-DNS>` (first start takes ~20 s while the model trains and history is generated).
   Logs: `sudo docker logs -f gridsense`. Update: rebuild and re-run the two docker commands (`docker rm -f gridsense` first).
5. Optional AWS sync (DynamoDB/SNS/S3): attach an IAM role to the instance and add
   `-e AWS_ENABLED=true -e AWS_REGION=... -e S3_BUCKET=... -e SNS_TOPIC_ARN=...` to `docker run` (see `AWS_DEPLOYMENT.md`).
It is HTTP only. That is fine for a demo; HTTPS would need CloudFront or a load balancer with a certificate.

## Option C - Render (recommended if you want an HTTPS link with no server admin)
1. Put the project on GitHub: create an empty **private** repo, then from the unzipped folder
   `git init && git add . && git commit -m "GridSense AI" && git branch -M main && git remote add origin <repo-url> && git push -u origin main`
   (`.gitignore` already keeps `.env`, databases and keys out).
2. On render.com: **New + -> Blueprint** -> connect GitHub -> choose the repo. Render reads `render.yaml`
   (Docker web service, free plan, health check `/api/health`). *(Or New + -> Web Service -> Docker, port 8000.)*
3. Wait for the first build (about 5-8 minutes: it builds the dashboard and installs Python packages).
4. Open the `https://gridsense-ai-xxxx.onrender.com` link, click **Get started**, create your account.

Free-plan behaviour: the service **sleeps after ~15 minutes without visits** (first visit then takes ~30-60 s, so open it a few minutes
before presenting), the disk is **not persistent** (accounts and data reset on redeploy or restart; history regenerates, people must
register again), and the simulator only runs while it is awake. A paid plan with a persistent disk at `/data` fixes that
(set `GRIDSENSE_DB_PATH=/data/gridsense.db` and attach the disk).

## Gemini on hosted versions
Set `GEMINI_API_KEY` where the app runs: Render -> service -> Environment; EC2/Docker -> add `-e GEMINI_API_KEY=...` to `docker run`;
local -> `backend/.env`. Anyone logged in can use the AI features and spend your key's quota (limited to 20 calls/min per user), so
keep the link private and delete or rotate the key after the event.

## After hosting
Open the link on your phone to check the mobile layout, then use **Settings -> Reset demo data** before presenting.

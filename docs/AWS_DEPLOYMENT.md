# AWS deployment (beginner-friendly)

> **Status:** written and linted, **not tested against a live AWS account** (none was available while building).
> Do a full dry run well before the demo. Use **one region** everywhere (e.g. `us-east-1`).
> Costs for this demo are small (on-demand DynamoDB, tiny S3, one t3.micro) but delete everything afterwards.

The app works fully offline. AWS adds: **IoT Core + Lambda** (ingestion path), **DynamoDB** (mirror of readings/devices/alerts),
**S3** (model + history CSV), **SNS** (critical-alert email). SageMaker is optional future work.

## Step 0 - Credentials (never commit these)
Install the AWS CLI, then `aws configure` (use an IAM user with limited rights, not root). boto3 picks credentials up automatically.

## Step 1 - Data services via CloudFormation (easiest)
Console -> CloudFormation -> Create stack -> upload `infrastructure/template.yaml`. Parameters:
- `BackendUrl`: leave a placeholder (e.g. `http://example.com:8000`) for now; update after Step 3.
- `AlertEmail`: your email (confirm the SNS subscription email you receive).

It creates DynamoDB tables (`gridsense-readings`, `-devices`, `-alerts`), an S3 bucket, the SNS topic, the forwarder
Lambda and the IoT rule. Note the **Outputs** (bucket name, SNS topic ARN).
*(Prefer clicking? Create the three tables with partition keys `device_id` / `device_id` / `alert_id`(String) and sort key `ts` (String) on readings.)*

## Step 2 - Run the backend with AWS sync (still on your laptop)
In `backend/.env`:
```
AWS_ENABLED=true
AWS_REGION=us-east-1
S3_BUCKET=<bucket from outputs>
SNS_TOPIC_ARN=<topic ARN from outputs>
```
Restart the backend. Inject a fault: items appear in the DynamoDB tables, and the critical alert emails you.
Upload the model: `cd backend && python -m app.ml.train --upload`.
Minimum IAM permissions for the backend: `dynamodb:PutItem` on the 3 tables, `sns:Publish` on the topic, `s3:PutObject` on the bucket.

## Step 3 - Put the backend on EC2 (so Lambda can reach it)
Follow **Option B in `HOSTING.md`** (one Docker container serves API + dashboard). Use port 80 for judges; for the Lambda use
`BackendUrl=http://<EC2 public DNS>` . Give the instance an IAM role with the permissions from Step 2 (no keys on the server).
Update the Lambda environment variable `BACKEND_URL` (or the stack parameter) once you have the address.

## Step 4 - IoT Core as the data source
Stop the built-in simulator (dashboard -> Demo controls -> Stop), then from `backend/`:
```
python -m app.simulator.iot_publisher --interval 2
```
It publishes simulated readings to topic `gridsense/readings` -> IoT rule -> Lambda -> backend `/api/sensors/ingest`.
Check the flow in IoT Core -> MQTT test client (subscribe to `gridsense/readings`) and Lambda -> Monitor -> CloudWatch logs.
Anomalies can be injected into this stream by editing the publisher's fleet (`set_mode`) or via the standalone keyboard simulator.

## Step 5 - Dashboard
Already hosted: the same container serves the dashboard at `http://<EC2 public DNS>/` (see `HOSTING.md`).

## Troubleshooting
| Symptom | Fix |
|---|---|
| `AccessDeniedException` in backend log | IAM role/user lacks the permission; the app keeps running (AWS calls are best-effort) |
| No rows in DynamoDB | `AWS_ENABLED` not `true`, wrong region, or table names differ from `.env` |
| Lambda timeouts | EC2 security group blocks 8000, or `BACKEND_URL` wrong |
| No SNS email | confirm the subscription email; check spam |

## Clean-up
Delete the CloudFormation stack (empty the S3 bucket first), terminate the EC2 instance, delete the website bucket.

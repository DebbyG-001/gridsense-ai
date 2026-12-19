# Hackathon presentation kit

## Slide outline (8 slides, ~5 min + 2 min live demo)

1. **Title** - GridSense AI: spot abnormal electricity patterns earlier. Team, one-line promise.
2. **Problem** - Unplanned transformer/equipment faults cause outages and costly emergency repairs; monitoring is often threshold-only or manual. *(Add one sourced statistic of your own; do not quote numbers you cannot cite.)*
3. **Solution** - IoT readings -> ML anomaly detection -> risk score -> maintenance recommendation -> alert, on one dashboard.
4. **Architecture** - use the diagram in `ARCHITECTURE.md`; highlight "IoT Core can replace the simulator without backend changes".
5. **How the AI works** - Isolation Forest trained on healthy data; explainable (which sensor, how many σ). Say clearly: *flags unusual patterns, does not predict failure dates.*
6. **LIVE DEMO** (below).
7. **AWS services + Gemini** - IoT Core, Lambda, DynamoDB, S3, SNS (+ SageMaker as the next step). Be precise about what is deployed.
8. **Impact, limits, next steps** - limits: simulated data, demo thresholds, no auth. Next: real sensor pilot, labelled failure history for forecasting, SageMaker endpoint, Cognito auth, SMS alerts.

## Live demo script (2 min)

| Time | Do | Say |
|---|---|---|
| 0:00 | Overview, all green | "8 transformers streaming simulated readings every 2 s. All low risk." |
| 0:20 | Demo controls: TX-003, Overheating, **Inject fault** | "Now we simulate a cooling failure." |
| 0:30 | Watch row TX-003 / Live Monitoring | "Temperature climbs, the model flags it, risk goes LOW -> HIGH -> CRITICAL." |
| 0:50 | **Anomaly Detection** page | "Here is *why*: temperature is 6σ above normal - the model is explainable." |
| 1:10 | **Alert Centre** -> Acknowledge -> Resolve | "Operators own the alert; critical ones also go to SNS email." |
| 1:20 | Alert -> **Explain with AI**, or AI Assistant | "Gemini turns the model output into plain language, grounded in live data. It explains - the ML model detects." |
| 1:30 | **Predictive Maintenance** -> Schedule | "Recommendation: authorised technician inspects within hours. No fake failure date." |
| 1:45 | Clear anomaly, risk decays | "Back to normal. Reset demo data on the Settings page between runs." |

Backup if the network/AWS fails: the app is fully local - run it offline and show the AWS console screenshots.

## Likely judge questions

- **Is the data real?** No - simulated, labelled in the UI. The ingest API accepts real sensors (`simulated:false`).
- **Does it predict failures?** No. It detects unusual patterns and prioritises inspection; a forecast needs validated models and real failure history.
- **Why Isolation Forest?** Unsupervised, so it works without labelled failures; fast; explainable with per-sensor deviations.
- **Are the thresholds real safety limits?** No - configurable demonstration values; real limits come from equipment specs and standards.
- **Where is Gemini used?** As the explanation layer: grounded chat, alert explanations, report drafts. It never decides anomalies or risk, and the prompt forbids failure predictions.
- **What's actually on AWS?** Be exact (see `AWS_DEPLOYMENT.md`): IoT Core/Lambda path, DynamoDB mirror, SNS, S3 - whichever you deployed.
- **Scale?** Serverless ingestion (IoT Core/Lambda/DynamoDB) scales; the single backend and SQLite are demo choices - next: containerise on ECS/App Runner, DynamoDB as primary store.
- **Security?** No secrets in code, IAM roles, CORS-restricted; demo has no login - Cognito is the next step.

## Pre-demo checklist
- [ ] `pytest` passes, `npm run build` passes
- [ ] Settings -> Reset demo data (clean slate)
- [ ] Rehearse twice with a timer; browser zoom 100-110 %, full screen
- [ ] Phone-width screen checked once (responsive layout)
- [ ] AWS: tables receiving data, SNS email confirmed, Lambda logs clean
- [ ] Screenshots of every page + AWS console saved as backup

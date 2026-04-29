# AWS EC2 G4 GPU Instance Monitor → Slack

An AWS Lambda function that scans all AWS regions for running G3/G4 GPU EC2 instances and sends a formatted summary to Slack using Block Kit.

## How It Works

1. Lambda triggers (e.g. via EventBridge Scheduler on a cron)
2. Queries every enabled AWS region for G3/G4 GPU instances in `pending` or `running` state
3. Posts a Block Kit message to Slack with region, name, ID, IP, and instance type

## Setup

### 1. Deploy the Lambda

- Runtime: **Node.js 18.x**
- Handler: `index.handler`
- Timeout: 30+ seconds (scans all regions)

### 2. Set Environment Variable

| Variable | Value |
|---|---|
| `SLACK_WEBHOOK_URL` | `/services/XXXX/YYYY/ZZZZ` (path portion of your Slack webhook URL) |

Create a Slack incoming webhook at [api.slack.com/apps](https://api.slack.com/apps) and copy the path after `https://hooks.slack.com`.

### 3. IAM Permissions

The Lambda execution role needs:

```json
{
  "Effect": "Allow",
  "Action": [
    "ec2:DescribeRegions",
    "ec2:DescribeInstances"
  ],
  "Resource": "*"
}
```

### 4. Schedule (Optional)

Use **EventBridge Scheduler** to run daily:

```
cron(0 9 * * ? *)
```

## Monitored Instance Types

All G3 and G4 GPU families:
`g3s.xlarge`, `g3.4xlarge`, `g3.8xlarge`, `g3.16xlarge`,
`g4ad.xlarge` → `g4ad.16xlarge`,
`g4dn.xlarge` → `g4dn.metal`

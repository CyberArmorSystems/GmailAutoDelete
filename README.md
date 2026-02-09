# Gmail Auto-Delete Script

Automate your Gmail inbox cleanup with this powerful Google Apps Script. Safely delete old emails with granular filtering, comprehensive reporting, and multi-channel notifications.

**Repository**: https://github.com/CyberArmorSystems/GmailAutoDelete  
**Version**: 1.0.0  
**License**: MIT

---

## 🎉 Release Notes - v1.0.0

**Release Date**: February 9, 2026

### What's New

This is the **initial release** of Gmail Auto-Delete Script, featuring a complete suite of email management tools with advanced safety mechanisms.

### ✨ New Features

- **Automated Email Deletion**: Safely delete emails older than a specified timeframe (e.g., "1y", "6m", "3m", "1m", "1w")
- **Configurable Email Filtering**: Exclude emails based on labels, senders, subject keywords, and size. Protect important emails using starred or specified labels.
- **Dry Run Mode**: Test the script's behavior without actual deletion
- **Multi-Channel Notifications**: Send execution reports via Email, Microsoft Teams, and Slack
- **Anomaly Detection**: Alerts for unusual deletion patterns to prevent accidental data loss
- **Adaptive Batch Sizing**: Automatically adjusts batch size based on execution conditions
- **Timeout Protection**: Resume execution after timeouts with automatic state tracking
- **Blackout Periods**: Schedule protected hours and days when the script won't run
- **Daily Run Limits**: Control maximum executions per day to prevent abuse
- **Comprehensive Logging**: Detailed execution reports for debugging and monitoring

### 🔒 Safety Features

- Permanent Delete or Trash options (with Trash as default)
- Starred email protection
- Label-based exclusion rules
- Sender and subject keyword filtering
- Size-based filtering
- Dry Run preview mode before actual deletion
- Anomaly detection to catch unexpected behavior
- Resume capability after execution timeout

### 🐛 Known Limitations

- Requires Google Account with Gmail enabled
- Subject to Google Apps Script quotas (execution time limits)
- Batch operations limited to ~100 threads per execution on free tier

### 📦 Dependencies

- Google Apps Script (standard)
- Gmail API (standard - no additional setup required)

### ✅ Tested On

- Google Workspace personal accounts
- Gmail personal accounts
- Google Workspace organizational accounts

### 🔄 Version Information

- **Semantic Version**: 1.0.0
- **Status**: Stable
- **Support**: Community-driven

---

## Features

- **Configurable Email Aging**: Delete emails older than a specific timeframe (e.g., "1y", "6m")
- **Multiple Reporting Options**: Never send (0), Always send (1), Errors only (2)
- **Multi-Channel Notifications**: Email, Microsoft Teams, Slack
- **Safety Features**: Dry Run Mode (preview before delete), Label Protection (exclude important labels), Sender/Subject Filtering, Starred Email Protection, Size-Based Filtering
- **Advanced Execution Logic**: Permanent Delete or Trash options, Anomaly Detection, Timeout Protection with Resume, Blackout Periods, Daily Run Limits, Adaptive Batch Sizing

---

## Quick Start

### 1. Access Google Apps Script

Go to https://script.google.com/home and create a new project.

### 2. Copy the Script

Copy the complete script from autoDeleteOldEmails.gs and paste it into your project.

### 3. Configure Settings

Edit the configuration section at the top:

var EMAIL_AGE = "1y";
var SKIP_LABELS = ["hold", "important"];
var DRY_RUN = true;
var RECIPIENT_EMAIL = "your-email@example.com";

### 4. Test with Dry Run

Set var DRY_RUN = true; to enable preview mode.

Click **Run** → autoDeleteOldEmails and check the logs (Ctrl + Enter) to verify behavior.

### 5. Enable Production

Set var DRY_RUN = false; to disable preview mode.

### 6. Set Up Automation

Click **Triggers** (clock icon) and add a time-driven trigger for autoDeleteOldEmails.

---

## Configuration Options

### Core Settings

| Variable | Type | Description |
|----------|------|-------------|
| EMAIL_AGE | String | Timeframe: "1y", "6m", "3m", etc. |
| SKIP_LABELS | Array | Labels to protect: ["hold", "important"] |
| BATCH_SIZE | Number | Threads per batch (default: 100) |
| TIMEOUT_SECONDS | Number | Stop before limit (default: 300) |

### Delete Options

| Variable | Type | Description |
|----------|------|-------------|
| PERMANENT_DELETE | Boolean | Bypass trash or move to trash |
| DRY_RUN | Boolean | Preview mode (true) or actual delete (false) |
| EXCLUDE_STARRED | Boolean | Protect all starred emails |

### Filtering

| Variable | Type | Description |
|----------|------|-------------|
| EXCLUDE_SENDERS | Array | Protect emails from these senders |
| INCLUDE_ONLY_SENDERS | Array | Only delete from these senders (empty = all) |
| EXCLUDE_SUBJECT_KEYWORDS | Array | Exclude emails with these keywords |
| MIN_EMAIL_SIZE_MB | Number | Only delete emails larger than this |

### Safety & Limits

| Variable | Type | Description |
|----------|------|-------------|
| MAX_RUNS_PER_DAY | Number | Maximum executions per day |
| MINIMUM_THREADS_TO_DELETE | Number | Skip if fewer threads found |
| ADAPTIVE_BATCH_SIZE | Boolean | Auto-adjust batch size |
| ANOMALY_DETECTION | Boolean | Alert if deletion count spikes |
| MAX_DELETION_INCREASE | Number | Anomaly threshold (%) |
| ENABLE_RESUME | Boolean | Resume after timeout |

### Blackout Periods

| Variable | Type | Description |
|----------|------|-------------|
| BLACKOUT_HOURS | Array | Hours to skip: [9, 10, 11] |
| BLACKOUT_DAYS | Array | Days to skip: [0, 6] (0=Sunday) |

### Reporting

| Variable | Type | Description |
|----------|------|-------------|
| REPORT_OPTION | Number | 0=Never, 1=Always, 2=Errors only |
| RECIPIENT_EMAIL | String | Primary email for reports |
| CC_EMAIL | String | Additional recipient (optional) |
| USE_HTML_EMAIL | Boolean | HTML or plain text |
| SEND_TO_TEAMS | Boolean | Enable Teams notifications |
| SEND_TO_SLACK | Boolean | Enable Slack notifications |

### Webhooks

| Variable | Type | Description |
|----------|------|-------------|
| TEAMS_WEBHOOK_URL | String | Microsoft Teams webhook URL |
| SLACK_WEBHOOK_URL | String | Slack webhook URL |

---

## Configuration Examples

### Example 1: Safe Basic Setup

var EMAIL_AGE = "2y";
var DRY_RUN = false;
var SKIP_LABELS = ["important"];
var EXCLUDE_STARRED = true;
var REPORT_OPTION = 1;
var RECIPIENT_EMAIL = "your-email@example.com";

### Example 2: Advanced Cleanup

var EMAIL_AGE = "1y";
var SKIP_LABELS = ["hold", "important", "archive"];
var EXCLUDE_SENDERS = ["boss@company.com", "legal@company.com"];
var EXCLUDE_SUBJECT_KEYWORDS = ["invoice", "contract"];
var MIN_EMAIL_SIZE_MB = 10;
var PERMANENT_DELETE = true;
var SEND_TO_TEAMS = true;
var BATCH_SIZE = 50;

### Example 3: Conservative Testing

var DRY_RUN = true;
var REPORT_OPTION = 1;
var BLACKOUT_HOURS = [9, 10, 11, 12];
var ANOMALY_DETECTION = true;
var ENABLE_RESUME = true;

---

## Integration Guides

### Microsoft Teams

1. Go to your Teams channel
2. Click **More options** (⋯) → **Connectors**
3. Search for **Incoming Webhook**
4. Click **Configure**
5. Name the webhook (e.g., "Gmail Auto-Delete")
6. Click **Create**
7. Copy the webhook URL
8. Paste into TEAMS_WEBHOOK_URL in the script
9. Set SEND_TO_TEAMS = true

### Slack

1. Go to https://api.slack.com/apps
2. Click **Create New App** → **From scratch**
3. Name your app and select your workspace
4. Go to **Incoming Webhooks**
5. Toggle **Activate Incoming Webhooks** on
6. Click **Add New Webhook to Workspace**
7. Select your channel and click **Allow**
8. Copy the webhook URL
9. Paste into SLACK_WEBHOOK_URL in the script
10. Set SEND_TO_SLACK = true

---

## Troubleshooting

### Script Won't Run

Check:
- Authorization permissions granted
- Gmail API enabled
- Review logs (Ctrl+Enter)

### Emails Not Deleting

Check:
- DRY_RUN = false is set
- Search query matches your filters
- Email age is correct
- Labels/senders are configured properly

### Timeout Issues

Solution:
- Reduce BATCH_SIZE to 50
- Enable ADAPTIVE_BATCH_SIZE = true
- Enable ENABLE_RESUME = true
- Run more frequently with smaller batches

### Reports Not Sending

Check:
- REPORT_OPTION is 1 or 2
- RECIPIENT_EMAIL is valid
- Not using example domains (@example.com)
- Check script logs for errors

### Teams/Slack Not Working

Check:
- Webhook URL is correct
- SEND_TO_TEAMS or SEND_TO_SLACK is true
- Webhook hasn't expired
- Regenerate if idle for long period

---

## Important Warnings

### Permanent Deletion

When PERMANENT_DELETE = true, emails bypass trash and cannot be recovered. Always test with DRY_RUN = true first.

### Starred Emails

Ensure EXCLUDE_STARRED = true if you use starred emails to mark important messages.

### Label Protection

List all labels containing important emails in SKIP_LABELS.

### Sender Protection

Use EXCLUDE_SENDERS to protect critical contacts (boss, legal, finance).

---

## DISCLAIMER & LIABILITY

THIS SCRIPT PERFORMS IRREVERSIBLE DATA DELETION

### No Warranty

This software is provided "as is" without warranty of any kind. Use at your own risk.

### NOT Liable For

- Loss of emails or data
- Unauthorized account access
- Accidental deletion
- Gmail/Google Workspace damage
- Service interruption
- Loss of profits

### Your Responsibilities

1. Test with DRY_RUN = true first
2. Backup important emails
3. Review all settings carefully
4. Understand PERMANENT_DELETE is irreversible
5. Comply with applicable laws
6. Monitor execution regularly
7. Accept full responsibility for data loss

### Assumption of Risk

By using this script, you:
- Acknowledge the risks of automated deletion
- Accept FULL RESPONSIBILITY for any data loss
- Will NOT hold authors liable
- Understand Google's Terms of Service apply

---

## License

MIT License - See LICENSE file

Copyright © 2026 Cyber Armor Systems

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.

---

## Support

- Issues: GitHub Issues
- Discussions: GitHub Discussions
- Contributions: Pull requests welcome!

---

## About Cyber Armor Systems

We help small and medium-sized businesses stay secure, productive, and prepared with:

- 24/7 IT support and monitoring
- Proactive threat detection
- Right-sized cybersecurity solutions
- Cloud migration and backup
- Compliance consulting

Website: https://cyberarmorsystems.com

---

## Version History

| Version | Date | Notes |
|---------|------|-------|
| 1.0.0 | Feb 9, 2026 | Initial release - Complete automation suite with multi-channel notifications and advanced safety features |

---

## Legal Notice

Not affiliated with Google, Gmail, Microsoft Teams, or Slack. All trademarks are property of their respective owners. Use is subject to Google's Terms of Service and all applicable data protection laws (GDPR, CCPA, LGPD, etc.).

Questions? Visit the GitHub repository

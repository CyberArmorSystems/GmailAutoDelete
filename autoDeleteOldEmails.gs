// ===========================
// GMAIL AUTO-DELETE SCRIPT
// ===========================

// ===========================
// CORE CONFIGURATION
// ===========================
var EMAIL_AGE = "1y";                    // Use 'm' for months, 'y' for years (e.g., "6m", "2y")
var SKIP_LABELS = ["hold", "important"]; // Array of labels to protect from deletion
var BATCH_SIZE = 100;                    // Number of threads to process per run
var TIMEOUT_SECONDS = 300;               // Stop execution before Google's 6-minute timeout

// ===========================
// DELETE OPTIONS
// ===========================
var PERMANENT_DELETE = false;            // true = permanently delete, false = move to trash
var DRY_RUN = true;                      // true = preview only, false = actually delete
var EXCLUDE_STARRED = true;              // Don't delete starred/flagged emails

// ===========================
// EMAIL FILTERING OPTIONS
// ===========================
var EXCLUDE_SENDERS = [];                // e.g., ["boss@company.com", "important@client.com"]
var INCLUDE_ONLY_SENDERS = [];           // Leave empty to target all senders
var EXCLUDE_SUBJECT_KEYWORDS = [];       // e.g., ["invoice", "receipt", "contract"]
var MIN_EMAIL_SIZE_MB = 0;               // 0 = no size filter, 5 = only delete emails 5MB+

// ===========================
// EXECUTION LIMITS & SAFETY
// ===========================
var MAX_RUNS_PER_DAY = 50;                // Maximum executions allowed per day
var MINIMUM_THREADS_TO_DELETE = 1;       // Skip execution if fewer threads found
var ADAPTIVE_BATCH_SIZE = true;          // Adjust batch size based on available time
var INITIAL_BATCH_SIZE = 100;
var ANOMALY_DETECTION = true;            // Alert if deletion count suddenly spikes
var MAX_DELETION_INCREASE = 50;          // % increase before triggering alert
var ENABLE_RESUME = true;                // Resume from last position if script times out

// ===========================
// TIME-BASED RESTRICTIONS
// ===========================
var BLACKOUT_HOURS = [];                 // e.g., [9, 10, 11] = don't run 9-11 AM
var BLACKOUT_DAYS = [];                  // e.g., [0, 6] = don't run Sunday (0) or Saturday (6)

// ===========================
// EMAIL REPORTING CONFIGURATION
// ===========================
var REPORT_OPTION = 1;                   // 0 = Never send, 1 = Always send, 2 = Only if errors
var RECIPIENT_EMAIL = "your-email@example.com";
var CC_EMAIL = "";                       // Leave empty "" for no CC
var USE_HTML_EMAIL = true;               // Use HTML formatting instead of plain text
var REPORT_FREQUENCY = "daily";          // "daily", "weekly", "monthly" for aggregation
var AGGREGATE_REPORTS = false;           // true = combine multiple runs into one report

// ===========================
// TEAMS WEBHOOK CONFIGURATION
// ===========================
var TEAMS_WEBHOOK_URL = "";              // Paste your Teams Webhook URL here
var SEND_TO_TEAMS = false;               // true to enable Teams notifications

// ===========================
// SLACK WEBHOOK CONFIGURATION
// ===========================
var SLACK_WEBHOOK_URL = "";              // Paste your Slack Webhook URL here
var SEND_TO_SLACK = false;               // true to enable Slack notifications

// ===========================
// ERROR TRACKING
// ===========================
var errorLog = [];                       // Stores all errors and warnings
var warningLog = [];                     // Stores warnings
var executionLogs = [];                  // Stores entire log

// ===========================
// BRANDING & LINKS
// ===========================
var SCRIPT_VERSION = "1.0.0";
var REPO_URL = "https://github.com/CyberArmorSystems/GmailAutoDelete";
var COMPANY_NAME = "Cyber Armor Systems";
var COMPANY_WEBSITE = "https://cyberarmorsystems.com";
var FACEBOOK_URL = "https://www.facebook.com/cyberarmorsystems/";
var LINKEDIN_URL = "https://www.linkedin.com/company/cyberarmorsystems/";

// Logging helper
function logMessage(message) {
  var timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "hh:mm:ss a");
  var logEntry = timestamp + "\tInfo\t" + message;
  executionLogs.push(logEntry);
  Logger.log(message);
}

// AUTO-FIX Resume Index
function autoFixResumeIndex() {
  var scriptProperties = PropertiesService.getScriptProperties();
  var resumeIndex = parseInt(scriptProperties.getProperty("resumeIndex")) || 0;

  if (resumeIndex === 0) {
    return {
      status: "clean",
      message: "Resume index is clean (0). No fix needed.",
      previousIndex: 0,
      newIndex: 0,
      fixed: false
    };
  }

  // Get current thread count to validate resume index
  var searchQuery = buildSearchQuery();
  var allThreads;
  
  try {
    allThreads = GmailApp.search(searchQuery);
  } catch (e) {
    logMessage("⚠️ WARNING: Could not validate resume index (search failed): " + e.toString());
    return {
      status: "error",
      message: "Could not validate resume index due to search error",
      error: e.toString(),
      fixed: false
    };
  }

  var totalAvailableThreads = allThreads.length;

  // Check if resume index is beyond available threads
  if (resumeIndex >= totalAvailableThreads) {
    logMessage("⚠️ RESUME INDEX ERROR DETECTED");
    logMessage("   Resume Index: " + resumeIndex);
    logMessage("   Available Threads: " + totalAvailableThreads);
    logMessage("   Status: Resume index exceeds available threads");
    logMessage("");
    logMessage("🔄 AUTO-FIXING: Resetting resume index to 0");
    
    try {
      scriptProperties.deleteProperty("resumeIndex");
      logMessage("✓ Resume index has been cleared");
      logMessage("✓ Script will process all " + totalAvailableThreads + " threads from the beginning");
      logMessage("");
      
      return {
        status: "fixed",
        message: "Resume index was stuck and has been reset to 0",
        previousIndex: resumeIndex,
        newIndex: 0,
        totalThreads: totalAvailableThreads,
        fixed: true
      };
    } catch (e) {
      logMessage("❌ ERROR: Failed to reset resume index: " + e.toString());
      return {
        status: "error",
        message: "Failed to reset resume index",
        error: e.toString(),
        fixed: false
      };
    }
  } else {
    logMessage("✓ Resume index is valid");
    logMessage("   Current Resume Index: " + resumeIndex);
    logMessage("   Available Threads: " + totalAvailableThreads);
    logMessage("   Remaining threads to process: " + (totalAvailableThreads - resumeIndex));
    logMessage("");
    
    return {
      status: "valid",
      message: "Resume index is within valid range",
      currentIndex: resumeIndex,
      totalThreads: totalAvailableThreads,
      remaining: totalAvailableThreads - resumeIndex,
      fixed: false
    };
  }
}


// ===========================
// MAIN FUNCTION
// ===========================

function autoDeleteOldEmails() {
  // Reset logs at start
  errorLog = [];
  warningLog = [];
  executionLogs = [];

  var startTime = new Date().getTime();
  var startTimeFormatted = Utilities.formatDate(new Date(startTime), Session.getScriptTimeZone(), "M/d/yyyy, h:mm:ss a");

  try {
    logMessage("========== SCRIPT EXECUTION STARTED ==========");

    // Auto-fix Resume Index
    var resumeFixResult = autoFixResumeIndex();
    logMessage("");

    // Validate configuration at startup
    var configErrors = validateConfiguration();
    if (configErrors.length > 0) {
      for (var i = 0; i < configErrors.length; i++) {
        errorLog.push(configErrors[i]);
        logMessage("❌ CONFIG ERROR: " + configErrors[i]);
      }
      sendErrorReport(configErrors);
      return;
    }

    logMessage("Start Time: " + startTimeFormatted);
    logMessage("Dry Run Mode: " + (DRY_RUN ? "ENABLED" : "DISABLED"));
    logMessage("Permanent Delete: " + (PERMANENT_DELETE ? "ENABLED" : "DISABLED"));
    logMessage("Skip Labels: " + SKIP_LABELS.join(", "));
    logMessage("Timeout set to: " + TIMEOUT_SECONDS + " seconds");
    logMessage("Email age filter: " + EMAIL_AGE);
    logMessage("Batch size: " + BATCH_SIZE);
    logMessage("Adaptive Batch Size: " + (ADAPTIVE_BATCH_SIZE ? "ENABLED" : "DISABLED"));
    logMessage("Anomaly Detection: " + (ANOMALY_DETECTION ? "ENABLED" : "DISABLED"));
    logMessage("Resume Enabled: " + (ENABLE_RESUME ? "ENABLED" : "DISABLED"));
    logMessage("");

    // Build search query with error checking
    var searchQuery = buildSearchQuery();
    if (!searchQuery) {
      errorLog.push("Failed to build search query");
      logMessage("❌ ERROR: Failed to build search query");
      return;
    }

    logMessage("Search query: " + searchQuery);
    logMessage("");

    // Get adaptive batch size if enabled
    var currentBatchSize = INITIAL_BATCH_SIZE;
    if (ADAPTIVE_BATCH_SIZE) {
      try {
        currentBatchSize = getAdaptiveBatchSize();
        logMessage("Adaptive batch size enabled. Using: " + currentBatchSize + " threads per batch");
      } catch (e) {
        warningLog.push("Failed to get adaptive batch size: " + e.toString());
        logMessage("⚠️ WARNING: Failed to get adaptive batch size, using default: " + e.toString());
        currentBatchSize = INITIAL_BATCH_SIZE;
      }
    }

    // Get resume position (NOW auto-fix has cleared it if it was stuck)
    var resumeIndex = 0;
    if (ENABLE_RESUME) {
      try {
        resumeIndex = getResumePosition();
        if (resumeIndex > 0) {
          logMessage("✓ Resuming from thread index: " + resumeIndex);
        } else {
          logMessage("✓ Starting fresh - no previous resume index found");
        }
      } catch (e) {
        warningLog.push("Failed to get resume position: " + e.toString());
        logMessage("⚠️ WARNING: Failed to get resume position, starting from beginning: " + e.toString());
        resumeIndex = 0;
      }
    }

    logMessage("");

    // Search for threads with error checking
    var allThreads;
    try {
      allThreads = GmailApp.search(searchQuery);
    } catch (e) {
      errorLog.push("Gmail search failed: " + e.toString());
      logMessage("❌ ERROR: Gmail search failed: " + e.toString());
      return;
    }

    var threadsFound = allThreads.length;
    logMessage("Found " + threadsFound + " threads to process.");
    logMessage("");

    // Check anomaly detection
    if (ANOMALY_DETECTION && threadsFound > 0) {
      try {
        var previousCount = getLastDeletionCount();
        if (previousCount > 0) {
          var percentageIncrease = ((threadsFound - previousCount) / previousCount) * 100;
          if (percentageIncrease > MAX_DELETION_INCREASE) {
            errorLog.push("ANOMALY DETECTED: Deletion count increased by " + percentageIncrease.toFixed(2) + "% (Previous: " + previousCount + ", Current: " + threadsFound + ")");
            logMessage("❌ ANOMALY DETECTED: Deletion count increased by " + percentageIncrease.toFixed(2) + "%");
            logMessage("   Previous count: " + previousCount);
            logMessage("   Current count: " + threadsFound);
            logMessage("   Max allowed increase: " + MAX_DELETION_INCREASE + "%");
            logMessage("");
            sendAnomalyAlert(threadsFound, previousCount, percentageIncrease);
            return;
          }
        }
      } catch (e) {
        warningLog.push("Anomaly detection check failed: " + e.toString());
        logMessage("⚠️ WARNING: Anomaly detection check failed: " + e.toString());
      }
    }

    // Check minimum threads requirement
    if (threadsFound < MINIMUM_THREADS_TO_DELETE) {
      warningLog.push("Execution skipped: Found only " + threadsFound + " threads (minimum: " + MINIMUM_THREADS_TO_DELETE + ")");
      logMessage("⚠️ SKIPPED: Found only " + threadsFound + " threads (minimum required: " + MINIMUM_THREADS_TO_DELETE + ")");
      logMessage("");
      return;
    }

    // Check blackout periods
    if (isBlackoutPeriod()) {
      warningLog.push("Execution skipped: Currently in blackout period");
      logMessage("⚠️ SKIPPED: Currently in blackout period");
      logMessage("");
      return;
    }

    // Check daily run limit
    if (exceedsMaxRunsPerDay()) {
      warningLog.push("Execution skipped: Maximum runs per day (" + MAX_RUNS_PER_DAY + ") exceeded");
      logMessage("⚠️ SKIPPED: Maximum runs per day (" + MAX_RUNS_PER_DAY + ") exceeded");
      logMessage("");
      return;
    }

    var totalDeleted = 0;
    var errors = 0;
    var batchCount = 0;
    var failedThreads = [];

    logMessage("Starting email deletion process...");
    logMessage("");

    // Keep running until timeout
    while ((new Date().getTime() - startTime) / 1000 < TIMEOUT_SECONDS) {
      // Get next batch of threads
      var endIndex = Math.min(resumeIndex + currentBatchSize, allThreads.length);
      var batch = allThreads.slice(resumeIndex, endIndex);

      // If no threads in batch, we've processed all
      if (batch.length === 0) {
        logMessage("✅ All threads processed successfully!");
        logMessage("");
        break;
      }

      batchCount++;
      var batchDeleted = 0;
      var batchErrors = 0;

      // Process each thread in the batch
      for (var i = 0; i < batch.length; i++) {
        try {
          var thread = batch[i];

          if (!DRY_RUN) {
            try {
              if (PERMANENT_DELETE) {
                GmailApp.trashThreads([thread]);
              } else {
                thread.moveToTrash();
              }
              totalDeleted++;
              batchDeleted++;
              logMessage("✓ Thread deleted: " + thread.getId());
            } catch (deleteError) {
              errors++;
              batchErrors++;
              failedThreads.push({
                index: resumeIndex + i,
                error: deleteError.toString(),
                threadId: thread.getId()
              });
              logMessage("❌ ERROR deleting thread " + (resumeIndex + i) + ": " + deleteError.toString());
            }
          } else {
            // Dry run mode - just log what would be deleted
            batchDeleted++;
            totalDeleted++;
            logMessage("[DRY RUN] Would delete thread: " + thread.getId());
          }
        } catch (e) {
          errors++;
          batchErrors++;
          failedThreads.push({
            index: resumeIndex + i,
            error: e.toString(),
            threadId: "unknown"
          });
          logMessage("❌ ERROR processing thread: " + e.toString());
        }
      }

      logMessage("Batch " + batchCount + ": Processed " + batch.length + " threads | Deleted: " + batchDeleted + " | Errors: " + batchErrors + " | Total so far: " + totalDeleted);
      logMessage("");

      // Update resume position
      resumeIndex = endIndex;
      if (ENABLE_RESUME) {
        try {
          saveResumePosition(resumeIndex);
        } catch (e) {
          warningLog.push("Failed to save resume position: " + e.toString());
          logMessage("⚠️ WARNING: Failed to save resume position: " + e.toString());
        }
      }

      // Check timeout before next batch
      var elapsedSeconds = (new Date().getTime() - startTime) / 1000;
      if (elapsedSeconds >= TIMEOUT_SECONDS) {
        logMessage("⏱️ Timeout reached (" + elapsedSeconds.toFixed(2) + "s). Pausing execution.");
        logMessage("Saved resume position: " + resumeIndex + " / " + allThreads.length);
        logMessage("");
        warningLog.push("Script timeout reached at " + elapsedSeconds.toFixed(2) + " seconds. Resumed from index: " + resumeIndex);
        break;
      }

      // Adaptive batch size adjustment
      if (ADAPTIVE_BATCH_SIZE && batchCount % 5 === 0) {
        try {
          var newBatchSize = getAdaptiveBatchSize();
          if (newBatchSize !== currentBatchSize) {
            logMessage("Adjusting batch size from " + currentBatchSize + " to " + newBatchSize);
            currentBatchSize = newBatchSize;
          }
        } catch (e) {
          warningLog.push("Failed to adjust batch size: " + e.toString());
          logMessage("⚠️ WARNING: Failed to adjust batch size: " + e.toString());
        }
      }
    }

    // Calculate execution time
    var endTime = new Date().getTime();
    var executionTimeSeconds = (endTime - startTime) / 1000;
    var endTimeFormatted = Utilities.formatDate(new Date(endTime), Session.getScriptTimeZone(), "M/d/yyyy, h:mm:ss a");
    var deletionRate = threadsFound > 0 ? ((totalDeleted / threadsFound) * 100).toFixed(2) : 0;

    // Log execution summary
    logMessage("========== EXECUTION SUMMARY ==========");
    logMessage("Threads Found: " + threadsFound);
    logMessage("Threads Deleted: " + totalDeleted);
    logMessage("Deletion Rate: " + deletionRate + "%");
    logMessage("Errors Encountered: " + errors);
    logMessage("Failed Threads: " + failedThreads.length);
    logMessage("Total Batches Processed: " + batchCount);
    logMessage("Total execution time: " + executionTimeSeconds.toFixed(2) + " seconds");
    logMessage("Script started at: " + startTimeFormatted);
    logMessage("Script ended at: " + endTimeFormatted);
    logMessage("=========================================");
    logMessage("");

    if (errors > 0) {
      logMessage("⚠️ ERRORS ENCOUNTERED:");
      for (var j = 0; j < Math.min(failedThreads.length, 10); j++) {
        logMessage("  Error " + (j + 1) + ": " + failedThreads[j].error + " (Thread index: " + failedThreads[j].index + ")");
      }
      if (failedThreads.length > 10) {
        logMessage("  ... and " + (failedThreads.length - 10) + " more errors");
      }
      logMessage("");
    }

    // Save last deletion count
    try {
      saveLastDeletionCount(totalDeleted);
    } catch (e) {
      warningLog.push("Failed to save last deletion count: " + e.toString());
      logMessage("⚠️ WARNING: Failed to save last deletion count: " + e.toString());
    }

    // Send report BEFORE script exits
    if (REPORT_OPTION === 1 || (REPORT_OPTION === 2 && errors > 0)) {
      try {
        logMessage("Sending execution report...");
        sendReport(threadsFound, totalDeleted, errors, executionTimeSeconds, deletionRate, startTimeFormatted, endTimeFormatted, batchCount, failedThreads, errorLog, warningLog, executionLogs);
        logMessage("✓ Report sent successfully");
      } catch (e) {
        logMessage("❌ ERROR sending report: " + e.toString());
        errorLog.push("Failed to send report: " + e.toString());
      }
    }

    // Send to Teams if enabled
    if (SEND_TO_TEAMS && TEAMS_WEBHOOK_URL) {
      try {
        logMessage("Sending Teams notification...");
        sendTeamsNotification(threadsFound, totalDeleted, errors, executionTimeSeconds);
        logMessage("✓ Teams notification sent");
      } catch (e) {
        warningLog.push("Failed to send Teams notification: " + e.toString());
        logMessage("⚠️ WARNING: Failed to send Teams notification: " + e.toString());
      }
    }

    // Send to Slack if enabled
    if (SEND_TO_SLACK && SLACK_WEBHOOK_URL) {
      try {
        logMessage("Sending Slack notification...");
        sendSlackNotification(threadsFound, totalDeleted, errors, executionTimeSeconds);
        logMessage("✓ Slack notification sent");
      } catch (e) {
        warningLog.push("Failed to send Slack notification: " + e.toString());
        logMessage("⚠️ WARNING: Failed to send Slack notification: " + e.toString());
      }
    }

    logMessage("========== SCRIPT EXECUTION COMPLETED ==========");

  } catch (e) {
    logMessage("❌ FATAL ERROR: " + e.toString());
    errorLog.push("FATAL ERROR: " + e.toString());
    sendErrorReport(errorLog);
  }
}

// ===========================
// HELPER FUNCTIONS
// ===========================

// Validate configuration at startup
function validateConfiguration() {
  var errors = [];

  // Check required fields
  if (!RECIPIENT_EMAIL || RECIPIENT_EMAIL === "") {
    errors.push("RECIPIENT_EMAIL is not set");
  }

  if (TIMEOUT_SECONDS <= 0) {
    errors.push("TIMEOUT_SECONDS must be greater than 0");
  }

  if (BATCH_SIZE <= 0) {
    errors.push("BATCH_SIZE must be greater than 0");
  }

  if (INITIAL_BATCH_SIZE <= 0) {
    errors.push("INITIAL_BATCH_SIZE must be greater than 0");
  }

  if (MAX_RUNS_PER_DAY <= 0) {
    errors.push("MAX_RUNS_PER_DAY must be greater than 0");
  }

  if (MINIMUM_THREADS_TO_DELETE < 0) {
    errors.push("MINIMUM_THREADS_TO_DELETE cannot be negative");
  }

  // Check email format
  if (RECIPIENT_EMAIL && !RECIPIENT_EMAIL.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
    errors.push("RECIPIENT_EMAIL is not a valid email address");
  }

  if (CC_EMAIL && CC_EMAIL !== "" && !CC_EMAIL.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
    errors.push("CC_EMAIL is not a valid email address");
  }

  // Check Teams webhook if enabled
  if (SEND_TO_TEAMS && (!TEAMS_WEBHOOK_URL || TEAMS_WEBHOOK_URL === "")) {
    errors.push("SEND_TO_TEAMS is enabled but TEAMS_WEBHOOK_URL is empty");
  }

  // Check Slack webhook if enabled
  if (SEND_TO_SLACK && (!SLACK_WEBHOOK_URL || SLACK_WEBHOOK_URL === "")) {
    errors.push("SEND_TO_SLACK is enabled but SLACK_WEBHOOK_URL is empty");
  }

  return errors;
}

// Build search query with error checking
function buildSearchQuery() {
  try {
    var searchQuery = "older_than:" + EMAIL_AGE;

    for (var i = 0; i < SKIP_LABELS.length; i++) {
      if (SKIP_LABELS[i] && SKIP_LABELS[i] !== "") {
        searchQuery += " -label:" + SKIP_LABELS[i];
      }
    }

    if (EXCLUDE_STARRED) {
      searchQuery += " -is:starred";
    }

    if (EXCLUDE_SENDERS.length > 0) {
      searchQuery += " -from:(" + EXCLUDE_SENDERS.join(" OR ") + ")";
    }

    if (INCLUDE_ONLY_SENDERS.length > 0) {
      searchQuery += " from:(" + INCLUDE_ONLY_SENDERS.join(" OR ") + ")";
    }

    if (EXCLUDE_SUBJECT_KEYWORDS.length > 0) {
      searchQuery += " -subject:(" + EXCLUDE_SUBJECT_KEYWORDS.join(" OR ") + ")";
    }

    if (MIN_EMAIL_SIZE_MB > 0) {
      searchQuery += " larger:" + (MIN_EMAIL_SIZE_MB * 1024 * 1024);
    }

    return searchQuery;
  } catch (e) {
    Logger.log("❌ ERROR building search query: " + e.toString());
    return null;
  }
}

// Get adaptive batch size based on previous execution
function getAdaptiveBatchSize() {
  var scriptProperties = PropertiesService.getScriptProperties();
  var lastBatchSize = parseInt(scriptProperties.getProperty("lastBatchSize")) || INITIAL_BATCH_SIZE;
  var lastExecutionTime = parseFloat(scriptProperties.getProperty("lastExecutionTime")) || 0;

  // Adjust based on previous execution time
  if (lastExecutionTime > 0) {
    var targetExecutionTime = TIMEOUT_SECONDS * 0.8; // Use 80% of timeout
    if (lastExecutionTime > targetExecutionTime) {
      // Reduce batch size if we're taking too long
      return Math.max(Math.floor(lastBatchSize * 0.8), 5);
    } else if (lastExecutionTime < targetExecutionTime * 0.5) {
      // Increase batch size if we have plenty of time
      return Math.min(Math.floor(lastBatchSize * 1.2), 500);
    }
  }

  return lastBatchSize;
}

// Get resume position from script properties
function getResumePosition() {
  var scriptProperties = PropertiesService.getScriptProperties();
  return parseInt(scriptProperties.getProperty("resumeIndex")) || 0;
}

// Save resume position to script properties
function saveResumePosition(index) {
  var scriptProperties = PropertiesService.getScriptProperties();
  scriptProperties.setProperty("resumeIndex", index.toString());
  scriptProperties.setProperty("lastExecutionTime", ((new Date().getTime()) / 1000).toString());
}

// Get last deletion count from script properties
function getLastDeletionCount() {
  var scriptProperties = PropertiesService.getScriptProperties();
  return parseInt(scriptProperties.getProperty("lastDeletionCount")) || 0;
}

// Save last deletion count to script properties
function saveLastDeletionCount(count) {
  var scriptProperties = PropertiesService.getScriptProperties();
  scriptProperties.setProperty("lastDeletionCount", count.toString());
}

// Check if current time is in blackout period
function isBlackoutPeriod() {
  var now = new Date();
  var hour = now.getHours();
  var day = now.getDay();

  if (BLACKOUT_HOURS.indexOf(hour) !== -1) {
    return true;
  }

  if (BLACKOUT_DAYS.indexOf(day) !== -1) {
    return true;
  }

  return false;
}

// Check if max runs per day has been exceeded
function exceedsMaxRunsPerDay() {
  var scriptProperties = PropertiesService.getScriptProperties();
  var today = new Date().toDateString();
  var lastRunDate = scriptProperties.getProperty("lastRunDate");
  var runCount = parseInt(scriptProperties.getProperty("runCount")) || 0;

  if (lastRunDate !== today) {
    scriptProperties.setProperty("lastRunDate", today);
    scriptProperties.setProperty("runCount", "1");
    return false;
  }

  runCount++;
  scriptProperties.setProperty("runCount", runCount.toString());

  return runCount > MAX_RUNS_PER_DAY;
}

// Send anomaly alert email
function sendAnomalyAlert(current, previous, increase) {
  var message = "⚠️ ANOMALY ALERT: Deletion count increased by " + increase.toFixed(2) + "% " +
    "(Previous: " + previous + ", Current: " + current + ")";

  if (RECIPIENT_EMAIL) {
    GmailApp.sendEmail(RECIPIENT_EMAIL, "Gmail Auto-Delete: Anomaly Detected", message);
  }
}

// Send error report for configuration issues
function sendErrorReport(errors) {
  var subject = "Gmail Auto-Delete: Configuration Errors";
  var plainTextBody = "GMAIL AUTO-DELETE - CONFIGURATION ERRORS\n" +
    "=========================================\n\n" +
    "The script encountered configuration errors and did not execute.\n\n" +
    "ERRORS FOUND:\n";

  for (var i = 0; i < errors.length; i++) {
    plainTextBody += (i + 1) + ". " + errors[i] + "\n";
  }

  plainTextBody += "\nPLEASE REVIEW AND FIX:\n" +
    "1. Check your configuration variables at the top of the script\n" +
    "2. Verify all required fields are properly set\n" +
    "3. Ensure email addresses are valid\n" +
    "4. Check webhook URLs if Teams/Slack notifications are enabled\n\n" +
    "Timestamp: " + new Date().toString();

  if (RECIPIENT_EMAIL) {
    GmailApp.sendEmail(RECIPIENT_EMAIL, subject, plainTextBody);
  }
}

// Send execution report email with detailed information and error tracking
function sendReport(threadsFound, threadsDeleted, errors, executionTime, deletionRate, startTime, endTime, batchCount, failedThreads, errorLog, warningLog) {
  var subject = "Gmail Auto-Delete Report - " + new Date().toLocaleDateString();

  // Plain text version with detailed information
  var plainTextBody =
    "GMAIL AUTO-DELETE EXECUTION REPORT\n" +
    "==================================\n\n" +
    "EXECUTION DETAILS:\n" +
    "  Start Time: " + startTime + "\n" +
    "  End Time: " + endTime + "\n" +
    "  Total Execution Time: " + executionTime.toFixed(2) + " seconds\n" +
    "  Status: " + (errors === 0 ? "Completed Successfully" : "Completed with Errors") + "\n\n" +
    "PROCESSING SUMMARY:\n" +
    "  Total Threads Found: " + threadsFound + "\n" +
    "  Total Threads Deleted: " + threadsDeleted + "\n" +
    "  Deletion Rate: " + deletionRate + "%\n" +
    "  Batches Processed: " + batchCount + "\n" +
    "  Errors Encountered: " + errors + "\n" +
    "  Failed Thread Operations: " + failedThreads.length + "\n\n" +
    "CONFIGURATION USED:\n" +
    "  Email Age Filter: " + EMAIL_AGE + "\n" +
    "  Protected Labels: " + SKIP_LABELS.join(", ") + "\n" +
    "  Batch Size: " + BATCH_SIZE + "\n" +
    "  Dry Run Mode: " + (DRY_RUN ? "ENABLED" : "DISABLED") + "\n" +
    "  Permanent Delete: " + (PERMANENT_DELETE ? "ENABLED" : "DISABLED") + "\n" +
    "  Exclude Starred: " + (EXCLUDE_STARRED ? "ENABLED" : "DISABLED") + "\n" +
    "  Adaptive Batch Size: " + (ADAPTIVE_BATCH_SIZE ? "ENABLED" : "DISABLED") + "\n" +
    "  Anomaly Detection: " + (ANOMALY_DETECTION ? "ENABLED" : "DISABLED") + "\n\n" +
    "FILTERING OPTIONS:\n";

  if (EXCLUDE_SENDERS.length > 0) {
    plainTextBody += "  Excluded Senders: " + EXCLUDE_SENDERS.join(", ") + "\n";
  } else {
    plainTextBody += "  Excluded Senders: None\n";
  }

  if (INCLUDE_ONLY_SENDERS.length > 0) {
    plainTextBody += "  Include Only Senders: " + INCLUDE_ONLY_SENDERS.join(", ") + "\n";
  } else {
    plainTextBody += "  Include Only Senders: None\n";
  }

  if (EXCLUDE_SUBJECT_KEYWORDS.length > 0) {
    plainTextBody += "  Excluded Subject Keywords: " + EXCLUDE_SUBJECT_KEYWORDS.join(", ") + "\n";
  } else {
    plainTextBody += "  Excluded Subject Keywords: None\n";
  }

  if (MIN_EMAIL_SIZE_MB > 0) {
    plainTextBody += "  Minimum Email Size: " + MIN_EMAIL_SIZE_MB + " MB\n";
  } else {
    plainTextBody += "  Minimum Email Size: No filter\n";
  }

  // Add error details if any
  if (errors > 0 && failedThreads.length > 0) {
    plainTextBody += "\n❌ ERROR DETAILS:\n";
    for (var i = 0; i < Math.min(failedThreads.length, 10); i++) {
      plainTextBody += "  Error " + (i + 1) + ": " + failedThreads[i].error + "\n";
    }
    if (failedThreads.length > 10) {
      plainTextBody += "  ... and " + (failedThreads.length - 10) + " more errors\n";
    }
  }

  // Add warnings if any
  if (warningLog.length > 0) {
    plainTextBody += "\n⚠️ WARNINGS:\n";
    for (var i = 0; i < Math.min(warningLog.length, 10); i++) {
      plainTextBody += "  Warning " + (i + 1) + ": " + warningLog[i] + "\n";
    }
    if (warningLog.length > 10) {
      plainTextBody += "  ... and " + (warningLog.length - 10) + " more warnings\n";
    }
  }

  plainTextBody += "\nNOTES:\n" +
    "  This is an automated report from Gmail Auto-Delete Script.\n" +
    "  Review the settings above to ensure they match your requirements.\n" +
    "  If Dry Run was enabled, no emails were actually deleted.\n" +
    "  Check error details above if the script did not perform as expected.\n\n" +
    "Made with ☕ by " + COMPANY_NAME + " (" + COMPANY_WEBSITE + ")\n" +
    "Stay connected: Facebook (" + FACEBOOK_URL + ") | LinkedIn (" + LINKEDIN_URL + ")\n\n" +
    "Gmail Auto-Delete Script v" + SCRIPT_VERSION + " (" + REPO_URL + ")\n" +
    "Generated: " + new Date().toString();

  // HTML version with error highlighting
  var statusColor = errors > 0 ? "#ff6b6b" : "#4CAF50";
  var statusText = errors > 0 ? "Completed with Errors" : "Completed Successfully";

  var htmlBody =
    "<div style='font-family: Arial, sans-serif; color: #333; max-width: 800px; margin: 0 auto;'>" +
    "<h2 style='background-color: " + statusColor + "; color: white; padding: 15px; border-radius: 5px; margin: 0;'>Gmail Auto-Delete Report</h2>" +
    "<div style='margin: 20px 0;'>" +
    "<h3 style='color: #4CAF50; border-bottom: 2px solid #4CAF50; padding-bottom: 5px;'>Execution Details</h3>" +
    "<table style='border-collapse: collapse; width: 100%;'>" +
    "<tr style='background-color: #f9f9f9;'><td style='border: 1px solid #ddd; padding: 8px;'><strong>Start Time</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + startTime + "</td></tr>" +
    "<tr><td style='border: 1px solid #ddd; padding: 8px;'><strong>End Time</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + endTime + "</td></tr>" +
    "<tr style='background-color: #f9f9f9;'><td style='border: 1px solid #ddd; padding: 8px;'><strong>Total Execution Time</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + executionTime.toFixed(2) + " seconds</td></tr>" +
    "<tr><td style='border: 1px solid #ddd; padding: 8px;'><strong>Status</strong></td><td style='border: 1px solid #ddd; padding: 8px;'><span style='color: " + (errors > 0 ? "red" : "green") + "; font-weight: bold;'>" + statusText + "</span></td></tr>" +
    "</table>" +
    "</div>" +

    "<div style='margin: 20px 0;'>" +
    "<h3 style='color: #4CAF50; border-bottom: 2px solid #4CAF50; padding-bottom: 5px;'>Processing Summary</h3>" +
    "<table style='border-collapse: collapse; width: 100%;'>" +
    "<tr style='background-color: #f9f9f9;'><td style='border: 1px solid #ddd; padding: 8px;'><strong>Total Threads Found</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + threadsFound + "</td></tr>" +
    "<tr><td style='border: 1px solid #ddd; padding: 8px;'><strong>Total Threads Deleted</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + threadsDeleted + "</td></tr>" +
    "<tr style='background-color: #f9f9f9;'><td style='border: 1px solid #ddd; padding: 8px;'><strong>Deletion Rate</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + deletionRate + "%</td></tr>" +
    "<tr><td style='border: 1px solid #ddd; padding: 8px;'><strong>Batches Processed</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + batchCount + "</td></tr>" +
    "<tr style='background-color: " + (errors > 0 ? "#ffe0e0" : "#f9f9f9") + ";'><td style='border: 1px solid #ddd; padding: 8px;'><strong>Errors Encountered</strong></td><td style='border: 1px solid #ddd; padding: 8px;'><span style='color: " + (errors > 0 ? "red" : "green") + "; font-weight: bold;'>" + errors + "</span></td></tr>" +
    "<tr><td style='border: 1px solid #ddd; padding: 8px;'><strong>Failed Thread Operations</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + failedThreads.length + "</td></tr>" +
    "</table>" +
    "</div>" +

    "<div style='margin: 20px 0;'>" +
    "<h3 style='color: #4CAF50; border-bottom: 2px solid #4CAF50; padding-bottom: 5px;'>Configuration Used</h3>" +
    "<table style='border-collapse: collapse; width: 100%;'>" +
    "<tr style='background-color: #f9f9f9;'><td style='border: 1px solid #ddd; padding: 8px;'><strong>Email Age Filter</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + EMAIL_AGE + "</td></tr>" +
    "<tr><td style='border: 1px solid #ddd; padding: 8px;'><strong>Protected Labels</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + (SKIP_LABELS.length > 0 ? SKIP_LABELS.join(", ") : "None") + "</td></tr>" +
    "<tr style='background-color: #f9f9f9;'><td style='border: 1px solid #ddd; padding: 8px;'><strong>Batch Size</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + BATCH_SIZE + "</td></tr>" +
    "<tr><td style='border: 1px solid #ddd; padding: 8px;'><strong>Dry Run Mode</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + (DRY_RUN ? "<span style='color: orange; font-weight: bold;'>ENABLED</span>" : "DISABLED") + "</td></tr>" +
    "<tr style='background-color: #f9f9f9;'><td style='border: 1px solid #ddd; padding: 8px;'><strong>Permanent Delete</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + (PERMANENT_DELETE ? "ENABLED" : "DISABLED") + "</td></tr>" +
    "<tr><td style='border: 1px solid #ddd; padding: 8px;'><strong>Exclude Starred</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + (EXCLUDE_STARRED ? "ENABLED" : "DISABLED") + "</td></tr>" +
    "<tr style='background-color: #f9f9f9;'><td style='border: 1px solid #ddd; padding: 8px;'><strong>Adaptive Batch Size</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + (ADAPTIVE_BATCH_SIZE ? "ENABLED" : "DISABLED") + "</td></tr>" +
    "<tr><td style='border: 1px solid #ddd; padding: 8px;'><strong>Anomaly Detection</strong></td><td style='border: 1px solid #ddd; padding: 8px;'>" + (ANOMALY_DETECTION ? "ENABLED" : "DISABLED") + "</td></tr>" +
    "</table>" +
    "</div>";

  // Add error details section if errors exist
  if (errors > 0 && failedThreads.length > 0) {
    htmlBody +=
      "<div style='margin: 20px 0; padding: 15px; background-color: #ffe0e0; border-left: 4px solid #ff0000; border-radius: 3px;'>" +
      "<h3 style='color: #ff0000; margin-top: 0;'>Error Details</h3>" +
      "<ul style='margin: 10px 0;'>";

    for (var i = 0; i < Math.min(failedThreads.length, 10); i++) {
      htmlBody += "<li><strong>Error " + (i + 1) + ":</strong> " + failedThreads[i].error + "</li>";
    }

    if (failedThreads.length > 10) {
      htmlBody += "<li><strong>... and " + (failedThreads.length - 10) + " more errors</strong></li>";
    }

    htmlBody += "</ul></div>";
  }

  // Add warnings section if warnings exist
  if (warningLog.length > 0) {
    htmlBody +=
      "<div style='margin: 20px 0; padding: 15px; background-color: #fff3cd; border-left: 4px solid #ffc107; border-radius: 3px;'>" +
      "<h3 style='color: #856404; margin-top: 0;'>Warnings</h3>" +
      "<ul style='margin: 10px 0;'>";

    for (var i = 0; i < Math.min(warningLog.length, 10); i++) {
      htmlBody += "<li>" + warningLog[i] + "</li>";
    }

    if (warningLog.length > 10) {
      htmlBody += "<li><strong>... and " + (warningLog.length - 10) + " more warnings</strong></li>";
    }

    htmlBody += "</ul></div>";
  }

  htmlBody +=
    "<div style='margin: 20px 0; padding: 15px; background-color: #e8f5e9; border-left: 4px solid #4CAF50; border-radius: 3px;'>" +
    "<p style='margin: 0;'><strong>Note:</strong> This is an automated report from the Gmail Auto-Delete Script. Review the settings above to ensure they match your requirements. If Dry Run was enabled, no emails were actually deleted. Check error details above if the script did not perform as expected.</p>" +
    "</div>" +

    "<div style='margin-top: 30px; padding: 20px 0; border-top: 2px solid #ddd;'>" +
    "<p style='margin: 10px 0; font-size: 14px;'>Made with ☕ by <a href='" + COMPANY_WEBSITE + "' style='color: #002f54; text-decoration: none; font-weight: bold;'>" + COMPANY_NAME + "</a></p>" +
    "<p style='margin: 15px 0; font-size: 14px;'>Stay connected: " +
    "<a href='" + FACEBOOK_URL + "' style='color: #1877F2; text-decoration: none; font-weight: bold;'>f Facebook</a> | " +
    "<a href='" + LINKEDIN_URL + "' style='color: #0A66C2; text-decoration: none; font-weight: bold;'>in LinkedIn</a>" +
    "</p>" +
    "</div>" +

    "<div style='margin-top: 20px; padding-top: 15px; border-top: 1px solid #ddd; font-size: 11px; color: #999;'>" +
    "<p style='margin: 5px 0;'><a href='" + REPO_URL + "' style='color: #999; text-decoration: none;'>Gmail Auto-Delete Script v" + SCRIPT_VERSION + "</a></p>" +
    "<p style='margin: 5px 0;'>Generated: " + new Date().toString() + "</p>" +
    "</div>" +
    "</div>";

  if (USE_HTML_EMAIL) {
    GmailApp.sendEmail(RECIPIENT_EMAIL, subject, plainTextBody, { htmlBody: htmlBody });
  } else {
    GmailApp.sendEmail(RECIPIENT_EMAIL, subject, plainTextBody);
  }

  if (CC_EMAIL && CC_EMAIL !== "") {
    MailApp.sendEmail(CC_EMAIL, subject, plainTextBody);
  }
}

// Send Teams webhook notification
function sendTeamsNotification(threadsFound, threadsDeleted, errors, executionTime) {
  var payload = {
    "@type": "MessageCard",
    "@context": "https://schema.org/extensions",
    "summary": "Gmail Auto-Delete Report",
    "themeColor": errors > 0 ? "ff0000" : "00ff00",
    "sections": [
      {
        "activityTitle": "Gmail Auto-Delete Execution Report",
        "facts": [
          { "name": "Threads Found", "value": threadsFound.toString() },
          { "name": "Threads Deleted", "value": threadsDeleted.toString() },
          { "name": "Errors", "value": errors.toString() },
          { "name": "Execution Time", "value": executionTime.toFixed(2) + "s" },
          { "name": "Timestamp", "value": new Date().toString() }
        ]
      }
    ]
  };

  var options = {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload)
  };

  try {
    UrlFetchApp.fetch(TEAMS_WEBHOOK_URL, options);
  } catch (e) {
    Logger.log("Error sending Teams notification: " + e.toString());
  }
}

// Send Slack webhook notification
function sendSlackNotification(threadsFound, threadsDeleted, errors, executionTime) {
  var payload = {
    "text": "Gmail Auto-Delete Report",
    "blocks": [
      {
        "type": "header",
        "text": {
          "type": "plain_text",
          "text": "Gmail Auto-Delete Execution Report"
        }
      },
      {
        "type": "section",
        "fields": [
          {
            "type": "mrkdwn",
            "text": "*Threads Found:*\n" + threadsFound
          },
          {
            "type": "mrkdwn",
            "text": "*Threads Deleted:*\n" + threadsDeleted
          },
          {
            "type": "mrkdwn",
            "text": "*Errors:*\n" + errors
          },
          {
            "type": "mrkdwn",
            "text": "*Execution Time:*\n" + executionTime.toFixed(2) + "s"
          }
        ]
      }
    ]
  };

  var options = {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload)
  };

  try {
    UrlFetchApp.fetch(SLACK_WEBHOOK_URL, options);
  } catch (e) {
    Logger.log("Error sending Slack notification: " + e.toString());
  }
}


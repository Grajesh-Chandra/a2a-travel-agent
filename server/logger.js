/**
 * Server Logger Utility
 * Winston-based logging with file rotation and console output
 */

import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const logsDir = path.join(__dirname, '..', 'logs');

// Custom format for console output with colors
const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'HH:mm:ss.SSS' }),
  winston.format.colorize({ all: true }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return `[${timestamp}] ${level}: ${message}${metaStr}`;
  })
);

// JSON format for file output
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.json()
);

// Create file transport with daily rotation
const fileTransport = new DailyRotateFile({
  filename: path.join(logsDir, 'server-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '14d',
  format: fileFormat,
});

// Error file transport
const errorFileTransport = new DailyRotateFile({
  filename: path.join(logsDir, 'error-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '14d',
  level: 'error',
  format: fileFormat,
});

// A2A protocol-specific transport for debugging agent communication
const a2aFileTransport = new DailyRotateFile({
  filename: path.join(logsDir, 'a2a-%DATE%.log'),
  datePattern: 'YYYY-MM-DD',
  maxSize: '20m',
  maxFiles: '7d',
  format: fileFormat,
});

// Main logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'debug',
  transports: [
    new winston.transports.Console({ format: consoleFormat }),
    fileTransport,
    errorFileTransport,
  ],
});

// A2A protocol-specific logger for agent communication
const a2aLogger = winston.createLogger({
  level: 'debug',
  transports: [
    new winston.transports.Console({ format: consoleFormat }),
    a2aFileTransport,
  ],
});

// Log types for A2A protocol debugging
export const LogType = {
  SYSTEM: 'SYSTEM',
  REQUEST: 'REQUEST',
  TOOL_CALL: 'TOOL_CALL',
  TOOL_RESULT: 'TOOL_RESULT',
  RESPONSE: 'RESPONSE',
  ERROR: 'ERROR',
};

// Log colors/badges for frontend
export const LogTypeConfig = {
  SYSTEM: { color: '#8b5cf6', emoji: '🟣', label: 'SYSTEM' },
  REQUEST: { color: '#3b82f6', emoji: '🔵', label: 'REQUEST' },
  TOOL_CALL: { color: '#eab308', emoji: '🟡', label: 'TOOL_CALL' },
  TOOL_RESULT: { color: '#22c55e', emoji: '🟢', label: 'TOOL_RESULT' },
  RESPONSE: { color: '#ffffff', emoji: '⚪', label: 'RESPONSE' },
  ERROR: { color: '#ef4444', emoji: '🔴', label: 'ERROR' },
};

/**
 * Create a structured log entry for A2A protocol debugging
 */
export function createA2ALogEntry(type, label, data = {}) {
  const entry = {
    id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    type,
    typeConfig: LogTypeConfig[type],
    timestamp: new Date().toISOString(),
    timestampShort: new Date().toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      fractionalSecondDigits: 3,
    }),
    label,
    data,
  };

  a2aLogger.info(label, { type, data });
  return entry;
}

/**
 * Log A2A protocol initialization
 */
export function logA2AInit(serverInfo) {
  return createA2ALogEntry(LogType.SYSTEM, 'A2A Session Initialized', {
    protocolVersion: '1.0',
    serverName: serverInfo.name,
    serverVersion: serverInfo.version,
    capabilities: serverInfo.capabilities,
  });
}

/**
 * Log agent registration
 */
export function logAgentRegistration(agents) {
  return createA2ALogEntry(LogType.SYSTEM, `Registered ${agents.length} A2A agents`, {
    agents: agents.map(a => ({ id: a.id, name: a.name, role: a.role })),
  });
}

/**
 * Log outgoing API request
 */
export function logApiRequest(requestData) {
  return createA2ALogEntry(LogType.REQUEST, '→ Ollama API Request', {
    model: requestData.model,
    messageCount: requestData.messages?.length,
    agentId: requestData.agentId,
    payload: requestData,
  });
}

/**
 * Log agent task dispatch
 */
export function logAgentTask(agentId, taskTitle, taskData) {
  return createA2ALogEntry(LogType.TOOL_CALL, `→ Task dispatched to ${agentId}`, {
    agentId,
    taskTitle,
    taskData,
  });
}

/**
 * Log agent task result
 */
export function logAgentResult(agentId, result, durationMs) {
  return createA2ALogEntry(LogType.TOOL_RESULT, `← ${agentId} completed (${durationMs}ms)`, {
    agentId,
    result,
    durationMs,
  });
}

/**
 * Log final response
 */
export function logResponse(response) {
  return createA2ALogEntry(LogType.RESPONSE, '← Final Response', {
    stopReason: response.done_reason || response.done ? 'end_turn' : 'tool_use',
    content: response.message?.content,
  });
}

/**
 * Log error
 */
export function logError(error, context = {}) {
  return createA2ALogEntry(LogType.ERROR, `Error: ${error.message}`, {
    message: error.message,
    stack: error.stack,
    ...context,
  });
}

/**
 * Clear old log files from previous sessions
 * Call this on server startup to ensure fresh logs
 */
export function clearOldLogs() {
  try {
    // Ensure logs directory exists
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
      logger.info('Created logs directory');
      return;
    }

    const files = fs.readdirSync(logsDir);
    let clearedCount = 0;

    files.forEach(file => {
      const filePath = path.join(logsDir, file);
      // Clear .log files and audit .json files
      if (file.endsWith('.log') || file.endsWith('.json')) {
        try {
          fs.unlinkSync(filePath);
          clearedCount++;
        } catch (e) {
          // File might be in use, try truncating instead for .log files
          if (file.endsWith('.log')) {
            fs.writeFileSync(filePath, '');
            clearedCount++;
          }
        }
      }
    });

    if (clearedCount > 0) {
      logger.info(`Cleared ${clearedCount} old log/audit files for fresh session`);
    }
  } catch (err) {
    logger.warn('Could not clear old logs:', { error: err.message });
  }
}

/**
 * Initialize logging - call this when server starts
 */
export function initializeLogging() {
  // Ensure logs directory exists
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }

  // Clear old logs for fresh session
  clearOldLogs();

  logger.info('Logging initialized', {
    logsDir,
    level: process.env.LOG_LEVEL || 'debug',
  });
}

export default logger;

const LOG_LEVELS = { error: 0, warn: 1, info: 2, http: 3, debug: 4 };
const LEVEL_COLORS = {
  error: "\x1b[31m",
  warn: "\x1b[33m",
  info: "\x1b[36m",
  http: "\x1b[35m",
  debug: "\x1b[90m",
  reset: "\x1b[0m",
};

const shouldLog = (level) => {
  const current = process.env.LOG_LEVEL || "info";
  return LOG_LEVELS[level] <= LOG_LEVELS[current];
};

const formatTime = () => new Date().toISOString();

export const logger = {
  error: (message, meta) => {
    if (!shouldLog("error")) return;
    console.error(`${formatTime()} [ERROR]: ${message}`, meta || "");
  },
  warn: (message, meta) => {
    if (!shouldLog("warn")) return;
    console.warn(`${formatTime()} [WARN]: ${message}`, meta || "");
  },
  info: (message, meta) => {
    if (!shouldLog("info")) return;
    console.log(`${formatTime()} [INFO]: ${message}`, meta || "");
  },
  http: (message, meta) => {
    if (!shouldLog("http")) return;
    console.log(`${formatTime()} [HTTP]: ${message}`, meta || "");
  },
  debug: (message, meta) => {
    if (!shouldLog("debug")) return;
    console.log(`${formatTime()} [DEBUG]: ${message}`, meta || "");
  },
};

export default logger;

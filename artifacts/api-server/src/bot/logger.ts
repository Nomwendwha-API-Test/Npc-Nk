export type LogLevel = "info" | "warn" | "error";

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  message: string;
  details: string | null;
}

const MAX_LOGS = 200;
const logs: LogEntry[] = [];
let counter = 0;

export function addLog(level: LogLevel, message: string, details?: string) {
  counter++;
  const entry: LogEntry = {
    id: `log-${counter}-${Date.now()}`,
    timestamp: new Date().toISOString(),
    level,
    message,
    details: details ?? null,
  };
  logs.unshift(entry);
  if (logs.length > MAX_LOGS) logs.pop();
}

export function getLogs(): LogEntry[] {
  return [...logs];
}

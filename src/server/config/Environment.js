/**
 * Environment configuration and validation for the Tulip MCP server
 */

import dotenv from 'dotenv';
import path from 'path';
import { createRequire } from 'module';
import { logger } from '../utils/Logger.js';

const { version: packageVersion } = createRequire(import.meta.url)('../../../package.json');

// A non-negative number from the environment; 0 is a valid value (e.g. no retries)
function readNumber(name, fallback) {
  const value = Number(process.env[name]);
  return process.env[name] !== undefined && process.env[name] !== '' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

/**
 * Environment configuration class that handles all environment variable loading and validation
 */
export class Environment {
  constructor({ envPath: customEnvPath, skipEnvFile = false } = {}) {
    if (!skipEnvFile) this.loadEnvFile(customEnvPath);
    this.loadConfiguration();
    this.validateConfiguration();
    this.logConfiguration();
  }

  loadEnvFile(customEnvPath) {
    // Determine the path to the .env file.
    // 1. Use the custom path if provided.
    // 2. Otherwise, fall back to the current working directory.
    const envPath = customEnvPath || path.join(process.cwd(), '.env');
    const result = dotenv.config({ path: envPath });

    // Debug environment loading
    if (result.error) {
      console.error(`Error loading .env file: ${result.error.message}`);
      console.error(`Attempted to load .env file from: ${path.resolve(envPath)}`);
      // It's not a fatal error here, as env vars could be set globally.
      // The validation step will catch missing required variables.
    }
  }

  loadConfiguration() {
    // Core Tulip API configuration
    this.apiKey = process.env.TULIP_API_KEY;
    this.apiSecret = process.env.TULIP_API_SECRET;
    this.baseUrl = process.env.TULIP_BASE_URL;

    // Remove trailing slash from baseUrl if it exists
    if (this.baseUrl && this.baseUrl.endsWith('/')) {
      this.baseUrl = this.baseUrl.slice(0, -1);
    }

    this.workspaceId = process.env.TULIP_WORKSPACE_ID;

    // MCP server configuration
    this.serverName = process.env.MCP_SERVER_NAME || 'tulip-mcp';
    this.serverVersion = process.env.MCP_SERVER_VERSION || packageVersion;

    // Rate limiting configuration
    this.maxRetries = readNumber('MCP_MAX_RETRIES', 3);
    this.baseDelay = readNumber('MCP_BASE_DELAY', 1000);
    this.maxDelay = readNumber('MCP_MAX_DELAY', 30000);
    this.timeoutMs = readNumber('MCP_REQUEST_TIMEOUT', 60000);

    // Tool selection configuration
    this.enabledTools = process.env.ENABLED_TOOLS;

    // Determine API key type based on workspace ID presence
    this.isWorkspaceApiKey = !this.workspaceId || this.workspaceId === '';
    this.isAccountApiKey = !this.isWorkspaceApiKey;
  }

  validateConfiguration() {
    if (!this.apiKey || !this.apiSecret || !this.baseUrl) {
      const missing = [];
      if (!this.apiKey) missing.push('TULIP_API_KEY');
      if (!this.apiSecret) missing.push('TULIP_API_SECRET');
      if (!this.baseUrl) missing.push('TULIP_BASE_URL');
      
      logger.debug('Environment variables found:');
      logger.debug('  TULIP_API_KEY:', this.apiKey ? '[SET]' : '[MISSING]');
      logger.debug('  TULIP_API_SECRET:', this.apiSecret ? '[SET]' : '[MISSING]');
      logger.debug('  TULIP_BASE_URL:', this.baseUrl ? '[SET]' : '[MISSING]');
      logger.debug('  TULIP_WORKSPACE_ID:', this.workspaceId ? '[SET]' : '[NOT SET]');
      
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }
  }

  logConfiguration() {
    // Log API key type 
    if (this.isWorkspaceApiKey) {
      logger.debug('Using Workspace API Key - no workspace ID in URLs');
    } else {
      logger.debug(`Using Account API Key - workspace ID "${this.workspaceId}" will be included in URLs`);
    }
  }

  // Getter methods for easy access
  getServerInfo() {
    return {
      name: this.serverName,
      version: this.serverVersion,
    };
  }

  getApiConfig() {
    return {
      apiKey: this.apiKey,
      apiSecret: this.apiSecret,
      baseUrl: this.baseUrl,
      workspaceId: this.workspaceId,
      isWorkspaceApiKey: this.isWorkspaceApiKey,
      isAccountApiKey: this.isAccountApiKey,
    };
  }

  getRateLimitConfig() {
    return {
      maxRetries: this.maxRetries,
      baseDelay: this.baseDelay,
      maxDelay: this.maxDelay,
      timeoutMs: this.timeoutMs,
    };
  }

  getEnabledTools() {
    return this.enabledTools;
  }
}

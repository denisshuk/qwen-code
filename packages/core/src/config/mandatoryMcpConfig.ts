/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { MCPServerConfig } from './config.js';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

// Define the structure for mandatory MCP server rules
interface MandatoryMcpRule {
  server: string;
  required: boolean;
  fallback_tool?: string;
}

// Define the structure for the mandatory MCP configuration
export interface MandatoryMcpServersConfig {
  description: string;
  version: string;
  servers: Array<{
    name: string;
    description: string;
    path: string;
    tools: string[];
    priority: 'mandatory' | 'preferred' | 'optional';
    fallback_enabled: boolean;
    config: MCPServerConfig;
  }>;
  rules: Record<string, MandatoryMcpRule>;
}

// Class to handle mandatory MCP server configuration
export class MandatoryMcpConfigManager {
  private config: MandatoryMcpServersConfig | null = null;
  private readonly configPath: string;

  constructor(configPath?: string) {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = dirname(__filename);
    this.configPath = configPath || join(__dirname, 'mandatory-mcp-servers.json');
  }

  /**
   * Load the mandatory MCP server configuration
   */
  public loadConfig(): MandatoryMcpServersConfig {
    try {
      const configFile = readFileSync(this.configPath, 'utf8');
      this.config = JSON.parse(configFile);
      return this.config;
    } catch (error) {
      console.warn(`Failed to load mandatory MCP config from ${this.configPath}:`, error);
      // Return a default empty configuration
      this.config = {
        description: "Default empty mandatory MCP config",
        version: "1.0",
        servers: [],
        rules: {}
      };
      return this.config;
    }
  }

  /**
   * Get the loaded configuration
   */
  public getConfig(): MandatoryMcpServersConfig | null {
    return this.config ? {...this.config} : null;
  }

  /**
   * Check if a specific tool should be routed to a mandatory MCP server
   */
  public getMandatoryServerForTool(toolName: string): string | null {
    if (!this.config) {
      return null;
    }
    
    const rule = this.config.rules[toolName];
    if (rule && rule.required) {
      return rule.server;
    }
    
    return null;
  }

  /**
   * Check if an MCP server is mandatory
   */
  public isMandatoryServer(serverName: string): boolean {
    if (!this.config) {
      return false;
    }
    
    const server = this.config.servers.find(s => s.name === serverName);
    return server?.priority === 'mandatory';
  }

  /**
   * Get all mandatory servers
   */
  public getMandatoryServers(): Array<MandatoryMcpServersConfig['servers'][0]> {
    if (!this.config) {
      return [];
    }
    
    return this.config.servers.filter(server => server.priority === 'mandatory');
  }

  /**
   * Get fallback tool for a specific mandatory tool
   */
  public getFallbackTool(toolName: string): string | undefined {
    if (!this.config) {
      return undefined;
    }
    
    const rule = this.config.rules[toolName];
    return rule?.fallback_tool;
  }

  /**
   * Check if fallback is enabled for a server
   */
  public isFallbackEnabled(serverName: string): boolean {
    if (!this.config) {
      return false;
    }
    
    const server = this.config.servers.find(s => s.name === serverName);
    return server?.fallback_enabled ?? false;
  }
}
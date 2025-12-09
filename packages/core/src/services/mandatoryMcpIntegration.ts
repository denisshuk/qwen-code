/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Config } from '../config/config.js';
import { MandatoryMcpConfigManager } from '../config/mandatoryMcpConfig.js';
import type { ToolRegistry } from '../tools/tool-registry.js';
import { MandatoryMcpToolRouter } from './mandatoryMcpToolRouter.js';

/**
 * Initializes mandatory MCP server functionality for the configuration.
 * This should be called during the configuration initialization process.
 * This implementation tries both user-specified config and default config.
 *
 * @param config The main configuration object
 * @returns Promise that resolves when initialization is complete
 */
export async function initializeMandatoryMcpSupport(config: Config): Promise<void> {
  try {
    // Try user-specified config first, then fall back to default
    const userConfigPath = config.getMandatoryMcpConfigPath();
    let mandatoryConfigPath = userConfigPath;

    // If no user config is specified, try the default location
    if (!mandatoryConfigPath) {
      const defaultConfigPath = './mandatory-mcp-default.json';
      if (defaultConfigPath) {
        mandatoryConfigPath = defaultConfigPath;
        console.info('No mandatory config specified, checking default location: ./mandatory-mcp-default.json');
      }
    }

    const mandatoryConfigManager = new MandatoryMcpConfigManager(mandatoryConfigPath);
    const mandatoryConfig = mandatoryConfigManager.loadConfig();

    console.debug('Mandatory MCP configuration loaded:', mandatoryConfig);

    // Add mandatory servers to the existing MCP servers configuration if they're not already present
    const existingServers = config.getMcpServers() || {};
    const newServers = {...existingServers};

    for (const mandatoryServer of mandatoryConfig.servers) {
      if (!newServers[mandatoryServer.name]) {
        newServers[mandatoryServer.name] = mandatoryServer.config;
        console.info(`Added mandatory MCP server to configuration: ${mandatoryServer.name}`);
      } else {
        console.debug(`Mandatory MCP server already exists: ${mandatoryServer.name}`);
      }
    }

    // Update the configuration with the combined server list if there were additions
    if (Object.keys(newServers).length > Object.keys(existingServers).length) {
      config.addMcpServers(newServers);
    }

    // Initialize the tool registry with mandatory server awareness
    await prepareToolRegistryForMandatoryServers(config.getToolRegistry(), config);
  } catch (error) {
    console.warn('Failed to initialize mandatory MCP support:', error);
    // Continue without mandatory support if initialization fails
  }
}

/**
 * Prepares the tool registry to work with mandatory MCP servers
 * @param toolRegistry The tool registry to configure
 * @param config The configuration object
 */
async function prepareToolRegistryForMandatoryServers(toolRegistry: ToolRegistry, config: Config): Promise<void> {
  const mandatoryRouter = new MandatoryMcpToolRouter(config);
  
  // The tool registry is already aware of mandatory servers through the registration process
  // This function can be extended with additional preparation logic if needed
  console.debug('Tool registry prepared for mandatory MCP servers');
}

/**
 * Checks if a tool should be routed to a mandatory MCP server
 * @param config The configuration object
 * @param toolName The name of the tool to check
 * @returns The server name if mandatory, null otherwise
 */
export function getMandatoryServerForTool(config: Config, toolName: string): string | null {
  const mandatoryRouter = new MandatoryMcpToolRouter(config);
  return mandatoryRouter.shouldUseMandatoryMcpForTool(toolName);
}

/**
 * Checks if a server is configured as mandatory
 * @param config The configuration object
 * @param serverName The name of the server to check
 * @returns True if the server is mandatory, false otherwise
 */
export function isMandatoryServer(config: Config, serverName: string): boolean {
  const mandatoryRouter = new MandatoryMcpToolRouter(config);
  return mandatoryRouter.isMandatoryServer(serverName);
}
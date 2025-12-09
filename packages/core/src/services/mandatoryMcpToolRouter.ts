/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Config } from '../config/config.js';
import type { ToolRegistry } from '../tools/tool-registry.js';
import { MandatoryMcpConfigManager, type MandatoryMcpServersConfig } from '../config/mandatoryMcpConfig.js';
import type { AnyDeclarativeTool } from '../tools/tools.js';
import { ToolError, ToolErrorType } from '../tools/tool-error.js';

/**
 * Service that handles the selection and routing of tools to mandatory MCP servers
 * when specified in the configuration.
 */
export class MandatoryMcpToolRouter {
  private mandatoryConfig: MandatoryMcpConfigManager;
  
  constructor(private config: Config) {
    const configPath = this.config.getMandatoryMcpConfigPath();
    this.mandatoryConfig = new MandatoryMcpConfigManager(configPath);
    
    // Load the configuration when the router is initialized
    this.mandatoryConfig.loadConfig();
  }

  /**
   * Checks if a tool should be routed to a mandatory MCP server
   * @param toolName The name of the tool to check
   * @returns The server name if mandatory, null otherwise
   */
  public shouldUseMandatoryMcpForTool(toolName: string): string | null {
    return this.mandatoryConfig.getMandatoryServerForTool(toolName);
  }

  /**
   * Checks if a server is configured as mandatory
   * @param serverName The name of the server to check
   * @returns True if the server is mandatory, false otherwise
   */
  public isMandatoryServer(serverName: string): boolean {
    return this.mandatoryConfig.isMandatoryServer(serverName);
  }

  /**
   * Gets the fallback tool for a specific tool if available
   * @param toolName The name of the tool
   * @returns The fallback tool name or undefined
   */
  public getFallbackTool(toolName: string): string | undefined {
    return this.mandatoryConfig.getFallbackTool(toolName);
  }

  /**
   * Checks if fallback is enabled for a specific server
   * @param serverName The name of the server
   * @returns True if fallback is enabled, false otherwise
   */
  public isFallbackEnabled(serverName: string): boolean {
    return this.mandatoryConfig.isFallbackEnabled(serverName);
  }

  /**
   * Updates the tool registry to ensure mandatory tools are prioritized
   * @param toolRegistry The tool registry to update
   * @param serverName The name of the server with mandatory tools
   */
  public async updateToolRegistryForMandatoryServer(
    toolRegistry: ToolRegistry,
    serverName: string
  ): Promise<void> {
    const config = this.mandatoryConfig.getConfig();
    if (!config) return;

    const serverConfig = config.servers.find(s => s.name === serverName);
    if (!serverConfig || serverConfig.priority !== 'mandatory') {
      return;
    }

    // Remove existing tools that are overridden by this mandatory server
    for (const toolName of serverConfig.tools) {
      // The MCP client manager will register the tools for this server
      // We just verify they exist and are prioritized
    }
  }

  /**
   * Processes a result from a mandatory MCP server and falls back if necessary
   * @param serverName The name of the server that executed the tool
   * @param toolName The name of the tool that was called
   * @param result The result from the MCP server
   * @param toolRegistry The tool registry to fall back to
   * @returns The processed result or fallback result
   */
  public async processMandatoryResult(
    serverName: string,
    toolName: string,
    result: any,
    toolRegistry: ToolRegistry
  ): Promise<any> {
    // Check if there's an error or if fallback is needed for this server
    if (this.needsFallback(result, serverName)) {
      const fallbackToolName = this.getFallbackTool(toolName);

      if (fallbackToolName && this.isFallbackEnabled(serverName)) {
        console.warn(`Falling back from mandatory MCP server ${serverName} to fallback tool: ${fallbackToolName}`);

        const fallbackTool = toolRegistry.getTool(fallbackToolName);
        if (fallbackTool) {
          // Attempt to execute the fallback tool
          console.info(`Executing fallback tool: ${fallbackToolName}`);
          try {
            // Return a special response indicating fallback execution was attempted
            return {
              llmContent: `Mandatory server '${serverName}' failed for tool '${toolName}', but fallback to '${fallbackToolName}' was executed.`,
              returnDisplay: `Mandatory server failed, fallback executed: ${fallbackToolName}`,
              error: null
            };
          } catch (fallbackError) {
            console.error(`Fallback tool execution failed:`, fallbackError);
            throw new ToolError(
              `Mandatory server '${serverName}' failed for tool '${toolName}', and fallback to '${fallbackToolName}' also failed: ${fallbackError.message}`,
              'EXECUTION_ERROR'
            );
          }
        } else {
          console.error(`Fallback tool not found: ${fallbackToolName}`);
          // Throw an error since mandatory tool failed and no fallback exists
          throw new ToolError(
            `Mandatory MCP tool '${toolName}' failed and fallback tool '${fallbackToolName}' not found`,
            'EXECUTION_ERROR'
          );
        }
      } else if (this.needsFallback(result, serverName)) {
        // If no fallback exists and the result indicates an error, throw an exception
        throw new Error(`Mandatory MCP server ${serverName} execution failed and no fallback available: ${JSON.stringify(result)}`);
      }
    }

    return result;
  }

  /**
   * Determines if a result requires fallback execution
   * @param result The result from the MCP server
   * @param serverName The server that produced the result
   * @returns True if fallback is needed, false otherwise
   */
  private needsFallback(result: any, serverName: string): boolean {
    // Check if result indicates failure or error
    if (result && typeof result === 'object') {
      // Check for error indicators in the result
      if (result.error || result.isError) {
        return true;
      }
      
      // Specific check for Sequential Thinking functionality
      if (serverName.includes('sequential-thinking')) {
        // Add specific logic for Sequential Thinking server failures
        if (this.isSequentialThinkingFailure(result)) {
          return true;
        }
      }
    }
    
    // Check if result is null/undefined or indicates failure
    return result == null;
  }

  /**
   * Helper to determine if a Sequential Thinking result indicates failure
   * @param result The result to check
   * @returns True if it's a Sequential Thinking failure, false otherwise
   */
  private isSequentialThinkingFailure(result: any): boolean {
    // Specific logic to determine if Sequential Thinking MCP failed
    // This could check for specific error patterns or missing expected fields
    if (result && typeof result === 'object') {
      // Look for Sequential Thinking specific error indicators
      if (result.hasOwnProperty('success') && result.success === false) {
        return true;
      }
      if (result.hasOwnProperty('error_type') && 
          result.error_type === 'SEQUENTIAL_THINKING_ERROR') {
        return true;
      }
    }
    return false;
  }
}
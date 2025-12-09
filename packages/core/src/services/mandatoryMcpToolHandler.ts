/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  Config,
  AnyToolInvocation,
  ToolCallRequestInfo,
  ToolResult,
  ToolResultDisplay
} from '../index.js';
import { ToolError, ToolErrorType } from '../tools/tool-error.js';
import { MandatoryMcpToolRouter } from './mandatoryMcpToolRouter.js';
import type { AbortSignal } from 'node:util';

/**
 * Handler that ensures mandatory MCP servers are used when specific tools 
 * are requested, enforcing the configuration rules.
 */
export class MandatoryMcpToolHandler {
  private mandatoryRouter: MandatoryMcpToolRouter;

  constructor(private config: Config) {
    this.mandatoryRouter = new MandatoryMcpToolRouter(config);
  }

  /**
   * Checks if a tool call should be redirected to a mandatory MCP server
   * @param toolName The name of the tool being called
   * @returns The mandatory server name if the tool should be redirected, null otherwise
   */
  public getMandatoryServerForTool(toolName: string): string | null {
    return this.mandatoryRouter.shouldUseMandatoryMcpForTool(toolName);
  }

  /**
   * Ensures that if a tool has a mandatory server, it's the one being used
   * @param toolName The name of the tool being invoked
   * @param actualServerName The server that would normally handle this tool
   * @returns The server name that should handle the tool (enforcing mandatory rules)
   */
  public ensureCorrectMcpServer(toolName: string, actualServerName: string): string {
    const mandatoryServer = this.getMandatoryServerForTool(toolName);
    
    if (mandatoryServer && mandatoryServer !== actualServerName) {
      // If this tool is required to use a specific mandatory server but it's not the current one,
      // we should raise an error or redirect as required by the configuration
      throw new ToolError(
        `Tool '${toolName}' is configured to be used exclusively with mandatory MCP server '${mandatoryServer}', ` +
        `but was attempted to be used with server '${actualServerName}'`,
        ToolErrorType.EXECUTION_DENIED
      );
    }
    
    return actualServerName;
  }

  /**
   * Intercepts tool calls to enforce mandatory MCP server rules
   * @param request The tool call request information
   * @param toolInvocation The tool invocation that would normally handle this
   * @param executeOriginal The original execution function
   * @param signal Abort signal for cancellation
   * @param updateOutput Optional output update callback
   * @returns The result of the tool execution
   */
  public async handleToolCall(
    request: ToolCallRequestInfo,
    toolInvocation: AnyToolInvocation,
    executeOriginal: () => Promise<ToolResult>,
    signal: AbortSignal,
    updateOutput?: (output: ToolResultDisplay) => void,
  ): Promise<ToolResult> {
    // Check if this tool should be using a mandatory server
    const mandatoryServer = this.getMandatoryServerForTool(request.name);

    if (mandatoryServer) {
      // This tool is configured to use a mandatory server
      console.debug(`Tool '${request.name}' is configured to use mandatory server: ${mandatoryServer}`);

      try {
        // Execute the original tool call
        const result = await executeOriginal();

        // Process the result for any mandatory server-specific needs
        return await this.mandatoryRouter.processMandatoryResult(
          mandatoryServer,
          request.name,
          result,
          this.config.getToolRegistry(),
        );
      } catch (error) {
        console.error(`Mandatory server execution failed for '${request.name}':`, error);

        // Check if fallback is enabled for this server
        if (this.mandatoryRouter.isFallbackEnabled(mandatoryServer)) {
          const fallbackToolName = this.mandatoryRouter.getFallbackTool(request.name);
          if (fallbackToolName) {
            console.warn(
              `Mandatory MCP server execution failed for tool '${request.name}', ` +
              `falling back to tool: ${fallbackToolName}`
            );

            // Get the fallback tool from the registry and execute it
            const fallbackTool = this.config.getToolRegistry().getTool(fallbackToolName);
            if (fallbackTool) {
              try {
                // Create an invocation for the fallback tool with the same parameters
                const fallbackInvocation = fallbackTool.build(request.args);
                console.info(`Executing fallback tool '${fallbackToolName}' instead of '${request.name}'`);

                // Execute the fallback tool
                return await fallbackInvocation.execute(signal, updateOutput);
              } catch (fallbackError) {
                console.error(`Fallback tool execution also failed:`, fallbackError);
                // If fallback also fails, throw the original error combined with fallback error
                throw new ToolError(
                  `Mandatory tool '${request.name}' failed with error: ${error.message}. ` +
                  `Fallback to '${fallbackToolName}' also failed with error: ${fallbackError.message}`,
                  ToolErrorType.EXECUTION_ERROR
                );
              }
            } else {
              console.error(`Fallback tool '${fallbackToolName}' not found in registry`);
              // If we can't find the fallback tool, throw an error about the missing fallback
              throw new ToolError(
                `Mandatory tool '${request.name}' failed with error: ${error.message}. ` +
                `Configured fallback tool '${fallbackToolName}' was not found in the tool registry.`,
                ToolErrorType.EXECUTION_ERROR
              );
            }
          } else {
            console.warn(`Mandatory MCP server for '${request.name}' failed, but no fallback tool configured`);
          }
        } else {
          console.warn(`Mandatory MCP server for '${request.name}' failed, but fallback is not enabled for server '${mandatoryServer}'`);
        }

        // If fallback isn't available, enabled, or also fails, rethrow the original error
        throw error;
      }
    } else {
      // Normal tool call, no mandatory server required
      return await executeOriginal();
    }
  }

  /**
   * Checks if a specific tool supports the Sequential Thinking functionality
   * @param toolName The name of the tool to check
   * @returns True if the tool is related to sequential thinking
   */
  public isSequentialThinkingTool(toolName: string): boolean {
    const sequentialThinkingTools = [
      'sequential_thinking',
      'sequential-reasoning', 
      'step-by-step-analysis',
      'mcp-sequential-thinking'
    ];
    
    return sequentialThinkingTools.includes(toolName.toLowerCase());
  }
}
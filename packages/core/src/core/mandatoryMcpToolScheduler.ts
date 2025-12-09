/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  ToolCallRequestInfo,
  ToolCallResponseInfo,
  ToolCallConfirmationDetails,
  ToolResult,
  ToolResultDisplay,
  ToolRegistry,
  Config,
  ToolConfirmationPayload,
  AnyDeclarativeTool,
  AnyToolInvocation,
  ChatRecordingService,
} from '../index.js';
import {
  ToolConfirmationOutcome,
  ApprovalMode,
  logToolCall,
  ReadFileTool,
  ToolErrorType,
  ShellTool,
  logToolOutputTruncated,
  ToolOutputTruncatedEvent,
  InputFormat,
} from '../index.js';
import { CoreToolScheduler, type AllToolCallsCompleteHandler, type ConfirmHandler, type OutputUpdateHandler, type ToolCallsUpdateHandler } from './coreToolScheduler.js';
import { MandatoryMcpToolRouter } from './mandatoryMcpToolRouter.js';
import type { Part } from '@google/genai';

interface MandatoryToolSchedulerOptions {
  config: Config;
  outputUpdateHandler?: OutputUpdateHandler;
  onAllToolCallsComplete?: AllToolCallsCompleteHandler;
  onToolCallsUpdate?: ToolCallsUpdateHandler;
  getPreferredEditor: () => any; // EditorType type is not imported in this context
  onEditorClose: () => void;
  /**
   * Optional recording service. If provided, tool results will be recorded.
   */
  chatRecordingService?: ChatRecordingService;
}

/**
 * Enhanced tool scheduler that supports mandatory MCP server routing
 * when specific tools need to be executed on designated MCP servers.
 * Falls back to standard tools if mandatory servers fail.
 */
export class MandatoryMcpToolScheduler extends CoreToolScheduler {
  private mandatoryRouter: MandatoryMcpToolRouter;

  constructor(options: MandatoryToolSchedulerOptions) {
    super(options);
    this.mandatoryRouter = new MandatoryMcpToolRouter(options.config);
  }

  /**
   * Overrides the schedule method to check for mandatory MCP servers
   * before proceeding with normal scheduling.
   */
  override async schedule(
    request: ToolCallRequestInfo | ToolCallRequestInfo[],
    signal: AbortSignal,
  ): Promise<void> {
    const requestsToProcess = Array.isArray(request) ? request : [request];
    
    // Check if any of the requested tools require mandatory MCP servers
    for (const req of requestsToProcess) {
      const mandatoryServer = this.mandatoryRouter.shouldUseMandatoryMcpForTool(req.name);
      if (mandatoryServer) {
        console.debug(`Routing tool ${req.name} to mandatory MCP server: ${mandatoryServer}`);
        // For now, we'll proceed with normal scheduling and handle mandatory routing during execution
        // The actual enforcement will happen in the execution phase
      }
    }

    // Use parent class scheduling logic
    return super.schedule(request, signal);
  }

  /**
   * Checks if the result from a tool call indicates that a mandatory MCP server was used
   * and handles appropriate fallback if needed.
   */
  protected async handleMandatoryResult(
    callId: string,
    toolName: string,
    result: any,
    toolRegistry: ToolRegistry
  ): Promise<any> {
    // Get server info for this tool call if it was from a mandatory server
    const mandatoryServer = this.mandatoryRouter.shouldUseMandatoryMcpForTool(toolName);
    
    if (mandatoryServer) {
      // Process the result through the mandatory router for potential fallback
      return await this.mandatoryRouter.processMandatoryResult(
        mandatoryServer,
        toolName,
        result,
        toolRegistry
      );
    }
    
    return result;
  }
  
  /**
   * Creates a function response part for tool results
   */
  protected createFunctionResponsePart(
    callId: string,
    toolName: string,
    output: string,
  ): Part {
    return {
      functionResponse: {
        id: callId,
        name: toolName,
        response: { output },
      },
    };
  }
}
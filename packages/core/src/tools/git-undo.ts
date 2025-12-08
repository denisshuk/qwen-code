/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { simpleGit, type SimpleGit } from 'simple-git';
import type { ToolInvocation, ToolResult } from './tools.js';
import { BaseDeclarativeTool, BaseToolInvocation, Kind } from './tools.js';
import type { Config } from '../config/config.js';
import { ToolErrorType } from './tool-error.js';
import { ToolNames, ToolDisplayNames } from './tool-names.js';

/**
 * Parameters for the Git Undo tool
 */
export interface GitUndoToolParams {
  /**
   * Number of commits to undo (default: 1)
   */
  count?: number;

  /**
   * Whether to perform a soft reset (keep changes in staging area) instead of hard reset (default: false)
   * Soft reset keeps changes in the staging area, while hard reset removes them completely
   */
  soft?: boolean;

  /**
   * Whether to only show what would be undone without actually doing it (default: false)
   */
  dryRun?: boolean;
}

class GitUndoToolInvocation extends BaseToolInvocation<GitUndoToolParams, ToolResult> {
  private readonly git: SimpleGit;

  constructor(
    config: Config,
    params: GitUndoToolParams,
  ) {
    super(params);
    const workingDir = config.getTargetDir();
    this.git = simpleGit(workingDir);
  }

  /**
   * Gets a description of the Git undo operation
   * @returns A string describing the Git undo being performed
   */
  getDescription(): string {
    const count = this.params.count || 1;
    const resetType = this.params.soft ? 'soft' : 'hard';
    const action = this.params.dryRun ? 'would undo (dry run)' : 'undo';
    return `Performing ${action} ${count} commit(s) with ${resetType} reset`;
  }

  /**
   * Executes the Git undo operation with the given parameters
   * @returns Result of the Git undo operation
   */
  async execute(_signal: AbortSignal): Promise<ToolResult> {
    try {
      // Check if we're in a git repository
      const isGitRepo = await this.git.checkIsRepo();
      if (!isGitRepo) {
        return {
          llmContent: 'Error: Not a git repository. Initialize with \'git init\' first.',
          returnDisplay: 'Error: Not a git repository.',
          error: {
            message: 'Not a git repository',
            type: ToolErrorType.GIT_OPERATION_ERROR,
          },
        };
      }

      // Check if there are commits to undo
      const log = await this.git.log(['--oneline', '--max-count=10']); // Get last 10 commits
      if (log.total === 0) {
        return {
          llmContent: 'No commits available to undo.',
          returnDisplay: 'No commits to undo.',
          error: {
            message: 'No commits to undo',
            type: ToolErrorType.GIT_OPERATION_ERROR,
          },
        };
      }

      const count = this.params.count || 1;
      if (count <= 0) {
        return {
          llmContent: 'Count must be a positive number.',
          returnDisplay: 'Invalid count.',
          error: {
            message: 'Count must be a positive number',
            type: ToolErrorType.INVALID_TOOL_PARAMS,
          },
        };
      }

      // Check that we don't exceed the number of available commits
      if (count > log.total) {
        return {
          llmContent: `Cannot undo ${count} commit(s). Only ${log.total} commit(s) available.`,
          returnDisplay: `Insufficient commits to undo.`,
          error: {
            message: `Cannot undo ${count} commit(s). Only ${log.total} commit(s) available.`,
            type: ToolErrorType.GIT_OPERATION_ERROR,
          },
        };
      }

      // Show what would be undone if dry run
      const commitsToUndo = log.all.slice(0, count);
      const commitInfo = commitsToUndo.map(commit => 
        `${commit.hash.substring(0, 8)} ${commit.message}`
      ).join('\n');

      if (this.params.dryRun) {
        return {
          llmContent: `Would undo the following commit(s):\n${commitInfo}`,
          returnDisplay: `Would undo ${count} commit(s)`,
        };
      }

      // Perform the actual undo operation
      const resetType = this.params.soft ? '--soft' : '--hard';
      const targetRef = `HEAD~${count}`;
      
      await this.git.reset([resetType, targetRef]);

      return {
        llmContent: `Successfully undid ${count} commit(s).\nUndone commits:\n${commitInfo}`,
        returnDisplay: `Undid ${count} commit(s)`,
      };
    } catch (error) {
      const errorMsg = `Git undo error: ${error instanceof Error ? error.message : String(error)}`;
      return {
        llmContent: errorMsg,
        returnDisplay: `Git undo failed`,
        error: {
          message: errorMsg,
          type: ToolErrorType.GIT_OPERATION_ERROR,
        },
      };
    }
  }
}

/**
 * Implementation of the Git Undo tool logic
 */
export class GitUndoTool extends BaseDeclarativeTool<GitUndoToolParams, ToolResult> {
  static readonly Name = ToolNames.GIT_UNDO;

  constructor(private config: Config) {
    super(
      GitUndoTool.Name,
      ToolDisplayNames.GIT_UNDO || 'GitUndo',
      'Undo git commits (by default, undoes the last commit with a hard reset)',
      Kind.Execute,
      {
        properties: {
          count: {
            description: 'Number of commits to undo (default: 1)',
            type: 'number',
            minimum: 1,
          },
          soft: {
            description: 'Whether to perform a soft reset (keep changes in staging area) instead of hard reset (default: false)',
            type: 'boolean',
          },
          dryRun: {
            description: 'Whether to only show what would be undone without actually doing it (default: false)',
            type: 'boolean',
          },
        },
        type: 'object',
      },
    );
  }

  /**
   * Creates an invocation of this tool with the given parameters
   * @param params Parameters for the tool
   * @returns An invocation of this tool
   */
  createInvocation(params: GitUndoToolParams): ToolInvocation<GitUndoToolParams, ToolResult> {
    return new GitUndoToolInvocation(this.config, params);
  }
}
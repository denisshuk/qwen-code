/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { simpleGit, type SimpleGit, type LogOptions } from 'simple-git';
import type { ToolInvocation, ToolResult } from './tools.js';
import { BaseDeclarativeTool, BaseToolInvocation, Kind } from './tools.js';
import type { Config } from '../config/config.js';
import { ToolErrorType } from './tool-error.js';

/**
 * Parameters for the Git Undo tool
 */
export interface GitUndoToolParams {
  /**
   * Number of commits to undo (default: 1)
   */
  count?: number;

  /**
   * Whether to perform a soft reset (default: false, meaning hard reset)
   * Soft reset keeps changes in the working directory
   */
  soft?: boolean;

  /**
   * Whether to only show what would be undone without actually doing it
   */
  dryRun?: boolean;
}

class GitUndoToolInvocation extends BaseToolInvocation<GitUndoToolParams, ToolResult> {
  private readonly git: SimpleGit;

  constructor(
    private readonly config: Config,
    params: GitUndoToolParams,
  ) {
    super(params);
    const workingDir = config.getTargetDir();
    this.git = simpleGit(workingDir);
    // Use the config property to prevent TypeScript unused property warning
    void this.config;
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
          llmContent: `Error: Not a git repository. Initialize with 'git init' first.`,
          returnDisplay: `Error: Not a git repository.`,
          error: {
            message: 'Not a git repository',
            type: ToolErrorType.GIT_OPERATION_ERROR,
          },
        };
      }

      // Check if there are commits to undo
      const logOptions: LogOptions = { 
        maxCount: (this.params.count || 1) + 1 // Get one more to check if we can undo
      };
      const log = await this.git.log(logOptions);

      if (!log.latest) {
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
            type: ToolErrorType.GIT_OPERATION_ERROR,
          },
        };
      }

      // Check if we have enough commits to undo
      if (log.all.length < count) {
        return {
          llmContent: `Cannot undo ${count} commit(s) - only ${log.all.length} commit(s) available.`,
          returnDisplay: `Not enough commits to undo. Only ${log.all.length} commit(s) available.`,
          error: {
            message: `Not enough commits to undo`,
            type: ToolErrorType.GIT_OPERATION_ERROR,
          },
        };
      }

      // Show what would be undone (for dry run or information)
      const commitsToUndo = log.all.slice(0, count);
      const commitInfo = commitsToUndo.map(commit => 
        `${commit.hash.substring(0, 8)} ${commit.message}`
      ).join('\n');

      if (this.params.dryRun) {
        return {
          llmContent: `Would undo the following ${count} commit(s):\n${commitInfo}`,
          returnDisplay: `Would undo ${count} commit(s)`,
        };
      }

      // Check for uncommitted changes if doing a hard reset
      if (!this.params.soft) {
        const status = await this.git.status();
        if (status.files.length > 0) {
          return {
            llmContent: `Cannot perform hard reset - uncommitted changes detected. Please commit or stash changes first.\n${status.files.map(f => `${f.working_dir} ${f.path}`).join('\n')}`,
            returnDisplay: `Uncommitted changes detected. Please commit or stash changes first.`,
            error: {
              message: 'Uncommitted changes detected',
              type: ToolErrorType.GIT_OPERATION_ERROR,
            },
          };
        }
      }

      // Perform the undo operation
      const resetType = this.params.soft ? '--soft' : '--hard';
      const commitRef = `HEAD~${count}`;
      
      await this.git.reset([resetType, commitRef]);

      return {
        llmContent: `Successfully undid ${count} commit(s).\nUndone commits:\n${commitInfo}`,
        returnDisplay: `Undid ${count} commit(s). HEAD is now at ${log.all[count]?.hash.substring(0, 8)}`,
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
  static readonly Name = 'git_undo';

  constructor(private config: Config) {
    super(
      GitUndoTool.Name,
      'GitUndo',
      'Undo git commits (by default, undoes the last commit with a hard reset)',
      Kind.Edit,
      {
        properties: {
          count: {
            description: 'Number of commits to undo (default: 1)',
            type: 'number',
            minimum: 1,
          },
          soft: {
            description: 'Whether to perform a soft reset (keep changes in working directory) instead of hard reset (default: false)',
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
   * Validates the parameters for the tool
   * @param params Parameters to validate
   * @returns An error message string if invalid, null otherwise
   */
  protected override validateToolParamValues(
    params: GitUndoToolParams,
  ): string | null {
    if (params.count !== undefined && params.count <= 0) {
      return 'Count must be a positive number';
    }

    return null;
  }

  protected createInvocation(
    params: GitUndoToolParams,
  ): ToolInvocation<GitUndoToolParams, ToolResult> {
    return new GitUndoToolInvocation(this.config, params);
  }
}
/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { simpleGit, type SimpleGit } from 'simple-git';
import * as path from 'node:path';
import type { ToolInvocation, ToolResult } from './tools.js';
import { BaseDeclarativeTool, BaseToolInvocation, Kind } from './tools.js';
import type { Config } from '../config/config.js';
import { ToolErrorType } from './tool-error.js';
import { ToolNames, ToolDisplayNames } from './tool-names.js';

/**
 * Parameters for the Git Commit tool
 */
export interface GitCommitToolParams {
  /**
   * The commit message
   */
  message: string;

  /**
   * Optional array of specific files to commit (if not provided, commits all changes)
   */
  files?: string[];

  /**
   * Whether to add all changed files before committing (equivalent to git add .) (default: false)
   */
  all?: boolean;

  /**
   * Whether to commit with --no-verify flag to skip hooks (default: false)
   */
  noVerify?: boolean;
}

class GitCommitToolInvocation extends BaseToolInvocation<GitCommitToolParams, ToolResult> {
  private readonly git: SimpleGit;

  constructor(
    private readonly config: Config,
    params: GitCommitToolParams,
  ) {
    super(params);
    const workingDir = config.getTargetDir();
    this.git = simpleGit(workingDir);
  }

  /**
   * Gets a description of the Git commit operation
   * @returns A string describing the Git commit being made
   */
  getDescription(): string {
    return `Committing changes with message: ${this.params.message}`;
  }

  /**
   * Executes the Git commit operation with the given parameters
   * @returns Result of the Git commit operation
   */
  async execute(_signal: AbortSignal): Promise<ToolResult> {
    if (!this.params.message || this.params.message.trim().length === 0) {
      return {
        llmContent: 'Error: Commit message cannot be empty',
        returnDisplay: 'Commit message cannot be empty',
        error: {
          message: 'Commit message cannot be empty',
          type: ToolErrorType.INVALID_TOOL_PARAMS,
        },
      };
    }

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

      // Check if there are changes to commit
      const status = await this.git.status();
      if (status.files.length === 0 && !this.params.files && !this.params.all) {
        return {
          llmContent: 'No changes to commit.',
          returnDisplay: 'No changes to commit.',
          error: {
            message: 'No changes to commit',
            type: ToolErrorType.GIT_OPERATION_ERROR,
          },
        };
      }

      // Add files if requested
      if (this.params.all) {
        await this.git.add('.');
      } else if (this.params.files && this.params.files.length > 0) {
        // Validate that the files exist and are in the workspace
        const workspaceDir = this.config.getTargetDir();
        for (const file of this.params.files) {
          const fullPath = path.resolve(workspaceDir, file);
          if (!fullPath.startsWith(path.resolve(workspaceDir))) {
            return {
              llmContent: `Error: File ${file} is not within the workspace directory.`,
              returnDisplay: `File not in workspace: ${file}`,
              error: {
                message: `File ${file} is not within the workspace directory`,
                type: ToolErrorType.PATH_NOT_IN_WORKSPACE,
              },
            };
          }
        }
        await this.git.add(this.params.files);
      }

      // Prepare commit options
      const commitArgs: string[] = [];
      if (this.params.noVerify) {
        commitArgs.push('--no-verify');
      }
      
      // Add the commit message
      commitArgs.push('-m', this.params.message);

      const result = await this.git.commit(commitArgs);

      if (result.commit) {
        return {
          llmContent: `Successfully committed changes.\nCommit hash: ${result.commit}\nMessage: ${this.params.message}`,
          returnDisplay: `Committed: ${result.commit.substring(0, 8)} - ${this.params.message}`,
        };
      } else {
        return {
          llmContent: 'Commit operation completed but no commit was made (possibly no changes).',
          returnDisplay: 'No commit made.',
        };
      }
    } catch (error) {
      const errorMsg = `Git commit error: ${error instanceof Error ? error.message : String(error)}`;
      return {
        llmContent: errorMsg,
        returnDisplay: `Git commit failed`,
        error: {
          message: errorMsg,
          type: ToolErrorType.GIT_OPERATION_ERROR,
        },
      };
    }
  }
}

/**
 * Implementation of the Git Commit tool logic
 */
export class GitCommitTool extends BaseDeclarativeTool<GitCommitToolParams, ToolResult> {
  static readonly Name = ToolNames.GIT_COMMIT;

  constructor(private config: Config) {
    super(
      GitCommitTool.Name,
      ToolDisplayNames.GIT_COMMIT || 'GitCommit',
      'Commit changes to the git repository with a message',
      Kind.Execute,
      {
        properties: {
          message: {
            description: 'The commit message',
            type: 'string',
          },
          files: {
            description: 'Optional array of specific files to commit (if not provided, commits all staged changes)',
            type: 'array',
            items: {
              type: 'string',
            },
          },
          all: {
            description: 'Whether to add all changed files before committing (equivalent to git add .) (default: false)',
            type: 'boolean',
          },
          noVerify: {
            description: 'Whether to commit with --no-verify flag to skip hooks (default: false)',
            type: 'boolean',
          },
        },
        required: ['message'],
        type: 'object',
      },
    );
  }

  /**
   * Creates an invocation of this tool with the given parameters
   * @param params Parameters for the tool
   * @returns An invocation of this tool
   */
  createInvocation(params: GitCommitToolParams): ToolInvocation<GitCommitToolParams, ToolResult> {
    return new GitCommitToolInvocation(this.config, params);
  }
}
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

/**
 * Parameters for the Git Diff tool
 */
export interface GitDiffToolParams {
  /**
   * Optional file path to show diff for specific files only
   */
  file?: string;

  /**
   * Optional commit hash to compare against (defaults to working directory changes)
   */
  commit?: string;

  /**
   * Whether to show diff in a more compact format
   */
  compact?: boolean;
}

class GitDiffToolInvocation extends BaseToolInvocation<GitDiffToolParams, ToolResult> {
  private readonly git: SimpleGit;

  constructor(
    private readonly config: Config,
    params: GitDiffToolParams,
  ) {
    super(params);
    const workingDir = config.getTargetDir();
    this.git = simpleGit(workingDir);
    // Use the config property to prevent TypeScript unused property warning
    void this.config;
  }

  /**
   * Gets a description of the Git diff operation
   * @returns A string describing the Git diff being shown
   */
  getDescription(): string {
    if (this.params.file) {
      return `Showing Git diff for file: ${this.params.file}`;
    } else if (this.params.commit) {
      return `Showing Git diff compared to commit: ${this.params.commit}`;
    } else {
      return `Showing Git diff of current changes`;
    }
  }

  /**
   * Executes the Git diff operation with the given parameters
   * @returns Result of the Git diff operation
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

      let diffArgs: string[] = [];

      if (this.params.commit) {
        // Compare to a specific commit
        if (this.params.file) {
          diffArgs = [`${this.params.commit}`, '--', this.params.file];
        } else {
          diffArgs = [`${this.params.commit}`];
        }
      } else if (this.params.file) {
        // Show diff for specific file
        diffArgs = ['--', this.params.file];
      } else {
        // Show diff of all current changes (working directory vs HEAD)
        diffArgs = [];
      }

      const result = await this.git.diff(diffArgs);

      if (!result || result.trim().length === 0) {
        if (this.params.commit) {
          return {
            llmContent: `No differences found between current state and commit ${this.params.commit}.`,
            returnDisplay: `No differences with commit ${this.params.commit.substring(0, 8)}.`,
          };
        } else if (this.params.file) {
          return {
            llmContent: `No changes found in file: ${this.params.file}`,
            returnDisplay: `No changes in ${this.params.file}.`,
          };
        } else {
          return {
            llmContent: 'No uncommitted changes in the working directory.',
            returnDisplay: 'No changes to commit.',
          };
        }
      }

      // If compact mode is requested, we could format differently
      if (this.params.compact) {
        // Count lines of additions and deletions
        const lines = result.split('\n');
        let additions = 0;
        let deletions = 0;
        
        for (const line of lines) {
          if (line.startsWith('+') && !line.startsWith('+++')) additions++;
          if (line.startsWith('-') && !line.startsWith('---')) deletions++;
        }

        return {
          llmContent: `Git diff summary:\n${additions} additions, ${deletions} deletions\n\nFull diff:\n${result}`,
          returnDisplay: `Diff: +${additions}, -${deletions}`,
        };
      }

      return {
        llmContent: result,
        returnDisplay: `Git diff generated (${result.split('\n').length} lines)`,
      };
    } catch (error) {
      const errorMsg = `Git diff error: ${error instanceof Error ? error.message : String(error)}`;
      return {
        llmContent: errorMsg,
        returnDisplay: `Git diff failed`,
        error: {
          message: errorMsg,
          type: ToolErrorType.GIT_OPERATION_ERROR,
        },
      };
    }
  }
}

/**
 * Implementation of the Git Diff tool logic
 */
export class GitDiffTool extends BaseDeclarativeTool<GitDiffToolParams, ToolResult> {
  static readonly Name = 'git_diff';

  constructor(private config: Config) {
    super(
      GitDiffTool.Name,
      'GitDiff',
      'Show the diff of changes since the last commit or for specific files',
      Kind.Read,
      {
        properties: {
          file: {
            description: 'Optional file path to show diff for a specific file only',
            type: 'string',
          },
          commit: {
            description: 'Optional commit hash to compare against (defaults to working directory changes)',
            type: 'string',
          },
          compact: {
            description: 'Whether to show a compact summary (default: false)',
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
    params: GitDiffToolParams,
  ): string | null {
    // Validate file path if provided
    if (params.file) {
      const workspaceContext = this.config.getWorkspaceContext();
      if (!workspaceContext.isPathWithinWorkspace(params.file)) {
        const directories = workspaceContext.getDirectories();
        return `File path must be within one of the workspace directories: ${directories.join(', ')}`;
      }
    }

    // Validate commit hash if provided (basic validation)
    if (params.commit && params.commit.length < 4) {
      return 'Commit hash appears to be too short (minimum 4 characters)';
    }

    return null;
  }

  protected createInvocation(
    params: GitDiffToolParams,
  ): ToolInvocation<GitDiffToolParams, ToolResult> {
    return new GitDiffToolInvocation(this.config, params);
  }
}
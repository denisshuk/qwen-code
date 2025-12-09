/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { simpleGit, type SimpleGit } from 'simple-git';
import type { FileSystemService } from './fileSystemService.js';
import type { Config } from '../config/config.js';

/**
 * Git-aware file system service that automatically creates commits before file changes
 */
export class GitAwareFileSystemService implements FileSystemService {
  private git: SimpleGit;
  private gitEnabled: boolean = false;
  private gitChecked: boolean = false;

  constructor(
    config: Config,
    private baseFileService: FileSystemService,
  ) {
    const workingDir = config.getTargetDir();
    this.git = simpleGit(workingDir);
  }

  /**
   * Checks if Git is available and initializes if needed
   */
  private async ensureGitAvailable(): Promise<boolean> {
    if (this.gitChecked) {
      return this.gitEnabled;
    }

    try {
      this.gitEnabled = await this.git.checkIsRepo();
      if (!this.gitEnabled) {
        // Initialize git repo if it doesn't exist
        await this.git.init();
        await this.git.addConfig('user.name', 'Qwen Code');
        await this.git.addConfig('user.email', 'qwen-code@qwen.ai');
        this.gitEnabled = true;
      }
      this.gitChecked = true;
      return this.gitEnabled;
    } catch (error) {
      console.debug('Git not available or could not initialize:', error);
      this.gitEnabled = false;
      this.gitChecked = true;
      return false;
    }
  }

  /**
   * Creates a backup commit of the current file content before modification
   */
  private async createBackupBeforeModification(
    filePath: string,
    operation: string,
  ): Promise<boolean> {
    if (!(await this.ensureGitAvailable())) {
      return false; // Git not available, skip backup
    }

    try {
      // Check if the file exists in the filesystem
      const fileExists = fs.existsSync(filePath);

      if (!fileExists) {
        // If file doesn't exist, we don't need to create a backup
        return false;
      }

      // Add the file to staging area (this stages the current version)
      await this.git.add([filePath]);

      // Check git status to see what changes are staged
      const status = await this.git.status();

      // Check if our file has changes compared to the last commit
      // The status.files contains information about all modified files
      const fileName = path.basename(filePath);
      const hasChanges = status.files.some((file) =>
        file.path.includes(fileName),
      );

      // Only commit if there are actual changes to commit
      if (hasChanges) {
        const commitMessage = `qwen-code backup before ${operation}: ${fileName}`;
        await this.git.commit(commitMessage);
        return true;
      } else {
        // File is clean (identical to last commit or newly added but no changes from previous state)
        // In this case, there's no meaningful backup to make since the current state is already captured
        return false;
      }
    } catch (error) {
      // If there are no changes to commit or if the operation fails,
      // log for debugging but don't fail the operation
      const errorStr = String(error);
      if (errorStr.toLowerCase().includes('nothing to commit')) {
        // This is expected behavior when file is clean
        return false;
      } else {
        console.debug(`Could not create backup commit for ${filePath}:`, error);
        return false;
      }
    }
  }

  /**
   * Reads a text file (pass-through to base service)
   */
  async readTextFile(filePath: string): Promise<string> {
    return this.baseFileService.readTextFile(filePath);
  }

  /**
   * Writes a text file with Git backup
   */
  async writeTextFile(filePath: string, content: string): Promise<void> {
    // Create a backup before the write operation by capturing the current state of the file
    await this.createBackupBeforeModification(filePath, 'write');

    // Perform the actual write operation
    await this.baseFileService.writeTextFile(filePath, content);
  }

  /**
   * Finds files with a given name (pass-through to base service)
   */
  findFiles(fileName: string, searchPaths: readonly string[]): string[] {
    return this.baseFileService.findFiles(fileName, searchPaths);
  }
}

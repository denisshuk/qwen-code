#!/usr/bin/env node

/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

// Entry point for testing the mandatory MCP server functionality
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Import core functionality
import { Config, initializeMandatoryMcpSupport } from './core/src/index.js';

// Setup configuration with mandatory MCP support
async function main() {
  console.log('Starting Qwen with Mandatory MCP Server support...');
  
  // Get command line arguments
  const args = process.argv.slice(2);
  
  // Create a basic config with mandatory MCP configuration
  const config = new Config({
    targetDir: process.cwd(),
    debugMode: true,
    cwd: process.cwd(),
    // Specify path to mandatory MCP configuration file
    mandatoryMcpConfigPath: args.find(arg => arg.startsWith('--mandatory-config='))?.split('=')[1] || './mandatory-mcp-servers.json',
    ...getDefaultConfigParams()
  });
  
  try {
    // Initialize mandatory MCP support
    await initializeMandatoryMcpSupport(config);
    console.log('Mandatory MCP server support initialized successfully');
  } catch (error) {
    console.error('Error initializing mandatory MCP support:', error);
    process.exit(1);
  }
  
  // Continue with normal Qwen startup
  console.log('Starting Qwen with mandatory MCP functionality...');
  
  // Import and run the main Qwen entry point
  try {
    const { startQwen } = await import('./start-qwen-with-mandatory-mcp.js');
    await startQwen(config, args);
  } catch (error) {
    console.error('Error starting Qwen with mandatory MCP:', error);
    process.exit(1);
  }
}

function getDefaultConfigParams() {
  // Return default configuration parameters
  return {
    // Include any default values needed for configuration
    debugMode: true,
    targetDir: process.cwd(),
    cwd: process.cwd(),
    includePartialMessages: false,
    fullContext: false,
    showMemoryUsage: false,
    checkpointing: false,
    interactive: true,
    trustedFolder: true,
    useRipgrep: true,
    useBuiltinRipgrep: true,
    shouldUseNodePtyShell: false,
    skipNextSpeakerCheck: true,
    extensionManagement: true,
    skipLoopDetection: false,
    skipStartupContext: false,
    enableToolOutputTruncation: true,
    useSmartEdit: false,
    inputFormat: 'text',
    outputFormat: 'text',
  };
}

main().catch(console.error);
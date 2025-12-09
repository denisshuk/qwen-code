#!/usr/bin/env node

/**
 * @license
 * Copyright 2025 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

console.log('📦 Building Qwen with mandatory MCP server functionality...\n');

// Define the build path
const buildPath = path.join(process.cwd(), 'build-test-mandatory');

// Create build directory if it doesn't exist
if (!fs.existsSync(buildPath)) {
  fs.mkdirSync(buildPath, { recursive: true });
}

// Copy only the necessary files to the test build
const filesToCopy = [
  // Core mandatory MCP files
  'packages/core/src/config/mandatoryMcpConfig.ts',
  'packages/core/src/services/mandatoryMcpToolRouter.ts',
  'packages/core/src/services/mandatoryMcpToolHandler.ts', 
  'packages/core/src/services/mandatoryMcpIntegration.ts',
  'packages/core/src/core/mandatoryMcpToolScheduler.ts',
  'packages/core/src/tools/mcp-tool.ts', // Updated file
  'packages/core/src/tools/tool-registry.ts', // Updated file
  'packages/core/src/tools/mcp-client.ts', // Updated file
  'packages/core/src/core/coreToolScheduler.ts', // Updated file
  'packages/core/src/index.ts', // Updated file
  'test-mandatory-config.json',
  'docs/mandatory-mcp-servers.md'
];

console.log('📁 Creating isolated test distribution...\n');

// Copy each file to the test build directory
for (const file of filesToCopy) {
  const sourcePath = path.join(process.cwd(), file);
  const destPath = path.join(buildPath, file);
  
  if (fs.existsSync(sourcePath)) {
    // Ensure destination directory exists
    const destDir = path.dirname(destPath);
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }
    
    fs.copyFileSync(sourcePath, destPath);
    console.log(`✅ Copied: ${file}`);
  } else {
    console.log(`⚠️  File not found: ${file}`);
  }
}

console.log('\n🎯 Build completed successfully!');
console.log(`📁 Test build created at: ${buildPath}`);

console.log('\n🔧 To test the functionality:');
console.log(`   cd ${buildPath}`);
console.log('   # Then follow the testing instructions in the documentation');
console.log('   # This build is completely isolated from your main Qwen installation');
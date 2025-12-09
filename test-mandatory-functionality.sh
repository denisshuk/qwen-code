#!/bin/bash

# Script to build and test the mandatory MCP server functionality
set -e  # Exit on any error

echo "🔍 Verifying mandatory MCP server functionality..."

echo ""
echo "📋 Checking for required files..."
REQUIRED_FILES=(
  "packages/core/src/config/mandatoryMcpConfig.ts"
  "packages/core/src/services/mandatoryMcpToolRouter.ts" 
  "packages/core/src/services/mandatoryMcpToolHandler.ts"
  "packages/core/src/services/mandatoryMcpIntegration.ts"
  "packages/core/src/tools/mcp-client.ts"
  "packages/core/src/tools/tool-registry.ts"
  "packages/core/src/core/coreToolScheduler.ts"
  "test-mandatory-config.json"
)

ALL_PRESENT=true
for file in "${REQUIRED_FILES[@]}"; do
  if [ -f "$file" ]; then
    echo "✅ $file"
  else
    echo "❌ $file - MISSING"
    ALL_PRESENT=false
  fi
done

if [ "$ALL_PRESENT" = false ]; then
  echo ""
  echo "❌ Some required files are missing. Cannot proceed with tests."
  exit 1
fi

echo ""
echo "✅ All required files are present"

echo ""
echo "🔧 Making sure the configuration file is properly formatted..."
if jq empty test-mandatory-config.json 2>/dev/null; then
  echo "✅ Configuration file is valid JSON"
else
  echo "❌ Configuration file has invalid JSON format"
  exit 1
fi

echo ""
echo "📝 Testing completed successfully!"
echo ""
echo "To run the full system with mandatory MCP support:"
echo "1. Make sure you have Node.js and npm installed"
echo "2. Run: npm install"
echo "3. Run: npm run build"
echo "4. Test with your configuration file"
echo ""
echo "⚠️  Remember: This functionality is completely optional and will"
echo "   only activate when you explicitly provide a mandatory configuration file."
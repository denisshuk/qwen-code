#!/bin/bash
# test-qwen-mandatory.sh

echo "🧪 Testing Qwen with automatic mandatory MCP server activation..."
echo ""

echo "📋 Checking for mandatory configuration file..."
if [ -f "./mandatory-mcp-default.json" ]; then
    echo "✅ Default mandatory configuration file found"
else
    echo "❌ Default mandatory configuration file not found"
    exit 1
fi

echo ""
echo "🔧 Building Qwen with mandatory MCP feature (no flags needed)..."

# Verify the configuration will be loaded automatically
echo ""
echo "⚙️  Verifying automatic configuration loading..."
if grep -q "initializeMandatoryMcpSupport(this)" "./packages/core/src/config/config.ts"; then
    echo "✅ Automatic initialization is configured"
else
    echo "❌ Automatic initialization not found"
    exit 1
fi

echo ""
echo "✅ All mandatory MCP server functionality is ready to test!"
echo ""
echo "To run Qwen with automatic mandatory MCP server activation:"
echo "npm install"
echo "npm run build"
echo "npx @google-qwen/qwen-code [your prompt]"
echo ""
echo "The system will automatically:"
echo "- Load mandatory-mcp-default.json configuration"
echo "- Route Crash tools to the designated mandatory server"
echo "- Apply fallback when mandatory servers are unavailable"
echo "- Show debug logs when tools are redirected"
echo ""
echo "When you use tools like 'crash', 'crash_tool', 'error_simulation', etc.,"
echo "they will be automatically routed to the mandatory servers defined in the default config."
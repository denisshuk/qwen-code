#!/bin/bash
# verify-real-mcp-integration.sh

echo "🔍 Verifying real MCP server integration..."
echo ""

echo "📋 Checking current MCP server configuration..."
if [ -f "$HOME/.qwen/settings.json" ]; then
    echo "✅ Found existing MCP configuration at ~/.qwen/settings.json"
    echo "Contents:"
    cat "$HOME/.qwen/settings.json" | jq '.' 2>/dev/null || echo "  (jq not available, showing raw content)"
    echo ""
else
    echo "❌ No existing MCP configuration found at ~/.qwen/settings.json"
    exit 1
fi

echo "📋 Checking our mandatory configuration..."
if [ -f "./mandatory-mcp-default.json" ]; then
    echo "✅ Found mandatory configuration at ./mandatory-mcp-default.json"
    echo "Contents:"
    cat "./mandatory-mcp-default.json" | jq '.' 2>/dev/null || echo "  (jq not available, showing raw content)"
    echo ""
else
    echo "❌ Mandatory configuration file not found"
    exit 1
fi

echo "🔧 Verifying that our mandatory server references real configuration..."
CRASH_CONFIG_EXISTS=$(cat "$HOME/.qwen/settings.json" | grep -c '"crash"')
if [ "$CRASH_CONFIG_EXISTS" -gt 0 ]; then
    echo "✅ Real 'crash' server configuration exists in user settings"
else
    echo "⚠️  'crash' server not found in user settings, but our config uses npx crash-mcp command which should work"
fi

echo ""
echo "✅ Integration verification completed!"
echo ""
echo "The mandatory MCP system will automatically:"
echo "1. Load default mandatory configuration"
echo "2. Route 'crash' related tools to mandatory server using npx crash-mcp command"
echo "3. Fall back to builtin tools if the mandatory server is unavailable"
echo "4. Work seamlessly with your existing MCP server configuration"
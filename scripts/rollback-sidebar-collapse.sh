#!/bin/bash
# Rollback script for sidebar independent collapse feature
# Usage: ./scripts/rollback-sidebar-collapse.sh

set -e

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

echo "=== Sidebar Collapse Feature Rollback ==="
echo "Project root: $PROJECT_ROOT"
echo ""

# 1. Restore _sidebar.html from git
echo "1. Restoring templates/partials/_sidebar.html..."
git checkout HEAD -- templates/partials/_sidebar.html
echo "   ✓ Restored"

# 2. Restore base.html from git
echo "2. Restoring templates/base.html..."
git checkout HEAD -- templates/base.html
echo "   ✓ Restored"

# 3. Remove the sidebar-state.js module
echo "3. Removing static/js/sidebar-state.js..."
if [ -f "static/js/sidebar-state.js" ]; then
    rm static/js/sidebar-state.js
    echo "   ✓ Removed"
else
    echo "   ⊘ File not found (already removed)"
fi

# 4. Remove the rollback script itself (optional, comment out if you want to keep it)
# echo "4. Removing rollback script..."
# rm "$0"
# echo "   ✓ Removed"

echo ""
echo "=== Rollback Complete ==="
echo ""
echo "The following changes have been reverted:"
echo "  - templates/partials/_sidebar.html (original accordion behavior restored)"
echo "  - templates/base.html (feature flag, inline script, module import removed)"
echo "  - static/js/sidebar-state.js (deleted)"
echo ""
echo "To verify rollback:"
echo "  git status"
echo "  git diff templates/partials/_sidebar.html"
echo "  git diff templates/base.html"
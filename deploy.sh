#!/bin/bash
# QR Code Maker Deployment Script

set -euo pipefail

usage() {
    printf '%s\n' \
        'Usage: ./deploy.sh [prod]' \
        '       ./deploy.sh -h | --help' \
        'Deploy the production environment (default: prod).'
}

usage_error() {
    printf 'ERROR: %s\n' "$1" >&2
    usage >&2
    exit 2
}

if (( $# > 1 )); then
    usage_error 'Expected at most one argument.'
fi

case "${1-prod}" in
    -h|--help)
        usage
        exit 0
        ;;
    prod) ;;
    pre) usage_error 'No pre deployment is configured.' ;;
    *) usage_error 'Invalid deployment environment.' ;;
esac

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "=== QR Code Maker Deploy ==="
echo "Environment: prod"

# Ensure web network exists
docker network create web 2>/dev/null || true

# Stop existing containers
docker compose down --remove-orphans 2>/dev/null || true

# Build and start
echo "Building and starting containers..."
docker compose up -d --build --force-recreate

# Wait and verify
echo "Waiting for containers to start..."
sleep 5

if docker compose ps | grep -q "Up\|running"; then
    echo "Containers are running"
else
    echo "ERROR: Containers failed to start"
    docker compose logs --tail=30
    exit 1
fi

# Diagnostics
echo ""
echo "Container state:"
docker compose ps
echo "Web network containers:"
docker network inspect web --format '{{range .Containers}}{{.Name}} {{end}}' 2>/dev/null || echo "(inspect failed)"

echo "=== Deploy complete ==="
echo "URL: https://qr.varga.media"

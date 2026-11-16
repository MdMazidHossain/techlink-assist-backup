#!/bin/bash
cd ~/TechlinkAssist/apps/api
FILE="prisma/schema.prisma"

# Backup
cp "$FILE" "$FILE.bak"

# Check if already added
if grep -q "jobCirculars" "$FILE"; then
  echo "✅ Already added. Skipping."
  exit 0
fi

# Add relations to Tenant model
sed -i 's|@@index(\[subdomain\])|jobCirculars       JobCircular[]\n  interviewTemplate   InterviewEmailTemplate?\n\n  @@index([subdomain])|' "$FILE"

echo "✅ Relations added to Tenant model."

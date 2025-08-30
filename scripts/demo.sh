#!/bin/bash

# Demo script for Event-Driven Notification Orchestrator
# Make sure the service is running on http://localhost:3000

BASE_URL="http://localhost:3000"
USER_ID="demo_user_123"
EVENT_TYPE="item_shipped"

echo "🎬 Event-Driven Notification Orchestrator Demo"
echo "=============================================="
echo ""

# Check if service is running
echo "🔍 Checking if service is running..."
if ! curl -s "$BASE_URL/health" > /dev/null; then
    echo "❌ Service is not running. Please start it with 'npm run dev' first."
    echo "   Make sure to build the project first with 'npm run build'"
    exit 1
fi
echo "✅ Service is running!"

echo ""
echo "📋 Step 1: Setting up user preferences"
echo "----------------------------------------"

# Create user preference for item_shipped events
echo "Creating preference for $EVENT_TYPE events..."
PREFERENCE_RESPONSE=$(curl -s -X POST "$BASE_URL/api/v1/preferences" \
  -H "Content-Type: application/json" \
  -d "{
    \"userId\": \"$USER_ID\",
    \"eventType\": \"$EVENT_TYPE\",
    \"enabled\": true,
    \"channels\": [\"email\", \"push\"]
  }")

echo "Preference created: $PREFERENCE_RESPONSE"

echo ""
echo "📋 Step 2: Creating a Do Not Disturb window"
echo "---------------------------------------------"

# Create a DND window for Monday-Wednesday 10 PM to 6 AM
echo "Creating DND window for Monday-Wednesday 10 PM to 6 AM..."
DND_RESPONSE=$(curl -s -X POST "$BASE_URL/api/v1/dnd-windows" \
  -H "Content-Type: application/json" \
  -d "{
    \"userId\": \"$USER_ID\",
    \"daysOfWeek\": [1, 2, 3],
    \"startTime\": \"22:00\",
    \"endTime\": \"06:00\"
  }")

echo "DND window created: $DND_RESPONSE"

echo ""
echo "📋 Step 3: Testing event processing (normal hours)"
echo "--------------------------------------------------"

# Test event during normal hours (Tuesday 10 AM)
echo "Processing event during normal hours (Tuesday 10 AM)..."
EVENT_RESPONSE=$(curl -s -X POST "$BASE_URL/api/v1/events" \
  -H "Content-Type: application/json" \
  -d "{
    \"eventId\": \"evt_demo_1\",
    \"userId\": \"$USER_ID\",
    \"eventType\": \"$EVENT_TYPE\",
    \"timestamp\": \"2024-05-28T10:00:00Z\",
    \"payload\": {
      \"orderId\": \"ord_demo_123\",
      \"shippingCarrier\": \"Demo Express\",
      \"trackingNumber\": \"DEMO123456\"
    }
  }")

echo "Event response: $EVENT_RESPONSE"

echo ""
echo "📋 Step 4: Testing event processing (DND hours)"
echo "------------------------------------------------"

# Test event during DND hours (Tuesday 11 PM)
echo "Processing event during DND hours (Tuesday 11 PM)..."
EVENT_RESPONSE_DND=$(curl -s -X POST "$BASE_URL/api/v1/events" \
  -H "Content-Type: application/json" \
  -d "{
    \"eventId\": \"evt_demo_2\",
    \"userId\": \"$USER_ID\",
    \"eventType\": \"$EVENT_TYPE\",
    \"timestamp\": \"2024-05-28T23:00:00Z\",
    \"payload\": {
      \"orderId\": \"ord_demo_456\",
      \"shippingCarrier\": \"Demo Express\",
      \"trackingNumber\": \"DEMO789012\"
    }
  }")

echo "Event response (DND): $EVENT_RESPONSE_DND"

echo ""
echo "📋 Step 5: Checking DND status"
echo "-------------------------------"

# Check current DND status
echo "Checking current DND status..."
STATUS_RESPONSE=$(curl -s "$BASE_URL/api/v1/dnd-windows/$USER_ID/status")
echo "DND status: $STATUS_RESPONSE"

echo ""
echo "📋 Step 6: Viewing user preferences"
echo "-----------------------------------"

# Get user preferences
echo "Getting user preferences..."
PREFERENCES_RESPONSE=$(curl -s "$BASE_URL/api/v1/preferences/$USER_ID")
echo "User preferences: $PREFERENCES_RESPONSE"

echo ""
echo "📋 Step 7: Viewing DND windows"
echo "-------------------------------"

# Get user DND windows
echo "Getting user DND windows..."
DND_WINDOWS_RESPONSE=$(curl -s "$BASE_URL/api/v1/dnd-windows/$USER_ID")
echo "DND windows: $DND_WINDOWS_RESPONSE"

echo ""
echo "🎉 Demo completed!"
echo ""
echo "Summary:"
echo "- User preference created for $EVENT_TYPE events"
echo "- DND window created for Monday-Wednesday 10 PM to 6 AM"
echo "- Event processed during normal hours (notification should be sent)"
echo "- Event processed during DND hours (notification should be blocked)"
echo ""
echo "You can now explore the API endpoints or modify the demo data!"

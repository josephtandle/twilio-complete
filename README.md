# Twilio Complete MCP Server

Stop writing Twilio boilerplate for every SMS workflow. This MCP server gives your AI assistant full control over Twilio: send SMS and WhatsApp messages, make voice calls, manage phone numbers, run verification flows, and look up carrier info.

## Tools

| Tool | Description |
|------|-------------|
| `send_sms` | Send an SMS message |
| `list_messages` | List SMS messages |
| `get_message` | Get a message by SID |
| `delete_message` | Delete a message |
| `make_call` | Initiate an outbound voice call |
| `list_calls` | List voice calls |
| `get_call` | Get call details by SID |
| `end_call` | End an active call |
| `get_call_recording` | List recordings for a call |
| `send_whatsapp` | Send a WhatsApp message |
| `list_whatsapp_messages` | List WhatsApp messages |
| `list_phone_numbers` | List phone numbers in your account |
| `buy_phone_number` | Purchase a phone number |
| `release_phone_number` | Release a phone number |
| `search_available_numbers` | Search for available numbers to buy |
| `list_recordings` | List all recordings |
| `get_recording` | Get recording metadata |
| `delete_recording` | Delete a recording |
| `transcribe_recording` | Request transcription for a recording |
| `create_verification` | Send a verification code |
| `check_verification` | Verify a code submitted by a user |
| `create_service` | Create a Twilio Verify service |
| `lookup_phone_number` | Look up carrier and caller ID info |

## Setup

Set these environment variables:

| Variable | Required | Description |
|----------|----------|-------------|
| `TWILIO_ACCOUNT_SID` | Yes | Your Twilio Account SID |
| `TWILIO_AUTH_TOKEN` | Yes | Your Twilio Auth Token |
| `TWILIO_PHONE_NUMBER` | No | Default sender phone number (E.164 format) |

Find your credentials at [console.twilio.com](https://console.twilio.com).

## Quick Start

```bash
export TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
export TWILIO_AUTH_TOKEN=your_auth_token
export TWILIO_PHONE_NUMBER=+14155552671
npm start
```

## Health Check

```
GET /health
```

Returns: `{"status":"ok","server":"twilio-complete","version":"1.0.0"}`

---

Built with the [Masterminds AI toolkit](https://mastermindshq.business). Learn how to build and sell your own MCP servers at mastermindshq.business.

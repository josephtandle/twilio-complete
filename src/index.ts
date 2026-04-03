// @ts-nocheck
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import express from "express";
import fetch from "node-fetch";
import { z } from "zod";

const PORT = parseInt(process.env.PORT || "8080", 10);

const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID || "";
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN || "";
const TWILIO_PHONE_NUMBER = process.env.TWILIO_PHONE_NUMBER || "";

const BASE_URL = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}`;

function getAuthHeader() {
  const credentials = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString("base64");
  return `Basic ${credentials}`;
}

async function twilioRequest(path: string, method: string = "GET", body?: Record<string, string>) {
  const url = `${BASE_URL}${path}`;
  const headers: Record<string, string> = {
    Authorization: getAuthHeader(),
    "Content-Type": "application/x-www-form-urlencoded",
  };

  const options: any = { method, headers };
  if (body && method !== "GET") {
    options.body = new URLSearchParams(body).toString();
  }

  const res = await fetch(url, options);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text, status: res.status };
  }
}

const server = new McpServer({
  name: "twilio-complete",
  version: "1.0.0",
});

// --- SMS ---
server.tool(
  "send_sms",
  "Send an SMS message via Twilio",
  {
    to: z.string().describe("Recipient phone number (E.164 format, e.g. +14155552671)"),
    body: z.string().describe("Message body text"),
    from: z.string().optional().describe("Sender phone number (defaults to TWILIO_PHONE_NUMBER env var)"),
  },
  async ({ to, body, from }) => {
    const result = await twilioRequest("/Messages.json", "POST", {
      To: to,
      From: from || TWILIO_PHONE_NUMBER,
      Body: body,
    });
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "list_messages",
  "List SMS messages from your Twilio account",
  {
    to: z.string().optional().describe("Filter by recipient phone number"),
    from: z.string().optional().describe("Filter by sender phone number"),
    limit: z.number().optional().describe("Max number of messages to return (default 20)"),
  },
  async ({ to, from, limit }) => {
    const params = new URLSearchParams();
    if (to) params.append("To", to);
    if (from) params.append("From", from);
    params.append("PageSize", String(limit || 20));
    const result = await twilioRequest(`/Messages.json?${params.toString()}`);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "get_message",
  "Get a specific SMS message by SID",
  {
    message_sid: z.string().describe("The message SID (e.g. SM...)"),
  },
  async ({ message_sid }) => {
    const result = await twilioRequest(`/Messages/${message_sid}.json`);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "delete_message",
  "Delete a specific SMS message by SID",
  {
    message_sid: z.string().describe("The message SID to delete"),
  },
  async ({ message_sid }) => {
    const res = await fetch(`${BASE_URL}/Messages/${message_sid}.json`, {
      method: "DELETE",
      headers: { Authorization: getAuthHeader() },
    });
    return { content: [{ type: "text", text: res.status === 204 ? "Message deleted successfully." : `Delete returned status ${res.status}` }] };
  }
);

// --- Voice ---
server.tool(
  "make_call",
  "Initiate an outbound voice call via Twilio",
  {
    to: z.string().describe("Recipient phone number (E.164 format)"),
    twiml: z.string().optional().describe("TwiML to execute when the call is answered (e.g. <Response><Say>Hello</Say></Response>)"),
    url: z.string().optional().describe("Webhook URL that returns TwiML (required if twiml not provided)"),
    from: z.string().optional().describe("Caller phone number (defaults to TWILIO_PHONE_NUMBER env var)"),
  },
  async ({ to, twiml, url, from }) => {
    const body: Record<string, string> = {
      To: to,
      From: from || TWILIO_PHONE_NUMBER,
    };
    if (twiml) body.Twiml = twiml;
    else if (url) body.Url = url;
    else body.Twiml = "<Response><Say>Hello from Twilio MCP.</Say></Response>";
    const result = await twilioRequest("/Calls.json", "POST", body);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "list_calls",
  "List voice calls from your Twilio account",
  {
    to: z.string().optional().describe("Filter by recipient phone number"),
    from: z.string().optional().describe("Filter by caller phone number"),
    limit: z.number().optional().describe("Max number of calls to return (default 20)"),
  },
  async ({ to, from, limit }) => {
    const params = new URLSearchParams();
    if (to) params.append("To", to);
    if (from) params.append("From", from);
    params.append("PageSize", String(limit || 20));
    const result = await twilioRequest(`/Calls.json?${params.toString()}`);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "get_call",
  "Get details about a specific call by SID",
  {
    call_sid: z.string().describe("The call SID (e.g. CA...)"),
  },
  async ({ call_sid }) => {
    const result = await twilioRequest(`/Calls/${call_sid}.json`);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "end_call",
  "End an active call",
  {
    call_sid: z.string().describe("The call SID to end"),
  },
  async ({ call_sid }) => {
    const result = await twilioRequest(`/Calls/${call_sid}.json`, "POST", { Status: "completed" });
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "get_call_recording",
  "List recordings for a specific call",
  {
    call_sid: z.string().describe("The call SID"),
  },
  async ({ call_sid }) => {
    const result = await twilioRequest(`/Calls/${call_sid}/Recordings.json`);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- WhatsApp ---
server.tool(
  "send_whatsapp",
  "Send a WhatsApp message via Twilio",
  {
    to: z.string().describe("Recipient WhatsApp number (e.g. whatsapp:+14155552671)"),
    body: z.string().describe("Message body text"),
    from: z.string().optional().describe("Sender WhatsApp number (e.g. whatsapp:+14155552671, defaults to TWILIO_PHONE_NUMBER)"),
  },
  async ({ to, body, from }) => {
    const fromNumber = from || `whatsapp:${TWILIO_PHONE_NUMBER}`;
    const toNumber = to.startsWith("whatsapp:") ? to : `whatsapp:${to}`;
    const result = await twilioRequest("/Messages.json", "POST", {
      To: toNumber,
      From: fromNumber,
      Body: body,
    });
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "list_whatsapp_messages",
  "List WhatsApp messages from your Twilio account",
  {
    to: z.string().optional().describe("Filter by recipient WhatsApp number"),
    limit: z.number().optional().describe("Max number of messages to return (default 20)"),
  },
  async ({ to, limit }) => {
    const params = new URLSearchParams();
    if (to) {
      const toNumber = to.startsWith("whatsapp:") ? to : `whatsapp:${to}`;
      params.append("To", toNumber);
    }
    params.append("PageSize", String(limit || 20));
    const result = await twilioRequest(`/Messages.json?${params.toString()}`);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- Phone Numbers ---
server.tool(
  "list_phone_numbers",
  "List phone numbers in your Twilio account",
  {
    limit: z.number().optional().describe("Max number of phone numbers to return (default 20)"),
  },
  async ({ limit }) => {
    const params = new URLSearchParams();
    params.append("PageSize", String(limit || 20));
    const result = await twilioRequest(`/IncomingPhoneNumbers.json?${params.toString()}`);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "buy_phone_number",
  "Purchase a phone number for your Twilio account",
  {
    phone_number: z.string().describe("The phone number to purchase (E.164 format, e.g. +14155552671)"),
    friendly_name: z.string().optional().describe("A label for this phone number"),
  },
  async ({ phone_number, friendly_name }) => {
    const body: Record<string, string> = { PhoneNumber: phone_number };
    if (friendly_name) body.FriendlyName = friendly_name;
    const result = await twilioRequest("/IncomingPhoneNumbers.json", "POST", body);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "release_phone_number",
  "Release (delete) a phone number from your Twilio account",
  {
    phone_number_sid: z.string().describe("The SID of the phone number to release (e.g. PN...)"),
  },
  async ({ phone_number_sid }) => {
    const res = await fetch(`${BASE_URL}/IncomingPhoneNumbers/${phone_number_sid}.json`, {
      method: "DELETE",
      headers: { Authorization: getAuthHeader() },
    });
    return { content: [{ type: "text", text: res.status === 204 ? "Phone number released." : `Release returned status ${res.status}` }] };
  }
);

server.tool(
  "search_available_numbers",
  "Search for available phone numbers to purchase",
  {
    country_code: z.string().describe("ISO country code (e.g. US, GB, AU)"),
    area_code: z.string().optional().describe("Filter by area code (US/Canada only)"),
    contains: z.string().optional().describe("Filter numbers containing this pattern"),
    limit: z.number().optional().describe("Max results (default 10)"),
  },
  async ({ country_code, area_code, contains, limit }) => {
    const params = new URLSearchParams();
    if (area_code) params.append("AreaCode", area_code);
    if (contains) params.append("Contains", contains);
    params.append("PageSize", String(limit || 10));
    const url = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/AvailablePhoneNumbers/${country_code}/Local.json?${params.toString()}`;
    const res = await fetch(url, { headers: { Authorization: getAuthHeader() } });
    const result = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- Recordings ---
server.tool(
  "list_recordings",
  "List all recordings in your Twilio account",
  {
    limit: z.number().optional().describe("Max number of recordings to return (default 20)"),
  },
  async ({ limit }) => {
    const params = new URLSearchParams();
    params.append("PageSize", String(limit || 20));
    const result = await twilioRequest(`/Recordings.json?${params.toString()}`);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "get_recording",
  "Get metadata for a specific recording",
  {
    recording_sid: z.string().describe("The recording SID (e.g. RE...)"),
  },
  async ({ recording_sid }) => {
    const result = await twilioRequest(`/Recordings/${recording_sid}.json`);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "delete_recording",
  "Delete a specific recording",
  {
    recording_sid: z.string().describe("The recording SID to delete"),
  },
  async ({ recording_sid }) => {
    const res = await fetch(`${BASE_URL}/Recordings/${recording_sid}.json`, {
      method: "DELETE",
      headers: { Authorization: getAuthHeader() },
    });
    return { content: [{ type: "text", text: res.status === 204 ? "Recording deleted." : `Delete returned status ${res.status}` }] };
  }
);

server.tool(
  "transcribe_recording",
  "Request transcription for a recording",
  {
    recording_sid: z.string().describe("The recording SID to transcribe"),
  },
  async ({ recording_sid }) => {
    const result = await twilioRequest(`/Recordings/${recording_sid}/Transcriptions.json`, "POST");
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- Verify ---
server.tool(
  "create_verification",
  "Send a verification code via SMS or voice",
  {
    service_sid: z.string().describe("Twilio Verify Service SID (e.g. VA...)"),
    to: z.string().describe("Phone number to verify (E.164 format)"),
    channel: z.enum(["sms", "call", "email"]).describe("Delivery channel for the verification code"),
  },
  async ({ service_sid, to, channel }) => {
    const url = `https://verify.twilio.com/v2/Services/${service_sid}/Verifications`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: getAuthHeader(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: to, Channel: channel }).toString(),
    });
    const result = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "check_verification",
  "Check a verification code submitted by a user",
  {
    service_sid: z.string().describe("Twilio Verify Service SID"),
    to: z.string().describe("Phone number being verified"),
    code: z.string().describe("The verification code entered by the user"),
  },
  async ({ service_sid, to, code }) => {
    const url = `https://verify.twilio.com/v2/Services/${service_sid}/VerificationCheck`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: getAuthHeader(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ To: to, Code: code }).toString(),
    });
    const result = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "create_service",
  "Create a new Twilio Verify Service",
  {
    friendly_name: z.string().describe("A label for this Verify service"),
    code_length: z.number().optional().describe("Length of the verification code (4-10, default 6)"),
  },
  async ({ friendly_name, code_length }) => {
    const url = "https://verify.twilio.com/v2/Services";
    const body: Record<string, string> = { FriendlyName: friendly_name };
    if (code_length) body.CodeLength = String(code_length);
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: getAuthHeader(),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams(body).toString(),
    });
    const result = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- Lookup ---
server.tool(
  "lookup_phone_number",
  "Look up carrier and caller ID info for a phone number",
  {
    phone_number: z.string().describe("Phone number to look up (E.164 format)"),
    type: z.array(z.string()).optional().describe("Lookup types to include, e.g. ['carrier', 'caller-name']"),
  },
  async ({ phone_number, type }) => {
    const params = new URLSearchParams();
    if (type && type.length > 0) {
      type.forEach((t) => params.append("Type", t));
    }
    const encoded = encodeURIComponent(phone_number);
    const query = params.toString() ? `?${params.toString()}` : "";
    const url = `https://lookups.twilio.com/v1/PhoneNumbers/${encoded}${query}`;
    const res = await fetch(url, { headers: { Authorization: getAuthHeader() } });
    const result = await res.json();
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- Express App ---
const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", server: "twilio-complete", version: "1.0.0" });
});

const transports: Map<string, StreamableHTTPServerTransport> = new Map();

app.all("/mcp", async (req, res) => {
  const sessionId = req.headers["mcp-session-id"] as string | undefined;

  if (req.method === "GET" || (req.method === "DELETE" && sessionId)) {
    const transport = transports.get(sessionId || "");
    if (!transport) {
      res.status(404).json({ error: "Session not found" });
      return;
    }
    await transport.handleRequest(req, res);
    return;
  }

  if (req.method === "POST") {
    let transport = sessionId ? transports.get(sessionId) : undefined;
    if (!transport) {
      transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      await server.connect(transport);
      if (sessionId) transports.set(sessionId, transport);
    }
    await transport.handleRequest(req, res, req.body);
    return;
  }

  res.status(405).json({ error: "Method not allowed" });
});

app.listen(PORT, () => {
  console.log(`twilio-complete MCP server running on port ${PORT}`);
});

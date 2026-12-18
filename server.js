const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const EventHubData = require("./presentation/src/data/eventHubData.js").default;

const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
const FRONTEND_DIST_DIR = path.resolve(__dirname, "presentation", "dist");
const FRONTEND_PUBLIC_DIR = path.resolve(__dirname, "presentation", "public");
const MAX_JSON_BYTES = 2 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const LOCAL_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".pdf": "application/pdf",
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function normalizeRole(raw) {
  const value = String(raw || "").trim().toLowerCase();
  if (value === "admin" || value === "administrator") return "admin";
  if (value === "vendor" || value === "organizer") return "organizer";
  return "student";
}

function groupForRole(role) {
  if (role === "admin") return "admin";
  if (role === "organizer") return "vendor";
  return "user";
}

function sanitizeUser(user) {
  if (!user) return null;
  const copy = { ...user };
  delete copy.password;
  delete copy.passwordHash;
  return copy;
}

function formatLogTimestamp() {
  return new Date().toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function generateTicketCode(eventId, email, salt = 0) {
  const seed = `${eventId}:${String(email || "").toLowerCase()}:${salt}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `DBU-2026-${(Math.abs(hash) % 9000) + 1000}`;
}

// In-memory store seeded from frontend/src/data/eventHubData.js (mirrored for Node.js runtime)
const store = {
  events: clone(EventHubData.SAMPLE_EVENTS || []),
  tickets: clone(EventHubData.INITIAL_SAMPLE_TICKETS || []),
  certificates: clone(EventHubData.INITIAL_SAMPLE_CERTIFICATES || []),
  applications: clone(EventHubData.INITIAL_ORGANIZER_APPLICATIONS || []),
  logs: clone(EventHubData.INITIAL_GOVERNANCE_LOGS || []),
  users: clone(EventHubData.DEFAULT_USERS || []).map((u) => ({
    ...u,
    onboardingCompleted: true,
    onboardingStep: u.role === "organizer" ? 3 : 5,
    authProvider: "local",
  })),
  themeSettings: {
    primaryColor: "#2D7FB8",
    presetName: "DBU Blue",
    surfaceTint: false,
    updatedAt: null,
  },
};
const localSessions = new Map();

function issueLocalSession(user) {
  const token = crypto.randomBytes(32).toString("base64url");
  localSessions.set(token, {
    userId: user.id,
    expiresAt: Date.now() + LOCAL_SESSION_TTL_MS,
  });
  return token;
}

function getLocalSessionUser(req) {
  const authorization = String(req.headers.authorization || "");
  const match = /^Bearer\s+([A-Za-z0-9_-]+)$/i.exec(authorization);
  if (!match) return null;
  const session = localSessions.get(match[1]);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    localSessions.delete(match[1]);
    return null;
  }
  return store.users.find((user) => user.id === session.userId) || null;
}

function normalizeStringList(value, fieldName) {
  if (!Array.isArray(value) || value.length > 50) {
    throw new Error(`${fieldName} must be a list of up to 50 items.`);
  }
  return [...new Set(value.map((item) => String(item).trim()).filter(Boolean))]
    .map((item) => item.slice(0, 100));
}

function setBoundedString(user, body, key, maxLength) {
  if (body[key] === undefined) return;
  if (typeof body[key] !== "string" || body[key].length > maxLength) {
    throw new Error(`${key} must be a string of ${maxLength} characters or fewer.`);
  }
  user[key] = body[key].trim();
}

function updateOnboardingUser(user, body) {
  const studentFields = {
    name: 120,
    username: 30,
    bio: 280,
    phone: 40,
    gender: 40,
    college: 200,
    department: 200,
    campus: 120,
    yearLevel: 80,
    studentIdNumber: 64,
    avatarUrl: 3_000_000,
  };
  const organizerFields = {
    organizationName: 160,
    organizationLogoUrl: 3_000_000,
    organizationDescription: 500,
    organizationCategory: 100,
    contactEmail: 254,
    contactPhone: 40,
    vendorSubtype: 40,
  };
  const allowedFields = user.role === "organizer" ? organizerFields : studentFields;
  Object.entries(allowedFields).forEach(([key, maxLength]) => setBoundedString(user, body, key, maxLength));

  if (user.role === "student" && body.username !== undefined) {
    if (!/^[a-zA-Z0-9._]{3,30}$/.test(user.username)) {
      throw new Error("Username must be 3–30 characters using letters, numbers, periods, or underscores.");
    }
    const duplicate = store.users.some(
      (candidate) =>
        candidate.id !== user.id &&
        String(candidate.username || "").toLowerCase() === user.username.toLowerCase()
    );
    if (duplicate) throw new Error("That username is already in use.");
  }

  const listFields =
    user.role === "organizer"
      ? ["vendorServices", "notificationPreferences"]
      : ["interests", "eventPreferences", "followedOrganizations", "postPreferences", "notificationPreferences"];
  listFields.forEach((key) => {
    if (body[key] !== undefined) user[key] = normalizeStringList(body[key], key);
  });

  if (body.onboardingStep !== undefined) {
    const step = Number(body.onboardingStep);
    const maxSteps = user.role === "organizer" ? 5 : 9;
    if (!Number.isInteger(step) || step < 0 || step > maxSteps) {
      throw new Error("onboardingStep is outside the available steps.");
    }
    user.onboardingStep = step;
  }
  if (body.onboardingCompleted !== undefined) {
    if (typeof body.onboardingCompleted !== "boolean") {
      throw new Error("onboardingCompleted must be a boolean.");
    }
    user.onboardingCompleted = body.onboardingCompleted;
  }

  if (user.role === "student") {
    const completedFields = [
      user.name,
      user.username,
      user.avatarUrl,
      user.bio,
      user.phone,
      user.gender,
      user.college,
      user.department,
      user.yearLevel,
      user.campus,
      user.studentIdNumber,
      user.interests && user.interests.length,
      user.eventPreferences && user.eventPreferences.length,
      user.followedOrganizations && user.followedOrganizations.length,
      user.postPreferences && user.postPreferences.length,
    ];
    user.profileCompletion = Math.round(
      (completedFields.filter((value) => Boolean(value && String(value).trim())).length / completedFields.length) * 100
    );
  } else {
    const completedFields = [
      user.organizationName,
      user.organizationLogoUrl,
      user.organizationDescription,
      user.organizationCategory,
      user.contactEmail || user.email,
      user.contactPhone || user.phone,
    ];
    user.profileCompletion = Math.round(
      (completedFields.filter((value) => Boolean(value && String(value).trim())).length / completedFields.length) * 100
    );
  }
  user.updatedAt = new Date().toISOString();
}

function recordLog(action, actor) {
  store.logs.unshift({
    id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    action,
    actor: actor || "System",
    timestamp: formatLogTimestamp(),
  });
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function readRawBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error("Payload too large"), { statusCode: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJsonBody(req) {
  const buf = await readRawBody(req, MAX_JSON_BYTES);
  const text = buf.toString("utf8").trim();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw Object.assign(new Error("Invalid JSON request body"), { statusCode: 400 });
  }
}

function parseMultipartFile(rawBuffer, contentType) {
  const match = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || "");
  if (!match) return null;
  const boundary = `--${match[1] || match[2]}`;
  const rawLatin1 = rawBuffer.toString("latin1");
  const parts = rawLatin1.split(boundary);

  for (const part of parts) {
    const headerEnd = part.indexOf("\r\n\r\n");
    if (headerEnd === -1) continue;
    const headersText = part.slice(0, headerEnd);
    if (!/filename="/i.test(headersText)) continue;

    const nameMatch = /filename="([^"]*)"/i.exec(headersText);
    const mimeMatch = /Content-Type:\s*([^\r\n;]+)/i.exec(headersText);
    const mime = (mimeMatch ? mimeMatch[1] : "application/octet-stream").trim().toLowerCase();
    let bodyLatin1 = part.slice(headerEnd + 4);
    if (bodyLatin1.endsWith("\r\n")) {
      bodyLatin1 = bodyLatin1.slice(0, -2);
    }
    return {
      fileName: nameMatch ? path.basename(nameMatch[1]) : "attachment",
      mime,
      buffer: Buffer.from(bodyLatin1, "latin1"),
    };
  }
  return null;
}

async function handleApiRequest(req, res, parsedUrl) {
  const pathname = parsedUrl.pathname;
  const method = req.method || "GET";

  if (method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type,Authorization",
    });
    res.end();
    return true;
  }

  try {
    if (method === "GET" && pathname === "/api/health") {
      sendJson(res, 200, {
        ok: true,
        service: "eventhub-dbu",
        uploadThingConfigured: true,
        clerkConfigured: false,
      });
      return true;
    }

    if (method === "GET" && pathname === "/api/theme") {
      sendJson(res, 200, {
        ok: true,
        ...store.themeSettings,
      });
      return true;
    }

    if ((method === "PUT" || method === "POST") && pathname === "/api/theme") {
      const body = await readJsonBody(req);
      const raw = String(body.primaryColor || "").trim();
      if (!/^#[0-9a-fA-F]{6}$/.test(raw)) {
        sendJson(res, 400, {
          ok: false,
          message: "primaryColor must be a 6-digit hex color such as #DC2626.",
        });
        return true;
      }
      const nextHex = raw.toUpperCase();
      store.themeSettings = {
        primaryColor: nextHex,
        presetName: String(body.presetName || "Custom").trim().slice(0, 48) || "Custom",
        surfaceTint: body.surfaceTint === undefined ? store.themeSettings.surfaceTint : Boolean(body.surfaceTint),
        updatedAt: new Date().toISOString(),
      };
      recordLog(
        `Updated platform UI primary color to ${store.themeSettings.presetName} (${nextHex})`,
        body.actor || "Admin"
      );
      sendJson(res, 200, {
        ok: true,
        ...store.themeSettings,
      });
      return true;
    }

    if (method === "GET" && pathname === "/api/auth/config") {
      sendJson(res, 200, {
        clerkEnabled: false,
        publishableKey: "",
        frontendApi: "",
      });
      return true;
    }

    if (method === "POST" && pathname === "/api/auth/clerk/sync") {
      sendJson(res, 503, {
        ok: false,
        message: "Clerk is not configured on this server.",
      });
      return true;
    }

    if (method === "POST" && pathname === "/api/auth/logout") {
      const authorization = String(req.headers.authorization || "");
      const match = /^Bearer\s+([A-Za-z0-9_-]+)$/i.exec(authorization);
      if (match) localSessions.delete(match[1]);
      sendJson(res, 200, { ok: true });
      return true;
    }

    if (method === "GET" && pathname === "/api/auth/users") {
      sendJson(res, 200, store.users.map(sanitizeUser));
      return true;
    }

    const userRoleMatch = /^\/api\/auth\/users\/([^/]+)\/role$/.exec(pathname);
    if (method === "PATCH" && userRoleMatch) {
      const id = decodeURIComponent(userRoleMatch[1]);
      const body = await readJsonBody(req);
      const user = store.users.find((u) => u.id === id);
      if (!user) {
        sendJson(res, 404, { ok: false, message: "User not found." });
        return true;
      }
      const nextRole = normalizeRole(body.role);
      user.role = nextRole;
      user.accountGroup = groupForRole(nextRole);
      sendJson(res, 200, sanitizeUser(user));
      return true;
    }

    if (method === "POST" && pathname === "/api/auth/login") {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      if (!email || !password) {
        sendJson(res, 400, { ok: false, message: "Email and password are required." });
        return true;
      }
      const found = store.users.find(
        (u) => String(u.email || "").toLowerCase() === email && u.password === password
      );
      if (!found) {
        sendJson(res, 401, { ok: false, message: "Invalid email or password." });
        return true;
      }
      found.lastLoginAt = new Date().toISOString();
      sendJson(res, 200, {
        ok: true,
        user: sanitizeUser(found),
        sessionToken: issueLocalSession(found),
      });
      return true;
    }

    if (method === "POST" && pathname === "/api/auth/register") {
      const body = await readJsonBody(req);
      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const department = String(body.department || "Computer Science").trim() || "Computer Science";
      const role = normalizeRole(body.role);
      if (name.length < 2 || !email.includes("@") || password.length < 4) {
        sendJson(res, 400, {
          ok: false,
          message: "Provide a valid name, email, and minimum 4-character password.",
        });
        return true;
      }
      if (store.users.some((u) => String(u.email || "").toLowerCase() === email)) {
        sendJson(res, 409, { ok: false, message: "An account with this email already exists." });
        return true;
      }
      const newUser = {
        id: `usr-${Date.now()}`,
        name,
        email,
        password,
        role,
        accountGroup: groupForRole(role),
        department,
        organizationName: role === "organizer" ? name : undefined,
        verificationStatus: role === "organizer" ? "pending" : undefined,
        studentIdNumber: `DBU/${(Math.abs(crypto.randomInt(1000, 9999)))}/26`,
        authProvider: "local",
        onboardingCompleted: false,
        onboardingStep: 0,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };
      store.users.push(newUser);
      sendJson(res, 201, {
        ok: true,
        user: sanitizeUser(newUser),
        sessionToken: issueLocalSession(newUser),
      });
      return true;
    }

    if (pathname === "/api/onboarding") {
      const user = getLocalSessionUser(req);
      if (!user) {
        sendJson(res, 401, { ok: false, message: "Sign in again to continue onboarding." });
        return true;
      }
      if (user.role === "admin") {
        sendJson(res, 403, { ok: false, message: "Administrator accounts do not use member onboarding." });
        return true;
      }
      if (method === "GET") {
        sendJson(res, 200, { ok: true, user: sanitizeUser(user) });
        return true;
      }
      if (method === "PATCH") {
        const body = await readJsonBody(req);
        try {
          updateOnboardingUser(user, body);
        } catch (error) {
          sendJson(res, 400, { ok: false, message: error.message });
          return true;
        }
        sendJson(res, 200, { ok: true, user: sanitizeUser(user) });
        return true;
      }
      sendJson(res, 405, { ok: false, message: "Method not allowed." });
      return true;
    }

    if (method === "POST" && pathname === "/api/uploads/image") {
      const raw = await readRawBody(req, MAX_UPLOAD_BYTES);
      const parsedFile = parseMultipartFile(raw, req.headers["content-type"]);
      if (!parsedFile || !parsedFile.buffer.length) {
        sendJson(res, 400, { ok: false, message: "Select a valid image file to upload." });
        return true;
      }
      if (!parsedFile.mime.startsWith("image/")) {
        sendJson(res, 400, { ok: false, message: "Only image uploads (PNG, JPG, WEBP, SVG) are allowed." });
        return true;
      }
      const dataUrl = `data:${parsedFile.mime};base64,${parsedFile.buffer.toString("base64")}`;
      sendJson(res, 200, { ok: true, url: dataUrl });
      return true;
    }

    if (method === "POST" && pathname === "/api/uploads/file") {
      const raw = await readRawBody(req, MAX_UPLOAD_BYTES);
      const parsedFile = parseMultipartFile(raw, req.headers["content-type"]);
      if (!parsedFile || !parsedFile.buffer.length) {
        sendJson(res, 400, { ok: false, message: "Select a valid file to upload." });
        return true;
      }
      const dataUrl = `data:${parsedFile.mime};base64,${parsedFile.buffer.toString("base64")}`;
      sendJson(res, 200, {
        ok: true,
        url: dataUrl,
        fileName: parsedFile.fileName || "attachment",
      });
      return true;
    }

    if (method === "GET" && pathname === "/api/events") {
      sendJson(res, 200, store.events);
      return true;
    }

    if (method === "POST" && pathname === "/api/events") {
      const input = await readJsonBody(req);
      const created = {
        ...input,
        id: input.id && String(input.id).trim() ? String(input.id).trim() : `evt-custom-${Date.now()}`,
        title: String(input.title || "Untitled Event").trim(),
        description: String(input.description || "").trim(),
        longDescription: String(input.longDescription || input.description || "").trim(),
        organizer: String(input.organizer || "DBU Club").trim(),
        capacity: Math.max(5, Number(input.capacity) || 50),
        registeredCount: 0,
        attendedCount: 0,
        priceEtb: Math.max(0, Number(input.priceEtb) || 0),
        status: input.status === "approved" ? "approved" : "pending",
        createdAt: new Date().toISOString().slice(0, 10),
        isSampleData: false,
        highlights:
          Array.isArray(input.highlights) && input.highlights.length
            ? input.highlights
            : [
                "Instant in-app QR ticket pass",
                "On-site organizer check-in verification",
                "Digital attendance record & certificate eligibility",
              ],
      };
      store.events.unshift(created);
      recordLog(`Published campus event "${created.title}"`, created.organizer);
      sendJson(res, 201, created);
      return true;
    }

    const eventStatusMatch = /^\/api\/events\/([^/]+)\/status$/.exec(pathname);
    if (method === "PATCH" && eventStatusMatch) {
      const id = decodeURIComponent(eventStatusMatch[1]);
      const body = await readJsonBody(req);
      const evt = store.events.find((e) => e.id === id);
      if (!evt) {
        sendJson(res, 404, { ok: false, message: "Event not found." });
        return true;
      }
      evt.status = body.status || "approved";
      if (body.reviewNote) evt.reviewNote = String(body.reviewNote).trim();
      else if (evt.status === "approved") evt.reviewNote = null;
      recordLog(`Set event "${evt.title}" status to ${evt.status}`, "Dr. Dawit Tesfaye");
      sendJson(res, 200, evt);
      return true;
    }

    const eventIdMatch = /^\/api\/events\/([^/]+)$/.exec(pathname);
    if (eventIdMatch) {
      const id = decodeURIComponent(eventIdMatch[1]);
      const evt = store.events.find((e) => e.id === id);
      if (method === "GET") {
        if (!evt) {
          sendJson(res, 404, { ok: false, message: "Event not found." });
          return true;
        }
        sendJson(res, 200, evt);
        return true;
      }
      if (method === "PUT") {
        if (!evt) {
          sendJson(res, 404, { ok: false, message: "Event not found." });
          return true;
        }
        const input = await readJsonBody(req);
        Object.assign(evt, input, { id: evt.id });
        if (input.status === "pending" || input.resubmit) {
          evt.status = "pending";
          evt.reviewNote = null;
        }
        sendJson(res, 200, evt);
        return true;
      }
    }

    if (method === "GET" && pathname === "/api/tickets") {
      sendJson(res, 200, store.tickets);
      return true;
    }

    if (method === "POST" && pathname === "/api/tickets/register") {
      const body = await readJsonBody(req);
      const eventId = body.eventId;
      const studentId = body.studentId || "stu-dbu-001";
      const studentName = body.studentName || "Abebe Kebede";
      const studentEmail = body.studentEmail || "abebe.kebede@dbu.edu.et";
      const studentDepartment = body.studentDepartment || "Software Engineering";
      const registrationResponses = Array.isArray(body.registrationResponses)
        ? body.registrationResponses
        : [];

      const evt = store.events.find((e) => e.id === eventId);
      if (!evt) {
        sendJson(res, 200, { ok: false, message: "Event could not be found." });
        return true;
      }
      if (evt.status !== "approved") {
        sendJson(res, 200, {
          ok: false,
          message: "Registration is only open for approved and published campus events.",
        });
        return true;
      }
      const dup = store.tickets.find(
        (t) =>
          t.eventId === eventId &&
          String(t.studentEmail || "").toLowerCase() === String(studentEmail).toLowerCase() &&
          t.status !== "cancelled"
      );
      if (dup) {
        sendJson(res, 200, { ok: false, message: "You are already registered for this event." });
        return true;
      }
      if ((Number(evt.registeredCount) || 0) >= (Number(evt.capacity) || 0)) {
        sendJson(res, 200, {
          ok: false,
          full: true,
          message: "This event has reached full capacity.",
        });
        return true;
      }

      let salt = 0;
      let code = generateTicketCode(eventId, studentEmail, salt);
      while (store.tickets.some((t) => t.id === code)) {
        salt += 1;
        code = generateTicketCode(eventId, studentEmail, salt);
      }

      const ticket = {
        id: code,
        eventId: evt.id,
        eventTitle: evt.title,
        eventCategory: evt.category,
        eventDate: evt.date,
        eventTime: evt.time,
        venue: evt.location,
        studentId,
        studentName,
        studentEmail,
        studentDepartment,
        registrationResponses,
        issuedAt: new Date().toISOString(),
        status: "valid",
      };

      store.tickets.unshift(ticket);
      evt.registeredCount = Math.min(evt.capacity, (Number(evt.registeredCount) || 0) + 1);
      sendJson(res, 200, {
        ok: true,
        message: `Seat confirmed! Ticket ${ticket.id} added to My Tickets.`,
        ticket,
      });
      return true;
    }

    if (method === "POST" && pathname === "/api/tickets/scan") {
      const body = await readJsonBody(req);
      let normalized = String(body.ticketId || "").trim();
      const expectedEventId = String(body.eventId || "").trim();
      try {
        if (/^https?:\/\//i.test(normalized) || normalized.includes("pass=")) {
          const u = new URL(
            normalized.startsWith("http") ? normalized : `https://eventhub.local/${normalized.replace(/^\/+/, "")}`
          );
          normalized = u.searchParams.get("pass") || u.searchParams.get("ticketId") || u.searchParams.get("id") || normalized;
        } else if (normalized.startsWith("{")) {
          const parsed = JSON.parse(normalized);
          normalized = parsed.ticketId || parsed.id || normalized;
        }
      } catch (_) {}
      normalized = String(normalized || "").trim().toUpperCase();
      if (!normalized) {
        sendJson(res, 200, {
          outcome: "not_found",
          message: "Scan a valid QR code or enter a registered Ticket ID.",
        });
        return true;
      }
      const anyTicket = store.tickets.find((t) => String(t.id || "").toUpperCase() === normalized);
      if (anyTicket && anyTicket.status === "cancelled") {
        sendJson(res, 200, {
          outcome: "not_found",
          message: `Registration for ticket "${normalized}" was cancelled and cannot check in.`,
        });
        return true;
      }
      const ticket = anyTicket && anyTicket.status !== "cancelled" ? anyTicket : null;
      if (!ticket) {
        sendJson(res, 200, {
          outcome: "not_found",
          message: `Ticket "${normalized}" is not registered for an event.`,
        });
        return true;
      }
      if (expectedEventId && ticket.eventId !== expectedEventId) {
        const expectedEvt = store.events.find((e) => e.id === expectedEventId);
        sendJson(res, 200, {
          outcome: "wrong_event",
          message: `Ticket "${normalized}" is registered for "${ticket.eventTitle}", not "${(expectedEvt && expectedEvt.title) || "the selected event"}".`,
          ticket,
        });
        return true;
      }
      if (ticket.status === "checked_in") {
        sendJson(res, 200, {
          outcome: "already_used",
          message: `Already checked in for ${ticket.studentName} (${ticket.eventTitle}).`,
          ticket,
        });
        return true;
      }
      ticket.status = "checked_in";
      ticket.checkedInAt = new Date().toISOString();

      const hasCert = store.certificates.some(
        (c) =>
          c.eventId === ticket.eventId &&
          String(c.recipientName || "").toLowerCase() === String(ticket.studentName || "").toLowerCase()
      );
      if (!hasCert) {
        const userMatch = store.users.find(
          (u) => String(u.email || "").toLowerCase() === String(ticket.studentEmail || "").toLowerCase()
        );
        const evtMatch = store.events.find((e) => e.id === ticket.eventId);
        store.certificates.unshift({
          id: `cert-${Date.now()}`,
          certificateCode: `CERT-${ticket.id}`,
          title: "Certificate of Campus Participation",
          eventId: ticket.eventId,
          eventName: ticket.eventTitle,
          eventDescription: evtMatch ? evtMatch.description : "",
          eventDate: ticket.eventDate,
          completionDate: ticket.eventDate,
          recipientName: (userMatch && userMatch.name) || ticket.studentName,
          recipientEmail: (userMatch && userMatch.email) || ticket.studentEmail,
          recipientUniversityId: (userMatch && userMatch.studentIdNumber) || ticket.studentId || "DBU",
          recipientDepartment: `${(userMatch && userMatch.department) || ticket.studentDepartment || "DBU"}, DBU`,
          ticketId: ticket.id,
          organizerName: evtMatch ? evtMatch.organizer : "Debre Birhan University",
          signatoryName: "Office of Student Affairs",
          signatoryTitle: "Debre Birhan University",
          templateId: "classic-crest",
          includedFields: "fullName,universityId,department",
          issueDate: new Date().toISOString().slice(0, 10),
          issuer: "UniConnect DBU · Verified Attendance",
          verificationStatus: "verified",
          hoursCompleted: 4,
        });
      }

      sendJson(res, 200, {
        outcome: "valid",
        message: `Verified & checked in: ${ticket.studentName} — ${ticket.eventTitle}.`,
        ticket,
      });
      return true;
    }

    const ticketIdMatch = /^\/api\/tickets\/([^/]+)$/.exec(pathname);
    if (method === "DELETE" && ticketIdMatch) {
      const id = decodeURIComponent(ticketIdMatch[1]);
      const ticket = store.tickets.find((t) => t.id === id);
      if (!ticket) {
        res.writeHead(404);
        res.end();
        return true;
      }
      if (ticket.status !== "cancelled") {
        ticket.status = "cancelled";
        const evt = store.events.find((e) => e.id === ticket.eventId);
        if (evt) {
          evt.registeredCount = Math.max(0, (Number(evt.registeredCount) || 0) - 1);
        }
      }
      res.writeHead(204);
      res.end();
      return true;
    }

    if (method === "GET" && pathname === "/api/certificates") {
      sendJson(res, 200, store.certificates);
      return true;
    }

    const eligibleMatch = /^\/api\/events\/([^/]+)\/eligible-participants$/.exec(pathname);
    if (method === "GET" && eligibleMatch) {
      const eventId = decodeURIComponent(eligibleMatch[1]);
      const evt = store.events.find((e) => e.id === eventId);
      if (!evt) {
        sendJson(res, 404, { ok: false, message: "Event not found." });
        return true;
      }
      const eventTickets = store.tickets.filter((t) => t.eventId === eventId);
      const totalRegisteredCount = eventTickets.filter((t) => t.status !== "cancelled").length;
      const participants = [];
      let alreadyIssuedCount = 0;

      eventTickets
        .filter((t) => t.status === "checked_in")
        .forEach((t) => {
          const user = store.users.find(
            (u) => String(u.email || "").toLowerCase() === String(t.studentEmail || "").toLowerCase()
          );
          const fullName = (user && user.name) || t.studentName || "Verified Student";
          const rawTicketStudentId = t.studentId && !String(t.studentId).startsWith("usr-") ? t.studentId : "";
          const fallbackUniId = `DBU/${String(t.id || "").replace(/[^0-9]/g, "").slice(-4) || "1001"}/16`;
          const universityId = (user && user.studentIdNumber) || rawTicketStudentId || fallbackUniId;
          const email = (user && user.email) || t.studentEmail || "";
          const department = (user && user.department) || t.studentDepartment || "Debre Birhan University";
          const alreadyIssued = store.certificates.some(
            (c) =>
              c.eventId === eventId &&
              ((email && String(c.recipientEmail || "").toLowerCase() === email.toLowerCase()) ||
                String(c.recipientName || "").toLowerCase() === fullName.toLowerCase())
          );
          if (alreadyIssued) alreadyIssuedCount += 1;
          participants.push({
            ticketId: t.id,
            fullName,
            universityId,
            email,
            department,
            registrationDate: t.issuedAt || "",
            attendanceStatus: t.status,
            checkedInAt: t.checkedInAt || "",
            alreadyIssued,
          });
        });

      sendJson(res, 200, {
        ok: true,
        eventId: evt.id,
        eventTitle: evt.title,
        totalRegisteredCount,
        eligibleCount: participants.length,
        alreadyIssuedCount,
        pendingIssueCount: Math.max(0, participants.length - alreadyIssuedCount),
        participants,
      });
      return true;
    }

    if (method === "POST" && pathname === "/api/certificates/generate") {
      const body = await readJsonBody(req);
      const eventId = String(body.eventId || "").trim();
      const evt = store.events.find((e) => e.id === eventId);
      if (!evt) {
        sendJson(res, 400, { ok: false, message: "Selected event could not be found." });
        return true;
      }
      if (evt.status !== "approved" && evt.status !== "completed") {
        sendJson(res, 400, { ok: false, message: "Certificates can only be generated for approved or completed events." });
        return true;
      }
      const eligibleTickets = store.tickets.filter((t) => t.eventId === eventId && t.status === "checked_in");
      if (!eligibleTickets.length) {
        sendJson(res, 400, {
          ok: false,
          message: "No eligible participants found. Only participants with verified QR attendance (checked_in) can receive certificates.",
        });
        return true;
      }

      const certTitle = String(body.certificateTitle || "").trim() || "Certificate of Completion";
      const eventName = String(body.eventName || "").trim() || evt.title;
      const eventDescription = String(body.eventDescription || "").trim() || evt.description || "";
      const eventDate = String(body.eventDate || "").trim() || evt.date || "";
      const completionDate = String(body.completionDate || "").trim() || eventDate;
      const organizerName = String(body.organizerName || "").trim() || evt.organizer;
      const signatoryName = String(body.signatoryName || "").trim() || organizerName;
      const signatoryTitle = String(body.signatoryTitle || "").trim() || "Authorized Event Signatory";
      const templateId = String(body.templateId || "").trim() || "classic-crest";
      const logoUrl = String(body.logoUrl || "").trim();
      const signatureUrl = String(body.signatureUrl || "").trim();
      const hoursCompleted = Math.max(1, Number(body.hoursCompleted || 4));
      const fieldsArr = Array.isArray(body.includedFields)
        ? body.includedFields
        : String(body.includedFields || "fullName,universityId,department")
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
      if (!fieldsArr.includes("fullName")) fieldsArr.unshift("fullName");
      const includedFields = Array.from(new Set(fieldsArr)).join(",");
      const issueDate = new Date().toISOString().slice(0, 10);

      const created = [];
      let skippedCount = 0;

      eligibleTickets.forEach((t, idx) => {
        const user = store.users.find(
          (u) => String(u.email || "").toLowerCase() === String(t.studentEmail || "").toLowerCase()
        );
        const fullName = (user && user.name) || t.studentName || "Verified Student";
        const rawTicketStudentId = t.studentId && !String(t.studentId).startsWith("usr-") ? t.studentId : "";
        const fallbackUniId = `DBU/${String(t.id || "").replace(/[^0-9]/g, "").slice(-4) || "1001"}/16`;
        const universityId = (user && user.studentIdNumber) || rawTicketStudentId || fallbackUniId;
        const email = (user && user.email) || t.studentEmail || "";
        const department = (user && user.department) || t.studentDepartment || "Debre Birhan University";

        const exists = store.certificates.some(
          (c) =>
            c.eventId === eventId &&
            ((email && String(c.recipientEmail || "").toLowerCase() === email.toLowerCase()) ||
              String(c.recipientName || "").toLowerCase() === fullName.toLowerCase())
        );
        if (exists) {
          skippedCount += 1;
          return;
        }
        const suffix = String((Math.abs(crypto.createHash("md5").update(`${eventId}:${email}:${t.id}:${idx}`).digest().readInt32BE(0)) % 90000) + 10000);
        const cert = {
          id: `cert-${Date.now()}-${idx}`,
          certificateCode: `CERT-DBU-2026-${suffix}`,
          title: certTitle,
          eventId: evt.id,
          eventName,
          eventDescription,
          eventDate,
          completionDate,
          recipientName: fullName,
          recipientEmail: email,
          recipientUniversityId: universityId,
          recipientDepartment: department,
          ticketId: t.id,
          organizerName,
          signatoryName,
          signatoryTitle,
          templateId,
          logoUrl,
          signatureUrl,
          includedFields,
          issueDate,
          issuer: `${organizerName} · Debre Birhan University`,
          verificationStatus: "verified",
          hoursCompleted,
        };
        store.certificates.unshift(cert);
        created.push(cert);
      });

      recordLog(`Generated ${created.length} certificates for "${eventName}" (${templateId})`, organizerName);
      sendJson(res, 201, {
        ok: true,
        generatedCount: created.length,
        skippedCount,
        eligibleCount: eligibleTickets.length,
        certificates: created,
        message: created.length
          ? `Generated ${created.length} personalized certificates for verified attendees.`
          : `All ${eligibleTickets.length} eligible participants already have certificates for this event.`,
      });
      return true;
    }

    const verifyCertMatch = /^\/api\/certificates\/verify\/([^/]+)$/.exec(pathname);
    if (method === "GET" && verifyCertMatch) {
      const code = decodeURIComponent(verifyCertMatch[1]).trim().toUpperCase();
      const cert = store.certificates.find(
        (c) => String(c.certificateCode || "").toUpperCase() === code
      );
      if (!cert) {
        sendJson(res, 404, { ok: false, valid: false, message: `Certificate code "${code}" not found.` });
        return true;
      }
      sendJson(res, 200, {
        ok: true,
        valid: cert.verificationStatus === "verified",
        certificate: cert,
      });
      return true;
    }

    if (method === "GET" && pathname === "/api/admin/applications") {
      sendJson(res, 200, store.applications);
      return true;
    }

    const appIdMatch = /^\/api\/admin\/applications\/([^/]+)$/.exec(pathname);
    if (method === "PATCH" && appIdMatch) {
      const id = decodeURIComponent(appIdMatch[1]);
      const body = await readJsonBody(req);
      const app = store.applications.find((a) => a.id === id);
      if (!app) {
        sendJson(res, 404, { ok: false, message: "Application not found." });
        return true;
      }
      const decision = body.status || "approved";
      app.status = decision;
      if (body.reason) app.decisionReason = String(body.reason);
      const verb = decision.toLowerCase() === "approved" ? "Approved" : "Declined";
      recordLog(`${verb} organizer application for ${app.organizationName}`, "Dr. Tesfaye Hailu");
      sendJson(res, 200, app);
      return true;
    }

    if (method === "GET" && pathname === "/api/admin/logs") {
      sendJson(res, 200, store.logs);
      return true;
    }

    sendJson(res, 404, { ok: false, message: `Unknown API route: ${pathname}` });
    return true;
  } catch (err) {
    const status = err.statusCode || 500;
    sendJson(res, status, { ok: false, message: err.message || "Internal Server Error" });
    return true;
  }
}

function resolveFrontendFile(urlPathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPathname);
  } catch {
    return null;
  }

  const serveRoot = fs.existsSync(FRONTEND_DIST_DIR) ? FRONTEND_DIST_DIR : FRONTEND_PUBLIC_DIR;
  const normalized = path.posix.normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, "");
  const relativePath = normalized === "/" ? "index.html" : normalized.replace(/^\/+/, "");
  const candidate = path.resolve(serveRoot, relativePath);

  if (candidate !== serveRoot && !candidate.startsWith(serveRoot + path.sep)) {
    return null;
  }

  if (fs.existsSync(candidate)) {
    const stat = fs.statSync(candidate);
    if (stat.isFile()) return candidate;
    if (stat.isDirectory()) {
      const indexFile = path.join(candidate, "index.html");
      if (fs.existsSync(indexFile) && fs.statSync(indexFile).isFile()) {
        return indexFile;
      }
    }
  }

  const ext = path.extname(relativePath).toLowerCase();
  if (!ext || ext === ".html") {
    const spaIndex = path.join(serveRoot, "index.html");
    if (fs.existsSync(spaIndex) && fs.statSync(spaIndex).isFile()) {
      return spaIndex;
    }
  }

  return null;
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (parsedUrl.pathname.startsWith("/api/")) {
    await handleApiRequest(req, res, parsedUrl);
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
    return;
  }

  const filePath = resolveFrontendFile(parsedUrl.pathname);

  if (!filePath) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const cacheControl =
    ext === ".html" || ext === ".css" || ext === ".js"
      ? "no-cache"
      : "public, max-age=3600";

  fs.stat(filePath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": stats.size,
      "Cache-Control": cacheControl,
    });

    if (req.method === "HEAD") {
      res.end();
      return;
    }

    const stream = fs.createReadStream(filePath);
    stream.on("error", () => {
      if (!res.headersSent) {
        res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      }
      res.end("Internal Server Error");
    });
    stream.pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`EventHub DBU server listening on http://${HOST}:${PORT}`);
});

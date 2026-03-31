const http = require("http");
const fs = require("fs");
const fsp = require("fs/promises");
const path = require("path");

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const ROOT = __dirname;
const LOGIN_LOG_PATH = path.join(ROOT, "login-log.json");

const allowedUsers = {
  "0718873531": "TECHER",
  "0704799051": "ZAKA",
  "0716053101": "YOUSS",
  "0606531430": "YOUSS2",
  "0634916276": "SONOFANARCH",
  "0705678855": "IMANE",
  "0625561123": "YASSIN",
  "071253247921": "AGRICOLE",
  "0702876825": "ABDRAHIM",
  "0780727479": "AITOMARE",
  "0708618615": "ADAM",
  "0703774065": "AYOUBE",
  "0654384669": "AWYAL",
  "0670369603": "REDA",
  "0651951157": "ABDSLAM",
  "0602853152": "AATARE",
  "0775602398": "LBHJA",
  "0713968552": "JADDOU",
  "0777265490": "JWD",
  "0617279518": "MOHAMED",
  "0643978490": "MUSTAPHA",
  "0629032766": "YASSINEEE",
  "0654816156": "ANASS",
  "0649852320": "BIDRO",
  "0655608515": "MOUAD"
};

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};

function normalizeNumber(value) {
  return String(value || "").replace(/\D/g, "");
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8"
  });
  res.end(JSON.stringify(payload));
}

async function readRequestBody(req) {
  const chunks = [];

  for await (const chunk of req) {
    chunks.push(chunk);
  }

  if (!chunks.length) {
    return {};
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function readLoginLog() {
  try {
    const raw = await fsp.readFile(LOGIN_LOG_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

async function appendLoginLog(entry) {
  const current = await readLoginLog();
  current.push(entry);
  await fsp.writeFile(LOGIN_LOG_PATH, JSON.stringify(current, null, 2), "utf8");
}

async function sendWhatsAppLoginName(name) {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const toNumber = process.env.WHATSAPP_TO || "212696640278";

  if (!accessToken || !phoneNumberId) {
    return {
      ok: false,
      skipped: true,
      reason: "missing_whatsapp_env"
    };
  }

  const response = await fetch(`https://graph.facebook.com/v22.0/${phoneNumberId}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: normalizeNumber(toNumber),
      type: "text",
      text: {
        preview_url: false,
        body: name
      }
    })
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(result.error && result.error.message ? result.error.message : "whatsapp_send_failed");
  }

  return {
    ok: true,
    result
  };
}

async function handleLogin(req, res) {
  try {
    const body = await readRequestBody(req);
    const number = normalizeNumber(body.number);
    const name = allowedUsers[number];

    if (!name) {
      sendJson(res, 401, {
        ok: false,
        message: "Numero non autorise."
      });
      return;
    }

    const loginEntry = {
      name,
      number,
      loggedAt: new Date().toISOString()
    };

    await appendLoginLog(loginEntry);

    let whatsapp = { ok: false, skipped: true };
    try {
      whatsapp = await sendWhatsAppLoginName(name);
    } catch (error) {
      whatsapp = {
        ok: false,
        skipped: false,
        reason: error.message
      };
    }

    sendJson(res, 200, {
      ok: true,
      user: {
        name,
        number
      },
      whatsapp
    });
  } catch (error) {
    sendJson(res, 500, {
      ok: false,
      message: "Erreur serveur."
    });
  }
}

async function handleLogs(_req, res) {
  try {
    const logs = await readLoginLog();
    sendJson(res, 200, {
      ok: true,
      count: logs.length,
      logs
    });
  } catch (error) {
    sendJson(res, 500, {
      ok: false,
      message: "Impossible de lire l'historique."
    });
  }
}

function serveFile(req, res) {
  const requestPath = req.url === "/" ? "/index.html" : req.url;
  const safePath = path.normalize(requestPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(ROOT, safePath);

  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === "ENOENT") {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }

      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Server error");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Cache-Control": "no-cache"
    });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/api/login") {
    await handleLogin(req, res);
    return;
  }

  if (req.method === "GET" && req.url === "/api/logins") {
    await handleLogs(req, res);
    return;
  }

  if (req.method === "GET") {
    serveFile(req, res);
    return;
  }

  res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Method not allowed");
});

server.listen(PORT, HOST, () => {
  console.log(`Server running on http://${HOST}:${PORT}`);
});

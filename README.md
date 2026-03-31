# 90 Day Planner

This project is now ready to run behind a small Node.js server.

## Features

- Restricted login by approved phone number
- Server-side login validation
- Login history saved in `login-log.json`
- WhatsApp notification hook that sends only the user name
- 90 day planner export to a Word-compatible `.doc` file

## Run locally

1. Copy `.env.example` values into your hosting platform environment settings.
2. Start the server:

```bash
npm start
```

3. Open `http://localhost:3000`

## Environment variables

- `PORT`: server port
- `HOST`: bind host
- `WHATSAPP_TO`: your admin WhatsApp number, default is `212696640278`
- `WHATSAPP_PHONE_NUMBER_ID`: Meta WhatsApp Business phone number id
- `WHATSAPP_ACCESS_TOKEN`: Meta WhatsApp Business permanent access token

## WhatsApp note

Automatic WhatsApp sending works only after you configure your Meta WhatsApp Business credentials on the server.

The server sends a plain text message with only the user name after a successful login.

## API endpoints

- `POST /api/login`
- `GET /api/logins`

## Deploy online

You can deploy this on services like Render, Railway, a VPS, or any Node.js hosting provider.

Basic deployment steps:

1. Upload the project files to your server
2. Set the environment variables
3. Run `npm start`
4. Keep the process alive with a process manager like PM2 if needed

## Important

The current login list is stored in `server.js`. That is much better than exposing it in browser JavaScript, but for a larger production app the next upgrade should be a real database.

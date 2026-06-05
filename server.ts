import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route: Send LINE Notify
  // This proxy bypasses CORS so that client-side can trigger LINE messages flawlessly.
  app.post("/api/line-notify", async (req: express.Request, res: express.Response) => {
    try {
      const { message, token } = req.body;

      if (!message) {
        res.status(400).json({ error: "Message is required" });
        return;
      }

      // If user provided a token in request, use it. Otherwise fall back to environment variable.
      const lineToken = token || process.env.LINE_NOTIFY_TOKEN;

      if (!lineToken) {
        res.status(400).json({ 
          error: "LINE Notify Token is not configured. Please enter a token in the UI or set LINE_NOTIFY_TOKEN in .env file." 
        });
        return;
      }

      // Convert body to x-www-form-urlencoded
      const params = new URLSearchParams();
      params.append("message", message);

      const response = await fetch("https://notify-api.line.me/api/notify", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Bearer ${lineToken}`,
        },
        body: params.toString(),
      });

      if (response.ok) {
        const data = await response.json();
        res.json({ success: true, response: data });
      } else {
        const errorText = await response.text();
        res.status(response.status).json({ error: errorText });
      }
    } catch (err: any) {
      console.error("Error proxying to LINE Notify:", err);
      res.status(500).json({ error: err.message || "Internal Server Error" });
    }
  });

  // Serve static files / Vite middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

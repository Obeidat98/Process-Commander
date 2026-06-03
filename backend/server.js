const express = require('express');
const cors = require('cors');
const path = require('path');
const processManager = require('./processManager');

const app = express();
const PORT = process.env.PORT || 3001;

// Middlewares
app.use(cors());
app.use(express.json());

// API: Get listening ports
app.get('/api/ports', async (req, res) => {
  try {
    const ports = await processManager.getPortsAndProcesses();
    res.json({ success: true, count: ports.length, data: ports });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// API: Get all processes
app.get('/api/processes', async (req, res) => {
  try {
    const processes = await processManager.getAllProcesses();
    res.json({ success: true, count: processes.length, data: processes });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// API: Kill process
app.post('/api/processes/:pid/kill', async (req, res) => {
  const pid = parseInt(req.params.pid, 10);
  const force = req.body.force !== false; // defaults to true
  
  if (isNaN(pid)) {
    return res.status(400).json({ success: false, error: 'Invalid PID parameter' });
  }

  try {
    const result = await processManager.killProcess(pid, force);
    res.json({ success: true, message: result.message });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Serve frontend static assets (for production)
const frontendBuildPath = path.join(__dirname, '../frontend/dist');
app.use(express.static(frontendBuildPath));

// Fallback for Single Page App (SPA) router
app.get('*', (req, res) => {
  // If request is for API that doesn't exist, return 404
  if (req.originalUrl.startsWith('/api')) {
    return res.status(404).json({ success: false, error: 'API endpoint not found' });
  }
  
  // Serve the React index.html
  res.sendFile(path.join(frontendBuildPath, 'index.html'), (err) => {
    if (err) {
      // If react build doesn't exist yet, return a helper message
      res.status(200).send(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Process & Port Manager</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background: #0f172a; color: #f8fafc; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
            .card { background: #1e293b; padding: 2.5rem; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.3); max-width: 500px; border: 1px solid #334155; }
            h1 { font-size: 1.5rem; margin-top: 0; color: #38bdf8; }
            p { color: #94a3b8; line-height: 1.6; }
            code { background: #0f172a; padding: 0.2rem 0.4rem; border-radius: 4px; color: #f43f5e; font-family: monospace; }
          </style>
        </head>
        <body>
          <div class="card">
            <h1>Backend Server Running</h1>
            <p>The backend process management server is successfully running on port <b>${PORT}</b>.</p>
            <p>To view the full dashboard UI, please compile the frontend using <code>npm run build</code> or run in development mode using <code>npm run dev</code>.</p>
          </div>
        </body>
        </html>
      `);
    }
  });
});

app.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(`🚀 Process Manager Backend listening on port ${PORT}`);
  console.log(`🔗 Access Dashboard: http://localhost:${PORT}`);
  console.log(`===============================================`);
});

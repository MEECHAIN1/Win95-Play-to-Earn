import express from 'express';
import cors from 'cors';
import { OpenAI } from 'openai';
import dotenv from 'dotenv';
import path from 'path';
import http from 'http';
import { WebSocketServer } from 'ws';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const app = express();
const PORT = 3000;

// ── OpenAI Configuration ──────────────────────────────────
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || '',
  baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
});

// ── RPC Configuration ─────────────────────────────────────
const RPC_CONFIG = {
  drpcUrl: process.env.DRPC_RPC_URL || 'https://rpc.meechain.live',
  fallbackUrl: process.env.VITE_RPC_URL || 'https://rpc.meechain.live',
  chainId: parseInt(process.env.CHAIN_ID || '13390'),
};

// ── Contract Addresses ───────────────────────────────────────────
const CONTRACTS = {
  token: process.env.VITE_TOKEN_CONTRACT_ADDRESS || '0xDc64a140Aa3E981100a9becA4E685f962f0cF6C9',
  nft: process.env.VITE_NFT_CONTRACT_ADDRESS || '0x5FC8d32690cc91D4c39d9d3abcBD16989F875707',
  staking: process.env.VITE_STAKING_CONTRACT_ADDRESS || '0xa513E6E4b8f2a923D98304ec87F64353C4D5C853',
  dao: process.env.VITE_GOVERNANCE_DAO_ADDRESS || '0x0165878A594ca255338adfa4d48449f69242Eb8F',
};

app.use(cors());
app.use(express.json());

// ── API: Analytics Overview ─────────────────────────────────────
app.get('/api/analytics/overview', (req, res) => {
  res.json({
    tvl: { value: 44900000, change: '+2.4%' },
    volume24h: { value: 1200000, change: '+5.1%' },
    activeUsers24h: { value: 842, change: '+5.3%' },
    totalTransactions: { value: 485231, change: '+8.1%' },
    totalHolders: { value: 25614, change: '+2.4%' },
    timestamp: Date.now(),
  });
});

// ── API: Token Price ─────────────────────────────────────────────
app.get('/api/token/price', (req, res) => {
  res.json({
    symbol: 'MEE',
    price: 0.0842,
    change24h: 12.5,
    updatedAt: Date.now(),
  });
});

// ── API: DAO Stats ──────────────────────────────────────────────
app.get('/api/dao/stats', (req, res) => {
  res.json({
    totalProposals: 4,
    activeProposals: 1,
    participationRate: '34.2%',
    live: true,
  });
});

// ── API: Staking Pools ──────────────────────────────────────────
app.get('/api/staking/pools', (req, res) => {
  res.json({
    pools: [
      { id: 'standard', name: 'MEE Standard Pool', apy: 85, lockDays: 30 },
      { id: 'premium', name: 'MEE Premium Pool', apy: 148, lockDays: 90 },
      { id: 'ritual', name: 'Ritual Chain Pool', apy: 248, lockDays: 180 },
    ],
    totalTVL: 44900000,
  });
});

// ── API: Health Check ─────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'MeeChain App Server',
    chainId: RPC_CONFIG.chainId,
    uptime: Math.floor(process.uptime()),
    ts: new Date().toISOString(),
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);

  // ── WebSocket Server ───────────────────────────────────────────
  const wss = new WebSocketServer({ server, path: '/ws' });
  wss.on('connection', (ws) => {
    console.log('WS client connected');
    ws.send(JSON.stringify({ type: 'connected', ts: Date.now() }));
    
    const interval = setInterval(() => {
      if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify({
          type: 'price_update',
          price: (0.0842 + (Math.random() - 0.5) * 0.001).toFixed(4),
          ts: Date.now()
        }));
      }
    }, 5000);

    ws.on('close', () => clearInterval(interval));
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

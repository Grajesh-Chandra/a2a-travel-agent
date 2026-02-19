/**
 * A2A Protocol Demo Server
 * Express backend for Agent-to-Agent communication demo
 */

import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

import logger, { initializeLogging, logA2AInit, logAgentRegistration, logApiRequest, logAgentTask, logAgentResult, logError } from './logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize logging (clears old logs for fresh session)
initializeLogging();

// Log A2A protocol initialization
logA2AInit({
  name: 'A2A Travel Demo Server',
  version: '1.0.0',
  capabilities: ['agent_cards', 'task_tracking', 'agent_routing'],
});

// Configuration
const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || 'localhost';
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen3:8b';
const A2A_PROTOCOL_VERSION = '1.0';

// Initialize Express app
const app = express();
const server = createServer(app);

// Middleware
app.use(cors());
app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`, {
    ip: req.ip,
    userAgent: req.get('user-agent')?.substring(0, 50),
  });
  next();
});

// ════════════════════════════════════════════════════════════════════════════════
// AGENT DEFINITIONS (A2A Protocol)
// ════════════════════════════════════════════════════════════════════════════════

const AGENTS = {
  atlas: {
    id: 'atlas',
    name: 'Atlas',
    role: 'orchestrator',
    description: 'Master travel orchestrator that decomposes requests and coordinates specialist agents',
    version: '2.0.0',
    emoji: '🧠',
    color: '#c9a84c',
    skills: ['task_decomposition', 'agent_routing', 'response_synthesis'],
    maxConcurrentTasks: 10,
  },
  skyler: {
    id: 'skyler',
    name: 'Skyler',
    role: 'specialist',
    description: 'Expert in airline routes, flight pricing, and timing optimization',
    version: '2.1.0',
    emoji: '✈️',
    color: '#38bdf8',
    skills: ['search_flights', 'compare_fares', 'find_stopover_routes'],
    maxConcurrentTasks: 5,
  },
  haven: {
    id: 'haven',
    name: 'Haven',
    role: 'specialist',
    description: 'Accommodation expert for hotels, resorts, and unique stays worldwide',
    version: '1.8.0',
    emoji: '🏨',
    color: '#34d399',
    skills: ['search_hotels', 'check_availability', 'compare_properties'],
    maxConcurrentTasks: 5,
  },
  luma: {
    id: 'luma',
    name: 'Luma',
    role: 'specialist',
    description: 'Local experiences curator for tours, activities, and dining',
    version: '2.2.0',
    emoji: '🗺️',
    color: '#a78bfa',
    skills: ['search_activities', 'recommend_restaurants', 'cultural_tips'],
    maxConcurrentTasks: 5,
  },
  vera: {
    id: 'vera',
    name: 'Vera',
    role: 'specialist',
    description: 'Travel compliance expert for visas, regulations, and advisories',
    version: '1.5.0',
    emoji: '🛡️',
    color: '#fb923c',
    skills: ['get_visa_requirements', 'travel_advisory', 'health_requirements'],
    maxConcurrentTasks: 3,
  },
  finn: {
    id: 'finn',
    name: 'Finn',
    role: 'specialist',
    description: 'Budget optimization expert for cost analysis and currency exchange',
    version: '1.9.0',
    emoji: '💰',
    color: '#f472b6',
    skills: ['currency_exchange', 'budget_optimization', 'cost_comparison'],
    maxConcurrentTasks: 3,
  },
};

// ════════════════════════════════════════════════════════════════════════════════
// A2A PROTOCOL UTILITIES
// ════════════════════════════════════════════════════════════════════════════════

/**
 * Create an Agent Card per A2A spec Section 4.4.1
 */
function createAgentCard(agent) {
  return {
    name: `${agent.name} - ${agent.role.charAt(0).toUpperCase() + agent.role.slice(1)} Agent`,
    description: agent.description,
    version: agent.version,
    url: `http://localhost:${PORT}/agents/${agent.id}`,
    supportedInterfaces: [
      {
        url: `http://localhost:${PORT}/agents/${agent.id}/a2a/v1`,
        protocolBinding: 'JSONRPC',
        protocolVersion: A2A_PROTOCOL_VERSION,
      },
    ],
    capabilities: {
      streaming: true,
      pushNotifications: false,
      stateTransitionHistory: true,
      extendedAgentCard: false,
    },
    skills: agent.skills.map(skill => ({
      id: skill,
      name: skill.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
      description: `${agent.name} capability: ${skill}`,
      tags: [agent.role, 'travel'],
      inputModes: ['text/plain', 'application/json'],
      outputModes: ['text/plain', 'application/json'],
    })),
    defaultInputModes: ['text/plain', 'application/json'],
    defaultOutputModes: ['text/plain', 'application/json'],
    metadata: {
      agentId: agent.id,
      emoji: agent.emoji,
      color: agent.color,
      maxConcurrentTasks: agent.maxConcurrentTasks,
    },
  };
}

/**
 * Check Ollama health
 */
async function checkOllamaHealth() {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`);
    if (!response.ok) throw new Error('Ollama not responding');
    const data = await response.json();
    const hasModel = data.models?.some(m => m.name.includes(OLLAMA_MODEL.split(':')[0]));
    return {
      healthy: true,
      url: OLLAMA_URL,
      model: OLLAMA_MODEL,
      modelAvailable: hasModel,
      models: data.models?.map(m => m.name) || [],
    };
  } catch (error) {
    return {
      healthy: false,
      error: error.message,
      url: OLLAMA_URL,
      model: OLLAMA_MODEL,
    };
  }
}

// ════════════════════════════════════════════════════════════════════════════════
// API ENDPOINTS
// ════════════════════════════════════════════════════════════════════════════════

/**
 * Health check endpoint
 */
app.get('/api/health', async (req, res) => {
  const ollamaHealth = await checkOllamaHealth();
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    server: {
      name: 'a2a-demo-server',
      version: '1.0.0',
      protocol: `A2A v${A2A_PROTOCOL_VERSION}`,
    },
    ollama: ollamaHealth,
    agents: Object.keys(AGENTS).length,
  });
});

// ════════════════════════════════════════════════════════════════════════════════
// A2A PROTOCOL - Agent Card Endpoints (per spec Section 4.4.1)
// ════════════════════════════════════════════════════════════════════════════════

/**
 * Get all agent cards (discovery endpoint)
 */
app.get('/.well-known/agent-cards.json', (req, res) => {
  const cards = Object.values(AGENTS).map(agent => createAgentCard(agent));
  res.json({
    agents: cards,
    protocolVersion: A2A_PROTOCOL_VERSION,
    timestamp: new Date().toISOString(),
  });
});

/**
 * Get specific agent card by ID
 */
app.get('/agents/:agentId/.well-known/agent-card.json', (req, res) => {
  const { agentId } = req.params;
  const agent = AGENTS[agentId];

  if (!agent) {
    return res.status(404).json({ error: `Agent '${agentId}' not found` });
  }

  res.json(createAgentCard(agent));
});

/**
 * Default agent card (Atlas - the orchestrator)
 */
app.get('/.well-known/agent-card.json', (req, res) => {
  res.json(createAgentCard(AGENTS.atlas));
});

// ════════════════════════════════════════════════════════════════════════════════
// A2A PROTOCOL - Agent Communication Endpoint
// ════════════════════════════════════════════════════════════════════════════════

/**
 * A2A Agent Chat endpoint - For Agent-to-Agent protocol demo
 * Uses Ollama to simulate individual agent responses
 */
app.post('/api/a2a/chat', async (req, res) => {
  const { agentId, systemPrompt, userMessage } = req.body;
  const startTime = Date.now();

  if (!systemPrompt || !userMessage) {
    return res.status(400).json({ error: 'systemPrompt and userMessage are required' });
  }

  // Log incoming A2A task
  logAgentTask(agentId || 'unknown', 'Processing request', {
    messagePreview: userMessage.substring(0, 100),
  });

  try {
    // Log API request to Ollama
    logApiRequest({
      model: OLLAMA_MODEL,
      agentId: agentId || 'unknown',
      messages: 2,
    });

    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage }
        ],
        stream: false,
        options: {
          temperature: 0.7,
          num_predict: 1024,
        }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Ollama API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();

    // Extract the response content
    const content = data.message?.content || '';

    // Remove thinking tags if qwen3 model uses them
    const cleanContent = content
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .trim();

    const durationMs = Date.now() - startTime;

    // Log agent result
    logAgentResult(agentId || 'unknown', {
      tokens: data.eval_count || Math.ceil(cleanContent.length / 4),
      contentLength: cleanContent.length,
    }, durationMs);

    res.json({
      success: true,
      content: cleanContent,
      response: cleanContent,
      tokens: data.eval_count || Math.ceil(cleanContent.length / 4),
      agentId: agentId || 'unknown',
    });
  } catch (error) {
    logError(error, { agentId });
    logger.error('A2A chat error', { error: error.message, agentId });
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '..', 'dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'));
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
server.listen(PORT, HOST, () => {
  logger.info(`🚀 A2A Protocol Demo Server running at http://${HOST}:${PORT}`);
  logger.info(`🤖 Using Ollama model: ${OLLAMA_MODEL}`);
  logger.info(`📋 ${Object.keys(AGENTS).length} agents available`);
  logger.info(`🌐 Agent Cards: http://${HOST}:${PORT}/.well-known/agent-cards.json`);

  // Log agent registration to A2A log
  logAgentRegistration(Object.values(AGENTS));

  // Check Ollama health on startup
  checkOllamaHealth().then(health => {
    if (health.healthy) {
      logger.info(`✅ Ollama connected at ${health.url}`);
      if (!health.modelAvailable) {
        logger.warn(`⚠️  Model ${OLLAMA_MODEL} not found. Run: ollama pull ${OLLAMA_MODEL}`);
      }
    } else {
      logger.error(`❌ Ollama not available: ${health.error}`);
      logger.error(`   Make sure Ollama is running: ollama serve`);
    }
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

export default app;

/**
 * A2A Protocol Demo - Agent-to-Agent Communication Visualization
 *
 * A professional demo showcasing how multiple specialized AI agents
 * communicate using the official A2A protocol (v1.0) to fulfill complex travel requests.
 *
 * Follows the A2A Protocol Specification: https://a2a-protocol.org/specification/
 * - Agent Discovery via Agent Cards at /.well-known/agent-card.json
 * - JSON-RPC 2.0 over HTTP(S) protocol binding
 * - Task lifecycle with proper TaskState enum
 * - Message/Artifact structure per spec
 *
 * Uses Ollama (qwen3:8b) for local LLM inference.
 */

import React, { useState, useEffect, useRef, useCallback, useReducer } from 'react';

// ════════════════════════════════════════════════════════════════════════════════
// A2A PROTOCOL CONSTANTS (per official spec v1.0)
// ════════════════════════════════════════════════════════════════════════════════

const A2A_PROTOCOL_VERSION = '1.0';
const OLLAMA_MODEL = 'qwen3:8b';
const API_BASE = '/api/a2a/chat';
const AGENT_CARD_BASE = '/agents'; // Base URL for agent card discovery

// TaskState enum per A2A spec Section 4.1.3
const TASK_STATE = {
  SUBMITTED: 'TASK_STATE_SUBMITTED',
  WORKING: 'TASK_STATE_WORKING',
  INPUT_REQUIRED: 'TASK_STATE_INPUT_REQUIRED',
  COMPLETED: 'TASK_STATE_COMPLETED',
  FAILED: 'TASK_STATE_FAILED',
  CANCELED: 'TASK_STATE_CANCELED',
  REJECTED: 'TASK_STATE_REJECTED',
};

// Role enum per A2A spec Section 4.1.5
const ROLE = {
  USER: 'ROLE_USER',
  AGENT: 'ROLE_AGENT',
};

// A2A JSON-RPC Methods per spec Section 9.4
const A2A_METHODS = {
  SEND_MESSAGE: 'SendMessage',
  SEND_STREAMING_MESSAGE: 'SendStreamingMessage',
  GET_TASK: 'GetTask',
  LIST_TASKS: 'ListTasks',
  CANCEL_TASK: 'CancelTask',
  SUBSCRIBE_TO_TASK: 'SubscribeToTask',
  GET_EXTENDED_AGENT_CARD: 'GetExtendedAgentCard',
};

// Agent Definitions
const AGENTS = {
  atlas: {
    id: 'atlas',
    name: 'Atlas',
    role: 'orchestrator',
    emoji: '🧠',
    color: '#c9a84c',
    description: 'Master planner and orchestrator. Decomposes complex requests and synthesizes results.',
    skills: ['task_decomposition', 'agent_routing', 'response_synthesis'],
    version: '2.0.0',
    maxConcurrentTasks: 1,
  },
  skyler: {
    id: 'skyler',
    name: 'Skyler',
    role: 'specialist',
    emoji: '✈️',
    color: '#38bdf8',
    description: 'Flight search specialist. Expert in routes, pricing, and airline options.',
    skills: ['search_flights', 'compare_fares', 'find_stopover_routes'],
    version: '2.1.0',
    maxConcurrentTasks: 3,
  },
  haven: {
    id: 'haven',
    name: 'Haven',
    role: 'specialist',
    emoji: '🏨',
    color: '#34d399',
    description: 'Accommodation expert. Knows hotels, resorts, and unique stays worldwide.',
    skills: ['search_hotels', 'check_availability', 'compare_properties'],
    version: '1.8.0',
    maxConcurrentTasks: 3,
  },
  luma: {
    id: 'luma',
    name: 'Luma',
    role: 'specialist',
    emoji: '🗺️',
    color: '#a78bfa',
    description: 'Local experiences curator. Finds tours, activities, and hidden gems.',
    skills: ['search_activities', 'recommend_restaurants', 'cultural_tips'],
    version: '2.2.0',
    maxConcurrentTasks: 3,
  },
  vera: {
    id: 'vera',
    name: 'Vera',
    role: 'specialist',
    emoji: '🛡️',
    color: '#fb923c',
    description: 'Travel compliance specialist. Handles visas, advisories, and requirements.',
    skills: ['get_visa_requirements', 'travel_advisory', 'health_requirements'],
    version: '1.5.0',
    maxConcurrentTasks: 2,
  },
  finn: {
    id: 'finn',
    name: 'Finn',
    role: 'specialist',
    emoji: '💰',
    color: '#f472b6',
    description: 'Budget optimization expert. Manages costs and currency exchange.',
    skills: ['currency_exchange', 'budget_optimization', 'cost_comparison'],
    version: '1.9.0',
    maxConcurrentTasks: 3,
  },
};

// Quick prompts for demo
const QUICK_PROMPTS = [
  'Plan complete 7-day Japan trip for 2 from London',
  'Compare Maldives vs Bali for honeymoon',
  'Weekend trip to Paris, budget $800 total',
  'Business trip to Singapore, need visa + hotels',
  'Family trip to Disney Orlando, 4 people',
];

// Follow-up suggestions to appear after chat responses
// These help users continue testing A2A interactions
const FOLLOW_UP_SUGGESTIONS = [
  { icon: '✈️', text: 'Find cheaper flight options', agentHint: 'Skyler' },
  { icon: '🏨', text: 'Show more hotel alternatives', agentHint: 'Haven' },
  { icon: '🗺️', text: 'What activities are nearby?', agentHint: 'Luma' },
  { icon: '💰', text: 'Optimize my budget', agentHint: 'Finn' },
  { icon: '🛡️', text: 'Check visa requirements', agentHint: 'Vera' },
  { icon: '📅', text: 'Extend trip by 2 more days', agentHint: 'Atlas' },
  { icon: '🔄', text: 'Compare with another destination', agentHint: 'Atlas' },
  { icon: '🍽️', text: 'Recommend local restaurants', agentHint: 'Luma' },
];

// Demo guide steps
const DEMO_STEPS = [
  { icon: '👤', label: 'Request', key: 'user_request', description: 'User sends a travel request to Atlas, the orchestrator agent' },
  { icon: '🧠', label: 'Decompose', key: 'decompose', description: 'Atlas analyzes the request and breaks it into specialized sub-tasks' },
  { icon: '📨', label: 'Dispatch', key: 'dispatch', description: 'Tasks are dispatched to relevant specialist agents (Skyler, Haven, etc.)' },
  { icon: '⚙️', label: 'Process', key: 'process', description: 'Each agent processes its task using its own expertise and context' },
  { icon: '📬', label: 'Results', key: 'results', description: 'Agents return structured results via A2A protocol messages' },
  { icon: '🔀', label: 'Synthesize', key: 'synthesize', description: 'Atlas combines all agent responses into a coherent answer' },
  { icon: '💬', label: 'Deliver', key: 'deliver', description: 'Final comprehensive response is delivered to the user' },
];

// ════════════════════════════════════════════════════════════════════════════════
// A2A PROTOCOL UTILITY FUNCTIONS (per official spec)
// ════════════════════════════════════════════════════════════════════════════════

const generateId = () => crypto.randomUUID();
const timestamp = () => new Date().toISOString();

/**
 * Create an Agent Card per A2A spec Section 4.4.1
 * Agent Cards are published at /.well-known/agent-card.json
 */
const createAgentCard = (agent) => ({
  name: `${agent.name} - ${agent.role.charAt(0).toUpperCase() + agent.role.slice(1)} Agent`,
  description: agent.description,
  version: agent.version,
  // supportedInterfaces per spec Section 4.4.6
  supportedInterfaces: [
    {
      url: `https://agents.example.com/${agent.id}/a2a/v1`,
      protocolBinding: 'JSONRPC',
      protocolVersion: A2A_PROTOCOL_VERSION,
    },
  ],
  // capabilities per spec Section 4.4.3
  capabilities: {
    streaming: true,
    pushNotifications: false,
    stateTransitionHistory: true,
    extendedAgentCard: false,
  },
  // skills per spec Section 4.4.5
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
  // Metadata extension
  metadata: {
    agentId: agent.id,
    emoji: agent.emoji,
    color: agent.color,
    maxConcurrentTasks: agent.maxConcurrentTasks,
  },
});

/**
 * Create a Message per A2A spec Section 4.1.4
 * Messages have role (ROLE_USER/ROLE_AGENT) and parts array
 * @param {string} role - ROLE.USER or ROLE.AGENT
 * @param {string|Array} contentOrParts - Text string or array of parts
 */
const createMessage = (role, contentOrParts, messageId = null) => ({
  messageId: messageId || generateId(),
  role: role,
  parts: Array.isArray(contentOrParts)
    ? contentOrParts
    : [{ type: 'text', text: contentOrParts }],
  timestamp: timestamp(),
});

/**
 * Create a Task per A2A spec Section 4.1.1
 * Tasks track processing state with TaskStatus
 */
const createTask = (contextId = null) => ({
  id: generateId(),
  contextId: contextId || generateId(),
  status: {
    state: TASK_STATE.SUBMITTED,
    timestamp: timestamp(),
  },
  history: [],
  artifacts: [],
});

/**
 * Create a TaskStatusUpdateEvent per A2A spec Section 4.2.1
 * Used for streaming updates
 * @param {string} taskId - The task ID
 * @param {string} state - TaskState value
 * @param {object|string|null} messageOrParts - Message object with role/parts, or text string
 */
const createTaskStatusUpdate = (taskId, state, messageOrParts = null) => {
  let message = null;
  if (messageOrParts) {
    if (typeof messageOrParts === 'string') {
      message = createMessage(ROLE.AGENT, messageOrParts);
    } else if (messageOrParts.role && messageOrParts.parts) {
      // Already a message object
      message = { ...messageOrParts, messageId: messageOrParts.messageId || generateId(), timestamp: timestamp() };
    } else if (messageOrParts.parts) {
      // Has parts but missing role, default to AGENT
      message = createMessage(messageOrParts.role || ROLE.AGENT, messageOrParts.parts);
    }
  }
  return {
    taskId,
    status: {
      state,
      timestamp: timestamp(),
      ...(message && { message }),
    },
  };
};

/**
 * Create a TaskArtifactUpdateEvent per A2A spec Section 4.2.2
 * Used for delivering results
 * @param {string} taskId - The task ID
 * @param {object|string} artifactOrName - Artifact object or artifact name string
 * @param {*} content - Content (if artifactOrName is a string)
 */
const createArtifactUpdate = (taskId, artifactOrName, content = null) => {
  // Handle both (taskId, artifactObject) and (taskId, name, content) signatures
  if (typeof artifactOrName === 'object') {
    return {
      taskId,
      artifact: {
        artifactId: artifactOrName.artifactId || generateId(),
        name: artifactOrName.name,
        parts: artifactOrName.parts || [],
        ...(artifactOrName.metadata && { metadata: artifactOrName.metadata }),
      },
    };
  }
  // Simple name + content signature
  return {
    taskId,
    artifact: {
      artifactId: generateId(),
      name: artifactOrName,
      parts: [{ type: 'text', text: typeof content === 'string' ? content : JSON.stringify(content, null, 2) }],
    },
  };
};

/**
 * Create a JSON-RPC 2.0 Request per A2A spec Section 9.3
 */
const createJsonRpcRequest = (method, params, id = null) => ({
  jsonrpc: '2.0',
  id: id || generateId(),
  method,
  params,
});

/**
 * Create a SendMessageRequest per A2A spec Section 3.2.1
 * @param {string|Array} contentOrParts - Text or parts array
 * @param {string} taskId - Task ID (optional)
 * @param {object} config - Configuration options
 */
const createSendMessageRequest = (contentOrParts, taskId = null, config = {}) => {
  const requestId = generateId();
  const message = createMessage(ROLE.USER, contentOrParts);
  return {
    id: requestId,
    message: {
      ...message,
      ...(taskId && { taskId }),
    },
    configuration: {
      acceptedOutputModes: config.outputModes || ['text/plain', 'application/json'],
      blocking: config.blocking || false,
    },
  };
};

// JSON syntax highlighter
const JsonHighlight = ({ data, collapsed = false }) => {
  const [isCollapsed, setIsCollapsed] = useState(collapsed);
  const jsonStr = JSON.stringify(data, null, 2);

  const highlight = (str) => {
    return str
      .replace(/"([^"]+)":/g, '<span class="json-key">"$1"</span>:')
      .replace(/: "([^"]*)"([,\n])/g, ': <span class="json-string">"$1"</span>$2')
      .replace(/: (\d+\.?\d*)([,\n])/g, ': <span class="json-number">$1</span>$2')
      .replace(/: (true|false)([,\n])/g, ': <span class="json-boolean">$1</span>$2')
      .replace(/: (null)([,\n])/g, ': <span class="json-null">$1</span>$2');
  };

  if (isCollapsed) {
    return (
      <button
        onClick={() => setIsCollapsed(false)}
        className="text-xs text-gray-500 hover:text-gray-300 font-mono"
      >
        {'{...}'} Click to expand
      </button>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={() => setIsCollapsed(true)}
        className="absolute top-0 right-0 text-xs text-gray-500 hover:text-gray-300"
      >
        Collapse
      </button>
      <pre
        className="text-xs font-mono overflow-x-auto whitespace-pre-wrap"
        dangerouslySetInnerHTML={{ __html: highlight(jsonStr) }}
      />
    </div>
  );
};

// ════════════════════════════════════════════════════════════════════════════════
// MOCK DATA GENERATORS
// ════════════════════════════════════════════════════════════════════════════════

const generateFlightData = (from, to) => {
  const airlines = ['Emirates', 'Qatar Airways', 'Singapore Airlines', 'British Airways', 'Lufthansa'];
  const flights = [];
  for (let i = 0; i < 3; i++) {
    flights.push({
      airline: airlines[Math.floor(Math.random() * airlines.length)],
      flight_number: `${['EK', 'QR', 'SQ', 'BA', 'LH'][i]}-${100 + Math.floor(Math.random() * 900)}`,
      departure: `${String(6 + i * 4).padStart(2, '0')}:${Math.random() > 0.5 ? '00' : '30'}`,
      arrival: `${String(12 + i * 3).padStart(2, '0')}:${Math.random() > 0.5 ? '15' : '45'}`,
      duration: `${8 + Math.floor(Math.random() * 6)}h ${Math.floor(Math.random() * 60)}m`,
      price: 400 + Math.floor(Math.random() * 800),
      stops: i === 0 ? 0 : Math.floor(Math.random() * 2),
      class: 'Economy',
    });
  }
  return { from, to, flights, currency: 'USD' };
};

const generateHotelData = (city) => {
  const hotels = [
    { name: 'Grand Hyatt', stars: 5, pricePerNight: 280 },
    { name: 'Marriott Downtown', stars: 4, pricePerNight: 195 },
    { name: 'Holiday Inn Express', stars: 3, pricePerNight: 120 },
    { name: 'The Ritz-Carlton', stars: 5, pricePerNight: 450 },
    { name: 'Hilton Garden Inn', stars: 4, pricePerNight: 165 },
  ];
  return hotels.slice(0, 3).map(h => ({
    ...h,
    location: city,
    rating: (4 + Math.random()).toFixed(1),
    reviews: Math.floor(500 + Math.random() * 2000),
    amenities: ['WiFi', 'Pool', 'Gym', 'Restaurant', 'Spa'].slice(0, 3 + Math.floor(Math.random() * 3)),
  }));
};

const generateActivityData = (city) => {
  const activities = [
    { name: 'City Walking Tour', duration: '3 hours', price: 45 },
    { name: 'Food Tasting Experience', duration: '4 hours', price: 85 },
    { name: 'Museum & Gallery Pass', duration: 'Full day', price: 60 },
    { name: 'Sunset Cruise', duration: '2 hours', price: 75 },
    { name: 'Local Market Tour', duration: '3 hours', price: 35 },
  ];
  return activities.slice(0, 4).map(a => ({
    ...a,
    location: city,
    rating: (4.2 + Math.random() * 0.7).toFixed(1),
    availability: 'Daily',
  }));
};

const generateVisaData = (destination, nationality) => ({
  destination,
  nationality,
  visa_required: Math.random() > 0.3,
  visa_type: Math.random() > 0.5 ? 'eVisa' : 'Visa on Arrival',
  processing_time: `${Math.floor(3 + Math.random() * 7)} business days`,
  validity: '90 days',
  cost: Math.floor(30 + Math.random() * 100),
  documents_required: ['Passport (6+ months validity)', 'Return ticket', 'Hotel booking', 'Travel insurance'],
  health_requirements: Math.random() > 0.5 ? ['COVID-19 vaccination recommended'] : [],
  travel_advisory: 'Level 1 - Exercise Normal Precautions',
});

const generateBudgetData = (totalBudget) => ({
  total_budget: totalBudget,
  currency: 'USD',
  breakdown: {
    flights: Math.floor(totalBudget * 0.35),
    accommodation: Math.floor(totalBudget * 0.30),
    activities: Math.floor(totalBudget * 0.15),
    food: Math.floor(totalBudget * 0.12),
    transport: Math.floor(totalBudget * 0.05),
    misc: Math.floor(totalBudget * 0.03),
  },
  savings_tips: [
    'Book flights 6 weeks in advance',
    'Consider mid-week departures for lower fares',
    'Look for hotel + activity bundles',
  ],
  exchange_rate: { EUR: 0.92, GBP: 0.79, JPY: 149.5 },
});

// ════════════════════════════════════════════════════════════════════════════════
// SYSTEM PROMPTS FOR AGENTS
// ════════════════════════════════════════════════════════════════════════════════

const getAtlasDecomposePrompt = () => `You are Atlas, an AI orchestrator agent for a travel planning system.

Your job is to analyze the user's travel request and decompose it into sub-tasks for specialist agents.

Available specialist agents:
- skyler: Flight search specialist (search_flights, compare_fares, find_stopover_routes)
- haven: Hotel and accommodation specialist (search_hotels, check_availability, compare_properties)
- luma: Local experiences expert (search_activities, recommend_restaurants, cultural_tips)
- vera: Travel compliance specialist (get_visa_requirements, travel_advisory, health_requirements)
- finn: Budget optimization expert (currency_exchange, budget_optimization, cost_comparison)

Analyze the request and output ONLY a JSON object with this structure:
{
  "understanding": "Brief summary of what the user wants",
  "tasks": [
    {
      "agent_id": "skyler",
      "task_title": "Search flights from X to Y",
      "task_description": "Detailed instructions for the agent",
      "priority": "HIGH" | "MEDIUM" | "LOW",
      "context": { "any": "relevant context" }
    }
  ],
  "execution_order": "parallel" | "sequential",
  "notes": "Any orchestration notes"
}

Be thorough - invoke all relevant agents for a complete travel plan. Output ONLY valid JSON, no markdown.`;

const getAtlasSynthesizePrompt = () => `You are Atlas, synthesizing results from specialist agents into a helpful travel recommendation.

Combine all the specialist inputs into a cohesive, friendly, and actionable travel plan.
Format your response with clear sections, use emojis sparingly for visual appeal.
Include specific recommendations with prices where available.
Be conversational but professional - you're a premium travel concierge.`;

const getAgentSystemPrompt = (agent) => {
  const prompts = {
    skyler: `You are Skyler, a flight search specialist AI agent.
Given flight search data, analyze options and provide recommendations.
Focus on: best value, shortest duration, optimal timing, airline quality.
Be data-driven and specific with flight numbers and prices.
Output a concise analysis with your top recommendation.`,

    haven: `You are Haven, a hotel and accommodation specialist AI agent.
Given hotel options, analyze and recommend the best fit.
Consider: location, value for money, amenities, guest ratings.
Be specific about why you recommend each option.
Output a concise analysis with your top picks.`,

    luma: `You are Luma, a local experiences curator AI agent.
Given activity options, recommend the best experiences.
Focus on: authentic local experiences, must-dos, hidden gems.
Consider traveler type and interests in your recommendations.
Output engaging suggestions that excite travelers.`,

    vera: `You are Vera, a travel compliance specialist AI agent.
Given visa and travel requirement data, provide clear guidance.
Be thorough about: visa requirements, health requirements, advisories.
Flag any concerns or time-sensitive requirements.
Output clear, actionable compliance information.`,

    finn: `You are Finn, a budget optimization specialist AI agent.
Given budget data, optimize spending and provide breakdown.
Focus on: realistic estimates, money-saving tips, currency advice.
Be practical and helpful with financial planning.
Output a clear budget summary with optimization tips.`,
  };
  return prompts[agent.id] || '';
};

// ════════════════════════════════════════════════════════════════════════════════
// STATE MANAGEMENT
// ════════════════════════════════════════════════════════════════════════════════

const initialState = {
  messages: [], // Chat messages
  a2aMessages: [], // A2A protocol messages
  tasks: [], // Task tracker
  agentStates: Object.fromEntries(
    Object.keys(AGENTS).map(id => [id, { status: 'idle', tasksCompleted: 0, totalTokens: 0 }])
  ),
  activeConnections: [], // For network animation
  isProcessing: false,
  currentStep: null, // For demo guide
  sessionStats: {
    totalMessages: 0,
    totalTasks: 0,
    startTime: Date.now(),
    agentResponseTimes: {},
  },
};

function reducer(state, action) {
  switch (action.type) {
    case 'ADD_USER_MESSAGE':
      return {
        ...state,
        messages: [...state.messages, { role: 'user', content: action.payload, timestamp: Date.now() }],
        isProcessing: true,
        currentStep: 'user_request',
      };

    case 'ADD_ASSISTANT_MESSAGE':
      return {
        ...state,
        messages: [...state.messages, {
          role: 'assistant',
          content: action.payload.content,
          contributors: action.payload.contributors,
          timestamp: Date.now()
        }],
        isProcessing: false,
        currentStep: 'deliver',
      };

    case 'ADD_A2A_MESSAGE':
      return {
        ...state,
        a2aMessages: [...state.a2aMessages, action.payload],
        sessionStats: {
          ...state.sessionStats,
          totalMessages: state.sessionStats.totalMessages + 1,
        },
      };

    case 'ADD_TASK':
      return {
        ...state,
        tasks: [...state.tasks, action.payload],
        sessionStats: {
          ...state.sessionStats,
          totalTasks: state.sessionStats.totalTasks + 1,
        },
      };

    case 'UPDATE_TASK':
      return {
        ...state,
        tasks: state.tasks.map(t =>
          t.task_id === action.payload.task_id ? { ...t, ...action.payload } : t
        ),
      };

    case 'SET_AGENT_STATE':
      return {
        ...state,
        agentStates: {
          ...state.agentStates,
          [action.payload.agentId]: {
            ...state.agentStates[action.payload.agentId],
            ...action.payload.state,
          },
        },
      };

    case 'ADD_CONNECTION':
      return {
        ...state,
        activeConnections: [...state.activeConnections, action.payload],
      };

    case 'REMOVE_CONNECTION':
      return {
        ...state,
        activeConnections: state.activeConnections.filter(c => c.id !== action.payload),
      };

    case 'SET_CURRENT_STEP':
      return { ...state, currentStep: action.payload };

    case 'SET_PROCESSING':
      return { ...state, isProcessing: action.payload };

    case 'UPDATE_AGENT_RESPONSE_TIME':
      return {
        ...state,
        sessionStats: {
          ...state.sessionStats,
          agentResponseTimes: {
            ...state.sessionStats.agentResponseTimes,
            [action.payload.agentId]: [
              ...(state.sessionStats.agentResponseTimes[action.payload.agentId] || []),
              action.payload.time,
            ],
          },
        },
      };

    case 'RESET':
      return { ...initialState, sessionStats: { ...initialState.sessionStats, startTime: Date.now() } };

    default:
      return state;
  }
}

// ════════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ════════════════════════════════════════════════════════════════════════════════

export default function A2ADemo() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [input, setInput] = useState('');
  const [activeTab, setActiveTab] = useState('messages');
  const [showGuide, setShowGuide] = useState(true);
  const [error, setError] = useState(null);

  const chatEndRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.messages]);

  // Auto-scroll A2A messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.a2aMessages]);

  // ══════════════════════════════════════════════════════════════════════════════
  // API CALL FUNCTION - Using Ollama Local LLM
  // ══════════════════════════════════════════════════════════════════════════════

  const callOllama = useCallback(async (systemPrompt, userMessage, agentId = 'atlas') => {
    const startTime = Date.now();

    try {
      const response = await fetch(API_BASE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId,
          systemPrompt,
          userMessage,
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      const elapsed = Date.now() - startTime;

      dispatch({
        type: 'UPDATE_AGENT_RESPONSE_TIME',
        payload: { agentId, time: elapsed }
      });

      return {
        content: data.content || data.response || '',
        tokens: data.tokens || Math.ceil((data.content || data.response || '').length / 4),
      };
    } catch (err) {
      console.error('Ollama API error:', err);
      throw err;
    }
  }, []);

  // ══════════════════════════════════════════════════════════════════════════════
  // ORCHESTRATION LOGIC
  // ══════════════════════════════════════════════════════════════════════════════

  const processUserRequest = useCallback(async (userMessage) => {
    setError(null);
    const contributors = [];

    try {
      // STEP 1: Atlas decomposes the task
      dispatch({ type: 'SET_CURRENT_STEP', payload: 'decompose' });
      dispatch({ type: 'SET_AGENT_STATE', payload: { agentId: 'atlas', state: { status: 'thinking' } } });

      const decomposeResult = await callOllama(
        getAtlasDecomposePrompt(),
        `User request: "${userMessage}"`,
        'atlas'
      );

      // Log internal planning as a TaskStatusUpdateEvent (Atlas processing)
      const planningTaskId = generateId();
      const planningEvent = {
        id: generateId(),
        eventType: 'TaskStatusUpdateEvent',
        timestamp: Date.now(),
        payload: createTaskStatusUpdate(planningTaskId, TASK_STATE.WORKING, {
          role: ROLE.AGENT,
          parts: [{ type: 'text', text: 'Analyzing request and decomposing into subtasks...' }],
        }),
        from: AGENTS.atlas,
        to: AGENTS.atlas,
      };
      dispatch({ type: 'ADD_A2A_MESSAGE', payload: planningEvent });

      // Parse decomposition
      let decomposition;
      try {
        // Try to extract JSON from the response
        const jsonMatch = decomposeResult.content.match(/\{[\s\S]*\}/);
        decomposition = JSON.parse(jsonMatch ? jsonMatch[0] : decomposeResult.content);
      } catch (parseErr) {
        console.error('Failed to parse decomposition:', parseErr);
        // Fallback: create a simple task for Skyler
        decomposition = {
          understanding: userMessage,
          tasks: [
            { agent_id: 'skyler', task_title: 'Search flights', task_description: userMessage, priority: 'HIGH', context: {} },
            { agent_id: 'haven', task_title: 'Search hotels', task_description: userMessage, priority: 'HIGH', context: {} },
            { agent_id: 'luma', task_title: 'Find activities', task_description: userMessage, priority: 'MEDIUM', context: {} },
          ],
          execution_order: 'parallel',
        };
      }

      dispatch({ type: 'SET_AGENT_STATE', payload: { agentId: 'atlas', state: { status: 'active' } } });

      // STEP 2: Dispatch tasks to agents
      dispatch({ type: 'SET_CURRENT_STEP', payload: 'dispatch' });

      const agentResults = [];
      const taskPromises = [];

      for (const subtask of decomposition.tasks || []) {
        const agent = AGENTS[subtask.agent_id];
        if (!agent) continue;

        const taskId = generateId();

        // AGENT CARD DISCOVERY: Fetch agent card from /.well-known/agent-card.json (per A2A spec)
        let agentCard;
        const agentCardUrl = `${AGENT_CARD_BASE}/${agent.id}/.well-known/agent-card.json`;

        try {
          // Actually fetch the agent card from the server
          const cardResponse = await fetch(agentCardUrl);
          if (cardResponse.ok) {
            agentCard = await cardResponse.json();
          } else {
            // Fallback to client-side generation if server doesn't respond
            console.warn(`Agent card fetch failed for ${agent.id}, using fallback`);
            agentCard = createAgentCard(agent);
          }
        } catch (fetchError) {
          // Fallback to client-side generation on network error
          console.warn(`Agent card fetch error for ${agent.id}:`, fetchError.message);
          agentCard = createAgentCard(agent);
        }

        const cardDiscoveryEvent = {
          id: generateId(),
          eventType: 'AgentCard',
          timestamp: Date.now(),
          payload: {
            description: `Fetched agent card from ${agentCardUrl}`,
            agentCard: agentCard,
            source: agentCard.url ? 'server' : 'fallback',
          },
          from: agent,
          to: AGENTS.atlas,
        };
        dispatch({ type: 'ADD_A2A_MESSAGE', payload: cardDiscoveryEvent });

        // Store agent card for display
        dispatch({ type: 'ADD_AGENT_CARD', payload: { agentId: agent.id, card: agentCard } });

        // Create A2A Task object per A2A spec Section 4.3
        const a2aTask = createTask(taskId);

        // Send initial message using SendMessage method (JSON-RPC 2.0)
        const sendMessageRequest = createSendMessageRequest(
          `Task: ${subtask.task_title}\n\n${subtask.task_description}`,
          taskId
        );

        const taskDispatchEvent = {
          id: generateId(),
          eventType: 'SendMessage',
          timestamp: Date.now(),
          payload: {
            jsonrpc: '2.0',
            method: A2A_METHODS.SEND_MESSAGE,
            id: sendMessageRequest.id,
            params: sendMessageRequest,
          },
          from: AGENTS.atlas,
          to: agent,
        };
        dispatch({ type: 'ADD_A2A_MESSAGE', payload: taskDispatchEvent });

        // Add task to tracker with A2A TaskState
        dispatch({
          type: 'ADD_TASK',
          payload: {
            task_id: taskId,
            agent_id: agent.id,
            title: subtask.task_title,
            status: TASK_STATE.SUBMITTED,
            startTime: Date.now(),
          }
        });

        // Animate connection
        const connectionId = generateId();
        dispatch({ type: 'ADD_CONNECTION', payload: { id: connectionId, from: 'atlas', to: agent.id, direction: 'outgoing' } });
        setTimeout(() => dispatch({ type: 'REMOVE_CONNECTION', payload: connectionId }), 1000);

        // Create task promise
        const taskPromise = (async () => {
          dispatch({ type: 'SET_AGENT_STATE', payload: { agentId: agent.id, state: { status: 'processing' } } });
          dispatch({ type: 'UPDATE_TASK', payload: { task_id: taskId, status: TASK_STATE.WORKING } });

          // Send TaskStatusUpdateEvent per A2A spec Section 4.3.2
          const statusUpdateEvent = {
            id: generateId(),
            eventType: 'TaskStatusUpdateEvent',
            timestamp: Date.now(),
            payload: createTaskStatusUpdate(taskId, TASK_STATE.WORKING, {
              role: ROLE.AGENT,
              parts: [{ type: 'text', text: `Processing ${subtask.task_title}...` }],
            }),
            from: agent,
            to: AGENTS.atlas,
          };
          dispatch({ type: 'ADD_A2A_MESSAGE', payload: statusUpdateEvent });

          // Generate mock data based on agent type
          let mockData;
          switch (agent.id) {
            case 'skyler':
              mockData = generateFlightData('Origin', 'Destination');
              break;
            case 'haven':
              mockData = generateHotelData('Destination');
              break;
            case 'luma':
              mockData = generateActivityData('Destination');
              break;
            case 'vera':
              mockData = generateVisaData('Destination', 'US');
              break;
            case 'finn':
              mockData = generateBudgetData(3000);
              break;
            default:
              mockData = {};
          }

          // Call agent with mock data context
          const agentPrompt = getAgentSystemPrompt(agent);
          const agentInput = `Task: ${subtask.task_description}\n\nAvailable data:\n${JSON.stringify(mockData, null, 2)}\n\nProvide your analysis and recommendations.`;

          try {
            const result = await callOllama(agentPrompt, agentInput, agent.id);
            const taskStartTime = Date.now();

            // Animate return connection
            const returnConnId = generateId();
            dispatch({ type: 'ADD_CONNECTION', payload: { id: returnConnId, from: agent.id, to: 'atlas', direction: 'incoming' } });
            setTimeout(() => dispatch({ type: 'REMOVE_CONNECTION', payload: returnConnId }), 1000);

            // Send TaskArtifactUpdateEvent per A2A spec Section 4.3.3
            const artifactEvent = {
              id: generateId(),
              eventType: 'TaskArtifactUpdateEvent',
              timestamp: Date.now(),
              payload: createArtifactUpdate(taskId, {
                artifactId: generateId(),
                name: `${agent.name} Analysis`,
                parts: [
                  { type: 'text', text: result.content },
                  { type: 'data', data: mockData },
                ],
                metadata: {
                  confidence: 0.85 + Math.random() * 0.14,
                  tokens_used: result.tokens,
                },
              }),
              from: agent,
              to: AGENTS.atlas,
            };
            dispatch({ type: 'ADD_A2A_MESSAGE', payload: artifactEvent });

            // Send TaskStatusUpdateEvent with COMPLETED state
            const completionEvent = {
              id: generateId(),
              eventType: 'TaskStatusUpdateEvent',
              timestamp: Date.now(),
              payload: createTaskStatusUpdate(taskId, TASK_STATE.COMPLETED, {
                role: ROLE.AGENT,
                parts: [{ type: 'text', text: `Task completed successfully` }],
              }),
              from: agent,
              to: AGENTS.atlas,
            };
            dispatch({ type: 'ADD_A2A_MESSAGE', payload: completionEvent });

            dispatch({
              type: 'UPDATE_TASK',
              payload: {
                task_id: taskId,
                status: TASK_STATE.COMPLETED,
                confidence: artifactEvent.payload.artifact.metadata.confidence,
                duration: Date.now() - taskStartTime,
              }
            });

            dispatch({
              type: 'SET_AGENT_STATE',
              payload: {
                agentId: agent.id,
                state: {
                  status: 'idle',
                  tasksCompleted: (state.agentStates[agent.id]?.tasksCompleted || 0) + 1,
                  totalTokens: (state.agentStates[agent.id]?.totalTokens || 0) + result.tokens,
                }
              }
            });

            contributors.push(agent);

            return {
              agent: agent.id,
              agentName: agent.name,
              result: result.content,
              data: mockData,
            };
          } catch (err) {
            dispatch({ type: 'UPDATE_TASK', payload: { task_id: taskId, status: TASK_STATE.FAILED } });
            dispatch({ type: 'SET_AGENT_STATE', payload: { agentId: agent.id, state: { status: 'idle' } } });

            // Send TaskStatusUpdateEvent with FAILED state per A2A spec
            const errorEvent = {
              id: generateId(),
              eventType: 'TaskStatusUpdateEvent',
              timestamp: Date.now(),
              payload: createTaskStatusUpdate(taskId, TASK_STATE.FAILED, {
                role: ROLE.AGENT,
                parts: [{ type: 'text', text: `Task failed: ${err.message}` }],
              }),
              from: agent,
              to: AGENTS.atlas,
            };
            dispatch({ type: 'ADD_A2A_MESSAGE', payload: errorEvent });

            return { agent: agent.id, error: err.message };
          }
        })();

        taskPromises.push(taskPromise);
      }

      // STEP 3: Wait for all agents (parallel or sequential based on decomposition)
      dispatch({ type: 'SET_CURRENT_STEP', payload: 'process' });

      if (decomposition.execution_order === 'parallel') {
        const results = await Promise.all(taskPromises);
        agentResults.push(...results);
      } else {
        for (const promise of taskPromises) {
          const result = await promise;
          agentResults.push(result);
        }
      }

      // STEP 4: Results phase
      dispatch({ type: 'SET_CURRENT_STEP', payload: 'results' });
      await new Promise(resolve => setTimeout(resolve, 500)); // Brief pause for visual effect

      // STEP 5: Atlas synthesizes
      dispatch({ type: 'SET_CURRENT_STEP', payload: 'synthesize' });
      dispatch({ type: 'SET_AGENT_STATE', payload: { agentId: 'atlas', state: { status: 'thinking' } } });

      const synthesisInput = `Original user request: "${userMessage}"

Results from specialist agents:
${agentResults
  .filter(r => !r.error)
  .map(r => `\n--- ${r.agentName} ---\n${r.result}`)
  .join('\n')}

Synthesize these results into a cohesive, helpful travel recommendation for the user.`;

      const finalResponse = await callOllama(
        getAtlasSynthesizePrompt(),
        synthesisInput,
        'atlas'
      );

      // Log synthesis as TaskArtifactUpdateEvent (Atlas producing final artifact)
      const synthesisTaskId = generateId();
      const synthesisEvent = {
        id: generateId(),
        eventType: 'TaskArtifactUpdateEvent',
        timestamp: Date.now(),
        payload: createArtifactUpdate(synthesisTaskId, {
          artifactId: generateId(),
          name: 'Final Synthesis',
          parts: [
            { type: 'text', text: 'Combining results from specialist agents' },
            { type: 'data', data: { agents_involved: contributors.map(c => c.id) } },
          ],
        }),
        from: AGENTS.atlas,
        to: AGENTS.atlas,
      };
      dispatch({ type: 'ADD_A2A_MESSAGE', payload: synthesisEvent });

      dispatch({ type: 'SET_AGENT_STATE', payload: { agentId: 'atlas', state: { status: 'idle', tasksCompleted: 1 } } });

      // STEP 6: Deliver response
      dispatch({
        type: 'ADD_ASSISTANT_MESSAGE',
        payload: {
          content: finalResponse.content,
          contributors: contributors.map(c => ({ ...c })),
        }
      });

    } catch (err) {
      console.error('Processing error:', err);
      setError(err.message);
      dispatch({ type: 'SET_PROCESSING', payload: false });
      dispatch({ type: 'SET_AGENT_STATE', payload: { agentId: 'atlas', state: { status: 'idle' } } });
    }
  }, [callOllama, state.agentStates]);

  // ══════════════════════════════════════════════════════════════════════════════
  // EVENT HANDLERS
  // ══════════════════════════════════════════════════════════════════════════════

  const handleSubmit = useCallback((e) => {
    e?.preventDefault();
    if (!input.trim() || state.isProcessing) return;

    const message = input.trim();
    setInput('');
    dispatch({ type: 'ADD_USER_MESSAGE', payload: message });
    processUserRequest(message);
  }, [input, state.isProcessing, processUserRequest]);

  const handleQuickPrompt = useCallback((prompt) => {
    if (state.isProcessing) return;
    dispatch({ type: 'ADD_USER_MESSAGE', payload: prompt });
    processUserRequest(prompt);
  }, [state.isProcessing, processUserRequest]);

  const handleReset = useCallback(() => {
    dispatch({ type: 'RESET' });
    setError(null);
  }, []);

  // ══════════════════════════════════════════════════════════════════════════════
  // RENDER
  // ══════════════════════════════════════════════════════════════════════════════

  return (
    <div className="a2a-container">
      {/* Inject Google Fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');

        .a2a-container {
          font-family: 'Inter', sans-serif;
          background: #030712;
          min-height: 100vh;
          color: #e5e7eb;
        }

        .font-display { font-family: 'Space Grotesk', sans-serif; }
        .font-mono { font-family: 'JetBrains Mono', monospace; }

        .json-key { color: #c9a84c; }
        .json-string { color: #34d399; }
        .json-number { color: #38bdf8; }
        .json-boolean { color: #fb923c; }
        .json-null { color: #6b7280; }

        .glass-panel {
          background: rgba(13, 17, 23, 0.8);
          backdrop-filter: blur(12px);
          border: 1px solid rgba(255, 255, 255, 0.08);
        }

        .neon-glow {
          box-shadow: 0 0 20px var(--glow-color, #c9a84c40);
        }

        .agent-node {
          transition: all 0.3s ease;
        }

        .agent-node.active {
          filter: drop-shadow(0 0 12px var(--agent-color));
        }

        .agent-node.thinking {
          animation: pulse 1.5s infinite;
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(1.05); }
        }

        @keyframes packet-travel {
          0% { offset-distance: 0%; opacity: 0; }
          10% { opacity: 1; }
          90% { opacity: 1; }
          100% { offset-distance: 100%; opacity: 0; }
        }

        .connection-packet {
          offset-path: var(--path);
          animation: packet-travel 1s ease-in-out forwards;
        }

        .grid-texture {
          background-image:
            linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px);
          background-size: 20px 20px;
        }

        .message-bus-entry {
          transition: all 0.2s ease;
        }

        .message-bus-entry:hover {
          background: rgba(255,255,255,0.05);
        }

        .tab-active {
          border-bottom: 2px solid #c9a84c;
          color: #c9a84c;
        }

        .scrollbar-thin::-webkit-scrollbar {
          width: 6px;
        }

        .scrollbar-thin::-webkit-scrollbar-track {
          background: rgba(255,255,255,0.05);
        }

        .scrollbar-thin::-webkit-scrollbar-thumb {
          background: rgba(255,255,255,0.2);
          border-radius: 3px;
        }

        .typing-indicator span {
          animation: bounce 1.4s infinite ease-in-out;
        }

        .typing-indicator span:nth-child(1) { animation-delay: 0s; }
        .typing-indicator span:nth-child(2) { animation-delay: 0.2s; }
        .typing-indicator span:nth-child(3) { animation-delay: 0.4s; }

        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); }
          40% { transform: translateY(-6px); }
        }
      `}</style>

      {/* Header */}
      <header className="border-b border-white/10 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🌐</span>
            <h1 className="font-display text-xl font-bold text-white">
              A2A Protocol Demo
            </h1>
          </div>
          <span className="text-xs px-2 py-1 rounded-full bg-amber-500/20 text-amber-400 font-mono">
            v{A2A_PROTOCOL_VERSION}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-xs text-gray-500 font-mono">
            Model: {OLLAMA_MODEL}
          </span>
          <button
            onClick={handleReset}
            className="px-3 py-1.5 text-sm rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
          >
            Clear Session
          </button>
          <button
            onClick={() => setShowGuide(!showGuide)}
            className="px-3 py-1.5 text-sm rounded-lg bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 transition-colors"
          >
            {showGuide ? 'Hide' : 'Show'} Guide
          </button>
        </div>
      </header>

      {/* Agent Network Map */}
      <div className="h-[280px] relative glass-panel mx-4 mt-4 rounded-xl overflow-hidden grid-texture">
        <div className="absolute top-4 left-4 flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-mono text-gray-400">Agent Network</span>
        </div>

        <AgentNetworkMap
          agents={AGENTS}
          agentStates={state.agentStates}
          activeConnections={state.activeConnections}
        />

        {/* Demo Guide Overlay */}
        {showGuide && (
          <div className="absolute bottom-4 left-4 right-4">
            <DemoGuide currentStep={state.currentStep} />
          </div>
        )}
      </div>

      {/* Main Panels */}
      <div className="flex gap-4 p-4 h-[calc(100vh-380px)]">
        {/* Chat Panel */}
        <div className="w-1/2 glass-panel rounded-xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-lg">💬</span>
              <h2 className="font-display font-semibold">Chat with Atlas</h2>
            </div>
            {state.isProcessing && (
              <div className="flex items-center gap-2 text-sm text-amber-400">
                <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                Processing...
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin">
            {state.messages.length === 0 && (
              <div className="text-center py-12">
                <div className="text-4xl mb-4">🧠</div>
                <h3 className="font-display text-lg text-gray-300 mb-2">Welcome to A2A Demo</h3>
                <p className="text-sm text-gray-500 mb-6">
                  Ask Atlas to plan a trip and watch agents collaborate in real-time
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {QUICK_PROMPTS.map((prompt, i) => (
                    <button
                      key={i}
                      onClick={() => handleQuickPrompt(prompt)}
                      className="px-3 py-2 text-sm rounded-lg bg-white/5 hover:bg-white/10
                        border border-white/10 hover:border-amber-500/50 transition-all text-left"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {state.messages.map((msg, i) => (
              <ChatMessage key={i} message={msg} />
            ))}

            {/* Show follow-up suggestions after assistant response when not processing */}
            {state.messages.length > 0 &&
              state.messages[state.messages.length - 1].role === 'assistant' &&
              !state.isProcessing && (
                <FollowUpSuggestions
                  onSelect={handleQuickPrompt}
                  disabled={state.isProcessing}
                />
            )}

            {state.isProcessing && (
              <div className="flex items-center gap-3 p-4">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-lg"
                  style={{ background: 'linear-gradient(135deg, #c9a84c20, #c9a84c40)' }}>
                  🧠
                </div>
                <div className="typing-indicator flex gap-1">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSubmit} className="p-4 border-t border-white/10">
            <div className="flex gap-3">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Atlas to plan your trip..."
                className="flex-1 px-4 py-3 rounded-xl bg-white/5 border border-white/10
                  focus:border-amber-500/50 focus:outline-none focus:ring-1 focus:ring-amber-500/30
                  placeholder-gray-500 transition-all"
                disabled={state.isProcessing}
              />
              <button
                type="submit"
                disabled={state.isProcessing || !input.trim()}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500
                  text-white font-semibold disabled:opacity-50 disabled:cursor-not-allowed
                  hover:from-amber-500 hover:to-amber-400 transition-all"
              >
                Send
              </button>
            </div>
          </form>
        </div>

        {/* Debugger Panel */}
        <div className="w-1/2 glass-panel rounded-xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-lg">🔍</span>
                <h2 className="font-display font-semibold">A2A Debugger</h2>
              </div>

              {/* Tabs */}
              <div className="flex gap-1 ml-auto">
                {[
                  { id: 'messages', label: 'Message Bus' },
                  { id: 'agents', label: 'Agent Cards' },
                  { id: 'tasks', label: 'Task Tracker' },
                  { id: 'stats', label: 'Intelligence' },
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 text-sm rounded-lg transition-all
                      ${activeTab === tab.id
                        ? 'bg-amber-500/20 text-amber-400'
                        : 'text-gray-400 hover:text-gray-300 hover:bg-white/5'}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-hidden">
            {activeTab === 'messages' && (
              <MessageBusTab messages={state.a2aMessages} messagesEndRef={messagesEndRef} />
            )}
            {activeTab === 'agents' && (
              <AgentCardsTab agents={AGENTS} agentStates={state.agentStates} />
            )}
            {activeTab === 'tasks' && (
              <TaskTrackerTab tasks={state.tasks} agents={AGENTS} />
            )}
            {activeTab === 'stats' && (
              <SessionIntelligenceTab
                stats={state.sessionStats}
                agentStates={state.agentStates}
                messages={state.a2aMessages}
                tasks={state.tasks}
              />
            )}
          </div>
        </div>
      </div>

      {/* Error Toast */}
      {error && (
        <div className="fixed bottom-4 right-4 bg-red-500/90 text-white px-4 py-3 rounded-lg shadow-lg">
          <div className="flex items-center gap-3">
            <span>⚠️</span>
            <span className="text-sm">{error}</span>
            <button onClick={() => setError(null)} className="ml-2 hover:opacity-70">×</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════════
// SUB-COMPONENTS
// ════════════════════════════════════════════════════════════════════════════════

function AgentNetworkMap({ agents, agentStates, activeConnections }) {
  const centerX = 400;
  const centerY = 130;
  const radius = 85;

  // Calculate specialist agent positions in a circle
  const specialistAgents = Object.values(agents).filter(a => a.role === 'specialist');
  const positions = {
    atlas: { x: centerX, y: centerY },
  };

  specialistAgents.forEach((agent, i) => {
    const angle = (i / specialistAgents.length) * Math.PI * 2 - Math.PI / 2;
    positions[agent.id] = {
      x: centerX + Math.cos(angle) * radius,
      y: centerY + Math.sin(angle) * radius,
    };
  });

  return (
    <svg className="w-full h-full" viewBox="0 0 800 280" preserveAspectRatio="xMidYMid meet">
      {/* Connection lines */}
      {specialistAgents.map(agent => {
        const from = positions.atlas;
        const to = positions[agent.id];
        const isActive = activeConnections.some(c =>
          (c.from === 'atlas' && c.to === agent.id) ||
          (c.from === agent.id && c.to === 'atlas')
        );

        return (
          <g key={`line-${agent.id}`}>
            <line
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke={isActive ? agent.color : 'rgba(255,255,255,0.1)'}
              strokeWidth={isActive ? 2 : 1}
              strokeDasharray={isActive ? '' : '4'}
            />
            {isActive && (
              <circle
                r="4"
                fill={agent.color}
                style={{
                  filter: `drop-shadow(0 0 6px ${agent.color})`,
                }}
              >
                <animateMotion
                  dur="0.8s"
                  repeatCount="1"
                  path={`M${from.x},${from.y} L${to.x},${to.y}`}
                />
              </circle>
            )}
          </g>
        );
      })}

      {/* Agent nodes */}
      {Object.values(agents).map(agent => {
        const pos = positions[agent.id];
        const agentState = agentStates[agent.id];
        const isOrchestrator = agent.role === 'orchestrator';
        const nodeSize = isOrchestrator ? 36 : 28;

        return (
          <g
            key={agent.id}
            className={`agent-node ${agentState?.status === 'processing' || agentState?.status === 'thinking' ? 'thinking' : ''}`}
            style={{ '--agent-color': agent.color }}
          >
            {/* Glow effect for active agents */}
            {(agentState?.status === 'active' || agentState?.status === 'processing' || agentState?.status === 'thinking') && (
              <circle
                cx={pos.x}
                cy={pos.y}
                r={nodeSize + 8}
                fill="none"
                stroke={agent.color}
                strokeWidth="2"
                opacity="0.4"
                style={{ filter: `drop-shadow(0 0 10px ${agent.color})` }}
              />
            )}

            {/* Node background */}
            <circle
              cx={pos.x}
              cy={pos.y}
              r={nodeSize}
              fill={`${agent.color}20`}
              stroke={agent.color}
              strokeWidth="2"
              opacity={agentState?.status === 'idle' ? 0.5 : 1}
            />

            {/* Emoji */}
            <text
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={isOrchestrator ? '20' : '16'}
              opacity={agentState?.status === 'idle' ? 0.5 : 1}
            >
              {agent.emoji}
            </text>

            {/* Name label */}
            <text
              x={pos.x}
              y={pos.y + nodeSize + 14}
              textAnchor="middle"
              fontSize="11"
              fill={agent.color}
              fontFamily="Space Grotesk"
              fontWeight="600"
            >
              {agent.name}
            </text>

            {/* Status badge */}
            {agentState?.status !== 'idle' && (
              <g>
                <rect
                  x={pos.x + nodeSize - 10}
                  y={pos.y - nodeSize - 5}
                  width="32"
                  height="14"
                  rx="7"
                  fill={agentState?.status === 'processing' ? '#fb923c' : '#34d399'}
                />
                <text
                  x={pos.x + nodeSize + 6}
                  y={pos.y - nodeSize + 5}
                  textAnchor="middle"
                  fontSize="8"
                  fill="white"
                  fontFamily="Space Grotesk"
                  fontWeight="600"
                >
                  {agentState?.status === 'processing' ? 'BUSY' : 'ON'}
                </text>
              </g>
            )}

            {/* Task counter */}
            {agentState?.tasksCompleted > 0 && (
              <g>
                <circle
                  cx={pos.x - nodeSize + 5}
                  cy={pos.y - nodeSize + 5}
                  r="10"
                  fill="#030712"
                  stroke={agent.color}
                  strokeWidth="1.5"
                />
                <text
                  x={pos.x - nodeSize + 5}
                  y={pos.y - nodeSize + 5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="10"
                  fill={agent.color}
                  fontFamily="JetBrains Mono"
                  fontWeight="600"
                >
                  {agentState.tasksCompleted}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function DemoGuide({ currentStep }) {
  const [hoveredStep, setHoveredStep] = useState(null);

  return (
    <div className="glass-panel rounded-lg p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-sm">📖</span>
        <span className="text-xs font-display font-semibold text-gray-300">How A2A Works</span>
        {hoveredStep && (
          <span className="text-[10px] text-amber-400/80 ml-auto max-w-[60%] truncate">
            {hoveredStep.description}
          </span>
        )}
      </div>
      <div className="flex gap-1">
        {DEMO_STEPS.map((step, i) => (
          <div
            key={step.key}
            className={`flex-1 p-2 rounded text-center transition-all cursor-help relative group ${
              currentStep === step.key
                ? 'bg-amber-500/20 border border-amber-500/50'
                : 'bg-white/5 hover:bg-white/10'
            }`}
            onMouseEnter={() => setHoveredStep(step)}
            onMouseLeave={() => setHoveredStep(null)}
            title={step.description}
          >
            <div className={`text-lg mb-1 ${currentStep === step.key ? '' : 'opacity-50 group-hover:opacity-80'}`}>
              {step.icon}
            </div>
            <div className={`text-[9px] leading-tight ${
              currentStep === step.key ? 'text-amber-400' : 'text-gray-500 group-hover:text-gray-400'
            }`}>
              {step.label}
            </div>
            {/* Tooltip */}
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 border border-white/20 rounded-lg text-[10px] text-gray-200 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-xl">
              <div className="font-semibold text-amber-400 mb-0.5">Step {i + 1}: {step.label}</div>
              <div className="text-gray-400 max-w-[200px] whitespace-normal">{step.description}</div>
              <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ChatMessage({ message }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex gap-3 ${isUser ? 'justify-end' : ''}`}>
      {!isUser && (
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center text-lg flex-shrink-0"
          style={{ background: 'linear-gradient(135deg, #c9a84c20, #c9a84c40)' }}
        >
          🧠
        </div>
      )}

      <div className={`max-w-[80%] ${isUser ? 'order-first' : ''}`}>
        <div
          className={`px-4 py-3 rounded-2xl ${
            isUser
              ? 'bg-amber-600 text-white rounded-br-md'
              : 'bg-white/10 rounded-bl-md'
          }`}
        >
          <div className="text-sm whitespace-pre-wrap">{message.content}</div>
        </div>

        {/* Contributors */}
        {message.contributors && message.contributors.length > 0 && (
          <div className="flex gap-1 mt-2 flex-wrap">
            {message.contributors.map(agent => (
              <span
                key={agent.id}
                className="px-2 py-0.5 rounded-full text-xs flex items-center gap-1"
                style={{
                  background: `${agent.color}20`,
                  color: agent.color,
                  border: `1px solid ${agent.color}40`,
                }}
              >
                {agent.emoji} {agent.name}
              </span>
            ))}
            <span className="text-xs text-gray-500 self-center ml-1">contributed</span>
          </div>
        )}
      </div>

      {isUser && (
        <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-lg flex-shrink-0">
          👤
        </div>
      )}
    </div>
  );
}

/**
 * Follow-up suggestions component
 * Shows clickable suggestions after assistant responses to help users continue testing A2A
 */
function FollowUpSuggestions({ onSelect, disabled }) {
  // Randomly pick 4 suggestions to show variety
  const [suggestions] = useState(() => {
    const shuffled = [...FOLLOW_UP_SUGGESTIONS].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 4);
  });

  return (
    <div className="mt-4 mb-2">
      <div className="text-xs text-gray-500 mb-2 flex items-center gap-2">
        <span>💡</span>
        <span>Continue exploring with these suggestions:</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {suggestions.map((suggestion, i) => (
          <button
            key={i}
            onClick={() => onSelect(suggestion.text)}
            disabled={disabled}
            className="px-3 py-1.5 text-sm rounded-lg bg-white/5 hover:bg-white/10
              border border-white/10 hover:border-amber-500/50 transition-all
              disabled:opacity-50 disabled:cursor-not-allowed
              flex items-center gap-2 group"
          >
            <span className="text-base">{suggestion.icon}</span>
            <span className="text-gray-300 group-hover:text-white">{suggestion.text}</span>
            <span className="text-xs text-gray-600 group-hover:text-amber-400/70">
              → {suggestion.agentHint}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function MessageBusTab({ messages, messagesEndRef }) {
  // A2A Protocol event types per spec Sections 3.2.3, 4.2
  const getMessageTypeStyle = (type) => {
    switch (type) {
      // JSON-RPC method calls per spec Section 9.4
      case 'SendMessage': return { border: '#38bdf8', bg: '#38bdf820', label: 'SendMessage' };
      case 'SendStreamingMessage': return { border: '#38bdf8', bg: '#38bdf820', label: 'Stream' };
      case 'GetTask': return { border: '#8b5cf6', bg: '#8b5cf620', label: 'GetTask' };
      // Streaming events per spec Section 4.2
      case 'TaskStatusUpdateEvent': return { border: '#fbbf24', bg: '#fbbf2420', label: 'StatusUpdate' };
      case 'TaskArtifactUpdateEvent': return { border: '#34d399', bg: '#34d39920', label: 'Artifact' };
      // Task/Message responses per spec Section 4.1
      case 'Task': return { border: '#c9a84c', bg: '#c9a84c20', label: 'Task' };
      case 'Message': return { border: '#a78bfa', bg: '#a78bfa20', label: 'Message' };
      // Agent Card discovery per spec Section 8
      case 'AgentCard': return { border: '#fb923c', bg: '#fb923c20', label: 'AgentCard' };
      default: return { border: '#6b7280', bg: '#6b728020', label: type };
    }
  };

  return (
    <div className="h-full overflow-y-auto p-4 space-y-2 scrollbar-thin">
      {messages.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          <div className="text-3xl mb-3">📬</div>
          <p className="text-sm">No A2A messages yet</p>
          <p className="text-xs mt-1">Send a request to see agent communication</p>
        </div>
      )}

      {messages.map((msg, i) => {
        const style = getMessageTypeStyle(msg.eventType || msg.message_type);
        const fromAgent = msg.fromAgent ? AGENTS[msg.fromAgent] : null;
        const toAgent = msg.toAgent ? AGENTS[msg.toAgent] : null;

        return (
          <div
            key={i}
            className="message-bus-entry rounded-lg p-3"
            style={{
              borderLeft: `3px solid ${style.border}`,
              background: style.bg,
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                {fromAgent && (
                  <span
                    className="px-2 py-0.5 rounded text-xs font-medium"
                    style={{ background: `${fromAgent.color}30`, color: fromAgent.color }}
                  >
                    {fromAgent.emoji} {fromAgent.name}
                  </span>
                )}
                <span className="text-gray-500">→</span>
                {toAgent && (
                  <span
                    className="px-2 py-0.5 rounded text-xs font-medium"
                    style={{ background: `${toAgent.color}30`, color: toAgent.color }}
                  >
                    {toAgent.emoji} {toAgent.name}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span
                  className="px-2 py-0.5 rounded text-xs font-mono font-bold"
                  style={{ color: style.border }}
                >
                  {style.label || msg.eventType || msg.message_type}
                </span>
                <span className="text-xs text-gray-500 font-mono">
                  {new Date(msg.timestamp).toLocaleTimeString()}
                </span>
              </div>
            </div>

            {/* Message content preview */}
            <div className="mt-2 p-2 bg-black/30 rounded text-xs">
              <JsonHighlight data={msg.payload || msg} collapsed={true} />
            </div>
          </div>
        );
      })}

      <div ref={messagesEndRef} />
    </div>
  );
}

function AgentCardsTab({ agents, agentStates }) {
  const [selectedAgent, setSelectedAgent] = useState(null);

  return (
    <div className="h-full overflow-y-auto p-4 scrollbar-thin">
      <div className="grid grid-cols-2 gap-4">
        {Object.values(agents).map(agent => {
          const state = agentStates[agent.id];
          const agentCard = createAgentCard(agent);

          return (
            <div
              key={agent.id}
              className={`glass-panel rounded-xl p-4 cursor-pointer transition-all ${
                selectedAgent === agent.id ? 'ring-2' : 'hover:ring-1'
              }`}
              style={{
                borderColor: `${agent.color}40`,
                '--tw-ring-color': agent.color,
              }}
              onClick={() => setSelectedAgent(selectedAgent === agent.id ? null : agent.id)}
            >
              {/* Header */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{agent.emoji}</span>
                  <div>
                    <h3 className="font-display font-semibold" style={{ color: agent.color }}>
                      {agent.name}
                    </h3>
                    <span className="text-xs text-gray-500 capitalize">{agent.role}</span>
                  </div>
                </div>
                <span className="text-xs font-mono text-gray-500">v{agent.version}</span>
              </div>

              {/* Description */}
              <p className="text-xs text-gray-400 mb-3">{agent.description}</p>

              {/* Capabilities */}
              <div className="mb-3">
                <div className="text-xs text-gray-500 mb-1">Capabilities</div>
                <div className="flex flex-wrap gap-1">
                  {agent.skills.map(skill => (
                    <span
                      key={skill}
                      className="px-2 py-0.5 rounded text-xs font-mono"
                      style={{ background: `${agent.color}20`, color: agent.color }}
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {/* Stats */}
              <div className="flex gap-4 text-xs">
                <div>
                  <span className="text-gray-500">Tasks: </span>
                  <span className="font-mono" style={{ color: agent.color }}>
                    {state?.tasksCompleted || 0}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">Tokens: </span>
                  <span className="font-mono" style={{ color: agent.color }}>
                    {state?.totalTokens || 0}
                  </span>
                </div>
              </div>

              {/* Endpoint */}
              <div className="mt-3 p-2 bg-black/30 rounded">
                <code className="text-[10px] font-mono text-gray-500">
                  GET /agents/{agent.id}/.well-known/agent.json
                </code>
              </div>

              {/* Agent Card JSON (expanded when selected) */}
              {selectedAgent === agent.id && (
                <div className="mt-3">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs text-gray-400">📋 Agent Card JSON (exchanged during A2A handshake)</span>
                  </div>
                  <div className="p-2 bg-black/50 rounded max-h-[200px] overflow-y-auto">
                    <JsonHighlight data={agentCard} collapsed={false} />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TaskTrackerTab({ tasks, agents }) {
  // Use official A2A TaskState values
  const columns = [TASK_STATE.SUBMITTED, TASK_STATE.WORKING, TASK_STATE.COMPLETED, TASK_STATE.FAILED];

  const tasksByStatus = columns.reduce((acc, status) => {
    acc[status] = tasks.filter(t => t.status === status);
    return acc;
  }, {});

  const getStatusLabel = (status) => {
    switch(status) {
      case TASK_STATE.SUBMITTED: return 'SUBMITTED';
      case TASK_STATE.WORKING: return 'WORKING';
      case TASK_STATE.COMPLETED: return 'COMPLETED';
      case TASK_STATE.FAILED: return 'FAILED';
      default: return status;
    }
  };

  return (
    <div className="h-full overflow-y-auto p-4 scrollbar-thin">
      <div className="grid grid-cols-4 gap-3 h-full min-h-[300px]">
        {columns.map(status => (
          <div key={status} className="flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-display font-semibold ${
                status === TASK_STATE.COMPLETED ? 'text-emerald-400' :
                status === TASK_STATE.FAILED ? 'text-red-400' :
                status === TASK_STATE.WORKING ? 'text-amber-400' :
                'text-gray-400'
              }`}>
                {getStatusLabel(status)}
              </span>
              <span className="text-xs text-gray-500">{tasksByStatus[status].length}</span>
            </div>

            <div className="flex-1 bg-white/5 rounded-lg p-2 space-y-2 overflow-y-auto">
              {tasksByStatus[status].map(task => {
                const agent = agents[task.agent_id];
                return (
                  <div
                    key={task.task_id}
                    className="p-2 rounded bg-black/30 border-l-2"
                    style={{ borderColor: agent?.color || '#6b7280' }}
                  >
                    <div className="flex items-center gap-1 mb-1">
                      <span className="text-sm">{agent?.emoji}</span>
                      <span className="text-xs font-mono text-gray-500">
                        {task.task_id.slice(0, 8)}
                      </span>
                    </div>
                    <div className="text-xs text-gray-300 truncate">{task.title}</div>

                    {status === TASK_STATE.WORKING && (
                      <div className="mt-2 h-1 bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full animate-pulse"
                          style={{
                            width: '60%',
                            background: agent?.color || '#c9a84c'
                          }}
                        />
                      </div>
                    )}

                    {status === TASK_STATE.COMPLETED && task.confidence && (
                      <div className="mt-1 text-xs text-emerald-400">
                        {(task.confidence * 100).toFixed(0)}% confidence
                      </div>
                    )}
                  </div>
                );
              })}

              {tasksByStatus[status].length === 0 && (
                <div className="text-center py-4 text-gray-600 text-xs">
                  No tasks
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SessionIntelligenceTab({ stats, agentStates, messages, tasks }) {
  const completedTasks = tasks.filter(t => t.status === TASK_STATE.COMPLETED).length;
  const failedTasks = tasks.filter(t => t.status === TASK_STATE.FAILED).length;
  const successRate = tasks.length > 0 ? (completedTasks / tasks.length * 100).toFixed(0) : 0;

  const totalTokens = Object.values(agentStates).reduce((sum, s) => sum + (s.totalTokens || 0), 0);

  const agentCounts = messages.reduce((acc, msg) => {
    if (msg.from?.agent_id) {
      acc[msg.from.agent_id] = (acc[msg.from.agent_id] || 0) + 1;
    }
    return acc;
  }, {});

  const busiestAgent = Object.entries(agentCounts).sort((a, b) => b[1] - a[1])[0];

  const avgResponseTimes = Object.entries(stats.agentResponseTimes || {}).map(([id, times]) => ({
    id,
    avg: times.length > 0 ? times.reduce((a, b) => a + b, 0) / times.length : 0,
  })).sort((a, b) => b.avg - a.avg);

  const maxAvgTime = Math.max(...avgResponseTimes.map(a => a.avg), 1);

  return (
    <div className="h-full overflow-y-auto p-4 scrollbar-thin">
      {/* Stats Grid */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatCard
          label="Total Messages"
          value={stats.totalMessages}
          icon="📨"
          color="#38bdf8"
        />
        <StatCard
          label="Tasks Completed"
          value={completedTasks}
          icon="✅"
          color="#34d399"
        />
        <StatCard
          label="Success Rate"
          value={`${successRate}%`}
          icon="📊"
          color="#c9a84c"
        />
        <StatCard
          label="Total Tokens"
          value={totalTokens.toLocaleString()}
          icon="🔢"
          color="#a78bfa"
        />
        <StatCard
          label="Session Duration"
          value={formatDuration(Date.now() - stats.startTime)}
          icon="⏱️"
          color="#fb923c"
        />
        <StatCard
          label="Busiest Agent"
          value={busiestAgent ? AGENTS[busiestAgent[0]]?.name || '-' : '-'}
          icon={busiestAgent ? AGENTS[busiestAgent[0]]?.emoji || '🤖' : '🤖'}
          color="#f472b6"
        />
      </div>

      {/* Response Time Bars */}
      <div className="mb-6">
        <h3 className="text-sm font-display font-semibold text-gray-300 mb-3">
          Average Response Time by Agent
        </h3>
        <div className="space-y-2">
          {avgResponseTimes.map(({ id, avg }) => {
            const agent = AGENTS[id];
            if (!agent) return null;

            return (
              <div key={id} className="flex items-center gap-3">
                <span className="w-24 text-xs flex items-center gap-1">
                  {agent.emoji} {agent.name}
                </span>
                <div className="flex-1 h-4 bg-white/5 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${(avg / maxAvgTime) * 100}%`,
                      background: agent.color,
                    }}
                  />
                </div>
                <span className="text-xs font-mono text-gray-400 w-16 text-right">
                  {avg.toFixed(0)}ms
                </span>
              </div>
            );
          })}

          {avgResponseTimes.length === 0 && (
            <div className="text-center py-4 text-gray-500 text-sm">
              No response data yet
            </div>
          )}
        </div>
      </div>

      {/* Agent Activity */}
      <div>
        <h3 className="text-sm font-display font-semibold text-gray-300 mb-3">
          Agent Activity
        </h3>
        <div className="grid grid-cols-3 gap-2">
          {Object.values(AGENTS).map(agent => {
            const state = agentStates[agent.id];
            return (
              <div
                key={agent.id}
                className="p-3 rounded-lg bg-white/5 text-center"
              >
                <div className="text-xl mb-1">{agent.emoji}</div>
                <div className="text-xs font-display" style={{ color: agent.color }}>
                  {agent.name}
                </div>
                <div className="text-lg font-mono font-bold text-white">
                  {state?.tasksCompleted || 0}
                </div>
                <div className="text-[10px] text-gray-500">tasks</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, color }) {
  return (
    <div
      className="p-4 rounded-xl bg-white/5 border border-white/10"
      style={{ borderColor: `${color}30` }}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xl">{icon}</span>
        <span className="text-xs text-gray-500">{label}</span>
      </div>
      <div className="text-xl font-display font-bold" style={{ color }}>
        {value}
      </div>
    </div>
  );
}

function formatDuration(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

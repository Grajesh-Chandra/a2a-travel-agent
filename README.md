# 🌐 A2A Protocol Demo - Agent-to-Agent Travel Planning

> **A professional demo showcasing how multiple specialized AI agents communicate using the official [A2A Protocol v1.0](https://a2a-protocol.org/specification/) to fulfill complex travel requests.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![Ollama](https://img.shields.io/badge/Ollama-qwen3:8b-blue.svg)](https://ollama.ai)
[![A2A Protocol](https://img.shields.io/badge/A2A%20Protocol-v1.0-c9a84c.svg)](https://a2a-protocol.org)

![A2A Protocol Demo](public/voyager-demo-banner.svg)


## 🌟 Overview

This demo implements the **official A2A Protocol v1.0** specification for inter-agent communication. A central **Orchestrator Agent (Atlas)** breaks down complex travel requests and delegates sub-tasks to **5 Specialist Agents**, each communicating via JSON-RPC 2.0 messages as defined by the A2A standard.

### A2A Protocol Compliance

This implementation follows the [A2A Protocol Specification](https://a2a-protocol.org/specification/) including:

- ✅ **Agent Cards** served at `/.well-known/agent-card.json` (Section 4.4.1)
- ✅ **TaskState enum** with official values: `TASK_STATE_SUBMITTED`, `TASK_STATE_WORKING`, `TASK_STATE_COMPLETED`, `TASK_STATE_FAILED` (Section 4.3.1)
- ✅ **Message structure** with `role` and `parts` array (Section 4.2)
- ✅ **TaskStatusUpdateEvent** for progress updates (Section 4.3.2)
- ✅ **TaskArtifactUpdateEvent** for delivering results (Section 4.3.3)
- ✅ **JSON-RPC 2.0** protocol binding with `SendMessage` method (Section 5)



## 🤖 The Agent Roster

### 🧠 Atlas — The Orchestrator
| Property | Value |
|----------|-------|
| **Role** | Master Planner & Orchestrator |
| **Color** | Gold `#c9a84c` |
| **Version** | 2.0.0 |
| **Skills** | `task_decomposition`, `agent_routing`, `response_synthesis` |
| **Description** | Receives user requests, decomposes them into sub-tasks, routes to specialist agents, and synthesizes all results into a final cohesive response. |

### ✈️ Skyler — Flights Specialist
| Property | Value |
|----------|-------|
| **Role** | Flight Search Expert |
| **Color** | Sky Blue `#38bdf8` |
| **Version** | 2.1.0 |
| **Skills** | `search_flights`, `compare_fares`, `find_stopover_routes` |
| **Description** | Expert in airline routes, flight pricing, timing optimization, and finding the best connections. Analyzes options based on value, duration, and quality. |

### 🏨 Haven — Hotels Specialist
| Property | Value |
|----------|-------|
| **Role** | Accommodation Expert |
| **Color** | Emerald `#34d399` |
| **Version** | 1.8.0 |
| **Skills** | `search_hotels`, `check_availability`, `compare_properties` |
| **Description** | Knows hotels, resorts, and unique stays worldwide. Recommends based on location, value for money, amenities, and guest ratings. |

### 🗺️ Luma — Experiences Specialist
| Property | Value |
|----------|-------|
| **Role** | Local Experiences Curator |
| **Color** | Purple `#a78bfa` |
| **Version** | 2.2.0 |
| **Skills** | `search_activities`, `recommend_restaurants`, `cultural_tips` |
| **Description** | Finds authentic tours, activities, hidden gems, and must-try restaurants. Creates engaging suggestions that excite travelers. |

### 🛡️ Vera — Compliance Specialist
| Property | Value |
|----------|-------|
| **Role** | Travel Compliance Expert |
| **Color** | Orange `#fb923c` |
| **Version** | 1.5.0 |
| **Skills** | `get_visa_requirements`, `travel_advisory`, `health_requirements` |
| **Description** | Handles visa requirements, travel advisories, health requirements, and insurance. Flags concerns and time-sensitive requirements. |

### 💰 Finn — Budget Specialist
| Property | Value |
|----------|-------|
| **Role** | Budget Optimization Expert |
| **Color** | Pink `#f472b6` |
| **Version** | 1.9.0 |
| **Skills** | `currency_exchange`, `budget_optimization`, `cost_comparison` |
| **Description** | Manages cost optimization, currency exchange, and budget breakdowns. Provides realistic estimates and money-saving tips. |



## 🚀 Quick Start

```bash
# Prerequisites: Node.js 18+ and Ollama with qwen3:8b model
ollama pull qwen3:8b

# Install and run
npm install
npm run dev
```

**Access**: http://localhost:3000



## 📐 Three-Panel UI

```
┌──────────────────────────────────────────────────────────────┐
│                  AGENT NETWORK MAP (280px)                    │
│   Shows 6 agents as nodes with animated connections           │
│   Live packet animations when agents communicate              │
└──────────────────────────────────────────────────────────────┘
┌─────────────────────────┬────────────────────────────────────┐
│   CHAT INTERFACE (50%)  │      A2A DEBUGGER (50%)            │
│                         │                                    │
│   Talk to Atlas         │   Tab 1: Message Bus               │
│   See contributing      │   Tab 2: Agent Cards               │
│   agents per response   │   Tab 3: Task Tracker              │
│                         │   Tab 4: Session Intelligence      │
└─────────────────────────┴────────────────────────────────────┘
```



## 📨 A2A Protocol Messages (Official Spec)

All inter-agent communication follows the **A2A Protocol v1.0** specification with JSON-RPC 2.0 binding:

### SendMessage Request (JSON-RPC 2.0)
```json
{
  "jsonrpc": "2.0",
  "method": "a2a.sendMessage",
  "id": "req-abc123",
  "params": {
    "message": {
      "messageId": "msg-xyz789",
      "role": "user",
      "parts": [
        { "type": "text", "text": "Search flights NYC to Dubai" },
        { "type": "data", "data": { "priority": "HIGH" } }
      ],
      "metadata": {}
    },
    "configuration": {
      "acceptedOutputModes": ["text", "data"],
      "blocking": false
    }
  }
}
```

### TaskStatusUpdateEvent (Agent → Client)
```json
{
  "eventType": "TaskStatusUpdateEvent",
  "taskId": "task-def456",
  "status": {
    "state": "TASK_STATE_WORKING",
    "message": {
      "role": "agent",
      "parts": [{ "type": "text", "text": "Searching flight options..." }]
    },
    "timestamp": "2025-02-19T13:45:00Z"
  }
}
```

### TaskArtifactUpdateEvent (Agent → Client)
```json
{
  "eventType": "TaskArtifactUpdateEvent",
  "taskId": "task-def456",
  "artifact": {
    "artifactId": "art-ghi012",
    "name": "Flight Analysis",
    "parts": [
      { "type": "text", "text": "Found 3 optimal flights..." },
      { "type": "data", "data": { "flights": [...], "confidence": 0.94 } }
    ],
    "metadata": { "tokens_used": 1250 }
  }
}
```

### Agent Card (/.well-known/agent-card.json)
```json
{
  "name": "Skyler - Flights Agent",
  "description": "Expert in airline routes and flight pricing",
  "version": "2.1.0",
  "url": "https://skyler.agents.local",
  "supportedInterfaces": ["a2a-v1"],
  "capabilities": {
    "streaming": true,
    "stateTransitionHistory": true,
    "pushNotifications": false
  },
  "skills": [
    {
      "id": "search_flights",
      "name": "Search Flights",
      "description": "Search and compare flight options"
    }
  ],
  "defaultInputModes": ["text", "data"],
  "defaultOutputModes": ["text", "data"]
}
```



## ⚙️ How It Works (A2A Protocol Flow)

1. 👤 **User Request** → User sends travel query to Atlas (Orchestrator)
2. 🔍 **Agent Discovery** → Atlas fetches Agent Cards from `/.well-known/agent-card.json` endpoints
3. 🧠 **Task Decomposition** → Atlas uses LLM to break request into sub-tasks
4. 📨 **SendMessage** → Tasks dispatched via JSON-RPC 2.0 `a2a.sendMessage` method
5. ⚙️ **TaskStatusUpdateEvent** → Agents emit `TASK_STATE_WORKING` progress updates
6. 📦 **TaskArtifactUpdateEvent** → Agents deliver results as artifacts with parts
7. ✅ **Task Completion** → Agents emit `TASK_STATE_COMPLETED` status
8. 🔀 **Synthesis** → Atlas aggregates all artifacts and synthesizes final response
9. 💬 **Response** → User receives cohesive answer with contributor badges

### A2A Task Lifecycle

```
TASK_STATE_SUBMITTED  →  TASK_STATE_WORKING  →  TASK_STATE_COMPLETED
                                             └→  TASK_STATE_FAILED
                                             └→  TASK_STATE_CANCELED
```



## 🔌 API

| Endpoint | Description |
|----------|-------------|
| `POST /api/a2a/chat` | A2A agent communication (LLM call) |
| `GET /api/health` | Health check |
| `GET /.well-known/agent-card.json` | Atlas orchestrator's Agent Card |
| `GET /.well-known/agent-cards.json` | All 6 Agent Cards (discovery) |
| `GET /agents/:id/.well-known/agent-card.json` | Specific agent's card (skyler, haven, luma, vera, finn) |



## 🎨 Design

- **Background**: `#030712` (near black)
- **Accent**: `#c9a84c` (gold)
- **Fonts**: Space Grotesk (UI), Inter (body), JetBrains Mono (code)
- **Aesthetic**: Deep space / mission control with glass morphism



## 📄 License

MIT License



## 📚 References

- [A2A Protocol Specification v1.0](https://a2a-protocol.org/specification/)
- [A2A GitHub Repository](https://github.com/a2aproject/A2A)
- [Google A2A Project](https://github.com/google/A2A)



**Built with React, Ollama, and the [A2A Protocol v1.0](https://a2a-protocol.org)**

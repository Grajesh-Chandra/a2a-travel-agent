# 🌐 A2A Protocol Demo - Agent-to-Agent Travel Planning

> **A professional demo showcasing how multiple specialized AI agents communicate using the A2A protocol to fulfill complex travel requests.**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![Ollama](https://img.shields.io/badge/Ollama-qwen3:8b-blue.svg)](https://ollama.ai)

---

## 🌟 Overview

This demo visualizes Agent-to-Agent (A2A) communication where a central **Orchestrator Agent** breaks down complex travel requests and delegates sub-tasks to **5 Specialist Agents**. Each agent has its own identity, capabilities, and communicates via structured JSON messages.

---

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

---

## 🚀 Quick Start

```bash
# Prerequisites: Node.js 18+ and Ollama with qwen3:8b model
ollama pull qwen3:8b

# Install and run
npm install
npm run dev
```

**Access**: http://localhost:3000

---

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

---

## 📨 A2A Protocol Messages

All inter-agent communication uses structured JSON:

**TASK** (Orchestrator → Agent):
```json
{
  "a2a_version": "1.0",
  "message_type": "TASK",
  "from": { "agent_id": "atlas", "role": "orchestrator" },
  "to": { "agent_id": "skyler", "role": "specialist" },
  "task": {
    "task_id": "uuid",
    "title": "Search flights NYC to Dubai",
    "priority": "HIGH"
  }
}
```

**STATUS** / **RESULT** (Agent → Orchestrator):
```json
{
  "message_type": "RESULT",
  "result": {
    "status": "SUCCESS",
    "confidence": 0.94,
    "summary": "Found 3 flights. Best: Emirates EK-512 at $542"
  }
}
```

**Agent Card** (Well-Known Endpoint):
```json
{
  "agent_id": "skyler",
  "name": "Skyler - Flights Agent",
  "version": "2.1.0",
  "capabilities": ["search_flights", "compare_fares"],
  "supported_message_types": ["TASK", "STATUS", "RESULT"],
  "max_concurrent_tasks": 3
}
```

---

## ⚙️ How It Works

1. 👤 User sends request to Atlas
2. 🧠 Atlas decomposes into sub-tasks (LLM call)
3. 📨 Tasks dispatched to specialists in parallel
4. ⚙️ Each agent processes with its own LLM context
5. 📬 Results returned via A2A messages
6. 🔀 Atlas synthesizes all results (LLM call)
7. 💬 Final response with contributor badges

---

## 🔌 API

| Endpoint | Description |
|----------|-------------|
| `POST /api/a2a/chat` | A2A agent communication |
| `GET /api/health` | Health check |
| `GET /api/tools` | List MCP tools |

---

## 🎨 Design

- **Background**: `#030712` (near black)
- **Accent**: `#c9a84c` (gold)
- **Fonts**: Space Grotesk (UI), Inter (body), JetBrains Mono (code)
- **Aesthetic**: Deep space / mission control with glass morphism

---

## 📄 License

MIT License

---

**Built with React, Ollama, and the A2A Protocol**

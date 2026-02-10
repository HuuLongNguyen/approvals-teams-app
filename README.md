# Custom Microsoft Teams Approvals Tab

A custom Microsoft Teams Tab application that mirrors the functionality of the standard Approvals app with a fully custom UI built on **React + TypeScript + Fluent UI**.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    Microsoft Teams Client                    │
│  ┌───────────────────────────────────────────────────────┐  │
│  │              React Frontend (Fluent UI)                │  │
│  │  ┌──────────┐ ┌──────────────┐ ┌─────────────────┐   │  │
│  │  │Dashboard │ │ Create Form  │ │ Approval Detail │   │  │
│  │  │  View    │ │  Component   │ │   Component     │   │  │
│  │  └────┬─────┘ └──────┬───────┘ └────────┬────────┘   │  │
│  │       │               │                  │            │  │
│  │       └───────────────┼──────────────────┘            │  │
│  │                       │                               │  │
│  │              ┌────────▼────────┐                      │  │
│  │              │  API Service    │                      │  │
│  │              │  (Axios Client) │                      │  │
│  │              └────────┬────────┘                      │  │
│  └───────────────────────┼───────────────────────────────┘  │
│                          │ Teams SSO Token                   │
└──────────────────────────┼──────────────────────────────────┘
                           │
                  ┌────────▼────────┐
                  │  Backend API    │
                  │  (Express /     │
                  │  Azure Function)│
                  └────────┬────────┘
                           │ OBO Token Exchange
                  ┌────────▼────────┐
                  │  Microsoft      │
                  │  Graph API      │
                  │  (Beta)         │
                  └─────────────────┘
```

## Microsoft Graph Approvals API Endpoints

> **Important:** The Approvals API is currently in **beta**. All endpoints use the base URL:  
> `https://graph.microsoft.com/beta/solutions/approval/approvalItems`

| Operation | Method | Endpoint | Description |
|-----------|--------|----------|-------------|
| **List Approvals** | `GET` | `/solutions/approval/approvalItems` | Get all approval items for the current user |
| **Get Approval** | `GET` | `/solutions/approval/approvalItems/{id}` | Get a specific approval item |
| **Create Approval** | `POST` | `/solutions/approval/approvalItems` | Create a new approval request |
| **Cancel Approval** | `POST` | `/solutions/approval/approvalItems/{id}/cancel` | Cancel an approval |
| **List Responses** | `GET` | `/solutions/approval/approvalItems/{id}/responses` | Get responses for an approval |
| **Approve/Reject** | `POST` | `/solutions/approval/approvalItems/{id}/responses` | Submit an approve/reject response |

### Required Delegated Permissions

| Permission | Type | Use |
|-----------|------|-----|
| `ApprovalSolution.ReadWrite` | Delegated | Create, read, and take action on approvals |
| `ApprovalSolution.Read` | Delegated | Read-only access to approvals |
| `User.Read` | Delegated | Sign in and read user profile |

### Approval Types

| Type | Description |
|------|-------------|
| `basic` | First approver to respond decides the outcome |
| `basicAwaitAll` | All approvers must respond |
| `custom` | Custom response prompts, first responder decides |
| `customAwaitAll` | Custom response prompts, all must respond |

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or v20
- [Visual Studio Code](https://code.visualstudio.com/)
- [Teams Toolkit Extension](https://marketplace.visualstudio.com/items?itemName=TeamsDevApp.ms-teams-vscode-extension) (v5+)
- Microsoft 365 developer account with sideloading enabled
- Azure AD App Registration (configured by Teams Toolkit)

## Project Structure

```
Approvals/
├── appPackage/                    # Teams app manifest
│   ├── manifest.json
│   ├── outline.png
│   └── color.png
├── env/                           # Environment configs
│   ├── .env.local
│   └── .env.dev
├── infra/                         # Azure Bicep templates
│   └── azure.bicep
├── src/
│   ├── client/                    # React Frontend
│   │   ├── index.tsx
│   │   ├── App.tsx
│   │   ├── components/
│   │   │   ├── Dashboard.tsx      # Main approvals list view
│   │   │   ├── ApprovalDetail.tsx  # Detail view for single approval
│   │   │   ├── CreateApproval.tsx  # Form to create new approval
│   │   │   ├── ApprovalCard.tsx    # Individual approval card
│   │   │   └── TabLayout.tsx      # Tab navigation layout
│   │   ├── services/
│   │   │   └── approvalService.ts # Graph API service calls
│   │   ├── hooks/
│   │   │   └── useGraphAuth.ts    # SSO + token acquisition hook
│   │   ├── types/
│   │   │   └── approvals.ts       # TypeScript interfaces
│   │   └── styles/
│   │       └── approvals.css      # Custom styles
│   └── server/                    # Backend API
│       ├── index.ts               # Express server entry
│       ├── auth.ts                # OBO token exchange
│       └── graphProxy.ts          # Graph API proxy routes
├── teamsapp.yml                   # Teams Toolkit config
├── teamsapp.local.yml             # Local debug config
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Create a `.env` file in the root:

```env
AZURE_CLIENT_ID=<your-azure-app-client-id>
AZURE_CLIENT_SECRET=<your-azure-app-client-secret>
AZURE_TENANT_ID=<your-azure-tenant-id>
```

### 3. Run Locally (Teams Toolkit)

1. Open in VS Code with Teams Toolkit installed
2. Press **F5** to start debugging
3. Select **Debug in Teams**
4. The app will sideload in Teams

### 4. Run Without Teams Toolkit

```bash
# Start backend
npm run server:dev

# Start frontend (in another terminal)
npm run client:dev
```

## Authentication Flow (SSO + OBO)

```
1. Teams Client → tems SDK getAuthToken() → SSO Token (v1)
2. Frontend  → POST /api/auth/token { ssoToken } → Backend
3. Backend   → MSAL ConfidentialClientApplication
                 .acquireTokenOnBehalfOf(ssoToken)  → Graph Token (v2)
4. Backend   → Graph API calls with Bearer token   → Data
5. Backend   → Response                             → Frontend
```

## License

MIT

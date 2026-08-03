// Remote FinFlow API (deployed). The Fastify API exposes /api/v1/...
export const API_BASE = 'https://app-finflow.wpblockwriter.com';

// Mobile (iOS/Android) and web both talk to the remote API directly.
export const API_URL = `${API_BASE}/api/v1`;

// Local Fastify API for development against a local server.
export const LOCAL_API_URL = 'http://localhost:4000/api/v1';

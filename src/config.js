import { Platform } from 'react-native';

// For physical devices / emulators, set DEV_HOST to the dev machine's LAN IP
// (e.g. '192.168.1.20'). The web build is served same-origin by the sync
// server, so it uses a relative URL.
const DEV_HOST = 'localhost';
const SERVER_PORT = 4000;

export const API_BASE = Platform.select({
  web: '',
  default: `http://${DEV_HOST}:${SERVER_PORT}`,
});

export const API_URL = `${API_BASE}/api`;

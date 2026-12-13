import { useEffect, useState } from 'react';
import { API_BASE } from './api';

export type DeviceStatus = 'checking' | 'online' | 'offline' | 'unknown';

interface DeviceStatusResponse {
  status: DeviceStatus;
}

const DEVICE_STATUS_URL = `${API_BASE}/device/status`;
const POLL_INTERVAL_MS = 12_000;

function isDeviceStatusResponse(value: unknown): value is DeviceStatusResponse {
  if (typeof value !== 'object' || value === null || !('status' in value)) {
    return false;
  }

  const { status } = value;
  return status === 'online' || status === 'offline' || status === 'unknown';
}

export function useDeviceStatus() {
  const [status, setStatus] = useState<DeviceStatus>('checking');
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let disposed = false;
    let requestInFlight = false;
    let controller: AbortController | undefined;

    async function checkStatus() {
      if (requestInFlight) return;
      requestInFlight = true;
      controller = new AbortController();
      setStatus('checking');
      setHasError(false);

      try {
        const response = await fetch(DEVICE_STATUS_URL, {
          credentials: 'include',
          signal: controller.signal,
        });
        const payload: unknown = await response.json();

        if (!response.ok || !isDeviceStatusResponse(payload)) {
          throw new Error('Device status response could not be verified');
        }

        if (!disposed) setStatus(payload.status);
      } catch {
        if (!disposed) {
          setStatus('unknown');
          setHasError(true);
        }
      } finally {
        requestInFlight = false;
      }
    }

    void checkStatus();
    const interval = window.setInterval(() => {
      void checkStatus();
    }, POLL_INTERVAL_MS);

    return () => {
      disposed = true;
      window.clearInterval(interval);
      controller?.abort();
    };
  }, []);

  return { status, hasError };
}

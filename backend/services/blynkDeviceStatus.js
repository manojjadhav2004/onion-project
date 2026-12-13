const STATUS_URL = 'https://blynk.cloud/external/api/isHardwareConnected';
const REQUEST_TIMEOUT_MS = 5000;

async function getHardwareConnectionStatus() {
  const token = process.env.BLYNK_TOKEN;
  if (!token || !token.trim()) {
    throw new Error('BLYNK_TOKEN is not configured');
  }

  const url = new URL(STATUS_URL);
  url.searchParams.set('token', token.trim());

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
  const body = await response.text();
  console.error('[Blynk] Status HTTP:', response.status);
  console.error('[Blynk] Status response:', body);
  throw new Error(`Blynk status request failed with HTTP ${response.status}`);
}

    const result = (await response.text()).trim();
    if (result === 'true') return true;
    if (result === 'false') return false;
    throw new Error('Blynk returned an invalid hardware status response');
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('Blynk hardware status request timed out');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = { getHardwareConnectionStatus };

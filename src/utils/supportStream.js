export const subscribeSupportStream = ({
  apiUrl,
  getToken,
  onTickets,
  onConnectionChange,
}) => {
  let closed = false;
  let controller = null;
  let reconnectTimer = null;

  const processBuffer = (rawBuffer) => {
    const normalized = rawBuffer.replace(/\r\n/g, "\n");
    const frames = normalized.split("\n\n");
    const remainder = frames.pop() || "";

    for (const frame of frames) {
      if (!frame.trim() || frame.startsWith(":")) continue;
      let eventName = "message";
      const dataLines = [];
      for (const line of frame.split("\n")) {
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trim());
        }
      }
      if (eventName === "tickets" && dataLines.length > 0) {
        try {
          const parsed = JSON.parse(dataLines.join("\n"));
          if (Array.isArray(parsed?.tickets)) {
            onTickets(parsed.tickets);
          }
        } catch {
          // Ignore malformed SSE payloads.
        }
      }
    }

    return remainder;
  };

  const connect = async () => {
    if (closed || typeof fetch !== "function" || typeof TextDecoder === "undefined") {
      onConnectionChange?.("fallback");
      return;
    }

    controller = new AbortController();
    try {
      const token = await getToken();
      if (!token || closed) return;

      const response = await fetch(`${apiUrl}/support/stream`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "text/event-stream",
        },
        signal: controller.signal,
      });

      if (!response?.ok || !response.body || typeof response.body.getReader !== "function") {
        onConnectionChange?.("fallback");
        return;
      }

      onConnectionChange?.("live");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (!closed) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        buffer = processBuffer(buffer);
      }
    } catch (error) {
      if (error?.name === "AbortError" || closed) return;
      onConnectionChange?.("reconnecting");
    }

    if (!closed) {
      reconnectTimer = setTimeout(connect, 3000);
    }
  };

  connect();

  return () => {
    closed = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (controller) controller.abort();
  };
};

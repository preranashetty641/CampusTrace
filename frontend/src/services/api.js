const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message, status = 0, payload = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const headers = {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    ...options.headers,
  };

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      "Unable to reach the CampusTrace backend server (port 5000). Verify Flask is running.",
      0
    );
  }

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok || (data && data.success === false)) {
    const message =
      data?.message ||
      (!data && response.status >= 500
        ? `Backend API on port 5000 is unreachable or returned an empty HTTP ${response.status} response.`
        : `Request failed with status ${response.status}`);
    throw new ApiError(message, response.status, data);
  }

  return data;
}

export function normalizeItem(raw, type) {
  const isLost = type === "lost";
  const recordId = isLost
    ? raw.lost_item_id ?? raw.item_id ?? raw.id
    : raw.found_item_id ?? raw.item_id ?? raw.id;

  return {
    ...raw,
    recordId,
    type,
    eventDate: isLost ? raw.lost_date : raw.found_date,
    eventTime: isLost ? raw.lost_time : raw.found_time,
    displayCode: `${isLost ? "L" : "F"}-${String(recordId ?? 0).padStart(4, "0")}`,
  };
}

export const api = {
  checkHealth() {
    return request("/health");
  },

  testUsersApi() {
    return request("/api/users/test");
  },

  testItemsApi() {
    return request("/api/items/test");
  },

  registerUser({ full_name, email, password }) {
    return request("/api/users/register", {
      method: "POST",
      body: JSON.stringify({ full_name, email, password }),
    });
  },

  loginUser({ email, password }) {
    return request("/api/users/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  async getLostItems() {
    const data = await request("/api/items/lost");
    return (data.items || []).map((item) => normalizeItem(item, "lost"));
  },

  async getFoundItems() {
    const data = await request("/api/items/found");
    return (data.items || []).map((item) => normalizeItem(item, "found"));
  },

  reportLostItem(payload) {
    return request("/api/items/lost", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  reportFoundItem(payload) {
    return request("/api/items/found", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};

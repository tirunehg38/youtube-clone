import axios from "axios";

// Use a dedicated client so cookies and CSRF headers never reach the YouTube API.
const client = axios.create({
  baseURL: `${process.env.REACT_APP_API_URL || "http://localhost:5000"}/api/auth`,
  withCredentials: true,
  timeout: 15000,
});
let csrfToken;

export async function authRequest(path, method = "get", data, retry = true) {
  try {
    const write = method !== "get";
    if (write && !csrfToken) {
      csrfToken = (await client.get("/csrf")).data.csrfToken;
    }
    const response = await client.request({
      url: path, method, data,
      headers: write ? { "X-CSRF-Token": csrfToken } : {},
    });
    if (response.data.csrfToken) csrfToken = response.data.csrfToken;
    if (path === "/logout") csrfToken = undefined;
    return response.data;
  } catch (error) {
    // Session rotation in another tab or an expired session requires a new token.
    if (retry && error.response?.data?.code === "CSRF_INVALID") {
      csrfToken = undefined;
      return authRequest(path, method, data, false);
    }
    const failure = new Error(error.response?.data?.error ||
      "Cannot reach the authentication server. Check your connection and try again.");
    failure.status = error.response?.status;
    throw failure;
  }
}

export async function uploadVideo(form, onProgress, signal, retry = true) {
  try {
    if (!csrfToken) csrfToken = (await client.get("/csrf")).data.csrfToken;
    const response = await client.post("/uploads", form, {
      headers: { "X-CSRF-Token": csrfToken }, signal, timeout: 0,
      onUploadProgress: event => onProgress(event.total ? Math.round(event.loaded * 100 / event.total) : 0),
    });
    return response.data;
  } catch (error) {
    if (retry && error.response?.data?.code === "CSRF_INVALID") {
      csrfToken = undefined;
      return uploadVideo(form, onProgress, signal, false);
    }
    if (signal.aborted) throw new Error("Upload cancelled.");
    throw new Error(error.response?.data?.error || "Upload failed. Check your connection and try again.");
  }
}

export function mediaUrl(path) {
  return `${process.env.REACT_APP_API_URL || "http://localhost:5000"}${path}`;
}

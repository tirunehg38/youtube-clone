const cache = new Map();
const words = text => (text || "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
const ignored = new Set(["the", "a", "an", "and", "or", "of", "to", "in", "on", "with", "for", "official", "video", "hd", "4k", "full"]);
export function topicQuery(snippet) {
  const title = words(snippet.title).filter(word => !ignored.has(word));
  const tags = (snippet.tags || []).slice(0, 2).flatMap(words).filter(word => !ignored.has(word));
  return [...new Set([...title.slice(0, 7), ...tags])].slice(0, 10).join(" ") || snippet.channelTitle;
}
export async function loadRelatedVideos(videoId, apiKey, limit = 15, signal) {
  const key = `${videoId}:${limit}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.time < 5 * 60 * 1000) return cached.videos;
  async function request(resource, params) {
    const response = await fetch(`https://youtube.googleapis.com/youtube/v3/${resource}?${new URLSearchParams({ ...params, key: apiKey })}`, { signal });
    const data = await response.json();
    if (!response.ok || data.error) throw new Error("Related videos are unavailable. Please try again later.");
    return data.items || [];
  }
  const [current] = await request("videos", { part: "snippet", id: videoId });
  if (!current?.snippet) throw new Error("Could not find this video's topic.");
  const snippet = current.snippet;
  const query = topicQuery(snippet);
  let results = await request("search", { part: "snippet", type: "video", order: "relevance", videoEmbeddable: "true",
    q: query, maxResults: Math.min(limit + 5, 50), ...(snippet.categoryId ? { videoCategoryId: snippet.categoryId } : {}) });
  results = results.filter(item => item.id?.videoId && item.id.videoId !== videoId);
  if (!results.length && snippet.channelId) {
    results = await request("search", { part: "snippet", type: "video", channelId: snippet.channelId,
      order: "relevance", videoEmbeddable: "true", maxResults: Math.min(limit + 1, 50) });
  }
  const ids = [...new Set(results.map(item => item.id?.videoId).filter(id => id && id !== videoId))];
  if (!ids.length) return [];
  const details = await request("videos", { part: "snippet,contentDetails,statistics", id: ids.join(",") });
  const topics = new Set(words(query));
  const score = item => words(item.snippet?.title).filter(word => topics.has(word)).length + (item.snippet?.channelId === snippet.channelId ? 2 : 0);
  const videos = details.filter(item => item.id !== videoId).sort((a, b) => score(b) - score(a)).slice(0, limit);
  if (cache.size >= 50) cache.delete(cache.keys().next().value);
  cache.set(key, { time: Date.now(), videos });
  return videos;
}

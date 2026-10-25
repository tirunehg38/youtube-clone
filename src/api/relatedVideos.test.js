import { loadRelatedVideos, topicQuery } from "./relatedVideos";

afterEach(() => jest.restoreAllMocks());
const response = items => ({ ok: true, json: async () => ({ items }) });
test("recommendations query the current topic, exclude the active video and deduplicate results", async () => {
  const active = "active00001", related = "related0001";
  global.fetch = jest.fn()
    .mockResolvedValueOnce(response([{ id: active, snippet: { title: "React hooks tutorial", tags: ["React"], categoryId: "28", channelId: "channel" } }]))
    .mockResolvedValueOnce(response([{ id: { videoId: active } }, { id: { videoId: related } }, { id: { videoId: related } }]))
    .mockResolvedValueOnce(response([{ id: related, snippet: { title: "React hooks explained", channelId: "channel" } }]));
  const result = await loadRelatedVideos(active, "key");
  expect(result.map(item => item.id)).toEqual([related]);
  const search = new URL(fetch.mock.calls[1][0]);
  expect(search.searchParams.get("q")).toContain("react hooks");
  expect(search.searchParams.get("videoCategoryId")).toBe("28");
  expect(search.searchParams.get("videoEmbeddable")).toBe("true");
  expect(new URL(fetch.mock.calls[2][0]).searchParams.get("id")).toBe(related);
  await loadRelatedVideos(active, "key");
  expect(fetch).toHaveBeenCalledTimes(3);
});
test("API errors do not turn into unrelated recommendations", async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: false, json: async () => ({ error: { message: "quota" } }) });
  await expect(loadRelatedVideos("failed00001", "key")).rejects.toThrow(/unavailable/);
});
test("topic extraction preserves non-English words", () => {
  expect(topicQuery({ title: "የኢትዮጵያ ሙዚቃ Official Video" })).toBe("የኢትዮጵያ ሙዚቃ");
});

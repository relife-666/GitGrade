type GithubSearchItem = { sha: string; html_url: string; repository: { full_name: string }; commit: { message: string; author?: { date?: string }; committer?: { date?: string } } };
type GithubEvent = { id: string; type: string; created_at: string; repo: { name: string }; payload?: { commits?: { sha: string; message: string }[] } };

const headers = { Accept: "application/vnd.github+json", "User-Agent": "GitGrade/1.1 (public-learning-review)", "X-GitHub-Api-Version": "2022-11-28" };
function json(body: unknown, status = 200) { return Response.json(body, { status, headers: { "Cache-Control": "private, max-age=60" } }) }

export async function GET(request: Request) {
  const username = new URL(request.url).searchParams.get("username")?.trim().replace(/^@/, "") || "";
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/.test(username)) return json({ error: "GitHub 用户名格式不正确。" }, 400);
  try {
    const userResponse = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers });
    if (userResponse.status === 404) return json({ error: "GitHub 用户不存在。" }, 404);
    if (!userResponse.ok) {
      const limited = userResponse.status === 403 || userResponse.status === 429;
      return json({ error: limited ? "GitHub 公开接口暂时限流，请稍后重试。" : "GitHub 用户验证暂时失败，请稍后重试。" }, limited ? 429 : 502);
    }

    const user = await userResponse.json() as { login: string; avatar_url: string; html_url: string };
    const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
    const query = new URLSearchParams({ q: `author:${user.login} committer-date:>=${since}`, sort: "committer-date", order: "desc", per_page: "100" });
    const searchResponse = await fetch(`https://api.github.com/search/commits?${query}`, { headers });
    if (searchResponse.ok) {
      const search = await searchResponse.json() as { items?: GithubSearchItem[] };
      const commits = (search.items || []).map(item => ({ sha: item.sha, message: item.commit.message, repo: item.repository.full_name, createdAt: item.commit.committer?.date || item.commit.author?.date || "", url: item.html_url })).filter(commit => commit.createdAt);
      return json({ user: { login: user.login, avatarUrl: user.avatar_url, profileUrl: user.html_url }, commits, source: "search" });
    }

    // 搜索接口限流时退回公开事件流。账号已经确认存在，不能把限流误报成“用户不存在”。
    const eventsResponse = await fetch(`https://api.github.com/users/${encodeURIComponent(user.login)}/events/public?per_page=100`, { headers });
    if (eventsResponse.ok) {
      const events = await eventsResponse.json() as GithubEvent[];
      const commits = events.filter(event => event.type === "PushEvent").flatMap(event => (event.payload?.commits || []).map(commit => ({ sha: commit.sha, message: commit.message, repo: event.repo.name, createdAt: event.created_at, url: `https://github.com/${event.repo.name}/commit/${commit.sha}` })));
      return json({ user: { login: user.login, avatarUrl: user.avatar_url, profileUrl: user.html_url }, commits, source: "events", warning: "已确认账号存在；提交搜索暂时限流，当前使用公开事件流作为备用数据。" });
    }
    return json({ user: { login: user.login, avatarUrl: user.avatar_url, profileUrl: user.html_url }, commits: [], source: "events", warning: "已确认账号存在，但 GitHub 暂时未返回提交数据。请稍后刷新，不会把它误判成用户不存在。" });
  } catch {
    return json({ error: "连接 GitHub 时出现网络波动，请稍后重试；这不代表用户不存在。" }, 502);
  }
}

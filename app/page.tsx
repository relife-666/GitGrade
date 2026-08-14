"use client";

import { useEffect, useMemo, useState } from "react";

type CommitRow = { sha: string; message: string; repo: string; createdAt: string; url?: string };
type GithubResult = { user?: { login: string; avatarUrl: string; profileUrl: string }; commits?: CommitRow[]; source?: "search" | "events"; warning?: string; error?: string };
type Topic = { title: string; uses: string[]; importance: number; advice: string; commands: string[] };

const blessings = [
  "愿你今天写下的每一行代码，都比昨天更接近真正的工程能力。",
  "今天不求写得多，求每一个指针都知道自己指向哪里。",
  "别急着证明聪明，先用测试证明可靠。",
  "你的目标很远，但今天敲下的代码是真实的路。",
];

const topicRules: { match: RegExp; topic: Topic }[] = [
  { match: /pointer|指针|memory|malloc|unique_ptr|shared_ptr|ring.?buffer|cpp|c\+\+/i, topic: { title: "C++ 指针、内存与工程基础", uses: ["环形缓冲区与对象生命周期", "ROS2 零拷贝消息", "TensorRT 输入输出绑定", "CUDA 显存与异步流水线"], importance: 92, advice: "这类练习的价值不在于会解引用，而在于你能否证明所有权、生命周期与异常路径正确。下一步应补齐空指针、悬空指针、移动后状态和内存检查。", commands: ["g++ -fsanitize=address pointer_lab.cpp", "cmake --build build --config Debug", "ctest --test-dir build --output-on-failure"] } },
  { match: /ros2?|node|qos|topic|publisher|subscriber|executor/i, topic: { title: "ROS2 中间件与节点工程", uses: ["车端节点通信", "QoS 与实时调度", "生命周期管理", "推理节点封装"], importance: 90, advice: "提交已经触及车端软件骨架。下一步不要只证明消息能通，还要验证 QoS 不匹配、节点重启、超时和多线程执行器下的行为。", commands: ["ros2 topic info -v /topic", "ros2 topic hz /topic", "colcon test --event-handlers console_direct+"] } },
  { match: /torch|tensor|autograd|bevformer|pointpillar|onnx|tensorrt|cuda/i, topic: { title: "张量、感知与部署", uses: ["PointPillars 形状流", "BEVFormer 时空融合", "ONNX 图检查", "TensorRT 延迟优化"], importance: 88, advice: "这类代码必须同时讲清形状、内存布局、数值误差和延迟。下一步用断言固定每层形状，再比较导出前后的输出误差与耗时。", commands: ["python -m pytest -q", "python -m onnx.checker model.onnx", "trtexec --onnx=model.onnx --fp16"] } },
  { match: /python|numpy|generator|decorator|point.?cloud|dataset/i, topic: { title: "Python 数据处理", uses: ["点云流式加载", "数据集预处理", "训练实验编排", "自动评测脚本"], importance: 72, advice: "数据代码的价值在可复现和不悄悄复制内存。下一步补充输入异常、数组连续性、峰值内存和确定性测试。", commands: ["python -m pytest -q", "python -m cProfile main.py", "ruff check ."] } },
];

const genericTopic: Topic = { title: "工程实践", uses: ["需求拆解", "可验证实现", "测试与回归", "提交证据表达"], importance: 65, advice: "提交信息暂时不足以判断具体技术主题。代码可以小，但证据要清楚：做了什么、为什么做、如何验证、还缺什么。", commands: ["git show --stat HEAD", "git diff HEAD~1 --check", "git status --short"] };

const stages = [
  { title: "C++工程地基", keywords: /c\+\+|cpp|cmake|pointer|memory|move|ring.?buffer|指针|内存|移动语义|环形缓冲/i },
  { title: "Python数据处理", keywords: /python|numpy|generator|decorator|point.?cloud|dataset|生成器|装饰器|点云/i },
  { title: "ROS2中间件", keywords: /ros2?|qos|executor|lifecycle|publisher|subscriber|生命周期节点/i },
  { title: "PyTorch张量", keywords: /pytorch|torch|tensor|autograd|permute|view|旋转矩阵/i },
  { title: "3D感知", keywords: /pointpillar|bevformer|bev|voxel|lidar|3d.?detect|点云感知/i },
  { title: "规划与控制", keywords: /a\*|astar|lattice|planner|planning|control|mpc|pid|规划|控制/i },
  { title: "AI落地部署", keywords: /onnx|tensorrt|trtexec|quant|int8|fp16|cuda|latency|量化|部署|延迟/i },
  { title: "端到端与具身前沿", keywords: /uniad|vla|diffusion.?planner|action.?token|end.?to.?end|仿真|端到端|具身/i },
];

function shanghaiDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const get = (type: string) => parts.find(part => part.type === type)?.value || "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function shanghaiTime(value: string) {
  return new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value));
}

function inferTopic(text: string) { return topicRules.find(rule => rule.match.test(text))?.topic || genericTopic }
function analyzeStages(commits: CommitRow[]) {
  return stages.map(stage => {
    const matched = commits.filter(commit => stage.keywords.test(`${commit.repo} ${commit.message}`));
    const repos = new Set(matched.map(commit => commit.repo)).size;
    const descriptive = matched.filter(commit => commit.message.trim().length >= 12).length;
    return { ...stage, count: matched.length, repos, score: Math.min(100, matched.length * 10 + repos * 6 + descriptive * 2) };
  });
}

export default function Home() {
  const [signed, setSigned] = useState(false);
  const [checkinTotal, setCheckinTotal] = useState(0);
  const [username, setUsername] = useState("relife-666");
  const [draft, setDraft] = useState("relife-666");
  const [commits, setCommits] = useState<CommitRow[]>([]);
  const [loadState, setLoadState] = useState<"idle" | "loading" | "loaded" | "error">("idle");
  const [apiWarning, setApiWarning] = useState("");
  const [tab, setTab] = useState("today");
  const [streak, setStreak] = useState(0);
  const [tone, setTone] = useState("狠话");

  useEffect(() => {
    const savedUser = localStorage.getItem("github-user") || "relife-666";
    setUsername(savedUser); setDraft(savedUser);
    setSigned(localStorage.getItem("signed-date") === shanghaiDate());
    setCheckinTotal(Number(localStorage.getItem("checkin-total") || 0));
    setStreak(Number(localStorage.getItem("zero-streak") || 0));
  }, []);

  async function loadGithub(name = username) {
    const cleanName = name.trim().replace(/^@/, "");
    if (!cleanName) return;
    setLoadState("loading"); setApiWarning("");
    try {
      const response = await fetch(`/api/github?username=${encodeURIComponent(cleanName)}`, { cache: "no-store" });
      const data: GithubResult = await response.json();
      if (response.status === 404) throw new Error("这个 GitHub 公开用户确实不存在，请检查拼写。");
      if (!response.ok || !data.user) throw new Error(data.error || "GitHub 暂时没有响应，请稍后再试；这不代表用户不存在。");
      const rows = data.commits || [];
      setCommits(rows); setUsername(data.user.login); setDraft(data.user.login); setApiWarning(data.warning || ""); setLoadState("loaded");
      localStorage.setItem("github-user", data.user.login);

      const today = shanghaiDate();
      const todayCount = rows.filter(commit => shanghaiDate(new Date(commit.createdAt)) === today).length;
      const weekday = !["周六", "周日"].includes(new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", weekday: "short" }).format(new Date()));
      const evaluatedDate = localStorage.getItem("zero-streak-date");
      if (todayCount === 0 && weekday && evaluatedDate !== today) {
        const next = streak + 1; setStreak(next);
        localStorage.setItem("zero-streak", String(next)); localStorage.setItem("zero-streak-date", today);
      } else if (todayCount > 0) {
        setStreak(0); localStorage.setItem("zero-streak", "0"); localStorage.setItem("zero-streak-date", today);
      }
    } catch (error) {
      setLoadState("error"); setCommits([]); setApiWarning(error instanceof Error ? error.message : "读取失败，请稍后重试。");
    }
  }

  const todayCommits = useMemo(() => { const today = shanghaiDate(); return commits.filter(commit => shanghaiDate(new Date(commit.createdAt)) === today) }, [commits]);
  const yesterdayCommits = useMemo(() => { const yesterday = shanghaiDate(new Date(Date.now() - 86400000)); return commits.filter(commit => shanghaiDate(new Date(commit.createdAt)) === yesterday) }, [commits]);
  const report = useMemo(() => {
    const messages = todayCommits.map(commit => `${commit.repo} ${commit.message}`).join(" ");
    const count = todayCommits.length;
    const repos = new Set(todayCommits.map(commit => commit.repo)).size;
    const descriptive = todayCommits.filter(commit => commit.message.trim().length >= 12).length;
    return { topic: inferTopic(messages), count, repos, descriptive, score: count === 0 ? 0 : Math.min(96, 42 + count * 9 + repos * 5 + descriptive * 3), effort: count === 0 ? 0 : Math.min(100, count * 12 + repos * 8 + descriptive * 4) };
  }, [todayCommits]);
  const routeAnalysis = useMemo(() => analyzeStages(commits), [commits]);
  const firstIncomplete = routeAnalysis.findIndex(stage => stage.score < 60);
  const currentStage = firstIncomplete === -1 ? 7 : firstIncomplete;
  const roast = streak >= 5 ? "五个工作日，零证据。你的目标呢？你的诺言呢？别再拿“准备学习”冒充学习。今晚先完成 30 分钟恢复任务，把第一份代码证据交出来。" : streak >= 2 ? "目标不会因为你收藏了课程就靠近。连续几天零提交，你正在亲手把当年的豪情壮志变成一句空话。" : "你当年的豪情壮志呢？今天为什么连一个可验证的进步都没有？先提交最小实现，再谈远方。";

  function checkIn() {
    if (!signed) { const next = checkinTotal + 1; setCheckinTotal(next); localStorage.setItem("checkin-total", String(next)) }
    setSigned(true); localStorage.setItem("signed-date", shanghaiDate());
  }

  return <main className="app-shell">
    <header className="topbar"><div><span className="brand-dot" />百万码力</div><span className="time-pill">工作日 22:00 评分</span></header>
    {tab === "today" && <>
      {!signed ? <section className="checkin hero-card"><div className="sun">☀</div><p className="eyebrow">第 {checkinTotal + 1} 次签到</p><h1>今天，也别让目标<br/>只停留在嘴上。</h1><button onClick={checkIn}>按住初心 · 今日签到</button><small>签到后领取今日祝福</small></section> : <section className="blessing hero-card"><p className="eyebrow">今日已签到 · 累计 {checkinTotal} 次</p><h1>“{blessings[new Date().getDay() % blessings.length]}”</h1><div className="sparkline">✦　✦　✦</div></section>}
      <section className="github-strip"><div><b>@{username}</b><span>{loadState === "loading" ? "正在确认账号并读取公开提交…" : loadState === "loaded" ? `已确认公开用户 · 今日 ${report.count} 个 commit` : loadState === "error" ? "读取失败，可再次重试" : "等待读取公开 GitHub 数据"}</span></div><button className="ghost" disabled={loadState === "loading"} onClick={() => loadGithub()}>{loadState === "loading" ? "读取中" : "今日刷新"}</button></section>
      {apiWarning && <p className={`api-note ${loadState === "error" ? "error" : ""}`}>{apiWarning}</p>}
      {loadState === "idle" && <section className="pending-card"><p className="eyebrow">尚未评分</p><h2>先读取真实提交，再开口评价。</h2><p>点击“今日刷新”。没有证据时不会编造学习主题、老师点评或路线进度。</p></section>}
      {loadState === "loaded" && report.count === 0 && <section className="roast-card"><p className="eyebrow">今日批斗 · 零提交</p><div className="zero-mark">0</div><h2>今天没有代码证据，其他点评全部取消。</h2>{yesterdayCommits.length > 0 && <div className="prior-evidence"><b>没有漏检：昨日读取到 {yesterdayCommits.length} 个 commit</b><span>{Array.from(new Set(yesterdayCommits.map(commit => commit.repo))).join("、")}</span><small>最近一条：{shanghaiTime(yesterdayCommits[0].createdAt)} · {yesterdayCommits[0].message}。昨日证据不计入今日分。</small></div>}<p>{roast}</p><div className="recovery"><b>最低恢复动作</b><span>选一个 30 分钟小任务 → 手敲实现 → 跑通测试 → 提交公开仓库</span></div></section>}
      {loadState === "loaded" && report.count > 0 && <>
        <section className="score-card"><div className="score-ring" style={{"--score": `${report.score * 3.6}deg`} as React.CSSProperties}><div><strong>{report.score}</strong><span>/100</span></div></div><div className="score-copy"><p className="eyebrow">今日工程成长分</p><h2>{report.score >= 85 ? "证据够硬，继续冲" : "有行动，还需补强"}</h2><p>{report.count === 1 ? "照这个证据密度，年薪百万大概会在一百年后准时抵达。补测试、补边界、补解释。" : report.score >= 85 ? "不是代码多，是今天的工程证据开始够硬。年薪百万第一次显得不再像一句口号。" : "今天不是白忙，但离能独立扛系统还有距离。把正常路径变成边界完整、测试可信的工程实现。"}</p></div></section>
        <section className="million-card"><div className="million-head"><div><p className="eyebrow">今日百万能力推进值</p><h2>基于提交证据 <em>{report.effort}%</em></h2></div><div className="level">L{Math.max(1, Math.floor(report.score / 15))}</div></div><div className="meter"><i style={{width:`${report.effort}%`}}/></div><div className="axis"><span>{report.count} 个 commit</span><span>{report.repos} 个仓库</span><span>{report.descriptive} 条有效说明</span></div><p className="disclaimer">按今天真实公开提交动态计算，不预设固定能力值；它是娱乐性成长指标，不是薪资承诺。</p></section>
        <section className="topic-card"><div className="importance"><strong>{report.topic.importance}%</strong><span>今日工作重要度</span></div><div><p className="eyebrow">根据提交内容推断</p><h2>{report.topic.title}</h2><div className="chips">{report.topic.uses.map(value => <span key={value}>{value}</span>)}</div></div></section>
        <section className="teacher-card"><div className="teacher-head"><span>架构师老师点评</span><b>{tone}模式</b></div><p>{report.topic.advice}</p><div className="commands">{report.topic.commands.map(command => <code key={command}>{command}</code>)}</div></section>
      </>}
    </>}
    {tab === "evidence" && <section className="page"><p className="eyebrow">今日证据</p><h1>提交不是数量，是你兑现目标的凭证</h1>{loadState === "idle" ? <div className="empty"><p>请先在“今日”页面读取 GitHub。</p></div> : todayCommits.length ? todayCommits.map(commit => <article className="commit" key={`${commit.repo}-${commit.sha}`}><b>{commit.repo}</b><p>{commit.message}</p><code>{shanghaiTime(commit.createdAt)} · {commit.sha.slice(0, 7)}</code></article>) : <><div className="empty"><strong>0</strong><p>今天没有公开提交。没有证据，就没有伪造的学习点评。</p></div>{yesterdayCommits.length > 0 && <><p className="eyebrow prior-title">昨日已读取 · 不计入今日分</p>{yesterdayCommits.map(commit => <article className="commit prior" key={`${commit.repo}-${commit.sha}`}><b>{commit.repo}</b><p>{commit.message}</p><code>{shanghaiTime(commit.createdAt)} · {commit.sha.slice(0, 7)}</code></article>)}</>}</>}</section>}
    {tab === "road" && <section className="page"><p className="eyebrow">八阶段路线 · 近90天公开证据</p>{loadState !== "loaded" ? <><h1>尚未分析路线进度</h1><div className="empty"><p>先读取 GitHub，路线数字才会出现。</p></div></> : <><h1>当前建议聚焦：阶段 {currentStage + 1} · {routeAnalysis[currentStage]?.title}</h1><p className="route-note">百分比是提交信息匹配出的“证据充分度”，不是预设完成度。没有匹配证据就是 0。</p>{routeAnalysis.map((stage, index) => <div className={`stage ${index === currentStage ? "active" : ""}`} key={stage.title}><b>{String(index + 1).padStart(2, "0")}</b><span>{stage.title}<small>{stage.count ? `${stage.count} 条相关提交 · ${stage.repos} 个仓库` : "暂无可分析证据"}</small></span><i>{stage.score}%</i></div>)}</>}</section>}
    {tab === "settings" && <section className="page"><p className="eyebrow">监督设置</p><h1>让老师够狠，但不伤人</h1><label>公开 GitHub 用户名<input value={draft} onChange={event => setDraft(event.target.value)} placeholder="无需密码"/></label><label>训导强度<select value={tone} onChange={event => setTone(event.target.value)}><option>严格</option><option>狠话</option><option>极限督战</option></select></label><div className="rule"><b>自动评分</b><span>周一至周五 · 北京时间 22:00</span></div><div className="rule"><b>零提交</b><span>只显示批斗，不生成学习点评</span></div><div className="rule"><b>路线进度</b><span>按近90天公开提交动态分析</span></div><button className="primary" onClick={() => loadGithub(draft)}>保存并读取公开提交</button><p className="security">安全规则：本应用永不索取或保存 GitHub 密码。</p></section>}
    <nav><button className={tab === "today" ? "on" : ""} onClick={() => setTab("today")}>⌂<span>今日</span></button><button className={tab === "evidence" ? "on" : ""} onClick={() => setTab("evidence")}>⌘<span>证据</span></button><button className={tab === "road" ? "on" : ""} onClick={() => setTab("road")}>◫<span>路线</span></button><button className={tab === "settings" ? "on" : ""} onClick={() => setTab("settings")}>⚙<span>我的</span></button></nav>
  </main>;
}

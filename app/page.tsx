"use client";

import { useEffect, useMemo, useState } from "react";

type EventRow = { id: string; repo: { name: string }; type: string; created_at: string; payload?: { commits?: { sha: string; message: string }[] } };

const blessings = [
  "愿你今天写下的每一行代码，都比昨天更接近真正的工程能力。",
  "今天不求写得多，求每一个指针都知道自己指向哪里。",
  "别急着证明聪明，先用测试证明可靠。",
  "你的目标很远，但今天敲下的代码是真实的路。",
];

const futureMap: Record<string, { title: string; uses: string[]; importance: number }> = {
  pointer: { title: "指针与内存", uses: ["环形缓冲区与对象生命周期", "ROS2 零拷贝消息", "TensorRT 输入输出绑定", "CUDA 显存与异步流水线"], importance: 92 },
  python: { title: "Python 数据管线", uses: ["点云流式加载", "数据集预处理", "训练实验编排", "自动评测脚本"], importance: 72 },
  ros: { title: "ROS2 中间件", uses: ["车端节点通信", "QoS 与实时调度", "生命周期管理", "推理节点封装"], importance: 90 },
  torch: { title: "PyTorch 张量", uses: ["3D感知模型", "autograd 验证", "BEV 特征建模", "ONNX 模型导出"], importance: 84 },
};

// 根据当天 commit message 推断主要学习主题。
// 第一版只使用可解释的关键词规则，避免把娱乐性质的评分包装成精确的职业判断。
function inferTopic(messages: string) {
  const t = messages.toLowerCase();
  if (/pointer|指针|memory|malloc|unique_ptr|shared_ptr/.test(t)) return futureMap.pointer;
  if (/ros|node|qos|topic|publisher/.test(t)) return futureMap.ros;
  if (/torch|tensor|autograd|model|onnx/.test(t)) return futureMap.torch;
  return futureMap.python;
}

export default function Home() {
  const [signed, setSigned] = useState(false);
  const [username, setUsername] = useState("relife-666");
  const [draft, setDraft] = useState("");
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState("today");
  const [streak, setStreak] = useState(0);
  const [tone, setTone] = useState("狠话");

  useEffect(() => {
    setSigned(localStorage.getItem("signed-date") === new Date().toDateString());
    setUsername(localStorage.getItem("github-user") || "relife-666");
    setStreak(Number(localStorage.getItem("zero-streak") || 0));
  }, []);

  async function loadGithub(name = username) {
    if (!name.trim()) return;
    setLoading(true);
    try {
      // 公开仓库只需 GitHub 用户名，不索取、不保存账号密码或访问令牌。
      const response = await fetch(`https://api.github.com/users/${encodeURIComponent(name.trim())}/events/public?per_page=100`, { headers: { Accept: "application/vnd.github+json" } });
      if (!response.ok) throw new Error("未找到用户");
      const rows: EventRow[] = await response.json();
      setEvents(rows); setUsername(name.trim()); localStorage.setItem("github-user", name.trim());
      const today = new Date().toISOString().slice(0, 10);
      const count = rows.filter(e => e.type === "PushEvent" && e.created_at.startsWith(today)).length;
      if (count === 0) { const n = streak + 1; setStreak(n); localStorage.setItem("zero-streak", String(n)); }
      else { setStreak(0); localStorage.setItem("zero-streak", "0"); }
    } catch { alert("没有找到这个公开 GitHub 用户，请检查用户名。无需输入密码。"); }
    finally { setLoading(false); }
  }

  // 评分是首版娱乐性启发式指标。后续版本会加入文件 diff、测试覆盖和阶段证据。
  const report = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const pushes = events.filter(e => e.type === "PushEvent" && e.created_at.startsWith(today));
    const commits = pushes.flatMap(e => (e.payload?.commits || []).map(c => ({ ...c, repo: e.repo.name })));
    const messages = commits.map(c => c.message).join(" ");
    const topic = inferTopic(messages);
    const count = commits.length;
    const score = count === 0 ? 24 : Math.min(96, 48 + count * 9 + (messages.length > 80 ? 8 : 0));
    const effort = count === 0 ? 3 : Math.min(98, 28 + count * 13);
    return { pushes, commits, topic, score, effort };
  }, [events]);

  // “狠话”只针对当日学习行为，不攻击人格，并随连续零提交工作日递进。
  const roast = report.commits.length === 0
    ? streak >= 5 ? "五个工作日，零证据。你的目标呢？你的诺言呢？别再拿‘准备学习’冒充学习。今晚先完成30分钟恢复任务，把第一份代码证据交出来。"
    : streak >= 2 ? "目标不会因为你收藏了课程就靠近。连续几天零提交，你正在亲手把当年的豪情壮志变成一句空话。"
    : "你当年的豪情壮志呢？今天为什么连一个可验证的进步都没有？先提交最小实现，再谈远方。"
    : report.commits.length <= 1 ? "照这个证据密度，年薪百万大概会在一百年后准时抵达。别急着感动自己：补测试、补边界、补解释。"
    : report.score >= 85 ? "不是代码多，是今天的工程证据开始够硬。年薪百万第一次显得不再像一句口号。"
    : "今天不是白忙，但离‘能独立扛系统’还有距离。把正常路径变成边界完整、测试可信的工程实现。";

  function checkIn() { setSigned(true); localStorage.setItem("signed-date", new Date().toDateString()); }

  return (
    <main className="app-shell">
      <header className="topbar"><div><span className="brand-dot" />百万码力</div><span className="time-pill">工作日 22:00 评分</span></header>
      {tab === "today" && <>
        {!signed ? <section className="checkin hero-card"><div className="sun">☀</div><p className="eyebrow">DAY {Math.max(1, streak + 18)}</p><h1>今天，也别让目标<br/>只停留在嘴上。</h1><button onClick={checkIn}>按住初心 · 今日签到</button><small>签到后领取今日祝福</small></section>
        : <section className="blessing hero-card"><p className="eyebrow">今日已签到 · 连续 18 个学习日</p><h1>“{blessings[new Date().getDay() % blessings.length]}”</h1><div className="sparkline">✦　✦　✦</div></section>}

        <section className="github-strip">
          <div><b>{username ? `@${username}` : "连接公开 GitHub"}</b><span>{loading ? "正在读取今日提交…" : username ? `${report.commits.length} 个今日 commit` : "只需用户名，不要密码"}</span></div>
          {!username ? <form onSubmit={e => {e.preventDefault(); loadGithub(draft)}}><input value={draft} onChange={e=>setDraft(e.target.value)} placeholder="GitHub 用户名"/><button>连接</button></form> : <button className="ghost" onClick={()=>loadGithub()}>刷新</button>}
        </section>

        <section className="score-card">
          <div className="score-ring" style={{"--score": `${report.score * 3.6}deg`} as React.CSSProperties}><div><strong>{report.score}</strong><span>/100</span></div></div>
          <div className="score-copy"><p className="eyebrow">今日工程成长分</p><h2>{report.score >= 85 ? "证据够硬，继续冲" : report.commits.length ? "有行动，还需补强" : "零提交警报"}</h2><p>{roast}</p></div>
        </section>

        <section className="million-card"><div className="million-head"><div><p className="eyebrow">百万年薪能力距离</p><h2>今天缩短了 <em>{report.effort / 10}%</em></h2></div><div className="level">L{Math.max(1, Math.floor(report.score / 15))}</div></div><div className="meter"><i style={{width:`${report.effort}%`}}/></div><div className="axis"><span>工程基础 68</span><span>测试习惯 42</span><span>部署能力 18</span></div><p className="disclaimer">这是能力差距指标，不是薪资承诺。真正值钱的是可复现、可测量、可解释的工程证据。</p></section>

        <section className="topic-card"><div className="importance"><strong>{report.topic.importance}%</strong><span>今日工作重要度</span></div><div><p className="eyebrow">今天学的东西，以后用在哪里？</p><h2>{report.topic.title}</h2><div className="chips">{report.topic.uses.map(v=><span key={v}>{v}</span>)}</div></div></section>

        <section className="teacher-card"><div className="teacher-head"><span>架构师老师点评</span><b>{tone}模式</b></div><p>如果你今天练的是指针，重点不只是“能解引用”。车端工程里它会直接影响缓冲区所有权、消息生命周期、TensorRT binding 和 CUDA 异步内存。下一步请补：空指针、悬空指针、移动后状态和 ASan 验证。</p><div className="commands"><code>g++ -fsanitize=address pointer_lab.cpp</code><code>valgrind --leak-check=full ./a.out</code><code>ctest --test-dir build</code></div></section>
      </>}

      {tab === "evidence" && <section className="page"><p className="eyebrow">今日证据</p><h1>提交不是数量，是你兑现目标的凭证</h1>{report.commits.length ? report.commits.map(c=><article className="commit" key={c.sha}><b>{c.repo}</b><p>{c.message}</p><code>{c.sha.slice(0,7)}</code></article>) : <div className="empty"><strong>0</strong><p>今天还没有公开提交。22:00 到点，借口不会被计入分数。</p></div>}</section>}
      {tab === "road" && <section className="page"><p className="eyebrow">八阶段路线</p><h1>你现在位于：阶段1 · C++工程地基</h1>{["C++工程地基","Python数据处理","ROS2中间件","PyTorch张量","3D感知","规划与控制","AI部署","端到端与VLA"].map((v,i)=><div className={`stage ${i===0?"active":""}`} key={v}><b>0{i+1}</b><span>{v}</span><i>{i===0?"34%":"未解锁"}</i></div>)}</section>}
      {tab === "settings" && <section className="page"><p className="eyebrow">监督设置</p><h1>让老师够狠，但不伤人</h1><label>公开 GitHub 用户名<input value={draft || username} onChange={e=>setDraft(e.target.value)} placeholder="无需密码"/></label><label>训导强度<select value={tone} onChange={e=>setTone(e.target.value)}><option>严格</option><option>狠话</option><option>极限督战</option></select></label><div className="rule"><b>自动评分</b><span>周一至周五 · 北京时间 22:00</span></div><div className="rule"><b>零提交</b><span>按连续缺席天数递进训导</span></div><div className="rule"><b>低质量提交</b><span>阴阳提醒，不按行数盲目奖励</span></div><button className="primary" onClick={()=>loadGithub(draft || username)}>保存并读取公开提交</button><p className="security">安全规则：本应用永不索取或保存 GitHub 密码。</p></section>}

      <nav><button className={tab==="today"?"on":""} onClick={()=>setTab("today")}>⌂<span>今日</span></button><button className={tab==="evidence"?"on":""} onClick={()=>setTab("evidence")}>⌘<span>证据</span></button><button className={tab==="road"?"on":""} onClick={()=>setTab("road")}>◫<span>路线</span></button><button className={tab==="settings"?"on":""} onClick={()=>setTab("settings")}>⚙<span>我的</span></button></nav>
    </main>
  );
}

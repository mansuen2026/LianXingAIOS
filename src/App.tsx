import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import "./App.css";
import { ApprovalCenter } from "./approval/ApprovalCenter";
import { useAgents } from "./agents/useAgents";
import { AvatarRenderer } from "./avatar/AvatarRenderer";
import { useAvatar } from "./avatar/useAvatar";
import { useProjectIntelligence } from "./codex/useProjectIntelligence";
import { useCodexExecution } from "./codex/useCodexExecution";
import { CodexExecutionService } from "./codex/CodexExecutionService";
import { useCommandCenter } from "./command-center/useCommandCenter";
import type { HealthLevel } from "./command-center/CommandCenterTypes";
import { useConversation } from "./conversation/useConversation";
import { useContinuousConversation } from "./conversation/session/useContinuousConversation";
import type { ChatMessage } from "./providers/types";
import { ProviderFactory } from "./providers/ProviderFactory";
import { useProactive } from "./proactive/useProactive";
import type { ProjectSnapshot } from "./project/ProjectTypes";
import { useProject } from "./project/useProject";
import { navigationItems } from "./navigation/Navigation";
import { useNavigation } from "./navigation/NavigationContext";
import { NavigationMenu } from "./navigation/NavigationMenu";
import { NavigationProvider } from "./navigation/NavigationProvider";
import { AppStateProvider } from "./state/AppStateProvider";
import { useAppState } from "./state/useAppState";
import { useTools } from "./tools/useTools";
import { useWakeWord } from "./wakeword/useWakeWord";
import { useWorkflow } from "./workflow/useWorkflow";
import { useSettings } from "./settings/useSettings";
import { ProviderSettings } from "./settings/ProviderSettings";
import { VoiceSettings } from "./settings/VoiceSettings";
import { TtsSettings } from "./settings/TtsSettings";
import { CodexSettings } from "./settings/CodexSettings";
import { ProjectSettings } from "./settings/ProjectSettings";
import { MemorySettings } from "./settings/MemorySettings";
import { SystemInformation } from "./settings/SystemInformation";

interface WorkspaceContentProps {
  messages: readonly ChatMessage[];
  error: string | null;
  speak: (text: string) => void;
  projects: readonly ProjectSnapshot[];
  projectsLoading: boolean;
  projectsError: string | null;
  avatar: ReturnType<typeof useAvatar>;
  commandCenter: ReturnType<typeof useCommandCenter>;
  settings: ReturnType<typeof useSettings>;
  wakeWord: ReturnType<typeof useWakeWord>;
}

function WorkspaceContent({ messages, error, speak, projects, projectsLoading, projectsError, avatar, commandCenter, settings, wakeWord }: WorkspaceContentProps) {
  const { currentWorkspace } = useNavigation();

  if (currentWorkspace === "dashboard") {
    return <CommandCenterDashboard commandCenter={commandCenter} />;
  }

  if (currentWorkspace === "chat") {
    return (
      <div className="chat-page">
        <div className="panel-heading conversation-heading">
          <div>
            <span className="eyebrow">Assistant</span>
            <h2>Conversation</h2>
          </div>
          <AvatarRenderer
            assets={avatar.assets}
            state={avatar.state}
            emotion={avatar.emotion}
            isBlinking={avatar.isBlinking}
            animationEnabled={avatar.animationEnabled}
          />
        </div>
        <div className="messages" aria-live="polite">
          {messages.length === 0 && (
            <p className="empty-conversation">Send a message to start the conversation.</p>
          )}
          {messages.map((message, index) => (
            <div
              className={`message ${message.role === "user" ? "message-user" : "message-assistant"}`}
              key={`${message.role}-${index}`}
            >
              <div>
                <div className="message-meta">
                  <span className="message-author">{message.role === "user" ? "You" : "LianXing"}</span>
                  {message.role === "assistant" && (
                    <button
                      className="speaker-button"
                      type="button"
                      aria-label="Speak this assistant message"
                      onClick={() => speak(message.content)}
                    >
                      Speak
                    </button>
                  )}
                </div>
                <p>{message.content}</p>
              </div>
            </div>
          ))}
          {error && <p className="chat-error" role="alert">{error}</p>}
        </div>
      </div>
    );
  }
  if (currentWorkspace === "settings") return <SystemControlCenter settings={settings} wakeWord={wakeWord} />;

  if (currentWorkspace === "projects") {
    return (
      <div className="project-dashboard">
        <div className="panel-heading">
          <span className="eyebrow">Local workspace</span>
          <h2>Projects</h2>
        </div>
        <ProjectIntelligenceView />
        <CodexExecutionPanel />
        {projectsLoading && <p className="project-empty">Loading projects...</p>}
        {projectsError && <p className="chat-error" role="alert">{projectsError}</p>}
        {!projectsLoading && !projectsError && projects.length === 0 && (
          <p className="project-empty">No projects yet.</p>
        )}
        <div className="project-grid">
          {projects.map(({ project, health, progress, milestones, recommendations }) => (
            <article className="project-card" key={project.id}>
              <div className="project-card-heading">
                <h3>{project.name}</h3>
                <span className={`project-health health-${health}`}>{health}</span>
              </div>
              <p>{project.description || project.status}</p>
              <div className="project-progress" aria-label={`${Math.round(progress.overallProgress)} percent complete`}>
                <span style={{ width: `${progress.overallProgress}%` }} />
              </div>
              <small>{Math.round(progress.overallProgress)}% complete / {milestones.length} milestones</small>
              {recommendations[0] && (
                <div className="project-recommendation">
                  <strong>{recommendations[0].title}</strong>
                  <p>{recommendations[0].reason}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    );
  }

  const workspaceLabel = navigationItems.find(
    ({ workspace }) => workspace === currentWorkspace,
  )?.label;

  return (
    <div className="placeholder-page">
      <span className="eyebrow">{workspaceLabel}</span>
      <h2>Coming Soon</h2>
    </div>
  );
}

function SystemControlCenter({ settings, wakeWord }: { settings: ReturnType<typeof useSettings>; wakeWord: ReturnType<typeof useWakeWord> }) {
  const [query, setQuery] = useState(""); const snapshot = settings.snapshot;
  if (!snapshot) return <div className="settings-center"><h2>System Control Center</h2><button type="button" onClick={() => void settings.refresh()}>Refresh</button><p>{settings.error ?? "Loading system settings..."}</p></div>;
  const matches = (name:string) => !query.trim() || name.toLowerCase().includes(query.trim().toLowerCase());
  return <div className="settings-center"><div className="panel-heading"><div><span className="eyebrow">Configuration</span><h2>System Control Center</h2></div><button type="button" onClick={() => void settings.refresh()} disabled={settings.loading}>Manual Refresh</button></div><input type="search" value={query} onChange={(event)=>setQuery(event.target.value)} placeholder="Search settings" aria-label="Search settings" />{settings.error&&<span role="alert">{settings.error}</span>}<div className="settings-grid">{matches("chat provider")&&<ProviderSettings value={snapshot.chat} onChange={settings.setChatProvider}/>} {matches("speech recognition whisper")&&<VoiceSettings value={snapshot.voice} onChange={settings.setSttProvider}/>} {matches("wake word microphone")&&<WakeWordSettings wakeWord={wakeWord}/>} {matches("speech playback tts")&&<TtsSettings value={snapshot.tts} onChange={settings.setTtsPreferences} onTest={settings.testTts}/>} {matches("codex")&&<CodexSettings value={snapshot.codex} onRefresh={settings.refresh}/>} {matches("project root repository")&&<ProjectSettings value={snapshot.project} onApprove={settings.approveRoot} onClear={settings.clearRoot}/>} {matches("memory")&&<MemorySettings value={snapshot.memory} onClear={settings.clearMockMemory}/>} {matches("system information")&&<SystemInformation value={snapshot.system}/>} {matches("diagnostics health")&&<article className="settings-card"><h3>Diagnostics</h3>{snapshot.diagnostics.map((item)=><span key={item.id}><strong>{item.name}: {item.status}</strong> — {item.detail}</span>)}</article>}</div><span>Last refreshed: {snapshot.refreshedAt ?? "Never"}</span></div>;
}

function WakeWordSettings({ wakeWord }: { wakeWord: ReturnType<typeof useWakeWord> }) {
  return <article className="settings-card">
    <h3>Local Wake Word</h3>
    <label><span>Enable wake word</span><input type="checkbox" checked={wakeWord.isEnabled} onChange={(event) => event.target.checked ? void wakeWord.enable() : void wakeWord.disable()} /></label>
    <span>Wake phrase: 憐星</span>
    <label><span>Sensitivity: {Math.round(wakeWord.config.sensitivity * 100)}%</span><input type="range" min="50" max="95" value={Math.round(wakeWord.config.sensitivity * 100)} onChange={(event) => void wakeWord.configure({ sensitivity: Number(event.target.value) / 100 })} /></label>
    <label><span>Microphone device</span><select value="default" disabled><option value="default">System default microphone</option></select></label>
    <span>Health: {wakeWord.health?.healthy ? "Available" : wakeWord.health?.message ?? "Not checked"}</span>
    <span>State: {wakeWord.state}</span>
    <button type="button" onClick={() => void wakeWord.test()} disabled={!wakeWord.health?.healthy}>Test wake word</button>
    {wakeWord.error && <span role="alert">{wakeWord.error}</span>}
  </article>;
}

function CommandCenterDashboard({ commandCenter }: { commandCenter: ReturnType<typeof useCommandCenter> }) {
  const snapshot = commandCenter.snapshot;
  if (!snapshot) return <div className="command-center-empty">{commandCenter.loading ? "Loading Command Center..." : "Command Center is unavailable."}</div>;
  const { project, conversation, approvals, execution, memory, voice, health, attention } = snapshot;
  return (
    <div className="command-center">
      <div className="command-center-header">
        <div><span className="eyebrow">Home</span><h2>Project Command Center</h2><small>Updated {formatTimestamp(snapshot.refreshedAt)}</small></div>
        <button type="button" onClick={() => void commandCenter.refresh()} disabled={commandCenter.loading}>{commandCenter.loading ? "Refreshing" : "Refresh"}</button>
      </div>
      <div className="command-center-grid">
        <CommandCard title="Current Project" level={project.overallHealth}>
          <strong>{project.name}</strong><span>{project.approvedRoot ?? "No approved root"}</span><span>{project.repository}{project.branch ? ` / ${project.branch}` : ""}</span><span>Task: {project.currentTask ?? "Unknown"}</span><span>Last activity: {formatTimestamp(project.lastActivity)}</span>
        </CommandCard>
        <CommandCard title="Project Health" level={project.overallHealth}>
          <span>Build: {project.buildStatus}</span><span>Tests: {project.testStatus}</span><span>Files: {project.fileCount ?? "Unknown"}</span><span>Warnings: {project.warnings.length}</span>
        </CommandCard>
        <CommandCard title="Active Conversation" level={conversation.state === "error" ? "warning" : "healthy"}>
          <span>Provider: {conversation.provider}</span><span>State: {conversation.state}</span><span>Session: {shortId(conversation.sessionId)}</span><span>Messages: {conversation.messageCount}</span><span>Last interaction: {formatTimestamp(conversation.lastInteraction)}</span>
        </CommandCard>
        <CommandCard title="Pending Approvals" level={approvals.pendingCount ? "warning" : "healthy"}>
          <strong>{approvals.pendingCount}</strong><span>Highest risk: {approvals.highestRisk ?? "None"}</span><span>Next expiry: {formatCountdown(approvals.nextExpiry)}</span><button type="button" onClick={() => document.querySelector(".approval-center")?.scrollIntoView({ block: "start" })}>View Approvals</button>
        </CommandCard>
        <CommandCard title="Running Codex Tasks" level={["failed","timed_out"].includes(execution.state) ? "warning" : "healthy"}>
          <strong>{execution.state}</strong><span>{execution.currentTitle ?? "No active task"}</span><span>Elapsed: {formatDuration(execution.elapsedMs)}</span><span>Cancel available: {execution.cancelAvailable ? "Yes, in Projects" : "No"}</span><span>Last completed: {execution.lastCompletedTitle ?? "None"}</span>
        </CommandCard>
        <CommandCard title="Memory Status" level={memory.health}>
          <span>Provider: {memory.provider}</span><span>Health: {memory.health}</span><span>Stored entries: {memory.storedEntries ?? "Unknown"}</span><span>Last update: {formatTimestamp(memory.lastUpdate)}</span>
        </CommandCard>
        <CommandCard title="Voice Status" level={voice.whisper}>
          <span>Microphone: {voice.microphone}</span><span>STT provider: {voice.sttProvider}</span><span>Whisper: {voice.whisper}</span><span>Recording: {voice.recordingStatus}</span>
        </CommandCard>
        <CommandCard title="AI Health" level={health.some(item => item.status === "offline") ? "warning" : "healthy"}>
          {health.map(item => <span key={item.name}><i className={`command-health-dot ${item.status}`} />{item.name}: {item.status}</span>)}
        </CommandCard>
        <CommandCard title="Attention Required" level={attention.some(item => item.priority === "critical") ? "offline" : attention.length ? "warning" : "healthy"}>
          {attention.length === 0 && <span>Nothing needs attention.</span>}{attention.map(item => <div className="attention-item" key={item.id}><strong>{item.title}</strong><span>{item.detail}</span></div>)}
        </CommandCard>
      </div>
      {snapshot.errors.length > 0 && <small className="command-center-errors">Some status sources are unavailable: {snapshot.errors.join(", ")}</small>}
    </div>
  );
}

function CommandCard({ title, level, children }: { title: string; level: HealthLevel; children: ReactNode }) {
  return <section className={`command-card level-${level}`}><div className="command-card-title"><h3>{title}</h3><span>{level}</span></div><div className="command-card-content">{children}</div></section>;
}

function ProjectIntelligenceView() {
  const intelligence = useProjectIntelligence();
  const [path, setPath] = useState("");
  const warnings = [
    ...(intelligence.scan?.warnings ?? []),
    ...(intelligence.taskSummary?.warnings ?? []),
    ...(intelligence.taskSummary?.documentConflicts ?? []),
    ...(intelligence.repositoryStatus?.warnings ?? []),
  ];

  return (
    <section className="project-intelligence" aria-label="Approved Project Root">
      <div className="approved-root-heading">
        <div>
          <span className="eyebrow">Local project access</span>
          <h3>Approved Project Root</h3>
        </div>
        <strong className={intelligence.root ? "root-status approved" : "root-status"}>
          {intelligence.root ? "Approved" : "Not configured"}
        </strong>
      </div>
      <div className="project-access-controls">
        <label htmlFor="project-root">Project path</label>
        <div>
          <input
            id="project-root"
            value={path}
            onChange={(event) => setPath(event.target.value)}
            placeholder="C:\\path\\to\\project"
            disabled={intelligence.isLoading}
          />
          <button type="button" onClick={() => void intelligence.setRoot(path)} disabled={!path.trim() || intelligence.isLoading}>Approve Project Root</button>
          <button type="button" onClick={() => void intelligence.refresh()} disabled={!intelligence.root || intelligence.isLoading}>Refresh</button>
          <button type="button" onClick={() => void intelligence.clearRoot()} disabled={!intelligence.root || intelligence.isLoading}>Clear Root</button>
        </div>
      </div>
      {intelligence.root && (
        <div className="approved-root-display" aria-live="polite">
          <span>Approved root</span>
          <strong>{intelligence.root.canonicalPath}</strong>
          <small>{intelligence.root.name} / {intelligence.root.isGitRepository ? "Git repository" : "Not a Git repository"}</small>
        </div>
      )}
      {intelligence.isLoading && <p>Reading approved project metadata...</p>}
      {intelligence.error && <p className="chat-error" role="alert">{intelligence.error}</p>}
      {intelligence.root && intelligence.scan && intelligence.taskSummary && intelligence.repositoryStatus && (
        <div className="intelligence-grid">
          <article>
            <span className="eyebrow">Project Scan</span>
            <strong>{intelligence.root.name}</strong>
            <p>{intelligence.scan.fileCount} files / {intelligence.scan.directoryCount} directories / {formatBytes(intelligence.scan.totalBytes)}</p>
            <small>{Object.entries(intelligence.scan.languages).map(([name, count]) => `${name} ${count}`).join(" / ") || "No recognized source files"}</small>
          </article>
          <article>
            <span className="eyebrow">Task Summary</span>
            <strong>{intelligence.taskSummary.currentTask}</strong>
            <p>{intelligence.taskSummary.taskStatus} / {intelligence.taskSummary.completedTasks.length} completed / {intelligence.taskSummary.blockedTasks.length} blocked</p>
            <small>{intelligence.taskSummary.currentEpic} / {intelligence.taskSummary.currentStory}</small>
          </article>
          <article>
            <span className="eyebrow">Repository Status</span>
            <strong>{intelligence.repositoryStatus.branch}</strong>
            <p>{intelligence.repositoryStatus.isGitRepository ? intelligence.repositoryStatus.headShortCommit : "Not a Git repository"} / {intelligence.repositoryStatus.workingTreeClean ? "Clean" : "Changes present"}</p>
            <small>{intelligence.repositoryStatus.headSubject}</small>
          </article>
        </div>
      )}
      {warnings.length > 0 && (
        <ul className="intelligence-warnings">
          {warnings.map((warning, index) => <li key={`${warning}-${index}`}>{warning}</li>)}
        </ul>
      )}
    </section>
  );
}

function CodexExecutionPanel() {
  const codex = useCodexExecution();
  const [taskTitle, setTaskTitle] = useState("");
  const [taskPrompt, setTaskPrompt] = useState("");
  const [editing, setEditing] = useState(true);
  useEffect(() => { if (codex.status === "cancelled") setEditing(true); }, [codex.status]);

  const review = async () => {
    try {
      await codex.prepareRequest({ taskTitle, taskPrompt });
      setEditing(false);
    } catch { /* Safe error is rendered by the hook. */ }
  };

  return (
    <section className="codex-execution" aria-label="Codex execution">
      <div className="codex-heading">
        <div><span className="eyebrow">Local execution bridge</span><h3>Codex</h3></div>
        <button type="button" onClick={() => void codex.checkHealth()} disabled={codex.isRunning}>Health Check</button>
      </div>
      {codex.health && <p>{codex.health.version ?? "Codex unavailable"} / {codex.health.message}</p>}
      <label>Task title<input value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} maxLength={300} disabled={!editing || codex.isRunning} /></label>
      <label>Task instructions<textarea value={taskPrompt} onChange={(event) => setTaskPrompt(event.target.value)} maxLength={100000} rows={5} disabled={!editing || codex.isRunning} /></label>
      {editing && <button type="button" onClick={() => void review()} disabled={!taskTitle.trim() || !taskPrompt.trim() || codex.isRunning}>Review Request</button>}
      {codex.currentTask && !editing && (
        <article className="codex-approval-card">
          <strong>Approval required</strong>
          <dl>
            <dt>Project</dt><dd>{codex.currentTask.projectRootId}</dd>
            <dt>Task title</dt><dd>{codex.currentTask.taskTitle}</dd>
            <dt>Task instructions</dt><dd>{codex.currentTask.taskPrompt}</dd>
            <dt>Working directory</dt><dd>{codex.currentTask.projectRootId}</dd>
            <dt>Expected action</dt><dd>Run the installed Codex CLI inside this approved project.</dd>
            <dt>Risk level</dt><dd>Write-capable development task</dd>
            <dt>Approval</dt><dd>Review this request in the Approvals panel.</dd>
          </dl>
          <div className="codex-actions">
            {codex.status === "approved" && <button type="button" onClick={() => void codex.execute()}>Execute</button>}
          </div>
        </article>
      )}
      <div className="codex-status" aria-live="polite">
        <span>Status: {codex.status.replace(/_/g, " ")}</span>
        {codex.isRunning && <button type="button" onClick={() => void codex.cancel()}>Cancel</button>}
      </div>
      {codex.error && <p className="chat-error" role="alert">{codex.error.safeMessage} ({codex.error.code})</p>}
      {codex.output && (
        <div className="codex-result">
          <strong>{codex.output.summary}</strong>
          <span>{codex.output.durationMs} ms{codex.output.truncated ? " / output truncated" : ""}</span>
          <details><summary>Execution output</summary><pre>{codex.output.stdout || codex.output.stderrSummary || "No output returned."}</pre></details>
          <button type="button" onClick={() => { codex.clearResult(); setEditing(true); }}>Clear Result</button>
        </div>
      )}
    </section>
  );
}

function DeveloperToolPanel() {
  const tools = useTools();
  const [memoryQuery, setMemoryQuery] = useState("");
  const [settingKey, setSettingKey] = useState("");

  useEffect(() => {
    void tools.refreshHealth();
  }, []);

  const runTool = (toolId: string) => {
    const args =
      toolId === "memory.search"
        ? { query: memoryQuery }
        : toolId === "settings.reader"
          ? { key: settingKey }
          : undefined;
    void tools.execute({ toolId, arguments: args });
  };

  return (
    <section className="developer-tools" aria-label="Developer tools">
      <div className="developer-tools-heading">
        <div>
          <span className="eyebrow">Developer</span>
          <h3>Tools</h3>
        </div>
        <button type="button" onClick={() => void tools.refreshHealth()} disabled={tools.isRunning}>
          Health
        </button>
      </div>
      <div className="tool-inputs">
        <input
          value={memoryQuery}
          onChange={(event) => setMemoryQuery(event.target.value)}
          placeholder="Memory query"
          aria-label="Memory search query"
        />
        <input
          value={settingKey}
          onChange={(event) => setSettingKey(event.target.value)}
          placeholder="Setting key"
          aria-label="Setting key"
        />
      </div>
      <div className="tool-list">
        {tools.tools.map((tool) => (
          <article className="tool-card" key={tool.id}>
            <div>
              <strong>{tool.name}</strong>
              <span>{tool.category} / {tool.permissions.join(", ")}</span>
            </div>
            <span className={`tool-health ${tools.health[tool.id] ? "healthy" : ""}`}>
              {tools.health[tool.id] === undefined || tools.health[tool.id] === null
                ? "Unknown"
                : tools.health[tool.id]
                  ? "Ready"
                  : "Unavailable"}
            </span>
            <p>{tool.description}</p>
            <button
              type="button"
              onClick={() => runTool(tool.id)}
              disabled={
                tools.isRunning ||
                (tool.id === "settings.reader" && !settingKey.trim())
              }
            >
              Run
            </button>
          </article>
        ))}
      </div>
      {tools.lastResult && (
        <div className="tool-result" aria-live="polite">
          <strong>{tools.lastResult.status}</strong>
          <span>{tools.lastResult.message}</span>
          <pre>{JSON.stringify(toToolPreview(tools.lastResult.data), null, 2)}</pre>
        </div>
      )}
      {tools.history.length > 0 && (
        <div className="tool-history">
          <strong>History</strong>
          {tools.history.map((record) => (
            <span key={record.id}>
              {record.toolName}: {record.result.status} ({Math.round(record.result.duration)} ms)
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

function WorkflowPanel({ messages }: { messages: readonly ChatMessage[] }) {
  const workflow = useWorkflow();
  const [selectedId, setSelectedId] = useState(workflow.workflows[0]?.id ?? "");
  const run = () => void workflow.run(selectedId, {
    sessionId: crypto.randomUUID(),
    inputs: { query: "", messages },
  });
  const current = workflow.snapshot;

  return (
    <section className="workflow-panel" aria-label="Workflow engine">
      <div className="developer-tools-heading">
        <div><span className="eyebrow">Deterministic</span><h3>Workflow</h3></div>
        <span className="workflow-state">{current?.state ?? "ready"}</span>
      </div>
      <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)} disabled={workflow.isRunning} aria-label="Workflow name">
        {workflow.workflows.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
      </select>
      <div className="workflow-progress" aria-label={`Workflow progress ${current?.progress ?? 0} percent`}>
        <span style={{ width: `${current?.progress ?? 0}%` }} />
      </div>
      <span>{current?.currentStep?.title ?? "No active step"}</span>
      <span>{current?.progress ?? 0}% / {formatDuration(workflow.elapsedMs)}</span>
      {current?.error && <span role="alert">{current.error}</span>}
      <div className="workflow-actions">
        <button type="button" onClick={run} disabled={!selectedId || workflow.isRunning}>Run</button>
        <button type="button" onClick={workflow.cancel} disabled={!workflow.isRunning}>Cancel</button>
      </div>
    </section>
  );
}

function AgentPanel() {
  const agents = useAgents();
  const runReview = () => void agents.delegate({
    title: "Review current project",
    taskTypes: ["project.health", "task.summary"],
  });
  return (
    <section className="agent-panel" aria-label="Registered agents">
      <div className="developer-tools-heading">
        <div><span className="eyebrow">LianXing coordinated</span><h3>Agents</h3></div>
        <span>{agents.agents.length} registered</span>
      </div>
      <div className="agent-list">
        {agents.agents.map((agent) => (
          <article key={agent.id}>
            <div><strong>{agent.name}</strong><span>{agent.status}</span></div>
            <span>{agent.health ? "Healthy" : "Offline"}</span>
            <small>{agent.assignedTask ?? agent.supportedTasks.join(" / ")}</small>
            <small>{agent.executionTimeMs === null ? "Not run" : `${Math.round(agent.executionTimeMs)} ms`}</small>
          </article>
        ))}
      </div>
      {agents.result && <span aria-live="polite">{agents.result.status}: {agents.result.message}</span>}
      <div className="workflow-actions">
        <button type="button" onClick={runReview} disabled={agents.isRunning}>Run Review</button>
        <button type="button" onClick={agents.cancel} disabled={!agents.isRunning}>Cancel</button>
      </div>
    </section>
  );
}

function DesktopWorkspace() {
  const {
    applicationName,
    version,
    currentProvider,
    workspace: currentWorkspace,
    isLoading,
    setProvider,
    setLoading,
  } = useAppState();
  const [messages, setMessages] = useState<readonly ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatProviderHealthy, setChatProviderHealthy] = useState<boolean | null>(null);
  const [deepSeekHealthy, setDeepSeekHealthy] = useState<boolean | null>(null);
  const [codexHealthy, setCodexHealthy] = useState<boolean | null>(null);
  const conversation = useConversation();
  const voice = conversation.voice;
  useEffect(() => {
    let active = true;
    setChatProviderHealthy(null);
    void ProviderFactory.create(currentProvider).health().then((healthy) => {
      if (active) setChatProviderHealthy(healthy);
    }).catch(() => { if (active) setChatProviderHealthy(false); });
    void ProviderFactory.create("deepseek").health().then((healthy) => {
      if (active) setDeepSeekHealthy(healthy);
    }).catch(() => { if (active) setDeepSeekHealthy(false); });
    void CodexExecutionService.shared().health().then((health) => {
      if (active) setCodexHealthy(health.available);
    }).catch(() => { if (active) setCodexHealthy(false); });
    return () => { active = false; };
  }, [currentProvider]);
  const avatar = useAvatar();
  useEffect(() => {
    if (conversation.isListening) avatar.setState("listening");
    else if (conversation.isThinking) avatar.setState("thinking");
    else if (conversation.isSpeaking) avatar.setState("speaking");
    else if (conversation.status === "error") avatar.setState("error");
    else avatar.setState("idle");
  }, [
    avatar.setState,
    conversation.isListening,
    conversation.isSpeaking,
    conversation.isThinking,
    conversation.status,
  ]);
  const proactive = useProactive(
    {
      conversation: {
        id: conversation.session.conversationId,
        title: "the current conversation",
        unfinished: Boolean(chatError),
      },
    },
    Boolean(input.trim()) || conversation.isSpeaking || conversation.isListening,
  );
  const projectState = useProject();
  const wakeWordRef = useRef<ReturnType<typeof useWakeWord> | null>(null);
  const continuous = useContinuousConversation({
    claimMicrophone: async () => { await wakeWordRef.current?.claimForConversation(); },
    releaseMicrophone: async () => { await wakeWordRef.current?.releaseFromConversation(); },
    startRecording: conversation.startConversation,
    getRecordingStream: conversation.getActiveAudioStream,
    transcribe: conversation.transcribeUserSpeech,
    think: conversation.respondToTranscription,
    speak: conversation.speak,
    cancelRecording: conversation.cancel,
    stopSpeech: conversation.stop,
    cancelAll: conversation.cancel,
    getChatProvider: () => currentProvider,
  });
  const wakeWord = useWakeWord(
    async () => {
      await wakeWordRef.current?.claimForConversation();
      await conversation.speak("我在");
      await continuous.startFromWake();
    },
    conversation.isSpeaking,
  );
  wakeWordRef.current = wakeWord;
  const workspaceLabel = navigationItems.find(
    ({ workspace }) => workspace === currentWorkspace,
  )?.label;
  const commandCenter = useCommandCenter({
    provider: currentProvider,
    conversation: { sessionId: conversation.session.sessionId, state: conversation.status, messageCount: messages.length, lastInteraction: conversation.session.lastActivity },
    voice: { microphone: voice.permission === "denied" || !voice.isSupported ? "offline" : voice.permission === "granted" ? "healthy" : "unknown", sttProvider: voice.providerName, recordingStatus: voice.status },
  }, currentWorkspace === "dashboard");
  const settings = useSettings({ visible: currentWorkspace === "settings", chatProvider: currentProvider, sttProvider: voice.providerName, setChatProvider: setProvider, setSttProvider: conversation.selectVoiceProvider, getSttHealth: conversation.getSpeechToTextHealth, setTtsPreferences: conversation.setSpeechPreferences, testTts: conversation.speak });

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (currentWorkspace !== "chat" || isLoading) return;

    setChatError(null);
    setLoading(true);
    try {
      const result = await conversation.sendText(input, currentProvider);
      setMessages(conversation.getMessages());
      if (result.error) {
        setChatError(result.error);
        return;
      }
      setInput("");
    } catch {
      setChatError("The conversation could not continue.");
    } finally {
      setLoading(false);
    }
  };
  const finishVoiceTurn = async () => {
    setChatError(null);
    const result = await conversation.finishUserSpeech(currentProvider);
    setMessages(conversation.getMessages());
    if (result?.error) setChatError(result.error);
  };

  useEffect(() => { setMessages(conversation.messages); }, [conversation.messages]);

  return (
    <div className="desktop-shell">
      <header className="top-navigation">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">LX</span>
          <div>
            <h1>{applicationName}</h1>
            <span>v{version}</span>
          </div>
        </div>

        <div className="navigation-status" aria-label="Application status">
          <div className="status-item">
            <span>Provider</span>
            <select
              className="provider-select"
              value={currentProvider}
              onChange={(event) => setProvider(event.target.value === "deepseek" ? "deepseek" : "mock")}
              aria-label="Current provider"
            >
              <option value="mock">Mock</option>
              <option value="deepseek">DeepSeek</option>
            </select>
          </div>
          <div className="status-item workspace-status">
            <span>Workspace</span>
            <strong>{workspaceLabel}</strong>
          </div>
          <div className="status-item">
            <span>Status</span>
            <strong><i className={`status-dot ${isLoading ? "" : "online"}`} />{isLoading ? "Loading..." : "Ready"}</strong>
          </div>
          <div className="status-item conversation-status">
            <span>Conversation</span>
            <strong>{conversation.statusLabel}</strong>
          </div>
        </div>
      </header>

      <main className="workspace">
        <aside className="panel projects-panel">
          <div className="panel-heading">
            <span className="eyebrow">Workspace</span>
            <h2>Navigation</h2>
          </div>
          <NavigationMenu />
        </aside>

        <section className="panel conversation-panel workspace-content">
          <WorkspaceContent
            messages={messages}
            error={chatError}
            speak={conversation.speak}
            projects={projectState.projects}
            projectsLoading={projectState.loading}
            projectsError={projectState.error}
            avatar={avatar}
            commandCenter={commandCenter}
            settings={settings}
            wakeWord={wakeWord}
          />
        </section>

        <aside className="panel tasks-panel">
          <div className="panel-heading">
            <span className="eyebrow">Overview</span>
            <h2>Today's Tasks</h2>
          </div>
          <div className="task-list">
            <article className="task-card"><span>01</span><h3>Review Project</h3><p>Project workspace</p></article>
            <article className="task-card"><span>02</span><h3>Finish Sprint</h3><p>Development cycle</p></article>
            <article className="task-card"><span>03</span><h3>Generate Report</h3><p>Weekly summary</p></article>
          </div>
          {proactive.suggestions.length > 0 && (
            <section className="assistant-suggestions" aria-label="Assistant Suggestions">
              <h3>Assistant Suggestions</h3>
              {proactive.suggestions.map((suggestion) => (
                <article className="suggestion-card" key={suggestion.id}>
                  <strong>{suggestion.title}</strong>
                  <p>{suggestion.reason}</p>
                  <div>
                    <button type="button" onClick={() => proactive.accept(suggestion.id)}>Accept</button>
                    <button type="button" onClick={() => proactive.dismiss(suggestion.id)}>Dismiss</button>
                  </div>
                </article>
              ))}
            </section>
          )}
          <DeveloperToolPanel />
          <WorkflowPanel messages={messages} />
          <AgentPanel />
          <ApprovalCenter />
        </aside>
      </main>

      <footer className="input-area">
        <form className="input-box" onSubmit={sendMessage}>
          <input
            type="text"
            placeholder={currentWorkspace === "chat" ? "Ask LianXing..." : "Open Chat to send a message"}
            aria-label="Ask LianXing"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            disabled={currentWorkspace !== "chat" || isLoading}
          />
          <button
            className="microphone-button"
            type="button"
            aria-label="Start microphone recording"
            onClick={() => void conversation.startConversation()}
            disabled={
              currentWorkspace !== "chat" ||
              !voice.isSupported ||
              voice.status === "requesting_permission" ||
              voice.isRecording ||
              voice.isProcessing ||
              conversation.isThinking ||
              continuous.isActive
            }
          >
            {conversation.isSpeaking ? "Interrupt" : voice.isProcessing ? "Processing" : voice.isRecording ? "Recording" : "Mic"}
          </button>
          <button className="send-button" type="submit" disabled={currentWorkspace !== "chat" || isLoading || !input.trim()}>
            {isLoading ? "Sending" : "Send"}
          </button>
        </form>
        {currentWorkspace === "chat" && (
          <div className="voice-status" aria-live="polite">
            <div className="voice-provider-row">
              <strong>Chat Provider</strong>
              <span>Current Provider: {currentProvider === "deepseek" ? "DeepSeek" : "Mock"}</span>
              <span>Health: {formatHealth(chatProviderHealthy)}</span>
            </div>
            <div className="voice-provider-row">
              <label htmlFor="speech-provider"><strong>Speech Recognition</strong></label>
              <select
                id="speech-provider"
                value={voice.providerName}
                onChange={(event) =>
                  void conversation.selectVoiceProvider(
                    event.target.value === "whisper-cpp" ? "whisper-cpp" : "mock-stt",
                  )
                }
                disabled={voice.isRecording || voice.isProcessing}
              >
                <option value="mock-stt">Mock STT</option>
                <option value="whisper-cpp">Whisper.cpp</option>
              </select>
              <span>
                {voice.providerHealthy === null
                  ? "Checking..."
                  : voice.providerHealthy
                    ? "Available"
                    : "Not configured"}
              </span>
            </div>
            {voice.whisperHealth && (
              <div className="voice-provider-row">
                <span>Whisper Health: {voice.whisperHealth.code ?? "Healthy"}</span>
                <span>Component: {voice.whisperHealth.component}</span>
                <span>{voice.whisperHealth.message}</span>
                {voice.whisperHealth.language && <span>Language: {voice.whisperHealth.language}</span>}
                {voice.whisperHealth.timeoutMs && <span>Timeout: {voice.whisperHealth.timeoutMs} ms</span>}
              </div>
            )}
            <div className="voice-provider-row">
              <strong>Speech Playback</strong>
              <span>Current Provider: Windows Speech</span>
              <span>Health: {formatHealth(conversation.speechPlayback.healthy)}</span>
            </div>
            <div className="voice-provider-row" aria-label="Provider diagnostics">
              <strong>Diagnostics</strong>
              <span>Current STT Provider: {voice.providerName}</span>
              <span>Current Chat Provider: {currentProvider}</span>
              <span>Current TTS Provider: {conversation.speechPlayback.providerName}</span>
              <span>DeepSeek Health: {formatHealth(deepSeekHealthy)}</span>
              <span>Codex Health: {formatHealth(codexHealthy)}</span>
              <span>Voice State: {voice.status}</span>
            </div>
            {voice.isRecording && (
              <div className="recording-controls">
                <strong>Recording... {formatDuration(voice.durationMs)}</strong>
                <button type="button" onClick={() => void finishVoiceTurn()}>Stop</button>
                <button type="button" onClick={conversation.cancel}>Cancel</button>
              </div>
            )}
            {(voice.isProcessing || conversation.isThinking) && <span>{voice.isProcessing ? "Processing voice..." : "Preparing assistant response..."}</span>}
            {conversation.isSpeaking && <span>Speaking assistant response... <button type="button" onClick={conversation.stop}>Stop playback</button></span>}
            {voice.status === "unsupported" && (
              <span>Microphone recording is not supported in this environment.</span>
            )}
            {voice.permission === "denied" && voice.error && (
              <span role="alert">{voice.error.safeMessage}</span>
            )}
            {voice.error && voice.permission !== "denied" && (
              <span role="alert">{voice.error.safeMessage}</span>
            )}
            {conversation.error && <span role="alert">{conversation.error}</span>}
            {voice.transcript && (
              <div className="transcript-preview">
                <span>Recognized text{voice.confidence === null ? "" : ` / ${Math.round(voice.confidence * 100)}% confidence`}</span>
                <p>{voice.transcript}</p>
                <button type="button" onClick={conversation.clearVoiceResult}>Clear</button>
              </div>
            )}
          </div>
        )}
        <span className="input-caption">LianXing desktop workspace</span>
        <div className="wake-word-control" aria-label="Wake Word controls">
          <label>
            <input
              type="checkbox"
              checked={wakeWord.isEnabled}
              onChange={(event) => event.target.checked ? void wakeWord.enable() : wakeWord.disable()}
              disabled={voice.isRecording || voice.isProcessing || continuous.isActive}
            />
            Wake Word
          </label>
          <span className={wakeWord.isListening ? "wake-listening" : ""}>
            {wakeWord.isListening ? "Listening locally" : wakeWord.state}
          </span>
          <span>Phrase: {wakeWord.config.wakePhrase}</span>
          {wakeWord.health && <span>{wakeWord.health.healthy ? "Healthy" : "Unavailable"}</span>}
        </div>
        {!continuous.isActive && (
          <button type="button" onClick={() => void continuous.start()}>Start voice conversation</button>
        )}
        {continuous.isActive && (
          <div className="continuous-session" aria-live="polite">
            <strong>Voice conversation</strong>
            <span>{continuous.session.state}</span>
            <span>{Math.ceil(continuous.remainingMs / 1_000)}s remaining</span>
            <span>VAD: {continuous.session.vadHealth} / {Math.round(continuous.session.vadConfidence * 100)}%</span>
            {continuous.session.interruptionCount > 0 && <span>Interruptions: {continuous.session.interruptionCount}</span>}
            {continuous.session.transcript && <span>Transcript: {continuous.session.transcript}</span>}
            <button type="button" onClick={() => void continuous.mute(!continuous.session.microphoneMuted)}>
              {continuous.session.microphoneMuted ? "Unmute microphone" : "Mute microphone"}
            </button>
            <button type="button" onClick={() => void continuous.stopSpeech()} disabled={continuous.session.state !== "speaking"}>Stop speech</button>
            <button type="button" onClick={continuous.extend}>Extend session</button>
            <label><input type="checkbox" checked={continuous.session.automaticListening} onChange={(event) => void continuous.setAutomaticListening(event.target.checked)} />Automatic listening</label>
            {continuous.session.state === "recording" && <button type="button" onClick={() => void continuous.finishTurn()}>Submit now</button>}
            <button type="button" onClick={() => void continuous.end()}>Stop</button>
          </div>
        )}
      </footer>
    </div>
  );
}

function App() {
  return (
    <AppStateProvider>
      <NavigationProvider>
        <DesktopWorkspace />
      </NavigationProvider>
    </AppStateProvider>
  );
}

export default App;

function formatHealth(value: boolean | null): string {
  return value === null ? "Checking" : value ? "Healthy" : "Unavailable";
}

function formatDuration(durationMs: number): string {
  const totalSeconds = Math.floor(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTimestamp(value: string | null): string {
  if (!value) return "Unknown";
  const milliseconds = Number(value);
  const date = Number.isFinite(milliseconds) ? new Date(milliseconds) : new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
}

function formatCountdown(value: string | null): string {
  if (!value) return "None";
  const remaining = Number(value) - Date.now();
  return remaining <= 0 ? "Expired" : formatDuration(remaining);
}

function shortId(value: string): string { return value.length > 10 ? `${value.slice(0, 8)}...` : value; }

function toToolPreview(data: unknown): unknown {
  if (!data || typeof data !== "object") return data;
  if (Array.isArray(data)) return data.slice(0, 3);
  const entries = Object.entries(data).slice(0, 8);
  return Object.fromEntries(entries);
}

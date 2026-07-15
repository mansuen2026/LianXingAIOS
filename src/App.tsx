import { useEffect, useState, type FormEvent } from "react";
import "./App.css";
import { AvatarRenderer } from "./avatar/AvatarRenderer";
import { useAvatar } from "./avatar/useAvatar";
import { useConversation } from "./conversation/useConversation";
import { useContinuousConversation } from "./conversation/session/useContinuousConversation";
import type { ChatMessage } from "./providers/types";
import { useProactive } from "./proactive/useProactive";
import type { ProjectSnapshot } from "./project/ProjectTypes";
import { useProject } from "./project/useProject";
import { navigationItems } from "./navigation/Navigation";
import { useNavigation } from "./navigation/NavigationContext";
import { NavigationMenu } from "./navigation/NavigationMenu";
import { NavigationProvider } from "./navigation/NavigationProvider";
import { AppStateProvider } from "./state/AppStateProvider";
import { useAppState } from "./state/useAppState";
import { useVoiceInput } from "./voice/useVoiceInput";
import { useWakeWord } from "./wakeword/useWakeWord";

interface WorkspaceContentProps {
  messages: readonly ChatMessage[];
  error: string | null;
  speak: (text: string) => void;
  projects: readonly ProjectSnapshot[];
  projectsLoading: boolean;
  projectsError: string | null;
  avatar: ReturnType<typeof useAvatar>;
}

function WorkspaceContent({ messages, error, speak, projects, projectsLoading, projectsError, avatar }: WorkspaceContentProps) {
  const { currentWorkspace } = useNavigation();

  if (currentWorkspace === "dashboard") {
    return (
      <div className="dashboard-page">
        <span className="eyebrow">Workspace</span>
        <h2>LianXing AI OS</h2>
        <p>Version 0.1</p>
        <dl>
          <dt>Workspace</dt>
          <dd>Dashboard</dd>
        </dl>
      </div>
    );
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

  if (currentWorkspace === "projects") {
    return (
      <div className="project-dashboard">
        <div className="panel-heading">
          <span className="eyebrow">Local workspace</span>
          <h2>Projects</h2>
        </div>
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
              <small>{Math.round(progress.overallProgress)}% complete · {milestones.length} milestones</small>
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
  const voice = useVoiceInput();
  const conversation = useConversation();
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
  const continuous = useContinuousConversation({
    startListening: conversation.startConversation,
    finishUserTurn: conversation.finishUserSpeech,
    speak: conversation.speak,
    cancel: conversation.cancel,
    reset: conversation.reset,
  });
  const wakeWord = useWakeWord(continuous.startFromWake);
  const workspaceLabel = navigationItems.find(
    ({ workspace }) => workspace === currentWorkspace,
  )?.label;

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
            onClick={() => void voice.startRecording()}
            disabled={
              currentWorkspace !== "chat" ||
              isLoading ||
              !voice.isSupported ||
              voice.status === "requesting_permission" ||
              voice.isRecording ||
              voice.isProcessing
            }
          >
            Mic
          </button>
          <button className="send-button" type="submit" disabled={currentWorkspace !== "chat" || isLoading || !input.trim()}>
            {isLoading ? "Sending" : "Send"}
          </button>
        </form>
        {currentWorkspace === "chat" && (
          <div className="voice-status" aria-live="polite">
            <div className="voice-provider-row">
              <label htmlFor="speech-provider">Speech recognition</label>
              <select
                id="speech-provider"
                value={voice.providerName}
                onChange={(event) =>
                  void voice.selectProvider(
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
            {voice.isRecording && (
              <div className="recording-controls">
                <strong>Recording... {formatDuration(voice.durationMs)}</strong>
                <button type="button" onClick={() => void voice.stopRecording()}>Stop</button>
                <button type="button" onClick={voice.cancelRecording}>Cancel</button>
              </div>
            )}
            {voice.isProcessing && <span>Processing voice...</span>}
            {voice.status === "unsupported" && (
              <span>Microphone recording is not supported in this environment.</span>
            )}
            {voice.permission === "denied" && voice.error && (
              <span role="alert">{voice.error.safeMessage}</span>
            )}
            {voice.error && voice.permission !== "denied" && (
              <span role="alert">{voice.error.safeMessage}</span>
            )}
            {voice.lastTranscript && (
              <div className="transcript-preview">
                <span>Mock transcript</span>
                <p>{voice.lastTranscript}</p>
                <button type="button" onClick={voice.clearResult}>Clear</button>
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
              disabled={voice.isRecording || voice.isProcessing || conversation.isSpeaking}
            />
            Wake Word
          </label>
          <span className={wakeWord.isListening ? "wake-listening" : ""}>
            {wakeWord.isListening ? "Listening" : wakeWord.isCooldown ? "Cooldown" : wakeWord.state}
          </span>
          <span>Phrase: {wakeWord.config.wakePhrase}</span>
          {wakeWord.isListening && (
            <button type="button" onClick={() => void wakeWord.checkPhrase()}>Check phrase</button>
          )}
          {wakeWord.isEnabled && wakeWord.state === "idle" && (
            <button type="button" onClick={() => void wakeWord.startListening()}>Listen</button>
          )}
        </div>
        {continuous.isActive && (
          <div className="continuous-session" aria-live="polite">
            <strong>Conversation active</strong>
            <span>{continuous.isWaitingForUser ? "Waiting for user" : continuous.session.state.replace(/_/g, " ")}</span>
            <span>{formatDuration(continuous.elapsedMs)}</span>
            {continuous.isWaitingForUser && (
              <button type="button" onClick={() => void continuous.finishTurn()}>Finish turn</button>
            )}
            <button type="button" onClick={() => void continuous.end()}>End conversation</button>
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

function formatDuration(durationMs: number): string {
  const totalSeconds = Math.floor(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

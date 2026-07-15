import type { ProactiveContext, SuggestionInput } from "./SuggestionTypes";

const PROJECT_INACTIVITY_MS = 14 * 24 * 60 * 60 * 1_000;

export class SuggestionPolicy {
  evaluate(context: ProactiveContext): SuggestionInput[] {
    const now = context.now ?? new Date();
    return [
      ...this.taskSuggestions(context),
      ...this.projectSuggestions(context, now),
      ...this.memorySuggestions(context),
      ...this.conversationSuggestions(context),
    ];
  }

  private taskSuggestions(context: ProactiveContext): SuggestionInput[] {
    return (context.tasks ?? [])
      .filter((task) => !task.completed && (task.priority === "HIGH" || task.priority === "CRITICAL"))
      .map((task) => ({
        category: "Task",
        priority: task.priority,
        title: `Continue ${task.title}`,
        description: "Review the unfinished task and decide whether to continue.",
        reason: "An unfinished high-priority task is available.",
        source: `task:${task.id}`,
      }));
  }

  private projectSuggestions(context: ProactiveContext, now: Date): SuggestionInput[] {
    return (context.projects ?? [])
      .filter((project) => {
        const lastActive = new Date(project.lastActiveAt).getTime();
        return Number.isFinite(lastActive) && now.getTime() - lastActive >= PROJECT_INACTIVITY_MS;
      })
      .map((project) => ({
        category: "Project",
        priority: "NORMAL",
        title: `Review ${project.name}`,
        description: "Review the project status and choose its next action.",
        reason: "This project has been inactive for at least 14 days.",
        source: `project:${project.id}`,
      }));
  }

  private memorySuggestions(context: ProactiveContext): SuggestionInput[] {
    return (context.memories ?? [])
      .filter((memory) => memory.importance === "CRITICAL" && !memory.confirmed)
      .map((memory) => ({
        category: "Memory",
        priority: "CRITICAL",
        title: `Confirm ${memory.title}`,
        description: "Confirm or edit this critical memory decision.",
        reason: "Memory Intelligence marked this decision as critical.",
        source: `memory:${memory.id}`,
      }));
  }

  private conversationSuggestions(context: ProactiveContext): SuggestionInput[] {
    const conversation = context.conversation;
    if (!conversation?.unfinished) return [];
    return [{
      category: "Conversation",
      priority: "NORMAL",
      title: `Continue ${conversation.title}`,
      description: "Return to the unfinished discussion when you are ready.",
      reason: "The previous discussion has not reached a conclusion.",
      source: `conversation:${conversation.id}`,
    }];
  }
}

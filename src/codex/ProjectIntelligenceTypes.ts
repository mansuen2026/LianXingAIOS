export interface ProjectIntelligenceError {
  code: string;
  safeMessage: string;
  relativePath?: string;
  operation?: string;
}

export interface ApprovedProjectRoot {
  name: string;
  canonicalPath: string;
  isGitRepository: boolean;
}

export interface ProjectFileMetadata {
  relativePath: string;
  size: number;
  modifiedAt: string | null;
}

export interface ProjectScan {
  projectName: string;
  root: string;
  fileCount: number;
  directoryCount: number;
  totalBytes: number;
  languages: Record<string, number>;
  largestFiles: ProjectFileMetadata[];
  configurationFiles: string[];
  documentationFiles: string[];
  taskFiles: string[];
  ignoredCount: number;
  warnings: string[];
}

export interface TaskSummary {
  currentEpic: string;
  currentStory: string;
  currentTask: string;
  taskStatus: string;
  completedTasks: string[];
  pendingTasks: string[];
  blockedTasks: string[];
  missingTaskNumbers: string[];
  staleDocuments: string[];
  documentConflicts: string[];
  warnings: string[];
}

export interface RepositoryStatus {
  isGitRepository: boolean;
  branch: string;
  headCommit: string;
  headShortCommit: string;
  headSubject: string;
  authorName: string;
  authorEmail: string;
  committedAt: string;
  workingTreeClean: boolean;
  modifiedFiles: string[];
  untrackedFiles: string[];
  stagedFiles: string[];
  conflictedFiles: string[];
  tagsAtHead: string[];
  warnings: string[];
}

export interface ProjectIntelligenceSnapshot {
  root: ApprovedProjectRoot;
  scan: ProjectScan;
  taskSummary: TaskSummary;
  repositoryStatus: RepositoryStatus;
}

import { type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDashed,
  Clock3,
  Command,
  FolderKanban,
  Layers3,
  Menu,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import {
  getGetActiveAgentRunsQueryKey,
  getGetPendingApprovalsQueryKey,
  getGetProjectHealthQueryKey,
  getGetProjectQueryKey,
  type AgentRun,
  type ApprovalRequest,
  type Project,
  type ProjectHealth,
  useGetActiveAgentRuns,
  useGetPendingApprovals,
  useGetProject,
  useGetProjectHealth,
  useListProjects,
} from '@workspace/api-client-react';
import { Link, Route, Switch, Router as WouterRouter, useLocation, useParams } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';

const queryClient = new QueryClient();

function formatDate(value?: string) {
  if (!value) return 'Date not recorded';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date not recorded';
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function formatTime(value?: string) {
  if (!value) return 'Recently';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(date);
}

function statusLabel(status?: string) {
  return (status ?? 'unknown').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function projectInitials(name?: string) {
  return (name ?? 'D1')
    .split(' ')
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
}

function QueryError({ label, onRetry }: { label: string; onRetry: () => void }) {
  return (
    <div className="rounded-xl border border-destructive/25 bg-destructive/5 p-4" data-testid={`error-${label}`}>
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">Couldn’t load {label}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">The signal is quiet for now. Try again when you’re ready.</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-destructive transition-opacity hover:opacity-70"
            data-testid={`button-retry-${label}`}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </button>
        </div>
      </div>
    </div>
  );
}

function LoadingLines({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-label="Loading">
      {Array.from({ length: count }).map((_, index) => (
        <div className="flex items-center gap-3" key={index}>
          <div className="h-8 w-8 animate-pulse rounded-lg bg-muted" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-3/5 animate-pulse rounded bg-muted" />
            <div className="h-2.5 w-2/5 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ProjectSelector({ projects, selectedId }: { projects: Project[]; selectedId: string }) {
  const [, setLocation] = useLocation();
  const selected = projects.find((project) => project.id === selectedId);

  return (
    <div className="relative">
      <label className="mb-2 block font-mono-ui text-[10px] font-medium uppercase tracking-[0.18em] text-sidebar-foreground/45" htmlFor="project-selector">
        Active project
      </label>
      <div className="relative">
        <div className="pointer-events-none absolute left-3 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md bg-sidebar-primary text-[10px] font-bold text-sidebar-primary-foreground">
          {projectInitials(selected?.name)}
        </div>
        <select
          id="project-selector"
          value={selectedId}
          onChange={(event) => setLocation(`/projects/${event.target.value}`)}
          className="h-12 w-full appearance-none rounded-xl border border-sidebar-border bg-sidebar-accent pl-12 pr-9 text-left text-sm font-semibold text-sidebar-foreground outline-none transition-colors hover:border-sidebar-primary/60 focus:border-sidebar-primary"
          data-testid="select-project"
        >
          {projects.map((project) => (
            <option className="bg-sidebar text-sidebar-foreground" key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sidebar-foreground/50" />
      </div>
    </div>
  );
}

function Sidebar({ projects, selectedId }: { projects: Project[]; selectedId: string }) {
  const [location, setLocation] = useLocation();
  const inProject = location.startsWith('/projects/');

  return (
    <aside className="hidden min-h-screen w-[258px] shrink-0 flex-col bg-sidebar px-4 py-5 text-sidebar-foreground lg:flex">
      <div className="flex items-center gap-3 px-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
          <Command className="h-4 w-4" strokeWidth={2.5} />
        </div>
        <div>
          <p className="font-display text-[17px] font-bold tracking-tight">d1 / director</p>
          <p className="font-mono-ui text-[9px] uppercase tracking-[0.22em] text-sidebar-foreground/45">creative command</p>
        </div>
      </div>

      <div className="mt-9">
        <ProjectSelector projects={projects} selectedId={selectedId} />
      </div>

      <div className="mt-10">
        <p className="px-3 font-mono-ui text-[10px] uppercase tracking-[0.18em] text-sidebar-foreground/35">Workspace</p>
        <nav className="mt-3 space-y-1" aria-label="Primary navigation">
          <button
            type="button"
            onClick={() => setLocation('/')}
            className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${!inProject ? 'bg-sidebar-accent text-sidebar-foreground' : 'text-sidebar-foreground/55 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground'}`}
            data-testid="button-nav-overview"
          >
            <Target className="h-4 w-4" />
            <span>Director’s desk</span>
            {!inProject && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-sidebar-primary" />}
          </button>
          <Link
            href={selectedId ? `/projects/${selectedId}` : '/'}
            className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${inProject ? 'bg-sidebar-accent text-sidebar-foreground' : 'text-sidebar-foreground/55 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground'}`}
            data-testid="link-nav-project"
          >
            <FolderKanban className="h-4 w-4" />
            <span>Project context</span>
            {inProject && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-sidebar-primary" />}
          </Link>
        </nav>
      </div>

      <div className="mt-auto rounded-xl border border-sidebar-border bg-sidebar-accent/55 p-3.5">
        <div className="flex items-center gap-2 text-sidebar-primary">
          <Sparkles className="h-3.5 w-3.5" />
          <span className="font-mono-ui text-[10px] uppercase tracking-[0.16em]">D1 scope</span>
        </div>
        <p className="mt-2 text-xs leading-5 text-sidebar-foreground/55">A clear read on the build. No noise beyond the next good decision.</p>
        <button
          type="button"
          className="mt-3 flex items-center gap-1 text-xs font-semibold text-sidebar-foreground/80 transition-colors hover:text-sidebar-primary"
          onClick={() => setLocation('/')}
          data-testid="button-return-desk"
        >
          Return to desk <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </aside>
  );
}

function MobileHeader({ projects, selectedId }: { projects: Project[]; selectedId: string }) {
  const [, setLocation] = useLocation();
  return (
    <header className="flex items-center justify-between border-b border-border bg-sidebar px-4 py-3 text-sidebar-foreground lg:hidden">
      <button type="button" onClick={() => setLocation('/')} className="flex items-center gap-2.5" data-testid="button-mobile-home">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">d1</span>
        <span className="font-display text-base font-bold">director</span>
      </button>
      {projects.length > 0 && <ProjectSelector projects={projects} selectedId={selectedId} />}
      <Menu className="h-5 w-5 text-sidebar-foreground/60" />
    </header>
  );
}

function EmptyProjects() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-5 py-12">
      <div className="max-w-md text-center animate-rise-in">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-card text-primary shadow-sm">
          <Layers3 className="h-7 w-7" />
        </div>
        <p className="mt-7 font-mono-ui text-[10px] uppercase tracking-[0.2em] text-muted-foreground">No projects in the workspace</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-foreground">A blank canvas is still a beginning.</h1>
        <p className="mx-auto mt-4 max-w-sm text-sm leading-6 text-muted-foreground">Once a project is available, its health, active work, and decisions will have a home here.</p>
        <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-medium text-muted-foreground">
          <CircleDashed className="h-3.5 w-3.5 text-accent" /> Waiting for project context
        </div>
      </div>
    </div>
  );
}

function HealthPanel({ health, isLoading, isError, onRetry }: { health?: ProjectHealth; isLoading: boolean; isError: boolean; onRetry: () => void }) {
  const score = typeof health?.score === 'number' ? health.score : null;
  const healthValue = health?.health ? statusLabel(health.health) : 'Awaiting signal';
  const isGood = (health?.health ?? '').toLowerCase().includes('healthy') || (score !== null && score >= 75);
  return (
    <section className="relative overflow-hidden rounded-2xl border border-primary/10 bg-primary p-6 text-primary-foreground shadow-[0_14px_32px_rgba(33,39,49,0.14)] md:p-7" data-testid="panel-project-health">
      <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[32px] border-sidebar-primary/10" />
      <div className="pointer-events-none absolute -bottom-24 right-24 h-36 w-36 rounded-full border border-sidebar-primary/10" />
      <div className="relative">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sidebar-primary">
              <Activity className="h-4 w-4" />
              <span className="font-mono-ui text-[10px] uppercase tracking-[0.2em]">Project signal</span>
            </div>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight">How the build feels</h2>
            <p className="mt-2 max-w-lg text-sm leading-6 text-primary-foreground/60">{health?.summary ?? 'Gathering a read on the current build.'}</p>
          </div>
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border ${isGood ? 'border-sidebar-primary/45 text-sidebar-primary' : 'border-destructive/50 text-destructive-foreground'}`}>
            {isGood ? <CheckCircle2 className="h-6 w-6" /> : <ShieldAlert className="h-6 w-6" />}
          </div>
        </div>
        {isLoading ? (
          <div className="mt-8 h-16 animate-pulse rounded-xl bg-primary-foreground/10" />
        ) : isError ? (
          <div className="mt-7"><QueryError label="project health" onRetry={onRetry} /></div>
        ) : (
          <div className="mt-8 grid gap-5 border-t border-primary-foreground/10 pt-5 sm:grid-cols-[minmax(160px,0.9fr)_1.1fr]">
            <div>
              <p className="font-mono-ui text-[10px] uppercase tracking-[0.17em] text-primary-foreground/45">Current read</p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-4xl font-bold">{score ?? '—'}</span>
                {score !== null && <span className="text-sm text-primary-foreground/40">/ 100</span>}
              </div>
              <p className={`mt-1 text-sm font-semibold ${isGood ? 'text-sidebar-primary' : 'text-primary-foreground/80'}`}>{healthValue}</p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                ['Blockers', health?.blockers ?? 0, 'text-destructive-foreground'],
                ['Active tasks', health?.activeTasks ?? 0, 'text-sidebar-primary'],
                ['Approvals', health?.pendingApprovals ?? 0, 'text-primary-foreground'],
              ].map(([label, value, color]) => (
                <div className="rounded-xl bg-primary-foreground/[0.07] px-3 py-3" key={String(label)} data-testid={`metric-${String(label).toLowerCase().replace(' ', '-')}`}>
                  <p className="font-mono-ui text-[9px] uppercase tracking-wider text-primary-foreground/45">{label}</p>
                  <p className={`mt-2 font-display text-2xl font-bold ${color}`}>{value}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function ApprovalsPanel({ approvals, isLoading, isError, onRetry }: { approvals?: ApprovalRequest[]; isLoading: boolean; isError: boolean; onRetry: () => void }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6" data-testid="panel-pending-approvals">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-mono-ui text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Human decisions</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight">Needs your eye</h2>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/15 text-accent-foreground"><ShieldAlert className="h-4 w-4" /></div>
      </div>
      <div className="mt-5">
        {isLoading ? <LoadingLines count={3} /> : isError ? <QueryError label="pending approvals" onRetry={onRetry} /> : approvals && approvals.length > 0 ? (
          <div className="space-y-2">
            {approvals.map((approval) => (
              <div className="group rounded-xl border border-border bg-background/55 p-3.5 transition-colors hover:border-accent/45" key={approval.id} data-testid={`approval-${approval.id}`}>
                <div className="flex items-start gap-3">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${approval.riskLevel === 'red' ? 'bg-destructive' : approval.riskLevel === 'yellow' ? 'bg-sidebar-primary' : 'bg-accent'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold leading-5 text-foreground">{approval.title}</p>
                      <span className="shrink-0 font-mono-ui text-[9px] uppercase tracking-wider text-muted-foreground">{approval.riskLevel}</span>
                    </div>
                    {approval.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{approval.description}</p>}
                    <p className="mt-2 font-mono-ui text-[10px] text-muted-foreground/70">{formatDate(approval.createdAt)} · {statusLabel(approval.status)}</p>
                  </div>
                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
            <Check className="mx-auto h-5 w-5 text-accent" />
            <p className="mt-3 text-sm font-semibold text-foreground">Nothing waiting on you</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">The decision queue is clear.</p>
          </div>
        )}
      </div>
    </section>
  );
}

function ActiveWorkPanel({ runs, isLoading, isError, onRetry }: { runs?: AgentRun[]; isLoading: boolean; isError: boolean; onRetry: () => void }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6" data-testid="panel-active-work">
      <div className="flex items-start justify-between">
        <div>
          <p className="font-mono-ui text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Work in motion</p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight">Active runs</h2>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sidebar-primary/20 text-foreground"><Zap className="h-4 w-4" /></div>
      </div>
      <div className="mt-5">
        {isLoading ? <LoadingLines count={3} /> : isError ? <QueryError label="active runs" onRetry={onRetry} /> : runs && runs.length > 0 ? (
          <div className="space-y-1">
            {runs.map((run) => (
              <div className="flex gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-background/70" key={run.id} data-testid={`run-${run.id}`}>
                <div className="relative flex w-5 justify-center">
                  <span className="mt-1.5 h-2 w-2 rounded-full bg-accent shadow-[0_0_0_4px_hsl(var(--accent)/0.12)]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold leading-5 text-foreground">{run.taskTitle ?? 'Untitled creative task'}</p>
                    <span className="shrink-0 font-mono-ui text-[9px] uppercase tracking-wider text-muted-foreground">{statusLabel(run.status)}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{run.agentRole ?? 'D1 agent'} · updated {formatTime(run.updatedAt)}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
            <Clock3 className="mx-auto h-5 w-5 text-muted-foreground" />
            <p className="mt-3 text-sm font-semibold text-foreground">No active work right now</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">The project is quiet. That can be useful information too.</p>
          </div>
        )}
      </div>
    </section>
  );
}

function ProjectHeader({ project, isLoading, isError, onRetry }: { project?: Project; isLoading: boolean; isError: boolean; onRetry: () => void }) {
  if (isLoading) {
    return <div className="animate-pulse space-y-3"><div className="h-3 w-24 rounded bg-muted" /><div className="h-10 w-2/3 rounded bg-muted" /><div className="h-4 w-1/2 rounded bg-muted" /></div>;
  }
  if (isError || !project) return <QueryError label="project context" onRetry={onRetry} />;
  return (
    <div className="animate-rise-in">
      <div className="flex flex-wrap items-center gap-2 font-mono-ui text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        <span>Project context</span><span className="text-border">/</span><span>{project.engine || 'Engine not set'}</span>
        <span className="rounded-full bg-accent/15 px-2 py-1 text-[9px] text-accent-foreground">{statusLabel(project.status)}</span>
      </div>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <h1 className="font-display text-4xl font-bold tracking-[-0.04em] text-foreground sm:text-5xl">{project.name}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">{project.description || 'This project has not written its one-line direction yet.'}</p>
        </div>
        <div className="text-right font-mono-ui text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
          <p>{project.visibility || 'Visibility not set'}</p>
          <p className="mt-1 text-muted-foreground/70">Updated {formatDate(project.updatedAt)}</p>
        </div>
      </div>
    </div>
  );
}

function ProjectWorkspace({ projectId, projectFromList }: { projectId: string; projectFromList?: Project }) {
  const projectQuery = useGetProject(projectId, { query: { enabled: Boolean(projectId), queryKey: getGetProjectQueryKey(projectId) } });
  const healthQuery = useGetProjectHealth(projectId, { query: { enabled: Boolean(projectId), queryKey: getGetProjectHealthQueryKey(projectId) } });
  const approvalsQuery = useGetPendingApprovals(projectId, { query: { enabled: Boolean(projectId), queryKey: getGetPendingApprovalsQueryKey(projectId) } });
  const runsQuery = useGetActiveAgentRuns(projectId, { query: { enabled: Boolean(projectId), queryKey: getGetActiveAgentRunsQueryKey(projectId) } });
  const project = projectQuery.data ?? projectFromList;

  const refreshAll = () => {
    void Promise.all([projectQuery.refetch(), healthQuery.refetch(), approvalsQuery.refetch(), runsQuery.refetch()]);
  };

  return (
    <main className="min-w-0 flex-1">
      <div className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8 sm:py-9 xl:px-12">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-accent" />
            <span data-testid="status-live">Live project read</span>
          </div>
          <button
            type="button"
            onClick={refreshAll}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground"
            data-testid="button-refresh-project"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh read
          </button>
        </div>

        <div className="mt-8">
          <ProjectHeader project={project} isLoading={projectQuery.isLoading} isError={projectQuery.isError} onRetry={() => void projectQuery.refetch()} />
        </div>

        <div className="mt-9 grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(330px,0.65fr)]">
          <HealthPanel health={healthQuery.data} isLoading={healthQuery.isLoading} isError={healthQuery.isError} onRetry={() => void healthQuery.refetch()} />
          <div className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6" data-testid="panel-project-notes">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono-ui text-[10px] uppercase tracking-[0.18em] text-muted-foreground">The north star</p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-tight">What are we making?</h2>
              </div>
              <Settings2 className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="mt-5 text-sm leading-6 text-foreground/75">{project?.description || 'A project direction will appear here when one is recorded.'}</p>
            <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
              <span className="font-mono-ui text-[10px] uppercase tracking-wider text-muted-foreground">Last shaped</span>
              <span className="text-xs font-medium text-muted-foreground">{formatDate(project?.updatedAt)}</span>
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <ApprovalsPanel approvals={approvalsQuery.data} isLoading={approvalsQuery.isLoading} isError={approvalsQuery.isError} onRetry={() => void approvalsQuery.refetch()} />
          <ActiveWorkPanel runs={runsQuery.data} isLoading={runsQuery.isLoading} isError={runsQuery.isError} onRetry={() => void runsQuery.refetch()} />
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-xs text-muted-foreground">
          <span className="font-mono-ui uppercase tracking-wider">D1 / build intelligence</span>
          <span>Only the signals that help you decide what happens next.</span>
        </div>
      </div>
    </main>
  );
}

function Workspace({ routeProjectId }: { routeProjectId?: string }) {
  const projectsQuery = useListProjects();
  const projects = projectsQuery.data ?? [];
  const selectedId = routeProjectId ?? projects[0]?.id ?? '';
  const projectFromList = projects.find((project) => project.id === selectedId);

  if (projectsQuery.isLoading) {
    return (
      <div className="flex min-h-screen bg-background">
        <div className="hidden w-[258px] animate-pulse bg-sidebar lg:block" />
        <main className="flex-1 p-8"><div className="mx-auto max-w-4xl space-y-5"><div className="h-4 w-28 rounded bg-muted" /><div className="h-12 w-2/3 rounded bg-muted" /><div className="h-56 rounded-2xl bg-muted" /></div></main>
      </div>
    );
  }

  if (projectsQuery.isError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="w-full max-w-md"><QueryError label="projects" onRetry={() => void projectsQuery.refetch()} /></div>
      </div>
    );
  }

  if (projects.length === 0) return <EmptyProjects />;

  return (
    <div className="min-h-screen bg-background">
      <div className="flex min-h-screen">
        <Sidebar projects={projects} selectedId={selectedId} />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileHeader projects={projects} selectedId={selectedId} />
          <ProjectWorkspace projectId={selectedId} projectFromList={projectFromList} />
        </div>
      </div>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/projects/:projectId">
        <ProjectRoute />
      </Route>
      <Route path="/">
        <Workspace />
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function ProjectRoute() {
  const params = useParams();
  return <Workspace routeProjectId={params.projectId} />;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <RoutedErrorBoundary>
            <Router />
          </RoutedErrorBoundary>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
import { type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  Clock3,
  Command,
  Compass,
  FolderKanban,
  Layers3,
  ListTodo,
  Milestone,
  RefreshCw,
  Scale,
  ShieldAlert,
  Sparkles,
  Target,
  Timer,
  Waypoints,
  Zap,
} from 'lucide-react';
import {
  getGetActiveAgentRunsQueryKey,
  getGetPendingApprovalsQueryKey,
  getGetProjectOverviewQueryKey,
  getGetProjectQueryKey,
  getGetProjectWorkQueueQueryKey,
  type AgentRun,
  type ApprovalRequest,
  type Decision,
  type Project,
  type ProjectHealth,
  type ProjectOverview,
  type ProjectWorkQueue,
  type Task,
  type TimelineEntry,
  useGetActiveAgentRuns,
  useGetPendingApprovals,
  useGetProject,
  useGetProjectOverview,
  useGetProjectWorkQueue,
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
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

function statusLabel(status?: string) {
  return (status ?? 'unknown').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function projectInitials(name?: string) {
  return (name ?? 'D2')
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
  const inQueue = location.includes('/queue');
  const inProject = location.startsWith('/projects/') && !inQueue;
  const inDesk = !location.startsWith('/projects/');
  const queueHref = selectedId ? `/projects/${selectedId}/queue` : '/';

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
            className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${inDesk ? 'bg-sidebar-accent text-sidebar-foreground' : 'text-sidebar-foreground/55 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground'}`}
            data-testid="button-nav-overview"
          >
            <Target className="h-4 w-4" />
            <span>Director’s desk</span>
            {inDesk && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-sidebar-primary" />}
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
          <Link
            href={queueHref}
            className={`group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${inQueue ? 'bg-sidebar-accent text-sidebar-foreground' : 'text-sidebar-foreground/55 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground'}`}
            data-testid="link-nav-queue"
          >
            <ListTodo className="h-4 w-4" />
            <span>Work queue</span>
            {inQueue && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-sidebar-primary" />}
          </Link>
        </nav>
      </div>

      <div className="mt-auto rounded-xl border border-sidebar-border bg-sidebar-accent/55 p-3.5">
        <div className="flex items-center gap-2 text-sidebar-primary">
          <Sparkles className="h-3.5 w-3.5" />
          <span className="font-mono-ui text-[10px] uppercase tracking-[0.16em]">D2 scope</span>
        </div>
        <p className="mt-2 text-xs leading-5 text-sidebar-foreground/55">The whole project in one considered read, so the next move has context.</p>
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
  const [location] = useLocation();
  const inQueue = location.includes('/queue');
  return (
    <header className="border-b border-sidebar-border bg-sidebar px-4 py-3 text-sidebar-foreground lg:hidden">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => setLocation('/')} className="flex items-center gap-2.5" data-testid="button-mobile-home">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">d1</span>
          <span className="font-display text-base font-bold">director</span>
        </button>
        {projects.length > 0 && <div className="w-[52%]"><ProjectSelector projects={projects} selectedId={selectedId} /></div>}
      </div>
      <nav className="mt-3 flex gap-2" aria-label="Workspace navigation">
        <Link href="/" className={`rounded-lg px-3 py-2 text-xs font-semibold ${!location.startsWith('/projects/') ? 'bg-sidebar-accent text-sidebar-foreground' : 'text-sidebar-foreground/60'}`}>Director’s desk</Link>
        <Link href={selectedId ? `/projects/${selectedId}` : '/'} className={`rounded-lg px-3 py-2 text-xs font-semibold ${location.startsWith('/projects/') && !inQueue ? 'bg-sidebar-accent text-sidebar-foreground' : 'text-sidebar-foreground/60'}`}>Project context</Link>
        <Link href={selectedId ? `/projects/${selectedId}/queue` : '/'} className={`rounded-lg px-3 py-2 text-xs font-semibold ${inQueue ? 'bg-sidebar-accent text-sidebar-foreground' : 'text-sidebar-foreground/60'}`}>Work queue</Link>
      </nav>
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
        <p className="mx-auto mt-4 max-w-sm text-sm leading-6 text-muted-foreground">Once a project is available, its intelligence, active work, and decisions will have a home here.</p>
        <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-medium text-muted-foreground">
          <CircleDashed className="h-3.5 w-3.5 text-accent" /> Waiting for project context
        </div>
      </div>
    </div>
  );
}

function ProjectHeader({ project, isLoading, isError, onRetry }: { project?: Project; isLoading: boolean; isError: boolean; onRetry: () => void }) {
  if (isLoading) {
    return <div className="animate-pulse space-y-3"><div className="h-3 w-24 rounded bg-muted" /><div className="h-10 w-2/3 rounded bg-muted" /><div className="h-4 w-1/2 rounded bg-muted" /></div>;
  }
  if (isError || !project) return <QueryError label="project context" onRetry={onRetry} />;
  return (
    <div className="animate-rise-in" data-testid="project-header">
      <div className="flex flex-wrap items-center gap-2 font-mono-ui text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        <span>Project overview</span><span className="text-border">/</span><span>{project.engine || 'Engine not set'}</span>
        <span className="rounded-full bg-accent/15 px-2 py-1 text-[9px] text-accent-foreground">{statusLabel(project.status)}</span>
      </div>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <h1 className="font-display text-4xl font-bold tracking-[-0.04em] text-foreground sm:text-5xl" data-testid="text-project-name">{project.name}</h1>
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

function SectionHeading({ eyebrow, title, icon: Icon, count }: { eyebrow: string; title: string; icon: typeof Compass; count?: number }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <Icon className="h-3.5 w-3.5 text-accent-foreground" />
          <p className="font-mono-ui text-[10px] uppercase tracking-[0.18em]">{eyebrow}</p>
        </div>
        <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground">{title}</h2>
      </div>
      {typeof count === 'number' && <span className="rounded-full bg-muted px-2.5 py-1 font-mono-ui text-[10px] text-muted-foreground">{count}</span>}
    </div>
  );
}

function IdentityPanel({ overview }: { overview: ProjectOverview }) {
  const identity = overview.identity;
  return (
    <section className="relative overflow-hidden rounded-2xl border border-primary/10 bg-primary p-6 text-primary-foreground shadow-[0_14px_32px_rgba(33,39,49,0.14)] md:p-7" data-testid="panel-project-identity">
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full border-[32px] border-sidebar-primary/10" />
      <div className="relative">
        <div className="flex items-center gap-2 text-sidebar-primary">
          <Compass className="h-4 w-4" />
          <span className="font-mono-ui text-[10px] uppercase tracking-[0.2em]">Project intelligence</span>
        </div>
        <div className="mt-6 grid gap-7 md:grid-cols-[0.82fr_1.18fr]">
          <div>
            <p className="font-mono-ui text-[10px] uppercase tracking-[0.17em] text-primary-foreground/45">Genre / type</p>
            <p className="mt-2 font-display text-3xl font-bold tracking-tight" data-testid="text-project-genre">{identity.genre || 'Not defined yet'}</p>
            <div className="mt-6 border-t border-primary-foreground/10 pt-5">
              <p className="font-mono-ui text-[10px] uppercase tracking-[0.17em] text-primary-foreground/45">Player promise</p>
              <p className="mt-2 max-w-md text-sm leading-6 text-primary-foreground/80" data-testid="text-player-promise">{identity.playerPromise || 'The player promise has not been recorded yet.'}</p>
            </div>
          </div>
          <div className="border-t border-primary-foreground/10 pt-5 md:border-l md:border-t-0 md:pl-7 md:pt-0">
            <p className="font-mono-ui text-[10px] uppercase tracking-[0.17em] text-primary-foreground/45">Core gameplay loop</p>
            <p className="mt-3 max-w-xl font-display text-2xl font-semibold leading-tight text-primary-foreground" data-testid="text-core-loop">{identity.coreLoop || 'The loop is waiting for its first clear articulation.'}</p>
            <div className="mt-6 flex items-center gap-2 text-xs text-primary-foreground/45">
              <Waypoints className="h-3.5 w-3.5" /> The north star for the current build
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function HealthPanel({ health }: { health: ProjectHealth }) {
  const blocked = health.blockedTasks ?? 0;
  const openTasks = health.openTasks ?? 0;
  const openDecisions = health.openDecisions ?? 0;
  const isGood = blocked === 0 && openTasks < 8;
  const metrics = [
    ['Open tasks', openTasks, 'text-sidebar-primary'],
    ['Blocked', blocked, 'text-destructive-foreground'],
    ['Open decisions', openDecisions, 'text-primary-foreground'],
  ] as const;
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6" data-testid="panel-project-health">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-muted-foreground"><Activity className="h-3.5 w-3.5 text-accent-foreground" /><p className="font-mono-ui text-[10px] uppercase tracking-[0.18em]">Project health</p></div>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight">The signal right now</h2>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${isGood ? 'bg-accent/20 text-accent-foreground' : 'bg-destructive/10 text-destructive'}`}>
          {isGood ? <CheckCircle2 className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5" />}
        </div>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {metrics.map(([label, value, color]) => (
          <div className="rounded-xl border border-border bg-background/55 px-3.5 py-3.5" key={label} data-testid={`metric-${label.toLowerCase().replaceAll(' ', '-')}`}>
            <p className="font-mono-ui text-[9px] uppercase tracking-wider text-muted-foreground">{label}</p>
            <p className={`mt-2 font-display text-2xl font-bold ${color}`}>{value}</p>
          </div>
        ))}
      </div>
      <div className="mt-5 grid gap-3 border-t border-border pt-4 text-xs text-muted-foreground sm:grid-cols-2">
        <p><span className="font-semibold text-foreground">{health.implementedRequirements ?? 0}</span> implemented of {health.activeRequirements ?? 0} active requirements</p>
        <p><span className="font-semibold text-foreground">{health.verifiedRequirements ?? 0}</span> verified · last activity {formatTime(health.lastActivityAt)}</p>
      </div>
    </section>
  );
}

function DevelopmentPanel({ overview }: { overview: ProjectOverview }) {
  const development = overview.development;
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6" data-testid="panel-development">
      <SectionHeading eyebrow="Development arc" title="Where the build is headed" icon={Milestone} count={development.roadmap.length} />
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-primary px-4 py-4 text-primary-foreground">
          <p className="font-mono-ui text-[9px] uppercase tracking-[0.16em] text-primary-foreground/50">Current phase</p>
          <p className="mt-2 font-display text-2xl font-bold" data-testid="text-development-phase">{development.phase || 'Not set'}</p>
        </div>
        <div className="rounded-xl border border-border bg-background/55 px-4 py-4">
          <p className="font-mono-ui text-[9px] uppercase tracking-[0.16em] text-muted-foreground">Current milestone</p>
          <p className="mt-2 font-display text-2xl font-bold text-foreground" data-testid="text-current-milestone">{development.currentMilestone || 'No milestone recorded'}</p>
        </div>
      </div>
      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-mono-ui text-[10px] uppercase tracking-[0.17em] text-muted-foreground">Roadmap</p>
          <span className="text-xs text-muted-foreground">{development.roadmap.length ? 'Persisted sequence' : 'No roadmap items yet'}</span>
        </div>
        {development.roadmap.length > 0 ? (
          <div className="space-y-2">
            {development.roadmap.map((task, index) => <TaskRow task={task} index={index} key={task.id} />)}
          </div>
        ) : (
          <EmptyCollection icon={<Waypoints className="h-5 w-5" />} title="The road is open" detail="Roadmap tasks will appear here when the project has a planned sequence." />
        )}
      </div>
    </section>
  );
}

function TaskRow({ task, index }: { task: Task; index: number }) {
  const blocked = task.blockedBy.length > 0 || task.status.toLowerCase().includes('block');
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-background/45 p-3.5 transition-colors hover:border-accent/50" data-testid={`row-task-${task.id}`}>
      <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono-ui text-[10px] ${blocked ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground'}`}>{String(index + 1).padStart(2, '0')}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="text-sm font-semibold leading-5 text-foreground">{task.title}</p>
          <span className={`rounded-full px-2 py-1 font-mono-ui text-[9px] uppercase tracking-wide ${blocked ? 'bg-destructive/10 text-destructive' : 'bg-accent/15 text-accent-foreground'}`}>{statusLabel(task.status)}</span>
        </div>
        {task.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{task.description}</p>}
        <p className="mt-2 font-mono-ui text-[9px] uppercase tracking-wider text-muted-foreground/70">{statusLabel(task.type)} · {statusLabel(task.priority)} priority · updated {formatDate(task.updatedAt)}</p>
      </div>
    </div>
  );
}

function EmptyCollection({ icon, title, detail }: { icon: ReactNode; title: string; detail: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border px-4 py-7 text-center">
      <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground">{icon}</div>
      <p className="mt-3 text-sm font-semibold text-foreground">{title}</p>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-muted-foreground">{detail}</p>
    </div>
  );
}

function TaskCollection({ title, eyebrow, tasks, icon: Icon, emptyTitle, emptyDetail, testId }: { title: string; eyebrow: string; tasks: Task[]; icon: typeof ListTodo; emptyTitle: string; emptyDetail: string; testId: string }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6" data-testid={testId}>
      <SectionHeading eyebrow={eyebrow} title={title} icon={Icon} count={tasks.length} />
      <div className="mt-5">
        {tasks.length > 0 ? <div className="space-y-2">{tasks.map((task, index) => <TaskRow task={task} index={index} key={task.id} />)}</div> : <EmptyCollection icon={<Icon className="h-5 w-5" />} title={emptyTitle} detail={emptyDetail} />}
      </div>
    </section>
  );
}

function ChangesPanel({ changes }: { changes: TimelineEntry[] }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6" data-testid="panel-recent-changes">
      <SectionHeading eyebrow="Project memory" title="Recent changes" icon={Clock3} count={changes.length} />
      <div className="mt-5">
        {changes.length > 0 ? (
          <div className="space-y-1">
            {changes.map((change) => (
              <div className="relative flex gap-3 rounded-xl px-2 py-3 hover:bg-background/65" key={`${change.type}-${change.id}`} data-testid={`change-${change.id}`}>
                <div className="relative flex w-5 shrink-0 justify-center"><span className="mt-1.5 h-2 w-2 rounded-full bg-accent shadow-[0_0_0_4px_hsl(var(--accent)/0.12)]" /></div>
                <div className="min-w-0">
                  <p className="text-sm leading-5 text-foreground">{change.summary}</p>
                  <p className="mt-1 font-mono-ui text-[9px] uppercase tracking-wider text-muted-foreground">{change.actor} · {formatTime(change.occurredAt)} · {statusLabel(change.type)}</p>
                </div>
              </div>
            ))}
          </div>
        ) : <EmptyCollection icon={<Clock3 className="h-5 w-5" />} title="No recent movement" detail="New evidence, task work, and project events will leave a trace here." />}
      </div>
    </section>
  );
}

function DecisionsPanel({ decisions }: { decisions: Decision[] }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6" data-testid="panel-important-decisions">
      <SectionHeading eyebrow="Direction held" title="Important decisions" icon={Scale} count={decisions.length} />
      <div className="mt-5">
        {decisions.length > 0 ? (
          <div className="space-y-2">
            {decisions.map((decision) => (
              <div className="rounded-xl border border-border bg-background/45 p-4" key={decision.id} data-testid={`decision-${decision.id}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-semibold leading-5 text-foreground">{decision.title}</p>
                  <span className={`rounded-full px-2 py-1 font-mono-ui text-[9px] uppercase tracking-wide ${decision.riskLevel.toLowerCase() === 'red' ? 'bg-destructive/10 text-destructive' : 'bg-accent/15 text-accent-foreground'}`}>{statusLabel(decision.status)}</span>
                </div>
                {decision.context && <p className="mt-2 text-xs leading-5 text-muted-foreground">{decision.context}</p>}
                {decision.rationale && <p className="mt-3 border-l-2 border-accent/60 pl-3 text-xs leading-5 text-foreground/75">{decision.rationale}</p>}
                <p className="mt-3 font-mono-ui text-[9px] uppercase tracking-wider text-muted-foreground/70">{statusLabel(decision.category)} · {decision.riskLevel} risk · recorded {formatDate(decision.updatedAt)}</p>
              </div>
            ))}
          </div>
        ) : <EmptyCollection icon={<Scale className="h-5 w-5" />} title="No decisions on record" detail="Important choices will stay visible here as the project finds its shape." />}
      </div>
    </section>
  );
}

function ApprovalsPanel({ approvals, isLoading, isError, onRetry }: { approvals?: ApprovalRequest[]; isLoading: boolean; isError: boolean; onRetry: () => void }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6" data-testid="panel-pending-approvals">
      <SectionHeading eyebrow="Human decisions" title="Needs your eye" icon={ShieldAlert} count={approvals?.length ?? 0} />
      <div className="mt-5">
        {isLoading ? <LoadingLines count={2} /> : isError ? <QueryError label="pending approvals" onRetry={onRetry} /> : approvals && approvals.length > 0 ? (
          <div className="space-y-2">
            {approvals.map((approval) => (
              <div className="rounded-xl border border-border bg-background/55 p-3.5 transition-colors hover:border-accent/45" key={approval.id} data-testid={`approval-${approval.id}`}>
                <div className="flex items-start gap-3">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${approval.riskLevel === 'red' ? 'bg-destructive' : approval.riskLevel === 'yellow' ? 'bg-sidebar-primary' : 'bg-accent'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold leading-5 text-foreground">{approval.title}</p><span className="shrink-0 font-mono-ui text-[9px] uppercase tracking-wider text-muted-foreground">{approval.riskLevel}</span></div>
                    {approval.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">{approval.description}</p>}
                    <p className="mt-2 font-mono-ui text-[10px] text-muted-foreground/70">{formatDate(approval.createdAt)} · {statusLabel(approval.status)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : <EmptyCollection icon={<Check className="h-5 w-5" />} title="Nothing waiting on you" detail="The decision queue is clear." />}
      </div>
    </section>
  );
}

function ActiveWorkPanel({ runs, isLoading, isError, onRetry }: { runs?: AgentRun[]; isLoading: boolean; isError: boolean; onRetry: () => void }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6" data-testid="panel-active-work">
      <SectionHeading eyebrow="Work in motion" title="Active runs" icon={Zap} count={runs?.length ?? 0} />
      <div className="mt-5">
        {isLoading ? <LoadingLines count={2} /> : isError ? <QueryError label="active runs" onRetry={onRetry} /> : runs && runs.length > 0 ? (
          <div className="space-y-1">
            {runs.map((run) => (
              <div className="flex gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-background/70" key={run.id} data-testid={`run-${run.id}`}>
                <div className="relative flex w-5 justify-center"><span className="mt-1.5 h-2 w-2 rounded-full bg-accent shadow-[0_0_0_4px_hsl(var(--accent)/0.12)]" /></div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold leading-5 text-foreground">{run.taskTitle ?? 'Untitled creative task'}</p><span className="shrink-0 font-mono-ui text-[9px] uppercase tracking-wider text-muted-foreground">{statusLabel(run.status)}</span></div>
                  <p className="mt-1 text-xs text-muted-foreground">{run.agentRole ?? 'D1 agent'} · updated {formatTime(run.updatedAt)}</p>
                </div>
              </div>
            ))}
          </div>
        ) : <EmptyCollection icon={<Timer className="h-5 w-5" />} title="No active work right now" detail="The project is quiet. That can be useful information too." />}
      </div>
    </section>
  );
}

function OverviewLoading() {
  return (
    <div className="space-y-5" aria-label="Loading project overview">
      <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      <div className="grid gap-5 xl:grid-cols-2"><div className="h-80 animate-pulse rounded-2xl bg-muted" /><div className="h-80 animate-pulse rounded-2xl bg-muted" /></div>
    </div>
  );
}

function queueStatus(status?: string) {
  return (status ?? 'unknown').toLowerCase().replaceAll('-', '_').replaceAll(' ', '_');
}

function QueueCard({ title, description, status, meta, tone = 'neutral' }: { title: string; description?: string; status: string; meta?: string; tone?: 'neutral' | 'yellow' | 'red' | 'green' }) {
  const toneClass = tone === 'red'
    ? 'border-destructive/25 bg-destructive/[0.045]'
    : tone === 'yellow'
      ? 'border-sidebar-primary/30 bg-sidebar-primary/[0.06]'
      : tone === 'green'
        ? 'border-accent/25 bg-accent/[0.06]'
        : 'border-border bg-background/55';
  const statusClass = tone === 'red' ? 'bg-destructive/10 text-destructive' : tone === 'yellow' ? 'bg-sidebar-primary/20 text-foreground' : tone === 'green' ? 'bg-accent/15 text-accent-foreground' : 'bg-muted text-muted-foreground';
  return (
    <article className={`rounded-xl border p-4 ${toneClass}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 flex-1 text-sm font-semibold leading-5 text-foreground">{title}</h3>
        <span className={`shrink-0 rounded-full px-2 py-1 font-mono-ui text-[9px] uppercase tracking-wide ${statusClass}`}>{statusLabel(status)}</span>
      </div>
      {description && <p className="mt-2 text-xs leading-5 text-muted-foreground">{description}</p>}
      {meta && <p className="mt-3 font-mono-ui text-[9px] uppercase tracking-wider text-muted-foreground/75">{meta}</p>}
    </article>
  );
}

function QueueGroup({ title, entries, emptyLabel }: { title: string; entries: ReactNode[]; emptyLabel?: string }) {
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-mono-ui text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{title}</h3>
        <span className="font-mono-ui text-[10px] text-muted-foreground/70">{entries.length}</span>
      </div>
      {entries.length ? <div className="space-y-2">{entries}</div> : <p className="rounded-lg border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">{emptyLabel ?? 'Nothing in this lane.'}</p>}
    </div>
  );
}

function QueueSkeleton() {
  return (
    <div className="space-y-5" aria-label="Loading work queue" role="status">
      <div className="h-32 animate-pulse rounded-2xl bg-muted" />
      <div className="grid gap-5 xl:grid-cols-2">
        {[0, 1].map((column) => <div className="min-h-72 rounded-2xl border border-border bg-card p-5" key={column}><div className="h-6 w-40 animate-pulse rounded bg-muted" /><div className="mt-6 space-y-3">{[0, 1, 2].map((row) => <div className="h-20 animate-pulse rounded-xl bg-muted" key={row} />)}</div></div>)}
      </div>
    </div>
  );
}

function WorkQueuePanel({ queue }: { queue: ProjectWorkQueue }) {
  const attentionItems: ReactNode[] = [];
  queue.pendingApprovals
    .filter((approval) => approval.riskLevel === 'yellow' || approval.riskLevel === 'red')
    .forEach((approval) => attentionItems.push(
      <QueueCard key={`approval-${approval.id}`} title={approval.title} description={approval.description} status={approval.status} tone={approval.riskLevel} meta={`Approval · ${approval.riskLevel} risk · ${formatDate(approval.createdAt)}`} />,
    ));
  queue.unresolvedDecisions.forEach((decision) => attentionItems.push(
    <QueueCard key={`decision-${decision.id}`} title={decision.title} description={decision.context || decision.rationale} status={decision.status} tone={decision.riskLevel.toLowerCase() === 'critical' ? 'red' : decision.riskLevel.toLowerCase() === 'high' ? 'yellow' : 'neutral'} meta={`Decision · ${statusLabel(decision.category)} · ${decision.riskLevel} risk`} />,
  ));
  queue.blockedTasks.forEach((task) => attentionItems.push(
    <QueueCard key={`task-${task.id}`} title={task.title} description={task.description} status={task.status} tone="red" meta={`Blocked task · ${statusLabel(task.priority)} priority · updated ${formatDate(task.updatedAt)}`} />,
  ));
  queue.warnings.forEach((warning) => attentionItems.push(
    <QueueCard key={`warning-${warning.id}`} title={warning.title} description={warning.description} status={`${warning.severity} severity`} tone={warning.severity} meta={`${statusLabel(warning.entityKind)} · ${warning.entityId}`} />,
  ));

  const runStatuses = queue.agentRuns.map((run) => ({ run, status: queueStatus(run.status) }));
  const awaitingRuns = runStatuses.filter(({ status }) => status.includes('approval') || status.includes('review'));
  const failedRuns = runStatuses.filter(({ status }) => !status.includes('approval') && (status.includes('fail') || status.includes('cancel')));
  const completedRuns = runStatuses.filter(({ status }) => !status.includes('approval') && !status.includes('fail') && !status.includes('cancel') && (status.includes('complete') || status === 'done' || status === 'succeeded'));
  const queuedRuns = runStatuses.filter(({ status }) => status === 'queued');
  const activeRunStates = ['active', 'running', 'in_progress', 'started', 'processing'];
  const activeRuns = runStatuses.filter(({ status }) => activeRunStates.includes(status));
  const otherRuns = runStatuses.filter(({ status }) =>
    !status.includes('approval') &&
    !status.includes('review') &&
    !status.includes('fail') &&
    !status.includes('cancel') &&
    !status.includes('complete') &&
    status !== 'done' &&
    status !== 'succeeded' &&
    status !== 'queued' &&
    !activeRunStates.includes(status),
  );
  const renderRun = ({ run }: { run: AgentRun }) => (
    <QueueCard
      key={`run-${run.id}`}
      title={run.taskTitle || 'Untitled agent run'}
      description={run.error}
      status={run.status}
      tone={queueStatus(run.status).includes('fail') || queueStatus(run.status).includes('cancel') ? 'red' : queueStatus(run.status).includes('complete') || queueStatus(run.status) === 'done' || queueStatus(run.status) === 'succeeded' ? 'green' : 'neutral'}
      meta={`${run.agentRole || 'Game Dev agent'} · ${run.completedAt ? `completed ${formatTime(run.completedAt)}` : `updated ${formatTime(run.updatedAt)}`}`}
    />
  );
  const queuedOrders = queue.queuedWorkOrders.map((order) => (
    <QueueCard key={`queued-order-${order.id}`} title={order.title} description={order.intent} status={order.status} meta={`${order.targetAgentRole} · ${order.riskLevel} risk · updated ${formatTime(order.updatedAt)}`} />
  ));
  const awaitingOrders = queue.awaitingApprovalWorkOrders.map((order) => (
    <QueueCard key={`approval-order-${order.id}`} title={order.title} description={order.intent} status={order.status} tone={order.riskLevel === 'red' ? 'red' : 'yellow'} meta={`${order.targetAgentRole} · awaiting human approval · ${formatTime(order.updatedAt)}`} />
  ));

  return (
    <div className="grid items-start gap-5 xl:grid-cols-2" data-testid="work-queue-content">
      <section className="rounded-2xl border border-sidebar-primary/25 bg-card p-5 shadow-sm md:p-6" data-testid="panel-needs-you">
        <div className="flex items-start justify-between gap-4">
          <div><div className="flex items-center gap-2 text-sidebar-primary"><ShieldAlert className="h-4 w-4" /><p className="font-mono-ui text-[10px] uppercase tracking-[0.18em]">Human attention</p></div><h2 className="mt-2 font-display text-2xl font-bold tracking-tight">Needs You</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">Only persisted items that need a director’s attention.</p></div>
          <span className="rounded-full bg-sidebar-primary/15 px-2.5 py-1 font-mono-ui text-[10px] text-foreground">{attentionItems.length}</span>
        </div>
        <div className="mt-5">
          {attentionItems.length ? <div className="space-y-2">{attentionItems}</div> : <EmptyCollection icon={<CheckCircle2 className="h-5 w-5" />} title="Nothing needs your attention" detail="No pending approvals, unresolved decisions, blockers, or warnings are recorded." />}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6" data-testid="panel-game-dev-working">
        <div className="flex items-start justify-between gap-4">
          <div><div className="flex items-center gap-2 text-accent-foreground"><Zap className="h-4 w-4" /><p className="font-mono-ui text-[10px] uppercase tracking-[0.18em]">Delegated work</p></div><h2 className="mt-2 font-display text-2xl font-bold tracking-tight">Game Dev Is Working</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">Execution state from recorded runs and work orders. No agent actions are available here.</p></div>
          <span className="rounded-full bg-muted px-2.5 py-1 font-mono-ui text-[10px] text-muted-foreground">{queue.agentRuns.length + queue.queuedWorkOrders.length + queue.awaitingApprovalWorkOrders.length}</span>
        </div>
        <div className="mt-6 space-y-6">
          <QueueGroup title="Runs awaiting approval" entries={awaitingRuns.map(renderRun)} emptyLabel="No agent runs are awaiting approval." />
          <QueueGroup title="Work orders awaiting approval" entries={awaitingOrders} emptyLabel="No work orders are waiting for approval." />
          <QueueGroup title="Active runs" entries={activeRuns.map(renderRun)} emptyLabel="No active agent runs." />
          <QueueGroup title="Queued agent runs" entries={queuedRuns.map(renderRun)} emptyLabel="No agent runs are queued." />
          <QueueGroup title="Other recorded runs" entries={otherRuns.map(renderRun)} emptyLabel="No other run states are recorded." />
          <QueueGroup title="Queued work orders" entries={queuedOrders} emptyLabel="No work orders are queued." />
          <QueueGroup title="Recently completed runs" entries={completedRuns.map(renderRun)} emptyLabel="No completed runs are recorded." />
          <QueueGroup title="Failed or cancelled runs" entries={failedRuns.map(renderRun)} emptyLabel="No failed or cancelled runs." />
        </div>
      </section>
    </div>
  );
}

function ProjectQueueWorkspace({ projectId, projectFromList }: { projectId: string; projectFromList?: Project }) {
  const projectQuery = useGetProject(projectId, { query: { enabled: Boolean(projectId), queryKey: getGetProjectQueryKey(projectId) } });
  const queueQuery = useGetProjectWorkQueue(projectId, { query: { enabled: Boolean(projectId), queryKey: getGetProjectWorkQueueQueryKey(projectId) } });
  const project = projectQuery.data ?? projectFromList;
  const refresh = () => { void Promise.all([projectQuery.refetch(), queueQuery.refetch()]); };
  return (
    <main className="min-w-0 flex-1">
      <div className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8 sm:py-9 xl:px-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><span className="h-2 w-2 rounded-full bg-sidebar-primary" /><span>Persisted queue read</span></div>
          <button type="button" onClick={refresh} className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground" data-testid="button-refresh-queue"><RefreshCw className="h-3.5 w-3.5" /> Refresh queue</button>
        </div>
        <div className="mt-8"><ProjectHeader project={project} isLoading={projectQuery.isLoading && !projectFromList} isError={projectQuery.isError && !projectFromList} onRetry={() => void projectQuery.refetch()} /></div>
        <div className="mt-8">
          {queueQuery.isLoading ? <QueueSkeleton /> : queueQuery.isError || !queueQuery.data ? <div className="max-w-xl"><QueryError label="project work queue" onRetry={() => void queueQuery.refetch()} /></div> : <WorkQueuePanel queue={queueQuery.data} />}
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-xs text-muted-foreground">
          <span className="font-mono-ui uppercase tracking-wider">D3 / work queue</span><span>People decide. Game Dev agents execute.</span>
        </div>
      </div>
    </main>
  );
}

function ProjectWorkspace({ projectId, projectFromList }: { projectId: string; projectFromList?: Project }) {
  const projectQuery = useGetProject(projectId, { query: { enabled: Boolean(projectId), queryKey: getGetProjectQueryKey(projectId) } });
  const overviewQuery = useGetProjectOverview(projectId, { query: { enabled: Boolean(projectId), queryKey: getGetProjectOverviewQueryKey(projectId) } });
  const approvalsQuery = useGetPendingApprovals(projectId, { query: { enabled: Boolean(projectId), queryKey: getGetPendingApprovalsQueryKey(projectId) } });
  const runsQuery = useGetActiveAgentRuns(projectId, { query: { enabled: Boolean(projectId), queryKey: getGetActiveAgentRunsQueryKey(projectId) } });
  const overview = overviewQuery.data;
  const project = overview?.project ?? projectQuery.data ?? projectFromList;

  const refreshAll = () => {
    void Promise.all([projectQuery.refetch(), overviewQuery.refetch(), approvalsQuery.refetch(), runsQuery.refetch()]);
  };

  return (
    <main className="min-w-0 flex-1">
      <div className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8 sm:py-9 xl:px-12">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><span className="h-2 w-2 rounded-full bg-accent" /><span data-testid="status-live">Live project read</span></div>
          <button type="button" onClick={refreshAll} className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/30 hover:text-foreground" data-testid="button-refresh-project">
            <RefreshCw className="h-3.5 w-3.5" /> Refresh read
          </button>
        </div>

        <div className="mt-8"><ProjectHeader project={project} isLoading={projectQuery.isLoading && !overview} isError={projectQuery.isError && !overview} onRetry={() => void projectQuery.refetch()} /></div>

        {overviewQuery.isLoading ? (
          <div className="mt-9"><OverviewLoading /></div>
        ) : overviewQuery.isError || !overview ? (
          <div className="mt-9 max-w-xl"><QueryError label="project intelligence overview" onRetry={() => void overviewQuery.refetch()} /></div>
        ) : (
          <div className="mt-9 space-y-5">
            <IdentityPanel overview={overview} />
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
              <DevelopmentPanel overview={overview} />
              <HealthPanel health={overview.health} />
            </div>
            <div className="grid gap-5 xl:grid-cols-2">
              <TaskCollection title="Active tasks" eyebrow="In the build" tasks={overview.activeTasks} icon={ListTodo} emptyTitle="No active tasks" emptyDetail="Nothing is currently marked as active in the persisted project read." testId="panel-active-tasks" />
              <TaskCollection title="Blockers" eyebrow="Needs a way through" tasks={overview.blockers} icon={ShieldAlert} emptyTitle="No blockers recorded" emptyDetail="There are no persisted blockers holding the current build still." testId="panel-blockers" />
            </div>
            <div className="grid gap-5 xl:grid-cols-2">
              <ChangesPanel changes={overview.recentChanges} />
              <DecisionsPanel decisions={overview.importantDecisions} />
            </div>
            <div className="grid gap-5 xl:grid-cols-2">
              <ApprovalsPanel approvals={approvalsQuery.data} isLoading={approvalsQuery.isLoading} isError={approvalsQuery.isError} onRetry={() => void approvalsQuery.refetch()} />
              <ActiveWorkPanel runs={runsQuery.data} isLoading={runsQuery.isLoading} isError={runsQuery.isError} onRetry={() => void runsQuery.refetch()} />
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-xs text-muted-foreground">
          <span className="font-mono-ui uppercase tracking-wider">D2 / project intelligence</span>
          <span>Enough context to decide what happens next.</span>
        </div>
      </div>
    </main>
  );
}

function Workspace({ routeProjectId, showQueue = false }: { routeProjectId?: string; showQueue?: boolean }) {
  const projectsQuery = useListProjects();
  const projects = projectsQuery.data ?? [];
  const selectedId = routeProjectId && projects.some((project) => project.id === routeProjectId) ? routeProjectId : projects[0]?.id ?? '';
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
    return <div className="flex min-h-screen items-center justify-center bg-background p-6"><div className="w-full max-w-md"><QueryError label="projects" onRetry={() => void projectsQuery.refetch()} /></div></div>;
  }

  if (projects.length === 0) return <EmptyProjects />;

  return (
    <div className="min-h-screen bg-background">
      <div className="flex min-h-screen">
        <Sidebar projects={projects} selectedId={selectedId} />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileHeader projects={projects} selectedId={selectedId} />
          {showQueue
            ? <ProjectQueueWorkspace projectId={selectedId} projectFromList={projectFromList} />
            : <ProjectWorkspace projectId={selectedId} projectFromList={projectFromList} />}
        </div>
      </div>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/projects/:projectId/queue"><QueueRoute /></Route>
      <Route path="/projects/:projectId"><ProjectRoute /></Route>
      <Route path="/"><Workspace /></Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function QueueRoute() {
  const params = useParams();
  return <Workspace routeProjectId={params.projectId} showQueue />;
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
          <RoutedErrorBoundary><Router /></RoutedErrorBoundary>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
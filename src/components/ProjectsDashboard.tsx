"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckSquare2, FolderKanban, Search, Users, X } from "lucide-react";
import { api } from "@/lib/client-api";
import { defaultProjectWorkflowSentence } from "@/lib/project-defaults";
import AppHeader from "./AppHeader";
import { useToast } from "./Toast";
import { isDeleteConfirmed } from "@/lib/project-delete";

type Member = { id: string; name: string; email: string; role: "OWNER" | "MEMBER" };
type Project = { id: string; slug: string; name: string; description: string; createdAt: string; updatedAt: string; role: "OWNER" | "MEMBER"; members: Member[]; cardCount: number; assignedCount: number; progress: number };

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-[#71e5aa] text-[#071019]">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
          <rect x="4" y="11" width="3.5" height="8" rx="1.2" /><rect x="10.25" y="5" width="3.5" height="14" rx="1.2" /><rect x="16.5" y="8" width="3.5" height="11" rx="1.2" />
        </svg>
      </div>
      <div className="flex items-baseline"><span className="text-lg font-bold text-white">CodeAlpha</span><span className="ml-2 text-sm text-slate-400">Projects</span></div>
    </div>
  );
}

export default function ProjectsDashboard({ user, projects: initialProjects, initialDrawerId, initialInvite, initialTab = "members", initialCreate = false }: { user: { id: string; name: string; email: string }; projects: Project[]; initialDrawerId?: string; initialInvite?: boolean; initialTab?: "members" | "settings"; initialCreate?: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [projects, setProjects] = useState(initialProjects);
  const [profileOpen, setProfileOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(initialCreate);
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [drawerProject, setDrawerProject] = useState<Project | null>(null);
  const [drawerTab, setDrawerTab] = useState<"members" | "settings">("members");
  const [memberEmail, setMemberEmail] = useState("");
  const [drawerError, setDrawerError] = useState("");
  const [drawerBusy, setDrawerBusy] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteTypedName, setDeleteTypedName] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "OWNER" | "MEMBER">("ALL");
  const [sort, setSort] = useState<"RECENT" | "NAME">("RECENT");
  const searchRef = useRef<HTMLInputElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const memberEmailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape" && deleteDialogOpen) { setDeleteDialogOpen(false); setDeleteTypedName(""); setDeleteError(""); return; }
      if (event.key === "Escape") { setCreateOpen(false); setProfileOpen(false); setDrawerProject(null); }
      if (event.key === "/" && !["INPUT", "TEXTAREA"].includes((event.target as HTMLElement)?.tagName)) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    const outside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) setProfileOpen(false);
    };
    window.addEventListener("keydown", close);
    document.addEventListener("mousedown", outside);
    return () => { window.removeEventListener("keydown", close); document.removeEventListener("mousedown", outside); };
  }, [deleteDialogOpen]);

  useEffect(() => {
    if (!initialDrawerId) return;
    const project = projects.find((item) => item.id === initialDrawerId);
    if (project) {
      setDrawerProject(project);
      setDrawerTab(initialTab === "settings" && project.role === "OWNER" ? "settings" : "members");
      if (initialInvite) {
        setDrawerTab("members");
        setTimeout(() => memberEmailRef.current?.focus(), 100);
      }
    }
  }, [initialDrawerId, initialInvite, initialTab, projects]);

  useEffect(() => {
    setProjects(initialProjects);
  }, [initialProjects]);

  const teammateIds = new Set(projects.flatMap((project) => project.members.filter((member) => member.id !== user.id).map((member) => member.id)));
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;
  const ownedCount = projects.filter((project) => project.role === "OWNER").length;
  const assignedOpenCount = projects.reduce((sum, project) => sum + project.assignedCount, 0);
  const visibleProjects = projects
    .filter((project) => roleFilter === "ALL" || project.role === roleFilter)
    .filter((project) => project.name.toLowerCase().includes(search.toLowerCase()) || project.description.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => sort === "RECENT"
      ? new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      : a.name.localeCompare(b.name));

  async function createProject(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!projectName.trim()) return setError("Enter a project name.");
    setBusy(true);
    try {
      const project = await api<{ id: string }>("/api/projects", { method: "POST", body: JSON.stringify({ name: projectName.trim(), description: projectDescription.trim() }) });
      router.push(`/projects/${project.id}/board`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create the project.");
      setBusy(false);
    }
  }

  async function signOut() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/login");
    router.refresh();
  }

  async function addMember(event: FormEvent) {
    event.preventDefault();
    if (!drawerProject) return;
    setDrawerBusy(true); setDrawerError("");
    try {
      const member = await api<{ role: "OWNER" | "MEMBER"; user: { id: string; name: string; email: string } }>(`/api/projects/${drawerProject.id}/members`, { method: "POST", body: JSON.stringify({ email: memberEmail.trim(), role: "MEMBER" }) });
      setDrawerProject((current) => current ? {
        ...current,
        members: current.members.some((item) => item.id === member.user.id)
          ? current.members
          : [...current.members, { id: member.user.id, name: member.user.name, email: member.user.email, role: member.role }],
      } : current);
      setProjects((current) => current.map((project) => project.id === drawerProject.id && !project.members.some((item) => item.id === member.user.id)
        ? { ...project, members: [...project.members, { id: member.user.id, name: member.user.name, email: member.user.email, role: member.role }] }
        : project));
      setMemberEmail("");
      router.refresh();
    } catch (err) { setDrawerError(err instanceof Error ? err.message : "Couldn't add member."); }
    setDrawerBusy(false);
  }

  async function removeMember(memberId: string) {
    if (!drawerProject) return;
    const leaving = memberId === user.id;
    if (leaving && !window.confirm("Leave this project?")) return;
    setDrawerBusy(true); setDrawerError("");
    try {
      await api(`/api/projects/${drawerProject.id}/members?userId=${encodeURIComponent(memberId)}`, { method: "DELETE" });
      if (leaving) {
        setProjects((current) => current.filter((project) => project.id !== drawerProject.id));
        setDrawerProject(null);
        router.refresh();
        setDrawerBusy(false);
        return;
      }
      setDrawerProject((current) => current ? { ...current, members: current.members.filter((member) => member.id !== memberId) } : current);
      setProjects((current) => current.map((project) => project.id === drawerProject.id
        ? { ...project, members: project.members.filter((member) => member.id !== memberId) }
        : project));
      router.refresh();
    } catch (err) { setDrawerError(err instanceof Error ? err.message : "Couldn't remove member."); }
    setDrawerBusy(false);
  }

  async function updateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!drawerProject || drawerBusy) return;
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const description = String(form.get("description") ?? "").trim();
    setDrawerBusy(true); setDrawerError("");
    try {
      await api(`/api/projects/${drawerProject.id}`, { method: "PATCH", body: JSON.stringify({ name, description }) });
      const updated = { ...drawerProject, name, description };
      setDrawerProject(updated);
      setProjects((current) => current.map((project) => (project.id === updated.id ? updated : project)));
      toast({ message: "Changes saved.", type: "success" });
    } catch (err) { const message = err instanceof Error ? err.message : "Couldn't update project."; setDrawerError(message); toast({ message, type: "error" }); }
    finally { setDrawerBusy(false); }
  }

  async function deleteProject() {
    if (!drawerProject || !isDeleteConfirmed(deleteTypedName, drawerProject.name) || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      await api(`/api/projects/${drawerProject.id}`, { method: "DELETE" });
      const deletedName = drawerProject.name;
      setProjects((current) => current.filter((project) => project.id !== drawerProject.id));
      setDeleteDialogOpen(false);
      setDeleteTypedName("");
      setDrawerProject(null);
      toast({ message: `${deletedName} deleted.`, type: "success" });
      router.refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Couldn't delete the project.");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#06090e] text-slate-200">
      <AppHeader user={user} breadcrumb="Projects" />

      <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-14">
        <p className="text-xs font-bold tracking-[0.22em] text-[#71e5aa]">YOUR WORKSPACE</p>
        <div className="mt-2 flex items-end justify-between gap-6">
          <div>
            <h1 className="text-5xl font-bold tracking-tight text-white">Projects</h1>
            <p className="mt-3 text-sm text-slate-400">Welcome back, {firstName}. Choose where you want to make progress today.</p>
          </div>
          <button type="button" onClick={() => setCreateOpen(true)} className="mb-1 flex h-12 shrink-0 items-center gap-2 rounded-xl bg-[#71e5aa] px-5 text-sm font-bold text-[#071019] hover:bg-[#84edb7]">
            <span className="text-xl leading-none">+</span> New project
          </button>
        </div>

        <section className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { icon: FolderKanban, title: "Projects", number: projects.length, caption: `${ownedCount} you own, ${projects.length - ownedCount} you joined` },
            { icon: Users, title: "Teammates", number: teammateIds.size, caption: "People you work with" },
            { icon: CheckSquare2, title: "Assigned to you", number: assignedOpenCount, caption: "Open cards across all projects" },
          ].map((stat) => (
            <div key={stat.caption} className="flex min-h-28 items-center gap-4 rounded-xl border border-[#1d2430] bg-[#0b1017] px-5">
              <stat.icon size={22} className="shrink-0 text-[#71e5aa]" />
              <div className="min-w-0"><p className="text-xs font-semibold text-slate-400">{stat.title}</p><p className="text-3xl font-bold text-white">{stat.number}</p><p className="truncate text-xs text-slate-400">{stat.caption}</p></div>
            </div>
          ))}
        </section>

        {projects.length > 0 && (
          <div className="mt-6 rounded-xl border border-[#1d2430] bg-[#0b1017] p-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full max-w-[420px]">
                <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input ref={searchRef} value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search projects" placeholder="Search projects (/)" className="h-11 w-full rounded-lg border border-[#303849] bg-[#06090e] pl-10 pr-10 text-sm text-white placeholder:text-slate-500" />
                {search && <button type="button" onClick={() => setSearch("")} aria-label="Clear search" className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-slate-400"><X size={16} /></button>}
              </div>
              <div className="flex flex-wrap gap-2" aria-label="Filter projects">
                {(["ALL", "OWNER", "MEMBER"] as const).map((filter) => <button key={filter} type="button" onClick={() => setRoleFilter(filter)} className={`h-9 rounded-full border px-3 text-xs ${roleFilter === filter ? "border-[#71e5aa] bg-[#71e5aa]/10 text-[#71e5aa]" : "border-[#303849] text-slate-300"}`}>{filter === "ALL" ? "All" : filter === "OWNER" ? "Owner" : "Member"}</button>)}
              </div>
              <select value={sort} onChange={(event) => setSort(event.target.value as "RECENT" | "NAME")} aria-label="Sort projects" className="h-10 rounded-lg border border-[#303849] bg-[#06090e] px-3 text-xs text-slate-300">
                <option value="RECENT">Recently updated</option><option value="NAME">Name</option>
              </select>
              <span className="ml-auto text-xs text-slate-400">{visibleProjects.length} result{visibleProjects.length === 1 ? "" : "s"}</span>
            </div>
          </div>
        )}

        {projects.length === 0 ? (
          <section className="mt-8 flex min-h-64 flex-col items-center justify-center rounded-xl border border-[#1d2430] bg-[#0b1017] text-center">
            <p className="text-lg font-semibold text-white">No projects yet</p>
            <p className="mt-2 text-sm text-slate-400">Create your first project to start organizing work.</p>
            <button type="button" onClick={() => setCreateOpen(true)} className="mt-5 rounded-xl bg-[#71e5aa] px-5 py-3 text-sm font-bold text-[#071019]">Create your first project</button>
          </section>
        ) : visibleProjects.length === 0 ? (
          <section className="mt-8 flex min-h-64 flex-col items-center justify-center rounded-xl border border-[#1d2430] bg-[#0b1017] text-center">
            <Search size={28} className="text-slate-500" />
            <p className="mt-3 text-lg font-semibold text-white">No projects match</p>
            <p className="mt-2 text-sm text-slate-400">Try clearing search or changing filters.</p>
            <button type="button" onClick={() => { setSearch(""); setRoleFilter("ALL"); }} className="mt-5 rounded-lg border border-[#303849] px-4 py-2 text-sm text-slate-200">Clear filters</button>
          </section>
        ) : (
          <section className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleProjects.map((project) => {
              const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(project.createdAt));
              return (
                <div key={project.id} className="group relative rounded-xl border border-[#1d2430] bg-[#0b1017] transition hover:border-[#71e5aa]/60">
                  <Link href={`/projects/${project.slug}/board`} className="block p-6">
                  <div className="flex items-center justify-between pr-8">
                    <span className="rounded-full bg-[#123127] px-3 py-1 text-[11px] font-bold tracking-wide text-[#71e5aa]">{project.role}</span>
                  </div>
                  <div className="mt-5 flex items-start justify-between gap-4"><h2 className="text-xl font-bold text-white">{project.name}</h2><span className="text-xl text-slate-400">↗</span></div>
                  <p className="mt-4 min-h-10 text-sm leading-6 text-slate-400 line-clamp-2">{project.description || "No description yet"}</p>
                  <div className="mt-6 border-t border-[#1d2430] pt-5">
                    <div className="flex items-end justify-between">
                      <div>
                        <div className="flex">
                          {project.members.slice(0, 4).map((member, index) => (
                            <span key={member.id} className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#0b1017] bg-[#202734] text-[10px] font-bold text-slate-200 ${index ? "-ml-2" : ""}`}>{initials(member.name)}</span>
                          ))}
                        </div>
                        <p className="mt-2 text-xs text-slate-400">{project.cardCount} cards · {project.assignedCount} assigned to you</p>
                      </div>
                      <div className="text-right"><p className="text-xs text-slate-400">Updated</p><p className="mt-1 text-sm text-slate-300">{date}</p></div>
                    </div>
                    <div className="mt-4 h-1 overflow-hidden rounded-full bg-[#202735]"><div className="h-full rounded-full bg-[#71e5aa]" style={{ width: `${Math.round(project.progress * 100)}%` }} /></div>
                  </div>
                  </Link>
                  {project.role === "OWNER" && <button type="button" aria-label={`Open settings for ${project.name}`} onClick={() => { setDrawerProject(project); setDrawerTab("members"); setDrawerError(""); }} className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center text-slate-400 hover:text-[#71e5aa]">•••</button>}
                </div>
              );
            })}
          </section>
        )}
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-5" onMouseDown={(event) => event.target === event.currentTarget && setCreateOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="create-title" className="relative w-full max-w-lg rounded-xl border border-[#1d2430] bg-[#0d121a] p-6 shadow-2xl">
            <button type="button" onClick={() => setCreateOpen(false)} aria-label="Close" className="absolute right-5 top-5 text-slate-400 hover:text-white">✕</button>
            <h2 id="create-title" className="text-xl font-bold text-white">Create a project</h2>
            <p className="mt-2 text-sm text-slate-400">Give your team a clear home for the work. You can invite members next.</p>
            <form onSubmit={createProject} className="mt-5">
              <label htmlFor="project-name" className="text-sm text-slate-300">Project name</label>
              <input id="project-name" autoFocus value={projectName} onChange={(event) => { setProjectName(event.target.value); setError(""); }} maxLength={100} placeholder="e.g. Product launch" className="mt-2 h-12 w-full rounded-xl border border-[#202735] bg-[#06090e] px-4 text-sm text-slate-100 outline-none focus:border-[#71e5aa] focus:ring-1 focus:ring-[#71e5aa]" />
              <label htmlFor="project-description" className="mt-5 block text-sm text-slate-300">Description <span className="text-slate-400">(optional)</span></label>
              <textarea id="project-description" value={projectDescription} onChange={(event) => setProjectDescription(event.target.value)} rows={4} maxLength={2000} placeholder="What is this team setting out to achieve?" className="mt-2 w-full resize-none rounded-xl border border-[#202735] bg-[#06090e] px-4 py-3 text-sm text-slate-100 outline-none focus:border-[#71e5aa] focus:ring-1 focus:ring-[#71e5aa]" />
              <p className="mt-5 text-xs font-bold tracking-[0.18em] text-slate-400">STARTER WORKFLOW</p>
              <p className="mt-3 text-sm leading-6 text-slate-400">{defaultProjectWorkflowSentence()}</p>
              <div className="h-6 pt-2 text-sm text-rose-300" role="alert">{error}</div>
              <div className="mt-3 flex justify-end gap-3">
                <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 text-sm text-slate-300">Cancel</button>
                <button type="submit" disabled={busy} className="rounded-xl bg-[#71e5aa] px-5 py-2.5 text-sm font-bold text-[#071019] disabled:opacity-60">{busy ? "Creating…" : "Create project →"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {drawerProject && (
        <div className="fixed inset-0 z-40 bg-black/60" onMouseDown={(event) => event.target === event.currentTarget && setDrawerProject(null)}>
          <aside className="ml-auto h-full w-full max-w-md overflow-y-auto border-l border-[#1d2430] bg-[#0b1017] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#123127] text-[#71e5aa]">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2" /><path d="M3 19c0-4 3-6 6-6s6 2 6 6M15 14c3 0 5 2 5 5" /></svg>
              </div>
              <button type="button" onClick={() => setDrawerProject(null)} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full border border-[#71e5aa]/60 text-slate-300">✕</button>
            </div>
            <h2 className="mt-6 text-2xl font-bold text-white">Project workspace</h2>
            <p className="mt-2 text-sm text-slate-400">{drawerProject.role === "OWNER" ? `Manage ${drawerProject.name} and the people working with you.` : `People working on ${drawerProject.name}`}</p>
            <div className={`mt-6 grid ${drawerProject.role === "OWNER" ? "grid-cols-2" : "grid-cols-1"} rounded-xl bg-[#111827] p-1`}>
              <button type="button" onClick={() => setDrawerTab("members")} className={`rounded-lg py-2 text-sm ${drawerTab === "members" ? "bg-[#06090e] text-white" : "text-slate-400"}`}>Members {drawerProject.members.length}</button>
              {drawerProject.role === "OWNER" && <button type="button" onClick={() => setDrawerTab("settings")} className={`rounded-lg py-2 text-sm ${drawerTab === "settings" ? "bg-[#06090e] text-white" : "text-slate-400"}`}>Settings</button>}
            </div>
            {drawerTab === "members" ? (
              <div className="mt-6">
                {drawerProject.role === "OWNER" && (
                  <form onSubmit={addMember}>
                    <label htmlFor="member-email" className="text-sm text-slate-300">Add by email</label>
                    <div className="mt-2 flex gap-2">
                      <input ref={memberEmailRef} id="member-email" type="email" value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} placeholder="teammate@example.com" className="h-11 min-w-0 flex-1 rounded-lg border border-[#202735] bg-[#0d121a] px-3 text-sm text-slate-100 outline-none focus:border-[#71e5aa]" />
                      <button type="submit" disabled={drawerBusy} aria-label="Add member" className="h-11 w-11 rounded-lg bg-[#71e5aa] text-xl text-[#071019] disabled:opacity-60">+</button>
                    </div>
                  </form>
                )}
                {drawerProject.role === "OWNER" && process.env.NODE_ENV !== "production" && <p className="mt-3 text-xs leading-5 text-slate-400">For the local demo, try the other registered account: alice@demo.dev or bob@demo.dev.</p>}
                <div className="mt-6 space-y-2">
                  {drawerProject.members.map((member) => (
                      <div key={member.id} className="flex items-center rounded-lg border border-[#1d2430] p-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#202734] text-xs font-bold text-slate-200">{initials(member.name)}</span>
                        <div className="ml-3 min-w-0"><p className="text-sm font-semibold text-white">{member.name}{member.id === user.id && <span className="ml-2 text-xs text-slate-400">You</span>}</p><p className="truncate text-xs text-slate-400">{member.email}</p></div>
                        <span className="ml-auto rounded-full bg-[#123127] px-2 py-1 text-[10px] font-bold text-[#71e5aa]">{member.role}</span>
                        {drawerProject.role === "OWNER" && member.role !== "OWNER" && member.id !== user.id && <button type="button" onClick={() => removeMember(member.id)} className="ml-2 text-slate-400 hover:text-red-400" aria-label={`Remove ${member.name}`}>×</button>}
                      </div>
                  ))}
                </div>
                {drawerProject.role === "MEMBER" && <button type="button" onClick={() => void removeMember(user.id)} disabled={drawerBusy} className="mt-5 text-sm text-rose-300 hover:text-rose-200">Leave project</button>}
                <div className="mt-3 min-h-5 text-sm text-rose-300" role="alert">{drawerError}</div>
              </div>
            ) : (
              drawerProject.role === "OWNER" ? (
                <form onSubmit={updateProject} className="mt-6">
                  <label className="text-sm text-slate-300" htmlFor="drawer-name">Project name</label>
                  <input id="drawer-name" name="name" defaultValue={drawerProject.name} className="mt-2 h-11 w-full rounded-lg border border-[#202735] bg-[#0d121a] px-3 text-sm text-white" />
                  <label className="mt-5 block text-sm text-slate-300" htmlFor="drawer-description">Description</label>
                  <textarea id="drawer-description" name="description" defaultValue={drawerProject.description} rows={4} className="mt-2 w-full rounded-lg border border-[#202735] bg-[#0d121a] p-3 text-sm text-white" />
                  <button disabled={drawerBusy} className="mt-4 rounded-lg bg-[#71e5aa] px-4 py-2 text-sm font-bold text-[#071019] disabled:cursor-not-allowed disabled:opacity-60">{drawerBusy ? "Saving..." : "Save changes"}</button>
                  <div className="mt-3 text-sm text-rose-300" role="alert">{drawerError}</div>
                  <div className="mt-8 border-t border-[#2a1d20] pt-5">
                    <h3 className="text-sm font-bold text-red-400">Danger zone</h3>
                    <p className="mt-2 text-sm text-slate-400">Permanently remove this project and all of its work.</p>
                    <button type="button" onClick={() => { setDeleteTypedName(""); setDeleteError(""); setDeleteDialogOpen(true); }} className="mt-4 rounded-lg border border-red-500/60 px-4 py-2 text-sm font-semibold text-red-400 hover:bg-red-500/10">Delete project</button>
                  </div>
                </form>
              ) : <p className="mt-6 text-sm text-slate-400">Only project owners can change settings.</p>
            )}
          </aside>
        </div>
      )}
      {deleteDialogOpen && drawerProject && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 px-5" onMouseDown={(event) => event.target === event.currentTarget && !deleteBusy && setDeleteDialogOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="delete-project-title" className="w-full max-w-lg rounded-xl border border-red-500/30 bg-[#0d121a] p-6 shadow-2xl">
            <h2 id="delete-project-title" className="text-xl font-bold text-white">Delete project permanently?</h2>
            <p className="mt-3 text-sm leading-6 text-slate-300">This permanently removes all cards, comments, and every member's access to <strong className="text-white">{drawerProject.name}</strong>. This cannot be undone.</p>
            <label htmlFor="delete-project-name" className="mt-5 block text-sm text-slate-300">Type <strong className="text-white">{drawerProject.name}</strong> to confirm</label>
            <input id="delete-project-name" autoFocus value={deleteTypedName} onChange={(event) => setDeleteTypedName(event.target.value)} disabled={deleteBusy} className="mt-2 h-11 w-full rounded-lg border border-[#202735] bg-[#06090e] px-3 text-sm text-white outline-none focus:border-red-400" />
            <div className="mt-3 min-h-5 text-sm text-rose-300" role="alert">{deleteError}</div>
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" disabled={deleteBusy} onClick={() => { setDeleteDialogOpen(false); setDeleteTypedName(""); setDeleteError(""); }} className="px-4 py-2 text-sm text-slate-300 disabled:opacity-60">Cancel</button>
              <button type="button" disabled={!isDeleteConfirmed(deleteTypedName, drawerProject.name) || deleteBusy} onClick={() => void deleteProject()} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{deleteBusy ? "Deleting..." : "Delete project"}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

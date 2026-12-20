"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api } from "@/lib/client-api";

type Member = { id: string; name: string; email: string; role: "OWNER" | "MEMBER" };
type Project = { id: string; name: string; description: string; createdAt: string; updatedAt: string; role: "OWNER" | "MEMBER"; members: Member[] };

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
      <div className="flex items-baseline"><span className="text-lg font-bold text-white">CodeAlpha</span><span className="ml-2 text-sm text-slate-500">Projects</span></div>
    </div>
  );
}

export default function ProjectsDashboard({ user, projects, initialDrawerId }: { user: { id: string; name: string; email: string }; projects: Project[]; initialDrawerId?: string }) {
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [drawerProject, setDrawerProject] = useState<Project | null>(null);
  const [drawerTab, setDrawerTab] = useState<"members" | "settings">("members");
  const [memberEmail, setMemberEmail] = useState("");
  const [drawerError, setDrawerError] = useState("");
  const [drawerBusy, setDrawerBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setCreateOpen(false); setProfileOpen(false); setDrawerProject(null); }
    };
    const outside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) setProfileOpen(false);
    };
    window.addEventListener("keydown", close);
    document.addEventListener("mousedown", outside);
    return () => { window.removeEventListener("keydown", close); document.removeEventListener("mousedown", outside); };
  }, []);

  useEffect(() => {
    if (!initialDrawerId) return;
    const project = projects.find((item) => item.id === initialDrawerId);
    if (project) setDrawerProject(project);
  }, [initialDrawerId, projects]);

  const collaboratorIds = new Set(projects.flatMap((project) => project.members.map((member) => member.id)));
  const pad = (count: number) => String(count).padStart(2, "0");
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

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
      await api(`/api/projects/${drawerProject.id}/members`, { method: "POST", body: JSON.stringify({ email: memberEmail, role: "MEMBER" }) });
      setMemberEmail("");
      router.refresh();
    } catch (err) { setDrawerError(err instanceof Error ? err.message : "Couldn't add member."); }
    setDrawerBusy(false);
  }

  async function removeMember(memberId: string) {
    if (!drawerProject) return;
    setDrawerBusy(true); setDrawerError("");
    try {
      await api(`/api/projects/${drawerProject.id}/members?userId=${encodeURIComponent(memberId)}`, { method: "DELETE" });
      router.refresh();
    } catch (err) { setDrawerError(err instanceof Error ? err.message : "Couldn't remove member."); }
    setDrawerBusy(false);
  }

  async function updateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!drawerProject) return;
    const form = new FormData(event.currentTarget);
    setDrawerBusy(true); setDrawerError("");
    try {
      await api(`/api/projects/${drawerProject.id}`, { method: "PATCH", body: JSON.stringify({ name: form.get("name"), description: form.get("description") }) });
      router.refresh();
    } catch (err) { setDrawerError(err instanceof Error ? err.message : "Couldn't update project."); }
    setDrawerBusy(false);
  }

  async function deleteProject() {
    if (!drawerProject || !window.confirm(`Delete ${drawerProject.name}? This cannot be undone.`)) return;
    setDrawerBusy(true); setDrawerError("");
    try {
      await api(`/api/projects/${drawerProject.id}`, { method: "DELETE" });
      setDrawerProject(null);
      router.refresh();
    } catch (err) { setDrawerError(err instanceof Error ? err.message : "Couldn't delete project."); setDrawerBusy(false); }
  }

  return (
    <main className="min-h-screen bg-[#06090e] text-slate-200">
      <header className="h-[64px] border-b border-[#1d2430]">
        <div className="mx-auto flex h-full max-w-[1180px] items-center px-5">
          <Brand />
          <div className="mx-5 h-7 w-px bg-[#1d2430]" />
          <Link href="/projects" className="flex items-center gap-2 text-sm font-medium text-slate-400 hover:text-slate-200">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 6h6l2 2h10v11H3z" /></svg>
            Projects
          </Link>
          <div ref={profileRef} className="relative ml-auto">
            <button type="button" onClick={() => setProfileOpen((open) => !open)} className="flex items-center gap-2 text-sm text-slate-200">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#202734] text-xs font-bold">{initials(user.name)}</span>
              <span>{user.name}</span>
              <svg viewBox="0 0 24 24" className={`h-4 w-4 text-slate-500 transition ${profileOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M7 10l5 5 5-5" /></svg>
            </button>
            {profileOpen && (
              <div className="absolute right-0 z-20 mt-3 w-64 rounded-xl border border-[#1d2430] bg-[#0d121a] p-2 shadow-2xl">
                <div className="px-3 pb-3 pt-2"><p className="font-bold text-white">{user.name}</p><p className="mt-1 text-sm text-slate-500">{user.email}</p></div>
                <div className="border-t border-[#1d2430]" />
                <Link href="/projects" className="mt-1 flex items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-300 hover:bg-[#171d28]">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 6h6l2 2h10v11H3z" /></svg>All projects
                </Link>
                <button type="button" onClick={signOut} className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm text-red-400 hover:bg-[#171d28]">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9" /></svg>Log out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-14">
        <p className="text-xs font-bold tracking-[0.22em] text-[#71e5aa]">YOUR WORKSPACE</p>
        <div className="mt-2 flex items-end justify-between gap-6">
          <div>
            <h1 className="text-5xl font-bold tracking-tight text-white">Projects</h1>
            <p className="mt-3 text-sm text-slate-500">Welcome back, {firstName}. Choose where you want to make progress today.</p>
          </div>
          <button type="button" onClick={() => setCreateOpen(true)} className="mb-1 flex h-12 shrink-0 items-center gap-2 rounded-xl bg-[#71e5aa] px-5 text-sm font-bold text-[#071019] hover:bg-[#84edb7]">
            <span className="text-xl leading-none">+</span> New project
          </button>
        </div>

        <section className="mt-12 grid grid-cols-2 gap-5">
          <div className="rounded-xl border border-[#1d2430] bg-[#0b1017] p-6">
            <p className="text-sm text-slate-500">Active projects</p><p className="mt-3 text-3xl font-bold text-white">{pad(projects.length)}</p>
          </div>
          <div className="rounded-xl border border-[#1d2430] bg-[#0b1017] p-6">
            <p className="text-sm text-slate-500">Collaborators</p><p className="mt-3 text-3xl font-bold text-white">{pad(collaboratorIds.size)}</p>
          </div>
          <div className="col-span-2 rounded-xl border border-[#1d2430] bg-[#0b1017] p-6">
            <p className="text-sm text-slate-500">Workflow</p><p className="mt-3 text-lg font-bold text-white">Backlog <span className="mx-2 text-slate-500">→</span> Done</p>
          </div>
        </section>

        {projects.length === 0 ? (
          <section className="mt-12 flex min-h-64 flex-col items-center justify-center rounded-xl border border-[#1d2430] bg-[#0b1017] text-center">
            <p className="text-lg font-semibold text-white">No projects yet</p>
            <p className="mt-2 text-sm text-slate-500">Create your first project to start organizing work.</p>
            <button type="button" onClick={() => setCreateOpen(true)} className="mt-5 rounded-xl bg-[#71e5aa] px-5 py-3 text-sm font-bold text-[#071019]">Create your first project</button>
          </section>
        ) : (
          <section className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2">
            {projects.map((project) => {
              const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(new Date(project.createdAt));
              return (
                <div key={project.id} className="group rounded-xl border border-[#1d2430] bg-[#0b1017] p-6 transition hover:border-[#71e5aa]/60">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-[#123127] px-3 py-1 text-[11px] font-bold tracking-wide text-[#71e5aa]">{project.role}</span>
                    <button type="button" aria-label={`Open settings for ${project.name}`} onClick={() => { setDrawerProject(project); setDrawerTab("members"); setDrawerError(""); }} className="text-slate-500 hover:text-[#71e5aa]">
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6" /></svg>
                    </button>
                  </div>
                  <Link href={`/projects/${project.id}`} className="mt-5 flex items-start justify-between gap-4"><h2 className="text-xl font-bold text-white">{project.name}</h2><span className="text-xl text-slate-500">↗</span></Link>
                  <p className="mt-4 min-h-10 text-sm leading-6 text-slate-500 line-clamp-2">{project.description || `A shared workspace for ${project.name.toLowerCase()} planning, collaboration, and delivery.`}</p>
                  <div className="mt-6 border-t border-[#1d2430] pt-5">
                    <div className="flex items-end justify-between">
                      <div>
                        <div className="flex">
                          {project.members.slice(0, 4).map((member, index) => (
                            <span key={member.id} className={`flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#0b1017] bg-[#202734] text-[10px] font-bold text-slate-200 ${index ? "-ml-2" : ""}`}>{initials(member.name)}</span>
                          ))}
                        </div>
                        <p className="mt-2 text-xs text-slate-500">{project.members.length} member{project.members.length === 1 ? "" : "s"}</p>
                      </div>
                      <div className="text-right"><p className="text-xs text-slate-600">Updated</p><p className="mt-1 text-sm text-slate-300">{date}</p></div>
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-5" onMouseDown={(event) => event.target === event.currentTarget && setCreateOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="create-title" className="relative w-full max-w-lg rounded-xl border border-[#1d2430] bg-[#0d121a] p-6 shadow-2xl">
            <button type="button" onClick={() => setCreateOpen(false)} aria-label="Close" className="absolute right-5 top-5 text-slate-500 hover:text-white">✕</button>
            <h2 id="create-title" className="text-xl font-bold text-white">Create a project</h2>
            <p className="mt-2 text-sm text-slate-500">Give your team a clear home for the work. You can invite members next.</p>
            <form onSubmit={createProject} className="mt-5">
              <label htmlFor="project-name" className="text-sm text-slate-300">Project name</label>
              <input id="project-name" autoFocus value={projectName} onChange={(event) => { setProjectName(event.target.value); setError(""); }} maxLength={100} placeholder="e.g. Product launch" className="mt-2 h-12 w-full rounded-xl border border-[#202735] bg-[#06090e] px-4 text-sm text-slate-100 outline-none focus:border-[#71e5aa] focus:ring-1 focus:ring-[#71e5aa]" />
              <label htmlFor="project-description" className="mt-5 block text-sm text-slate-300">Description <span className="text-slate-600">(optional)</span></label>
              <textarea id="project-description" value={projectDescription} onChange={(event) => setProjectDescription(event.target.value)} rows={4} maxLength={2000} placeholder="What is this team setting out to achieve?" className="mt-2 w-full resize-none rounded-xl border border-[#202735] bg-[#06090e] px-4 py-3 text-sm text-slate-100 outline-none focus:border-[#71e5aa] focus:ring-1 focus:ring-[#71e5aa]" />
              <p className="mt-5 text-xs font-bold tracking-[0.18em] text-slate-500">STARTER WORKFLOW</p>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {["1 · Backlog", "2 · In Progress", "3 · Review", "4 · Done"].map((step) => <span key={step} className="rounded-full bg-[#111827] px-2 py-2 text-center text-xs text-slate-400">{step}</span>)}
              </div>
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
            <p className="mt-2 text-sm text-slate-500">Manage {drawerProject.name} and the people working with you.</p>
            <div className="mt-6 grid grid-cols-2 rounded-xl bg-[#111827] p-1">
              <button type="button" onClick={() => setDrawerTab("members")} className={`rounded-lg py-2 text-sm ${drawerTab === "members" ? "bg-[#06090e] text-white" : "text-slate-500"}`}>Members {drawerProject.members.length}</button>
              <button type="button" onClick={() => setDrawerTab("settings")} className={`rounded-lg py-2 text-sm ${drawerTab === "settings" ? "bg-[#06090e] text-white" : "text-slate-500"}`}>Settings</button>
            </div>
            {drawerTab === "members" ? (
              <div className="mt-6">
                {drawerProject.role === "OWNER" && (
                  <form onSubmit={addMember}>
                    <label htmlFor="member-email" className="text-sm text-slate-300">Add by email</label>
                    <div className="mt-2 flex gap-2">
                      <input id="member-email" type="email" value={memberEmail} onChange={(event) => setMemberEmail(event.target.value)} placeholder="teammate@example.com" className="h-11 min-w-0 flex-1 rounded-lg border border-[#202735] bg-[#0d121a] px-3 text-sm text-slate-100 outline-none focus:border-[#71e5aa]" />
                      <button type="submit" disabled={drawerBusy} aria-label="Add member" className="h-11 w-11 rounded-lg bg-[#71e5aa] text-xl text-[#071019] disabled:opacity-60">+</button>
                    </div>
                  </form>
                )}
                {(process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_ENABLE_DEMO === "true") && <p className="mt-3 text-xs leading-5 text-slate-600">For the local demo, try the other registered account: alice@demo.dev or bob@demo.dev.</p>}
                <div className="mt-6 space-y-2">
                  {drawerProject.members.map((member) => (
                      <div key={member.id} className="flex items-center rounded-lg border border-[#1d2430] p-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#202734] text-xs font-bold text-slate-200">{initials(member.name)}</span>
                        <div className="ml-3 min-w-0"><p className="text-sm font-semibold text-white">{member.name}{member.id === user.id && <span className="ml-2 text-xs text-slate-500">You</span>}</p><p className="truncate text-xs text-slate-500">{member.email}</p></div>
                        <span className="ml-auto rounded-full bg-[#123127] px-2 py-1 text-[10px] font-bold text-[#71e5aa]">{member.role}</span>
                        {drawerProject.role === "OWNER" && member.role !== "OWNER" && member.id !== user.id && <button type="button" onClick={() => removeMember(member.id)} className="ml-2 text-slate-500 hover:text-red-400" aria-label={`Remove ${member.name}`}>×</button>}
                      </div>
                  ))}
                </div>
                <div className="mt-3 min-h-5 text-sm text-rose-300" role="alert">{drawerError}</div>
              </div>
            ) : (
              drawerProject.role === "OWNER" ? (
                <form onSubmit={updateProject} className="mt-6">
                  <label className="text-sm text-slate-300" htmlFor="drawer-name">Project name</label>
                  <input id="drawer-name" name="name" defaultValue={drawerProject.name} className="mt-2 h-11 w-full rounded-lg border border-[#202735] bg-[#0d121a] px-3 text-sm text-white" />
                  <label className="mt-5 block text-sm text-slate-300" htmlFor="drawer-description">Description</label>
                  <textarea id="drawer-description" name="description" defaultValue={drawerProject.description} rows={4} className="mt-2 w-full rounded-lg border border-[#202735] bg-[#0d121a] p-3 text-sm text-white" />
                  <button disabled={drawerBusy} className="mt-4 rounded-lg bg-[#71e5aa] px-4 py-2 text-sm font-bold text-[#071019]">Save changes</button>
                  <div className="mt-8 border-t border-[#1d2430] pt-5"><p className="text-sm font-semibold text-red-400">Danger zone</p><button type="button" onClick={deleteProject} className="mt-3 rounded-lg border border-red-500/50 px-4 py-2 text-sm text-red-400">Delete project</button></div>
                  <div className="mt-3 text-sm text-rose-300" role="alert">{drawerError}</div>
                </form>
              ) : <p className="mt-6 text-sm text-slate-500">Only project owners can change settings.</p>
            )}
          </aside>
        </div>
      )}
    </main>
  );
}

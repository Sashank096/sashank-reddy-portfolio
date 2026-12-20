"use client";

import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import type { Project, Category } from "@/data/projects";
import type { PostcardAlbum } from "@/data/postcards";
import type { Certification, CodingProfile } from "@/data/portfolio-extras";

type SiteContent = {
  name: string;
  short: string;
  tagline: string;
  support: string;
  about: string[];
  email: string;
  phone: string;
  phoneDisplay: string;
  city: string;
  state: string;
  url: string;
  github: string;
  linkedin: string;
  resume: string;
  photo: string;
};

type Album = PostcardAlbum & { description?: string };
type StudioContent = {
  site: SiteContent;
  projects: Project[];
  postcards: Album[];
  certifications: Certification[];
  codingProfiles: CodingProfile[];
};
type Tab = "profile" | "projects" | "postcards" | "credentials";

const CATEGORIES: Category[] = ["Web", "ML/AI", "Tools", "Other"];

async function responseError(response: Response): Promise<string> {
  const body = await response.json().catch(() => ({})) as { error?: string };
  return body.error ?? "Something went wrong. Please try again.";
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="studio-field"><span>{label}</span>{children}</label>;
}

function ImageUploader({ label, kind, onUploaded }: {
  label: string;
  kind: "profile" | "project" | "postcard" | "certificate";
  onUploaded: (src: string) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploading(true);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      form.set("image", file);
      form.set("kind", kind);
      const response = await fetch("/api/studio/upload", { method: "POST", body: form });
      if (!response.ok) throw new Error(await responseError(response));
      const result = await response.json() as { src: string; committed?: boolean };
      onUploaded(result.src);
      setError("");
      setNotice(result.committed ? "Added to GitHub; Vercel will redeploy this image." : "");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="studio-upload-wrap">
      <label className="studio-upload">
        <span>{uploading ? "Uploading…" : label}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={upload} />
      </label>
      {error && <span className="studio-inline-error">{error}</span>}
      {notice && <span className="studio-inline-notice">{notice}</span>}
    </div>
  );
}

export default function Studio() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [content, setContent] = useState<StudioContent | null>(null);
  const [tab, setTab] = useState<Tab>("profile");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const isLocalStudio = process.env.NODE_ENV === "development";

  const loadContent = useCallback(async () => {
    const response = await fetch("/api/studio/content", { cache: "no-store" });
    if (!response.ok) throw new Error(await responseError(response));
    setContent(await response.json() as StudioContent);
  }, []);

  useEffect(() => {
    fetch("/api/studio/auth", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(await responseError(response));
        const state = await response.json() as { configured: boolean; authenticated: boolean };
        setConfigured(state.configured);
        setAuthenticated(state.authenticated);
        if (state.authenticated) await loadContent();
      })
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Unable to open the studio."));
  }, [loadContent]);

  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/studio/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      setAuthenticated(true);
      await loadContent();
      setPassword("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch("/api/studio/auth", { method: "DELETE" });
    setAuthenticated(false);
    setContent(null);
    setMessage("");
  }

  async function saveContent() {
    if (!content) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/studio/content", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(content),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const result = await response.json() as { committed?: boolean };
      setMessage(result.committed
        ? "Saved to GitHub. Vercel will redeploy the portfolio with your changes."
        : "Saved to this project. Review the changes, then commit and deploy when you’re ready.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save changes.");
    } finally {
      setBusy(false);
    }
  }

  function updateSite<K extends keyof SiteContent>(key: K, value: SiteContent[K]) {
    setContent((current) => current ? { ...current, site: { ...current.site, [key]: value } } : current);
  }

  function updateProject(id: string, key: keyof Project, value: string | string[]) {
    setContent((current) => current ? {
      ...current,
      projects: current.projects.map((project) => project.id === id ? { ...project, [key]: value } : project),
    } : current);
  }

  function updateAlbum(id: string, patch: Partial<Album>) {
    setContent((current) => current ? {
      ...current,
      postcards: current.postcards.map((album) => album.id === id ? { ...album, ...patch } : album),
    } : current);
  }

  function updateCertification(id: string, patch: Partial<Certification>) {
    setContent((current) => current ? {
      ...current,
      certifications: current.certifications.map((certificate) => certificate.id === id ? { ...certificate, ...patch } : certificate),
    } : current);
  }

  function updateCodingProfile(platform: CodingProfile["platform"], username: string) {
    setContent((current) => current ? {
      ...current,
      codingProfiles: current.codingProfiles.map((profile) => profile.platform === platform ? { ...profile, username } : profile),
    } : current);
  }

  async function addPhoto(album: Album, src: string) {
    const alt = window.prompt("Add a short description for this photo:");
    if (alt === null) return;
    const images = [...(album.images ?? []), { src, alt: alt.trim() }];
    updateAlbum(album.id, { images, photos: images.length });
  }

  if (configured === null && !error) {
    return <div className="studio-page"><p className="studio-loading">Opening your private studio…</p></div>;
  }

  if (!authenticated) {
    return (
      <div className="studio-page">
        <section className="studio-auth">
          <Link className="studio-back" href="/">← Back to portfolio</Link>
          <p className="studio-eyebrow">{isLocalStudio ? "PRIVATE / LOCAL ONLY" : "PRIVATE / LIVE SITE"}</p>
          <h1>{configured ? "Welcome back." : "Create your private login."}</h1>
          <p className="studio-intro">
            {configured
              ? isLocalStudio
                ? "Sign in to update your portfolio content and images on this computer."
                : "Sign in to update your portfolio content and images on the live site."
              : "This one-time setup creates a local account. Your password is stored as a hash and never committed."}
          </p>
          <form className="studio-form studio-login" onSubmit={authenticate}>
            <Field label="Email">
              <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
            </Field>
            <Field label="Password">
              <input type="password" autoComplete={configured ? "current-password" : "new-password"} minLength={configured ? undefined : 12} required value={password} onChange={(event) => setPassword(event.target.value)} />
            </Field>
            {!configured && <p className="studio-hint">Use at least 12 characters. You’ll use this email and password whenever you open the studio.</p>}
            {error && <p className="studio-error" role="alert">{error}</p>}
            <button className="studio-primary" type="submit" disabled={busy}>{busy ? "Please wait…" : configured ? "Sign in" : "Create account"}</button>
          </form>
        </section>
      </div>
    );
  }

  if (!content) {
    return <div className="studio-page"><p className="studio-loading">{error || "Loading your content…"}</p></div>;
  }

  return (
    <div className="studio-page">
      <div className="studio-dashboard">
        <header className="studio-header">
          <div>
            <Link className="studio-back" href="/">← View portfolio</Link>
            <p className="studio-eyebrow">{isLocalStudio ? "PRIVATE / LOCAL ONLY" : "PRIVATE / LIVE SITE"}</p>
            <h1>Portfolio studio</h1>
            <p className="studio-intro">
              {isLocalStudio
                ? "Edit content and upload images. Your changes are saved in this project, ready for your usual Git and deploy workflow."
                : "Edit content and upload images. Saves are committed to your GitHub repository and deployed to the live portfolio."}
            </p>
          </div>
          <button type="button" className="studio-quiet-button" onClick={signOut}>Sign out</button>
        </header>

        <nav className="studio-tabs" aria-label="Portfolio content">
          {(["profile", "projects", "postcards", "credentials"] as const).map((item) => (
            <button key={item} type="button" className={tab === item ? "active" : ""} onClick={() => setTab(item)}>
              {item === "profile"
                ? "Profile"
                : item === "projects"
                  ? `Projects (${content.projects.length})`
                  : item === "postcards"
                    ? `Postcards (${content.postcards.length})`
                    : `Credentials (${content.certifications.length})`}
            </button>
          ))}
        </nav>

        {tab === "profile" && (
          <section className="studio-panel">
            <div className="studio-panel-heading"><div><p className="studio-eyebrow">PROFILE</p><h2>Your details</h2></div></div>
            <div className="studio-form studio-grid">
              <Field label="Full name"><input value={content.site.name} onChange={(event) => updateSite("name", event.target.value)} /></Field>
              <Field label="Short name"><input value={content.site.short} onChange={(event) => updateSite("short", event.target.value)} /></Field>
              <Field label="Professional title"><input value={content.site.tagline} onChange={(event) => updateSite("tagline", event.target.value)} /></Field>
              <Field label="Short intro"><input value={content.site.support} onChange={(event) => updateSite("support", event.target.value)} /></Field>
              <Field label="Email"><input type="email" value={content.site.email} onChange={(event) => updateSite("email", event.target.value)} /></Field>
              <Field label="Phone number"><input value={content.site.phone} onChange={(event) => updateSite("phone", event.target.value)} /></Field>
              <Field label="Phone display"><input value={content.site.phoneDisplay} onChange={(event) => updateSite("phoneDisplay", event.target.value)} /></Field>
              <Field label="City"><input value={content.site.city} onChange={(event) => updateSite("city", event.target.value)} /></Field>
              <Field label="State / country"><input value={content.site.state} onChange={(event) => updateSite("state", event.target.value)} /></Field>
              <Field label="Portfolio URL"><input type="url" value={content.site.url} onChange={(event) => updateSite("url", event.target.value)} /></Field>
              <Field label="GitHub URL"><input type="url" value={content.site.github} onChange={(event) => updateSite("github", event.target.value)} /></Field>
              <Field label="LinkedIn URL"><input type="url" value={content.site.linkedin} onChange={(event) => updateSite("linkedin", event.target.value)} /></Field>
              <Field label="Resume path"><input value={content.site.resume} onChange={(event) => updateSite("resume", event.target.value)} /></Field>
              <Field label="About (separate paragraphs with a blank line)">
                <textarea className="studio-about" value={content.site.about.join("\n\n")} onChange={(event) => updateSite("about", event.target.value.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean))} />
              </Field>
              <div className="studio-image-control">
                <span className="studio-label">Profile photo</span>
                <p className="studio-image-path">{content.site.photo}</p>
                <ImageUploader label="Choose a new photo" kind="profile" onUploaded={(src) => updateSite("photo", src)} />
              </div>
            </div>
          </section>
        )}

        {tab === "projects" && (
          <section className="studio-panel">
            <div className="studio-panel-heading">
              <div><p className="studio-eyebrow">SELECTED WORK</p><h2>Projects</h2></div>
              <button type="button" className="studio-secondary" onClick={() => setContent({
                ...content,
                projects: [...content.projects, {
                  id: `new-project-${Date.now()}`,
                  title: "",
                  category: "Web",
                  description: "",
                  tags: [],
                  image: "/images/projects/hiresprint.svg",
                  imageAlt: "",
                  codeUrl: "https://github.com/",
                }],
              })}>Add project</button>
            </div>
            <div className="studio-list">
              {content.projects.map((project, index) => (
                <article className="studio-item" key={index}>
                  <div className="studio-item-heading"><h3>{String(index + 1).padStart(2, "0")} / {project.title || "New project"}</h3><button type="button" className="studio-remove" onClick={() => setContent({ ...content, projects: content.projects.filter((item) => item.id !== project.id) })}>Remove</button></div>
                  <div className="studio-form studio-grid">
                    <Field label="Title"><input value={project.title} onChange={(event) => updateProject(project.id, "title", event.target.value)} /></Field>
                    <Field label="URL slug (letters, numbers, hyphens)"><input value={project.id} onChange={(event) => updateProject(project.id, "id", event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} /></Field>
                    <Field label="Category"><select value={project.category} onChange={(event) => updateProject(project.id, "category", event.target.value)}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></Field>
                    <Field label="Technologies (comma separated)"><input value={project.tags.join(", ")} onChange={(event) => updateProject(project.id, "tags", event.target.value.split(",").map((tag) => tag.trim()).filter(Boolean))} /></Field>
                    <Field label="Description"><textarea value={project.description} onChange={(event) => updateProject(project.id, "description", event.target.value)} /></Field>
                    <Field label="Image alt text"><input value={project.imageAlt ?? ""} onChange={(event) => updateProject(project.id, "imageAlt", event.target.value)} /></Field>
                    <Field label="GitHub / code URL"><input type="url" value={project.codeUrl} onChange={(event) => updateProject(project.id, "codeUrl", event.target.value)} /></Field>
                    <Field label="Live project URL (optional)"><input type="url" value={project.liveUrl ?? ""} onChange={(event) => updateProject(project.id, "liveUrl", event.target.value)} /></Field>
                    <div className="studio-image-control">
                      <span className="studio-label">Project image</span>
                      <p className="studio-image-path">{project.image || "No image selected"}</p>
                      <ImageUploader label="Choose image" kind="project" onUploaded={(src) => updateProject(project.id, "image", src)} />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {tab === "postcards" && (
          <section className="studio-panel">
            <div className="studio-panel-heading">
              <div><p className="studio-eyebrow">LITTLE MOMENTS / BIG MEMORIES</p><h2>Postcard albums</h2></div>
              <button type="button" className="studio-secondary" onClick={() => setContent({
                ...content,
                postcards: [...content.postcards, {
                  id: `album-${Date.now()}`,
                  month: "",
                  title: "",
                  description: "",
                  photos: 0,
                  images: [],
                  theme: "linear-gradient(145deg, #39211f, #a15a4a 55%, #e0ad72)",
                }],
              })}>Add album</button>
            </div>
            <div className="studio-list">
              {content.postcards.map((album) => (
                <article className="studio-item" key={album.id}>
                  <div className="studio-item-heading"><h3>{album.title || "New album"}</h3><button type="button" className="studio-remove" onClick={() => setContent({ ...content, postcards: content.postcards.filter((item) => item.id !== album.id) })}>Remove</button></div>
                  <div className="studio-form studio-grid">
                    <Field label="Album title"><input value={album.title} onChange={(event) => updateAlbum(album.id, { title: event.target.value })} /></Field>
                    <Field label="Date or occasion"><input value={album.month} onChange={(event) => updateAlbum(album.id, { month: event.target.value })} /></Field>
                    <Field label="Description / story"><textarea value={album.description ?? ""} onChange={(event) => updateAlbum(album.id, { description: event.target.value })} /></Field>
                    <div className="studio-image-control">
                      <span className="studio-label">Album photos ({album.images?.length ?? 0})</span>
                      <ImageUploader label="Add a photo" kind="postcard" onUploaded={(src) => { void addPhoto(album, src); }} />
                    </div>
                  </div>
                  {!!album.images?.length && (
                    <ul className="studio-photo-list">
                      {album.images.map((photo) => (
                        <li key={photo.src}>
                          <span title={photo.src}>{photo.src}</span>
                          <input aria-label="Photo description" value={photo.alt} onChange={(event) => {
                            const images = album.images?.map((item) => item.src === photo.src ? { ...item, alt: event.target.value } : item) ?? [];
                            updateAlbum(album.id, { images, photos: images.length });
                          }} />
                          <button type="button" className="studio-remove" onClick={() => {
                            const images = album.images?.filter((item) => item.src !== photo.src) ?? [];
                            updateAlbum(album.id, { images, photos: images.length });
                          }}>Remove</button>
                        </li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {tab === "credentials" && (
          <section className="studio-panel">
            <div className="studio-panel-heading">
              <div><p className="studio-eyebrow">LEARNING / PRACTICE</p><h2>Certificates & coding profiles</h2></div>
              <button type="button" className="studio-secondary" onClick={() => setContent({
                ...content,
                certifications: [...content.certifications, {
                  id: `certificate-${Date.now()}`,
                  title: "",
                  issuer: "",
                  issuedAt: "",
                  image: "",
                }],
              })}>Add certificate</button>
            </div>
            <p className="studio-hint">Add your public usernames below. Live stats refresh from the platform profile services when available.</p>
            <div className="studio-list studio-credentials">
              {content.certifications.map((certificate) => (
                <article className="studio-item" key={certificate.id}>
                  <div className="studio-item-heading">
                    <h3>{certificate.title || "New certificate"}</h3>
                    <button type="button" className="studio-remove" onClick={() => setContent({
                      ...content,
                      certifications: content.certifications.filter((item) => item.id !== certificate.id),
                    })}>Remove</button>
                  </div>
                  <div className="studio-form studio-grid">
                    <Field label="Certificate name"><input value={certificate.title} onChange={(event) => updateCertification(certificate.id, { title: event.target.value })} /></Field>
                    <Field label="Issuer"><input value={certificate.issuer} onChange={(event) => updateCertification(certificate.id, { issuer: event.target.value })} /></Field>
                    <Field label="Issue date (optional)"><input value={certificate.issuedAt} onChange={(event) => updateCertification(certificate.id, { issuedAt: event.target.value })} /></Field>
                    <div className="studio-image-control">
                      <span className="studio-label">Full-length certificate image</span>
                      {certificate.image ? (
                        <Image className="studio-certificate-preview" src={certificate.image} alt={`${certificate.title || "Certificate"} preview`} width={180} height={240} />
                      ) : (
                        <p className="studio-image-path">No certificate image uploaded</p>
                      )}
                      <ImageUploader
                        label={certificate.image ? "Replace certificate image" : "Upload certificate image"}
                        kind="certificate"
                        onUploaded={(src) => updateCertification(certificate.id, { image: src })}
                      />
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <div className="studio-profile-list">
              {content.codingProfiles.map((profile) => (
                <Field key={profile.platform} label={`${profile.platform === "hackerrank" ? "HackerRank" : profile.platform === "leetcode" ? "LeetCode" : "CodeChef"} username`}>
                  <input
                    autoComplete="off"
                    value={profile.username}
                    onChange={(event) => updateCodingProfile(profile.platform, event.target.value.trim())}
                    placeholder="Enter your public username"
                  />
                </Field>
              ))}
            </div>
          </section>
        )}

        <footer className="studio-savebar">
          <div aria-live="polite">
            {error && <p className="studio-error" role="alert">{error}</p>}
            {message && <p className="studio-success" role="status">{message}</p>}
            {!message && !error && <p>Changes are local until you commit and deploy them.</p>}
          </div>
          <button type="button" className="studio-primary" onClick={saveContent} disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
        </footer>
      </div>
    </div>
  );
}

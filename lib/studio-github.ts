const API_URL = "https://api.github.com";
const API_VERSION = "2022-11-28";
const DEFAULT_AUTHOR_NAME = "SASHANK REDDY SATHI";
const DEFAULT_AUTHOR_EMAIL = "299571658+Sashank096@users.noreply.github.com";

type GitHubRef = { object: { sha: string } };
type GitHubCommit = { sha: string; tree: { sha: string }; html_url: string };
type GitHubBlob = { sha: string };
type RepositoryFile = { path: string; content: string } | { path: string; base64: string };

export class StudioGitHubError extends Error {}

function getRepositorySettings() {
  const token = process.env.STUDIO_GITHUB_TOKEN;
  const repository = process.env.STUDIO_GITHUB_REPOSITORY;
  const branch = process.env.STUDIO_GITHUB_BRANCH ?? "main";
  if (!token || !repository || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
    throw new StudioGitHubError("Configure STUDIO_GITHUB_TOKEN and STUDIO_GITHUB_REPOSITORY to enable hosted Studio saves.");
  }
  if (!/^[A-Za-z0-9._-]+$/.test(branch)) {
    throw new StudioGitHubError("STUDIO_GITHUB_BRANCH must be a simple branch name.");
  }
  return { token, owner: repository.split("/")[0], name: repository.split("/")[1], branch };
}

function repositoryPath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

async function githubRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { token } = getRepositorySettings();
  let response: Response;
  try {
    response = await fetch(`${API_URL}/${path}`, {
      ...init,
      headers: {
        accept: "application/vnd.github+json",
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        "X-GitHub-Api-Version": API_VERSION,
        ...init.headers,
      },
      cache: "no-store",
    });
  } catch {
    throw new StudioGitHubError("Could not reach GitHub. Try again in a moment.");
  }
  if (!response.ok) {
    throw new StudioGitHubError(`GitHub returned HTTP ${response.status}. Check the Studio token's repository contents permissions.`);
  }
  return await response.json() as T;
}

export async function readStudioRepositoryFile(path: string): Promise<string> {
  const { owner, name, branch } = getRepositorySettings();
  const result = await githubRequest<{ type: string; encoding: string; content: string }>(
    `repos/${owner}/${name}/contents/${repositoryPath(path)}?ref=${encodeURIComponent(branch)}`,
  );
  if (result.type !== "file" || result.encoding !== "base64" || typeof result.content !== "string") {
    throw new StudioGitHubError(`GitHub did not return ${path} as a file.`);
  }
  return Buffer.from(result.content, "base64").toString("utf8");
}

export async function commitStudioFiles(files: RepositoryFile[], message: string): Promise<{ sha: string; url: string }> {
  if (files.length === 0 || files.some(({ path }) => (
    path.includes("..")
    || path.startsWith("/")
    || !(path.startsWith("data/") || path.startsWith("public/images/"))
  ))) {
    throw new StudioGitHubError("Studio can only update portfolio data and image files.");
  }

  const { owner, name, branch } = getRepositorySettings();
  const repository = `repos/${owner}/${name}`;
  const reference = await githubRequest<GitHubRef>(`${repository}/git/ref/heads/${encodeURIComponent(branch)}`);
  const parent = await githubRequest<GitHubCommit>(`${repository}/git/commits/${reference.object.sha}`);
  const treeEntries = await Promise.all(files.map(async (file) => {
    if ("content" in file) {
      return { path: file.path, mode: "100644", type: "blob", content: file.content };
    }
    const blob = await githubRequest<GitHubBlob>(`${repository}/git/blobs`, {
      method: "POST",
      body: JSON.stringify({ content: file.base64, encoding: "base64" }),
    });
    return { path: file.path, mode: "100644", type: "blob", sha: blob.sha };
  }));
  const tree = await githubRequest<{ sha: string }>(`${repository}/git/trees`, {
    method: "POST",
    body: JSON.stringify({ base_tree: parent.tree.sha, tree: treeEntries }),
  });
  const author = {
    name: process.env.STUDIO_GIT_AUTHOR_NAME || DEFAULT_AUTHOR_NAME,
    email: process.env.STUDIO_GIT_AUTHOR_EMAIL || DEFAULT_AUTHOR_EMAIL,
  };
  const commit = await githubRequest<GitHubCommit>(`${repository}/git/commits`, {
    method: "POST",
    body: JSON.stringify({
      message,
      tree: tree.sha,
      parents: [reference.object.sha],
      author,
      committer: author,
    }),
  });
  await githubRequest(`${repository}/git/refs/heads/${encodeURIComponent(branch)}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: commit.sha, force: false }),
  });
  return { sha: commit.sha, url: commit.html_url };
}

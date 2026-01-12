import { execSync } from "child_process";
import fs from "fs";
import path from "path";

export function initGitRepo(projectId: string) {
  const repoRoot = path.join(process.cwd(), ".git-repos");
  const repoPath = path.join(repoRoot, projectId);

  // Ensure base folder exists
  if (!fs.existsSync(repoRoot)) {
    fs.mkdirSync(repoRoot);
  }

  // Ensure project repo exists
  if (!fs.existsSync(repoPath)) {
    fs.mkdirSync(repoPath);
  }

  // Init git repo if not already present
  if (!fs.existsSync(path.join(repoPath, ".git"))) {
    execSync("git init", { cwd: repoPath });
  }

  // Create placeholder file
  const readmePath = path.join(repoPath, "README.md");
  if (!fs.existsSync(readmePath)) {
    fs.writeFileSync(readmePath, "# Initial Project\n");
  }

  execSync("git add .", { cwd: repoPath });
  execSync('git commit -m "Initial commit"', { cwd: repoPath });

  const sha = execSync("git rev-parse HEAD", {
    cwd: repoPath,
  })
    .toString()
    .trim();

  return sha;
}

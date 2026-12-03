import { constants } from "node:fs";
import { chmod, copyFile, mkdir, readdir, rm, stat, statfs, utimes } from "node:fs/promises";
import { join } from "node:path";
import type { ProjectFile } from "../protocol";

/** Each bot gets its own copy, where it already reads the user's attachments: no policy has to let it out of its folder. */
export const projectCopies = (root: string, projectId: string) => join(root, ".nuo", "projects", projectId);

/** The databases live on the same disk: as much as the file takes stays free. */
export async function hasRoom(dir: string, size: number): Promise<boolean> {
  const { bavail, bsize } = await statfs(dir);
  return bavail * bsize - size > size;
}

/**
 * Brings the copies in line with the project and returns their paths. The bot's own changes to them are undone. A disk
 * that refuses a copy costs the bot that file, not the rest of the project.
 */
export async function copyFiles(from: string, to: string, files: ProjectFile[]): Promise<{ file: ProjectFile; path: string }[]> {
  const copies: { file: ProjectFile; path: string }[] = [];
  try {
    await mkdir(to, { recursive: true });
    const names = new Set(files.map((f) => f.name));
    for (const entry of await readdir(to)) if (!names.has(entry)) await rm(join(to, entry), { recursive: true, force: true });
  } catch (e) {
    console.warn(`[projects] ${to}: ${(e as Error).message}`);
    return copies;
  }
  for (const file of files) {
    const path = join(to, file.name);
    try {
      const source = join(from, file.id);
      const { size, mtimeMs, mtime } = await stat(source);
      const copy = await stat(path).catch(() => undefined);
      if (!copy?.isFile() || copy.size !== size || Math.abs(copy.mtimeMs - mtimeMs) > 1000) {
        await rm(path, { recursive: true, force: true });
        if (!(await hasRoom(to, size))) throw new Error("not enough room left on the disk");
        await copyFile(source, path, constants.COPYFILE_FICLONE);
        // Like an attachment: the agent of another profile is another Linux user, and a restore may have narrowed the source.
        await chmod(path, 0o644);
        await utimes(path, mtime, mtime);
      }
      copies.push({ file, path });
    } catch (e) {
      console.warn(`[projects] ${path}: ${(e as Error).message}`);
      await rm(path, { recursive: true, force: true }).catch(() => {});
    }
  }
  return copies;
}

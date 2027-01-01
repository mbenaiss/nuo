# Following your code from Nuo

The Code screen shows what your bots do in your git repositories: the worktrees, what changed in each, its pull request, and
the site it serves. A repository lives on the gateway's machine or on a computer linked to it ([companion.md](companion.md))
whose **Commands** are on. Only the owner's profile has it.

iPhone: **Settings > Code**. Mac: **⇧⌘G**, or **Code** in the menu bar. `nuo://code` opens it too.

## Use it

- **Add a repository.** Choose the machine and give the folder of the repository. `git` must be installed there.
- **One worktree per task.** A worktree is a folder with its own branch, so several bots work on the same repository
  without stepping on each other. A new one goes in `<repository>.worktrees/<branch>`, next to the repository, from the default
  branch as the remote has it now; an existing branch is checked out as it is. Deleting a worktree keeps its branch, and
  asks again when files are not committed. The repository's main folder is never deleted.
- **Make a bot work there.** In a conversation, **Work in a Repository** (in the `…` menu, under **Tools** on iPhone)
  chooses the worktree. From the next message the bot is told where it is and how to reach it. It is an instruction, not a
  fence: the bot keeps the access its settings give it. Its changes are then one tap away in the conversation.
- **Read the changes.** The whole branch since the default one, or only what is not committed, file by file.
- **Follow the pull request.** Its state, review, conflicts and checks come from GitHub's `gh`, installed and signed in
  (`gh auth login`) on the repository's machine. Other forges are not read.
- **Preview.** Give the address the development server answers at, and the command that starts it. **Run** types the
  command in a terminal of the worktree (it asks for Face ID, like any terminal), waits for the address to answer, and
  opens it in the browser of that machine: `localhost` is that machine, not your phone. All the worktrees of a repository
  share that address, so the app says when something already answers there.

Taking a repository out of Nuo deletes nothing on its machine.

A [project](protocol.md#projects) can hold repositories, next to conversations, instructions and files: a conversation
put to work in one of them then joins the project.

The routes are in [protocol.md](protocol.md#code), the protections in [security.md](security.md#your-projects).

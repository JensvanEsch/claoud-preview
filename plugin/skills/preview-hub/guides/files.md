# The project's files

Each project has a Files view on the hub, where the user picks a branch, browses the folder and opens every file: code, documents, pictures, PDFs and STL parts. It shows copies, one per branch, so it is only as new as your last refresh. The copies are private like the rest of the page, and they stay on the hub: never put project files in a repository or page of their own for this.

1. Fetch the main branch (`git fetch origin main`). Then read the whole collection `folders` into a file: `db_query` with `limit: 1000` and `as_file: true`. Do this again before every run of the script.
2. Run the script for the branch you work on. Leave out `--hub` only if the collection is empty. The output folder must be new, and outside the project:

   ```bash
   python3 <skill folder>/scripts/copy_folder.py <project folder> -o <new folder> --hub <saved listing>
   ```

   It takes what is on disk, including changes that are not committed, and leaves out what git ignores. It lists files that may hold a password or key without their content. Do not work around that. If the project id on the hub is not the name of the repository, add `--project <id>`.
3. Upload the files it names with `upload_asset`, in the calls it names.
4. Write what it prints in one `db_write`, with the returned ids filled in. The deletes in it belong to it: an older record of the same branch, a branch that is now part of main, or the oldest copy when a project would have more than five. It never drops main or a copy with uncommitted work.
5. If it names files of old copies, delete exactly those with `delete_asset`, and only after the write succeeded. This needs no question to the user.
6. If it says that the hub has no copy of main, or an older one, do steps 1 to 5 once more with `--branch main`. That copies main as it was last fetched, without checking it out. The same works for any other branch the user asks for.

If the write is refused because another session was first, start over from step 1. If you cannot upload files, skip this and say so once.

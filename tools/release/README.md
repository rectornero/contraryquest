# Contrary Quest builds and releases

How a build gets from the repo onto Nero's PC and phone. Workflow: `.github/workflows/release.yml`.
Adapted from ConQuest's release line in rectornero/starchasers (`conquest/tools/release/`).

## It only runs when someone starts it
No push, pull-request or schedule trigger. GitHub Actions minutes are shared across Nero's projects, so claim the
Actions lock on the Artache Switchboard before a run, and release it when the run ends.

- **Test build:** Actions > release > Run workflow, on any branch (the workflow must be on `main` for the button to
  show). The Windows zip and the APK are kept 3 days as a download on the run page. No release, no tag.
- **Release:** run it on `main` with "release" ticked, or push a tag `vX.Y.Z`. Only with Nero's OK. It makes the
  private GitHub release `vX.Y.Z` with the patch notes as text, `ContraryQuest-X.Y.Z.apk`, the Windows zip and
  `SHA256.txt`. A version that already has a release stops the run.

## Each new build
1. Set `config/version="X.Y.Z"` in `project.godot` (the workflow sets the Android version code X*10000+Y*100+Z).
2. Write `patch-notes/X.Y.Z.md`. First line `# X.Y.Z · Name` (the release title gets "Contrary Quest " in front), then a
   `> one line` of what's new, then: New to play / Fixed / Art you'll see / Not in this build yet / Install. Plain words.
   Say first what is a stand-in.
3. `./run.sh check`, then `./run.sh export` for a local Windows build in `export/windows/` (needs the export templates).

## Signing key (never change it without Nero)
- Test key `contraryquest-test.keystore` (PKCS12, alias `contraryquest`, password `qrtestkey`, CN "Contrary Quest Test"),
  kept in this private repo: the same choice Nero made for ConQuest on 2026-12-05. Every build signed with it installs
  over the last one and keeps the save.
- Before going public: a real key goes into the Actions secrets `CQRPG_KEYSTORE_B64` + `CQRPG_KEYSTORE_PASSWORD`
  (alias `contraryquest`; they win when set) and its SHA-256 into `key-fingerprint.txt`. That costs every phone one
  uninstall.
- `key-fingerprint.txt` pins the key. A build whose key doesn't match fails before it is published.

## Cost
About 5 to 8 Actions minutes a run (the first run a little more, while it caches the 1.2 GB export templates), from the
account's free monthly minutes. A test build keeps about 60 MB of files for 3 days. Releases are free. No schedule,
no polling, no server.

## Local builds in a cloud container
- Godot 4.5.1 and the templates: `windows_release_x86_64.exe` and `android_release.apk` from the 4.5.1 templates file,
  into `~/.local/share/godot/export_templates/4.5.1.stable/` with `version.txt`.
- Android needs an SDK path in the editor settings even for an unsigned export: a stub folder with
  `platform-tools/adb` and `build-tools/<v>/apksigner` works for a check that the APK builds; only Actions signs it.

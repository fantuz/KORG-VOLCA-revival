"""Run external sequencers against generated public examples on an isolated runner."""

import json
from pathlib import Path
import shutil
import subprocess

from .daw import compare, load


def main():
    folder = Path("build/daw").resolve()
    score = shutil.which("musescore3") or shutil.which("mscore3")
    if not score:
        raise RuntimeError("Install MuseScore 3")
    failures = []
    for tool in ("midish", "musescore3"):
        version = subprocess.check_output(["dpkg-query", "-W", "-f=${Version}", tool], text=True)
        for sample in ("meter-type1", "meter-type0", "night-sequence", "night-merged", "night-daw", "night-project"):
            source = sample + ".mid"
            target = f"{sample}-{tool}.mid"
            if (folder / target).exists() or (folder / target).is_symlink():
                raise FileExistsError(target)
            if tool == "midish":
                cmd, commands = ["midish", "-b"], f'import "{source}"\nexport "{target}"\n'
            else:
                cmd, commands = [score, "-n", "-o", target, source], None
            print(tool, version, source, flush=True)
            try:
                subprocess.run(cmd, input=commands, cwd=folder, timeout=25, check=True, text=True)
                result = compare(load(folder / source), load(folder / target))
                result.update(daw=tool, version=version)
                print(json.dumps(result), flush=True)
                if not result["returned"]["notes"]:
                    raise ValueError("Empty conversion")
                with (folder / (target + ".json")).open("x", encoding="utf-8") as out:
                    json.dump(result, out, indent=2)
            except subprocess.TimeoutExpired as exc:
                # MuseScore 3.2.3 can stall on the large Studio snapshot. Keep
                # that negative case visible and record it separately. Every
                # sequence-only job still requires a real, non-empty return.
                if tool != "musescore3" or not version.startswith("3.2.3") or sample != "night-project":
                    failures.append((tool, source, str(exc)))
                    continue
                result = dict(daw=tool, version=version, source=source, status="timeout",
                              seconds=exc.timeout, match=False, returned=None)
                print("::warning::MuseScore 3.2.3 timed out opening Project MIDI. Use Sequence only.")
                with (folder / (target + ".json")).open("x", encoding="utf-8") as out:
                    json.dump(result, out, indent=2)
            except (OSError, ValueError, subprocess.SubprocessError) as exc:
                failures.append((tool, source, str(exc)))
    if failures:
        raise RuntimeError(failures)


if __name__ == "__main__":
    main()

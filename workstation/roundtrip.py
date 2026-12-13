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
        for sample in ("meter-type1", "meter-type0", "night-sequence", "night-project"):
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
                subprocess.run(cmd, input=commands, cwd=folder, timeout=50, check=True, text=True)
                result = compare(load(folder / source), load(folder / target))
                result.update(daw=tool, version=version)
                print(json.dumps(result), flush=True)
                if not result["returned"]["notes"]:
                    raise ValueError("Empty conversion")
                with (folder / (target + ".json")).open("x", encoding="utf-8") as out:
                    json.dump(result, out, indent=2)
            except (OSError, ValueError, subprocess.SubprocessError) as exc:
                failures.append((tool, source, str(exc)))
    if failures:
        raise RuntimeError(failures)


if __name__ == "__main__":
    main()

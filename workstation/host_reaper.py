"""One opt-in REAPER check for the generated host.cjs fixture on a disposable runner."""
import base64
import os
from pathlib import Path
import subprocess
import sys


def render_copy(folder, destination):
    """Add only offline output settings to a copy. Leave the supplied RPP untouched."""
    source = (folder / "session.rpp").read_text(encoding="utf-8")
    if not source.startswith("<REAPER_PROJECT ") or "RENDER_" in source:
        raise ValueError("Expected the fresh Studio session")
    if '"' in str(destination) or "\n" in str(destination):
        raise ValueError("Unexpected destination")
    first, rest = source.split("\n", 1)
    fmt = base64.b64encode(b"evaw\x10\x00\x00").decode("ascii")
    settings = [
        f'  RENDER_FILE "{destination}"', '  RENDER_PATTERN "studio"',
        '  RENDER_FMT 0 2 44100', '  RENDER_RANGE 1 0 0 18 0',
        '  RENDER_DITHER 0', '  <RENDER_CFG', '    '+fmt, '  >',
    ]
    target = folder / "render.rpp"
    with target.open("x", encoding="utf-8") as out:
        out.write("\n".join([first, *settings, rest]))
    return target


def check(binary):
    if os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted":
        raise RuntimeError("Use the manual ReaScript guide outside the isolated workflow")
    folder = Path("build/hosts").resolve(strict=True)
    destination = folder / "reaper-mix"
    destination.mkdir()
    # A file beside the executable triggers an interactive portable-install
    # confirmation. Use the disposable runner's normal Linux resource path.
    settings = Path.home() / ".config/REAPER/reaper.ini"
    settings.parent.mkdir(parents=True, exist_ok=True)
    with settings.open("x", encoding="utf-8") as out:
        out.write("[reaper]\naudiocfgopen=0\n[audioconfig]\naudiodev=dummy\nmode=0\n")
    command = [binary, "-newinst", "-nosplash"]
    report_script = Path(__file__).resolve().with_suffix(".lua")
    if list(folder.glob("host-reaper-*.txt")):
        raise ValueError("Expected a fresh fixture")

    def run(*args, inspect=False):
        import time
        with subprocess.Popen([*command, *args], cwd=destination) as proc:
            try:
                for _ in range(180):
                    if proc.poll() is not None:
                        return proc.returncode == 0
                    if inspect and any("\nPASS " in p.read_text() or "\nFAIL " in p.read_text()
                                       for p in folder.glob("host-reaper-*.txt")):
                        return True
                    time.sleep(.25)
                subprocess.run(["xwininfo", "-root", "-tree"], timeout=5)
                return False
            finally:
                if proc.poll() is None:
                    proc.terminate()
                    try:
                        proc.wait(timeout=5)
                    except subprocess.TimeoutExpired:
                        proc.kill()

    inspected = run(folder / "session.rpp", report_script, inspect=True)
    reports = list(folder.glob("host-reaper-*.txt"))
    report = reports[0].read_text() if len(reports) == 1 else "Missing inspection report"
    print(report, flush=True)
    rendered = run("-renderproject", render_copy(folder, destination))
    files = list(destination.glob("*.wav"))
    if not rendered or len(files) != 1:
        raise RuntimeError("Expected a single REAPER render")
    subprocess.run([sys.executable, "-m", "workstation.host", folder, "--render", files[0],
                    "--exact"], check=True)
    if not inspected or "\nPASS " not in report:
        raise RuntimeError("REAPER inspection did not pass")


if __name__ == "__main__":
    check(Path(sys.argv[1]).resolve(strict=True))

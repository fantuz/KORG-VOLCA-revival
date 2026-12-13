"""Run Studio MIDI over three private JACK clients on a named dummy server."""

from contextlib import closing
import json
import os
from pathlib import Path
import secrets
import subprocess
import tempfile
import threading
import time


WIRE = Path(__file__).with_name("wire.cjs")


def run_test(jack, name):
    # No default server, system ports or autoconnect. The return client is
    # downstream from the relay, so this graph has no feedback edge.
    options = dict(servername=name, no_start_server=True)
    # Client.__enter__ activates immediately. Install callbacks before activation.
    with closing(jack.Client("sender", **options)) as sender, \
            closing(jack.Client("cable", **options)) as relay, \
            closing(jack.Client("receiver", **options)) as receiver:
        tx = sender.midi_outports.register("out")
        thru = relay.midi_inports.register("input")
        back = relay.midi_outports.register("out")
        rx = receiver.midi_inports.register("input")
        rate = sender.samplerate
        events = json.loads(subprocess.check_output(["node", WIRE]))
        scheduled = [(round(e["time"] * rate / 1000), bytes(e["data"])) for e in events]
        received = []
        done = threading.Event()
        start = None
        index = 0

        @sender.set_process_callback
        def send(frames):
            nonlocal index
            tx.clear_buffer()
            if start is None:
                return
            base = sender.last_frame_time - start
            while index < len(scheduled) and scheduled[index][0] < base + frames:
                frame, data = scheduled[index]
                tx.write_midi_event(max(0, frame - base), data)
                index += 1

        @relay.set_process_callback
        def echo(frames):
            back.clear_buffer()
            for offset, data in thru.incoming_midi_events():
                back.write_midi_event(offset, data)

        @receiver.set_process_callback
        def collect(frames):
            if start is None:
                return
            base = receiver.last_frame_time - start
            for offset, data in rx.incoming_midi_events():
                received.append({"time": (base + offset) * 1000 / rate, "data": list(bytes(data))})
            if base > scheduled[-1][0] + rate // 4:
                done.set()

        for client in (receiver, relay, sender):
            client.activate()
        sender.connect(tx, thru)
        relay.connect(back, rx)
        time.sleep(.25)
        start = sender.frame_time + rate // 4
        if not done.wait(8):
            raise TimeoutError("No JACK return deadline")
        sender.deactivate()
        relay.deactivate()
        receiver.deactivate()
        print(f"Private JACK server, {rate} Hz, {sender.blocksize} frames", flush=True)
        subprocess.run(["node", WIRE, "verify"], input=json.dumps(received), text=True, check=True)


def main():
    name = "studio-" + secrets.token_hex(6)
    os.environ["JACK_DEFAULT_SERVER"] = name
    import jack
    with tempfile.TemporaryFile() as log:
        server = subprocess.Popen(["jackd", "-r", "-n", name, "-d", "dummy", "-r", "48000", "-p", "512"],
                                  stdout=log, stderr=log)
        try:
            time.sleep(2)
            if server.poll() is not None:
                log.seek(0)
                raise RuntimeError(log.read().decode(errors="replace")[-1200:])
            run_test(jack, name)
        finally:
            server.terminate()
            try:
                server.wait(5)
            except subprocess.TimeoutExpired:
                server.kill()
                server.wait()


if __name__ == "__main__":
    main()

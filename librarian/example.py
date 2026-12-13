"""A synthetic session that can be catalogued without the assembly packages."""

from monotribe.sequence import example
from .catalog import FORMAT


def library():
    def row(key, unit, model, kind, title, data, *missing):
        return dict(id=key, model=model, unit=unit, kind=kind, title=title,
                    missing=list(missing), data=data, media={})

    def lane(length, *events):
        return dict(active=list(range(1, length + 1)), events=[
            dict(step=step, pitch=pitch, velocity=vel, gate=gate, link=link, pad=None)
            for step, pitch, vel, gate, link in events])

    bass = dict(muted=[], lanes=[
        lane(8, (1, 36, 114, 6, False), (2, 39, 84, 3, True),
             (4, 36, 99, 4, False), (6, 36, 83, 3, False), (7, 43, 91, 4, False)),
        lane(4, (3, 48, 68, 3, False), (4, 46, 49, 2, False)),
        # Keep the unused pad 12, including its note, for a later arrangement.
        lane(8, (1, 36, 53, 5, False), (5, 55, 54, 3, False), (8, 51, 50, 2, False),
             (12, 58, 94, 3, False))])
    keys = dict(steps=16, divisor=1, smooth=True,
                cutoff=[19, 24, 58, 88, 115, 68, 42, 28, 37, 55, 106, 91, 56, 36, 28, 22],
                delay_time=[32, 38, 41, 44, 46, 47, 47, 48, 48, 47, 46, 44, 41, 38, 35, 32],
                events=[
                    dict(tick=3, pitches=[60, 63, 67], gate=96, velocity=94, link=False),
                    dict(tick=98, pitches=[63, 67, 70], gate=73, velocity=83, link=True),
                    dict(tick=173, rest=True),
                    dict(tick=199, pitches=[56, 60, 63], gate=105, velocity=91, link=False),
                    dict(tick=298, pitches=[58, 62, 65], gate=75, velocity=87, link=True)])
    return dict(format=FORMAT, records=[
        row("sub", "bass-1", "bass", "pattern", "Night line", dict(slot=1, score=bass)),
        row("chords", "keys-1", "keys", "pattern", "Afterglow", dict(slot="working", score=keys)),
        row("eight", "tribe-a", "monotribe", "pattern", "Eight-step reference",
            dict(slot="saved", score=example("A").to_dict())),
        row("seven", "tribe-b", "monotribe", "pattern", "Seven-step hats",
            dict(slot="working", score=example("B").to_dict())),
        row("round", "bass-1", "bass", "program", "Rounded bass",
            {"Wave": "Saw", "Cutoff": "10 o’clock", "Peak": "9 o’clock"}),
        row("soft", "keys-1", "keys", "program", "Soft chords",
            {"Voice": "Poly", "Peak": "10 o’clock", "Delay feedback": "9 o’clock"}),
        row("take", "keys-1", "keys", "performance", "Rehearsal note",
            dict(program="soft", pattern="chords", clock="Virtual MIDI", start=0, bpm=120),
            "No audio or MIDI capture yet"),
        row("unseen", "bass-1", "bass", "pattern", "Unreviewed memory",
            dict(slot=2, score=None), "Notes and active steps unknown"),
    ])

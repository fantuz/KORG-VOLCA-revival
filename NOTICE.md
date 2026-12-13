# License and credits

Copyright © 2026 Volca Revival contributors.

The [MIT License](LICENSE) covers the original project code, documentation, diagrams, player and synthesized music. Retain the copyright and permission notices when sharing copies or substantial portions of this work. The license covers only material the contributors have the right to license.

This is an independent project. KORG has not sponsored or endorsed it. Product names identify the instruments under study. The project grants no rights to KORG software, manuals, trademarks, external works or third-party dependencies. Their respective terms apply. Manufacturer files, lab images and private instrument records are excluded from the distribution.

## Acknowledgements

- [mpasserini's Bass research](https://github.com/mpasserini/volca-bass-custom-firmware) provided the comparison for MIDI velocity and slide behavior. [Emil's Volca research](https://uglyduck.vajn.icu/ep/archive/2018/01/) informed the format study.
- [KORG's volca sample SDK](https://github.com/korginc/volcasample) was a reference for the SYRO error-correction convention. Manufacturer documents and service diagrams are linked at the points of use.
- [Preservation notes](PRESERVATION.md) credit additional projects, including BEATROOTS, Pajen's FM decoder, Clonotribe, Hacktribe, Deluge Community and The Usual Suspects.
- The [ensemble](ensemble/preview.py) and [Classic](bass/preview.py) renderers synthesize the music locally. Classic uses note events from an emulated sequencer. Neither example contains sampled updater audio.

The optional engineering tools use [Keystone](https://www.keystone-engine.org/), [Unicorn](https://www.unicorn-engine.org/), [NumPy](https://numpy.org/) and [PyAV](https://pyav.org/). [Marked](https://marked.js.org/) renders the offline documentation. These tools are installed separately. The player needs only a browser.

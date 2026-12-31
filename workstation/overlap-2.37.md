# Review overlapping MONOTRIBE observations

[Download the example timeline](https://raw.githubusercontent.com/fantuz/KORG-VOLCA-revival/main/workstation/overlap-2.37.json) and save it as JSON. In [Studio Librarian](https://fantuz.github.io/KORG-VOLCA-revival/#librarian), choose **Inventory → Monotribe SYNC → Recording timeline → Open timeline**. Open the example in a fresh worksheet. All four clips use invented observations.

![Unit A recording review showing two save labels sharing a quarter second](overlap-2.37.png)

| View | Shared time | What to inspect |
| --- | --- | --- |
| A | 4,500–4,750 ms | Select clip 1 or 2. The save control opens on the reported state. The write might have finished within the shared interval. |
| B | 4,800–5,000 ms | Select clip 2 or 3. The startup control shows Saved or Demo. Look for evidence of a completed menu change. |
| Take 2 | Independent | Clip 4 reuses the same camera and times after a cut. It cannot settle either disagreement. |

Changing a field is a pending edit until **Apply clip**. Choosing another clip prompts you to keep or discard the edit. Selecting a clip alone leaves the timeline unchanged. **Save timeline** writes a separate file. The project and both instruments are untouched.

[Field guide](guide-2.37.md) · [Evidence and limits](../recovery/research.md)

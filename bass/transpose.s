@ Volca Bass 1.02 sequencer, replacing the pitch load at 0x5078.
@ r3 = address of this step minus 0x20, r5 = sequencer, r7 = step (0..15).
@ Preserve r0-r2, including r1 (step pointer) and r2 (track offset).
ldrb.w r3, [r3, #0x20]
cmp r3, #127
bhi unchanged
push {r0, r1, r2, lr}
ldrb.w r0, [r5, #0x64]
cmp r0, #1
bne done
ldrb.w r0, [r5, #0x60]
cmp r0, #0
bne done

@ Normal playback only. Require MEMORY alone and recall mode, never WRITE.
movw r0, #0xf70
movt r0, #0x2000
ldrb r1, [r0]
cmp r1, #0
bne done
ldrh r1, [r0, #14]
movw r2, #0x1401
cmp r1, r2
bne done
ldrh r1, [r0, #20]
cmp r1, #256
blo done
subs r2, r1, #1
tst r1, r2
bne done

@ The mask is now one of bits 8..15. CLZ maps 9..16 to 23..16.
clz r1, r1
rsb r1, r1, #23
cmp r1, #6
blo interval
.if GROOVE
@ Pad 15 raises the first note in each group of 3+3+2 by a fifth.
bne answer
movw r2, #0x4949
lsrs r2, r7
lsrs r2, #1
bcc done
movs r1, #4
b interval
answer:
@ Pad 16 raises just the last four written positions.
cmp r7, #12
blo done
.else
@ Pads 15/16 select bit 0/1 of the physical zero-based step.
subs r1, #6
lsr.w r2, r7, r1
tst r2, #1
beq done
.endif
movs r1, #5
interval:
adr r0, offsets
ldrsb r1, [r0, r1]
adds r3, r3, r1
.if GROOVE
@ Keep the pitch class if the shifted note falls outside MIDI range.
cmp r3, #127
bls done
ite mi
addmi r3, #12
subpl r3, #12
.else
usat r3, #7, r3
.endif
done:
pop {r0, r1, r2, pc}
unchanged:
bx lr
.balign 4
offsets:
.byte -12, -7, -5, 5, 7, 12

@ Position-independent Thumb-2. Two pointers in r0 and r1, each to three
@ sorted MIDI keys (written, previous). Caller validates the written triad
@ has distinct notes within one octave. Return low | mid<<8 | high<<16.
@ No device addresses or persistent state. 48 bytes of stack including saves.
push.w {r4-r10, lr}
sub sp, #16
mov r2, sp
movs r3, #0

@ Lay out three consecutive octaves. Store pitches biased by +12 so
@ a low note shifted below zero can be represented as an unsigned byte.
expand:
ldrb r4, [r0, r3]
strb r4, [r2, r3]
adds r4, #12
adds r5, r3, #3
strb r4, [r2, r5]
adds r4, #12
adds r5, #3
strb r4, [r2, r5]
adds r3, #1
cmp r3, #3
blo expand

@ Seven windows of three notes cover every allowed close inversion.
@ Order is ascending, so keeping the first equal score favors lower keys.
movw r4, #65535
movs r3, #0
window:
adds r5, r2, r3
ldrb r6, [r5]
cmp r6, #12
blo next
ldrb r6, [r5, #2]
cmp r6, #139
bhi next
movs r6, #0
movs r7, #0
score:
ldrb.w r8, [r5, r6]
sub.w r8, r8, #12
ldrb.w r9, [r1, r6]
subs.w r9, r9, r8
it mi
rsbmi.w r9, r9, #0
@ Score = distance to previous * 64 + distance to written (at most 36).
add.w r7, r7, r9, lsl #6
ldrb.w r9, [r0, r6]
subs.w r9, r9, r8
it mi
rsbmi.w r9, r9, #0
add r7, r9
adds r6, #1
cmp r6, #3
blo score
cmp r7, r4
bhs next
mov r4, r7
mov r10, r5
next:
adds r3, #1
cmp r3, #7
blo window

@ The original written triad is always legal, so a winner exists.
ldrb.w r0, [r10]
ldrb.w r1, [r10, #1]
ldrb.w r2, [r10, #2]
orr.w r0, r0, r1, lsl #8
orr.w r0, r0, r2, lsl #16
movw r1, #0x0c0c
movt r1, #0x000c
subs r0, r0, r1
add sp, #16
pop.w {r4-r10, pc}

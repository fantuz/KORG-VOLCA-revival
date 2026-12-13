@ Bass. One sequenced MIDI pitch, with the two Groove rhythm options.
play:
ldrb r0, [r4, #3]
ldrb r1, [r4, #4]
ldrb r2, [r4, #5]
ldrb r3, [r4, #6]
subs r1, #1
movw r8, #0x4949
lsr.w r8, r8, r1
and.w r8, r8, #1
cmp r2, #15
bne ending
cmp r8, #0
beq dynamics
adds r0, #7
b fold
ending:
cmp r2, #16
bne dynamics
cmp r1, #12
blo dynamics
adds r0, #12
fold:
cmp r0, #127
it hi
subhi r0, #12

dynamics:
cmp r3, #0
beq accent
cmp r3, #127
blo articulate
accent:
movs r3, #88
cmp r8, #0
it ne
movne r3, #127

articulate:
ldrb r1, [r5]
cmp r1, #0
beq attack
ldrb r1, [r5, #2]
ldrb r2, [r4, #2]
cmp r2, #0
beq detached
@ A linked repeat only extends the gate. A slide overlaps two pitches.
cmp r1, r0
beq sustained
strh r7, [r6]
strb r0, [r6, #2]
strb r3, [r6, #3]
adds r6, #4
detached:
strh r7, [r6]
strb r1, [r6, #2]
movs r1, #0
strb r1, [r6, #3]
adds r6, #4
cmp r2, #0
bne remember
attack:
strh r7, [r6]
strb r0, [r6, #2]
strb r3, [r6, #3]
adds r6, #4
remember:
strb r0, [r5, #2]
movs r1, #1
strb r1, [r5]
sustained:
bx lr

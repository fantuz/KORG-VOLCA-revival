@ One run from cold start to Stop. Only the virtual instrument maps these
@ pages. r4 = input cursor, r5 = state, r6 = output cursor, r7 = tick.
@ State bytes 0..4 are count, remaining ticks and three held pitches.
movw r4, #0x3000
movw r5, #0x5000
movw r6, #0x7000
movs r7, #0
str r7, [r5]
str r7, [r5, #4]

frame:
ldrb r0, [r4]
cmp r0, #0
beq clock
cmp r0, #4
bhs silence
@ A new attack owns the boundary, even on the final tick of a tied gate.
bl play
ldrb r0, [r4, #1]
strb r0, [r5, #1]
b advance

clock:
ldrb r0, [r5, #1]
cmp r0, #0
beq advance
subs r0, #1
strb r0, [r5, #1]
bne advance

silence:
bl release_all
ldrb r0, [r4]
cmp r0, #5
beq finished
advance:
adds r4, #8
adds r7, #1
b frame

finished:
movw r0, #0x1fff
bx r0

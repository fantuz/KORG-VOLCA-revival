.cpu cortex-m3
@ One eight-position pass through 192 stored ribbon samples.
@ Input after header: pitch in cents, gate in ticks, attack (1) or legato (2).
@ Output: sounding pitch, remaining gate including this tick, onset or hold.
movw r4, #0x3000
movw r6, #0x7000
ldrb r5, [r4, #1]
adds r4, #4
movs r7, #0
movs r0, #0
movs r1, #0
sample:
ldrb r2, [r4, #2]
cmp r2, #0
beq sustain
ldrh r0, [r4]
mov r1, r2
ldrb r3, [r4, #3]
b emit
sustain:
movs r3, #3
cmp r1, #0
bne emit
movs r0, #0
movs r3, #0
emit:
strh r0, [r6]
strb r1, [r6, #2]
strb r3, [r6, #3]
cmp r1, #0
beq advance
subs r1, #1
advance:
adds r4, #4
adds r6, #4
adds r7, #1
cmp r7, r5
blo sample
movw r0, #0x1fff
bx r0

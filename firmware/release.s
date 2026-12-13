@ Both virtual engines store a 16-bit offset, pitch, and velocity (0 = off).
release_all:
ldrb r0, [r5]
adds r1, r5, #2
movs r2, #0
strh r2, [r5]
release_next:
cmp r0, #0
beq released
ldrb r3, [r1]
strh r7, [r6]
strb r3, [r6, #2]
strb r2, [r6, #3]
adds r6, #4
adds r1, #1
subs r0, #1
b release_next
released:
bx lr

.cpu cortex-m3
@ Original Thumb-2 sequencer for the lab's virtual Cortex-M3.
@ Header at SCORE: mode, count, starting position (u16). Two banks of
@ four lanes follow. Each lane has eight 8-byte pad records, skips intact.
@ r4 header, r5 boundary pitches, r6 next trace, r7 global position,
@ r8 bank, r9 local position, r10 lane pointer, r11 lane, r12 steps left.
movw r4, #0x3000
movw r5, #0x5000
movw r6, #0x7000
ldrh r7, [r4, #2]
ldrb r12, [r4, #1]
movw r0, #65535
strh r0, [r5]
position:
ldrb r0, [r4]
mov r9, r7
mov r8, r0
cmp r0, #2
blo frame
beq linked
movs r0, #0
mov r8, r0
b frame

linked:
@ bit 3 selects the bank. Removing it gives the local position.
ubfx r8, r7, #3, #1
lsr r0, r7, #4
and r1, r7, #7
orr r9, r1, r0, lsl #3
cmp r1, #0
bne frame
movw r0, #65535
strh r0, [r5]

frame:
movs r0, #0
movs r1, #0
clear_frame:
str r0, [r6, r1]
adds r1, #4
cmp r1, #88
bne clear_frame
strb r8, [r6]
strh r9, [r6, #2]
add r10, r4, #4
add r10, r10, r8, lsl #8
mov r11, r0

lane:
@ Count PLAYABLE pads, including silent ones, then select by rank.
movs r0, #0
movs r1, #0
count_active:
ldrb r2, [r10, r0]
adds r1, r1, r2
adds r0, #8
cmp r0, #64
bne count_active
udiv r2, r9, r1
mls r1, r2, r1, r9
movs r0, #0
find_pad:
ldrb r2, [r10, r0]
subs r1, r1, r2
blo found
adds r0, #8
b find_pad
found:
lsrs r1, r0, #3
adds r1, #1
adds r2, r6, #4
strb r1, [r2, r11]
add r0, r10, r0
cmp r11, #0
bne drum

@ Synth. 255 is silence. Only a note reaching tick 24 can carry.
ldrb r1, [r0, #5]
strb r1, [r6, #1]
ldrb r1, [r0, #1]
strb r1, [r6, #8]
ldrb r2, [r5, r8]
movs r3, #255
strb r3, [r5, r8]
cmp r1, #255
beq gate
cmp r1, r2
bne gate
ldrb r2, [r0, #4]
strb r2, [r6, #11]
gate:
ldrb r3, [r0, #3]
ldrb r2, [r0, #2]
strb r2, [r6, #9]
cmp r2, #255
beq whole
cmp r3, #12
blo length
movs r3, #12
strb r2, [r5, r8]
b length
whole:
cmp r3, #24
bne length
strb r1, [r5, r8]
length:
strb r3, [r6, #10]
b next_lane

drum:
@ Write three 24-byte level rows. A silent first half may still roll
@ at the midpoint. Each strike lands strictly inside its own half.
movs r1, #24
mul r1, r11, r1
add r1, r1, r6
subs r1, #8
adds r0, #1
ldrb r2, [r0, #2]
movs r3, #12
udiv r3, r3, r2
push {r4, r5}
movs r4, #0
half:
ldrb r2, [r0]
adds r0, #1
add r5, r4, #12
strike:
strb r2, [r1, r4]
adds r4, r4, r3
cmp r4, r5
blo strike
cmp r4, #24
blo half
pop {r4, r5}

next_lane:
add r10, #64
add r11, #1
cmp r11, #4
blo lane
adds r6, #88
ldrb r0, [r4]
cmp r0, #3
bne advance
cmp r8, #0
bne advance
movs r0, #1
mov r8, r0
b frame
advance:
adds r7, #1
subs r12, #1
bne position
movw r0, #0x1fff
bx r0

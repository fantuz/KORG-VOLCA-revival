@ A single Keys lane. Render four virtual subdivisions of each incoming
@ clock. r7 tags events with the subdivision. No physical timer assumed.
init_voices:
apply_mutes:
bx lr
stop_voices:
b release_all

performance_clock:
subdivision:
ldr r0, [r5, #16]
subs r0, #1
add.w r0, r7, r0, lsl #2
ldrb.w r2, [r11, #7]
udiv r1, r0, r2
mls r0, r1, r2, r0
cmp r0, #0
bne sub_done

@ The same 24 pattern ticks per step at all three tempo ratios.
movs r2, #24
udiv r3, r1, r2
mls r9, r3, r2, r1
ldrb.w r2, [r11, #3]
udiv r0, r3, r2
mls r8, r0, r2, r3
movs r2, #24
mla r10, r8, r2, r9

.if HOLD_RESUME
@ r10 already holds the actual note and motion tick. For the remainder
@ of a resumed step only, use the step anchor for both control values.
@ At a printed boundary restore the usual interpolation before sampling.
cmp r9, #0
bne test_hold
movs r0, #0
strb r0, [r5, #23]
test_hold:
ldrb r0, [r5, #23]
cmp r0, #0
it ne
movne.w r9, #0
.endif

@ Recompute motion from absolute phase, including on the first clock
@ after a seek. Host supplies the first anchor again after the last.
ldr r4, [r5, #24]
strh r7, [r4]
strh.w r10, [r4, #2]
add.w r1, r11, r8
adds r1, #8
bl value_at
strh r0, [r4, #4]
adds r1, #17
bl value_at
strh r0, [r4, #6]
adds r4, #8
str r4, [r5, #24]

@ No attack means time passes, not a rest. An explicit rest cancels
@ all voices. Simultaneous motion updates never retrigger a chord.
add.w r4, r11, #512
add.w r4, r4, r10, lsl #3
ldrb r0, [r4]
cmp r0, #0
beq count_down
cmp r0, #4
beq flux_off
bl play
ldrb r0, [r4, #1]
strb r0, [r5, #1]
b sub_done
count_down:
ldrb r0, [r5, #1]
cmp r0, #0
beq sub_done
subs r0, #1
strb r0, [r5, #1]
bne sub_done
flux_off:
bl release_all
sub_done:
adds r7, #1
cmp r7, #4
blo subdivision
movs r7, #0
b consume

@ Motion in 0..127. An unused lane has 255 at every anchor.
value_at:
ldrb r0, [r1]
ldrb.w r2, [r11, #5]
cmp r2, #0
beq value_ready
ldrb r2, [r1, #1]
rsb.w r3, r9, #24
muls r0, r3
mla r0, r2, r9, r0
adds r0, #12
movs r2, #24
udiv r0, r0, r2
value_ready:
bx lr

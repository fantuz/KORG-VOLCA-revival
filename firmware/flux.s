@ A single Keys lane. Render four virtual subdivisions of each incoming
@ clock. r7 tags events with the subdivision. No physical timer assumed.
init_voices:
.if GLIDE_RESUME
@ Byte 23 is 0 for Phase, 255 when armed, then 1..23 for the Glide origin.
@ Ramp adds 254 for an accepted seek and 253 for a two-clock transition.
@ Bytes 28..29 are the last emitted values and 30..31 the frozen pair.
movs r0, #0
strb r0, [r5, #23]
movw r0, #65535
strh r0, [r5, #28]
strh r0, [r5, #30]
.endif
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

.if RAMP_RESUME
@ The first sample after a stopped seek decides which curve to use.
@ Mid-step seeks fall through to Glide. The aligned transition ends at
@ tick 8, 4 or 2 according to the tempo ratio, always two MIDI clocks.
ldrb r0, [r5, #23]
cmp r0, #254
bne check_ramp
ldrh r0, [r5, #28]
strh r0, [r5, #30]
cmp r9, #0
bne set_origin
movs r0, #253
strb r0, [r5, #23]
b sample_controls
check_ramp:
cmp r0, #253
bne normal_glide
ldrb.w r0, [r11, #7]
mul r0, r9, r0
cmp r0, #8
blo sample_controls
movs r0, #0
strb r0, [r5, #23]
b sample_controls
normal_glide:
.endif
.if GLIDE_RESUME
@ At a printed boundary return to Phase. Otherwise a fresh Continue
@ freezes the last rendered pair, including a partially completed glide.
cmp r9, #0
beq set_origin
ldrb r0, [r5, #23]
cmp r0, #255
bne sample_controls
ldrh r0, [r5, #28]
strh r0, [r5, #30]
set_origin:
strb.w r9, [r5, #23]
sample_controls:
.endif

@ Recompute motion from absolute phase, including on the first clock
@ after a seek. Host supplies the first anchor again after the last.
ldr r4, [r5, #24]
strh r7, [r4]
strh.w r10, [r4, #2]
add.w r1, r11, r8
adds r1, #8
.if GLIDE_RESUME
ldrb.w r12, [r5, #30]
.endif
bl value_at
strh r0, [r4, #4]
.if GLIDE_RESUME
strb r0, [r5, #28]
ldrb.w r12, [r5, #31]
.endif
adds r1, #17
bl value_at
strh r0, [r4, #6]
.if GLIDE_RESUME
strb r0, [r5, #29]
.endif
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
.if GLIDE_RESUME
@ A cold seek has no previous sample. Retain this step's own anchor
@ in that case. Disabled lanes interpolate 255 to 255 throughout.
ldrb r3, [r5, #23]
.if RAMP_RESUME
cmp r3, #253
bne glide_curve
@ With no prior sample (or an absent lane), take the ordinary curve.
movs r3, #0
cmp r12, #255
beq step_curve
@ Round the future Phase sample exactly as the normal path does.
ldrb.w r2, [r11, #7]
movs r3, #8
udiv r3, r3, r2
rsb.w r2, r3, #24
muls r0, r2
ldrb r2, [r1, #1]
mla r0, r2, r3, r0
adds r0, #12
movs r2, #24
udiv r0, r0, r2
.if ADAPTIVE_RESUME
@ Choose independently per lane. r0 is the rounded future Phase value,
@ r3 the window length and r12 the frozen previous value. The peak
@ integer increment along a rounded line is ceil(abs(delta) / length).
@ Phase also includes the entry jump from r12 to this step's anchor.
@ Reuse the frozen inputs for every tick so the choice cannot drift.
push {r4, r6}
ldrb r4, [r1]
subs r2, r0, r4
it mi
rsbmi.w r2, r2, #0
subs.w r6, r4, r12
it mi
rsbmi.w r6, r6, #0
mul r6, r6, r3
cmp r2, r6
it lo
movlo r2, r6
adds r2, r3
subs r2, #1
udiv r2, r2, r3
subs.w r6, r0, r12
it mi
rsbmi.w r6, r6, #0
adds r6, r3
subs r6, #1
udiv r6, r6, r3
cmp r6, r2
pop {r4, r6}
blo use_ramp
@ Preserve the written curve on a tie, or if it has a lower peak.
ldrb r0, [r1]
movs r3, #0
b step_curve
use_ramp:
.endif
@ Interpolate from the last actual output to that future sample.
mul r0, r9, r0
sub.w r2, r3, r9
mla r0, r12, r2, r0
add.w r0, r0, r3, lsr #1
udiv r0, r0, r3
bx lr
glide_curve:
.endif
cmp r3, #0
beq step_curve
cmp r12, #255
it ne
movne r0, r12
step_curve:
sub.w r12, r9, r3       @ Elapsed since the first resumed sample.
rsb.w r3, r3, #24       @ Duration through the next printed boundary.
rsb.w r2, r9, #24
muls r0, r2
ldrb r2, [r1, #1]
mla r0, r2, r12, r0
add.w r0, r0, r3, lsr #1
udiv r0, r0, r3
.else
ldrb r2, [r1, #1]
rsb.w r3, r9, #24
muls r0, r3
mla r0, r2, r9, r0
adds r0, #12
movs r2, #24
udiv r0, r0, r2
.endif
value_ready:
bx lr

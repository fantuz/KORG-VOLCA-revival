.cpu cortex-m3
@ Virtual MIDI receiver. One invocation consumes a bounded buffer of raw
@ bytes. Only the first invocation resets transport state and held notes.
@ r11 = input header, r4 = current step, r5 = state, r6 = note trace,
@ r7 = byte offset within this buffer. There is no hardware I/O.
movw r11, #0x3000
movw r5, #0x5000
movw r6, #0x7000
movs r7, #0
ldrb.w r0, [r11, #4]
cmp r0, #0
beq buffers
str r7, [r5]
str r7, [r5, #4]
str r7, [r5, #16]    @ Next absolute MIDI clock, independent of delivery time.
str r7, [r5, #20]    @ Playing flag, pending SPP state, low 7 bits, spare.
.if PERFORMANCE
bl init_voices
.endif
buffers:
movw r0, #0x8000
str r0, [r5, #24]    @ Position trace cursor, including rests.
.if PERFORMANCE
@ A host timer expiry also invalidates any incomplete position message.
ldrb.w r0, [r11, #6]
cmp r0, #0
beq normal_input
strb r7, [r5, #21]
strb r7, [r5, #20]
bl stop_voices
b finished
normal_input:
ldrb.w r0, [r11]
cmp r0, #0
bne has_input
bl apply_mutes
b finished
has_input:
.endif
ldrb.w r0, [r11, #1]
cmp r0, #0
bne receive
ldrb.w r7, [r11]     @ Internal clock selected. Discard the entire buffer.
b finished

receive:
ldrb.w r0, [r11]
cmp r7, r0
bhs finished
add.w r0, r11, #256
ldrb r0, [r0, r7]
cmp r0, #0xf8
bhs realtime
cmp r0, #0x80
blo data_byte

@ Non-real-time status cancels a partial pointer. Only F2 starts a new one.
movs r1, #0
cmp r0, #0xf2
it eq
moveq r1, #1
strb r1, [r5, #21]
b consume

data_byte:
ldrb r1, [r5, #21]
cmp r1, #0
beq consume
cmp r1, #2
beq high_byte
strb r0, [r5, #22]
movs r1, #2
strb r1, [r5, #21]
b consume
high_byte:
movs r1, #0
strb r1, [r5, #21]
ldrb r1, [r5, #20]
cmp r1, #0
bne consume          @ Accept a seek only if stopped when F2 completes.
ldrb r1, [r5, #22]
orr.w r0, r1, r0, lsl #7
movs r1, #6
muls r0, r1
str r0, [r5, #16]
.if RAMP_RESUME
@ Only a completed pointer accepted while stopped can arm a boundary ramp.
movs r0, #254
strb r0, [r5, #23]
.endif
b consume

@ Real-time bytes never consume or cancel an F2 data byte.
realtime:
ldrb r1, [r5, #20]
cmp r1, #0
bne playing
cmp r0, #0xfa
beq start
cmp r0, #0xfb
bne consume
.if RAMP_RESUME
ldrb r2, [r5, #23]
cmp r2, #254
beq arm_clock
.endif
.if GLIDE_RESUME
@ Arm only on a stopped Continue. Phase is known on the next tick.
movs r2, #255
strb r2, [r5, #23]
.endif
b arm_clock
start:
str r1, [r5, #16]
.if GLIDE_RESUME
bl init_voices       @ Start also forgets any previously rendered controls.
.endif
arm_clock:
movs r1, #1
strb r1, [r5, #20]
.if HOLD_RESUME
@ Only a stopped receiver gets here. A Start or aligned Continue will
@ clear this flag immediately on the first tick of its printed step.
strb r1, [r5, #23]
.endif
b consume

playing:
cmp r0, #0xfc
bne check_clock
movs r1, #0
strb r1, [r5, #20]
.if PERFORMANCE
bl stop_voices
.else
bl release_all       @ Stop immediately, retaining the next clock.
.endif
b consume

check_clock:
cmp r0, #0xf8
bne consume
ldr r0, [r5, #16]
adds r1, r0, #1
str r1, [r5, #16]
.if PERFORMANCE
b performance_clock
.else
ldrb.w r2, [r11, #2]
udiv r1, r0, r2
mls r0, r1, r2, r0
cmp r0, #0
bne elapsed

@ Resolve an absolute position against the packed active steps. The
@ original printed number is stored in byte 7, even for silent steps.
ldrb.w r2, [r11, #3]
udiv r3, r1, r2
mls r0, r3, r2, r1
add.w r4, r11, #8
add.w r4, r4, r0, lsl #3
adds r3, #1
ldr r2, [r5, #24]
strh r7, [r2]
ldrb r0, [r4, #7]
strh r0, [r2, #2]
str r1, [r2, #4]
str r3, [r2, #8]
adds r2, #12
str r2, [r5, #24]

@ Attack wins a simultaneous expiry. Play preserves ties and slides.
ldrb r0, [r4]
cmp r0, #4
beq silence
bl play
ldrb r0, [r4, #1]
strb r0, [r5, #1]
b consume
elapsed:
ldrb r0, [r5, #1]
cmp r0, #0
beq consume
subs r0, #1
strb r0, [r5, #1]
bne consume
silence:
bl release_all
.endif
consume:
adds r7, #1
b receive
finished:
movw r0, #0x1fff
bx r0
